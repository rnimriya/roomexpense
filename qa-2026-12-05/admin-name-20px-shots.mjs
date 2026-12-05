import { chromium } from "playwright-core";

const BASE = "https://roomexpense-seven.vercel.app";
const OUT = new URL("./shots/admin-name-20px/", import.meta.url).pathname;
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

async function greetingInfo(page) {
  return page.evaluate(() => {
    const h2s = [...document.querySelectorAll("h2")];
    const g = h2s.find((h) => h.className.includes("text-[20px]")) || h2s[0];
    if (!g) return { found: false };
    const cs = getComputedStyle(g);
    return {
      found: true,
      text: g.textContent.trim(),
      className: g.className,
      fontSize: cs.fontSize,
      fontWeight: cs.fontWeight,
      scrollW: g.scrollWidth,
      clientW: g.clientWidth,
      overflow: g.scrollWidth > g.clientWidth,
      theme: document.documentElement.dataset.theme,
      bodyBg: getComputedStyle(document.body).backgroundColor,
    };
  });
}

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

for (const theme of ["dark", "light"]) {
  const page = await ctx.newPage();
  await page.setViewportSize({ width: 390, height: 844 });
  const resp = await page.goto(BASE + "/dashboard", { waitUntil: "load", timeout: 90000 });
  console.log("dashboard status", theme, resp && resp.status());
  await page.waitForTimeout(2500);
  await applyTheme(page, theme);
  const info = await greetingInfo(page);
  console.log("GREETING", theme, JSON.stringify(info));
  await page.screenshot({ path: OUT + `dashboard-mobile-${theme}.png` });
  await page.close();
}

await browser.close();
console.log("DONE");
