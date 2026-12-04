import { chromium } from 'playwright-core';
import fs from 'fs';
const exe = process.env.HOME + '/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell';
const B = 'https://roomexpense-seven.vercel.app';
const OUT = process.env.HOME + '/workspace/roomexpense/qa-2026-12-04/shots/spacing-equal';
fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ executablePath: exe, args: ['--no-sandbox'] });
const proxy = { server: 'http://127.0.0.1:18080' };

async function login(ctx) {
  const page = await ctx.newPage();
  await page.goto(B + '/login', { waitUntil: 'networkidle' });
  await page.fill('input[type="email"]', 'alice@example.com');
  await page.fill('input[type="password"]', 'password');
  await page.click('button[type="submit"]');
  await page.waitForURL('**/dashboard', { timeout: 30000 });
  await page.waitForTimeout(800);
  return page;
}

const appPages = [
  ['dashboard', '/dashboard'], ['activity', '/activity'], ['roommates', '/roommates'],
  ['settle', '/settle'], ['expense-new', '/expense/new'], ['profile', '/profile'],
  ['profile-account', '/profile/account'], ['profile-help', '/profile/help'],
  ['profile-notifications', '/profile/notifications'], ['profile-security', '/profile/security'],
  ['apartment-new', '/apartment/new'], ['grocery', '/grocery'], ['rent', '/rent'],
  ['reports', '/reports'], ['import', '/import'], ['billing-success', '/billing/success'],
];
const pubPages = [
  ['login', '/login'], ['register', '/register'], ['forgot-password', '/forgot-password'],
  ['reset-password', '/reset-password'], ['invite', '/invite/invite-token-123'],
  ['privacy', '/privacy'], ['terms', '/terms'], ['splitwise-alternative', '/splitwise-alternative'],
  ['tool-rent-split', '/tools/rent-split-calculator'], ['tool-bill-split', '/tools/bill-split-calculator'],
];

for (const [tag, vp] of [['mobile', { width: 390, height: 844 }], ['desktop', { width: 1440, height: 1000 }]]) {
  const ctx = await browser.newContext({ viewport: vp, proxy });
  const page = await login(ctx);
  // find an expense id from dashboard
  const href = await page.getAttribute('a[href^="/expense/"]:not([href="/expense/new"])', 'href').catch(() => null);
  const pages = [...appPages];
  if (href) pages.push(['expense-detail', href]);
  for (const [name, url] of pages) {
    await page.goto(B + url, { waitUntil: 'networkidle' }).catch(() => {});
    await page.waitForTimeout(700);
    await page.screenshot({ path: `${OUT}/${name}-${tag}-dark.png` });
    console.log('shot', name, tag, 'dark');
  }
  await ctx.close();
  const pctx = await browser.newContext({ viewport: vp, proxy });
  const ppage = await pctx.newPage();
  for (const [name, url] of pubPages) {
    await ppage.goto(B + url, { waitUntil: 'networkidle' }).catch(() => {});
    await ppage.waitForTimeout(700);
    await ppage.screenshot({ path: `${OUT}/${name}-${tag}-dark.png` });
    console.log('shot', name, tag, 'dark');
  }
  await pctx.close();
}

// light theme spot-checks (mobile)
const lctx = await browser.newContext({ viewport: { width: 390, height: 844 }, proxy });
const lpage = await login(lctx);
await lpage.evaluate(() => { localStorage.setItem('rentify-theme', 'light'); document.documentElement.setAttribute('data-theme', 'light'); });
for (const [name, url] of [['dashboard', '/dashboard'], ['activity', '/activity']]) {
  await lpage.goto(B + url, { waitUntil: 'networkidle' }).catch(() => {});
  await lpage.evaluate(() => document.documentElement.setAttribute('data-theme', 'light'));
  await lpage.waitForTimeout(700);
  await lpage.screenshot({ path: `${OUT}/${name}-mobile-light.png` });
  console.log('shot', name, 'mobile', 'light');
}
await lctx.close();
const lpctx = await browser.newContext({ viewport: { width: 390, height: 844 }, proxy });
const lppage = await lpctx.newPage();
await lppage.goto(B + '/login', { waitUntil: 'networkidle' });
await lppage.evaluate(() => document.documentElement.setAttribute('data-theme', 'light'));
await lppage.waitForTimeout(700);
await lppage.screenshot({ path: `${OUT}/login-mobile-light.png` });
console.log('shot login mobile light');
await browser.close();
console.log('DONE');
