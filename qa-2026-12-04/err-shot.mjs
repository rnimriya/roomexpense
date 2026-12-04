import { chromium } from 'playwright-core';
const exe = process.env.HOME + '/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell';
const browser = await chromium.launch({ executablePath: exe, args: ['--no-sandbox'] });
for (const theme of ['light', 'dark']) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, proxy: { server: 'http://127.0.0.1:18080' } });
  if (theme === 'light') await ctx.addInitScript(() => { try { localStorage.setItem('rentify-theme', 'light'); } catch (e) {} });
  const page = await ctx.newPage();
  await page.goto('https://roomexpense-seven.vercel.app/login?error=OAuthCallback', { waitUntil: 'networkidle' });
  await page.waitForTimeout(800);
  const err = await page.evaluate(() => {
    const p = document.querySelector('p.text-red-400');
    return p ? { text: p.textContent.trim().slice(0, 50), color: getComputedStyle(p).color } : null;
  });
  console.log('AUTH-ERROR', theme, JSON.stringify(err));
  await page.screenshot({ path: `qa-2026-12-04/shots/color-test/after-login-autherror-${theme}.png` });
  await ctx.close();
}
await browser.close();
console.log('DONE');
