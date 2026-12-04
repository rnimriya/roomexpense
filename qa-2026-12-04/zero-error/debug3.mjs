import { chromium } from "playwright-core";

const exe =
  process.env.HOME +
  "/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell";
const B = "https://roomexpense-seven.vercel.app";
const OUT = "qa-2026-12-04/zero-error";

const browser = await chromium.launch({ executablePath: exe, args: ["--no-sandbox"] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, proxy: { server: "http://127.0.0.1:18080" } });
const page = await ctx.newPage();
page.on("console", (m) => { if (m.type() === "error") console.log("[console-err]", m.text().slice(0, 160)); });

await page.goto(B + "/login", { waitUntil: "networkidle" });
await page.fill('input[type="email"]', "alice@example.com");
await page.fill('input[type="password"]', "password");
await page.click('button[type="submit"]');
await page.waitForURL("**/dashboard", { timeout: 30000 });

// EXACT expense debug
await page.goto(B + "/expense/new", { waitUntil: "networkidle" });
await page.waitForTimeout(900);
for (const d of "3000") {
  await page.locator("button", { hasText: new RegExp(`^${d}$`) }).first().click();
  await page.waitForTimeout(150);
}
const amt = await page.locator("span.text-5xl").first().innerText();
console.log("amount display:", amt);
await page.click('button:has-text("Continue")');
await page.waitForTimeout(600);
await page.fill('input[placeholder="e.g. Internet Bill"]', "QA Exact Debug");
await page.fill('input[placeholder="…or paste a link to the receipt image"]', "https://roomexpense-seven.vercel.app/logo.webp");
await page.click('button:has-text("Continue")');
await page.waitForTimeout(600);
await page.click('button:has-text("Exact Amounts")');
await page.waitForTimeout(500);
const memberNames = await page.evaluate(() =>
  [...document.querySelectorAll("span")].map((s) => s.textContent).filter((t) => ["Pritam Kumar", "Alice", "Bob", "Charlie"].includes(t || "")),
);
console.log("member order in form:", memberNames);
const inputs = page.locator('input[type="number"]');
console.log("exact inputs count:", await inputs.count());
for (let i = 0; i < 3; i++) await inputs.nth(i).fill("10");
await page.waitForTimeout(400);
const entered = await page.locator("body").innerText();
console.log("entered line:", entered.match(/Entered:[^\n]*/)?.[0]);
await page.screenshot({ path: `${OUT}/debug-exact-step3.png` });
await page.click('button:has-text("Add Expense")');
await page.waitForTimeout(4000);
console.log("url after submit:", page.url());
const toasts = await page.locator("[data-sonner-toast]").allInnerTexts().catch(() => []);
console.log("toasts:", toasts);

// open it
await page.goto(B + "/activity", { waitUntil: "networkidle" });
await page.waitForTimeout(1200);
const link = page.locator("a", { hasText: "QA Exact Debug" }).first();
console.log("activity link count:", await page.locator("a", { hasText: "QA Exact Debug" }).count());
await link.click();
await page.waitForTimeout(1500);
const body = await page.locator("body").innerText();
console.log("detail has $30.00:", body.includes("$30.00"), "| receipt img:", await page.locator('img[alt="Receipt"]').count());
await page.screenshot({ path: `${OUT}/debug-exact-detail.png` });

// cleanup
await page.locator("button:has(svg.lucide-trash-2)").first().click();
await page.waitForTimeout(700);
await page.locator('button:has-text("Delete")').last().click();
await page.waitForTimeout(2000);
console.log("cleaned up");
await browser.close();
