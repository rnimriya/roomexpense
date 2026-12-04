import { chromium } from "playwright-core";

const exe =
  process.env.HOME +
  "/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell";
const B = "https://roomexpense-seven.vercel.app";
const OUT = "qa-2026-12-04/zero-error";

const browser = await chromium.launch({ executablePath: exe, args: ["--no-sandbox"] });
const ctx = await browser.newContext({
  viewport: { width: 390, height: 844 },
  proxy: { server: "http://127.0.0.1:18080" },
});
const page = await ctx.newPage();
page.on("console", (m) => console.log("[console]", m.type(), m.text().slice(0, 200)));
page.on("pageerror", (e) => console.log("[pageerror]", String(e).slice(0, 200)));
page.on("requestfailed", (r) => console.log("[reqfail]", r.url().slice(0, 120), r.failure()?.errorText));

await page.goto(B + "/login", { waitUntil: "networkidle" });
await page.fill('input[type="email"]', "alice@example.com");
await page.fill('input[type="password"]', "password");
await page.click('button[type="submit"]');
await page.waitForURL("**/dashboard", { timeout: 30000 });
console.log("logged in");

// --- OCR debug ---
await page.goto(B + "/expense/new", { waitUntil: "networkidle" });
await page.waitForTimeout(800);
await page.locator("button", { hasText: /^1$/ }).first().click();
await page.click('button:has-text("Continue")');
await page.waitForTimeout(600);
await page.setInputFiles('input[type="file"]', `${OUT}/test-receipt.png`);
console.log("file set, waiting for OCR (up to 150s)...");
try {
  await page.waitForFunction(
    () => document.querySelector('input[placeholder="e.g. Internet Bill"]')?.value?.toLowerCase().includes("walmart"),
    null,
    { timeout: 150000 },
  );
  console.log("OCR TITLE OK");
} catch {
  console.log("OCR title not filled in 150s");
}
const desc = await page.locator('input[placeholder="e.g. Internet Bill"]').inputValue();
const date = await page.locator('input[type="date"]').inputValue().catch(() => "?");
const cat = await page.locator('button[aria-label="Expense category"]').innerText().catch(() => "?");
const toasts = await page.locator("[data-sonner-toast]").allInnerTexts().catch(() => []);
console.log("desc=", desc, "| date=", date, "| cat=", cat, "| toasts=", toasts);
await page.screenshot({ path: `${OUT}/debug-ocr.png` });

// --- CSV debug ---
await page.goto(B + "/import", { waitUntil: "networkidle" });
await page.waitForTimeout(800);
await page.setInputFiles('input[type="file"]', `${OUT}/sample-import.csv`);
await page.waitForTimeout(2000);
let body = await page.locator("body").innerText();
console.log("--- import preview body ---\n", body.slice(0, 1200));
const importBtn = page.locator('button:has-text("Import")').last();
console.log("import btn text:", await importBtn.innerText().catch(() => "?"), "disabled:", await importBtn.isDisabled().catch(() => "?"));
await importBtn.click().catch((e) => console.log("import click err", String(e).slice(0, 120)));
await page.waitForTimeout(5000);
body = await page.locator("body").innerText();
console.log("--- after import body ---\n", body.slice(0, 1200));
await page.screenshot({ path: `${OUT}/debug-csv.png` });

await browser.close();
