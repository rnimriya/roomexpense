# Rentify — Load / Stress Test Report (2026-12-04)

## What was executed (real numbers)
Local-only load test against a local `next start` build (127.0.0.1:3100) — **production was never load-tested**. Tool: `findings/local-load-test.mjs` (node fetch, keep-alive). k6 is not installed in this VM; the repo already contains `tests/k6-load-test.js` for future staging use.

Scope: public/static pages only (`/login`, `/`, `/tools/bill-split-calculator`, `/privacy`, `/register`), 200 requests per level after 10-request warmup. Local `.env` has dummy DB credentials, so authenticated DB-backed flows (dashboard, expense create, settle) **cannot** run locally and were **not** load-tested — not claimed as passed.

| Concurrency | Requests | Wall | Throughput | p50 | p95 | p99 | Max | Errors (5xx/conn) |
|---|---|---|---|---|---|---|---|---|
| 10 | 200 | 1.20s | 167 req/s | 36.8ms | 203ms | 290ms | 305ms | 0 |
| 25 | 200 | 1.20s | 167 req/s | 74.9ms | 612ms | 734ms | 761ms | 0 |
| 50 | 200 | 0.85s | 234 req/s | 153ms | 726ms | 781ms | 837ms | 0 |

Status mix at every level: 160× 200, 40× 307 (root redirect) — expected.

## Interpretation
- Zero errors at 50 concurrent on a single local instance (shared-CPU VM) — the app shell is stable under burst public traffic.
- Latency grows with concurrency (single-threaded Node + shared CPU); p95 <800ms even at 50 concurrent locally. Vercel serverless scales horizontally, so production behavior will differ (better throughput, cold-start variance).
- Concurrent expense/settlement integrity under load was **not** tested (no staging DB). Mitigations in code: $transaction on money writes, derived balances (no read-modify-write race on stored balances), settlement overpayment guard reads current debts. A staging-DB concurrency test remains a pre-scale TODO.

## Not executed (honest)
- 100-concurrent level (pointless on this shared-CPU VM for static pages; would measure the VM, not the app).
- Authenticated/DB load, DB connection-pool behavior under load, Supabase free-tier limits under load (connection limits are the real ceiling — Supabase free NANO has modest connection caps; Prisma pooler (6543) is used in prod via DATABASE_URL, DIRECT_URL for migrations).
