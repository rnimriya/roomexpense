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
