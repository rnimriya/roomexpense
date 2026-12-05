import { chromium } from "playwright-core";
import { mkdirSync } from "fs";

const BASE = "https://roomexpense-seven.vercel.app";
const OUT = new URL("./shots/welcome-gap-4px-live/", import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });
const exe = process.env.HOME + "/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell";

const browser = await chromium.launch({
  executablePath: exe,
  args: ["--no-sandbox"],
  proxy: { server: "http://127.0.0.1:18080" },
});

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

const measure = () => {
  const g = [...document.querySelectorAll("h2")].find((h) => h.className.includes("text-[37px]"));
  const hero = document.querySelector(".v0-hero");
  return {
    bodyBg: getComputedStyle(document.body).backgroundColor,
    greeting: g ? { text: g.textContent.trim(), fontSize: getComputedStyle(g).fontSize } : null,
    gapPx: g && hero ? Math.round((hero.getBoundingClientRect().top - g.getBoundingClientRect().bottom) * 10) / 10 : null,
    overflowX: document.documentElement.scrollWidth > document.documentElement.clientWidth,
  };
};

async function shot(theme, file) {
  const page = await ctx.newPage();
  const resp = await page.goto(BASE + "/dashboard", { waitUntil: "load", timeout: 90000 });
  console.log(theme, "dashboard status", resp && resp.status());
  await page.waitForTimeout(2500);
  await page.evaluate((t) => {
    try { localStorage.setItem("rentify-theme", t); } catch (e) {}
    document.documentElement.dataset.theme = t;
    document.documentElement.classList.toggle("dark", t === "dark");
  }, theme);
  await page.waitForTimeout(600);
  const m = await page.evaluate(measure);
  console.log(theme.toUpperCase(), JSON.stringify(m));
  await page.screenshot({ path: OUT + file });
  await page.close();
  return m;
}

const basic = await shot("basic", "dashboard-mobile-basic.png");
const dark = await shot("dark", "dashboard-mobile-dark.png");
console.log("RESULT basic gap:", basic.gapPx, "| dark gap:", dark.gapPx);
await browser.close();
