import { test } from "node:test";
import assert from "node:assert/strict";

// Pure math helpers live in lib/balances-math.ts (no DB imports), so these
// unit tests run without a database.
// @ts-expect-error Node type-stripping resolves the .ts extension at runtime
const { computeNetBalances, simplifyDebts, splitByPercent, splitEqual } = await import("../lib/balances-math.ts");

test("computeNetBalances: payer is owed back the others' shares", () => {
  const balances = computeNetBalances(
    ["a", "b", "c"],
    [
      { userId: "a", amountPaid: 3000, amountOwed: 1000 },
      { userId: "b", amountPaid: 0, amountOwed: 1000 },
      { userId: "c", amountPaid: 0, amountOwed: 1000 },
    ],
    []
  );
  assert.equal(balances.get("a"), 2000);
  assert.equal(balances.get("b"), -1000);
  assert.equal(balances.get("c"), -1000);
});

test("computeNetBalances: settlements reduce what is owed", () => {
  const balances = computeNetBalances(
    ["a", "b"],
    [
      { userId: "a", amountPaid: 2000, amountOwed: 1000 },
      { userId: "b", amountPaid: 0, amountOwed: 1000 },
    ],
    [{ payerId: "b", payeeId: "a", amount: 1000 }]
  );
  assert.equal(balances.get("a"), 0);
  assert.equal(balances.get("b"), 0);
});

test("simplifyDebts: produces transfers that zero everyone out", () => {
  const net = new Map([
    ["a", 2000],
    ["b", -1000],
    ["c", -1000],
  ]);
  const debts = simplifyDebts(net);
  assert.equal(debts.length, 2);
  const after = new Map(net);
  for (const d of debts) {
    after.set(d.debtor, (after.get(d.debtor) ?? 0) + d.amount);
    after.set(d.creditor, (after.get(d.creditor) ?? 0) - d.amount);
  }
  for (const [, bal] of after) assert.equal(bal, 0);
});

test("splitEqual: distributes remainder cents exactly", () => {
  const shares = splitEqual(1000, 3);
  const total = shares.reduce((s, x) => s + x, 0);
  assert.equal(total, 1000);
  assert.deepEqual([...shares].sort((a, b) => a - b), [333, 333, 334]);
});

test("splitByPercent: sums to the exact total with rounding", () => {
  const shares = splitByPercent(1001, [33.33, 33.33, 33.34]);
  const total = shares.reduce((s, x) => s + x, 0);
  assert.equal(total, 1001);
});

// --- Added in 2026-12-04 deep audit (cases from audit math-tests) ---

test("audit: EQUAL 90000 among 3 -> net A+60000 B-30000 C-30000, sum 0", () => {
  const shares = splitEqual(90000, 3);
  assert.deepEqual(shares, [30000, 30000, 30000]);
  const balances = computeNetBalances(
    ["a", "b", "c"],
    [
      { userId: "a", amountPaid: 90000, amountOwed: shares[0] },
      { userId: "b", amountPaid: 0, amountOwed: shares[1] },
      { userId: "c", amountPaid: 0, amountOwed: shares[2] },
    ],
    []
  );
  assert.equal(balances.get("a"), 60000);
  assert.equal(balances.get("b"), -30000);
  assert.equal(balances.get("c"), -30000);
});

test("audit: partial settlement leaves remainder owed", () => {
  const balances = computeNetBalances(
    ["a", "b"],
    [
      { userId: "a", amountPaid: 20000, amountOwed: 10000 },
      { userId: "b", amountPaid: 0, amountOwed: 10000 },
    ],
    [{ payerId: "b", payeeId: "a", amount: 4000 }]
  );
  assert.equal(balances.get("a"), 6000);
  assert.equal(balances.get("b"), -6000);
});

test("audit: splitEqual 1 cent among 3 -> [1,0,0] exact sum", () => {
  assert.deepEqual(splitEqual(1, 3), [1, 0, 0]);
});

test("audit F-4: splitByPercent with percents summing >100 never exceeds total", () => {
  const shares = splitByPercent(100000, [60, 60]);
  assert.equal(shares.reduce((s, x) => s + x, 0), 100000);
  assert.deepEqual(shares, [50000, 50000]);
});

test("audit F-4: splitByPercent with percents summing <100 still sums to total", () => {
  const shares = splitByPercent(100000, [40, 30, 20]);
  assert.equal(shares.reduce((s, x) => s + x, 0), 100000);
});

test("audit: simplifyDebts collapses a chain A->B->C into one transfer", () => {
  // a owes b 100, b owes c 100 => net a -100, b 0, c +100 => a pays c 100
  const net = new Map([
    ["a", -10000],
    ["b", 0],
    ["c", 10000],
  ]);
  const debts = simplifyDebts(net);
  assert.equal(debts.length, 1);
  assert.equal(debts[0].debtor, "a");
  assert.equal(debts[0].creditor, "c");
  assert.equal(debts[0].amount, 10000);
});
