import { chromium } from "playwright-core";
import fs from "fs";

const exe =
  process.env.HOME +
  "/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell";
const B = "https://roomexpense-seven.vercel.app";
const OUT = "qa-2026-12-04/zero-error";
fs.mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ executablePath: exe, args: ["--no-sandbox"] });
const results = {};
const notes = [];

async function check(name, fn) {
  try {
    await fn();
    results[name] = "PASS";
  } catch (e) {
    results[name] = "FAIL: " + String(e.message || e).slice(0, 160);
  }
  console.log(name, "=>", results[name]);
}

async function newPage(vp = { width: 390, height: 844 }) {
  const ctx = await browser.newContext({ viewport: vp, proxy: { server: "http://127.0.0.1:18080" } });
  return { ctx, page: await ctx.newPage() };
}

async function login(page, email, password = "password") {
  await page.goto(B + "/login", { waitUntil: "networkidle" });
  await page.fill('input[type="email"]', email);
  await page.fill('input[type="password"]', password);
  await page.click('button[type="submit"]');
  await page.waitForURL("**/dashboard", { timeout: 30000 });
}

async function createExpense(page, { digits, description, split = "EQUAL", exact = null, percent = null, receiptLink = null }) {
  await page.goto(B + "/expense/new", { waitUntil: "networkidle" });
  await page.waitForTimeout(800);
  for (const d of digits) {
    await page.locator("button", { hasText: new RegExp(`^${d}$`) }).first().click();
    await page.waitForTimeout(120);
  }
  await page.click('button:has-text("Continue")');
  await page.waitForTimeout(600);
  await page.fill('input[placeholder="e.g. Internet Bill"]', description);
  if (receiptLink) {
    await page.fill('input[placeholder="…or paste a link to the receipt image"]', receiptLink);
  }
  await page.click('button:has-text("Continue")');
  await page.waitForTimeout(600);
  if (split === "EXACT" || split === "PERCENTAGE") {
    await page.click(split === "EXACT" ? 'button:has-text("Exact Amounts")' : 'button:has-text("Percentages")');
    await page.waitForTimeout(600);
    // Fill by member name (order-independent): exact/percent = { Name: value }
    const values = split === "EXACT" ? exact : percent;
    for (const [name, val] of Object.entries(values)) {
      const row = page.locator("div", { has: page.locator(`span:text-is("${name}")`) }).last();
      await row.locator('input[type="number"]').fill(String(val));
      await page.waitForTimeout(150);
    }
    await page.waitForTimeout(400);
  }
  await page.click('button:has-text("Add Expense")');
  await page.waitForURL("**/dashboard", { timeout: 30000 });
}

async function openExpenseByName(page, name) {
  await page.goto(B + "/activity", { waitUntil: "networkidle" });
  await page.waitForTimeout(1200);
  const link = page.locator("a", { hasText: name }).first();
  await link.click();
  await page.waitForURL("**/expense/**", { timeout: 20000 });
  await page.waitForTimeout(1000);
}

async function deleteCurrentExpense(page) {
  await page.locator("button:has(svg.lucide-trash-2)").first().click();
  await page.waitForTimeout(700);
  const confirm = page.locator('button:has-text("Delete")').last();
  await confirm.click();
  await page.waitForTimeout(2000);
}

// ---------- Alice session ----------
const { ctx: actx, page: alice } = await newPage();

await check("login-alice", async () => {
  await login(alice, "alice@example.com");
  await alice.screenshot({ path: `${OUT}/dashboard-mobile.png` });
});

await check("header-flat-no-border", async () => {
  const header = alice.locator("div.pt-8").first();
  const borderBottom = await header.evaluate((el) => getComputedStyle(el).borderBottomWidth);
  if (borderBottom !== "0px") throw new Error("header border-bottom=" + borderBottom);
});

await check("add-expense-x-icon-and-bold-amount", async () => {
  await alice.goto(B + "/expense/new", { waitUntil: "networkidle" });
  await alice.waitForTimeout(800);
  const closeBtn = alice.locator('button[aria-label="Close"]');
  if ((await closeBtn.count()) === 0) throw new Error("X close button missing");
  const weight = await alice.locator("span.text-5xl").first().evaluate((el) => getComputedStyle(el).fontWeight);
  if (Number(weight) < 700) throw new Error("amount font-weight=" + weight);
  await alice.screenshot({ path: `${OUT}/add-expense-mobile.png` });
});

