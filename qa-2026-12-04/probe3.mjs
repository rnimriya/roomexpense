import { chromium } from 'playwright-core';
const exe = process.env.HOME + '/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell';
const browser = await chromium.launch({ executablePath: exe, args: ['--no-sandbox'] });
const B = 'https://roomexpense-seven.vercel.app';
async function login(email) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 }, proxy: { server: 'http://127.0.0.1:18080' } });
  const page = await ctx.newPage();
  await page.goto(B + '/login', { waitUntil: 'networkidle' });
  await page.fill('input[type="email"]', email);
  await page.fill('input[type="password"]', 'password');
  await page.click('button[type="submit"]');
  await page.waitForURL('**/dashboard', { timeout: 20000 });
  return page;
}
const page = await login('alice@example.com');
// Expense new wizard: enter 30.00 via keypad
await page.goto(B + '/expense/new', { waitUntil: 'networkidle' });
for (const k of ['3','0','.','0','0']) await page.click(`button:text-is("${k}")`);
await page.click('button:text-is("Continue")');
await page.waitForTimeout(1200);
let inputs = await page.$$eval('input,select,textarea', els => els.map(e => ({ tag: e.tagName, type: e.type, placeholder: e.placeholder })));
let buttons = await page.$$eval('button', els => els.map(e => e.innerText.trim().slice(0,40)).filter(Boolean));
console.log('STEP2 INPUTS', JSON.stringify(inputs));
console.log('STEP2 BUTTONS', JSON.stringify(buttons));
console.log('STEP2 TEXT', (await page.innerText('body')).replace(/\n+/g,' | ').slice(0,1200));
// fill description if present then continue
const desc = page.locator('input[type="text"]').first();
if (await desc.count()) { await desc.fill('QA-PROBE'); }
const cont = page.locator('button:text-is("Continue")');
if (await cont.count()) { await cont.first().click(); await page.waitForTimeout(1200); }
inputs = await page.$$eval('input,select,textarea', els => els.map(e => ({ tag: e.tagName, type: e.type, placeholder: e.placeholder })));
buttons = await page.$$eval('button', els => els.map(e => e.innerText.trim().slice(0,40)).filter(Boolean));
console.log('STEP3 INPUTS', JSON.stringify(inputs));
console.log('STEP3 BUTTONS', JSON.stringify(buttons));
console.log('STEP3 TEXT', (await page.innerText('body')).replace(/\n+/g,' | ').slice(0,1500));
// Settle as Bob
const bob = await login('bob@example.com');
await bob.goto(B + '/settle', { waitUntil: 'networkidle' });
await bob.waitForTimeout(800);
console.log('BOB SETTLE INPUTS', JSON.stringify(await bob.$$eval('input,select,textarea', els => els.map(e => ({ tag: e.tagName, type: e.type, placeholder: e.placeholder })))));
console.log('BOB SETTLE BUTTONS', JSON.stringify(await bob.$$eval('button', els => els.map(e => e.innerText.trim().slice(0,40)).filter(Boolean))));
console.log('BOB SETTLE TEXT', (await bob.innerText('body')).replace(/\n+/g,' | ').slice(0,1200));
await browser.close();
