import { chromium } from "playwright-core";

const exe =
  process.env.HOME +
  "/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell";
const B = "https://roomexpense-seven.vercel.app";

const browser = await chromium.launch({ executablePath: exe, args: ["--no-sandbox"] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, proxy: { server: "http://127.0.0.1:18080" } });
const page = await ctx.newPage();

await page.goto(B + "/login", { waitUntil: "networkidle" });
await page.fill('input[type="email"]', "bob@example.com");
await page.fill('input[type="password"]', "password");
await page.click('button[type="submit"]');
await page.waitForURL("**/dashboard", { timeout: 30000 });

let deleted = 0;
for (let i = 0; i < 6; i++) {
  try {
    await page.goto(B + "/activity", { waitUntil: "networkidle" });
    await page.waitForTimeout(1500);
    const link = page.locator("a", { hasText: "QA Venmo Test" }).first();
    if ((await link.count()) === 0) break;
    await link.click();
    await page.waitForURL("**/expense/**", { timeout: 20000 });
    await page.waitForFunction(() => document.body.innerText.includes("HOW IT'S SPLIT"), null, { timeout: 30000 });
    await page.locator("button:has(svg.lucide-trash-2)").first().click({ timeout: 10000 });
    await page.waitForTimeout(700);
    await page.locator('button:has-text("Delete")').last().click();
    await page.waitForTimeout(2500);
    deleted++;
  } catch (e) {
    console.log("delete attempt failed:", String(e.message || e).slice(0, 120));
    break;
  }
}
console.log("QA Venmo Test deleted:", deleted);
await page.goto(B + "/activity", { waitUntil: "networkidle" });
await page.waitForTimeout(1500);
console.log("remaining:", await page.locator("a", { hasText: "QA Venmo Test" }).count());
await browser.close();
