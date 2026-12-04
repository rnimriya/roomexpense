# Rentify Audit — Child C: Database + API + Security (2026-12-04)

App: ~/workspace/roomexpense (Next.js 16, Prisma 7.8 + Supabase Postgres, NextAuth v4)
Live: https://roomexpense-seven.vercel.app
Method: full schema read, grep-based code review, live curl tests with demo account alice@example.com. No code edits, no deploy, no destructive prod tests. No secret values printed.

---

## 1. DATABASE (prisma/schema.prisma)

### Models (17 + 1 enum)

| Model | PK | Key fields | FKs / onDelete | Unique | Indexes |
|---|---|---|---|---|---|
| Account | id cuid | userId, provider, providerAccountId, tokens (nullable) | user → Cascade | [provider, providerAccountId] | [userId] |
| Session | id cuid | sessionToken, userId, expires | user → Cascade | sessionToken | [userId] |
| User | id cuid | name?, email? unique, password?, phone?, emailVerified?, image?, isPhantom bool, payment handles (venmo/cashApp/zelle/upi) | — | email | — |
| VerificationToken | none (composite unique) | identifier, token, expires | — | [identifier, token] | — |
| Apartment | id cuid | name, inviteLinkToken unique cuid, inviteExpiresAt?, plan String "FREE", planExpiresAt?, currency "USD", billing fields | — | inviteLinkToken | — |
| SecurityDeposit | id cuid | apartmentId, userId, amount Int cents, paidDate, returnedDate?, notes? | apartment → Cascade, user → Cascade | — | [apartmentId, createdAt], [userId] |
| GroceryItem | id cuid | apartmentId, name, qty?, addedById, done | apartment → Cascade, addedBy → Cascade | — | [apartmentId, done, createdAt], [addedById] |
| PushSubscription | id cuid | userId, endpoint unique, p256dh, auth | user → Cascade | endpoint | [userId] |
| ApartmentMember | composite [apartmentId, userId] | joinedAt, isAdmin | both → Cascade | PK itself | [userId] |
| Expense | id cuid | apartmentId, creatorId, description, category, totalAmount Int cents, splitType enum, isDeleted (soft delete), receiptUrl?, recurring fields, expenseDate? | apartment → Cascade, creator → **Restrict (default, no onDelete)** | — | [apartmentId, createdAt], [creatorId] |
| ExpenseParticipant | id cuid | expenseId, userId, amountPaid Int, amountOwed Int | both → Cascade | **none** | [expenseId, userId], [userId] |
| Settlement | id cuid | apartmentId, payerId, payeeId, amount Int cents, note? | apartment → Cascade, payer/payee → **Restrict (default)** | — | [apartmentId, createdAt], [payerId], [payeeId] |
| Comment | id cuid | expenseId, userId, content | both → Cascade | — | [expenseId] |
| ExpenseEditHistory | id cuid | expenseId, editorId, previousAmount Int, previousDescription | both → Cascade | — | [expenseId] |
| SplitTemplate | id cuid | name, apartmentId, creatorId, splits (JSON string) | both → Cascade | — | [apartmentId] |
| Notification | id cuid | userId, apartmentId?, type, title, body, link?, isRead | both → Cascade | — | [userId, isRead, createdAt] |
| Payment | id cuid | apartmentId, userId, provider, providerOrderId unique, amountCents Int, currency, status | both → Cascade | providerOrderId | [apartmentId, createdAt], [userId], [status] |

Enum: SplitType { EQUAL, EXACT, PERCENTAGE }.

### DB findings

**Good:**
- Money is **Int cents everywhere** (Expense.totalAmount, ExpenseParticipant.amountPaid/amountOwed, Settlement.amount, SecurityDeposit.amount, Payment.amountCents, ExpenseEditHistory.previousAmount) — no Float/Decimal money. Correct choice.
- FK indexes are comprehensive: every FK column has an index (composite or single). No missing FK index found.
- createdAt/updatedAt present on all business models (User, Apartment, Expense, Settlement, SecurityDeposit, GroceryItem). Append-only models (Comment, Notification, Payment, ExpenseEditHistory, PushSubscription, SplitTemplate) have createdAt only — appropriate.
- Soft delete on Expense (isDeleted) — financial history preserved on normal delete path.
- deleteAccountAction does **not** hard-delete the User row: it anonymizes (name="Former roommate", email/password/handles nulled, isPhantom=true) inside a $transaction. This is why Expense.creator / Settlement.payer/payee Restrict defaults don't break account deletion. Good design.
- $transaction used for all multi-write financial ops: expense+participants (actions.ts:172), recurring posting (:313), expense update (:497), password reset (:1058), CSV import (:1299), account delete (:1345), payment plan-apply (lib/payments.ts:29).

