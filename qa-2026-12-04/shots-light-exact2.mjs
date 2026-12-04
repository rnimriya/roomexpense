import { chromium } from 'playwright-core';
import fs from 'fs';
const exe = process.env.HOME + '/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell';
const B = process.env.BASE || 'https://roomexpense-seven.vercel.app';
const OUT = '/home/hatch/workspace/roomexpense/qa-2026-12-04/shots/light-exact';
fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ executablePath: exe, args: ['--no-sandbox'] });

// Reuse curl-obtained NextAuth session (login endpoint is throttled).
const STATE = '/tmp/state.json';
console.log('using saved session');

async function shot(name, path, w, h, theme, authed = true) {
  const ctx = await browser.newContext({
    viewport: { width: w, height: h },
    proxy: { server: 'http://127.0.0.1:18080' },
    storageState: authed ? STATE : undefined,
  });
  const page = await ctx.newPage();
  try {
    if (theme === 'light') {
      await page.addInitScript(() => {
        try { localStorage.setItem('rentify-theme', 'light'); } catch (e) {}
      });
    }
    await page.goto(B + path, { waitUntil: 'networkidle', timeout: 45000 });
    await page.waitForTimeout(1200);
    await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: true });
    console.log('shot', name);
  } catch (e) {
    console.log('FAIL', name, String(e).slice(0, 120));
  }
  await ctx.close();
}

const TODO = [
  ['expense-new-light-mobile', '/expense/new', 390, 844, 'light', true],
  ['profile-light-desktop', '/profile', 1440, 1000, 'light', true],
  ['profile-light-mobile', '/profile', 390, 844, 'light', true],
  ['apartment-new-light-desktop', '/apartment/new', 1440, 1000, 'light', true],
  ['apartment-new-light-mobile', '/apartment/new', 390, 844, 'light', true],
  ['login-light-desktop', '/login', 1440, 1000, 'light', false],
  ['login-light-mobile', '/login', 390, 844, 'light', false],
  ['register-light-desktop', '/register', 1440, 1000, 'light', false],
  ['register-light-mobile', '/register', 390, 844, 'light', false],
  ['expense-detail-light-desktop', '/expense/e1', 1440, 1000, 'light', true],
  ['expense-detail-light-mobile', '/expense/e1', 390, 844, 'light', true],
  ['dashboard-dark-desktop', '/dashboard', 1440, 1000, 'dark', true],
  ['dashboard-dark-mobile', '/dashboard', 390, 844, 'dark', true],
];
for (const [n, p, w, h, t, a] of TODO) await shot(n, p, w, h, t, a);
await browser.close();
console.log('DONE');
