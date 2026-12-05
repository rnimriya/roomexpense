import { chromium } from "playwright-core";
import { mkdirSync } from "fs";

const BASE = "https://roomexpense-seven.vercel.app";
const OUT = new URL("./shots/basic-theme/", import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });
const exe = process.env.HOME + "/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell";
const proxyServer = "http://127.0.0.1:18080";

const browser = await chromium.launch({
  executablePath: exe,
  args: ["--no-sandbox"],
  ...(proxyServer ? { proxy: { server: proxyServer } } : {}),
});

const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });

// --- Login page in Basic (before auth) ---
const lp = await ctx.newPage();
await lp.goto(BASE + "/login", { waitUntil: "load", timeout: 90000 });
await lp.evaluate(() => { try { localStorage.setItem("rentify-theme", "basic"); } catch (e) {} });
await lp.reload({ waitUntil: "load", timeout: 90000 });
await lp.waitForTimeout(2500);
const loginInfo = await lp.evaluate(() => ({
  theme: document.documentElement.dataset.theme,
  darkClass: document.documentElement.classList.contains("dark"),
  bodyBg: getComputedStyle(document.body).backgroundColor,
  bodyColor: getComputedStyle(document.body).color,
}));
console.log("LOGIN-BASIC", JSON.stringify(loginInfo));
await lp.screenshot({ path: OUT + "login-mobile-basic.png" });

// --- Sign in as demo Alice ---
await lp.fill("input[type='email']", "alice@example.com");
await lp.fill("input[type='password']", "password");
await lp.click("button[type='submit']");
await lp.waitForTimeout(6000);
console.log("after login url:", lp.url());
await lp.close();

async function shot(page, path, file, { width = 390, height = 844 } = {}) {
  await page.setViewportSize({ width, height });
  const resp = await page.goto(BASE + path, { waitUntil: "load", timeout: 90000 });
  await page.waitForTimeout(2800);
  console.log(file, "status", resp && resp.status(), "url", page.url());
  await page.screenshot({ path: OUT + file });
}

const page = await ctx.newPage();

// Basic screens (theme persists from login page localStorage)
await shot(page, "/dashboard", "dashboard-mobile-basic.png");
const dashBasic = await page.evaluate(() => {
  const btn = document.querySelector(".v0-hero a, .v0-hero button");
  const hero = document.querySelector(".v0-hero");
  const nav = document.querySelector("div.fixed.bottom-3");
  return {
    theme: document.documentElement.dataset.theme,
    bodyBg: getComputedStyle(document.body).backgroundColor,
    heroBg: hero ? getComputedStyle(hero).backgroundColor : null,
    heroBtnBg: btn ? getComputedStyle(btn).backgroundColor : null,
    heroBtnColor: btn ? getComputedStyle(btn).color : null,
    navBg: nav ? getComputedStyle(nav).backgroundColor : null,
  };
});
console.log("DASH-BASIC", JSON.stringify(dashBasic));

await shot(page, "/activity", "activity-mobile-basic.png");
await shot(page, "/settle", "settle-mobile-basic.png");
await shot(page, "/roommates", "roommates-mobile-basic.png");
await shot(page, "/profile", "profile-mobile-basic.png");
const profileInfo = await page.evaluate(() => {
  const btns = [...document.querySelectorAll("button")].filter((b) => ["Dark", "Light", "Basic"].includes(b.textContent.trim()));
  return btns.map((b) => ({ label: b.textContent.trim(), pressed: b.getAttribute("aria-pressed"), bg: getComputedStyle(b).backgroundColor, color: getComputedStyle(b).color }));
});
console.log("PROFILE-SELECTOR", JSON.stringify(profileInfo));

// Persistence: reload profile, theme must still be basic
await page.reload({ waitUntil: "load", timeout: 90000 });
await page.waitForTimeout(2000);
console.log("PERSIST-AFTER-RELOAD", await page.evaluate(() => document.documentElement.dataset.theme));

// Toggle test: click Light, then Basic, verify dataset + storage
await page.click("button:has-text('Light')");
await page.waitForTimeout(600);
console.log("AFTER-CLICK-LIGHT", await page.evaluate(() => document.documentElement.dataset.theme + "/" + localStorage.getItem("rentify-theme")));
await page.click("button:has-text('Basic')");
await page.waitForTimeout(600);
console.log("AFTER-CLICK-BASIC", await page.evaluate(() => document.documentElement.dataset.theme + "/" + localStorage.getItem("rentify-theme")));

// Basic desktop dashboard
await shot(page, "/dashboard", "dashboard-desktop-basic.png", { width: 1440, height: 900 });

// Dark + Light spot-checks (dashboard mobile)
for (const theme of ["dark", "light"]) {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(BASE + "/dashboard", { waitUntil: "load", timeout: 90000 });
  await page.evaluate((t) => { try { localStorage.setItem("rentify-theme", t); } catch (e) {} }, theme);
  await page.reload({ waitUntil: "load", timeout: 90000 });
  await page.waitForTimeout(2800);
  const info = await page.evaluate(() => {
    const card = document.querySelector(".bg-\\[\\#181a1b\\]");
    const mint = document.querySelector(".bg-\\[\\#82d0ad\\]");
    return {
      theme: document.documentElement.dataset.theme,
      bodyBg: getComputedStyle(document.body).backgroundColor,
      cardBg: card ? getComputedStyle(card).backgroundColor : null,
      accentBg: mint ? getComputedStyle(mint).backgroundColor : null,
    };
  });
  console.log("SPOTCHECK", theme, JSON.stringify(info));
  await page.screenshot({ path: OUT + `dashboard-mobile-${theme}.png` });
}

await browser.close();
console.log("DONE");
