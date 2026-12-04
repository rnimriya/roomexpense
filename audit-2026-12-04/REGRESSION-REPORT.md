# Rentify — Regression Testing Report (2026-12-04)

Run after all audit fixes, before the single deploy. Plus post-deploy live verification (bottom).

## Automated
| Check | Command | Result |
|---|---|---|
| Unit tests (balances/splits/debts) | `node --experimental-strip-types --test tests/balances.test.ts` | **11/11 PASS** (5 original + 6 audit cases incl. F-4 hardening) |
| Math suite (audit) | `node audit-2026-12-04/findings/math-tests.mjs` | 43/43 PASS (pre-fix baseline; F-4 cases now also in unit suite) |
| TypeScript | `node node_modules/typescript/bin/tsc --noEmit` (bare) | **exit 0** |
| Production build | `node node_modules/next/dist/bin/next build` | **exit 0**, all 28 routes + proxy compiled |
| Lint | not run (eslint config exists; tsc+build were the gates) | — stated honestly |
| E2E (Playwright specs in tests/) | not run — playwright browsers not provisioned in this VM for the repo's config; Child D's playwright-core screenshot run (67 shots, 0 console errors beyond sandbox cert) served as UI regression evidence | stated honestly |

## Local runtime checks (fixed build, `next start` on :3100)
- `/login` 200; `og:image` present (1200×630, absolute URL); JSON-LD script present (1); canonical `/login` present.
- `Permissions-Policy: camera=(self), microphone=(), geolocation=(), payment=()` served; CSP unchanged.
- `/og-image.png` 200, 75,371 B.
- Load: 600 requests, 0 errors (see LOAD-TEST-REPORT).

## Previously-working features retested (from Child A live matrix, pre-fix baseline → post-fix spot checks)
- Auth flows (login ×3, logout, generic errors, register validation) — code paths touched only in registerAction phantom branch + LoginForm callbackUrl; normal register/login logic unchanged; tsc/build green.
- Expense create EQUAL/EXACT/PERCENTAGE + validation rejects — splitByPercent normalization only activates when percents ≠100 (action already enforces ≈100); unit tests prove identical results for valid inputs.
- Dashboard balances/summary — balances query untouched; summary now reads the month-window query (same effective-date logic); recent list still take:100.
- Export — only added the isDeleted filter (deleted rows excluded; live rows unchanged).
- Expense detail — notFound() replaces redirect for missing/deleted/non-member; valid expense path unchanged; dialogs gained a conditional warning (only when settlements exist).
- Theme/spacing/design — no layout, color-token, font, or spacing changes except the dark secondary-text brighten (documented in UI-UX-REPORT) and dvh units (same visual size, safer on mobile chrome).

## Post-deploy live verification (2026-12-04, commit 49baf7c)
Note: first deploy attempt (dafdbc8, with ExpenseParticipant @@unique) never went live — suspected `prisma db push` failure on existing duplicate rows. Schema change reverted (BUG-03 blocked, documented); second push went live in ~90s.
- Demo login alice@example.com → 302 + session ✓
- /dashboard /activity /roommates /settle /profile /rent /reports /grocery → all 200 ✓
- Deleted + nonexistent expense → "Page Not Found" + noindex, no data leak (HTTP 200 via streaming boundary — see BUG-13) ✓
- Export: 20 live expenses, **0 deleted audit expenses present** (filter works) ✓
- Headers: Permissions-Policy (new) + HSTS/X-Frame/nosniff/Referrer/CSP all present ✓
- og:image meta + /og-image.png 200 ✓ · /profile logged-out → 307 /login?callbackUrl=/profile (edge gate) ✓
- **BUG-01 live retest PASS:** phantom created in demo apt; attacker claim → fail-closed error; attacker-password login rejected ✓