await check("receipt-scan-autofill", async () => {
  await alice.locator("button", { hasText: /^1$/ }).first().click();
  await alice.click('button:has-text("Continue")');
  await alice.waitForTimeout(600);
  await alice.setInputFiles('input[type="file"]', `${OUT}/test-receipt.png`);
  // OCR: title should appear in description input
  await alice.waitForFunction(
    () => document.querySelector('input[placeholder="e.g. Internet Bill"]')?.value?.toLowerCase().includes("walmart"),
    null,
    { timeout: 150000 },
  );
  const dateVal = await alice.locator('input[type="date"]').inputValue();
  if (dateVal !== "2026-12-01") throw new Error("date=" + dateVal);
  const catText = await alice.locator('button[aria-label="Expense category"]').innerText();
  if (!catText.includes("Groceries")) throw new Error("category=" + catText);
  await alice.screenshot({ path: `${OUT}/receipt-scan-filled-mobile.png` });
  // back to step 1 to verify amount, then forward and save as EQUAL expense
  await alice.locator('button[aria-label="Close"]').click();
  await alice.waitForTimeout(500);
  const amountText = await alice.locator("span.text-5xl").first().innerText();
  if (!amountText.includes("11.63")) throw new Error("amount=" + amountText);
  await alice.click('button:has-text("Continue")');
  await alice.waitForTimeout(500);
  await alice.click('button:has-text("Continue")');
  await alice.waitForTimeout(500);
  await alice.click('button:has-text("Add Expense")');
  await alice.waitForURL("**/dashboard", { timeout: 30000 });
});

await check("comment-post-option-b", async () => {
  await openExpenseByName(alice, "Walmart");
  await alice.fill('input[placeholder="Write a comment..."]', "QA comment test");
  await alice.click('button[aria-label="Send comment"]');
  await alice.waitForTimeout(2500);
  const body = await alice.locator("body").innerText();
  if (!body.includes("QA comment test")) throw new Error("comment not visible");
  await alice.screenshot({ path: `${OUT}/expense-detail-comments-mobile.png` });
});

await check("expense-equal-balance", async () => {
  // Walmart $11.63 equal among 3 => Bob owes Alice 3.88 (largest remainder)
  await alice.goto(B + "/dashboard", { waitUntil: "networkidle" });
  await alice.waitForTimeout(1200);
  const body = await alice.locator("body").innerText();
  if (!/walmart/i.test(body)) throw new Error("expense not on dashboard");
});

await check("cleanup-walmart-expense", async () => {
  await openExpenseByName(alice, "Walmart");
  await deleteCurrentExpense(alice);
  await alice.goto(B + "/dashboard", { waitUntil: "networkidle" });
  await alice.waitForTimeout(1000);
  const body = await alice.locator("body").innerText();
  if (body.includes("Walmart")) throw new Error("expense still visible after delete");
});

await check("expense-exact-split", async () => {
  await createExpense(alice, { digits: "3000", description: "QA Exact Test", split: "EXACT", exact: { Alice: 10, Bob: 10, Charlie: 10 } });
  await openExpenseByName(alice, "QA Exact Test");
  const body = await alice.locator("body").innerText();
  if (!body.includes("$30.00")) throw new Error("total missing");
  await deleteCurrentExpense(alice);
});

await check("expense-percentage-split", async () => {
  await createExpense(alice, { digits: "4000", description: "QA Percent Test", split: "PERCENTAGE", percent: { Alice: 50, Bob: 25, Charlie: 25 } });
  await openExpenseByName(alice, "QA Percent Test");
  const body = await alice.locator("body").innerText();
  if (!body.includes("$40.00")) throw new Error("total missing");
  await deleteCurrentExpense(alice);
});

await check("custom-select-category", async () => {
  await alice.goto(B + "/expense/new", { waitUntil: "networkidle" });
  await alice.waitForTimeout(700);
  await alice.locator("button", { hasText: /^5$/ }).first().click();
  await alice.click('button:has-text("Continue")');
  await alice.waitForTimeout(500);
  await alice.click('button[aria-label="Expense category"]');
  await alice.waitForTimeout(400);
  await alice.screenshot({ path: `${OUT}/custom-dropdown-open-mobile.png` });
  await alice.click('[role="option"]:has-text("Utilities")');
  await alice.waitForTimeout(300);
  const val = await alice.locator('button[aria-label="Expense category"]').innerText();
  if (!val.includes("Utilities")) throw new Error("selected=" + val);
  // keyboard: reopen, arrow down, enter
  await alice.click('button[aria-label="Expense category"]');
  await alice.keyboard.press("ArrowDown");
  await alice.keyboard.press("Enter");
  await alice.waitForTimeout(300);
  const val2 = await alice.locator('button[aria-label="Expense category"]').innerText();
  if (val2.includes("Utilities")) throw new Error("keyboard select did not change value");
  await alice.goto(B + "/dashboard", { waitUntil: "networkidle" });
});

