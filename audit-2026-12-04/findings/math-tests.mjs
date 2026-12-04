// Rentify business-logic math tests — audit 2026-12-04 (Child B)
// Pure functions below are copied VERBATIM from source (types stripped only):
//   - computeNetBalances, simplifyDebts, splitByPercent, splitEqual
//     from lib/balances-math.ts (lines 10-86)
//   - largestRemainder, splitRentEqual, splitRentBySqft, splitRentByIncome,
//     prorateShare, splitRentProrated from lib/rent-split.ts (lines 10-86)
//   - updateExpense scale/fixSum logic from app/actions.ts updateExpenseAction
// All amounts in CENTS (Int), matching the Prisma schema.
// Run: node math-tests.mjs

// ---- verbatim from lib/balances-math.ts ----
function computeNetBalances(userIds, participants, settlements) {
  const balances = new Map();
  for (const id of userIds) balances.set(id, 0);
  for (const p of participants) {
    balances.set(p.userId, (balances.get(p.userId) ?? 0) + p.amountPaid - p.amountOwed);
  }
  for (const s of settlements) {
    balances.set(s.payerId, (balances.get(s.payerId) ?? 0) + s.amount);
    balances.set(s.payeeId, (balances.get(s.payeeId) ?? 0) - s.amount);
  }
  return balances;
}

function simplifyDebts(netBalances) {
  const debtors = Array.from(netBalances.entries())
    .filter(([, bal]) => bal < 0)
    .sort((a, b) => a[1] - b[1]);
  const creditors = Array.from(netBalances.entries())
    .filter(([, bal]) => bal > 0)
    .sort((a, b) => b[1] - a[1]);
  const working = new Map(netBalances);
  const debts = [];
  let i = 0;
  let j = 0;
  while (i < debtors.length && j < creditors.length) {
    const debtorId = debtors[i][0];
    const creditorId = creditors[j][0];
    const debtorBal = working.get(debtorId) ?? 0;
    const creditorBal = working.get(creditorId) ?? 0;
    const amount = Math.min(-debtorBal, creditorBal);
    if (amount > 0) {
      debts.push({ debtor: debtorId, creditor: creditorId, amount });
      working.set(debtorId, debtorBal + amount);
      working.set(creditorId, creditorBal - amount);
    }
    if ((working.get(debtorId) ?? 0) === 0) i++;
    if ((working.get(creditorId) ?? 0) === 0) j++;
  }
  return debts;
}

function splitByPercent(total, percents) {
  const raw = percents.map((p) => (total * p) / 100);
  const floored = raw.map((v) => Math.floor(v));
  let remainder = total - floored.reduce((a, b) => a + b, 0);
  const order = raw
    .map((v, idx) => ({ idx, frac: v - Math.floor(v) }))
    .sort((a, b) => b.frac - a.frac);
  let k = 0;
  while (remainder > 0 && order.length > 0) {
    floored[order[k % order.length].idx] += 1;
    remainder -= 1;
    k += 1;
  }
  return floored;
}

function splitEqual(total, count) {
  if (count <= 0) return [];
  const base = Math.floor(total / count);
  const remainder = total - base * count;
  return Array.from({ length: count }, (_, i) => base + (i < remainder ? 1 : 0));
}

// ---- verbatim from lib/rent-split.ts ----
function largestRemainder(totalCents, weights) {
  const totalWeight = weights.reduce((a, b) => a + b, 0);
  if (totalWeight <= 0) {
    return largestRemainder(totalCents, weights.map(() => 1));
  }
  const exact = weights.map((w) => (totalCents * w) / totalWeight);
  const floors = exact.map((v) => Math.floor(v));
  let remainder = totalCents - floors.reduce((a, b) => a + b, 0);
  const order = exact
    .map((v, i) => ({ i, frac: v - Math.floor(v) }))
    .sort((a, b) => b.frac - a.frac);
  const result = [...floors];
  for (const { i } of order) {
    if (remainder <= 0) break;
    result[i] += 1;
    remainder -= 1;
  }
  return result;
}
function splitRentBySqft(totalCents, rooms) {
  const shares = largestRemainder(totalCents, rooms.map((r) => Math.max(0, r.sqft || 0)));
  return rooms.map((r, i) => ({ userId: r.userId, amountCents: shares[i] }));
}
function splitRentByIncome(totalCents, incomes) {
  const shares = largestRemainder(totalCents, incomes.map((r) => Math.max(0, r.income || 0)));
  return incomes.map((r, i) => ({ userId: r.userId, amountCents: shares[i] }));
}
function prorateShare(fullShareCents, daysPresent, daysInMonth) {
  if (daysInMonth <= 0) return fullShareCents;
  const clamped = Math.max(0, Math.min(daysPresent, daysInMonth));
  return Math.round((fullShareCents * clamped) / daysInMonth);
}

