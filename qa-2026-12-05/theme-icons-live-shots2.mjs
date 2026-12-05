import { chromium } from "playwright-core";
import { mkdirSync } from "fs";

const BASE = "https://roomexpense-seven.vercel.app";
const OUT = new URL("./shots/theme-icons-live/", import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });
const exe = process.env.HOME + "/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell";

const browser = await chromium.launch({ executablePath: exe, args: ["--no-sandbox"], proxy: { server: "http://127.0.0.1:18080" } });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
const lp = await ctx.newPage();
await lp.goto(BASE + "/login", { waitUntil: "load", timeout: 90000 });
await lp.waitForTimeout(2000);
await lp.fill("input[type='email']", "alice@example.com");
await lp.fill("input[type='password']", "password");
await lp.click("button[type='submit']");
await lp.waitForTimeout(5000);
await lp.close();

const page = await ctx.newPage();
await page.goto(BASE + "/profile", { waitUntil: "load", timeout: 90000 });
await page.waitForTimeout(3000);

async function probe() {
  return await page.evaluate(() => {
    const g = document.querySelector('div[role="group"][aria-label="Theme"]');
    const b = g && g.querySelector("button");
    const cs = b ? getComputedStyle(b) : null;
    return {
      theme: document.documentElement.dataset.theme,
      btnW: b ? Math.round(b.getBoundingClientRect().width) : 0,
      radius: cs ? cs.borderRadius : "",
      bodyFont: getComputedStyle(document.body).fontFamily.slice(0, 30),
    };
  });
}
console.log("probe:", JSON.stringify(await probe()));

async function clickTheme(label) {
  await page.click(`div[role="group"][aria-label="Theme"] button[aria-label="${label}"]`);
  await page.waitForTimeout(800);
}
async function scrollRow() {
  await page.evaluate(() => {
    const g = document.querySelector('div[role="group"][aria-label="Theme"]');
    if (g) g.scrollIntoView({ block: "center" });
  });
  await page.waitForTimeout(400);
}

await clickTheme("Light theme"); await scrollRow(); await page.screenshot({ path: OUT + "profile-mobile-light.png" });
console.log("light probe:", JSON.stringify(await probe()));
await clickTheme("Basic theme"); await scrollRow(); await page.screenshot({ path: OUT + "profile-mobile-basic.png" });
console.log("basic probe:", JSON.stringify(await probe()));
await clickTheme("Dark theme"); await scrollRow(); await page.screenshot({ path: OUT + "profile-mobile-dark.png" });
console.log("dark probe:", JSON.stringify(await probe()));

await page.close();
await browser.close();
console.log("DONE");
