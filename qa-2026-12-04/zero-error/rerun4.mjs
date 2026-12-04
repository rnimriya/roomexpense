import { chromium } from "playwright-core";

const exe =
  process.env.HOME +
  "/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell";
const B = "https://roomexpense-seven.vercel.app";
const OUT = "qa-2026-12-04/zero-error";

const browser = await chromium.launch({ executablePath: exe, args: ["--no-sandbox"] });
const results = {};
async function check(name, fn) {
  try { await fn(); results[name] = "PASS"; }
  catch (e) { results[name] = "FAIL: " + String(e.message || e).slice(0, 160); }
  console.log(name, "=>", results[name]);
}
async function newPage() {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, proxy: { server: "http://127.0.0.1:18080" } });
  return { ctx, page: await ctx.newPage() };
}
async function login(page, email) {
  await page.goto(B + "/login", { waitUntil: "networkidle" });
  await page.fill('input[type="email"]', email);
  await page.fill('input[type="password"]', "password");
  await page.click('button[type="submit"]');
  await page.waitForURL("**/dashboard", { timeout: 30000 });
}
async function createExpense(page, { digits, description, split = "EQUAL", exact = null, percent = null, receiptLink = null }) {
  await page.goto(B + "/expense/new", { waitUntil: "networkidle" });
  await page.waitForTimeout(1000);
  for (const d of digits) {
    await page.locator("button", { hasText: new RegExp(`^${d}$`) }).first().click();
    await page.waitForTimeout(200);
  }
  await page.click('button:has-text("Continue")');
  await page.waitForTimeout(800);
  await page.fill('input[placeholder="e.g. Internet Bill"]', description);
  if (receiptLink) await page.fill('input[placeholder="…or paste a link to the receipt image"]', receiptLink);
  await page.click('button:has-text("Continue")');
  await page.waitForTimeout(800);
  if (split === "EXACT" || split === "PERCENTAGE") {
    await page.click(split === "EXACT" ? 'button:has-text("Exact Amounts")' : 'button:has-text("Percentages")');
    await page.waitForTimeout(700);
    const values = split === "EXACT" ? exact : percent;
    for (const [name, val] of Object.entries(values)) {
      const row = page.locator("div", { has: page.locator(`span:text-is("${name}")`) }).last();
      await row.locator('input[type="number"]').fill(String(val));
      await page.waitForTimeout(200);
    }
    await page.waitForTimeout(500);
  }
  await page.click('button:has-text("Add Expense")');
  await page.waitForURL("**/dashboard", { timeout: 30000 });
  await page.waitForTimeout(1000);
}
async function openExpenseByName(page, name) {
  await page.goto(B + "/activity", { waitUntil: "networkidle" });
  await page.waitForTimeout(1500);
  await page.locator("a", { hasText: name }).first().click();
  await page.waitForURL("**/expense/**", { timeout: 20000 });
  await page.waitForFunction(() => document.body.innerText.includes("HOW IT'S SPLIT"), null, { timeout: 30000 });
  await page.waitForTimeout(600);
}
async function deleteCurrentExpense(page) {
  await page.locator("button:has(svg.lucide-trash-2)").first().click();
  await page.waitForTimeout(700);
  await page.locator('button:has-text("Delete")').last().click();
  await page.waitForTimeout(2500);
}

const { ctx: actx, page: alice } = await newPage();
await login(alice, "alice@example.com");

await check("expense-exact-split", async () => {
  await createExpense(alice, { digits: "3000", description: "QA Exact Test", split: "EXACT", exact: { Alice: 10, Bob: 10, Charlie: 10 } });
  await openExpenseByName(alice, "QA Exact Test");
  const body = await alice.locator("body").innerText();
  if (!body.includes("$30.00")) throw new Error("total missing: " + body.slice(0, 200));
  await deleteCurrentExpense(alice);
});

await check("expense-percentage-split", async () => {
  await createExpense(alice, { digits: "4000", description: "QA Percent Test", split: "PERCENTAGE", percent: { Alice: 50, Bob: 25, Charlie: 25 } });
  await openExpenseByName(alice, "QA Percent Test");
  const body = await alice.locator("body").innerText();
  if (!body.includes("$40.00")) throw new Error("total missing: " + body.slice(0, 200));
  await deleteCurrentExpense(alice);
});

await check("receipt-detail-themed", async () => {
  await createExpense(alice, { digits: "2500", description: "QA Receipt Detail", receiptLink: "https://roomexpense-seven.vercel.app/logo.webp" });
  await openExpenseByName(alice, "QA Receipt Detail");
  const img = alice.locator('img[alt="Receipt"]');
  if ((await img.count()) === 0) throw new Error("receipt img missing");
  const fit = await img.first().evaluate((el) => getComputedStyle(el).objectFit);
  if (fit !== "contain") throw new Error("object-fit=" + fit);
  const loaded = await img.first().evaluate((el) => el.complete && el.naturalWidth > 0);
  if (!loaded) throw new Error("receipt image did not load");
  await alice.screenshot({ path: `${OUT}/expense-detail-receipt-mobile.png` });
  await deleteCurrentExpense(alice);
});

// Venmo: net balances run Bob -> Alice, so Alice sets the handle and
// Bob's settle page must show the prefilled Venmo link.
const { ctx: bctx, page: bob } = await newPage();
await login(bob, "bob@example.com");
await check("venmo-link-format", async () => {
  await alice.goto(B + "/profile/account", { waitUntil: "networkidle" });
  await alice.waitForTimeout(1000);
  await alice.fill('input[placeholder="Venmo username (without @)"]', "qa-alice");
  await alice.click('button:has-text("Save Changes")');
  await alice.waitForTimeout(2500);
  await bob.goto(B + "/settle", { waitUntil: "networkidle" });
  await bob.waitForTimeout(2000);
  await bob.click('button[aria-label="Who did you pay"]');
  await bob.waitForTimeout(400);
  await bob.click('[role="option"]:has-text("Alice")');
  await bob.fill('input[placeholder="0.00"]', "3");
  await bob.waitForTimeout(900);
  const href = await bob.locator('a:has-text("Venmo")').getAttribute("href");
  if (!href || !href.includes("venmo.com/qa-alice") || !href.includes("amount=3")) throw new Error("href=" + href);
  await bob.screenshot({ path: `${OUT}/settle-venmo-mobile.png` });
  await bob.click('button:has-text("Record Manual Cash Payment")');
  await bob.waitForTimeout(3000);
  // clear handle
  await alice.goto(B + "/profile/account", { waitUntil: "networkidle" });
  await alice.waitForTimeout(1000);
  await alice.fill('input[placeholder="Venmo username (without @)"]', "");
  await alice.click('button:has-text("Save Changes")');
  await alice.waitForTimeout(2000);
});

await actx.close();
await bctx.close();
await browser.close();
console.log(JSON.stringify(results, null, 2));
