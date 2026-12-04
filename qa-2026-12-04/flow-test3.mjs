import { chromium } from 'playwright-core';
import fs from 'fs';
const exe = process.env.HOME + '/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell';
const B = 'https://roomexpense-seven.vercel.app';
const browser = await chromium.launch({ executablePath: exe, args: ['--no-sandbox'] });
const results = [];
function log(id, name, pass, detail='') { results.push({id, name, pass, detail}); console.log(`${pass ? 'PASS' : 'FAIL'} [${id}] ${name} ${detail}`); }
async function newPage() {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 }, proxy: { server: 'http://127.0.0.1:18080' } });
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
async function dashTotal(page) {
  await page.goto(B + '/dashboard', { waitUntil: 'networkidle' });
  await page.waitForTimeout(600);
  const t = await page.innerText('body');
  const m = t.match(/TOTAL BALANCE\s*\n+\s*(-?\$[\d,]+\.\d{2})/);
  return m ? parseFloat(m[1].replace(/[$,]/g,'')) : null;
}
const money = (n) => Math.round(n * 100) / 100;
const alice = await newPage();
await login(alice, 'alice@example.com');
let base = await dashTotal(alice);
console.log('alice baseline', base);
// T11 edit QA-TEST Equal (cmx7x4xzx000008l5guo2oam4) 30 -> 60
try {
  await alice.goto(`${B}/expense/cmx7x4xzx000008l5guo2oam4`, { waitUntil: 'networkidle' });
  await alice.waitForTimeout(700);
  const svgs = await alice.$$eval('button svg', els => els.map(e => e.getAttribute('class')));
  console.log('detail svg classes', JSON.stringify(svgs));
  const editBtn = alice.locator('button:has(svg[class*="pen"]), button:has(svg[class*="edit"])').first();
  await editBtn.click();
  await alice.waitForTimeout(900);
  const amtInp = alice.locator('input[type="number"], input[inputmode="decimal"], input[type="text"]').filter({ hasNot: alice.locator('[placeholder*="dispute"]') }).first();
  await amtInp.fill('60.00');
  await alice.locator('button:has-text("Save"), button:has-text("Update")').first().click();
  await alice.waitForTimeout(2200);
  const t = await alice.innerText('body');
  const now = await dashTotal(alice);
  log('T11', 'edit EQUAL 30->60: alice +22.50, splits $15.00', money(now - base) === 22.5 && t.includes('$15.00'), `delta=${money(now-base)} has15=${t.includes('$15.00')}`);
  base = now;
} catch(e) { log('T11', 'edit expense', false, String(e).slice(0,300)); }
// T17 profile edit alice
try {
  await alice.goto(B + '/profile/account', { waitUntil: 'networkidle' });
  await alice.waitForTimeout(800);
  await alice.locator('input[type="text"]').first().fill('Alice QA');
  await alice.click('button:has-text("Save Changes")');
  await alice.waitForTimeout(1800);
  await alice.goto(B + '/profile', { waitUntil: 'networkidle' });
  const changed = (await alice.innerText('body')).includes('Alice QA');
  await alice.goto(B + '/profile/account', { waitUntil: 'networkidle' });
  await alice.waitForTimeout(600);
  await alice.locator('input[type="text"]').first().fill('Alice');
  await alice.click('button:has-text("Save Changes")');
  await alice.waitForTimeout(1800);
  log('T17', 'profile name edit saves (restored)', changed, '');
} catch(e) { log('T17', 'profile edit', false, String(e).slice(0,250)); }
// T14 settle retry with scrollIntoView (bob pays alice $5) — use bob page
const bob = await newPage();
await login(bob, 'bob@example.com');
let bobBase = await dashTotal(bob);
try {
  await bob.goto(B + '/settle', { waitUntil: 'networkidle' });
  await bob.waitForTimeout(700);
  await bob.click('button:has-text("Select roommate")');
  await bob.waitForTimeout(600);
  await bob.locator('text=/Alice \\(You owe/').first().click();
  await bob.waitForTimeout(400);
  await bob.fill('input[type="number"]', '5');
  const rec = bob.locator('button:has-text("Record Manual Cash Payment")');
  await rec.scrollIntoViewIfNeeded();
  await rec.click({ force: true });
  await bob.waitForTimeout(2500);
  const now = await dashTotal(bob);
  log('T14', 'settle bob->alice $5: bob total +5', money(now - bobBase) === 5, `delta=${money(now-bobBase)}`);
  bobBase = now;
  await bob.goto(B + '/settle', { waitUntil: 'networkidle' });
  await bob.waitForTimeout(700);
  await bob.click('button:has-text("Select roommate")');
  await bob.waitForTimeout(600);
  await bob.locator('text=/Alice \\(You owe/').first().click();
  await bob.waitForTimeout(400);
  await bob.fill('input[type="number"]', '999999');
  const rec2 = bob.locator('button:has-text("Record Manual Cash Payment")');
  await rec2.scrollIntoViewIfNeeded();
  await rec2.click({ force: true });
  await bob.waitForTimeout(2500);
  const now2 = await dashTotal(bob);
  log('T14b', 'overpayment $999999 blocked', money(now2 - bobBase) === 0, `delta=${money(now2-bobBase)}`);
  bobBase = now2;
} catch(e) { log('T14', 'settle retry', false, String(e).slice(0,300)); }
// T16 invite + IDOR + paywall via new apartment (bob creates)
let qaAptExpenseId = null;
try {
  await bob.goto(B + '/apartment/new', { waitUntil: 'networkidle' });
  await bob.getByPlaceholder('e.g. Baker Street Apt 2B').fill('QA-TEST Apt');
  await bob.click('button:text-is("Create")');
  await bob.waitForTimeout(2500);
  console.log('after create apt URL', bob.url());
  await bob.goto(B + '/roommates', { waitUntil: 'networkidle' });
  await bob.waitForTimeout(800);
  const rmText = await bob.innerText('body');
  console.log('roommates after apt create:', rmText.replace(/\n+/g,' | ').slice(0,500));
  const inQaApt = rmText.includes('QA-TEST Apt');
  log('T16a', 'create apartment + roommates shows it (context switch)', inQaApt, '');
  // invite link
  const linkText = await bob.$$eval('input', els => els.map(e => e.value)).catch(()=>[]);
  const hrefs = await bob.$$eval('a', els => els.map(e => e.getAttribute('href')).filter(Boolean));
  console.log('invite inputs', JSON.stringify(linkText), 'hrefs', JSON.stringify(hrefs.filter(h => h.includes('invite'))));
  let inviteUrl = linkText.find(v => v && v.includes('/invite/')) || hrefs.find(h => h.includes('/invite/'));
  if (!inviteUrl) {
    const shareBtn = bob.locator('button:has-text("SHARE LINK")');
    if (await shareBtn.count()) { await shareBtn.click(); await bob.waitForTimeout(1000);
      const vals2 = await bob.$$eval('input', els => els.map(e => e.value));
      inviteUrl = vals2.find(v => v && v.includes('/invite/'));
      console.log('after share click inputs', JSON.stringify(vals2));
    }
  }
  log('T16b', 'invite link available', !!inviteUrl, String(inviteUrl).slice(0,120));
  if (inviteUrl) {
    const charlie = await newPage();
    await login(charlie, 'charlie@example.com');
    const full = inviteUrl.startsWith('http') ? inviteUrl : B + inviteUrl;
    await charlie.goto(full, { waitUntil: 'networkidle' });
    await charlie.waitForTimeout(1000);
    const it = await charlie.innerText('body');
    console.log('invite page text', it.replace(/\n+/g,' | ').slice(0,500));
    const joinBtn = charlie.locator('button:has-text("Join")').first();
    if (await joinBtn.count()) { await joinBtn.click(); await charlie.waitForTimeout(2500); }
    await charlie.goto(B + '/roommates', { waitUntil: 'networkidle' });
    await charlie.waitForTimeout(700);
    const ct = await charlie.innerText('body');
    log('T16c', 'charlie joins via invite confirmation', ct.includes('QA-TEST Apt'), ct.replace(/\n+/g,' | ').slice(0,300));
    await charlie.context().close();
  }
  // bob adds expense in QA apt (if context is QA apt)
  if (inQaApt) {
    await bob.goto(B + '/expense/new', { waitUntil: 'networkidle' });
    for (const k of '10.00'.split('')) await bob.click(`button:text-is("${k}")`);
    await bob.click('button:text-is("Continue")');
    await bob.waitForTimeout(800);
    await bob.getByPlaceholder('e.g. Internet Bill').pressSequentially('QA-TEST AptExpense', { delay: 15 });
    await bob.waitForTimeout(300);
    await bob.click('button:text-is("Continue")');
    await bob.waitForTimeout(900);
    await bob.locator('button:has-text("Equally")').first().click();
    await bob.waitForTimeout(500);
    await bob.click('button:text-is("Add Expense")');
    await bob.waitForTimeout(2500);
    await bob.goto(B + '/activity', { waitUntil: 'networkidle' });
    await bob.waitForTimeout(600);
    const links = await bob.$$eval('a', els => els.map(e => ({ t: e.innerText, h: e.getAttribute('href') })));
    const hit = links.find(l => l.h && l.h.startsWith('/expense/') && l.t.includes('QA-TEST AptExpense'));
    qaAptExpenseId = hit ? hit.h.split('/').pop() : null;
    log('T16d', 'expense created in QA apartment', !!qaAptExpenseId, String(qaAptExpenseId));
  }
} catch(e) { log('T16', 'invite/apartment flow', false, String(e).slice(0,300)); }
// IDOR: alice (not in QA apt) opens QA apt expense
try {
  if (qaAptExpenseId) {
    await alice.goto(`${B}/expense/${qaAptExpenseId}`, { waitUntil: 'networkidle' });
    await alice.waitForTimeout(800);
    const t = await alice.innerText('body');
    const leaked = t.includes('QA-TEST AptExpense') && t.includes('HOW IT');
    log('T16e', 'IDOR blocked: non-member cannot view other apartment expense', !leaked, `url=${alice.url()} text=${t.replace(/\n+/g,' ').slice(0,200)}`);
  } else log('T16e', 'IDOR blocked', false, 'no QA apt expense id (skipped)');
} catch(e) { log('T16e', 'IDOR check', false, String(e).slice(0,250)); }
fs.writeFileSync('qa-2026-12-04/flow-results3.json', JSON.stringify({ results, qaAptExpenseId }, null, 2));
console.log('DONE3', results.filter(r=>r.pass).length + '/' + results.length);
await browser.close();
