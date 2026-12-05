import { chromium } from "playwright-core";

const BASE = "https://roomexpense-seven.vercel.app";
const OUT = new URL("./shots/basic-theme/", import.meta.url).pathname;
const exe = process.env.HOME + "/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell";

const browser = await chromium.launch({
  executablePath: exe,
  args: ["--no-sandbox"],
  proxy: { server: "http://127.0.0.1:18080" },
});
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
const lp = await ctx.newPage();
await lp.goto(BASE + "/login", { waitUntil: "load", timeout: 90000 });
await lp.evaluate(() => { try { localStorage.setItem("rentify-theme", "basic"); } catch (e) {} });
await lp.fill("input[type='email']", "alice@example.com");
await lp.fill("input[type='password']", "password");
await lp.click("button[type='submit']");
await lp.waitForTimeout(6000);
console.log("after login url:", lp.url());
await lp.close();

const page = await ctx.newPage();
const resp = await page.goto(BASE + "/dashboard", { waitUntil: "load", timeout: 90000 });
await page.waitForTimeout(2800);
console.log("dashboard status", resp && resp.status());
const info = await page.evaluate(() => {
  const span = document.querySelector(".v0-hero .bg-zinc-900");
  const icon = span ? span.querySelector("svg") : null;
  return {
    theme: document.documentElement.dataset.theme,
    fallbackBg: span ? getComputedStyle(span).backgroundColor : null,
    iconColor: icon ? getComputedStyle(icon).color : null,
  };
});
console.log("HERO-AVATAR", JSON.stringify(info));
await page.screenshot({ path: OUT + "dashboard-mobile-basic.png" });
await page.setViewportSize({ width: 1440, height: 900 });
await page.reload({ waitUntil: "load", timeout: 90000 });
await page.waitForTimeout(2500);
await page.screenshot({ path: OUT + "dashboard-desktop-basic.png" });
await browser.close();
console.log("DONE");
