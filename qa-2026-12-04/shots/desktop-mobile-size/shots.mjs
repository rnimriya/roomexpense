import { chromium } from "playwright-core";
const BASE = "http://127.0.0.1:8812";
const OUT = new URL(".", import.meta.url).pathname;
const exe = process.env.HOME + "/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell";
const browser = await chromium.launch({ executablePath: exe, args: ["--no-sandbox"] });

async function shot(name, { theme, file, width = 1440, height = 900 }) {
  const ctx = await browser.newContext({ viewport: { width, height } });
  await ctx.addInitScript((t) => { try { localStorage.setItem("rentify-theme", t); } catch (e) {} }, theme);
  const page = await ctx.newPage();
  await page.goto(`${BASE}/${file}`, { waitUntil: "load", timeout: 60000 }).catch(() => {});
  await page.waitForTimeout(2500);
  await page.evaluate((t) => {
    try { localStorage.setItem("rentify-theme", t); } catch (e) {}
    document.documentElement.dataset.theme = t;
    document.documentElement.classList.toggle("dark", t === "dark");
  }, theme);
  await page.waitForTimeout(600);
  const info = await page.evaluate(() => {
    const col = document.querySelector("div.max-w-\\[480px\\]") || document.querySelector("div.max-w-\\[720px\\]");
    const nav = document.querySelector("div.max-w-\\[456px\\]") || document.querySelector("div.max-w-\\[696px\\]");
    const r = col ? col.getBoundingClientRect() : null;
    return {
      theme: document.documentElement.dataset.theme || "(none)",
      colW: r ? Math.round(r.width) : -1,
      leftGap: r ? Math.round(r.left) : -1,
      rightGap: r ? Math.round(window.innerWidth - r.right) : -1,
      navW: nav ? Math.round(nav.getBoundingClientRect().width) : -1,
      hScroll: document.documentElement.scrollWidth > window.innerWidth,
    };
  });
  await page.screenshot({ path: OUT + name });
  console.log(name, JSON.stringify(info));
  await ctx.close();
}

for (const theme of ["dark", "light"]) {
  await shot(`dashboard-desktop-${theme}.png`, { theme, file: "dashboard/" });
  await shot(`activity-desktop-${theme}.png`, { theme, file: "activity/" });
  await shot(`roommates-desktop-${theme}.png`, { theme, file: "roommates/" });
  await shot(`profile-desktop-${theme}.png`, { theme, file: "profile/" });
  await shot(`login-desktop-${theme}.png`, { theme, file: "login/" });
}
await shot(`dashboard-mobile-dark.png`, { theme: "dark", file: "dashboard/", width: 390, height: 844 });
await shot(`dashboard-mobile-light.png`, { theme: "light", file: "dashboard/", width: 390, height: 844 });

await browser.close();
console.log("DONE");
