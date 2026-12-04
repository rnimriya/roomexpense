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
page.on("console", (m) => { if (m.type() === "error") console.log("[console-err]", m.text().slice(0, 160)); });

await page.goto(B + "/login", { waitUntil: "networkidle" });
await page.fill('input[type="email"]', "alice@example.com");
await page.fill('input[type="password"]', "password");
await page.click('button[type="submit"]');
await page.waitForURL("**/dashboard", { timeout: 30000 });

// Rent debug
await page.goto(B + "/rent", { waitUntil: "networkidle" });
await page.waitForTimeout(2500);
await page.fill('input[placeholder="2400"]', "2400");
await page.waitForTimeout(1500);
let body = await page.locator("body").innerText();
console.log("RENT has 800:", body.includes("800"), "| has 'Each roommate pays':", body.includes("Each roommate pays"));
await page.screenshot({ path: `${OUT}/debug-rent.png` });

// CSV debug
await page.goto(B + "/import", { waitUntil: "networkidle" });
await page.waitForTimeout(800);
await page.setInputFiles('input[type="file"]', `${OUT}/sample-import.csv`);
await page.waitForTimeout(2000);
body = await page.locator("body").innerText();
console.log("CSV preview has rows:", body.includes("QA Import Groceries"));
await page.click('button:has-text("Import 2 expenses")');
await page.waitForTimeout(5000);
body = await page.locator("body").innerText();
console.log("CSV after:", body.match(/Imported \d+ expenses/)?.[0], "| failed text:", /row\(s\) failed/.test(body));
console.log(body.slice(body.indexOf("Imported"), body.indexOf("Imported") + 400));

// Dashboard Walmart case check
await page.goto(B + "/dashboard", { waitUntil: "networkidle" });
await page.waitForTimeout(1200);
body = await page.locator("body").innerText();
console.log("DASH walmart any-case:", /walmart/i.test(body));

// Grocery leftover check
await page.goto(B + "/grocery", { waitUntil: "networkidle" });
await page.waitForTimeout(1200);
body = await page.locator("body").innerText();
console.log("GROCERY QA Milk remains:", body.includes("QA Milk"));

// Bob settle amounts
const ctx2 = await browser.newContext({ viewport: { width: 390, height: 844 }, proxy: { server: "http://127.0.0.1:18080" } });
const bob = await ctx2.newPage();
await bob.goto(B + "/login", { waitUntil: "networkidle" });
await bob.fill('input[type="email"]', "bob@example.com");
await bob.fill('input[type="password"]', "password");
await bob.click('button[type="submit"]');
await bob.waitForURL("**/dashboard", { timeout: 30000 });
await bob.goto(B + "/settle", { waitUntil: "networkidle" });
await bob.waitForTimeout(2000);
body = await bob.locator("body").innerText();
console.log("BOB settle page:", body.slice(0, 400).replace(/\n+/g, " | "));

await browser.close();
