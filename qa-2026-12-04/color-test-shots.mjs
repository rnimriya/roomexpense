import { chromium } from 'playwright-core';
import fs from 'fs';
const exe = process.env.HOME + '/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell';
const B = 'https://roomexpense-seven.vercel.app';
const tag = process.argv[2] || 'before';
const outDir = 'qa-2026-12-04/shots/color-test';
fs.mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({ executablePath: exe, args: ['--no-sandbox'] });

const PUBLIC = [
  ['login', '/login'],
  ['register', '/register'],
  ['calculator', '/tools/rent-split-calculator'],
];
const AUTHED = [
  ['dashboard', '/dashboard'],
  ['activity', '/activity'],
  ['roommates', '/roommates'],
  ['settle', '/settle'],
  ['expense-new', '/expense/new'],
  ['expense-detail', '/expense/e1'],
  ['profile', '/profile'],
];

async function run(theme, vp, suffix, authedOnly = false) {
  const ctx = await browser.newContext({ viewport: vp, proxy: { server: 'http://127.0.0.1:18080' } });
  if (theme === 'light') {
    await ctx.addInitScript(() => { try { localStorage.setItem('rentify-theme', 'light'); } catch (e) {} });
  }
  const page = await ctx.newPage();
  const shot = async (name, path) => {
    await page.goto(B + path, { waitUntil: 'networkidle', timeout: 45000 });
    await page.waitForTimeout(1200);
    await page.screenshot({ path: `${outDir}/${tag}-${name}-${theme}${suffix}.png` });
    console.log('shot', `${tag}-${name}-${theme}${suffix}`, page.url());
  };
  if (!authedOnly) {
    for (const [name, path] of PUBLIC) await shot(name, path);
  }
  // login
  await page.goto(B + '/login', { waitUntil: 'networkidle' });
  await page.fill('input[type="email"]', 'alice@example.com');
  await page.fill('input[type="password"]', 'password');
  await page.click('button[type="submit"]');
  await page.waitForURL('**/dashboard', { timeout: 30000 });
  for (const [name, path] of AUTHED) {
    if (authedOnly && name !== 'dashboard') continue;
    await shot(name, path);
    if (name === 'dashboard') {
      const info = await page.evaluate(() => {
        const els = [...document.querySelectorAll('h2')];
        const el = els.find(e => /[+-]\$/.test(e.textContent || ''));
        if (!el) return null;
        const cs = getComputedStyle(el);
        return { text: el.textContent.trim(), fontSize: cs.fontSize, fontWeight: cs.fontWeight, cls: el.className };
      });
      console.log('NETBALANCE', theme, suffix, JSON.stringify(info));
      // close-up of hero card
      const hero = page.locator('.v0-hero').first();
      if (await hero.count()) {
        await hero.screenshot({ path: `${outDir}/${tag}-netbalance-closeup-${theme}${suffix}.png` });
        console.log('shot', `${tag}-netbalance-closeup-${theme}${suffix}`);
      }
    }
  }
  await ctx.close();
}

await run('dark', { width: 390, height: 844 }, '-mobile');
await run('light', { width: 390, height: 844 }, '-mobile');
await run('dark', { width: 1440, height: 1000 }, '-desktop', true);
await run('light', { width: 1440, height: 1000 }, '-desktop', true);
await browser.close();
console.log('DONE');
