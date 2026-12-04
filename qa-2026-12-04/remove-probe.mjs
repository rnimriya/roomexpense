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
await page.goto(B + '/roommates', { waitUntil: 'networkidle' });
await page.waitForTimeout(1000);
let t = await page.innerText('body');
console.log('member present before:', t.includes('QA Phantom Two'));
const btn = page.locator('button[title="Remove QA Phantom Two"]');
console.log('remove btn count:', await btn.count());
if (await btn.count()) {
  await btn.first().click();
  await page.waitForTimeout(3000);
  t = await page.innerText('body');
  console.log('member present after:', t.includes('QA Phantom Two'));
  const toast = await page.locator('[data-sonner-toast]').allInnerTexts().catch(() => []);
  console.log('toasts:', JSON.stringify(toast));
  await page.screenshot({ path: 'qa-2026-12-04/shots/remove-probe.png' });
}
await browser.close();
