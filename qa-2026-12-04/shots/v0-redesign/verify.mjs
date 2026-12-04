import { chromium } from "playwright-core";

const BASE = "https://roomexpense-seven.vercel.app";
const OUT = new URL(".", import.meta.url).pathname;
const exe = process.env.HOME + "/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell";
const browser = await chromium.launch({ executablePath: exe, args: ["--no-sandbox"] });

async function loginPage(email, width, height, theme) {
  const ctx = await browser.newContext({ viewport: { width, height }, proxy: { server: "http://127.0.0.1:18080" } });
  if (theme) await ctx.addInitScript((t) => { try { localStorage.setItem("rentify-theme", t); } catch (e) {} }, theme);
  const page = await ctx.newPage();
  await page.goto(BASE + "/login", { waitUntil: "networkidle", timeout: 60000 });
  await page.fill('input[type="email"]', email);
  await page.fill('input[type="password"]', "password");
  await page.evaluate(() => { const el = document.querySelector(".overflow-y-auto"); if (el) el.scrollTop = el.scrollHeight; });
  await page.waitForTimeout(600);
  await page.click('button[type="submit"]', { position: { x: 40, y: 20 } });
  await page.waitForURL("**/dashboard", { timeout: 90000 }).catch(() => {});
  await page.waitForTimeout(3000);
  return { ctx, page };
}

// Functional: Bob settles $0.01 with a note
{
  const { ctx, page } = await loginPage("bob@example.com", 390, 844, "dark");
  await page.goto(BASE + "/settle", { waitUntil: "networkidle", timeout: 60000 });
  await page.waitForTimeout(1500);
  const trigger = page.locator("button", { hasText: "Select roommate" }).first();
  await trigger.click();
  await page.waitForTimeout(600);
  await page.locator("button", { hasText: "You owe" }).first().click();
  await page.waitForTimeout(600);
  await page.fill('input[type="number"]', "0.01");
  await page.fill('input[placeholder="Add a note (optional)"]', "v0 redesign QA note");
  await page.evaluate(() => { const el = document.querySelector(".overflow-y-auto"); if (el) el.scrollTop = el.scrollHeight; });
  await page.waitForTimeout(600);
  await page.click('button[type="submit"]', { position: { x: 40, y: 20 } });
  await page.waitForTimeout(3500);
  console.log("settle-with-note url=" + page.url());
  await ctx.close();
}

// Functional: Alice adds a $0.03 EQUAL expense via keypad flow
{
  const { ctx, page } = await loginPage("alice@example.com", 390, 844, "dark");
  await page.goto(BASE + "/expense/new", { waitUntil: "networkidle", timeout: 60000 });
  await page.waitForTimeout(1200);
  await page.click('button:has-text("3")');
  await page.click('button:has-text("Continue")');
  await page.waitForTimeout(800);
  await page.fill('input[placeholder="e.g. Internet Bill"]', "v0 QA expense");
  await page.click('button:has-text("Continue")');
  await page.waitForTimeout(800);
  await page.screenshot({ path: OUT + "expense-split-dark-mobile.png" });
  await page.click('button:has-text("Save expense")');
  await page.waitForTimeout(3500);
  console.log("add-expense url=" + page.url());
  await page.goto(BASE + "/activity", { waitUntil: "networkidle", timeout: 60000 });
  await page.waitForTimeout(1500);
  const found = await page.locator("text=v0 QA expense").count();
  const noteFound = await page.locator("text=v0 redesign QA note").count();
  console.log("activity has v0 QA expense:", found > 0, "| settle note visible:", noteFound > 0);
  await ctx.close();
}

await browser.close();
console.log("DONE");
