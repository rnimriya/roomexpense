import { chromium } from 'playwright-core';
const exe = process.env.HOME + '/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell';
const B = 'https://roomexpense-seven.vercel.app';
const browser = await chromium.launch({ executablePath: exe, args: ['--no-sandbox'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, proxy: { server: 'http://127.0.0.1:18080' } });
const page = await ctx.newPage();
page.on('console', m => { if (m.type() === 'error') console.log('[console.error]', m.text().slice(0, 300)); });
page.on('pageerror', e => console.log('[pageerror]', String(e).slice(0, 300)));
page.on('response', async r => {
  if (r.request().method() === 'POST' && r.url().includes('/expense/new')) {
    const t = await r.text().catch(() => '');
    const dg = t.match(/digest":"(\d+)"/);
    const id = t.match(/"id":"([a-z0-9]+)"/);
    console.log('[action POST]', r.status(), dg ? 'DIGEST=' + dg[1] : '', id ? 'ID=' + id[1] : '');
  }
});

await page.goto(B + '/login', { waitUntil: 'networkidle' });
await page.fill('input[type="email"]', 'alice@example.com');
await page.fill('input[type="password"]', 'password');
await page.click('button[type="submit"]');
await page.waitForURL('**/dashboard', { timeout: 25000 });
console.log('logged in');

await page.goto(B + '/expense/new', { waitUntil: 'networkidle' });
await page.waitForTimeout(1500);
// Step 1: type amount 1500 -> $15.00 via keypad buttons
for (const d of ['1', '5', '0', '0']) {
  await page.click(`button:text-is("${d}")`);
}
await page.click('button:has-text("Continue")');
await page.waitForTimeout(800);
// Step 2: attach receipt photo (triggers upload 501 + scan)
const fileInput = page.locator('input[type="file"]');
await fileInput.setInputFiles('/home/hatch/workspace/roomexpense/qa-2026-12-04/zero-error/test-receipt.png');
console.log('photo attached, waiting for scan...');
await page.waitForTimeout(12000);
const descVal = await page.locator('input[placeholder="e.g. Internet Bill"]').inputValue().catch(() => '?');
console.log('description after scan:', JSON.stringify(descVal));
let toasts = await page.locator('[data-sonner-toast]').allInnerTexts().catch(() => []);
console.log('toasts after scan:', JSON.stringify(toasts).slice(0, 400));
// ensure description non-empty
if (!descVal) await page.fill('input[placeholder="e.g. Internet Bill"]', 'QA-TEST scan repro delete');
await page.click('button:has-text("Continue")');
await page.waitForTimeout(1000);
// Step 3: select template
await page.click('button:has-text("Rent 40/40/20")');
await page.waitForTimeout(500);
await page.screenshot({ path: '/tmp/repro-step3.png' });
await page.click('button:has-text("Add Expense")');
await page.waitForTimeout(4000);
toasts = await page.locator('[data-sonner-toast]').allInnerTexts().catch(() => []);
console.log('toasts after submit:', JSON.stringify(toasts).slice(0, 600));
console.log('url after submit:', page.url());
await page.screenshot({ path: '/tmp/repro-after-submit.png' });
await browser.close();
