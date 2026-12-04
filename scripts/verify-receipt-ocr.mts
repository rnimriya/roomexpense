// @ts-nocheck — standalone verification script (node --experimental-strip-types)
import assert from "node:assert";
import { parseReceiptText, parseDateToISO } from "../lib/receipt-ocr.ts";

// Typical US grocery receipt
const r1 = parseReceiptText(`WALMART SUPERCENTER
1234 Main Street
Springfield, IL 62701
Date: 12/01/2026  14:32
MILK 1GAL        3.98
BREAD            2.50
EGGS 12CT        4.29
SUBTOTAL        10.77
TAX              0.86
TOTAL           11.63
CASH            20.00
CHANGE           8.37`);
assert.equal(r1.amountCents, 1163, "total line wins over cash/change");
assert.equal(r1.title, "Walmart Supercenter");
assert.equal(r1.dateISO, "2026-12-01");
assert.equal(r1.category, "Groceries");

// Restaurant receipt, Mon dd yyyy date, amount due
const r2 = parseReceiptText(`Joe's Pizza Kitchen
456 Oak Ave
Dec 2, 2026
Pepperoni Pizza   18.99
Garlic Bread       6.50
AMOUNT DUE        25.49`);
assert.equal(r2.amountCents, 2549);
assert.equal(r2.title, "Joe's Pizza Kitchen");
assert.equal(r2.dateISO, "2026-12-02");
assert.equal(r2.category, "Food");

// No total line -> largest money value; ISO date
const r3 = parseReceiptText(`City Electric Utility
2026-11-28
Previous balance  40.00
Current charges   87.25`);
assert.equal(r3.amountCents, 8725);
assert.equal(r3.dateISO, "2026-11-28");
assert.equal(r3.category, "Utilities");

// Subtotal must not be mistaken for total
const r4 = parseReceiptText(`TARGET
11/30/2026
Item A   5.00
SUBTOTAL 5.00
TAX      0.40
TOTAL    5.40`);
assert.equal(r4.amountCents, 540);
assert.equal(r4.title, "Target");

// Garbage text -> nulls, no invented values
const r5 = parseReceiptText(`!!! ??? ###
no numbers here`);
assert.equal(r5.amountCents, null);
assert.equal(r5.dateISO, null);

// Future date rejected
assert.equal(parseDateToISO("12/25/2099"), null);
// dd Mon yyyy
assert.equal(parseDateToISO("5 Dec 2026"), "2026-12-05");
// mm/dd/yy
assert.equal(parseDateToISO("11/28/26"), "2026-11-28");
// Invalid calendar date rejected
assert.equal(parseDateToISO("02/30/2026"), null);
// ISO passthrough
assert.equal(parseDateToISO("2026-12-03"), "2026-12-03");

console.log("ALL RECEIPT-OCR TESTS PASSED");