**Issues:**
1. **[P2] ExpenseParticipant has no @@unique([expenseId, userId])** — only @@index. Duplicate participant rows for the same expense+user are DB-possible; balance engine would double-count if app logic ever inserts twice. Add the unique constraint (schema currently has index only; note in memory says @@unique was consciously deferred — still a correctness risk).
2. **[P2] Apartment delete cascades everything** (expenses, settlements, deposits, payments, members). There is no apartment-delete action in the app today, so risk is latent; but any future delete (or manual DB delete) wipes full financial history with no archive. Payment rows cascading is also bad for billing records — payments should survive apartment deletion.
3. **[P2] User hard-delete would cascade** ExpenseParticipant, Comment, Notification, SecurityDeposit, GroceryItem, SplitTemplate, PushSubscription, ApartmentMember — but is blocked by Restrict on Expense.creator/Settlement payer/payee. Net effect: hard delete fails loudly (good), anonymize path is the only route (good).
4. **[P2] Pagination mostly absent**: 32 findMany calls, only 8 `take:` usages in app+lib. Dashboard/activity/balance fetches load full apartment expense history unbounded (alice's export alone returned 65 expenses / 30 KB). Fine at current scale; will degrade with long-lived households. No N+1 loop found (no `await prisma` inside for/forEach/map loops; balance uses set-based fetches).
5. **[P3] SplitTemplate.splits is a JSON string**, not Json type or a child table — no DB-level validation of userIds/percents; app validates membership at creation (actions.ts:569 checks members). Acceptable, note only.
6. **[P3] Apartment.plan is a free String** ("FREE|BASIC|PRO" per comment) — deliberate (db push enum conversion risk documented in schema). App gates on it; invalid values would need a code bug to enter.
7. **[P3] VerificationToken has no PK** — standard NextAuth shape, fine.
8. Select-vs-full-row: export route uses explicit select (no password hash). Most action queries use include/select appropriately; no `password` field found in any client-facing select during grep.

---

## 2. API + SERVER ACTIONS

### API routes (11)

| Route | Auth | Membership | Validation | Verdict |
|---|---|---|---|---|
| GET /api/account/export | getServerSession → 401 | n/a (own data only, scoped by session userId) | format param only | OK — verified live: only alice's data, no password field |
| POST /api/avatar/upload | session → 401 | n/a (own avatar) | image/* MIME, 2 MB cap; path = `${userId}-${ts}.${sanitizedExt}` (no traversal) | OK with note: MIME is client-supplied (no magic-byte sniffing); stored under public bucket URL |
| POST /api/receipts/upload | session → 401 | n/a | same pattern as avatar | OK, same note |
| GET /api/push/subscribe | **none — returns {configured, publicKey}** | n/a | n/a | OK — VAPID public key is public by design; live returns configured:false |
| POST/DELETE /api/push/subscribe | session → 401 | n/a (own subscription) | endpoint upsert by unique | OK |
| POST /api/paypal/create-order | session → 401 | requireMembership + isAdmin → 403 | amount = server-side planPriceCents() | OK — amount never from client |
| POST /api/paypal/capture-order | session → 401 | requireMembership + isAdmin; order ownership check → 403 | captured amount+currency re-verified vs server price | OK |
| POST /api/paypal/webhook | signature verify (verifyPayPalWebhookSignature) → 401 | n/a | amount from verified event | OK (501 when PAYPAL_WEBHOOK_ID unset — fail-closed) |
| POST /api/stripe/create-checkout | session → 401 | requireMembership + isAdmin → 403 | amount = server-side planPriceCents() | OK |
| POST /api/stripe/confirm | session → 401 | ownership check → 403, requireMembership + isAdmin | amount_total+currency vs server price, idempotent apply | OK |
| POST /api/stripe/webhook | signature verify (verifyStripeWebhookSignature) → 400 | n/a | amount_total vs server price | OK (501 when secret unset — fail-closed) |
| /api/auth/[...nextauth] | NextAuth (CSRF built-in) | — | bcrypt compare, generic errors | OK (see §3) |

### Server actions (app/actions.ts, ~40 exported actions)

Pattern is consistent and strong:
- Every apartment-scoped action calls `requireUserId()` (throws if no session) then `requireUserApartment()` or `requireMembership(userId, apartmentId)` — membership is checked against the DB, never trusted from client args. Client-passed userId params (e.g. `_userId`) are ignored in favour of the session id.
- Expense-scoped actions (createComment, updateExpense, softDeleteExpense) load the expense first, then `requireMembership(userId, expense.apartmentId)` — correct IDOR defence.
- Cross-user actions verify the *other* party's membership too (createSettlement checks payee membership; sendNudge checks recipient; addDeposit checks target user).
- Admin-only ops check isAdmin after requireMembership (toggleAdmin, removeRoommate, rotateInviteToken, updateApartmentSettings, upgradeApartment).
- `upgradeApartmentAction` refuses non-FREE plans — paid upgrades only via verified payment routes. No free-upgrade hole.
- Rate limiting: `enforceRateLimit(15/min)` on createExpense + createSettlement; `checkRateLimit` on register (5/10min per email), password reset (5/hr per email), login authorize (10/10min per email). In-memory per-instance limiter (lib/rateLimit.ts) — resets on cold start, not shared across instances; acceptable for now, Upstash upgrade already noted in code comment.
- Error handling: actions return `{error}` objects (createSettlement wrapper) or throw with user-safe messages; register/reset return generic messages (reset returns same response whether email exists or not).

**Action findings:**
1. **[P1] Phantom-account claim has no email verification** (registerAction, actions.ts:971): if an admin added a roommate by email (isPhantom user), *anyone* who registers with that email sets the password and takes over the account — including its apartment membership and balance history — with no proof of email ownership. Mitigation: email verification link before claim, or admin approval. (Also present in the NextAuth authorize sign-up path: unknown email + name creates an account — same no-verification posture, but that path creates a fresh account with no memberships, so risk is lower.)
2. **[P2] Rate limiter is per-instance in-memory** — on Vercel serverless, limits are soft (multiple instances = multiplied limits, cold start resets). Login brute-force protection is therefore weaker than it looks. Move to Upstash/Redis when keys are available (already planned per memory).
3. **[P3] ensureApartmentAdmin auto-promotes earliest member** when an apartment has zero admins — self-healing by design; note it runs inside upgradeApartmentAction before membership check, but it only promotes an existing member, no privilege leak to outsiders.

---

## 3. SECURITY (OWASP) — live test results

### Security headers (curl -sI https://roomexpense-seven.vercel.app/login → 200)
- Content-Security-Policy: `default-src 'self'; script-src 'self' 'unsafe-eval' 'unsafe-inline' 'wasm-unsafe-eval'; worker-src 'self' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; font-src 'self' data:; connect-src 'self' https:; frame-ancestors 'none';` — present (matches next.config.ts). Note: `'unsafe-inline'`+`'unsafe-eval'` in script-src weakens XSS defence (needed by Next.js/Tesseract WASM); `connect-src https:` and `img-src https:` are broad. **[P3] tighten when feasible (nonces).**
- Strict-Transport-Security: `max-age=63072000; includeSubDomains; preload` ✓
- X-Frame-Options: `DENY` ✓ (+ frame-ancestors 'none')
- X-Content-Type-Options: `nosniff` ✓
- Referrer-Policy: `strict-origin-when-cross-origin` ✓
- **Permissions-Policy: MISSING** **[P3]** — add e.g. `camera=(), microphone=(), geolocation=()` (camera may be wanted for receipt scan; scope accordingly).

### Unauthenticated API access (no cookies)
All POST routes → 401. GETs → 405 (method not allowed) except:
- GET /api/account/export → 401 ✓
- GET /api/push/subscribe → 200 `{"configured":false,"publicKey":null}` — public VAPID key endpoint, no sensitive data ✓
- Webhooks POST → 501 (not configured on prod — payments off; fail-closed, no data) ✓
No route returned user data unauthenticated.

### IDOR
- As alice: POST /api/paypal/capture-order {orderId:"FAKEORDER123"} → 501 "Payments are not configured yet." POST /api/stripe/confirm {sessionId:"cs_test_fake123"} → 501. Payment routes are env-gated off on prod, so deeper IDOR probing isn't possible live; code review shows ownership checks (order/session metadata userId vs session → 403) + membership + admin + server-side amount verification on both providers.
- GET /api/account/export as alice → 200, 30,460 bytes; user.email = alice@example.com; 6 settlements, **0 not involving alice**; 1 apartment; 65 expenses; string "password" absent from payload. Export is correctly self-scoped.
- Server-action IDOR (expense/apartment ids) can't be probed meaningfully via curl (needs RSC action protocol); code review confirms load-then-membership-check pattern on every expense-scoped action.

### User enumeration
- Login, nonexistent email vs alice with wrong password: **identical response** — `{"url":".../api/auth/error?error=Invalid%20email%20or%20password"}` for both. No enumeration via login. ✓
- Register: registerAction returns "An account with this email already exists. Please sign in." for existing non-phantom emails — **enumerates registered emails** [P3, common UX tradeoff; rate-limited 5/10min per email]. Password-reset request returns a generic response regardless (good).

### Brute force
Code inspection: authorize() throttles 10 attempts / 10 min per email via checkRateLimit; bcrypt cost 10; password min length 8. Only 2 failed attempts were made during this audit (enumeration test) — prod not brute-forced. Caveat: per-instance in-memory limiter (see P2 above).

### XSS
- `dangerouslySetInnerHTML` appears in: app/layout.tsx (static theme-init script, no user input), and 5 SEO pages injecting `JSON.stringify(jsonLd)` (server-built static objects, no user content). No user-content HTML rendering path found; expense titles/comments/names render through React (escaped by default). ✓

### Env exposure
- NEXT_PUBLIC_ vars in code: NEXT_PUBLIC_APP_URL, NEXT_PUBLIC_PAYPAL_CLIENT_ID, NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY — all public-by-design (publishable keys). No secret-looking NEXT_PUBLIC_ vars.
- `.next/static` client bundle: grep for `service_role` → **0 files**. Service-role key is used only server-side in the two upload routes (Authorization header to Supabase Storage REST). ✓ (values never printed)

### Supabase posture
- No `@supabase/supabase-js` client anywhere; app talks to Postgres directly via Prisma DATABASE_URL (server-side) and to Supabase Storage via REST with the service-role key (server-side only, in avatar/receipts upload routes).
- Consequence: RLS is bypassed-by-design on the DB connection — RLS policies are irrelevant unless an anon key is ever exposed. No anon key usage found. The real access control is the app layer (requireUserId/requireMembership), which §2 verifies. One residual risk: if the service-role key ever leaked, Storage + (via PostgREST) data would be exposed — key hygiene is the control. Storage buckets serve public URLs (`/object/public/...`) — avatar/receipt photos are world-readable by URL (unguessable-ish path: userId + timestamp). **[P3] receipts contain financial info; consider signed URLs / private bucket for receipts.**

### npm audit
`npm audit` could not run in this environment: registry audit endpoint returned **403 policy_denied** (managed registry policy blocks POST /-/npm/v1/security/audits/quick). Vulnerability counts unavailable — rerun from an unrestricted network or via Vercel/GitHub Dependabot. **[P2] dependency vuln status unknown.**

---

## 4. CSRF
- NextAuth routes: built-in CSRF token (verified live: /api/auth/csrf flow used for login).
- Server actions: Next.js 16 built-in Origin/Host checks on action POSTs.
- Custom POST routes: all require session cookie auth (SameSite=Lax default for NextAuth session cookie) except webhooks, which verify provider signatures (PayPal verifyPayPalWebhookSignature, Stripe verifyStripeWebhookSignature) and fail closed (501) when unconfigured. No unprotected custom POST route found. ✓

---

## Summary counts

- **P0: 0**
- **P1: 1** — phantom-account claim without email verification (account takeover of admin-added roommates).
- **P2: 5** — ExpenseParticipant missing @@unique; apartment-delete cascade wipes financial + payment history (latent); unbounded findMany pagination; per-instance in-memory rate limiter; npm audit blocked (vuln status unknown).
- **P3: 6** — Permissions-Policy header missing; CSP unsafe-inline/unsafe-eval + broad connect/img-src; register email enumeration (UX tradeoff); upload MIME not magic-byte verified; receipt photos on public storage URLs; SplitTemplate JSON-string splits / plan-as-String (accepted design notes).

Overall posture is strong for its stage: server-side amounts, membership checks everywhere, generic auth errors, bcrypt, throttling, transactions on money writes, Int-cents money, self-scoped export, signed webhooks, no client-side secrets.
