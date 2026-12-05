import { chromium } from "playwright-core";

const BASE = "https://roomexpense-seven.vercel.app";
const OUT = new URL("./shots/theme-swap/", import.meta.url).pathname;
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

async function styles(page) {
  return page.evaluate(() => {
    const body = getComputedStyle(document.body);
    const btn = document.querySelector("button.bg-\\[\\#82d0ad\\], .bg-\\[\\#82d0ad\\]");
    const bs = btn ? getComputedStyle(btn) : null;
    const inp = document.querySelector("input[type='email'], input[type='text']");
    const is = inp ? getComputedStyle(inp) : null;
    return {
      theme: document.documentElement.dataset.theme,
      bodyBg: body.backgroundColor,
      bodyColor: body.color,
      btnBg: bs ? bs.backgroundColor : null,
      btnColor: bs ? bs.color : null,
      inpBg: is ? is.backgroundColor : null,
      inpBorderBottom: is ? is.borderBottomColor + " / " + is.borderBottomWidth : null,
      inpBorderTopW: is ? is.borderTopWidth : null,
      inpRadius: is ? is.borderTopLeftRadius : null,
    };
  });
}

async function shot(ctx, name, url, theme, width = 390, height = 844) {
  const page = await ctx.newPage();
  await page.setViewportSize({ width, height });
  await page.goto(BASE + url, { waitUntil: "load", timeout: 90000 }).catch((e) => console.log("goto warn", name, String(e).slice(0, 80)));
  await page.waitForTimeout(2500);
  await applyTheme(page, theme);
  const info = await styles(page);
  await page.screenshot({ path: OUT + name });
  console.log(name, JSON.stringify(info));
  await page.close();
}

// Logged-out context: login + register in both themes
const anon = await browser.newContext({ viewport: { width: 390, height: 844 } });
await shot(anon, "login-mobile-dark.png", "/login", "dark");
await shot(anon, "login-mobile-light.png", "/login", "light");
await shot(anon, "register-mobile-light.png", "/register", "light");

// Logged-in context: form login as demo Alice
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
const lp = await ctx.newPage();
await lp.goto(BASE + "/login", { waitUntil: "load", timeout: 90000 });
await lp.waitForTimeout(2000);
await lp.fill("input[type='email']", "alice@example.com");
await lp.fill("input[type='password']", "password");
await lp.click("button[type='submit']");
await lp.waitForTimeout(5000);
console.log("after login url:", lp.url());
await lp.close();

await shot(ctx, "dashboard-mobile-dark.png", "/dashboard", "dark");
await shot(ctx, "profile-mobile-dark.png", "/profile", "dark");
await shot(ctx, "dashboard-mobile-light.png", "/dashboard", "light");
await shot(ctx, "activity-mobile-light.png", "/activity", "light");
await shot(ctx, "settle-mobile-light.png", "/settle", "light");
await shot(ctx, "roommates-mobile-light.png", "/roommates", "light");
await shot(ctx, "profile-mobile-light.png", "/profile", "light");
await shot(ctx, "dashboard-desktop-light.png", "/dashboard", "light", 1440, 900);

await browser.close();
console.log("DONE");