// ---- verbatim logic from app/actions.ts updateExpenseAction ----
function editExpenseRescale(oldTotal, newTotal, participants) {
  const scale = (value) => (oldTotal > 0 ? Math.round((value * newTotal) / oldTotal) : 0);
  let owed = participants.map((p) => scale(p.amountOwed));
  let paid = participants.map((p) => scale(p.amountPaid));
  const fixSum = (arr) => {
    const diff = newTotal - arr.reduce((a, b) => a + b, 0);
    if (arr.length > 0) arr[0] += diff;
    return arr;
  };
  owed = fixSum(owed);
  paid = fixSum(paid);
  return participants.map((p, i) => ({ userId: p.userId, amountPaid: paid[i], amountOwed: owed[i] }));
}

// ---- test harness ----
let pass = 0, fail = 0;
const results = [];
function check(name, expected, actual) {
  const ok = JSON.stringify(expected) === JSON.stringify(actual);
  if (ok) pass++; else fail++;
  results.push({ name, ok, expected, actual });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}`);
  console.log(`      expected: ${JSON.stringify(expected)}`);
  console.log(`      actual:   ${JSON.stringify(actual)}`);
}
const sumMap = (m) => [...m.values()].reduce((a, b) => a + b, 0);
const toObj = (m) => Object.fromEntries([...m.entries()].sort());

console.log("=== Case 1: A pays 900.00 EQUAL among A,B,C ===");
{
  const owed = splitEqual(90000, 3);
  check("1a splitEqual(90000,3) shares", [30000, 30000, 30000], owed);
  const parts = [
    { userId: "A", amountPaid: 90000, amountOwed: owed[0] },
    { userId: "B", amountPaid: 0, amountOwed: owed[1] },
    { userId: "C", amountPaid: 0, amountOwed: owed[2] },
  ];
  const bal = computeNetBalances(["A", "B", "C"], parts, []);
  check("1b net balances A+60000 B-30000 C-30000", { A: 60000, B: -30000, C: -30000 }, toObj(bal));
  check("1c balances sum to 0", 0, sumMap(bal));
}

console.log("\n=== Case 2: multiple expenses, different payers/subsets, sum==0 ===");
{
  // E1: A pays 900 EQUAL A,B,C (300 each)
  // E2: B pays 600 EQUAL B,C only (300 each)  [subset — only possible via CSV import / DB; createExpense always includes ALL members]
  // E3: C pays 1000 EQUAL A,B,C,D (250 each)
  // Hand calc:
  //  A: +900-300 (E1) +0 (E2) -250 (E3) = +350
  //  B: -300 (E1) +600-300 (E2) -250 (E3) = -250
  //  C: -300 (E1) -300 (E2) +1000-250 (E3) = +150
  //  D: 0 +0 -250 = -250   Sum = 350-250+150-250 = 0
  const parts = [
    { userId: "A", amountPaid: 90000, amountOwed: 30000 },
    { userId: "B", amountPaid: 0, amountOwed: 30000 },
    { userId: "C", amountPaid: 0, amountOwed: 30000 },
    { userId: "B", amountPaid: 60000, amountOwed: 30000 },
    { userId: "C", amountPaid: 0, amountOwed: 30000 },
    { userId: "C", amountPaid: 100000, amountOwed: 25000 },
    { userId: "A", amountPaid: 0, amountOwed: 25000 },
    { userId: "B", amountPaid: 0, amountOwed: 25000 },
    { userId: "D", amountPaid: 0, amountOwed: 25000 },
  ];
  const bal = computeNetBalances(["A", "B", "C", "D"], parts, []);
  check("2a net balances", { A: 35000, B: -25000, C: 15000, D: -25000 }, toObj(bal));
  check("2b sum == 0", 0, sumMap(bal));
}

console.log("\n=== Case 3: EXACT split 1000 -> 500/300/200 ===");
{
  // Action validates sum === total, stores amountOwed per member, payer=creator pays all.
  const parts = [
    { userId: "A", amountPaid: 100000, amountOwed: 50000 },
    { userId: "B", amountPaid: 0, amountOwed: 30000 },
    { userId: "C", amountPaid: 0, amountOwed: 20000 },
  ];
  const bal = computeNetBalances(["A", "B", "C"], parts, []);
  check("3a net balances A+50000 B-30000 C-20000", { A: 50000, B: -30000, C: -20000 }, toObj(bal));
  check("3b sum == 0", 0, sumMap(bal));
}

console.log("\n=== Case 4: PERCENTAGE 50/30/20 of 1000; and bad sums ===");
{
  check("4a splitByPercent(100000,[50,30,20])", [50000, 30000, 20000], splitByPercent(100000, [50, 30, 20]));
  // Percentages NOT summing to 100: pure function behaviour
  const under = splitByPercent(100000, [40, 30, 20]); // sum 90
  console.log(`      [info] splitByPercent sum=90 -> ${JSON.stringify(under)} sum=${under.reduce((a,b)=>a+b,0)} (action rejects: |sum-100|>0.01)`);
  const over = splitByPercent(100000, [60, 60]); // sum 120
  console.log(`      [info] splitByPercent sum=120 -> ${JSON.stringify(over)} sum=${over.reduce((a,b)=>a+b,0)} (action rejects)`);
  check("4b pure fn sum=120 EXCEEDS total (bug if called unguarded)", 120000, over.reduce((a, b) => a + b, 0));
  check("4c pure fn sum=90 still distributes full total (remainder loop)", 100000, under.reduce((a, b) => a + b, 0));
}

console.log("\n=== Case 5: Decimal rounding — 100.00 among 3 ===");
{
  const s = splitEqual(10000, 3);
  check("5a splitEqual(10000,3) = 3334/3333/3333 (extra cent to first)", [3334, 3333, 3333], s);
  check("5b sum == 10000 exactly", 10000, s.reduce((a, b) => a + b, 0));
  const s2 = splitEqual(10001, 3);
  check("5c splitEqual(10001,3)", [3334, 3334, 3333], s2);
  check("5d sum == 10001", 10001, s2.reduce((a, b) => a + b, 0));
  const p = splitByPercent(10000, [33.33, 33.33, 33.34]);
  check("5e splitByPercent(10000,[33.33,33.33,33.34]) sum exact", 10000, p.reduce((a, b) => a + b, 0));
  console.log(`      [info] percent shares: ${JSON.stringify(p)}`);
  const oneCent = splitEqual(1, 3);
  check("5f 1 cent among 3 -> [1,0,0], sum 1", [1, 0, 0], oneCent);
}

console.log("\n=== Case 6: Settlements ===");
{
  const parts = [
    { userId: "A", amountPaid: 90000, amountOwed: 30000 },
    { userId: "B", amountPaid: 0, amountOwed: 30000 },
    { userId: "C", amountPaid: 0, amountOwed: 30000 },
  ];
  // 6a full settle B->A 300
  let bal = computeNetBalances(["A", "B", "C"], parts, [{ payerId: "B", payeeId: "A", amount: 30000 }]);
  check("6a B settles 300 to A: A+30000 B0 C-30000", { A: 30000, B: 0, C: -30000 }, toObj(bal));
  // 6b partial 100
  bal = computeNetBalances(["A", "B", "C"], parts, [{ payerId: "B", payeeId: "A", amount: 10000 }]);
  check("6b partial 100: A+50000 B-20000 C-30000", { A: 50000, B: -20000, C: -30000 }, toObj(bal));
  // 6c multiple settlements: B->A 300, C->A 300
  bal = computeNetBalances(["A", "B", "C"], parts, [
    { payerId: "B", payeeId: "A", amount: 30000 },
    { payerId: "C", payeeId: "A", amount: 30000 },
  ]);
  check("6c both settle: all zero", { A: 0, B: 0, C: 0 }, toObj(bal));
  // 6d over-settlement at math layer: B->A 500 (owed only 300)
  bal = computeNetBalances(["A", "B", "C"], parts, [{ payerId: "B", payeeId: "A", amount: 50000 }]);
  check("6d over-settle math: B flips to +20000 creditor, A +10000", { A: 10000, B: 20000, C: -30000 }, toObj(bal));
  console.log("      [info] createSettlementInternal BLOCKS this: amount > simplified debt owed -> error. Math layer alone allows it.");
  check("6e over-settle sum still 0", 0, sumMap(bal));
}

console.log("\n=== Case 7: Member added after transactions ===");
{
  const parts = [
    { userId: "A", amountPaid: 90000, amountOwed: 30000 },
    { userId: "B", amountPaid: 0, amountOwed: 30000 },
    { userId: "C", amountPaid: 0, amountOwed: 30000 },
  ];
  const before = computeNetBalances(["A", "B", "C"], parts, []);
  const after = computeNetBalances(["A", "B", "C", "D"], parts, []);
  check("7a new member D balance 0", 0, after.get("D"));
  check("7b old balances unchanged", { A: 60000, B: -30000, C: -30000, D: 0 }, toObj(after));
  console.log(`      [info] before=${JSON.stringify(toObj(before))}`);
}

console.log("\n=== Case 8: Edit / delete after settlement (derived balances) ===");
{
  // Balances are DERIVED: getApartmentBalances recomputes from ExpenseParticipant
  // (isDeleted=false, isRecurring=false) + all Settlements on every call. No stored balance column.
  const parts = [
    { userId: "A", amountPaid: 90000, amountOwed: 30000 },
    { userId: "B", amountPaid: 0, amountOwed: 30000 },
    { userId: "C", amountPaid: 0, amountOwed: 30000 },
  ];
  const settle = [{ payerId: "B", payeeId: "A", amount: 30000 }];
  // Delete expense after settlement -> participants excluded, settlement remains:
  const afterDelete = computeNetBalances(["A", "B", "C"], [], settle);
  check("8a delete-after-settle: B +30000 (overpaid), A -30000, C 0", { A: -30000, B: 30000, C: 0 }, toObj(afterDelete));
  console.log("      [info] Consistent (sum 0) but surprising: B now appears owed 300 by A. No guard/warning in softDeleteExpenseAction.");
  // Edit expense 900 -> 600 after B settled 300. Rescale logic:
  const edited = editExpenseRescale(90000, 60000, parts);
  check("8b edit rescale 900->600 owed 200 each, A paid 600", [
    { userId: "A", amountPaid: 60000, amountOwed: 20000 },
    { userId: "B", amountPaid: 0, amountOwed: 20000 },
    { userId: "C", amountPaid: 0, amountOwed: 20000 },
  ], edited);
  const afterEdit = computeNetBalances(["A", "B", "C"], edited, settle);
  check("8c edit-after-settle balances: A+10000 B+10000 C-20000", { A: 10000, B: 10000, C: -20000 }, toObj(afterEdit));
  console.log("      [info] B settled 300 but new share is 200 -> B is +100 creditor. Derived model stays consistent; no user warning.");
  // Edit rounding stress: 10000 (3334/3333/3333) edited to 10001
  const odd = [
    { userId: "A", amountPaid: 10000, amountOwed: 3334 },
    { userId: "B", amountPaid: 0, amountOwed: 3333 },
    { userId: "C", amountPaid: 0, amountOwed: 3333 },
  ];
  const oddEdited = editExpenseRescale(10000, 10001, odd);
  const owedSum = oddEdited.reduce((a, p) => a + p.amountOwed, 0);
  const paidSum = oddEdited.reduce((a, p) => a + p.amountPaid, 0);
  check("8d edit odd amounts: owed sum == new total", 10001, owedSum);
  check("8e edit odd amounts: paid sum == new total", 10001, paidSum);
  console.log(`      [info] odd edited: ${JSON.stringify(oddEdited)}`);
  // Edit to tiny total: can fixSum make first participant negative?
  const tiny = editExpenseRescale(90000, 1, parts);
  console.log(`      [info] edit 900->0.01: ${JSON.stringify(tiny)}`);
  check("8f edit to 1 cent: sums still exact", 1, tiny.reduce((a, p) => a + p.amountOwed, 0));
}

console.log("\n=== Case 10: Simplified debts (greedy) ===");
{
  // Chain: A owes B 100, B owes C 100 -> net A-100 B0 C+100 -> single A->C 100
  const net1 = new Map([["A", -10000], ["B", 0], ["C", 10000]]);
  check("10a chain collapses to 1 transfer A->C 10000", [{ debtor: "A", creditor: "C", amount: 10000 }], simplifyDebts(net1));
  // Sample graph: A+500 B-300 C-200 (case 3)
  const net2 = new Map([["A", 50000], ["B", -30000], ["C", -20000]]);
  const d2 = simplifyDebts(net2);
  check("10b case3 debts: B->A 30000, C->A 20000", [
    { debtor: "B", creditor: "A", amount: 30000 },
    { debtor: "C", creditor: "A", amount: 20000 },
  ], d2);
  // Bigger: A+350 B-250 C+150 D-250 (case 2) -> verify applying debts zeroes everyone
  const net3 = new Map([["A", 35000], ["B", -25000], ["C", 15000], ["D", -25000]]);
  const d3 = simplifyDebts(net3);
  const work = new Map(net3);
  for (const d of d3) { work.set(d.debtor, work.get(d.debtor) + d.amount); work.set(d.creditor, work.get(d.creditor) - d.amount); }
  check("10c case2 debts zero everyone", { A: 0, B: 0, C: 0, D: 0 }, toObj(work));
  console.log(`      [info] case2 transfers (${d3.length}): ${JSON.stringify(d3)}`);
  check("10d all-zero balances -> no debts", [], simplifyDebts(new Map([["A", 0], ["B", 0]])));
  // Non-zero-sum input (corrupt data): A+100 B-50 -> only 50 transferable, 50 stranded
  const bad = simplifyDebts(new Map([["A", 10000], ["B", -5000]]));
  check("10e non-zero-sum input: partial transfer only", [{ debtor: "B", creditor: "A", amount: 5000 }], bad);
  console.log("      [info] simplifyDebts silently leaves residual if balances don't sum to 0 — relies on invariant.");
}

console.log("\n=== Case 11: Rent split ===");
{
  // Sqft: total 3000.00, rooms 200/100/100 sqft -> 1500/750/750
  const sq = splitRentBySqft(300000, [
    { userId: "A", sqft: 200 }, { userId: "B", sqft: 100 }, { userId: "C", sqft: 100 },
  ]);
  check("11a sqft 200/100/100 of 300000", [
    { userId: "A", amountCents: 150000 }, { userId: "B", amountCents: 75000 }, { userId: "C", amountCents: 75000 },
  ], sq);
  // Income: 6000/3000/1000 of 1000.00 -> 600/300/100
  const inc = splitRentByIncome(100000, [
    { userId: "A", income: 6000 }, { userId: "B", income: 3000 }, { userId: "C", income: 1000 },
  ]);
  check("11b income 6k/3k/1k of 100000", [
    { userId: "A", amountCents: 60000 }, { userId: "B", amountCents: 30000 }, { userId: "C", amountCents: 10000 },
  ], inc);
  // Awkward: 100.00 by sqft 1/1/1 -> 3334/3333/3333 sum exact
  const awk = splitRentBySqft(10000, [
    { userId: "A", sqft: 1 }, { userId: "B", sqft: 1 }, { userId: "C", sqft: 1 },
  ]);
  check("11c awkward sqft sum exact", 10000, awk.reduce((a, s) => a + s.amountCents, 0));
  console.log(`      [info] awkward: ${JSON.stringify(awk)}`);
  // All-zero weights -> equal fallback
  const zero = splitRentBySqft(90000, [
    { userId: "A", sqft: 0 }, { userId: "B", sqft: 0 }, { userId: "C", sqft: 0 },
  ]);
  check("11d zero sqft falls back to equal 30000 each", [30000, 30000, 30000], zero.map((s) => s.amountCents));
  // Prorate: full share 300.00, 10 of 30 days -> 100.00
  check("11e prorateShare(30000,10,30)", 10000, prorateShare(30000, 10, 30));
  check("11f prorateShare clamps days>month", 30000, prorateShare(30000, 45, 30));
  check("11g prorateShare(10000,1,3) rounds 3333.33->3333", 3333, prorateShare(10000, 1, 3));
}

console.log("\n=== Case 12: Monthly summary month-boundary logic (replicated filter) ===");
{
  // MonthlySummaryCard: currentMonth = createdAt >= startOfCurrentMonth (local time, no upper bound)
  // prevMonth = >= startOfPrev && < startOfCurrent. Dashboard passes (expenseDate ?? createdAt).
  const now = new Date(2026, 11, 15, 12, 0, 0); // Dec 15 2026 local
  const startCur = new Date(now.getFullYear(), now.getMonth(), 1);
  const startPrev = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const exps = [
    { id: "nov30", createdAt: new Date(2026, 10, 30, 23, 59).toISOString(), totalAmount: 100 },
    { id: "dec01", createdAt: new Date(2026, 11, 1, 0, 0).toISOString(), totalAmount: 200 },
    { id: "dec31", createdAt: new Date(2026, 11, 31, 23, 59).toISOString(), totalAmount: 400 },
    { id: "jan01-future", createdAt: new Date(2027, 0, 1, 0, 0).toISOString(), totalAmount: 800 },
  ];
  const cur = exps.filter((e) => new Date(e.createdAt) >= startCur);
  const prev = exps.filter((e) => { const d = new Date(e.createdAt); return d >= startPrev && d < startCur; });
  check("12a prev month = [nov30]", ["nov30"], prev.map((e) => e.id));
  check("12b current month includes FUTURE Jan expense (no upper bound)", ["dec01", "dec31", "jan01-future"], cur.map((e) => e.id));
  console.log("      [info] Dashboard query take:100 — summary silently truncates beyond 100 most-recent expenses.");
}

console.log(`\n=== SUMMARY: ${pass} PASS, ${fail} FAIL ===`);
process.exit(fail > 0 ? 1 : 0);
