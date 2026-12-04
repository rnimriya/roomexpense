import { chromium } from "playwright-core";

const BASE = "http://127.0.0.1:8811";
const OUT = new URL(".", import.meta.url).pathname;
const exe = process.env.HOME + "/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell";
const TAG = process.env.TAG || "before";

const browser = await chromium.launch({ executablePath: exe, args: ["--no-sandbox"] });

async function shot(name, { theme, file, width = 390, height = 844, scroll = 0 }) {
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
  if (scroll) {
    await page.evaluate((y) => {
      const el = document.querySelector("[data-radix-scroll-area-viewport]") || document.scrollingElement;
      el.scrollTo(0, y);
    }, scroll);
    await page.waitForTimeout(800);
  }
  const info = await page.evaluate(() => {
    const col = document.querySelector("div.max-w-\\[720px\\]") || document.querySelector("div.max-w-\\[480px\\]") || document.querySelector("body > div > div");
    return {
      theme: document.documentElement.dataset.theme || "(none)",
      colW: col ? Math.round(col.getBoundingClientRect().width) : -1,
    };
  });
  await page.screenshot({ path: OUT + name });
  console.log(name, JSON.stringify(info));
  await ctx.close();
}

await shot(`profile-${TAG}-light-top.png`, { theme: "light", file: "profile/" });
await shot(`profile-${TAG}-light-scrolled.png`, { theme: "light", file: "profile/", scroll: 900 });
await shot(`profile-${TAG}-dark-top.png`, { theme: "dark", file: "profile/" });
await shot(`profile-${TAG}-dark-scrolled.png`, { theme: "dark", file: "profile/", scroll: 900 });
await shot(`dashboard-${TAG}-light-1440.png`, { theme: "light", file: "dashboard/", width: 1440, height: 900 });
await shot(`dashboard-${TAG}-dark-1440.png`, { theme: "dark", file: "dashboard/", width: 1440, height: 900 });
await shot(`profile-${TAG}-light-1440.png`, { theme: "light", file: "profile/", width: 1440, height: 900 });
await shot(`profile-${TAG}-dark-1440.png`, { theme: "dark", file: "profile/", width: 1440, height: 900 });

await browser.close();
console.log("DONE");
