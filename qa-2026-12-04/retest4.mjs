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
async function login(page, email) {
  await page.goto(B + '/login', { waitUntil: 'networkidle' });
  await page.fill('input[type="email"]', email);
  await page.fill('input[type="password"]', 'password');
  await page.click('button[type="submit"]');
  await page.waitForURL('**/dashboard', { timeout: 25000 });
  await page.waitForTimeout(600);
}
try {
  // Bob: switch to QA apt, grab invite link
  const bp = await newPage();
  await login(bp, 'bob@example.com');
  await bp.goto(B + '/roommates', { waitUntil: 'networkidle' }); await bp.waitForTimeout(800);
  const sel = bp.locator('select[aria-label="Switch apartment"]');
  const opts = await sel.locator('option').allInnerTexts();
  await sel.selectOption({ label: opts.find(o => o.includes('QA-TEST')) }); await bp.waitForTimeout(2500);
  await bp.goto(B + '/roommates', { waitUntil: 'networkidle' }); await bp.waitForTimeout(800);
  await bp.locator('button:has-text("Share Link")').click(); await bp.waitForTimeout(1200);
  const vals = await bp.$$eval('input', els => els.map(e => e.value));
  const inviteUrl = vals.find(v => v.includes('/invite/')) || null;
  console.log('inviteUrl:', inviteUrl);
  log('I1', 'Invite link generated', !!inviteUrl, inviteUrl || 'not found in dialog');

  if (inviteUrl) {
    // Charlie (non-member of QA apt) joins
    const cp = await newPage();
    await login(cp, 'charlie@example.com');
    await cp.goto(inviteUrl, { waitUntil: 'networkidle' }); await cp.waitForTimeout(1200);
    await cp.screenshot({ path: 'shots/after-invite-join.png' });
    const joinBtn = cp.locator('button:has-text("Join"), button:has-text("Accept"), button:has-text("Confirm")').first();
    if (await joinBtn.count()) { await joinBtn.click(); await cp.waitForTimeout(3000); }
    await cp.goto(B + '/roommates', { waitUntil: 'networkidle' }); await cp.waitForTimeout(1000);
    const ct = await cp.innerText('body');
    log('I2', 'Charlie joined QA apt (active context)', ct.includes('QA-TEST'), `url=${cp.url()}`);
    // Charlie switches back to Downtown Loft
    const csel = cp.locator('select[aria-label="Switch apartment"]');
    if (await csel.count()) {
      const copts = await csel.locator('option').allInnerTexts();
      const home = copts.find(o => !o.includes('QA-TEST'));
      if (home) { await csel.selectOption({ label: home }); await cp.waitForTimeout(2000); }
    }
    // Bob removes Charlie from QA apt
    await bp.goto(B + '/roommates', { waitUntil: 'networkidle' }); await bp.waitForTimeout(1000);
    const bt = await bp.innerText('body');
    log('I3', 'Bob sees Charlie in QA apt', bt.includes('Charlie'), '');
    // find Charlie row remove button
    const row = bp.locator('div:has(> div > *:text-is("Charlie"))').last();
    const rm = row.locator('button:has(svg.lucide-trash-2), button[aria-label*="emove" i]').first();
    if (await rm.count()) {
      await rm.click(); await bp.waitForTimeout(1200);
      const conf = bp.locator('button:has-text("Remove"), button:has-text("Confirm"), button:has-text("Yes")').last();
      if (await conf.count()) { await conf.click(); await bp.waitForTimeout(2500); }
      await bp.goto(B + '/roommates', { waitUntil: 'networkidle' }); await bp.waitForTimeout(800);
      const bt2 = await bp.innerText('body');
      log('I4', 'Charlie removed from QA apt', !bt2.includes('Charlie'), '');
    } else log('I4', 'Charlie removed from QA apt', false, 'remove button not found');
  }
  // Bob back home
  await bp.goto(B + '/roommates', { waitUntil: 'networkidle' }); await bp.waitForTimeout(800);
  const sel2 = bp.locator('select[aria-label="Switch apartment"]');
  const opts2 = await sel2.locator('option').allInnerTexts();
  const home = opts2.find(o => !o.includes('QA-TEST'));
  if (home) { await sel2.selectOption({ label: home }); await bp.waitForTimeout(2000); }
  fs.writeFileSync('retest4-results.json', JSON.stringify({ results }, null, 2));
} catch (e) {
  console.log('FATAL', e.message);
  fs.writeFileSync('retest4-results.json', JSON.stringify({ results, fatal: e.message }, null, 2));
}
await browser.close();
