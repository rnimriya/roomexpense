# Rentify Audit — Child A: Discovery + Functional Testing

- Date: 2026-12-04
- App: Rentify (~/workspace/roomexpense), live https://roomexpense-seven.vercel.app
- Method: source inventory (find/grep) + live curl tests with demo accounts (alice/bob/charlie@example.com, apartment a1 "Downtown Loft") + server-action invocation via RSC POST (action IDs extracted from prod JS chunks).
- Safety: no code edits, no deploy, no destructive prod ops. Test expenses created in demo apartment a1 were soft-deleted after verification; grocery test item hard-deleted. Rakesh's real data untouched.

---

## A. Module Inventory

### A1. Pages (app/**/page.tsx — 28 routes)

| Route | Type | Purpose / key features | Auth gate |
|---|---|---|---|
| `/` (app/page.tsx) | server | Edge redirect only (proxy.ts): logged-in → /dashboard, else → /login | proxy.ts |
| `/login` | client (16 lines, delegates to component) | Email/password + Google sign-in | public |
| `/register` | client (22 lines) | Name/email/password+confirm, Google; calls registerAction; phantom-account claim supported | public |
| `/forgot-password` | client | Request reset link (requestPasswordResetAction) | public |
| `/reset-password` | client | Set new password with token (resetPasswordAction) | public (token) |
| `/dashboard` | server (323 lines) | Net balance hero, simplified debts, monthly summary, recent activity; lazy recurring + monthly-summary email triggers | proxy + page getServerSession |
| `/activity` | server | Expense + settlement feed, comments | proxy + page |
| `/expense/new` | client | Add expense: keypad amount, EQUAL/EXACT/PERCENTAGE splits, category, receipt URL + OCR scan, recurring monthly, split templates | proxy (client page; action enforces authz) |
| `/expense/[id]` | server | Expense detail, participants, comments, edit, soft-delete, edit history | proxy + page |
| `/settle` | client (375 lines) | Record settlement, payment-method deep links (Venmo/CashApp/Zelle/UPI), Stripe card option, overpayment guard | proxy (action enforces) |
| `/roommates` | server | Member list, invite link/code, add roommate (phantom), admin toggle, remove, security-deposit tracker | proxy + page |
| `/apartment/new` | server | Create new apartment | proxy + page |
| `/invite/[token]` | server | Join apartment via invite token | proxy (login required) |
| `/rent` | client | Rent split calculator (equal / room-size / income), prorate | proxy |
| `/reports` | server | Monthly report: totals, by-category, CSV export | proxy + page |
| `/import` | client | CSV import of expenses (importExpensesAction, Premium-gated) | proxy |
| `/grocery` | client | Shared grocery list (add/toggle/delete/clear done) | proxy |
| `/profile` | server | Profile hub: theme toggle, stats, links | page getServerSession (**not** in proxy matcher) |
| `/profile/account` | server | Name/email/phone, payment handles, avatar upload, data export, delete account | page |
| `/profile/security` | server | Change password | page |
| `/profile/notifications` | server | Notification list, push toggle | page |
| `/profile/help` | server | Help/FAQ | page |
| `/billing/success` | server | Post-checkout landing | proxy |
| `/privacy`, `/terms` | server | Legal pages | public |
| `/tools/bill-split-calculator`, `/tools/rent-split-calculator` | server | Public SEO calculators | public |
| `/splitwise-alternative` | server | Public SEO comparison page | public |

Plus generated: `/sitemap.xml`, `/robots.txt`, `/manifest.webmanifest` (PWA) — all return 200 live.

### A2. API routes (app/api/**/route.ts — 11 routes)

