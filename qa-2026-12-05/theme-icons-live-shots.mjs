import { chromium } from "playwright-core";
import { mkdirSync } from "fs";

const BASE = "https://roomexpense-seven.vercel.app";
const OUT = new URL("./shots/theme-icons-live/", import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });
const exe = process.env.HOME + "/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell";

const browser = await chromium.launch({
  executablePath: exe,
  args: ["--no-sandbox"],
  proxy: { server: "http://127.0.0.1:18080" },
});
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });

// login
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

// wait for deploy: profile must show 3 aria-labelled circle buttons
let ready = false;
for (let i = 0; i < 18 && !ready; i++) {
  const resp = await page.goto(BASE + "/profile", { waitUntil: "load", timeout: 90000 });
  await page.waitForTimeout(2500);
  ready = await page.evaluate(() => {
    const g = document.querySelector('div[role="group"][aria-label="Theme"]');
    return !!g && g.querySelectorAll('button[aria-label$="theme"]').length === 3;
  });
  console.log(`try ${i + 1}: status=${resp && resp.status()} iconCircles=${ready}`);
  if (!ready) await page.waitForTimeout(10000);
}
if (!ready) { console.log("DEPLOY NOT LANDED"); await browser.close(); process.exit(1); }

async function state() {
  return await page.evaluate(() => {
    const g = document.querySelector('div[role="group"][aria-label="Theme"]');
    const btns = [...g.querySelectorAll("button")];
    return {
      theme: document.documentElement.dataset.theme,
      stored: localStorage.getItem("rentify-theme"),
      visibleText: g.textContent.trim(),
      labels: btns.map((b) => b.getAttribute("aria-label")),
      pressed: btns.map((b) => b.getAttribute("aria-pressed")),
      sizes: btns.map((b) => Math.round(b.getBoundingClientRect().width)),
      icons: btns.map((b) => b.querySelectorAll("svg").length),
      ring: btns.map((b) => getComputedStyle(b).boxShadow !== "none"),
      bgs: btns.map((b) => getComputedStyle(b).backgroundColor),
    };
  });
}

async function clickTheme(label) {
  await page.click(`div[role="group"][aria-label="Theme"] button[aria-label="${label}"]`);
  await page.waitForTimeout(700);
}

async function scrollRow() {
  await page.evaluate(() => {
    const g = document.querySelector('div[role="group"][aria-label="Theme"]');
    if (g) g.scrollIntoView({ block: "center" });
  });
  await page.waitForTimeout(400);
}

// switching sequence Dark -> Light -> Basic -> Dark
await clickTheme("Dark theme");  console.log("CLICK dark :", JSON.stringify(await state()));
await clickTheme("Light theme"); console.log("CLICK light:", JSON.stringify(await state()));
await scrollRow(); await page.screenshot({ path: OUT + "profile-mobile-light.png" });
await clickTheme("Basic theme"); console.log("CLICK basic:", JSON.stringify(await state()));
await scrollRow(); await page.screenshot({ path: OUT + "profile-mobile-basic.png" });
await clickTheme("Dark theme");  console.log("CLICK dark2:", JSON.stringify(await state()));
await scrollRow(); await page.screenshot({ path: OUT + "profile-mobile-dark.png" });

// persistence: pick Basic, reload, theme must stay Basic
await clickTheme("Basic theme");
await page.reload({ waitUntil: "load", timeout: 90000 });
await page.waitForTimeout(2500);
console.log("AFTER RELOAD (expect basic):", JSON.stringify(await state()));
await clickTheme("Dark theme");

// dashboard 200
const d = await page.goto(BASE + "/dashboard", { waitUntil: "load", timeout: 90000 });
console.log("dashboard status", d && d.status());

await page.close();
await browser.close();
console.log("DONE");
