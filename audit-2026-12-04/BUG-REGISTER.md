# Rentify — Bug Register (2026-12-04 deep audit)

Severity: P0 critical (data loss/security breach) · P1 high (core broken / account takeover) · P2 medium · P3 low/cosmetic.
**Totals: P0: 0 · P1: 1 · P2: 11 · P3: 17.** All safely-fixable code issues were fixed in this audit's single deploy; the rest are documented with status.

## P1
| ID | Module | Bug | Root cause | Fix | Retest |
|---|---|---|---|---|---|
| BUG-01 | Auth / register | Phantom-account claim: anyone registering with an admin-added roommate's email set the password and took over the account (membership + balances), no email-ownership proof | registerAction set password directly for isPhantom users | Claim now emails a set-password link (hashed token, reset flow clears isPhantom); fails closed when mail unconfigured | **LIVE PASS (2026-12-04)** — phantom `audit-phantom-20261204@example.com` created in demo apt a1; attacker register attempt returned fail-closed error; attacker-password login rejected. Test phantom remains in a1 for owner cleanup |

## P2
| ID | Module | Bug | Status |
|---|---|---|---|
| BUG-02 | Export | `/api/account/export` included soft-deleted expenses (no isDeleted filter) | **FIXED** — `expense: { isDeleted: false }`; retest live post-deploy |
| BUG-03 | DB | ExpenseParticipant missing @@unique([expenseId,userId]) — duplicate rows could double-count balances | **BLOCKED** — @@unique was added but the deploy build did not go live (suspected `prisma db push` failure on existing duplicate rows; build log not accessible from this env). Reverted to @@index so all other fixes ship. Next step: dedupe query in Supabase SQL editor (`SELECT "expenseId","userId",COUNT(*) FROM expense_participants GROUP BY 1,2 HAVING COUNT(*)>1`), delete dup rows keeping one, then re-add @@unique |
| BUG-04 | Dashboard | `take:100` truncated Monthly Summary + MoM trend for apartments with >100 expenses (F-1) | **FIXED** — dedicated month-window query; balances were never affected |
| BUG-05 | Expenses | Edit/delete after settlement silently flipped who-owes-whom, no warning (F-2) | **FIXED** — warning shown in edit + delete dialogs when settlements exist |
| BUG-06 | A11y | Dark-theme secondary text 3.6–4.0:1 contrast (WCAG AA fail) | **FIXED** — dark-only override to #8a8a93 (5.1:1 on cards) |
| BUG-07 | A11y | Form labels not associated (no htmlFor/id) app-wide | **FIXED** — 41 pairs + useId in SecurityForm + aria-labels on grouped inputs |
| BUG-08 | DB | Apartment delete would cascade all financial + payment history | **Latent/documented** — no delete action exists; revisit if feature added |
| BUG-09 | DB/perf | Unbounded findMany pagination (32 calls, 8 take) | **Accepted** — derived balances need full history; household scale small |
| BUG-10 | Security | Rate limiter per-instance in-memory (soft limits on serverless) | **Blocked** — needs Upstash (owner step) |
| BUG-11 | Security | npm audit blocked (registry 403 policy) — CVE status unknown | **Blocked (tooling)** — run externally / Dependabot |
| BUG-12 | Auth UX | Login ignored callbackUrl — invite links landed on /dashboard after sign-in | **FIXED** — local-path-validated callbackUrl honored (credentials + Google) + invite hint on login |

## P3 — fixed in this audit
| ID | Bug | Fix |
|---|---|---|
| BUG-13 | Deleted/nonexistent expense detail = soft-404 (redirect) | notFound() — live-verified: "Page Not Found" content + noindex meta, no data leak (HTTP status stays 200 because the segment streams behind loading.tsx — framework behavior; acceptable for an auth-gated page) |
| BUG-14 | /profile/* missing from edge proxy matcher | Added to matcher |
| BUG-15 | Permissions-Policy header missing | Added in next.config.ts |
| BUG-16 | No og:image anywhere (text-only social shares) | Generated 1200×630 og-image.png + metadata |
| BUG-17 | loading.tsx missing on 6 routes | Skeletons added |
| BUG-18 | Back/edit/delete icon buttons had no accessible name | aria-labels added (12 back buttons + edit/delete) |
| BUG-19 | h-screen (100vh) mobile clipping risk | h-dvh/min-h-dvh |
| BUG-20 | Canonical missing on /login + /register | alternates.canonical added |
| BUG-21 | No WebSite/Organization JSON-LD | Added @graph in root layout (real facts, no ratings) |
| BUG-22 | Nested <main> landmarks on 5 public pages | Page main → div |
| BUG-23 | splitByPercent with percents >100 returned shares > total (latent, F-4) | Normalized inside pure function + 2 new unit tests |
| BUG-24 | Monthly Summary counted future-dated expenses in current month (F-5) | Upper bound added (browser-vs-server tz boundary note remains) |
| BUG-25 | Invalid invite → silent login, no explanation | Invite hint on login + callbackUrl honored |

## P3 — documented / accepted (no code change)
| ID | Item | Disposition |
|---|---|---|
| BUG-26 | CSP unsafe-inline/unsafe-eval + broad connect/img-src | Needed by Next/Tesseract; nonce migration is a future round |
| BUG-27 | Register email enumeration ("already exists") | Rate-limited UX tradeoff; login/reset are safe |
| BUG-28 | Upload MIME check without magic-byte sniffing | Storage not configured yet; revisit on enable |
| BUG-29 | Receipt photos on public storage URLs | Consider signed URLs when storage enabled |
| BUG-30 | Duplicate Change Password (Account + Security) | Owner design decision |
| BUG-31 | Touch targets <44px (BottomNav 38px etc.) | Passes WCAG 2.2 AA; enlarging changes owner-passed design |
| BUG-32 | Auth wordmark inconsistency (forgot/reset text vs logo) | Minor; documented |
| BUG-33 | Sitemap lastmod always "now" | Harmless; documented |
| BUG-34 | 320px hero pill crowding | Cosmetic edge width; documented |
| BUG-35 | No participant-subset / multi-payer in create-expense (F-3) | Product gap — math supports subsets (CSV import has them); owner feature decision |
| BUG-36 | SplitTemplate JSON-string splits; plan as String | Accepted design notes (documented in schema) |

## Regression note
Every fix above was retested via: unit suite 11/11, tsc exit 0, next build exit 0, local header/OG/canonical checks, and (post-deploy) live demo-login + key-page + header verification — see REGRESSION-REPORT.md. Nothing untested is marked passed.
