import { chromium } from 'playwright-core';
import fs from 'fs';
const exe = process.env.HOME + '/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell';
const B = 'https://roomexpense-seven.vercel.app';
const OUT = '/home/hatch/workspace/roomexpense/qa-2026-12-04/shots/light-exact';
const browser = await chromium.launch({ executablePath: exe, args: ['--no-sandbox'] });
async function shot(name, path, w, h, theme, authed = true) {
  const ctx = await browser.newContext({
    viewport: { width: w, height: h },
    proxy: { server: 'http://127.0.0.1:18080' },
    storageState: authed ? '/tmp/state.json' : undefined,
  });
  const page = await ctx.newPage();
  try {
    if (theme === 'light') await page.addInitScript(() => { try { localStorage.setItem('rentify-theme', 'light'); } catch (e) {} });
    await page.goto(B + path, { waitUntil: 'networkidle', timeout: 45000 });
    await page.waitForTimeout(1200);
    await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: true });
    console.log('shot', name);
  } catch (e) { console.log('FAIL', name, String(e).slice(0, 120)); }
  await ctx.close();
}
await shot('dashboard-light-mobile-final', '/dashboard', 390, 844, 'light');
await shot('dashboard-light-desktop-final', '/dashboard', 1440, 1000, 'light');
await shot('login-light-mobile-final', '/login', 390, 844, 'light', false);
await shot('register-light-mobile-final', '/register', 390, 844, 'light', false);
await shot('dashboard-dark-mobile-final', '/dashboard', 390, 844, 'dark');
await browser.close();
console.log('DONE');
