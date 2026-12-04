import { chromium } from 'playwright-core';
const exe = process.env.HOME + '/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell';
const browser = await chromium.launch({ executablePath: exe, args: ['--no-sandbox'] });
const B = 'https://roomexpense-seven.vercel.app';
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, proxy: { server: 'http://127.0.0.1:18080' } });
const page = await ctx.newPage();
await page.goto(B + '/login', { waitUntil: 'networkidle' });
await page.fill('input[type="email"]', 'alice@example.com');
await page.fill('input[type="password"]', 'password2');
await page.click('button[type="submit"]');
await page.waitForURL('**/dashboard', { timeout: 25000 });
console.log('logged in with password2');
// settle empty-state zoom screenshot
await page.goto(B + '/settle', { waitUntil: 'networkidle' });
await page.waitForTimeout(1800);
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: 'qa-2026-12-04/shots/settle-zoom.png', clip: { x: 30, y: 280, width: 330, height: 220 } });
// restore password
await page.goto(B + '/profile/security', { waitUntil: 'networkidle' });
const pws = page.locator('input[type="password"]');
await pws.nth(0).fill('password2'); await pws.nth(1).fill('password'); await pws.nth(2).fill('password');
await page.click('button:has-text("Update Password")');
await page.waitForTimeout(2500);
console.log('restore submitted, text:', (await page.innerText('body')).replace(/\n+/g,' ').slice(0,200));
await browser.close();
