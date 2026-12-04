import { chromium } from 'playwright-core';
const exe = process.env.HOME + '/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell';
const browser = await chromium.launch({ executablePath: exe, args: ['--no-sandbox'] });
const B = 'https://roomexpense-seven.vercel.app';
async function newPage() {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 }, proxy: { server: 'http://127.0.0.1:18080' } });
  return ctx.newPage();
}
async function login(page, email) {
  await page.goto(B + '/login', { waitUntil: 'networkidle' });
  await page.fill('input[type="email"]', email);
  await page.fill('input[type="password"]', 'password');
  await page.click('button[type="submit"]');
  await page.waitForURL('**/dashboard', { timeout: 25000 });
  await page.waitForTimeout(600);
}
const alice = await newPage();
alice.on('console', m => { if (m.type() === 'error') console.log('ALICE CONSOLE ERR:', m.text().slice(0,250)); });
alice.on('response', r => { if (r.status() >= 400) console.log('ALICE HTTP', r.status(), r.url().slice(0,120)); });
await login(alice, 'alice@example.com');
const resp = await alice.goto(B + '/profile/account', { waitUntil: 'networkidle' });
console.log('account status', resp && resp.status(), 'url', alice.url());
await alice.waitForTimeout(1000);
console.log('ACCOUNT INPUTS', JSON.stringify(await alice.$$eval('input,select', els => els.map(e => ({ tag: e.tagName, type: e.type, value: e.value.slice(0,30), visible: !!(e.offsetWidth || e.offsetHeight) })))));
console.log('ACCOUNT TEXT', (await alice.innerText('body')).replace(/\n+/g,' | ').slice(0,700));
await alice.screenshot({ path: 'qa-2026-12-04/shots/debug-alice-account.png' });
// SETTLE DEBUG as bob
const bob = await newPage();
bob.on('console', m => { if (m.type() === 'error') console.log('BOB CONSOLE ERR:', m.text().slice(0,250)); });
bob.on('response', r => { if (r.status() >= 400) console.log('BOB HTTP', r.status(), r.url().slice(0,120)); });
await login(bob, 'bob@example.com');
await bob.goto(B + '/settle', { waitUntil: 'networkidle' });
await bob.waitForTimeout(700);
await bob.click('button:has-text("Select roommate")');
await bob.waitForTimeout(600);
await bob.locator('text=/Alice \\(You owe/').first().click();
await bob.waitForTimeout(500);
console.log('after select text', (await bob.innerText('body')).replace(/\n+/g,' | ').slice(0,500));
await bob.fill('input[type="number"]', '5');
await bob.waitForTimeout(300);
const rec = bob.locator('button:has-text("Record Manual Cash Payment")');
console.log('rec enabled', await rec.isEnabled());
await rec.scrollIntoViewIfNeeded();
await rec.click();
await bob.waitForTimeout(3000);
console.log('after record URL', bob.url());
console.log('after record TEXT', (await bob.innerText('body')).replace(/\n+/g,' | ').slice(0,700));
await bob.screenshot({ path: 'qa-2026-12-04/shots/debug-settle-after.png' });
await browser.close();
