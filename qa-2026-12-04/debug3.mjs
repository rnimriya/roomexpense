import { chromium } from 'playwright-core';
const exe = process.env.HOME + '/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell';
const B = 'https://roomexpense-seven.vercel.app';
const browser = await chromium.launch({ executablePath: exe, args: ['--no-sandbox'] });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 }, proxy: { server: 'http://127.0.0.1:18080' } });
const page = await ctx.newPage();
await page.goto(B + '/login', { waitUntil: 'networkidle' });
await page.fill('input[type="email"]', 'alice@example.com');
await page.fill('input[type="password"]', 'password');
await page.click('button[type="submit"]');
await page.waitForURL('**/dashboard', { timeout: 25000 });

// check the created PCT expense detail
await page.goto(B + '/expense/cmx7xvg4m000008jvpjvgy9hu', { waitUntil: 'networkidle' });
await page.waitForTimeout(800);
console.log('--- PCT expense detail ---');
console.log((await page.innerText('body')).slice(0, 1200));

// EXACT flow debug
await page.goto(B + '/expense/new', { waitUntil: 'networkidle' });
for (const k of '10'.split('')) await page.click(`button:text-is("${k}")`);
await page.click('button:text-is("Continue")');
await page.waitForTimeout(800);
await page.getByPlaceholder('e.g. Internet Bill').pressSequentially('QA-DEBUG Exact', { delay: 15 });
await page.click('button:text-is("Continue")');
await page.waitForTimeout(900);
await page.locator('button:has-text("Exact Amounts")').first().click();
await page.waitForTimeout(700);
console.log('--- EXACT step body ---');
console.log((await page.innerText('body')).slice(0, 1500));
const inputs = await page.$$eval('input', els => els.map(e => ({ ph: e.placeholder, val: e.value, type: e.type })));
console.log('inputs:', JSON.stringify(inputs));
await page.screenshot({ path: 'shots/debug-exact-step.png' });
await browser.close();
