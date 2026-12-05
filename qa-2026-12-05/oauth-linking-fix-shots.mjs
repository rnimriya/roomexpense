import { chromium } from "playwright-core";
import { mkdirSync } from "fs";

const BASE = "https://roomexpense-seven.vercel.app";
const OUT = new URL("./shots/oauth-linking-fix/", import.meta.url).pathname;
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
const page = await ctx.newPage();
const resp = await page.goto(BASE + "/login", { waitUntil: "load", timeout: 90000 });
await page.waitForTimeout(3000);
console.log("login status:", resp && resp.status(), "url:", page.url());
const info = await page.evaluate(() => ({
  hasEmail: !!document.querySelector("input[type='email']"),
  hasPassword: !!document.querySelector("input[type='password']"),
  googleBtn: [...document.querySelectorAll("button")].map((b) => b.textContent.trim()).filter((t) => /google/i.test(t)),
}));
console.log("page info:", JSON.stringify(info));
await page.screenshot({ path: OUT + "login-mobile.png" });
await page.close();
await browser.close();
console.log("DONE");
