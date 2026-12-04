import { chromium } from 'playwright-core';
const exe = process.env.HOME + '/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell';
const B = 'https://roomexpense-seven.vercel.app';
const OUT = 'qa-2026-12-04/shots/cream-light-theme/';
const browser = await chromium.launch({ executablePath: exe, args: ['--no-sandbox'] });

async function login(page) {
  await page.goto(B + '/login', { waitUntil: 'networkidle' });
  await page.fill('input[type="email"]', 'alice@example.com');
  await page.fill('input[type="password"]', 'password');
  await page.click('button[type="submit"]');
  await page.waitForURL('**/dashboard', { timeout: 30000 });
}

async function setTheme(page, theme) {
  await page.evaluate((t) => {
    try { localStorage.setItem('rentify-theme', t); } catch (e) {}
    document.documentElement.dataset.theme = t;
  }, theme);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(800);
}

async function bgCheck(page, label) {
  const info = await page.evaluate(() => {
    const col = document.querySelector('div.max-w-\\[480px\\]');
    return {
      theme: document.documentElement.dataset.theme || '(none)',
      bodyBg: getComputedStyle(document.body).backgroundColor,
      colBg: col ? getComputedStyle(col).backgroundColor : '(no col)',
    };
  });
  console.log(label, JSON.stringify(info));
  return info;
}

// ---- LIGHT, mobile 390 ----
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, proxy: { server: 'http://127.0.0.1:18080' } });
  const page = await ctx.newPage();
  // login page first (logged out, light)
  await page.goto(B + '/login', { waitUntil: 'networkidle' });
  await setTheme(page, 'light');
  await bgCheck(page, 'login-light');
  await page.screenshot({ path: OUT + 'login-mobile-light.png' });
  console.log('shot login-mobile-light');

  await login(page);
  await setTheme(page, 'light');
  await bgCheck(page, 'dashboard-light');
  await page.screenshot({ path: OUT + 'dashboard-mobile-light.png' });
  console.log('shot dashboard-mobile-light');

  for (const [path, name] of [
    ['/activity', 'activity-mobile-light'],
    ['/roommates', 'roommates-mobile-light'],
    ['/settle', 'settle-mobile-light'],
    ['/expense/new', 'expense-new-mobile-light'],
    ['/profile', 'profile-mobile-light'],
  ]) {
    await page.goto(B + path, { waitUntil: 'networkidle' });
    await page.waitForTimeout(800);
    await page.screenshot({ path: OUT + name + '.png' });
    console.log('shot', name, page.url());
  }
  await ctx.close();
}

// ---- LIGHT, desktop 1440 dashboard ----
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, proxy: { server: 'http://127.0.0.1:18080' } });
  const page = await ctx.newPage();
  await login(page);
  await setTheme(page, 'light');
  await bgCheck(page, 'dashboard-desktop-light');
  await page.screenshot({ path: OUT + 'dashboard-desktop-light.png' });
  console.log('shot dashboard-desktop-light');
  await ctx.close();
}

// ---- DARK spot-check, mobile dashboard ----
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, proxy: { server: 'http://127.0.0.1:18080' } });
  const page = await ctx.newPage();
  await login(page);
  await setTheme(page, 'dark');
  await bgCheck(page, 'dashboard-dark');
  await page.screenshot({ path: OUT + 'dashboard-mobile-dark.png' });
  console.log('shot dashboard-mobile-dark');
  await ctx.close();
}

await browser.close();
console.log('DONE');
