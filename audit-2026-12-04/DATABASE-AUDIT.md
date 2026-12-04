# Rentify — Database Audit Report (2026-12-04)

Evidence: `findings/db-api-security.md` §1 (full schema table), `findings/business-logic.md`.

## Architecture
17 models + 1 enum (SplitType). Postgres via Prisma (server-side DATABASE_URL, Supabase Mumbai). **Money is Int cents in every money field** — `Expense.totalAmount`, `ExpenseParticipant.amountPaid/amountOwed`, `Settlement.amount`, `SecurityDeposit.amount`, `Payment.amountCents`, `ExpenseEditHistory.previousAmount`. Zero Float/Decimal in schema. Amounts capped at $1M (100,000,000 cents, safely below int4). **This is the correct design — no precision risk.**

## Verified good
- Every FK column indexed (composite or single); no missing FK index.
- `$transaction` on all multi-write money ops: expense+participants, recurring posting, expense update, CSV import, password reset, account delete, payment plan-apply.
- Soft delete on Expense (isDeleted) — financial history preserved; balances/activity/dashboard all filter it (export was the one miss — fixed).
- Account deletion **anonymizes** the User row in a transaction (name/email/password/handles cleared) instead of hard-deleting — Restrict FKs on Expense.creator/Settlement payer/payee make hard delete fail loudly. Good design.
- No N+1 loops found (no await-prisma inside loops); balance engine uses set-based fetches; no `password` field in any client-facing select.
- Balances are **fully derived** (recomputed from participants + settlements) — no stored balance to go stale; edit/delete can never corrupt the ledger (sums always 0).

## Issues
| # | Sev | Issue | Status |
|---|---|---|---|
| DB-1 | P2 | `ExpenseParticipant` had @@index but no @@unique([expenseId,userId]) — duplicate rows DB-possible, would double-count balances | **BLOCKED** — @@unique added in audit commit but the deploy build did not go live (suspected `prisma db push` failure on existing duplicate rows; build log not accessible from this env). Reverted to @@index so all other fixes ship. Next: dedupe via Supabase SQL editor, then re-add @@unique |
| DB-2 | P2 | Apartment delete cascades all financial history incl. Payment rows | **Latent** — no apartment-delete action exists in the app. Documented; if a delete feature is ever added, switch Payment→Apartment to Restrict + archive first |
| DB-3 | P2 | Pagination mostly absent (32 findMany, 8 take) — balance/dashboard load full history | **Accepted** — balances require full history by design (derived model); household scale is small (demo export: 65 expenses/30KB). Dashboard summary now uses a bounded month-window query. Revisit if households reach thousands of expenses |
| DB-4 | P3 | SplitTemplate.splits is a JSON string (no DB validation) | Accepted — app validates membership at creation |
| DB-5 | P3 | Apartment.plan is a free String (deliberate: enum conversion risk in db push) | Accepted — documented in schema; app gates values |
| DB-6 | P3 | VerificationToken has no PK (standard NextAuth shape) | Accepted |

## Supabase / RLS posture
No `@supabase/supabase-js` client anywhere; no anon key usage. App talks to Postgres directly via Prisma (RLS bypassed-by-design on that connection) and to Supabase Storage via REST with the service-role key **server-side only** (upload routes). Real access control is the app layer (`requireUserId`/`requireMembership` on every action — verified). RLS policies are therefore irrelevant unless an anon key is ever exposed. Residual: receipt/avatar photos sit on public storage URLs (unguessable userId+timestamp paths) — consider signed URLs for receipts when storage is configured (P3, documented).

## Backup note (honest)
Supabase **free tier**: no PITR; daily backups are a paid-plan feature on Supabase (free projects get limited/no managed backups depending on plan). Current mitigation: none automated. Recommendation (zero-spend): periodic manual `pg_dump`/export via Supabase dashboard, or the app's own per-user JSON export. Flagged in PRODUCTION-READINESS as an owner decision before primary-domain launch.
