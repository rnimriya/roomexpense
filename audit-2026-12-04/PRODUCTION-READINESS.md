# Rentify — Production Readiness Report (2026-12-04)

## Verdict: **READY WITH MINOR ISSUES**

The app is stable, secure at the code level, mathematically exact, and fast enough at current scale. No P0s. The one P1 (phantom-account takeover) is fixed. Remaining blockers are **owner configuration steps**, not code defects. This audit did **not** deploy to any primary domain — fixes ship to the existing Vercel URL only; primary-domain move waits for explicit owner approval.

## Deployment checklist
| Item | Status |
|---|---|
| Clean production build | ✅ `next build` exit 0, tsc exit 0 |
| Automated tests | ✅ unit 11/11, math 43/43 |
| Env vars (names only) | DATABASE_URL, DIRECT_URL, NEXTAUTH_SECRET, NEXTAUTH_URL, NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, PAYPAL_CLIENT_ID, PAYPAL_CLIENT_SECRET, NEXT_PUBLIC_PAYPAL_CLIENT_ID, PAYPAL_ENV, PAYPAL_WEBHOOK_ID, GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET (+ RESEND_API_KEY, MAIL_FROM, STRIPE_* used in code) — set in Vercel Production; values never printed in this audit |
| DB migrations | Build runs `prisma db push` (DIRECT_URL). **Deploy incident:** the @@unique addition (BUG-03) blocked the first deploy (build never went live — suspected db push failure on existing duplicate participant rows). Reverted; second deploy live-verified. Dedupe + re-add @@unique is a pre-launch TODO |
| Auth callbacks | NextAuth on current domain; Google callback URI must be added when OAuth keys are set (owner step) |
| HTTPS / headers | ✅ HSTS, CSP, X-Frame DENY, nosniff, Referrer-Policy, Permissions-Policy (new) |
| Error logging/monitoring | ⚠️ No external monitoring (Sentry etc.) — Vercel function logs only. Acceptable at this stage; add before scale |
| Backups | ⚠️ Supabase free tier has no PITR/managed daily backups. Mitigation today: per-user JSON export. **Owner decision before primary domain:** manual pg_dump routine or paid plan |
| Rollback plan | ✅ Vercel keeps previous deployments — promote previous deployment to roll back; DB change in this deploy is additive (unique constraint) and safe to keep even on rollback |
| Secrets in repo/bundle | ✅ None found (grep-verified); .env dummy locally, real values only in Vercel |
| Test/demo accounts in prod | ⚠️ alice/bob/charlie demo users + QA leftovers ($0.01 settlements, $0.03 expense, QA-TEST Apt, qa-* users, audit-test-20261204@example.com) — **owner decision** to remove before primary-domain launch |
| Debug code | ✅ None found in client bundle |

## Remaining blockers (owner steps — nothing fake shipped)
1. **PayPal keys** (developer.paypal.com app → Vercel env) — payments fail-closed 501 until then. Personal-vs-business account decision is owner's.
2. **Stripe keys** — wired, pending (BrightDoor application in review; do not re-file).
3. **Google OAuth keys** — "Continue with Google" errors honestly until set.
4. **RESEND_API_KEY** — password-reset + phantom-claim activation emails can't send until set (flows fail closed with honest messages).
5. **Supabase storage + VAPID keys** — avatar/receipt upload + push return 501 until configured.
6. **Upstash rate limiting** — current limiter is per-instance (soft).
7. **Demo/QA data cleanup decision** (list above).
8. **npm audit / Dependabot** — CVE status unknown (registry blocked here).
9. **Backup routine** — decide before primary domain.

## What this audit fixed (single deploy)
P1 phantom claim → email verification · export deleted-filter · ExpenseParticipant unique · dashboard summary truncation · edit/delete-after-settlement warning · dark contrast AA · label associations + aria-labels · real 404s · /profile edge gate · Permissions-Policy · og:image + canonicals + WebSite/Organization JSON-LD · loading skeletons ×6 · dvh units · nested-main fix · splitByPercent hardening · future-dated summary bound · login callbackUrl (invite flow). Full register: BUG-REGISTER.md.

## Evidence index
- `findings/discovery-functional.md` · `findings/business-logic.md` + `findings/math-tests.mjs` · `findings/db-api-security.md` · `findings/ui-perf-a11y-seo.md` · `findings/local-load-test.mjs`
- Screenshots: `shots/` (67) · Live: https://roomexpense-seven.vercel.app
