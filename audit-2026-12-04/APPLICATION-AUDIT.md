# Rentify — Application Audit Report (2026-12-04)

App: Rentify — https://roomexpense-seven.vercel.app · Repo: ~/workspace/roomexpense
Stack: Next.js 16.2.10, React 19, Prisma 7.8 + PostgreSQL (Supabase, Mumbai), NextAuth v4, Tailwind 4, Vercel (team pritam-9ceb).
Method: 4 parallel deep-dive audits (discovery+functional, business-logic math, DB/API/security, UI/perf/a11y/SEO) + coordinator fixes + regression. Raw evidence in `findings/`; screenshots in `shots/` (67 PNGs).

## Module inventory (discovered from source, not assumed)

**28 pages:** `/` (edge redirect), `/login`, `/register`, `/forgot-password`, `/reset-password`, `/dashboard`, `/activity`, `/expense/new`, `/expense/[id]`, `/settle`, `/roommates`, `/apartment/new`, `/invite/[token]`, `/rent`, `/reports`, `/import`, `/grocery`, `/profile` (+account/security/notifications/help), `/billing/success`, `/privacy`, `/terms`, `/tools/bill-split-calculator`, `/tools/rent-split-calculator`, `/splitwise-alternative`. Plus `/sitemap.xml`, `/robots.txt`, `/manifest.webmanifest` (PWA).

**11 API routes:** NextAuth, account export, avatar upload, receipts upload, push subscribe, PayPal create/capture/webhook, Stripe create-checkout/confirm/webhook.

**41 server actions** (app/actions.ts): expenses (create/update/soft-delete/comment/recurring/templates/CSV import), settlements (create with overpayment guard, nudge), apartment/members (create/switch/add/remove/admin toggle/invite/settings/upgrade), account (register/reset/change password/profile/delete), notifications, deposits, grocery.

**17 Prisma models + 1 enum:** Account, Session, User (isPhantom), VerificationToken, Apartment, ApartmentMember, Expense, ExpenseParticipant, Settlement, Comment, ExpenseEditHistory, SplitTemplate, SecurityDeposit, GroceryItem, Notification, Payment, PushSubscription. Money = **Int cents everywhere** (no Float/Decimal).

**Lib (21 files):** auth/authz, balances + balances-math, plans, rateLimit, mail, notifications, push, payments/paypal/stripe, payment-links, receipt-ocr (Tesseract, lazy), csv-import, rent-split, format, action-error.

## Per-module results (summary — details in findings + sibling reports)

| Module | Result |
|---|---|
| Auth (login/register/reset) | PASS — generic errors, no enumeration via login/reset, bcrypt, throttling. **P1 found+fixed:** phantom-account claim had no email verification. |
| Dashboard | PASS with fixes — real data; `take:100` summary truncation fixed (F-1); future-dated month bug fixed (F-5). |
| Expenses CRUD + splits | PASS — EQUAL/EXACT/PERCENTAGE exact-cent math (43/43 math tests), validation solid ($1M cap, integer cents, sum checks). Edit/delete-after-settlement now warns (F-2). |
| Settlements | PASS — overpayment guard vs simplified debts; partial/multiple correct. |
| Balances / simplified debts | PASS — derived (no stored balance), always sums to 0, greedy simplification correct. |
| Roommates / invites / deposits | PASS — membership checks everywhere. Login now honors invite callbackUrl (was ignored). |
| Grocery / rent / reports / import | PASS (import+deposits Premium-gated; not mutated live for safety, code-reviewed). |
| Profile / account | PASS — export self-scoped; **export included soft-deleted expenses → fixed**. Account deletion anonymizes (no hard delete). |
| Payments (PayPal/Stripe) | Code PASS, live BLOCKED — server-side amounts, ownership+membership+admin checks, signed webhooks, fail-closed 501 until owner adds keys. |
| Uploads (avatar/receipt) / Push | Code PASS, live BLOCKED — 501 until storage/VAPID configured. |
| Public SEO pages | PASS with fixes — og:image added, canonicals added, WebSite/Organization JSON-LD added; FAQPage/WebApplication already present, no AggregateRating. |
| PWA | PASS — manifest, SW, splash screens, install flow present. |

## Headline numbers
- Functional: **55 live tests — 48 PASS, 1 FAIL (fixed), 6 BLOCKED** (pending keys/safety; code-reviewed).
- Math: **43/43 PASS**; unit suite extended to **11/11 PASS**.
- Security: **P0: 0, P1: 1 (fixed), P2: 5, P3: 6** at audit time.
- Responsive: **zero horizontal scroll** at 13 widths (320–1920) on tested pages.
- Load (local, public pages): **0 errors** at 10/25/50 concurrency.

## Verdict
**READY WITH MINOR ISSUES** — see PRODUCTION-READINESS.md. All code-level P1/P2 bugs found were fixed and retested; remaining items are owner steps (payment/mail/OAuth keys, demo-account decision) or documented accepted risks.
