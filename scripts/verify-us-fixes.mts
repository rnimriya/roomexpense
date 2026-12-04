// @ts-nocheck — standalone verification script (node --experimental-strip-types)
import assert from "node:assert";
import { splitRentEqual, splitRentBySqft, splitRentByIncome, splitRentProrated, prorateShare } from "../lib/rent-split.ts";
import { venmoLink, cashAppLink, upiLink, zelleText } from "../lib/payment-links.ts";
import { parseExpenseCsv } from "../lib/csv-import.ts";

const sum = (xs: { amountCents: number }[]) => xs.reduce((a, x) => a + x.amountCents, 0);

// Rent splits always sum exactly
assert.equal(sum(splitRentEqual(240000, ["a", "b", "c"])), 240000);
assert.deepEqual(splitRentEqual(100, ["a", "b", "c"]).map((s) => s.amountCents), [34, 33, 33]);
const sqft = splitRentBySqft(240000, [
  { userId: "a", sqft: 200 },
  { userId: "b", sqft: 100 },
  { userId: "c", sqft: 100 },
]);
assert.equal(sum(sqft), 240000);
assert.equal(sqft[0].amountCents, 120000);
const income = splitRentByIncome(240000, [
  { userId: "a", income: 4000 },
  { userId: "b", income: 2000 },
]);
assert.equal(sum(income), 240000);
assert.equal(income[0].amountCents, 160000);
const prorated = splitRentProrated(240000, [
  { userId: "a", daysPresent: 30 },
  { userId: "b", daysPresent: 15 },
  { userId: "c", daysPresent: 0 },
]);
assert.equal(sum(prorated), 240000);
assert.equal(prorated[2].amountCents, 0);
assert.equal(prorateShare(80000, 20, 30), 53333);
assert.equal(prorateShare(80000, 45, 30), 80000);
console.log("rent-split OK");

// Deep links
assert.equal(venmoLink("@alice", 1250), "https://venmo.com/alice?txn=pay&amount=12.50&note=Rentify%20settlement");
assert.equal(venmoLink("", 100), null);
assert.equal(cashAppLink("$alice", 1250), "https://cash.app/$alice/12.50");
assert.equal(upiLink("alice@okbank", 1250)?.startsWith("upi://pay?pa=alice%40okbank&am=12.50&cu=INR"), true);
assert.equal(upiLink("not-an-upi", 100), null);
assert.equal(zelleText("alice@example.com", 1250), "alice@example.com — $12.50");
console.log("payment-links OK");

// CSV import
const csv = [
  "Date,Description,Category,Cost,Currency,Paid by,Participants",
  '2026-11-01,"Groceries, weekly",Food,120.50,USD,Alice,"Alice;Bob"',
  "2026-11-02,Rent,Rent,2400,USD,Bob,",
  "2026-11-03,,Food,10,USD,Alice,",
  "2026-11-04,Bad amount,Food,abc,USD,Alice,",
].join("\n");
const parsed = parseExpenseCsv(csv);
assert.equal(parsed.rows.length, 2);
assert.equal(parsed.rows[0].amountCents, 12050);
assert.equal(parsed.rows[0].description, "Groceries, weekly");
assert.deepEqual(parsed.rows[0].participantNames, ["Alice", "Bob"]);
assert.equal(parsed.rows[1].amountCents, 240000);
assert.equal(parsed.skipped.length, 2);
const noHeaders = parseExpenseCsv("foo,bar\n1,2");
assert.equal(noHeaders.rows.length, 0);
assert.equal(noHeaders.skipped.length, 1);
console.log("csv-import OK");

console.log("ALL CHECKS PASSED");
