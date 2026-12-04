import { chromium } from 'playwright-core';
import fs from 'fs';
const exe = process.env.HOME + '/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell';
const B = 'https://roomexpense-seven.vercel.app';
const browser = await chromium.launch({ executablePath: exe, args: ['--no-sandbox'] });
const results = [];
function log(id, name, pass, detail = '') { results.push({ id, name, pass, detail }); console.log(`${pass ? 'PASS' : 'FAIL'} [${id}] ${name} ${detail}`); }
async function newPage() {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 }, proxy: { server: 'http://127.0.0.1:18080' } });
  return ctx.newPage();
}
async function login(page, email, pw = 'password') {
  await page.goto(B + '/login', { waitUntil: 'networkidle' });
  await page.fill('input[type="email"]', email);
  await page.fill('input[type="password"]', pw);
  await page.click('button[type="submit"]');
  await page.waitForURL('**/dashboard', { timeout: 25000 });
  await page.waitForTimeout(600);
}
try {
  // Register QA user
  const qp = await newPage();
  await qp.goto(B + '/register', { waitUntil: 'networkidle' }); await qp.waitForTimeout(600);
  const nameIn = qp.locator('input[name*="name" i], input[placeholder*="name" i]').first();
  if (await nameIn.count()) await nameIn.fill('QA Invite');
  await qp.fill('input[type="email"]', 'qa-invite@example.com');
  const pws = qp.locator('input[type="password"]');
  await pws.nth(0).fill('QaInvite123');
  if (await pws.count() > 1) await pws.nth(1).fill('QaInvite123');
  await qp.click('button[type="submit"]');
  await qp.waitForTimeout(3500);
  console.log('after register url:', qp.url());
  // may land on apartment/new (no membership) — then open invite link (Downtown Loft seed token)
  await qp.goto(B + '/invite/invite-token-123', { waitUntil: 'networkidle' }); await qp.waitForTimeout(1200);
  const joinBtn = qp.locator('button:has-text("Join")').first();
  log('J1', 'Invite page for new user', (await joinBtn.count()) > 0, await qp.innerText('body').then(t => t.slice(0, 120).replace(/\n+/g, ' | ')));
  if (await joinBtn.count()) { await joinBtn.click(); await qp.waitForTimeout(3500); }
  await qp.goto(B + '/roommates', { waitUntil: 'networkidle' }); await qp.waitForTimeout(1000);
  const qt = await qp.innerText('body');
  log('J2', 'QA user joined Downtown Loft', qt.includes('Downtown Loft') && qt.includes('Alice'), '');

  // Alice removes QA user
  const ap = await newPage();
  await login(ap, 'alice@example.com');
  await ap.goto(B + '/roommates', { waitUntil: 'networkidle' }); await ap.waitForTimeout(1000);
  const at = await ap.innerText('body');
  log('J3', 'Alice sees QA Invite member', at.includes('QA Invite'), '');
  const row = ap.locator('div').filter({ hasText: 'QA Invite' }).last();
  const rm = row.locator('button:has(svg.lucide-trash-2)').first();
  if (await rm.count()) {
    await rm.click(); await ap.waitForTimeout(1200);
    const conf = ap.locator('button:has-text("Remove"), button:has-text("Confirm"), button:has-text("Yes"), button:has-text("Delete")').last();
    if (await conf.count()) { await conf.click(); await ap.waitForTimeout(2500); }
    await ap.goto(B + '/roommates', { waitUntil: 'networkidle' }); await ap.waitForTimeout(800);
    const at2 = await ap.innerText('body');
    log('J4', 'QA Invite removed by admin', !at2.includes('QA Invite'), '');
  } else log('J4', 'QA Invite removed by admin', false, 'remove btn not found');
  fs.writeFileSync('retest5-results.json', JSON.stringify({ results }, null, 2));
} catch (e) {
  console.log('FATAL', e.message);
  fs.writeFileSync('retest5-results.json', JSON.stringify({ results, fatal: e.message }, null, 2));
}
await browser.close();
