import { chromium } from 'playwright-core';
const exe = process.env.HOME + '/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell';
const B = 'https://roomexpense-seven.vercel.app';
const browser = await chromium.launch({ executablePath: exe, args: ['--no-sandbox'] });
for (const w of [320, 360, 390, 430]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: 800 }, proxy: { server: 'http://127.0.0.1:18080' } });
  const page = await ctx.newPage();
  await page.goto(B + '/login', { waitUntil: 'networkidle' });
  await page.fill('input[type="email"]', 'alice@example.com');
  await page.fill('input[type="password"]', 'password');
  await page.click('button[type="submit"]');
  await page.waitForURL('**/dashboard', { timeout: 30000 });
  await page.waitForTimeout(800);
  const info = await page.evaluate(() => {
    const els = [...document.querySelectorAll('h2')];
    const amt = els.find(e => /[+-]\$/.test(e.textContent || ''));
    const hero = document.querySelector('.v0-hero');
    const pill = hero ? [...hero.querySelectorAll('div')].find(d => /FROM LAST MONTH|THIS MONTH/i.test(d.textContent || '') && d.children.length && d.className.includes('rounded-full')) : null;
    const cs = amt ? getComputedStyle(amt) : null;
    const amtRect = amt ? amt.getBoundingClientRect() : null;
    const pillRect = pill ? pill.getBoundingClientRect() : null;
    return {
      fontSize: cs ? cs.fontSize : null,
      amtW: amtRect ? Math.round(amtRect.width) : null,
      amtTop: amtRect ? Math.round(amtRect.top) : null,
      pillTop: pillRect ? Math.round(pillRect.top) : null,
      pillWrapped: (amtRect && pillRect) ? pillRect.top > amtRect.top + 10 : null,
      scrollW: document.documentElement.scrollWidth,
      innerW: window.innerWidth,
      hOverflow: document.documentElement.scrollWidth > window.innerWidth,
    };
  });
  console.log('WIDTH', w, JSON.stringify(info));
  await page.screenshot({ path: `qa-2026-12-04/shots/color-test/after-dashboard-dark-${w}.png` });
  await ctx.close();
}
await browser.close();
console.log('DONE');
