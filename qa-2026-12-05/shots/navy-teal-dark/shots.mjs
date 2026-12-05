import { chromium } from "playwright-core";
const BASE = "https://roomexpense-seven.vercel.app";
const OUT = new URL(".", import.meta.url).pathname;
const exe = process.env.HOME + "/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell";
const browser = await chromium.launch({ executablePath: exe, args: ["--no-sandbox"], proxy: { server: "http://127.0.0.1:18080" } });

async function login(page) {
  await page.goto(BASE + "/login", { waitUntil: "load", timeout: 60000 });
  await page.waitForTimeout(1500);
  await page.fill('input[type="email"]', "alice@example.com");
  await page.fill('input[type="password"]', "password");
  await page.click('button[type="submit"]');
  await page.waitForURL("**/dashboard", { timeout: 60000 }).catch(() => {});
  await page.waitForTimeout(2500);
}

async function shot(name, { path, theme = "dark", width = 390, height = 844, needLogin = true }) {
  const ctx = await browser.newContext({ viewport: { width, height } });
  await ctx.addInitScript((t) => { try { localStorage.setItem("rentify-theme", t); } catch (e) {} }, theme);
  const page = await ctx.newPage();
  if (needLogin) await login(page);
  await page.goto(BASE + path, { waitUntil: "load", timeout: 60000 }).catch(() => {});
  await page.waitForTimeout(2500);
  await page.evaluate((t) => {
    try { localStorage.setItem("rentify-theme", t); } catch (e) {}
    document.documentElement.dataset.theme = t;
    document.documentElement.classList.toggle("dark", t === "dark");
  }, theme);
  await page.waitForTimeout(700);
  const info = await page.evaluate(() => {
    const body = getComputedStyle(document.body).backgroundColor;
    const btn = document.querySelector('button[class*="bg-[#82d0ad]"]') || document.querySelector('a[class*="bg-[#82d0ad]"]');
    const btnBg = btn ? getComputedStyle(btn).backgroundColor : "(none)";
    const btnColor = btn ? getComputedStyle(btn).color : "(none)";
    return { theme: document.documentElement.dataset.theme, body, btnBg, btnColor, hScroll: document.documentElement.scrollWidth > window.innerWidth };
  });
  await page.screenshot({ path: OUT + name });
  console.log(name, JSON.stringify(info));
  await ctx.close();
}

await shot("login-mobile-dark.png", { path: "/login", needLogin: false });
await shot("dashboard-mobile-dark.png", { path: "/dashboard" });
await shot("activity-mobile-dark.png", { path: "/activity" });
await shot("settle-mobile-dark.png", { path: "/settle" });
await shot("roommates-mobile-dark.png", { path: "/roommates" });
await shot("profile-mobile-dark.png", { path: "/profile" });
await shot("dashboard-desktop-dark.png", { path: "/dashboard", width: 1440, height: 900 });
await shot("dashboard-mobile-light.png", { path: "/dashboard", theme: "light" });

await browser.close();
console.log("DONE");
