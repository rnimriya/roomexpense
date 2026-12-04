import { chromium } from "playwright-core";

const BASE = "https://roomexpense-seven.vercel.app";
const OUT = new URL(".", import.meta.url).pathname;
const exe = process.env.HOME + "/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell";

const browser = await chromium.launch({ executablePath: exe, args: ["--no-sandbox"] });

async function shot(name, { width, height, theme, path, login }) {
  const ctx = await browser.newContext({ viewport: { width, height }, proxy: { server: "http://127.0.0.1:18080" } });
  if (theme) {
    await ctx.addInitScript((t) => {
      try { localStorage.setItem("rentify-theme", t); } catch (e) {}
    }, theme);
  }
  const page = await ctx.newPage();
  if (login) {
    await page.goto(BASE + "/login", { waitUntil: "networkidle", timeout: 60000 });
    await page.fill('input[type="email"]', "alice@example.com");
    await page.fill('input[type="password"]', "password");
    await page.click('button[type="submit"]');
    await page.waitForURL("**/dashboard", { timeout: 60000 }).catch(() => {});
    await page.waitForTimeout(2500);
  }
  await page.goto(BASE + path, { waitUntil: "networkidle", timeout: 60000 }).catch(() => {});
  await page.waitForTimeout(2000);
  const themeAttr = await page.evaluate(() => document.documentElement.dataset.theme || "(none)");
  await page.screenshot({ path: OUT + name, fullPage: false });
  console.log(name, "theme=" + themeAttr, "url=" + page.url());
  await ctx.close();
}

await shot("dashboard-light-desktop.png", { width: 1440, height: 900, theme: "light", path: "/dashboard", login: true });
await shot("dashboard-light-mobile.png", { width: 390, height: 844, theme: "light", path: "/dashboard", login: true });
await shot("login-light-mobile.png", { width: 390, height: 844, theme: "light", path: "/login", login: false });
await shot("dashboard-dark-desktop.png", { width: 1440, height: 900, theme: "dark", path: "/dashboard", login: true });
await shot("dashboard-dark-mobile.png", { width: 390, height: 844, theme: "dark", path: "/dashboard", login: true });

await browser.close();
console.log("DONE");
