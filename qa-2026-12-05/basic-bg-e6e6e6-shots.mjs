import { chromium } from "playwright-core";
import { mkdirSync } from "fs";

const BASE = "https://roomexpense-seven.vercel.app";
const OUT = new URL("./shots/basic-bg-e6e6e6/", import.meta.url).pathname;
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
    const hero = document.querySelector(".v0-hero");
    const card = document.querySelector(".bg-\\[\\#181a1b\\]");
    let gap = null;
    if (g && hero) {
      gap = Math.round((hero.getBoundingClientRect().top - g.getBoundingClientRect().bottom) * 10) / 10;
    }
    return {
      theme: document.documentElement.dataset.theme,
      bodyBg: getComputedStyle(document.body).backgroundColor,
      greeting: g ? {
        text: g.textContent.trim(),
        fontSize: getComputedStyle(g).fontSize,
        overflow: g.scrollWidth > g.clientWidth,
      } : null,
      gapBelowNamePx: gap,
      cardBg: card ? getComputedStyle(card).backgroundColor : null,
    };
  });
}

const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
const lp = await ctx.newPage();
await lp.goto(BASE + "/login", { waitUntil: "load", timeout: 90000 });
await lp.waitForTimeout(2000);
await applyTheme(lp, "basic");
console.log("LOGINPAGE basic", JSON.stringify(await pageInfo(lp)));
await lp.fill("input[type='email']", "alice@example.com");
await lp.fill("input[type='password']", "password");
await lp.click("button[type='submit']");
await lp.waitForTimeout(5000);
console.log("after login url:", lp.url());
await lp.close();

for (const theme of ["basic", "dark"]) {
  const page = await ctx.newPage();
  await page.setViewportSize({ width: 390, height: 844 });
  const resp = await page.goto(BASE + "/dashboard", { waitUntil: "load", timeout: 90000 });
  console.log("dashboard status", theme, resp && resp.status());
  await page.waitForTimeout(2500);
  await applyTheme(page, theme);
  console.log("DASHBOARD", theme, JSON.stringify(await pageInfo(page)));
  await page.screenshot({ path: OUT + `dashboard-mobile-${theme}.png` });
  await page.close();
}

await browser.close();
console.log("DONE");
