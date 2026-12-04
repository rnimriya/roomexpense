import { chromium } from 'playwright-core';
import fs from 'fs';
const exe = process.env.HOME + '/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell';
const B = process.env.BASE || 'https://roomexpense-seven.vercel.app';
const OUT = process.env.OUT || '/home/hatch/workspace/roomexpense/qa-2026-12-04/shots/light-exact';
fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ executablePath: exe, args: ['--no-sandbox'] });

const PAGES = [
  ['dashboard', '/dashboard'],
  ['activity', '/activity'],
  ['roommates', '/roommates'],
  ['settle', '/settle'],
  ['expense-new', '/expense/new'],
  ['profile', '/profile'],
  ['apartment-new', '/apartment/new'],
  ['login', '/login'],
  ['register', '/register'],
];

async function ctxWith(width, height, theme, login = true) {
  const ctx = await browser.newContext({ viewport: { width, height }, proxy: { server: 'http://127.0.0.1:18080' } });
  const page = await ctx.newPage();
  if (login) {
    await page.goto(B + '/login', { waitUntil: 'networkidle' });
    await page.fill('input[type="email"]', 'alice@example.com');
    await page.fill('input[type="password"]', 'password');
    await page.click('button[type="submit"]');
    await page.waitForURL('**/dashboard', { timeout: 25000 });
  }
  if (theme === 'light') {
    await page.evaluate(() => {
      localStorage.setItem('rentify-theme', 'light');
      document.documentElement.dataset.theme = 'light';
    });
  }
  return { ctx, page };
}

// Light sweep: every page x desktop/mobile
for (const [name, path] of PAGES) {
  for (const [label, w, h] of [['desktop', 1440, 1000], ['mobile', 390, 844]]) {
    const needLogin = !['login', 'register'].includes(name);
    const { ctx, page } = await ctxWith(w, h, 'light', needLogin);
    await page.goto(B + path, { waitUntil: 'networkidle' });
    await page.waitForTimeout(1000);
    await page.screenshot({ path: `${OUT}/${name}-light-${label}.png`, fullPage: true });
    console.log('shot', name, label);
    await ctx.close();
  }
}
// Expense detail (seed e1)
for (const [label, w, h] of [['desktop', 1440, 1000], ['mobile', 390, 844]]) {
  const { ctx, page } = await ctxWith(w, h, 'light', true);
  await page.goto(B + '/expense/e1', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1000);
  await page.screenshot({ path: `${OUT}/expense-detail-light-${label}.png`, fullPage: true });
  console.log('shot expense-detail', label);
  await ctx.close();
}
// Dark proof: dashboard desktop+mobile (compare vs baseline)
for (const [label, w, h] of [['desktop', 1440, 1000], ['mobile', 390, 844]]) {
  const { ctx, page } = await ctxWith(w, h, 'dark', true);
  await page.goto(B + '/dashboard', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1000);
  await page.screenshot({ path: `${OUT}/dashboard-dark-${label}.png`, fullPage: true });
  console.log('shot dark dashboard', label);
  await ctx.close();
}
await browser.close();
console.log('DONE');
