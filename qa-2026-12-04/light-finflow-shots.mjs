import { chromium } from 'playwright-core';
import fs from 'node:fs';
const exe = process.env.HOME + '/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell';
const B = process.argv[2] || 'http://localhost:3123';
const mode = process.argv[3] || 'public'; // public | full
const outDir = 'qa-2026-12-04/shots/light-finflow';
fs.mkdirSync(outDir, { recursive: true });
const useProxy = B.startsWith('https://');
const browser = await chromium.launch({ executablePath: exe, args: ['--no-sandbox'] });

async function newCtx(vp, theme) {
  const ctx = await browser.newContext({ viewport: vp, ...(useProxy ? { proxy: { server: 'http://127.0.0.1:18080' } } : {}) });
  if (theme === 'light') {
    await ctx.addInitScript(() => { try { localStorage.setItem('rentify-theme', 'light'); } catch (e) {} });
  }
  return ctx;
}

async function shot(page, name) {
  await page.waitForTimeout(900);
  const hScroll = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  await page.screenshot({ path: `${outDir}/${name}`, fullPage: false });
  console.log(`${name}: hScroll=${hScroll} url=${page.url()}`);
}

const VPS = [['desktop', { width: 1440, height: 1000 }], ['mobile', { width: 390, height: 844 }]];

// Public pages (no login) in light + dark
for (const [vpName, vp] of VPS) {
  for (const theme of ['light', 'dark']) {
    const ctx = await newCtx(vp, theme);
    const page = await ctx.newPage();
    await page.goto(B + '/login', { waitUntil: 'networkidle' });
    await shot(page, `login-${theme}-${vpName}.png`);
    await page.goto(B + '/register', { waitUntil: 'networkidle' });
    await shot(page, `register-${theme}-${vpName}.png`);
    await ctx.close();
  }
}

if (mode === 'full') {
  for (const [vpName, vp] of VPS) {
    const ctx = await newCtx(vp, 'light');
    const page = await ctx.newPage();
    // login as alice
    await page.goto(B + '/login', { waitUntil: 'networkidle' });
    await page.fill('input[type="email"]', 'alice@example.com');
    await page.fill('input[type="password"]', 'password');
    await page.click('button[type="submit"]');
    await page.waitForURL('**/dashboard', { timeout: 30000 });
    await shot(page, `dashboard-light-${vpName}.png`);
    for (const [path, name] of [
      ['/activity', 'activity'],
      ['/roommates', 'roommates'],
      ['/settle', 'settle'],
      ['/expense/new', 'expense-new'],
      ['/profile', 'profile'],
      ['/apartment/new', 'apartment-new'],
    ]) {
      await page.goto(B + path, { waitUntil: 'networkidle' });
      await shot(page, `${name}-light-${vpName}.png`);
    }
    // expense detail: click first expense from dashboard
    await page.goto(B + '/dashboard', { waitUntil: 'networkidle' });
    const link = page.locator('a[href^="/expense/"]').first();
    if (await link.count()) {
      await link.click();
      await page.waitForTimeout(1200);
      await shot(page, `expense-detail-light-${vpName}.png`);
    } else {
      console.log('no expense link found');
    }
    await ctx.close();
  }
  // dark proof shots
  for (const [vpName, vp] of VPS) {
    const ctx = await newCtx(vp, 'dark');
    const page = await ctx.newPage();
    await page.goto(B + '/login', { waitUntil: 'networkidle' });
    await page.fill('input[type="email"]', 'alice@example.com');
    await page.fill('input[type="password"]', 'password');
    await page.click('button[type="submit"]');
    await page.waitForURL('**/dashboard', { timeout: 30000 });
    await shot(page, `dashboard-dark-${vpName}.png`);
    await ctx.close();
  }
}

await browser.close();
console.log('DONE');
