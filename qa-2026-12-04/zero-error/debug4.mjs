import { chromium } from "playwright-core";

const exe =
  process.env.HOME +
  "/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell";
const B = "https://roomexpense-seven.vercel.app";
const OUT = "qa-2026-12-04/zero-error";

const browser = await chromium.launch({ executablePath: exe, args: ["--no-sandbox"] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, proxy: { server: "http://127.0.0.1:18080" } });
const page = await ctx.newPage();

await page.goto(B + "/login", { waitUntil: "networkidle" });
await page.fill('input[type="email"]', "bob@example.com");
await page.fill('input[type="password"]', "password");
await page.click('button[type="submit"]');
await page.waitForURL("**/dashboard", { timeout: 30000 });

// Find QA Venmo Test expenses and inspect splits
await page.goto(B + "/activity", { waitUntil: "networkidle" });
await page.waitForTimeout(1500);
const links = page.locator("a", { hasText: "QA Venmo Test" });
console.log("QA Venmo Test count:", await links.count());
for (let i = 0; i < (await links.count()); i++) {
  await page.goto(B + "/activity", { waitUntil: "networkidle" });
  await page.waitForTimeout(1200);
  await page.locator("a", { hasText: "QA Venmo Test" }).nth(i).click();
  await page.waitForURL("**/expense/**", { timeout: 20000 });
  await page.waitForFunction(() => document.body.innerText.includes("HOW IT'S SPLIT"), null, { timeout: 30000 }).catch(() => console.log("split section timeout"));
  const body = await page.locator("body").innerText();
  console.log(`--- venmo expense ${i} ---\n`, body.slice(0, 700).replace(/\n+/g, " | "));
}

// Alice settle page state
const ctx2 = await browser.newContext({ viewport: { width: 390, height: 844 }, proxy: { server: "http://127.0.0.1:18080" } });
const alice = await ctx2.newPage();
await alice.goto(B + "/login", { waitUntil: "networkidle" });
await alice.fill('input[type="email"]', "alice@example.com");
await alice.fill('input[type="password"]', "password");
await alice.click('button[type="submit"]');
await alice.waitForURL("**/dashboard", { timeout: 30000 });
await alice.goto(B + "/settle", { waitUntil: "networkidle" });
await alice.waitForTimeout(3000);
console.log("ALICE settle:", (await alice.locator("body").innerText()).slice(0, 300).replace(/\n+/g, " | "));

// Exact expense detail load timing
await alice.goto(B + "/expense/new", { waitUntil: "networkidle" });
await alice.waitForTimeout(1000);
for (const d of "3000") { await alice.locator("button", { hasText: new RegExp(`^${d}$`) }).first().click(); await alice.waitForTimeout(200); }
await alice.click('button:has-text("Continue")');
await alice.waitForTimeout(800);
await alice.fill('input[placeholder="e.g. Internet Bill"]', "QA Exact Debug2");
await alice.click('button:has-text("Continue")');
await alice.waitForTimeout(800);
await alice.click('button:has-text("Exact Amounts")');
await alice.waitForTimeout(700);
for (const [name, val] of Object.entries({ Alice: 10, Bob: 10, Charlie: 10 })) {
  const row = alice.locator("div", { has: alice.locator(`span:text-is("${name}")`) }).last();
  await row.locator('input[type="number"]').fill(String(val));
  await alice.waitForTimeout(200);
}
await alice.waitForTimeout(500);
const entered = (await alice.locator("body").innerText()).match(/Entered:[^\n]*/)?.[0];
console.log("entered:", entered);
await alice.click('button:has-text("Add Expense")');
await alice.waitForURL("**/dashboard", { timeout: 30000 });
await alice.goto(B + "/activity", { waitUntil: "networkidle" });
await alice.waitForTimeout(1500);
await alice.locator("a", { hasText: "QA Exact Debug2" }).first().click();
await alice.waitForURL("**/expense/**", { timeout: 20000 });
const t0 = Date.now();
await alice.waitForFunction(() => document.body.innerText.includes("$30.00"), null, { timeout: 30000 }).catch(() => console.log("30.00 timeout"));
console.log("detail $30.00 after ms:", Date.now() - t0);
await alice.screenshot({ path: `${OUT}/debug-exact2-detail.png` });
// cleanup
await alice.locator("button:has(svg.lucide-trash-2)").first().click();
await alice.waitForTimeout(700);
await alice.locator('button:has-text("Delete")').last().click();
await alice.waitForTimeout(2000);

await browser.close();
