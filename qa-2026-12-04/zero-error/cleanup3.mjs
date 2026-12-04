import { chromium } from "playwright-core";

const exe =
  process.env.HOME +
  "/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell";
const B = "https://roomexpense-seven.vercel.app";

const browser = await chromium.launch({ executablePath: exe, args: ["--no-sandbox"] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, proxy: { server: "http://127.0.0.1:18080" } });
const page = await ctx.newPage();

await page.goto(B + "/login", { waitUntil: "networkidle" });
await page.fill('input[type="email"]', "alice@example.com");
await page.fill('input[type="password"]', "password");
await page.click('button[type="submit"]');
await page.waitForURL("**/dashboard", { timeout: 30000 });

async function deleteExpenseByName(name) {
  for (let i = 0; i < 4; i++) {
    await page.goto(B + "/activity", { waitUntil: "networkidle" });
    await page.waitForTimeout(1200);
    const link = page.locator("a", { hasText: name }).first();
    if ((await link.count()) === 0) return i;
    await link.click();
    await page.waitForURL("**/expense/**", { timeout: 20000 });
    await page.waitForTimeout(900);
    await page.locator("button:has(svg.lucide-trash-2)").first().click();
    await page.waitForTimeout(700);
    await page.locator('button:has-text("Delete")').last().click();
    await page.waitForTimeout(2000);
  }
  return 4;
}

console.log("deleted QA Venmo Test:", await deleteExpenseByName("QA Venmo Test"));
console.log("deleted QA Venmo Test:", await deleteExpenseByName("QA Venmo Test"));

// Grocery leftovers
await page.goto(B + "/grocery", { waitUntil: "networkidle" });
await page.waitForTimeout(1200);
let removed = 0;
for (let i = 0; i < 5; i++) {
  const body = await page.locator("body").innerText();
  if (!body.includes("QA Milk")) break;
  await page.click('button[aria-label="Delete item"]');
  await page.waitForTimeout(1600);
  removed++;
}
console.log("grocery QA Milk removed clicks:", removed);
await page.waitForTimeout(1000);
const body = await page.locator("body").innerText();
console.log("QA Milk remains:", body.includes("QA Milk"));

await browser.close();