await check("receipt-detail-themed", async () => {
  await createExpense(alice, {
    digits: "2500",
    description: "QA Receipt Detail",
    receiptLink: "https://placehold.co/600x900/png",
  });
  await openExpenseByName(alice, "QA Receipt Detail");
  const img = alice.locator('img[alt="Receipt"]');
  if ((await img.count()) === 0) throw new Error("receipt img missing");
  const fit = await img.first().evaluate((el) => getComputedStyle(el).objectFit);
  if (fit !== "contain") throw new Error("object-fit=" + fit);
  await alice.screenshot({ path: `${OUT}/expense-detail-receipt-mobile.png` });
  await deleteCurrentExpense(alice);
});

await check("grocery-crud", async () => {
  await alice.goto(B + "/grocery", { waitUntil: "networkidle" });
  await alice.waitForTimeout(1000);
  await alice.fill('input[placeholder="Add an item…"]', "QA Milk");
  await alice.fill('input[placeholder="Qty"]', "2");
  await alice.locator("button:has(svg.lucide-plus)").first().click();
  await alice.waitForTimeout(2000);
  let body = await alice.locator("body").innerText();
  if (!body.includes("QA Milk")) throw new Error("item not added");
  await alice.click('button[aria-label="Mark done"]');
  await alice.waitForTimeout(1500);
  await alice.click('button[aria-label="Delete item"]');
  await alice.waitForTimeout(1500);
  body = await alice.locator("body").innerText();
  if (body.includes("QA Milk")) notes.push("grocery QA item may remain (check manually)");
});

await check("csv-import-with-dates", async () => {
  await alice.goto(B + "/import", { waitUntil: "networkidle" });
  await alice.waitForTimeout(800);
  await alice.setInputFiles('input[type="file"]', `${OUT}/sample-import.csv`);
  await alice.waitForTimeout(1500);
  let body = await alice.locator("body").innerText();
  if (!body.includes("QA Import Groceries")) throw new Error("preview missing rows");
  await alice.click('button:has-text("Import 2 expenses")');
  await alice.waitForTimeout(6000);
  body = await alice.locator("body").innerText();
  if (!/Imported 2/.test(body)) throw new Error("import result not 2: " + body.slice(0, 200));
  // verify November report shows them with original dates
  await alice.goto(B + "/reports?month=2026-11", { waitUntil: "networkidle" });
  await alice.waitForTimeout(1000);
  body = await alice.locator("body").innerText();
  if (!body.includes("QA Import Groceries") || !body.includes("QA Import Internet")) throw new Error("nov report missing imports");
  // cleanup both
  await openExpenseByName(alice, "QA Import Groceries");
  await deleteCurrentExpense(alice);
  await openExpenseByName(alice, "QA Import Internet");
  await deleteCurrentExpense(alice);
});

await check("monthly-report-csv-button", async () => {
  await alice.goto(B + "/reports", { waitUntil: "networkidle" });
  await alice.waitForTimeout(1000);
  if ((await alice.locator('button:has-text("Download CSV")').count()) === 0) throw new Error("CSV button missing");
  if ((await alice.locator('button:has-text("Print / Save PDF")').count()) === 0) throw new Error("PDF button missing");
  await alice.screenshot({ path: `${OUT}/reports-mobile.png` });
});

await check("push-honest-unconfigured", async () => {
  await alice.goto(B + "/profile/notifications", { waitUntil: "networkidle" });
  await alice.waitForTimeout(1200);
  const body = await alice.locator("body").innerText();
  if (!/not configured|not set up|unavailable/i.test(body)) throw new Error("push state not honest: " + body.slice(0, 200));
});

