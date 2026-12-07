import { chromium } from "playwright-core";
import { mkdirSync } from "fs";

const BASE = "https://roomexpense-seven.vercel.app";
const OUT = new URL("./shots/remove-greeting/", import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });
const exe = process.env.HOME + "/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell";

const px = new URL(process.env.https_proxy || process.env.HTTPS_PROXY);
const browser = await chromium.launch({
  executablePath: exe,
  args: ["--no-sandbox"],
  proxy: {
    server: `${px.protocol}//${px.hostname}:${px.port}`,
    username: decodeURIComponent(px.username),
    password: decodeURIComponent(px.password),
  },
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

const page = await ctx.newPage();
const resp = await page.goto(BASE + "/dashboard", { waitUntil: "load", timeout: 90000 });
console.log("dashboard status:", resp && resp.status(), "url:", page.url());
await page.waitForTimeout(2500);

const check = async () => page.evaluate(() => {
  const text = document.body.innerText || "";
  const h2big = [...document.querySelectorAll("h2")].find((h) => h.className.includes("text-[37px]"));
  const hero = document.querySelector(".v0-hero");
  const header = document.querySelector("header, .z-40");
  return {
    hasGreetingText: /good (morning|afternoon|evening)/i.test(text),
    hasBigH2: !!h2big,
    bigH2Text: h2big ? h2big.textContent.trim() : null,
    heroPresent: !!hero,
    heroTop: hero ? Math.round(hero.getBoundingClientRect().top) : null,
    bodyBg: getComputedStyle(document.body).backgroundColor,
    overflowX: document.documentElement.scrollWidth > document.documentElement.clientWidth,
  };
});

for (const theme of ["basic", "dark"]) {
  await page.evaluate((t) => {
    try { localStorage.setItem("rentify-theme", t); } catch (e) {}
    document.documentElement.dataset.theme = t;
    document.documentElement.classList.toggle("dark", t === "dark");
  }, theme);
  await page.waitForTimeout(600);
  const info = await check();
  console.log(theme.toUpperCase(), JSON.stringify(info));
  await page.screenshot({ path: `${OUT}dashboard-mobile-${theme}.png` });
}

await page.close();
await browser.close();
console.log("DONE");
