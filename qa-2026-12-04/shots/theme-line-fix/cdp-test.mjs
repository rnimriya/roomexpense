import { chromium } from "playwright-core";
try {
  const browser = await chromium.connectOverCDP("http://127.0.0.1:9223", { timeout: 15000 });
  const ctx = browser.contexts()[0] || await browser.newContext();
  const page = await ctx.newPage();
  await page.goto("https://roomexpense-seven.vercel.app/login", { waitUntil: "load", timeout: 30000 });
  console.log("CDP_OK title=" + await page.title());
  await page.close();
} catch (e) {
  console.log("CDP_FAIL " + String(e).slice(0, 200));
}
