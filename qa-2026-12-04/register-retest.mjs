import { chromium } from 'playwright-core';
import fs from 'fs';
const exe = process.env.HOME + '/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell';
const B = 'https://roomexpense-seven.vercel.app';
const browser = await chromium.launch({ executablePath: exe, args: ['--no-sandbox'] });
const results = [];
function log(id, name, pass, detail='') { results.push({id, name, pass, detail}); console.log(`${pass ? 'PASS' : 'FAIL'} [${id}] ${name} ${detail}`); }
async function newPage(vp = { width: 1440, height: 1000 }) {
  const ctx = await browser.newContext({ viewport: vp, proxy: { server: 'http://127.0.0.1:18080' } });
  return ctx.newPage();
}
async function login(page, email, pw='password') {
  await page.goto(B + '/login', { waitUntil: 'networkidle' });
  await page.fill('input[type="email"]', email);
  await page.fill('input[type="password"]', pw);
  await page.click('button[type="submit"]');
  await page.waitForURL('**/dashboard', { timeout: 25000 });
  await page.waitForTimeout(600);
}
async function fillRegister(page, { name, email, pw, confirm }) {
  await page.goto(B + '/register', { waitUntil: 'networkidle' });
  await page.fill('input[placeholder="Full Name"]', name);
  await page.fill('input[type="email"]', email);
  const pws = page.locator('input[type="password"]');
  await pws.nth(0).fill(pw);
  await pws.nth(1).fill(confirm ?? pw);
  await page.click('button[type="submit"]');
  await page.waitForTimeout(3500);
}
const PW = 'qa-test-pass-1';
const PHANTOM_EMAIL = 'qa-phantom-2@example.com';

// R6: duplicate email error now readable (returned, not thrown)
{
  const page = await newPage();
  await fillRegister(page, { name: 'QA Register', email: 'qa-register-2@example.com', pw: PW });
  const t = await page.innerText('body');
  log('R6', 'duplicate email inline error readable', t.includes('already exists'), t.includes('An error occurred') ? 'still masked!' : '');
  await page.context().close();
}

// R8a: alice adds phantom roommate via Create New dialog
{
  const page = await newPage();
  try {
    await login(page, 'alice@example.com');
    await page.goto(B + '/roommates', { waitUntil: 'networkidle' });
    await page.waitForTimeout(800);
    await page.click('button:text-is("Create New")');
    await page.waitForTimeout(800);
    await page.fill('input[placeholder="Sarah"]', 'QA Phantom Two');
    await page.fill('input[placeholder="sarah@example.com"]', PHANTOM_EMAIL);
    await page.click('button:text-is("Add Roommate")');
    await page.waitForTimeout(3000);
    const t = await page.innerText('body');
    log('R8a', 'alice added phantom roommate', t.includes('QA Phantom Two'), '');
    await page.screenshot({ path: 'qa-2026-12-04/shots/register-phantom-added.png' });
  } catch (e) { log('R8a', 'alice added phantom roommate', false, String(e).slice(0, 200)); }
  await page.context().close();
}

// R8b: phantom claims account via /register
{
  const page = await newPage();
  await fillRegister(page, { name: 'QA Phantom Two', email: PHANTOM_EMAIL, pw: PW });
  await page.waitForTimeout(2000);
  const url = page.url();
  const t = await page.innerText('body').catch(() => '');
  log('R8b', 'phantom claim: no duplicate error, signed in', !t.includes('already exists') && url.includes('/dashboard'), `url=${url}`);
  await page.goto(B + '/dashboard', { waitUntil: 'networkidle' });
  await page.waitForTimeout(800);
  const dt = await page.innerText('body');
  log('R8c', 'claimed user on apartment dashboard', page.url().includes('/dashboard') && dt.includes('TOTAL BALANCE'), `url=${page.url()}`);
  await page.context().close();
}

// R8d: PHANTOM badge gone for claimed member (as alice)
{
  const page = await newPage();
  try {
    await login(page, 'alice@example.com');
    await page.goto(B + '/roommates', { waitUntil: 'networkidle' });
    await page.waitForTimeout(800);
    const row = page.locator('div:has(> *:text-is("QA Phantom Two"))').last();
    const rowText = await row.innerText().catch(() => '');
    log('R8d', 'PHANTOM badge gone after claim', rowText.length > 0 && !rowText.includes('PHANTOM'), rowText.replace(/\n/g, ' ').slice(0, 120));
  } catch (e) { log('R8d', 'PHANTOM badge gone after claim', false, String(e).slice(0, 200)); }
  await page.context().close();
}

// R11: cleanup — alice removes claimed member
{
  const page = await newPage();
  try {
    await login(page, 'alice@example.com');
    await page.goto(B + '/roommates', { waitUntil: 'networkidle' });
    await page.waitForTimeout(800);
    await page.click('button[title="Remove QA Phantom Two"]');
    await page.waitForTimeout(2500);
    const t = await page.innerText('body');
    log('R11', 'cleanup: claimed member removed', !t.includes('QA Phantom Two'), '');
  } catch (e) { log('R11', 'cleanup: claimed member removed', false, String(e).slice(0, 200)); }
  await page.context().close();
}

// R12: demo login still fine
{
  const page = await newPage();
  try {
    await login(page, 'alice@example.com');
    const t = await page.innerText('body');
    log('R12', 'demo login alice + dashboard', t.includes('TOTAL BALANCE'), '');
  } catch (e) { log('R12', 'demo login alice + dashboard', false, String(e).slice(0, 120)); }
  await page.context().close();
}

fs.writeFileSync('qa-2026-12-04/register-retest-results.json', JSON.stringify(results, null, 2));
console.log(`\n${results.filter(r => r.pass).length}/${results.length} passed`);
await browser.close();
