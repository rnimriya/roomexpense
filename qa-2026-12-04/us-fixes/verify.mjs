import { chromium } from "playwright-core";
import fs from "fs";

const exe =
  process.env.HOME +
  "/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell";
const B = "https://roomexpense-seven.vercel.app";
const OUT = "qa-2026-12-04/us-fixes";
fs.mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ executablePath: exe, args: ["--no-sandbox"] });
const results = {};

async function login(page, email) {
  await page.goto(B + "/login", { waitUntil: "networkidle" });
  await page.fill('input[type="email"]', email);
  await page.fill('input[type="password"]', "password");
  await page.click('button[type="submit"]');
  await page.waitForURL("**/dashboard", { timeout: 30000 });
}

// --- FREE unlimited members test: Bob + QA-TEST Apt (FREE plan) ---
{
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    proxy: { server: "http://127.0.0.1:18080" },
  });
  const page = await ctx.newPage();
  await login(page, "bob@example.com");
  await page.goto(B + "/roommates", { waitUntil: "networkidle" });
  await page.waitForTimeout(1200);
  // Switch to QA-TEST Apt if the switcher exists
  const switcher = page.locator('select[aria-label="Switch apartment"]');
  if ((await switcher.count()) > 0) {
    const options = await switcher.locator("option").allTextContents();
    const qa = options.find((o) => o.includes("QA-TEST"));
    if (qa) {
      await switcher.selectOption({ label: qa });
      await page.waitForTimeout(2000);
    }
  }
  const planText = await page.locator("body").innerText();
  results.freePlanCard = planText.includes("Free plan — unlimited roommates");
  await page.screenshot({ path: `${OUT}/roommates-free-mobile.png` });

  // Add a roommate (previously blocked on FREE at 1 member)
  const addBtn = page.locator("button", { hasText: "Create New" }).first();
  await addBtn.click().catch(() => undefined);
  await page.waitForTimeout(800);
  await page.fill('input[placeholder="Sarah"]', "QA USFIX");
  await page.fill('input[placeholder="sarah@example.com"]', "qa-usfix@example.com");
  await page.evaluate(() => {
    const btns = [...document.querySelectorAll("button")];
    const b = btns.find((x) => x.textContent?.includes("Add Roommate"));
    b?.click();
  });
  await page.waitForTimeout(2500);
  const afterAdd = await page.locator("body").innerText();
  results.freeAddRoommate = afterAdd.includes("QA USFIX");
  await page.screenshot({ path: `${OUT}/roommates-after-add-mobile.png` });

  // Clean up: close dialog, remove all QA roommates (retries may have added several)
  await page.keyboard.press("Escape");
  await page.waitForTimeout(800);
  for (let i = 0; i < 6; i++) {
    const removeBtn = page.locator('button[title="Remove QA USFIX"]');
    if ((await removeBtn.count()) === 0) break;
    await removeBtn.first().click();
    await page.waitForTimeout(1800);
  }
  const afterRemove = await page.locator("body").innerText();
  results.freeRemoveRoommate = !afterRemove.includes("QA USFIX");
  await ctx.close();
}

// --- Screenshots: new pages as Alice ---
async function shots(vp, tag) {
  const ctx = await browser.newContext({ viewport: vp, proxy: { server: "http://127.0.0.1:18080" } });
  const page = await ctx.newPage();
  await login(page, "alice@example.com");
  for (const [name, path] of [
    ["rent", "/rent"],
    ["grocery", "/grocery"],
    ["reports", "/reports"],
    ["import", "/import"],
    ["settle", "/settle"],
    ["profile", "/profile"],
  ]) {
    await page.goto(B + path, { waitUntil: "networkidle" });
    await page.waitForTimeout(1200);
    await page.screenshot({ path: `${OUT}/${name}-${tag}.png` });
    results[`${name}-${tag}`] = page.url().includes(path);
  }
  await ctx.close();
}
await shots({ width: 1440, height: 1000 }, "desktop");
await shots({ width: 390, height: 844 }, "mobile");

// --- Public pages (no login) ---
{
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    proxy: { server: "http://127.0.0.1:18080" },
  });
  const page = await ctx.newPage();
  for (const [name, path] of [
    ["tools-rent", "/tools/rent-split-calculator"],
    ["tools-bill", "/tools/bill-split-calculator"],
    ["splitwise-alt", "/splitwise-alternative"],
  ]) {
    await page.goto(B + path, { waitUntil: "networkidle" });
    await page.waitForTimeout(1000);
    await page.screenshot({ path: `${OUT}/${name}-mobile.png` });
    results[name] = page.url().includes(path);
  }
  await ctx.close();
}

await browser.close();
console.log(JSON.stringify(results, null, 2));
