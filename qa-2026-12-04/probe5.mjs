import { chromium } from 'playwright-core';
const exe = process.env.HOME + '/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell';
const browser = await chromium.launch({ executablePath: exe, args: ['--no-sandbox'] });
const B = 'https://roomexpense-seven.vercel.app';
const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 }, proxy: { server: 'http://127.0.0.1:18080' } });
const page = await ctx.newPage();
await page.goto(B + '/login', { waitUntil: 'networkidle' });
await page.fill('input[type="email"]', 'bob@example.com');
await page.fill('input[type="password"]', 'password');
await page.click('button[type="submit"]');
await page.waitForURL('**/dashboard', { timeout: 20000 });
async function toStep3(amount, desc) {
  await page.goto(B + '/expense/new', { waitUntil: 'networkidle' });
  for (const k of amount.split('')) await page.click(`button:text-is("${k}")`);
  await page.click('button:text-is("Continue")');
  await page.waitForTimeout(800);
  await page.getByPlaceholder('e.g. Internet Bill').pressSequentially(desc, { delay: 15 });
  await page.waitForTimeout(300);
  await page.click('button:text-is("Continue")');
  await page.waitForTimeout(900);
}
await toStep3('10.00', 'QA-PROBE Exact');
await page.locator('button:has-text("Exact Amounts")').first().click();
await page.waitForTimeout(800);
console.log('EXACT INPUTS', JSON.stringify(await page.$$eval('input', els => els.map(e => ({ type: e.type, placeholder: e.placeholder, value: e.value, aria: e.getAttribute('aria-label') })))));
console.log('EXACT TEXT', (await page.innerText('body')).replace(/\n+/g,' | ').slice(0,1600));
console.log('EXACT HTML rows:', await page.$$eval('input', els => els.map(e => { let p = e; for (let i=0;i<4 && p;i++) p = p.parentElement; return p ? p.innerText.replace(/\n+/g,' ').slice(0,80) : ''; })));
await toStep3('20.00', 'QA-PROBE Pct');
await page.locator('button:has-text("Percentages")').first().click();
await page.waitForTimeout(800);
console.log('PCT INPUTS', JSON.stringify(await page.$$eval('input', els => els.map(e => ({ type: e.type, placeholder: e.placeholder, value: e.value })))));
console.log('PCT TEXT', (await page.innerText('body')).replace(/\n+/g,' | ').slice(0,1600));
// settle page structure as bob
await page.goto(B + '/settle', { waitUntil: 'networkidle' });
await page.waitForTimeout(700);
await page.click('button:has-text("Select roommate")');
await page.waitForTimeout(600);
console.log('SETTLE DROPDOWN TEXT', (await page.innerText('body')).replace(/\n+/g,' | ').slice(0,800));
await browser.close();
