import { chromium } from 'playwright-core';
const exe = process.env.HOME + '/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell';
const B = 'https://roomexpense-seven.vercel.app';
const browser = await chromium.launch({ executablePath: exe, args: ['--no-sandbox'] });
async function shot(pageName, path, vp, loginFirst) {
  const ctx = await browser.newContext({ viewport: vp, proxy: { server: 'http://127.0.0.1:18080' } });
  const page = await ctx.newPage();
  if (loginFirst) {
    await page.goto(B + '/login', { waitUntil: 'networkidle' });
    await page.fill('input[type="email"]', 'alice@example.com');
    await page.fill('input[type="password"]', 'password');
    await page.click('button[type="submit"]');
    await page.waitForURL('**/dashboard', { timeout: 25000 });
  }
  await page.goto(B + path, { waitUntil: 'networkidle' });
  await page.waitForTimeout(900);
  await page.screenshot({ path: `qa-2026-12-04/shots/${pageName}` });
  console.log('shot', pageName);
  await ctx.close();
}
await shot('dashboard-header-desktop.png', '/dashboard', { width: 1440, height: 1000 }, true);
await shot('dashboard-header-mobile.png', '/dashboard', { width: 390, height: 844 }, true);
await shot('activity-header-mobile.png', '/activity', { width: 390, height: 844 }, true);
await browser.close();
