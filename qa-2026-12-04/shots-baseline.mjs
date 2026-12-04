import { chromium } from 'playwright-core';
import fs from 'fs';
const exe = process.env.HOME + '/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell';
const B = process.env.BASE || 'https://roomexpense-seven.vercel.app';
const OUT = process.env.OUT || '/tmp/baseline';
fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ executablePath: exe, args: ['--no-sandbox'] });

async function shot(name, { width, height, theme, path = '/dashboard' }) {
  const ctx = await browser.newContext({ viewport: { width, height }, proxy: { server: 'http://127.0.0.1:18080' } });
  const page = await ctx.newPage();
  await page.goto(B + '/login', { waitUntil: 'networkidle' });
  await page.fill('input[type="email"]', 'alice@example.com');
  await page.fill('input[type="password"]', 'password');
  await page.click('button[type="submit"]');
  await page.waitForURL('**/dashboard', { timeout: 25000 });
  if (theme === 'light') {
    await page.evaluate(() => {
      localStorage.setItem('rentify-theme', 'light');
      document.documentElement.dataset.theme = 'light';
    });
  }
  await page.goto(B + path, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: true });
  console.log('shot', name);
  await ctx.close();
}

await shot('dark-dashboard-desktop', { width: 1440, height: 1000, theme: 'dark' });
await shot('dark-dashboard-mobile', { width: 390, height: 844, theme: 'dark' });
await shot('light-dashboard-desktop', { width: 1440, height: 1000, theme: 'light' });
await shot('light-dashboard-mobile', { width: 390, height: 844, theme: 'light' });
await browser.close();