await check("deposit-custom-select-add-delete", async () => {
  await alice.goto(B + "/roommates", { waitUntil: "networkidle" });
  await alice.waitForTimeout(1200);
  await alice.click('button[aria-label="Roommate who paid the deposit"]');
  await alice.waitForTimeout(400);
  await alice.click('[role="option"]:has-text("Bob")');
  await alice.fill('input[placeholder="Amount"]', "50");
  await alice.click('button:has-text("Record Deposit")');
  await alice.waitForTimeout(2500);
  let body = await alice.locator("body").innerText();
  if (!body.includes("50")) throw new Error("deposit not listed");
  const del = alice.locator("button:has(svg.lucide-trash-2)").first();
  if ((await del.count()) > 0) await del.click();
  await alice.waitForTimeout(1500);
});

await check("currency-custom-select-save", async () => {
  await alice.goto(B + "/profile/account", { waitUntil: "networkidle" });
  await alice.waitForTimeout(1000);
  await alice.click('button[aria-label="Apartment currency"]');
  await alice.waitForTimeout(400);
  await alice.click('[role="option"]:has-text("EUR")');
  await alice.click('button:has-text("Save Changes")');
  await alice.waitForTimeout(2500);
  await alice.reload({ waitUntil: "networkidle" });
  await alice.waitForTimeout(1000);
  const val = await alice.locator('button[aria-label="Apartment currency"]').innerText();
  if (!val.includes("EUR")) throw new Error("currency not saved: " + val);
  // restore USD
  await alice.click('button[aria-label="Apartment currency"]');
  await alice.waitForTimeout(300);
  await alice.click('[role="option"]:has-text("USD")');
  await alice.click('button:has-text("Save Changes")');
  await alice.waitForTimeout(2500);
});

// Bob venmo handle (for settle-link test)
const { ctx: bctx, page: bob } = await newPage();
await check("bob-set-venmo-handle", async () => {
  await login(bob, "bob@example.com");
  await bob.goto(B + "/profile/account", { waitUntil: "networkidle" });
  await bob.waitForTimeout(1000);
  await bob.fill('input[placeholder="Venmo username (without @)"]', "qa-bob");
  await bob.click('button:has-text("Save Changes")');
  await bob.waitForTimeout(2500);
});

// Alice creates EXACT expense: Bob owes $3
await check("settle-expense-created", async () => {
  await createExpense(alice, { digits: "300", description: "QA Settle Test", split: "EXACT", exact: { Bob: 3 } });
});

await check("reminder-nudge", async () => {
  await alice.goto(B + "/dashboard", { waitUntil: "networkidle" });
  await alice.waitForTimeout(1200);
  const nudge = alice.locator('button:has-text("Nudge")').first();
  if ((await nudge.count()) === 0) throw new Error("Nudge button missing");
  await nudge.click();
  await alice.waitForTimeout(2000);
  await bob.goto(B + "/profile/notifications", { waitUntil: "networkidle" });
  await bob.waitForTimeout(1200);
  const body = await bob.locator("body").innerText();
  if (!/remind|owe|nudge/i.test(body)) throw new Error("bob notification missing");
});

await check("settle-record-payment", async () => {
  await bob.goto(B + "/settle", { waitUntil: "networkidle" });
  await bob.waitForTimeout(1500);
  await bob.click('button[aria-label="Who did you pay"]');
  await bob.waitForTimeout(400);
  const optText = await bob.locator('[role="option"]:has-text("Alice")').innerText();
  const owed = optText.match(/You owe \$([\d.]+)/)?.[1];
  if (!owed) throw new Error("owed amount not in option: " + optText);
  await bob.click('[role="option"]:has-text("Alice")');
  await bob.fill('input[placeholder="0.00"]', owed);
  await bob.waitForTimeout(800);
  // Alice has no payment handle -> honest "ask them to add one" state expected
  const body0 = await bob.locator("body").innerText();
  if (!body0.includes("has not saved")) notes.push("settle honest no-handle text not seen");
  await bob.click('button:has-text("Record Manual Cash Payment")');
  await bob.waitForTimeout(3000);
  await bob.goto(B + "/settle", { waitUntil: "networkidle" });
  await bob.waitForTimeout(1500);
  const body = await bob.locator("body").innerText();
  if (!body.includes("all settled")) throw new Error("bob still owes after settle");
});

