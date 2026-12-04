import { chromium } from "playwright-core";

const BASE = process.env.BASE || "https://roomexpense-seven.vercel.app";
const OUT = new URL(".", import.meta.url).pathname;
const exe = process.env.HOME + "/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell";
const TAG = process.env.TAG || "before";

function proxyFromEnv() {
  const raw = process.env.https_proxy || process.env.HTTPS_PROXY;
  if (!raw) return undefined;
  const u = new URL(raw);
  return { server: `${u.protocol}//${u.hostname}:${u.port}`, username: decodeURIComponent(u.username), password: decodeURIComponent(u.password) };
}
const PROXY = proxyFromEnv();

const browser = await chromium.launch({ executablePath: exe, args: ["--no-sandbox"] });

async function shot(name, { theme, path = "/profile", scroll = 0 }) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, proxy: PROXY });
  await ctx.addInitScript((t) => { try { localStorage.setItem("rentify-theme", t); } catch (e) {} }, theme);
  const page = await ctx.newPage();
  await page.goto(BASE + "/login", { waitUntil: "networkidle", timeout: 60000 });
  await page.fill('input[type="email"]', "alice@example.com");
  await page.fill('input[type="password"]', "password");
  await page.click('button[type="submit"]');
  await page.waitForURL("**/dashboard", { timeout: 60000 }).catch(() => {});
  await page.waitForTimeout(2000);
  await page.goto(BASE + path, { waitUntil: "networkidle", timeout: 60000 }).catch(() => {});
  await page.waitForTimeout(2000);
  if (scroll) {
    await page.evaluate((y) => {
      const el = document.querySelector("[data-radix-scroll-area-viewport]") || document.scrollingElement;
      el.scrollTo(0, y);
    }, scroll);
    await page.waitForTimeout(800);
  }
  const themeAttr = await page.evaluate(() => document.documentElement.dataset.theme || "(none)");
  await page.screenshot({ path: OUT + name });
  console.log(name, "theme=" + themeAttr, "url=" + page.url());
  await ctx.close();
}

await shot(`profile-${TAG}-light-top.png`, { theme: "light" });
await shot(`profile-${TAG}-light-scrolled.png`, { theme: "light", scroll: 900 });
await shot(`profile-${TAG}-dark-top.png`, { theme: "dark" });
await shot(`profile-${TAG}-dark-scrolled.png`, { theme: "dark", scroll: 900 });

await browser.close();
console.log("DONE");
