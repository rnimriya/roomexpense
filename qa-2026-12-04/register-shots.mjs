import { chromium } from 'playwright-core';
const exe = process.env.HOME + '/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell';
const B = process.argv[2] || 'http://localhost:3123';
const useProxy = B.startsWith('https://');
const browser = await chromium.launch({ executablePath: exe, args: ['--no-sandbox'] });
async function shot(name, vp) {
  const ctx = await browser.newContext({ viewport: vp, ...(useProxy ? { proxy: { server: 'http://127.0.0.1:18080' } } : {}) });
  const page = await ctx.newPage();
  await page.goto(B + '/register', { waitUntil: 'networkidle' });
  await page.waitForTimeout(800);
  const hasNav = await page.locator('a[href="/activity"]').count();
  const hScroll = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  await page.screenshot({ path: `qa-2026-12-04/shots/${name}` });
  console.log(`${name}: bottomNavLinks=${hasNav} hScroll=${hScroll}`);
  await ctx.close();
}
await shot('register-desktop.png', { width: 1440, height: 1000 });
await shot('register-mobile.png', { width: 390, height: 844 });
await browser.close();
