import { chromium } from 'playwright-core';
const exe = process.env.HOME + '/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell';
const u = new URL(process.env.https_proxy);
const browser = await chromium.launch({ executablePath: exe, args: ['--no-sandbox'] });
const ctx = await browser.newContext({ proxy: { server: 'http://127.0.0.1:18080' } });
const page = await ctx.newPage();
try {
  const r = await page.goto('https://roomexpense-seven.vercel.app/register', { waitUntil: 'domcontentloaded', timeout: 30000 });
  console.log('status', r.status());
} catch (e) { console.log('ERR', String(e).slice(0, 200)); }
await browser.close();