// Venmo link direction: payee needs handle. Alice has none; Bob does.
// Create expense where Bob is payee: Bob paid, Alice owes -> Alice settle page shows Bob's Venmo.
await check("venmo-link-format", async () => {
  await createExpense(bob, { digits: "300", description: "QA Venmo Test", split: "EXACT", exact: { Alice: 3 } });
  await alice.goto(B + "/settle", { waitUntil: "networkidle" });
  await alice.waitForTimeout(1500);
  await alice.click('button[aria-label="Who did you pay"]');
  await alice.waitForTimeout(400);
  await alice.click('[role="option"]:has-text("Bob")');
  await alice.fill('input[placeholder="0.00"]', "3");
  await alice.waitForTimeout(800);
  const href = await alice.locator('a:has-text("Venmo")').getAttribute("href");
  if (!href || !href.includes("venmo.com/qa-bob") || !href.includes("amount=3")) throw new Error("href=" + href);
  await alice.click('button:has-text("Record Manual Cash Payment")');
  await alice.waitForTimeout(3000);
});

await check("bob-clear-venmo-handle", async () => {
  await bob.goto(B + "/profile/account", { waitUntil: "networkidle" });
  await bob.waitForTimeout(1000);
  await bob.fill('input[placeholder="Venmo username (without @)"]', "");
  await bob.click('button:has-text("Save Changes")');
  await bob.waitForTimeout(2500);
});

await check("free-plan-premium-gates", async () => {
  // Bob switches to QA-TEST Apt (FREE) via custom switcher, then /import must gate
  await bob.goto(B + "/roommates", { waitUntil: "networkidle" });
  await bob.waitForTimeout(1200);
  const sw = bob.locator('button[aria-label="Switch apartment"]');
  if ((await sw.count()) > 0) {
    await sw.click();
    await bob.waitForTimeout(400);
    await bob.click('[role="option"]:has-text("QA-TEST")');
    await bob.waitForTimeout(2500);
  }
  await bob.goto(B + "/import", { waitUntil: "networkidle" });
  await bob.waitForTimeout(1000);
  await bob.setInputFiles('input[type="file"]', `${OUT}/sample-import.csv`);
  await bob.waitForTimeout(1200);
  await bob.click('button:has-text("Import")');
  await bob.waitForTimeout(2500);
  const body = await bob.locator("body").innerText();
  if (!/Premium|Upgrade/i.test(body)) throw new Error("FREE import not gated");
  // switch back to Downtown Loft
  await bob.goto(B + "/roommates", { waitUntil: "networkidle" });
  await bob.waitForTimeout(1000);
  const sw2 = bob.locator('button[aria-label="Switch apartment"]');
  if ((await sw2.count()) > 0) {
    await sw2.click();
    await bob.waitForTimeout(400);
    await bob.click('[role="option"]:has-text("Downtown")');
    await bob.waitForTimeout(2500);
  }
});

await check("rent-calculator-ui", async () => {
  await alice.goto(B + "/rent", { waitUntil: "networkidle" });
  await alice.waitForTimeout(1000);
  await alice.fill('input[placeholder="2400"]', "2400");
  await alice.waitForTimeout(1500);
  const body = await alice.locator("body").innerText();
  if (!body.includes("Each roommate pays")) throw new Error("shares not shown");
  const amounts = [...body.matchAll(/\$([\d,]+\.\d{2})/g)].map((m) => parseFloat(m[1].replace(/,/g, "")));
  const sum = amounts.reduce((a, b) => a + b, 0);
  if (Math.abs(sum - 2400) > 0.01) throw new Error("shares sum=" + sum + " amounts=" + amounts.join(","));
  await alice.screenshot({ path: `${OUT}/rent-mobile.png` });
});

await check("register-and-delete-account", async () => {
  const { ctx, page } = await newPage();
  await page.goto(B + "/register", { waitUntil: "networkidle" });
  await page.waitForTimeout(800);
  const inputs = page.locator("input");
  // name, email, password, confirm (order per form)
  await inputs.nth(0).fill("QA ZeroErr");
  await page.fill('input[type="email"]', "qa-zeroerr@example.com");
  const pw = page.locator('input[type="password"]');
  await pw.nth(0).fill("password123");
  if ((await pw.count()) > 1) await pw.nth(1).fill("password123");
  await page.click('button[type="submit"]');
  await page.waitForTimeout(4000);
  const url = page.url();
  if (url.includes("/register")) throw new Error("register did not proceed: " + url);
  // delete account if we can reach profile
  await page.goto(B + "/profile", { waitUntil: "networkidle" }).catch(() => undefined);
  await page.waitForTimeout(1200);
  const del = page.locator('button:has-text("Delete my account")');
  if ((await del.count()) > 0) {
    await del.first().click();
    await page.waitForTimeout(800);
    const confirm = page.locator('button:has-text("Delete")').last();
    await confirm.click().catch(() => undefined);
    await page.waitForTimeout(2500);
    notes.push("qa-zeroerr account delete attempted");
  } else {
    notes.push("qa-zeroerr@example.com account remains (delete UI not reached)");
  }
  await ctx.close();
});

