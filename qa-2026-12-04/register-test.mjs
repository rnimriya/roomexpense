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
  await page.waitForTimeout(3000);
}

const NEW_EMAIL = 'qa-register-2@example.com';
const PHANTOM_EMAIL = 'qa-phantom@example.com';
const PW = 'qa-test-pass-1';

// T1: /register renders, no BottomNav
{
  const page = await newPage();
  const resp = await page.goto(B + '/register', { waitUntil: 'networkidle' });
  const navCount = await page.locator('a[href="/activity"]').count();
  const hasForm = await page.locator('button:text-is("Create Account")').count();
  log('T1', '/register 200 + form + no BottomNav', resp.status() === 200 && hasForm > 0 && navCount === 0, `status=${resp.status()} form=${hasForm} nav=${navCount}`);
  await page.context().close();
}

// T2: password mismatch inline error
{
  const page = await newPage();
  await fillRegister(page, { name: 'QA Mismatch', email: 'qa-mismatch@example.com', pw: PW, confirm: 'different-pass-1' });
  const t = await page.innerText('body');
  log('T2', 'password mismatch inline error', t.includes('Passwords do not match'), '');
  await page.context().close();
}

// T3: short password inline error
{
  const page = await newPage();
  await fillRegister(page, { name: 'QA Short', email: 'qa-short@example.com', pw: 'short', confirm: 'short' });
  const t = await page.innerText('body');
  log('T3', 'short password inline error', t.includes('at least 8 characters'), '');
  await page.context().close();
}

// T4: successful register -> auto sign-in -> /dashboard -> /apartment/new (no membership)
{
  const page = await newPage();
  await fillRegister(page, { name: 'QA Register', email: NEW_EMAIL, pw: PW });
  await page.waitForTimeout(2000);
  const url = page.url();
  log('T4', 'register success -> signed in (dashboard/apartment-new)', url.includes('/dashboard') || url.includes('/apartment/new'), `url=${url}`);
  // T5: logged-in visit to /register redirects to /dashboard
  await page.goto(B + '/register', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1200);
  log('T5', 'logged-in /register redirects away', !page.url().includes('/register'), `url=${page.url()}`);
  await page.context().close();
}

// T6: duplicate register error
{
  const page = await newPage();
  await fillRegister(page, { name: 'QA Register', email: NEW_EMAIL, pw: PW });
  const t = await page.innerText('body');
  log('T6', 'duplicate email error', t.includes('already exists'), '');
  await page.context().close();
}

// T7: login with new account works
{
  const page = await newPage();
  try {
    await login(page, NEW_EMAIL, PW);
    log('T7', 'login with registered account', true, `url=${page.url()}`);
  } catch (e) { log('T7', 'login with registered account', false, String(e).slice(0, 120)); }
  await page.context().close();
}

// T8: phantom claim — alice adds phantom roommate, phantom registers & claims
{
  const page = await newPage();
  try {
    await login(page, 'alice@example.com');
    await page.goto(B + '/roommates', { waitUntil: 'networkidle' });
    await page.waitForTimeout(800);
    // open add-roommate UI (button text varies; try common labels)
    const addBtn = page.locator('button:has-text("Add")').first();
    await addBtn.click();
    await page.waitForTimeout(800);
    await page.fill('input[placeholder*="Name" i]', 'QA Phantom').catch(async () => {
      await page.locator('input').nth(0).fill('QA Phantom');
    });
    await page.fill('input[type="email"]', PHANTOM_EMAIL);
    const submit = page.locator('button:has-text("Add"), button:has-text("Invite"), button:has-text("Save")').last();
    await submit.click();
    await page.waitForTimeout(2500);
    const t = await page.innerText('body');
    log('T8a', 'alice added phantom roommate', t.includes('QA Phantom') || t.includes(PHANTOM_EMAIL), '');
  } catch (e) { log('T8a', 'alice added phantom roommate', false, String(e).slice(0, 160)); }
  await page.context().close();
}
{
  const page = await newPage();
  await fillRegister(page, { name: 'QA Phantom Claimed', email: PHANTOM_EMAIL, pw: PW });
  await page.waitForTimeout(2000);
  const url = page.url();
  const t = await page.innerText('body').catch(() => '');
  const claimed = !t.includes('already exists') && (url.includes('/dashboard'));
  log('T8b', 'phantom claim via register (no duplicate error, lands on dashboard)', claimed, `url=${url}`);
  if (claimed) {
    // dashboard should show Downtown Loft (membership claimed), not bounce to /apartment/new
    await page.goto(B + '/dashboard', { waitUntil: 'networkidle' });
    await page.waitForTimeout(800);
    const dt = await page.innerText('body');
    log('T8c', 'claimed user sees apartment dashboard', page.url().includes('/dashboard') && dt.includes('TOTAL BALANCE'), `url=${page.url()}`);
  }
  await page.context().close();
}

// T9: login page Sign Up link -> /register
{
  const page = await newPage();
  await page.goto(B + '/login', { waitUntil: 'networkidle' });
  const link = page.locator('a[href="/register"]');
  const count = await link.count();
  if (count > 0) { await link.first().click(); await page.waitForTimeout(1500); }
  log('T9', 'login Sign Up link -> /register', count > 0 && page.url().includes('/register'), `links=${count} url=${page.url()}`);
  await page.context().close();
}

// T10: demo login still works
{
  const page = await newPage();
  try {
    await login(page, 'alice@example.com');
    const t = await page.innerText('body');
    log('T10', 'demo login alice + dashboard', t.includes('TOTAL BALANCE'), '');
  } catch (e) { log('T10', 'demo login alice + dashboard', false, String(e).slice(0, 120)); }
  await page.context().close();
}

// Cleanup: alice removes claimed phantom member from apartment (user row remains)
{
  const page = await newPage();
  try {
    await login(page, 'alice@example.com');
    await page.goto(B + '/roommates', { waitUntil: 'networkidle' });
    await page.waitForTimeout(800);
    const row = page.locator('div:has(> *:text-is("QA Phantom Claimed"))').last();
    const trash = row.locator('button').last();
    if (await trash.count()) {
      await trash.click();
      await page.waitForTimeout(800);
      const confirm = page.locator('button:has-text("Remove"), button:has-text("Confirm"), button:has-text("Yes")').last();
      if (await confirm.count()) await confirm.click();
      await page.waitForTimeout(2000);
    }
    const t = await page.innerText('body');
    log('T11', 'cleanup: phantom member removed', !t.includes('QA Phantom Claimed'), '');
  } catch (e) { log('T11', 'cleanup: phantom member removed', false, String(e).slice(0, 160)); }
  await page.context().close();
}

fs.writeFileSync('qa-2026-12-04/register-results.json', JSON.stringify(results, null, 2));
console.log(`\n${results.filter(r => r.pass).length}/${results.length} passed`);
await browser.close();
