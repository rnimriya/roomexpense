import { chromium } from "playwright-core";

const BASE = "https://roomexpense-seven.vercel.app";
const OUT = new URL(".", import.meta.url).pathname;
const exe = process.env.HOME + "/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell";

const browser = await chromium.launch({ executablePath: exe, args: ["--no-sandbox"] });

async function newPage(theme) {
  const ctx = await browser.newContext({ viewport: { width: 375, height: 812 }, proxy: { server: "http://127.0.0.1:18080" } });
  if (theme) {
    await ctx.addInitScript((t) => { try { localStorage.setItem("rentify-theme", t); } catch (e) {} }, theme);
  }
  return { ctx, page: await ctx.newPage() };
}

async function shot(name, { theme, path, email = "alice@example.com", actions, auth = true }) {
  const { ctx, page } = await newPage(theme);
  if (auth) {
    await page.goto(BASE + "/login", { waitUntil: "networkidle", timeout: 60000 });
    await page.fill('input[type="email"]', email);
    await page.fill('input[type="password"]', "password");
    await page.click('button[type="submit"]');
    await page.waitForURL("**/dashboard", { timeout: 60000 }).catch(() => {});
    await page.waitForTimeout(2000);
  }
  await page.goto(BASE + path, { waitUntil: "networkidle", timeout: 60000 }).catch(() => {});
  await page.waitForTimeout(1800);
  if (actions) await actions(page);
  const themeAttr = await page.evaluate(() => document.documentElement.dataset.theme || "(none)");
  await page.screenshot({ path: OUT + name, fullPage: false });
  console.log(name, "theme=" + themeAttr, "url=" + page.url());
  await ctx.close();
}

for (const theme of ["dark", "light"]) {
  await shot(`login-${theme}-mobile.png`, { theme, path: "/login", auth: false });
  await shot(`register-${theme}-mobile.png`, { theme, path: "/register", auth: false });
  await shot(`dashboard-${theme}-mobile.png`, { theme, path: "/dashboard" });
  await shot(`activity-${theme}-mobile.png`, { theme, path: "/activity" });
  await shot(`roommates-${theme}-mobile.png`, { theme, path: "/roommates" });
  await shot(`profile-${theme}-mobile.png`, { theme, path: "/profile" });
  await shot(`expense-new-${theme}-mobile.png`, { theme, path: "/expense/new" });
  await shot(`settle-${theme}-mobile.png`, {
    theme, path: "/settle", email: "bob@example.com",
    actions: async (page) => {
      const trigger = page.locator("button", { hasText: "Select roommate" }).first();
      if (await trigger.count()) {
        await trigger.click();
        await page.waitForTimeout(600);
        const opt = page.locator("button", { hasText: "You owe" }).first();
        if (await opt.count()) await opt.click();
        await page.waitForTimeout(800);
      }
    },
  });
}
await browser.close();
console.log("ALL DONE");