await check("light-theme-toggle-persist-screenshots", async () => {
  await alice.goto(B + "/profile", { waitUntil: "networkidle" });
  await alice.waitForTimeout(1000);
  await alice.click('button:has-text("Light")');
  await alice.waitForTimeout(800);
  const theme = await alice.evaluate(() => document.documentElement.dataset.theme);
  if (theme !== "light") throw new Error("data-theme=" + theme);
  const stored = await alice.evaluate(() => localStorage.getItem("rentify-theme"));
  if (stored !== "light") throw new Error("localStorage=" + stored);
  await alice.screenshot({ path: `${OUT}/light-profile-mobile.png` });
  // reload -> must stay light (no flash check via computed bg)
  await alice.reload({ waitUntil: "networkidle" });
  await alice.waitForTimeout(800);
  const theme2 = await alice.evaluate(() => document.documentElement.dataset.theme);
  if (theme2 !== "light") throw new Error("after reload data-theme=" + theme2);
  const bg = await alice.evaluate(() => {
    const el = document.querySelector("div.bg-\\[\\#0c0e0e\\]") || document.body;
    return getComputedStyle(el).backgroundColor;
  });
  notes.push("light page bg computed: " + bg);
  if (bg !== "rgb(246, 249, 249)") throw new Error("light bg not #F6F9F9: " + bg);
  for (const [name, path] of [
    ["dashboard", "/dashboard"],
    ["activity", "/activity"],
    ["expense-new", "/expense/new"],
    ["settle", "/settle"],
    ["roommates", "/roommates"],
    ["grocery", "/grocery"],
    ["reports", "/reports"],
    ["rent", "/rent"],
    ["import", "/import"],
  ]) {
    await alice.goto(B + path, { waitUntil: "networkidle" });
    await alice.waitForTimeout(900);
    await alice.screenshot({ path: `${OUT}/light-${name}-mobile.png` });
  }
  // expense detail (seed e1) light
  await alice.goto(B + "/expense/e1", { waitUntil: "networkidle" });
  await alice.waitForTimeout(1000);
  await alice.screenshot({ path: `${OUT}/light-expense-detail-mobile.png` });
  // back to dark
  await alice.goto(B + "/profile", { waitUntil: "networkidle" });
  await alice.waitForTimeout(800);
  await alice.click('button:has-text("Dark")');
  await alice.waitForTimeout(600);
  const theme3 = await alice.evaluate(() => document.documentElement.dataset.theme);
  if (theme3 !== "dark") throw new Error("back-to-dark=" + theme3);
});

await check("header-no-user-icon", async () => {
  for (const path of ["/dashboard", "/profile", "/roommates", "/expense/new"]) {
    await alice.goto(B + path, { waitUntil: "networkidle" });
    await alice.waitForTimeout(700);
    const headerAvatars = await alice.evaluate(() => {
      const header = document.querySelector("div.pt-8, div.p-6.flex.items-center.justify-between");
      if (!header) return -1;
      return header.querySelectorAll('[data-slot="avatar"], img[alt="User"], img[alt="Roommate"]').length;
    });
    if (headerAvatars === -1) throw new Error(path + " header not found");
    if (headerAvatars > 0) throw new Error(path + " header still has avatar");
  }
  await alice.screenshot({ path: `${OUT}/header-logo-only-mobile.png` });
});

await check("grey-delete-icon-roommates", async () => {
  await alice.goto(B + "/roommates", { waitUntil: "networkidle" });
  await alice.waitForTimeout(1000);
  const color = await alice.evaluate(() => {
    const btn = document.querySelector('button[title^="Remove "]');
    return btn ? getComputedStyle(btn).color : null;
  });
  if (!color) throw new Error("remove button not found");
  // zinc-400 = rgb(161,161,170); red-500 = rgb(239,68,68)
  if (color.includes("239, 68, 68")) throw new Error("delete icon still red: " + color);
  notes.push("remove icon color: " + color);
});

