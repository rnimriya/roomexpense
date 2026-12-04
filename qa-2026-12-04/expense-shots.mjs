import { chromium } from 'playwright-core';
const exe = process.env.HOME + '/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell';
const B = 'https://roomexpense-seven.vercel.app';
const tag = process.argv[2] || 'before';
const browser = await chromium.launch({ executablePath: exe, args: ['--no-sandbox'] });
async function shot(name, vp) {
  const ctx = await browser.newContext({ viewport: vp, proxy: { server: 'http://127.0.0.1:18080' } });
  const page = await ctx.newPage();
  await page.goto(B + '/login', { waitUntil: 'networkidle' });
  await page.fill('input[type="email"]', 'alice@example.com');
  await page.fill('input[type="password"]', 'password');
  await page.click('button[type="submit"]');
  await page.waitForURL('**/dashboard', { timeout: 25000 });
  await page.goto(B + '/expense/e1', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1000);
  await page.screenshot({ path: `qa-2026-12-04/shots/expense-detail-${tag}-${name}.png` });
  console.log('shot', name, page.url());
  await ctx.close();
}
await shot('desktop', { width: 1440, height: 1000 });
await shot('mobile', { width: 390, height: 844 });
await browser.close();
