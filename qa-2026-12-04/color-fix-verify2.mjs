import { chromium } from 'playwright-core';
const exe = process.env.HOME + '/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell';
const B = 'https://roomexpense-seven.vercel.app';
const browser = await chromium.launch({ executablePath: exe, args: ['--no-sandbox'] });

// 1) Mint button text color as Bob (dark + light)
for (const theme of ['dark', 'light']) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, proxy: { server: 'http://127.0.0.1:18080' } });
  if (theme === 'light') await ctx.addInitScript(() => { try { localStorage.setItem('rentify-theme', 'light'); } catch (e) {} });
  const page = await ctx.newPage();
  await page.goto(B + '/login', { waitUntil: 'networkidle' });
  await page.fill('input[type="email"]', 'bob@example.com');
  await page.fill('input[type="password"]', 'password');
  await page.click('button[type="submit"]');
  await page.waitForURL('**/dashboard', { timeout: 60000 });
  await page.goto(B + '/roommates', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1000);
  const btn = await page.evaluate(() => {
    const b = [...document.querySelectorAll('button')].find(x => /Share Link|Upgrade to Premium/.test(x.textContent || ''));
    if (!b) return null;
    const cs = getComputedStyle(b);
    b.scrollIntoView({ block: 'center' });
    return { label: b.textContent.trim(), color: cs.color, bg: cs.backgroundColor };
  });
  console.log('MINT-BUTTON', theme, JSON.stringify(btn));
  await page.waitForTimeout(500);
  await page.screenshot({ path: `qa-2026-12-04/shots/color-test/after-roommates-invite-${theme}.png` });
  await ctx.close();
}

// 2) Light-theme login error text color with a fresh email (own rate bucket)
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, proxy: { server: 'http://127.0.0.1:18080' } });
  await ctx.addInitScript(() => { try { localStorage.setItem('rentify-theme', 'light'); } catch (e) {} });
  const page = await ctx.newPage();
  await page.goto(B + '/login', { waitUntil: 'networkidle' });
  await page.fill('input[type="email"]', 'color-test-nonexistent@example.com');
  await page.fill('input[type="password"]', 'wrongpassword123');
  await page.click('button[type="submit"]');
  await page.waitForTimeout(4000);
  const err = await page.evaluate(() => {
    const p = document.querySelector('p.text-red-400');
    return p ? { text: p.textContent.trim().slice(0, 60), color: getComputedStyle(p).color } : null;
  });
  console.log('LOGIN-ERROR-LIGHT', JSON.stringify(err));
  await page.screenshot({ path: 'qa-2026-12-04/shots/color-test/after-login-error-light2.png' });
  await ctx.close();
}
await browser.close();
console.log('DONE');
