import { chromium } from "playwright-core";

const BASE = "https://roomexpense-seven.vercel.app";
const OUT = new URL(".", import.meta.url).pathname;
const exe = process.env.HOME + "/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell";

const browser = await chromium.launch({ executablePath: exe, args: ["--no-sandbox"] });

async function shot(name, { width, height, theme, path, email = "alice@example.com", actions }) {
  const ctx = await browser.newContext({ viewport: { width, height }, proxy: { server: "http://127.0.0.1:18080" } });
  if (theme) {
    await ctx.addInitScript((t) => {
      try { localStorage.setItem("rentify-theme", t); } catch (e) {}
    }, theme);
  }
  const page = await ctx.newPage();
  await page.goto(BASE + "/login", { waitUntil: "networkidle", timeout: 60000 });
  await page.fill('input[type="email"]', email);
  await page.fill('input[type="password"]', "password");
  await page.click('button[type="submit"]');
  await page.waitForURL("**/dashboard", { timeout: 60000 }).catch(() => {});
  await page.waitForTimeout(2500);
  await page.goto(BASE + path, { waitUntil: "networkidle", timeout: 60000 }).catch(() => {});
  await page.waitForTimeout(2000);
  if (actions) await actions(page);
  const themeAttr = await page.evaluate(() => document.documentElement.dataset.theme || "(none)");
  const font = await page.evaluate(() => getComputedStyle(document.body).fontFamily);
  await page.screenshot({ path: OUT + name, fullPage: false });
  console.log(name, "theme=" + themeAttr, "font=" + font, "url=" + page.url());
  await ctx.close();
}

const M = { width: 390, height: 844 };
const D = { width: 1440, height: 900 };

// Mobile, both themes, all 6 screens
for (const theme of ["dark", "light"]) {
  await shot(`dashboard-${theme}-mobile.png`, { ...M, theme, path: "/dashboard" });
  await shot(`activity-${theme}-mobile.png`, { ...M, theme, path: "/activity" });
  await shot(`roommates-${theme}-mobile.png`, { ...M, theme, path: "/roommates" });
  await shot(`profile-${theme}-mobile.png`, { ...M, theme, path: "/profile" });
  await shot(`expense-new-${theme}-mobile.png`, { ...M, theme, path: "/expense/new" });
  // Bob owes Alice -> settle screen has content
  await shot(`settle-${theme}-mobile.png`, {
    ...M, theme, path: "/settle", email: "bob@example.com",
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

// Desktop dashboard both themes
await shot("dashboard-dark-desktop.png", { ...D, theme: "dark", path: "/dashboard" });
await shot("dashboard-light-desktop.png", { ...D, theme: "light", path: "/dashboard" });

await browser.close();
console.log("DONE");
