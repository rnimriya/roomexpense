import { chromium } from "playwright-core";
import { mkdirSync } from "fs";

const BASE = "https://roomexpense-seven.vercel.app";
const OUT = new URL("./shots/basic-bg-e7e7e7/", import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });
const exe = process.env.HOME + "/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell";

const browser = await chromium.launch({
  executablePath: exe,
  args: ["--no-sandbox"],
  proxy: { server: "http://127.0.0.1:18080" },
});

async function applyTheme(page, theme) {
  await page.evaluate((t) => {
    try { localStorage.setItem("rentify-theme", t); } catch (e) {}
    document.documentElement.dataset.theme = t;
    document.documentElement.classList.toggle("dark", t === "dark");
  }, theme);
  await page.waitForTimeout(500);
}

async function pageInfo(page) {
  return page.evaluate(() => {
    const h2s = [...document.querySelectorAll("h2")];
    const g = h2s.find((h) => h.className.includes("text-[37px]")) || null;
    const card = document.querySelector(".bg-\\[\\#181a1b\\]");
    const nav = document.querySelector("nav");
    return {
      theme: document.documentElement.dataset.theme,
      bodyBg: getComputedStyle(document.body).backgroundColor,
      greeting: g ? {
        text: g.textContent.trim(),
        fontSize: getComputedStyle(g).fontSize,
        scrollW: g.scrollWidth,
        clientW: g.clientWidth,
        overflow: g.scrollWidth > g.clientWidth,
      } : null,
      cardBg: card ? getComputedStyle(card).backgroundColor : null,
      navBg: nav ? getComputedStyle(nav).backgroundColor : null,
    };
  });
}

// --- Logged-out: login page in Basic + body bg per theme ---
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
const lp = await ctx.newPage();
await lp.goto(BASE + "/login", { waitUntil: "load", timeout: 90000 });
await lp.waitForTimeout(2000);
for (const theme of ["basic", "dark", "light"]) {
  await applyTheme(lp, theme);
  const info = await pageInfo(lp);
  console.log("LOGINPAGE", theme, JSON.stringify(info));
}
await applyTheme(lp, "basic");
await lp.screenshot({ path: OUT + "login-mobile-basic.png" });

// --- Login as demo Alice ---
await lp.fill("input[type='email']", "alice@example.com");
await lp.fill("input[type='password']", "password");
await lp.click("button[type='submit']");
await lp.waitForTimeout(5000);
console.log("after login url:", lp.url());
await lp.close();

// --- Dashboard: Basic + Dark ---
for (const theme of ["basic", "dark"]) {
  const page = await ctx.newPage();
  await page.setViewportSize({ width: 390, height: 844 });
  const resp = await page.goto(BASE + "/dashboard", { waitUntil: "load", timeout: 90000 });
  console.log("dashboard status", theme, resp && resp.status());
  await page.waitForTimeout(2500);
  await applyTheme(page, theme);
  const info = await pageInfo(page);
  console.log("DASHBOARD", theme, JSON.stringify(info));
  await page.screenshot({ path: OUT + `dashboard-mobile-${theme}.png` });
  await page.close();
}

// --- Profile: Basic ---
const pp = await ctx.newPage();
await pp.setViewportSize({ width: 390, height: 844 });
const presp = await pp.goto(BASE + "/profile", { waitUntil: "load", timeout: 90000 });
console.log("profile status", presp && presp.status());
await pp.waitForTimeout(2500);
await applyTheme(pp, "basic");
const pinfo = await pageInfo(pp);
console.log("PROFILE basic", JSON.stringify(pinfo));
await pp.screenshot({ path: OUT + "profile-mobile-basic.png" });
await pp.close();

await browser.close();
console.log("DONE");
