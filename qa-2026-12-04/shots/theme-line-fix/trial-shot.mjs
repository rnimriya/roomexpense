import { chromium } from "playwright-core";
const BASE = "http://127.0.0.1:8812";
const OUT = new URL(".", import.meta.url).pathname;
const exe = process.env.HOME + "/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell";
const browser = await chromium.launch({ executablePath: exe, args: ["--no-sandbox"] });
for (const theme of ["light", "dark"]) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  await page.goto(`${BASE}/roommates-trial/`, { waitUntil: "load", timeout: 60000 }).catch(() => {});
  await page.waitForTimeout(2500);
  await page.evaluate((t) => {
    try { localStorage.setItem("rentify-theme", t); } catch (e) {}
    document.documentElement.dataset.theme = t;
    document.documentElement.classList.toggle("dark", t === "dark");
  }, theme);
  await page.waitForTimeout(600);
  await page.screenshot({ path: OUT + `live-trial-roommates-${theme}.png` });
  console.log("shot", theme);
  await ctx.close();
}
await browser.close();