| Route | Methods | Auth | Purpose | Live status |
|---|---|---|---|---|
| `/api/auth/[...nextauth]` | GET/POST | NextAuth | Credentials + Google, JWT session (7-day) | working |
| `/api/account/export` | GET | session | JSON export of user data (apartments, expenses, settlements, notifications) | working (see Bug B1) |
| `/api/avatar/upload` | POST | session | Avatar image → Supabase storage (max 2MB, image/* only) | **501 not configured** in prod |
| `/api/receipts/upload` | POST | session | Receipt image → Supabase storage (max 8MB, image/* only) | **501 not configured** in prod |
| `/api/push/subscribe` | GET/POST/DELETE | session (POST/DELETE); GET is public config probe | Web-push subscriptions | GET returns `{configured:false}`; POST **501** |
| `/api/paypal/create-order` | POST | session + admin | PayPal Orders v2 create | **501 not configured** (keys pending) |
| `/api/paypal/capture-order` | POST | session | PayPal capture → upgrade plan | keys pending |
| `/api/paypal/webhook` | POST | signature | PayPal IPN/webhook | keys pending |
| `/api/stripe/create-checkout` | POST | session + admin | Stripe Checkout session | **501 not configured** (keys pending) |
| `/api/stripe/confirm` | POST | session | Confirm Stripe payment | keys pending |
| `/api/stripe/webhook` | POST | signature | Stripe webhook | keys pending |

### A3. Server actions (app/actions.ts — 41 exported actions, all `"use server"`)

Auth pattern: `requireUserId()` + `requireUserApartment()` / `requireMembership()` from lib/authz.ts (73 authz calls in file). Rate limit: `enforceRateLimit(15, 60000)` on expense/settlement create; register throttled 5/10min per email.

- Expenses: createExpenseAction, updateExpenseAction, softDeleteExpenseAction, createCommentAction, lazyTriggerRecurringExpenses, lazyTriggerMonthlySummaryEmail, getSplitTemplatesAction, createSplitTemplateAction, importExpensesAction
- Settlements/balances: createSettlementAction (overpayment guard vs simplified debts), getPeopleYouOweAction, sendNudgeAction
- Apartment/members: createApartmentAction, setActiveApartmentAction, addRoommateAction, removeRoommateAction, updateRoommateProfileAction, toggleAdminAction, getApartmentMembersAction, joinApartmentWithTokenAction, rotateInviteTokenAction, updateApartmentSettingsAction, upgradeApartmentAction
- Account: registerAction, requestPasswordResetAction, resetPasswordAction, changePasswordAction, updateProfileAction, deleteAccountAction
- Notifications: getNotificationsAction, markNotificationsReadAction
- Deposits (Premium): getDepositsAction, addDepositAction, markDepositReturnedAction, deleteDepositAction
- Grocery: getGroceryItemsAction, addGroceryItemAction, toggleGroceryItemAction, deleteGroceryItemAction, clearDoneGroceryItemsAction

Validation constants: MAX_AMOUNT_CENTS = 100,000,000 ($1M cap), MIN_PASSWORD_LENGTH = 8, description 1–200 chars, amounts must be positive integers (cents). Split rules: EXACT sums must equal total; PERCENTAGE must sum to 100 (±0.01), each 0–100; split members must belong to apartment.

### A4. Prisma models (prisma/schema.prisma — 17 models + 1 enum)

- Auth: Account, Session, User (isPhantom flag, payment handles venmo/cashApp/zelle/upi), VerificationToken
- Core: Apartment (plan FREE/PREMIUM, currency, billing fields), ApartmentMember (isAdmin), Expense (totalAmount cents, SplitType enum EQUAL/EXACT/PERCENTAGE, isDeleted soft-delete, receiptUrl, recurring fields, expenseDate), ExpenseParticipant (amountPaid/amountOwed cents), Settlement (note), Comment, ExpenseEditHistory, SplitTemplate (JSON splits)
- Extras: SecurityDeposit, GroceryItem, Notification, Payment (provider order id unique), PushSubscription

### A5. Lib modules (lib/*.ts — 21 files)

auth.ts (NextAuth config), authz.ts (requireUserId/requireMembership/requireUserApartment/ensureApartmentAdmin), balances.ts + balances-math.ts (simplified debts), plans.ts (FREE unlimited core; PREMIUM gates CSV import + deposits), rateLimit.ts, mail.ts, notifications.ts/notify.ts, push.ts, payments.ts/paypal.ts/stripe.ts, payment-links.ts (Venmo/Zelle/etc deep links), receipt-ocr.ts (Tesseract), csv-import.ts, rent-split.ts, format.ts, action-error.ts (user-safe error mapping), prisma.ts, utils.ts.

### A6. Components (components/ — 19 + 9 ui primitives)

AppLayoutWrapper, BottomNav, CustomSelect, DepositTracker, ExportCSVButton, InstallAppButton, MonthlySummaryCard, NotificationsBell, NudgeButton, PaywallUpgradeModal, ProfileDataActions, Providers, PushToggle, SafeAvatarImage, ServiceWorkerRegister, SimplifiedDebtsCard, StripeCheckoutModal, ThemeToaster, ThemeToggle; ui/: avatar, button, card, dialog, input, label, scroll-area, select, separator, sonner.

### A7. Edge gate (proxy.ts)

Matcher: `/`, `/dashboard/*`, `/expense/*`, `/settle/*`, `/activity/*`, `/roommates/*`, `/invite/*`, `/apartment/*`, `/rent/*`, `/grocery/*`, `/reports/*`, `/import/*`, `/billing/*`. **`/profile/*` is NOT in the matcher** — profile pages rely on page-level `getServerSession` + redirect (verified working live; defense-in-depth gap only, see B3).

---

## B. Functional Test Matrix (live site, 2026-12-04)

Legend: PASS = behaved as expected with evidence; FAIL = defect; BLOCKED = could not test (config/safety), code-reviewed instead.

### B1. Public pages & routing

| # | Test | Method | Expected | Actual | Result | Evidence |
|---|---|---|---|---|---|---|
| 1 | 9 public pages load | curl GET | 200 | 200 all | PASS | /login /register /forgot-password /reset-password /privacy /terms /tools/bill-split-calculator /tools/rent-split-calculator /splitwise-alternative all 200 |
| 2 | 16 private pages logged-out | curl GET | 307 → /login | 307 → /login all (profile pages → /login without callbackUrl) | PASS | dashboard/activity/roommates/settle/profile/rent/reports/import/grocery/expense/new/apartment/new/billing/success/profile/{account,security,notifications,help} |
| 3 | Root `/` logged-out | curl GET | 307 → /login | 307 → /login | PASS | |
| 4 | Unknown URL | curl GET | 404 | 404 | PASS | /nonexistent-page-xyz |
| 5 | sitemap/robots/manifest | curl GET | 200 | 200 | PASS | |
| 6 | Tools pages render content | curl + grep | calculator headings | "Bill Split Calculator", "Rent Split Calculator" present | PASS | |
| 7 | Invite bad token logged-out | curl GET | redirect to login | 307 → /login?callbackUrl=/invite/... | PASS | valid-token join flow BLOCKED (needs real token; code-reviewed: joinApartmentWithTokenAction checks membership) |

### B2. Auth

| # | Test | Method | Expected | Actual | Result | Evidence |
|---|---|---|---|---|---|---|
| 8 | Login alice/bob/charlie | CSRF + POST /api/auth/callback/credentials | 302 → /dashboard, session set | 302, session JSON with id u1/u2/u3, 7-day expiry | PASS | |
| 9 | Dashboard authed | GET with cookie | 200 + balance content | 200, "Your net balance" present | PASS | |
| 10 | 11 authed pages | GET with cookie | 200 | 200 all | PASS | activity/roommates/settle/profile/rent/reports/import/grocery/expense/new/profile/account/profile/security |
| 11 | Logout | POST /api/auth/signout | session cleared | session `{}`, /dashboard → 307 login | PASS | |
| 12 | Wrong password | POST credentials | generic error | 302 → /api/auth/error?error=Invalid%20email%20or%20password | PASS | |
| 13 | Nonexistent user | POST credentials | **same** generic error (no enumeration) | identical "Invalid email or password" | PASS | |
| 14 | Empty login fields | POST credentials | error, no session | 302 error=CredentialsSignin | PASS | |
| 15 | Register: existing email | registerAction | error, no dup user | `{ok:false, error:"An account with this email already exists. Please sign in."}` | PASS | |
| 16 | Register: invalid email | registerAction | validation error | "Enter a valid email address." | PASS | |
| 17 | Register: short password (5 chars) | registerAction | validation error | "Password must be at least 8 characters." | PASS | |
| 18 | Register: empty name | registerAction | validation error | "Please enter your full name." | PASS | |
| 19 | Register: valid new user | registerAction audit-test-20261204@example.com | `{ok:true}` | `{ok:true}` — user created (see §C) | PASS | |
| 20 | Password reset: nonexistent email | requestPasswordResetAction | generic ok (no enumeration) | `{ok:true}` | PASS | |
| 21 | Password reset: real email delivery | — | email sent | not tested (would email demo/real users) | BLOCKED | code-reviewed: token TTL 1h, Resend via lib/mail.ts |

### B3. API routes

| # | Test | Method | Expected | Actual | Result | Evidence |
|---|---|---|---|---|---|---|
| 22 | Export unauth | GET /api/account/export | 401 | 401 `{"error":"Not signed in."}` | PASS | |
| 23 | Export authed | GET with cookie | 200 JSON | 200 application/json, keys exportedAt/user/apartments/expenses/settlements/notifications | PASS | |
| 24 | Export excludes deleted expenses | create → soft-delete → export | deleted absent | **deleted expenses still present** | **FAIL (B1)** | export query has no `isDeleted:false` filter (route.ts lines 39–57) |
| 25 | Avatar upload unauth | POST | 401 | 401 | PASS | |
| 26 | Receipts upload unauth | POST | 401 | 401 | PASS | |
| 27 | Avatar/receipts upload authed (no file / text file) | POST multipart | 400 validation | 501 "storage is not configured yet" — config check precedes file validation | BLOCKED | validation code exists (image/* only, 2MB/8MB caps) but unreachable until Supabase storage env set |
| 28 | Stripe create-checkout unauth | POST | 401 | 401 | PASS | |
| 29 | Stripe create-checkout authed | POST {} | checkout or config error | 501 "Card payments are not configured yet." | BLOCKED | keys pending (known owner step) |
| 30 | PayPal create-order unauth/authed | POST | 401 / 501 | 401 / 501 "Payments are not configured yet." | PASS/BLOCKED | keys pending |
| 31 | Push subscribe GET unauth | GET | config probe | 200 `{"configured":false,"publicKey":null}` | PASS (info) | no data leak; harmless probe |
| 32 | Push subscribe POST authed {} | POST | 501 | 501 "Push notifications are not configured yet." | BLOCKED | VAPID keys pending |

### B4. Expense create — validation (createExpenseAction via RSC POST)

| # | Test | Input | Expected | Actual | Result |
|---|---|---|---|---|---|
| 33 | Zero amount | totalAmount 0 | error | "Amount must be a positive amount." | PASS |
| 34 | Negative amount | −500 | error | "Amount must be a positive amount." | PASS |
| 35 | Decimal cents | 10.5 | error (integer cents only) | "Amount must be a positive amount." | PASS |
| 36 | Huge amount | 200,000,000 (>$1M cap) | error | "Amount is too large. Please check the amount and try again." | PASS |
| 37 | Empty description | "" | error | "Description is required." | PASS |
| 38 | Long description | 250 chars | error | "Description is too long (max 200 characters)." | PASS |
| 39 | Bad receipt URL | "not a url !!!" | error | "That receipt link doesn't look valid..." | PASS |
| 40 | EXACT sum mismatch | total 1000, splits 100+100 | error | "Exact split amounts must add up to the total amount." | PASS |
| 41 | PERCENTAGE sum ≠ 100 | 50+40 | error | "Percentages must add up to 100%." | PASS |

### B5. Expense create — valid + split math (apartment a1, 6 members)

| # | Test | Input | Expected | Actual | Result |
|---|---|---|---|---|---|
| 42 | EQUAL create | 3 cents | created; Alice owed 1 (remainder to first members) | created id cmx8povk0000007jp9np13pdd; export: youPaid 3, youOwed 1 | PASS |
| 43 | EXACT create | 600 = 100×6 | created; Alice owed 100 | created id cmx8powpa000c07jpxbcn58n7; youOwed 100 | PASS |
| 44 | PERCENTAGE create | 1000 @ 20/20/20/20/10/10 | created; Alice owed 200 | created id cmx8poxv6000008jwics85usb; youOwed 200 | PASS |
| 45 | Visible in activity | GET /activity | titles listed | all 3 "AUDIT TEST DELETE ME *" present | PASS |
| 46 | Comment on expense | createCommentAction | comment saved + visible | visible on /expense/[id] | PASS |
| 47 | Soft-delete ×3 | softDeleteExpenseAction | hidden from activity; detail → Not Found | activity count 0; detail renders "Not Found" (HTTP 200 — see B2 bug); balances/activity/dashboard queries filter isDeleted (code-verified) | PASS (with B2 note) |

### B6. Settlements (error paths only — valid settlement NOT executed to avoid altering real balances)

| # | Test | Input | Expected | Actual | Result |
|---|---|---|---|---|---|
| 48 | Overpay / no debt | payee u2, amount 99,999,999 | guard error | "You do not owe this roommate anything right now." | PASS |
| 49 | Settle to self | payee u1 (=payer) | error | "Choose a roommate to settle with." | PASS |
| 50 | Zero amount | 0 | error | "Amount must be a positive amount." | PASS |
| 51 | Valid settlement end-to-end | — | balance updates | not executed (safety: would mutate demo+real members' balances) | BLOCKED | code-reviewed: creates Settlement, notifies payee, revalidates dashboard/activity/settle |

### B7. Grocery

| # | Test | Method | Expected | Actual | Result |
|---|---|---|---|---|---|
| 52 | Add item | addGroceryItemAction | item created | id cmx8psr3h000p07jp6ks27j5s | PASS |
| 53 | List items | getGroceryItemsAction | item listed | listed | PASS |
| 54 | Delete item | deleteGroceryItemAction | gone | list count 0 after delete | PASS |
| 55 | Toggle/clear-done | — | — | not executed (item deleted first) | BLOCKED | code-reviewed actions exist with membership checks |

### B8. Not tested live (BLOCKED — code-reviewed only)

- updateExpenseAction edit flow, split templates CRUD, CSV import (Premium gate), deposits CRUD (Premium gate), add/remove roommate, admin toggle, apartment create/switch, invite-token join, profile update, change password, delete account, nudge, recurring lazy trigger, monthly summary email, Stripe/PayPal checkout completion, receipt OCR scan, push delivery, Google OAuth sign-in. All exist in app/actions.ts with requireUserId/requireMembership authz; no live mutation performed for safety (would alter real apartment data or need keys).

---

## C. Bugs & findings

### B1 — P2: Data export includes soft-deleted expenses
`GET /api/account/export` returns expenses the user deleted. Root cause: export route queries `expenseParticipant.findMany({ where: { userId } })` with no `expense: { isDeleted: false }` filter (app/api/account/export/route.ts). Verified live: 3 audit expenses soft-deleted (absent from /activity, detail = Not Found) still appear in export. Fix: add `expense: { isDeleted: false }` to the where clause. Impact: user data-export correctness/privacy expectation (deleted ≠ exported). No cross-user leak (scoped to own participations).

### B2 — P3: Deleted expense detail returns HTTP 200 (soft-404)
`/expense/[id]` for a soft-deleted expense renders "Not Found" content but with status 200 (page uses `isDeleted:false` query and renders not-found UI without `notFound()` status, or catches it). Minor: incorrect status semantics; no data exposure.

### B3 — P3/Info: /profile/* missing from proxy.ts matcher
Profile pages are protected by page-level session checks (verified: logged-out → 307 /login), so no exposure today. But the edge gate doesn't cover them — if a future profile page forgets the page-level check, it would be public. Add `/profile/:path*` to the matcher for defense in depth.

### B4 — Info: Payment/upload/push features return 501 in prod (known pending keys)
Avatar upload, receipt upload, Stripe checkout, PayPal orders, push subscribe all return 501 "not configured" — consistent with pending owner steps (Supabase storage, Stripe/PayPal keys, VAPID). File-type/size validation code exists but is unreachable until configured (config check runs first). No crash; graceful errors.

### B5 — Info: GET /api/push/subscribe is unauthenticated
Returns only `{configured, publicKey}` — no sensitive data. Acceptable, noted for completeness.

### Positive confirmations
- No user enumeration: wrong-password and nonexistent-user logins return identical errors; password-reset returns generic ok for unknown emails.
- Register: duplicate email rejected, phantom-claim path exists, rate-limited.
- Money validation solid: integer-cents only, >0, ≤$1M cap; EXACT/PERCENTAGE sum checks; settlement overpayment guard vs simplified debts; split math verified exact (EQUAL remainder, EXACT, PERCENTAGE).
- Authz: every action resolves user from session (client-supplied IDs ignored for actor), membership checked per apartment.
- Soft-delete correctly filtered in balances, activity, dashboard, expense detail (export is the only miss).

---

## D. Test data created in prod (demo apartment a1) & cleanup status

| Item | ID / identifier | Cleanup |
|---|---|---|
| Expense "AUDIT TEST DELETE ME equal" (3¢, EQUAL) | cmx8povk0000007jp9np13pdd | Soft-deleted ✓ (isDeleted=true; still in DB + export per B1) |
| Expense "AUDIT TEST DELETE ME exact" (600¢, EXACT) | cmx8powpa000c07jpxbcn58n7 | Soft-deleted ✓ |
| Expense "AUDIT TEST DELETE ME pct" (1000¢, PERCENTAGE) | cmx8poxv6000008jwics85usb | Soft-deleted ✓ |
| Comment "AUDIT comment test" on equal expense | (on cmx8povk…) | Remains attached to soft-deleted expense (invisible in UI) |
| Grocery item "AUDIT TEST ITEM DELETE ME" | cmx8psr3h000p07jp6ks27j5s | Hard-deleted ✓ |
| User "Audit Test" | audit-test-20261204@example.com | **Remains** (no apartment membership; harmless). Delete via DB if desired. |
| Notifications | "New expense added" ×3 to other 5 members of a1 | Remain in members' notification lists (from test expenses) |
| Settlements / balance changes | none | Error-path tests only; no settlement rows created. Note: the 3 test expenses briefly affected balances until soft-deleted (now excluded from balance math). |

Rakesh's real expense ("BH I. I" $0.85) and all other real data: untouched. No code edited, nothing deployed.