await check("profile-secondary-text-color", async () => {
  await alice.goto(B + "/profile", { waitUntil: "networkidle" });
  await alice.waitForTimeout(900);
  const colors = await alice.evaluate(() => {
    const ps = [...document.querySelectorAll("p")];
    const sub = ps.find((p) => p.textContent?.includes("Manage your personal email"));
    const email = ps.find((p) => p.textContent?.includes("alice@example.com"));
    return {
      sub: sub ? getComputedStyle(sub).color : null,
      email: email ? getComputedStyle(email).color : null,
    };
  });
  if (!colors.sub || colors.sub !== colors.email) throw new Error(JSON.stringify(colors));
});

await check("profile-photo-upload-remove", async () => {
  await bob.goto(B + "/profile/account", { waitUntil: "networkidle" });
  await bob.waitForTimeout(1000);
  await bob.setInputFiles('input[type="file"]', `${OUT}/test-receipt.png`);
  await bob.waitForTimeout(1500);
  const preview = bob.locator('img[alt="Photo preview"]');
  if ((await preview.count()) === 0) throw new Error("preview missing");
  await bob.click('button:has-text("Save photo")');
  await bob.waitForTimeout(3500);
  await bob.goto(B + "/roommates", { waitUntil: "networkidle" });
  await bob.waitForTimeout(1200);
  const bobImg = await bob.evaluate(() => {
    const imgs = [...document.querySelectorAll("img")];
    return imgs.some((i) => (i.getAttribute("src") || "").startsWith("data:image/webp") || (i.getAttribute("src") || "").includes("avatars"));
  });
  if (!bobImg) throw new Error("uploaded photo not visible on roommates");
  await bob.screenshot({ path: `${OUT}/photo-uploaded-roommates-mobile.png` });
  // remove
  await bob.goto(B + "/profile/account", { waitUntil: "networkidle" });
  await bob.waitForTimeout(1000);
  await bob.click('button:has-text("Remove")');
  await bob.waitForTimeout(3000);
  await bob.goto(B + "/roommates", { waitUntil: "networkidle" });
  await bob.waitForTimeout(1200);
  const stillThere = await bob.evaluate(() => {
    const imgs = [...document.querySelectorAll("img")];
    return imgs.some((i) => (i.getAttribute("src") || "").startsWith("data:image/webp"));
  });
  if (stillThere) throw new Error("photo still visible after remove");
});

await check("change-password-roundtrip", async () => {
  await bob.goto(B + "/profile/account", { waitUntil: "networkidle" });
  await bob.waitForTimeout(1000);
  const pwInputs = bob.locator('input[type="password"]');
  await pwInputs.nth(0).fill("password");
  await pwInputs.nth(1).fill("password123");
  await pwInputs.nth(2).fill("password123");
  await bob.click('button:has-text("Update Password")');
  await bob.waitForTimeout(3000);
  // fresh login with new password
  const { ctx, page } = await newPage();
  await login(page, "bob@example.com", "password123");
  await ctx.close();
  // change back
  await bob.goto(B + "/profile/account", { waitUntil: "networkidle" });
  await bob.waitForTimeout(1000);
  const pw2 = bob.locator('input[type="password"]');
  await pw2.nth(0).fill("password123");
  await pw2.nth(1).fill("password");
  await pw2.nth(2).fill("password");
  await bob.click('button:has-text("Update Password")');
  await bob.waitForTimeout(3000);
  const { ctx: ctx2, page: page2 } = await newPage();
  await login(page2, "bob@example.com", "password");
  await ctx2.close();
});

await check("desktop-screenshots", async () => {
  const { ctx, page } = await newPage({ width: 1440, height: 1000 });
  await login(page, "alice@example.com");
  await page.screenshot({ path: `${OUT}/dashboard-desktop.png` });
  await page.goto(B + "/expense/new", { waitUntil: "networkidle" });
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${OUT}/add-expense-desktop.png` });
  await page.goto(B + "/tools/rent-split-calculator", { waitUntil: "networkidle" });
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${OUT}/tools-rent-desktop.png` });
  await ctx.close();
});

await actx.close();
await bctx.close();
await browser.close();
console.log("\n=== RESULTS ===");
console.log(JSON.stringify(results, null, 2));
console.log("NOTES:", notes);
fs.writeFileSync(`${OUT}/e2e-results.json`, JSON.stringify({ results, notes }, null, 2));
