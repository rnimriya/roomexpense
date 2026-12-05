import { chromium } from "playwright-core";
const BASE = "https://roomexpense-seven.vercel.app";
const OUT = new URL(".", import.meta.url).pathname;
const exe = process.env.HOME + "/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell";
const browser = await chromium.launch({ executablePath: exe, args: ["--no-sandbox"], proxy: { server: "http://127.0.0.1:18080" } });

async function shot(name, path, theme = "dark") {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript((t) => { try { localStorage.setItem("rentify-theme", t); } catch (e) {} }, theme);
  const page = await ctx.newPage();
  await page.goto(BASE + path, { waitUntil: "load", timeout: 60000 }).catch(() => {});
  await page.waitForTimeout(3000);
  await page.evaluate((t) => {
    try { localStorage.setItem("rentify-theme", t); } catch (e) {}
    document.documentElement.dataset.theme = t;
    document.documentElement.classList.toggle("dark", t === "dark");
  }, theme);
  await page.waitForTimeout(700);
  const info = await page.evaluate(() => {
    const inp = document.querySelector('input[type="email"]') || document.querySelector("input");
    const cs = inp ? getComputedStyle(inp) : null;
    return {
      theme: document.documentElement.dataset.theme,
      body: getComputedStyle(document.body).backgroundColor,
      inputBg: cs ? cs.backgroundColor : "(none)",
      inputBorderBottom: cs ? `${cs.borderBottomWidth} ${cs.borderBottomStyle} ${cs.borderBottomColor}` : "(none)",
      inputBorderTop: cs ? cs.borderTopWidth : "(none)",
      inputBorderLeft: cs ? cs.borderLeftWidth : "(none)",
      inputRadius: cs ? cs.borderRadius : "(none)",
    };
  });
  await page.screenshot({ path: OUT + name });
  console.log(name, JSON.stringify(info));
  await ctx.close();
}

await shot("login-mobile-dark.png", "/login");
await shot("register-mobile-dark.png", "/register");
await shot("login-mobile-light.png", "/login", "light");

await browser.close();
console.log("DONE");
