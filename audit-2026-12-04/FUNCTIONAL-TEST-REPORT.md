# Rentify — Functional Testing Report (2026-12-04)

Full evidence: `findings/discovery-functional.md` (55-test matrix with status codes) and `findings/business-logic.md` (43 math cases).

## Totals

| Suite | Run | Pass | Fail | Blocked |
|---|---|---|---|---|
| Live functional (curl + server actions via RSC, demo accounts) | 55 | 48 | 1 | 6 |
| Business-logic math (independent expected results) | 43 | 43 | 0 | 0 |
| Unit tests (`tests/balances.test.ts`, after audit extension) | 11 | 11 | 0 | 0 |
| Responsive (widths × pages, machine-measured overflow) | 35 shots | 35 | 0 | 0 |
| Local load (public pages, 10/25/50 concurrency × 200 req) | 600 | 600 | 0 | 0 |

The 1 FAIL (data export included soft-deleted expenses) is **fixed and retested**. BLOCKED ≠ failed: PayPal/Stripe/avatar/receipt/push return graceful 501 until owner keys are set; valid settlement + several mutations were not executed live to avoid altering real balances (code-reviewed instead — never marked passed).

## What was tested live (highlights)
- All 9 public pages 200; all 16 private pages 307→login when logged out; custom 404; sitemap/robots/manifest 200.
- Login ×3 demo users, logout, wrong password, nonexistent user (**identical generic error — no enumeration**), empty fields.
- Register: duplicate email, invalid email, short password, empty name, valid create.
- Password reset request: generic response for unknown email (no enumeration).
- Expense create validation: zero/negative/decimal-cents/huge (>$1M)/empty+250-char description/bad receipt URL/EXACT sum mismatch/PERCENTAGE ≠100 — **all correctly rejected**.
- Expense create valid: EQUAL (remainder cents), EXACT, PERCENTAGE — created, visible in activity, comment saved, soft-delete hides everywhere (except export — the 1 FAIL, now fixed).
- Settlement error paths: overpay guard, settle-to-self, zero amount — all rejected. Valid settlement not executed (safety).
- Grocery add/list/delete — PASS.
- Export: unauth 401; authed returns only own data, no password field.

## Negative/edge coverage
Empty, invalid, negative, zero, decimal, huge amounts; long text; special chars (receipt URL); double-submit protection via rate limits + disabled states (code); expired session → redirect; invalid invite token; unknown URL 404.

## Test data created in prod (demo apartment a1 only)
3 audit expenses (soft-deleted after verification), 1 comment on a soft-deleted expense, 1 grocery item (hard-deleted), 1 user `audit-test-20261204@example.com` (no apartment — harmless, listed for owner cleanup decision), 3 "new expense" notifications to demo members. **Rakesh's real data untouched.** No settlements created; balances unchanged after soft-delete cleanup.
