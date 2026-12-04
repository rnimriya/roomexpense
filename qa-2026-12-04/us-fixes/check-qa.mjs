import { chromium } from "playwright-core";
const exe = process.env.HOME + "/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell";
const B = "https://roomexpense-seven.vercel.app";
const browser = await chromium.launch({ executablePath: exe, args: ["--no-sandbox"] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, proxy: { server: "http://127.0.0.1:18080" } });
const page = await ctx.newPage();
await page.goto(B + "/login", { waitUntil: "networkidle" });
await page.fill('input[type="email"]', "bob@example.com");
await page.fill('input[type="password"]', "password");
await page.click('button[type="submit"]');
await page.waitForURL("**/dashboard", { timeout: 30000 });
await page.goto(B + "/roommates", { waitUntil: "networkidle" });
await page.waitForTimeout(1500);
const sw = page.locator('select[aria-label="Switch apartment"]');
if ((await sw.count()) > 0) {
  const opts = await sw.locator("option").allTextContents();
  const qa = opts.find((o) => o.includes("QA-TEST"));
  if (qa) { await sw.selectOption({ label: qa }); await page.waitForTimeout(2000); }
}
for (let i = 0; i < 6; i++) {
  const b = page.locator('button[title="Remove QA USFIX"]');
  if ((await b.count()) === 0) break;
  await b.first().click(); await page.waitForTimeout(1800);
}
await page.reload({ waitUntil: "networkidle" });
await page.waitForTimeout(1500);
const count = await page.locator('button[title="Remove QA USFIX"]').count();
console.log("QA USFIX remaining:", count);
await browser.close();
