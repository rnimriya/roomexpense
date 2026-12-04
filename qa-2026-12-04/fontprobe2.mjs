import { chromium } from 'playwright-core';
const exe = process.env.HOME + '/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell';
const browser = await chromium.launch({ executablePath: exe, args: ['--no-sandbox'] });
const B = 'https://roomexpense-seven.vercel.app';
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, proxy: { server: 'http://127.0.0.1:18080' } });
const page = await ctx.newPage();
await page.goto(B + '/login', { waitUntil: 'networkidle' });
await page.fill('input[type="email"]', 'alice@example.com');
await page.fill('input[type="password"]', 'password');
await page.click('button[type="submit"]');
await page.waitForURL('**/dashboard', { timeout: 20000 });
await page.goto(B + '/settle', { waitUntil: 'networkidle' });
await page.waitForTimeout(1500);
const info = await page.evaluate(() => {
  const ps = [...document.querySelectorAll('p')];
  const el = ps.find(p => p.textContent.includes('owe anyone'));
  if (!el) return { found: false, texts: ps.map(p => p.textContent.slice(0,40)) };
  const cs = getComputedStyle(el);
  const range = document.createRange();
  const node = el.firstChild;
  const words = [];
  const text = node.textContent;
  let idx = 0;
  for (const w of text.split(' ')) {
    range.setStart(node, idx); range.setEnd(node, idx + w.length);
    const r = range.getBoundingClientRect();
    words.push({ w, x: Math.round(r.x * 10) / 10, width: Math.round(r.width * 10) / 10 });
    idx += w.length + 1;
  }
  return { found: true, font: cs.fontFamily, weight: cs.fontWeight, ls: cs.letterSpacing, ws: cs.wordSpacing, words };
});
console.log(JSON.stringify(info, null, 1));
await browser.close();
