# Rentify Audit — Child B: Business Logic Math Tests

Date: 2026-12-04 · Scope: findings only, no code edits, no deploy, no prod DB writes.
Test script: `math-tests.mjs` (same folder). Run: `node math-tests.mjs` → **43 PASS, 0 FAIL**.

Method note (honest): the balance functions are TypeScript. The test script copies the pure
functions **verbatim** (types stripped only) from `lib/balances-math.ts`, `lib/rent-split.ts`,
and the rescale logic of `updateExpenseAction` in `app/actions.ts`, with source citations in
comments. DB-bound code (`getApartmentBalances`, server actions) was verified by reading, not
executed — no DB was touched.

---

## 💰 MONEY TYPE — PASS (prominent finding)

**All money is integer cents (`Int`) in Prisma — no `Float`/`Decimal` anywhere in the schema.**
`grep Float|Decimal prisma/schema.prisma` → zero hits.

| Field | Type |
|---|---|
| `Expense.totalAmount` | `Int` (cents) |
| `ExpenseParticipant.amountPaid / amountOwed` | `Int` (cents) |
| `Settlement.amount` | `Int` (cents) |
| `SecurityDeposit.amount`, `Payment.amountCents`, `ExpenseEditHistory.previousAmount` | `Int` (cents) |

Arithmetic is integer math in cents throughout (`lib/format.ts`: "Amounts are stored in cents
everywhere"; display divides by 100). `assertValidAmount` requires positive integers ≤
`MAX_AMOUNT_CENTS = 100_000_000` ($1M, safely below Postgres int4). This is the correct design —
no float precision risk. **Severity: none. This is a strength.**

One display caveat: `formatCurrency` formats `Math.abs(cents)/100`, so callers must add the sign
themselves (dashboard does: `{netBalance < 0 ? "-" : "+"}`). `SimplifiedDebtsCard` has its own
local formatter without `abs` — amounts there are always positive, fine.

---

## Results by test case (expected computed independently, by hand)

### 1. EQUAL 900 among A,B,C — PASS
Expected shares 300/300/300; net A +600, B −300, C −300. Actual: exact match, sum 0.

### 2. Multiple expenses, different payers/subsets — PASS (with a product limitation, see F-3)
E1 A pays 900 (A,B,C), E2 B pays 600 (B,C only), E3 C pays 1000 (A,B,C,D).
Hand-computed: A +350, B −250, C +150, D −250. Actual: exact match, sum 0.
The math layer handles subsets fine — but see F-3: the create-expense action cannot produce a subset.

### 3. EXACT 500/300/200 of 1000 — PASS
Action validates `sum === totalAmount`, rejects negatives/non-integers, stores `amountOwed` per
member, payer (creator) gets `amountPaid = total`. Net A +500, B −300, C −200. Exact match.

### 4. PERCENTAGE 50/30/20 of 1000 — PASS; bad sums rejected at action layer
Shares 500/300/200 exact. Percentages not summing to 100 → action throws
"Percentages must add up to 100%" (tolerance 0.01). Pure-function behaviour if called unguarded:
sum=90 still distributes the full total via the remainder loop (shares silently scaled up);
**sum=120 returns shares summing to 120% of total** — see F-4 (low severity, currently unreachable).

### 5. Decimal rounding — PASS, no lost cents
`splitEqual` = floor + remainder cents to the first members: 100.00/3 → 33.34/33.33/33.33, sum
exactly 100.00. 1¢/3 → [1,0,0]. `splitByPercent` = floor + largest-remainder distribution, sum
exact. Neither uses `Math.round` per-share (which would lose/invent cents). Correct design.
Minor fairness note: the extra cent always goes to the earliest-joined member(s) (member list is
`orderBy joinedAt asc`) — deterministic, ±1¢, acceptable.

### 6. Settlements — PASS
Full settle B→A 300 after case 1 → A +300, B 0, C −300 ✓. Partial 100 → B −200 ✓.
Multiple settlements → all zero ✓. Over-settlement: math layer alone would flip B to +200
creditor, **but `createSettlementInternal` blocks it** — it checks the amount against the
simplified debt actually owed to that payee and throws "Amount exceeds what you owe". Also blocks
settling someone you don't owe, self-settle, and non-members. Good.

### 7. Member added after transactions — PASS
New member starts at 0; existing balances unchanged (balances derive from participant rows, and
the new member has none). Note: `computeNetBalances` also counts participant rows for users no
longer in `userIds` (ex-members keep their balance in the map) — consistent with
`removeRoommateAction` requiring balance exactly 0 before removal.

### 8. Edit / delete after settlement — CONSISTENT (derived model), but no user warning → F-2
Balances are **fully derived**: `getApartmentBalances` recomputes from `ExpenseParticipant`
(`isDeleted=false, isRecurring=false`) + all `Settlement` rows on every call. There is no stored
balance column to go stale. Edit/delete therefore can never corrupt the ledger; sums stay 0.
But the consequences are silent and surprising (tested):
- Delete expense after B settled 300 → B becomes **+300 creditor**, A −300 debtor. No warning in
  `softDeleteExpenseAction` that settlements exist against it.
- Edit 900→600 after B settled 300 → B's share drops to 200, B becomes +100 creditor. No warning.
Edit rescaling itself is sound: proportional `Math.round` per participant + `fixSum` dumps the
rounding diff on participant[0]; sums verified exact even for odd amounts and 900→1¢ edits.
Edge: `fixSum` always adjusts index 0 regardless of who the payer is — with a single payer this
is harmless in practice (diff is at most a few cents), but a participant[0] with 0 owed could
theoretically be pushed negative if the new total is drastically smaller than the rounding diff —
not reproduced in tests (diff bounded by participant count).

### 9. Money representation — PASS (see top section)

### 10. Simplified debts — PASS
Greedy debtor/creditor matching in `simplifyDebts`. Chain A→B→C collapses to one A→C transfer ✓.
Case-2 graph settles in 3 transfers, applying them zeroes everyone ✓. All-zero → [] ✓.
Caveat (tested): if balances don't sum to 0 (corrupt data), it silently transfers only the
matched portion and strands the residual — acceptable given the sum-to-0 invariant holds by
construction. `SimplifiedDebtsCard.tsx` is display-only; all logic is in `lib/balances-math.ts`.

### 11. Rent split — PASS
Sqft 200/100/100 of 3000 → 1500/750/750 ✓. Income 6k/3k/1k of 1000 → 600/300/100 ✓.
Largest-remainder method: sums always exact, awkward cases verified. All-zero weights fall back
to equal split ✓ (no divide-by-zero). `prorateShare` clamps days to [0, daysInMonth] ✓; note it
uses `Math.round` for a single share, so prorating members independently could drift by a cent or
two vs the total — `splitRentProrated` (weight-based) is the exact-sum path and is what the rent
page uses. Used by `app/rent/page.tsx` and the public rent/bill calculators.

### 12. Dashboard totals / monthly summary — REAL DATA, with two defects → F-1, F-5
Numbers are computed from real expense rows (no mock/hardcoded totals). Dashboard passes
`expenseDate ?? createdAt` as the effective date; MoM trend and deltas are real. Defects:
- **F-1:** dashboard query has `take: 100` — Monthly Summary, trend text, and category breakdown
  silently truncate to the 100 most recent expenses. Net balances are unaffected
  (`getApartmentBalances` fetches all rows). An apartment with >100 expenses in the current+prev
  month window shows wrong (low) summary numbers.
- **F-5:** `MonthlySummaryCard`'s current-month filter has no upper bound — a future-dated
  expense (possible via `expenseDate`/CSV import) counts into "this month". Month boundaries use
  browser-local time (`new Date()` in a client component) while the server-side monthly-summary
  notification uses server time — an expense near midnight on the 1st can land in different months
  for different roommates. Low impact.

---

## Findings (bugs / risks)

| ID | Severity | Finding |
|---|---|---|
| F-1 | **Medium** | Dashboard `take: 100` truncates Monthly Summary + MoM trend for apartments with >100 expenses. Summary under-reports spend; balances unaffected. Fix: aggregate query or raise/remove limit for the summary window. |
| F-2 | **Medium** | Edit/delete of an expense after settlements silently flips who-owes-whom (settler becomes creditor). Ledger stays consistent (derived), but no warning/confirmation. Fix: warn when settlements exist for the apartment, or block delete/edit when settled. |
| F-3 | Low (product gap) | `createExpenseInternal` always splits among **all** apartment members — no participant-subset selection, and payer is always the creator (no multi-payer, no "paid by someone else"). Subsets only exist via CSV import. Math supports subsets; UI/action doesn't expose them. |
| F-4 | Low (latent) | `splitByPercent` with percents summing >100 returns shares exceeding the total (remainder loop only adds). Currently unreachable — action validates sum≈100 and templates validate too. Harden the pure function anyway. |
| F-5 | Low | Monthly Summary: future-dated expenses count in current month (no upper bound); month boundary in browser-local time vs server time in the summary notification. |
| F-6 | Info | `splitEqual` extra cent always to earliest-joined member — deterministic ±1¢ unfairness, acceptable. |
| F-7 | Info | Recurring templates are excluded from balances (`isRecurring=false` filter) and materialised copies are posted by `lazyTriggerRecurringExpenses` — correct, no double-count. Copies inherit the template's participant rows verbatim, so a member who joined after the template was created is not included in recurring copies. |

## Test output (real run)

```
=== Case 1: A pays 900.00 EQUAL among A,B,C ===
PASS  1a splitEqual(90000,3) shares
PASS  1b net balances A+60000 B-30000 C-30000
PASS  1c balances sum to 0

=== Case 2: multiple expenses, different payers/subsets, sum==0 ===
PASS  2a net balances
PASS  2b sum == 0

=== Case 3: EXACT split 1000 -> 500/300/200 ===
PASS  3a net balances A+50000 B-30000 C-20000
PASS  3b sum == 0

=== Case 4: PERCENTAGE 50/30/20 of 1000; and bad sums ===
PASS  4a splitByPercent(100000,[50,30,20])
      [info] splitByPercent sum=90 -> [43334,33333,23333] sum=100000 (action rejects)
      [info] splitByPercent sum=120 -> [60000,60000] sum=120000 (action rejects)
PASS  4b pure fn sum=120 EXCEEDS total (bug if called unguarded)
PASS  4c pure fn sum=90 still distributes full total (remainder loop)

=== Case 5: Decimal rounding — 100.00 among 3 ===
PASS  5a splitEqual(10000,3) = 3334/3333/3333 (extra cent to first)
PASS  5b sum == 10000 exactly
PASS  5c splitEqual(10001,3)
PASS  5d sum == 10001
PASS  5e splitByPercent(10000,[33.33,33.33,33.34]) sum exact
PASS  5f 1 cent among 3 -> [1,0,0], sum 1

=== Case 6: Settlements ===
PASS  6a B settles 300 to A: A+30000 B0 C-30000
PASS  6b partial 100: A+50000 B-20000 C-30000
PASS  6c both settle: all zero
PASS  6d over-settle math: B flips to +20000 creditor, A +10000
PASS  6e over-settle sum still 0

=== Case 7: Member added after transactions ===
PASS  7a new member D balance 0
PASS  7b old balances unchanged

=== Case 8: Edit / delete after settlement (derived balances) ===
PASS  8a delete-after-settle: B +30000 (overpaid), A -30000, C 0
PASS  8b edit rescale 900->600 owed 200 each, A paid 600
PASS  8c edit-after-settle balances: A+10000 B+10000 C-20000
PASS  8d edit odd amounts: owed sum == new total
PASS  8e edit odd amounts: paid sum == new total
PASS  8f edit to 1 cent: sums still exact

=== Case 10: Simplified debts (greedy) ===
PASS  10a chain collapses to 1 transfer A->C 10000
PASS  10b case3 debts: B->A 30000, C->A 20000
PASS  10c case2 debts zero everyone
PASS  10d all-zero balances -> no debts
PASS  10e non-zero-sum input: partial transfer only

=== Case 11: Rent split ===
PASS  11a sqft 200/100/100 of 300000
PASS  11b income 6k/3k/1k of 100000
PASS  11c awkward sqft sum exact
PASS  11d zero sqft falls back to equal 30000 each
PASS  11e prorateShare(30000,10,30)
PASS  11f prorateShare clamps days>month
PASS  11g prorateShare(10000,1,3) rounds 3333.33->3333

=== Case 12: Monthly summary month-boundary logic ===
PASS  12a prev month = [nov30]
PASS  12b current month includes FUTURE Jan expense (no upper bound)

=== SUMMARY: 43 PASS, 0 FAIL ===
```

(Full expected-vs-actual output is reproducible by running `node math-tests.mjs`.)
