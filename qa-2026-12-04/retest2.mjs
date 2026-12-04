import { chromium } from 'playwright-core';
import fs from 'fs';
const exe = process.env.HOME + '/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell';
const B = 'https://roomexpense-seven.vercel.app';
const browser = await chromium.launch({ executablePath: exe, args: ['--no-sandbox'] });
const results = [];
function log(id, name, pass, detail = '') { results.push({ id, name, pass, detail }); console.log(`${pass ? 'PASS' : 'FAIL'} [${id}] ${name} ${detail}`); }
async function newPage(w = 1440, h = 1000) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, proxy: { server: 'http://127.0.0.1:18080' } });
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
async function totalBalance(page) {
  await page.goto(B + '/dashboard', { waitUntil: 'networkidle' });
  await page.waitForTimeout(600);
  const t = await page.innerText('body');
  const m = t.match(/TOTAL BALANCE\s*\n+\s*(-?\$[\d,]+\.\d{2})/);
  return m ? parseFloat(m[1].replace(/[$,]/g, '')) : null;
}
async function addExpense(page, { amount, desc, splitBtn, fills }) {
  await page.goto(B + '/expense/new', { waitUntil: 'networkidle' });
  for (const k of amount.split('')) await page.click(`button:text-is("${k}")`);
  await page.click('button:text-is("Continue")');
  await page.waitForTimeout(800);
  await page.getByPlaceholder('e.g. Internet Bill').pressSequentially(desc, { delay: 15 });
  await page.waitForTimeout(300);
  await page.click('button:text-is("Continue")');
  await page.waitForTimeout(900);
  if (splitBtn) { await page.locator(`button:has-text("${splitBtn}")`).first().click(); await page.waitForTimeout(700); }
  if (fills) {
    for (const [name, val] of Object.entries(fills)) {
      const row = page.locator(`div:has(> *:text-is("${name}"))`).last();
      const inp = row.locator('input').first();
      if (await inp.count()) { await inp.fill(''); await inp.pressSequentially(val, { delay: 15 }); }
      else console.log('  fill: no input for', name);
    }
    await page.waitForTimeout(400);
  }
  await page.click('button:text-is("Add Expense")');
  await page.waitForTimeout(3000);
  return page.url();
}
async function findExpenseId(page, descPart) {
  await page.goto(B + '/activity', { waitUntil: 'networkidle' });
  await page.waitForTimeout(600);
  const links = await page.$$eval('a', els => els.map(e => ({ t: e.innerText, h: e.getAttribute('href') })));
  const f = links.find(l => l.h && l.h.startsWith('/expense/') && l.t.includes(descPart));
  return f ? f.h.split('/')[2] : null;
}
const created = {};
try {
  // --- Alice: EXACT $10 (1000 cents keypad) Bob 6 Charlie 4; PCT $20 (2000) 50/25/25
  const ap = await newPage();
  await login(ap, 'alice@example.com');
  const base = await totalBalance(ap);
  await addExpense(ap, { amount: '1000', desc: 'QA-TEST Exact2', splitBtn: 'Exact Amounts', fills: { Bob: '6', Charlie: '4' } });
  const afterExact = await totalBalance(ap);
  const exactId = await findExpenseId(ap, 'QA-TEST Exact2');
  created.exact2 = exactId;
  log('R1b', 'EXACT $10 creation + delta', !!exactId && Math.abs(afterExact - base - 10) < 0.005, `id=${exactId} delta=${(afterExact - base).toFixed(2)}`);
  if (exactId) {
    await ap.goto(B + '/expense/' + exactId, { waitUntil: 'networkidle' }); await ap.waitForTimeout(600);
    const t = await ap.innerText('body');
    log('R3b', 'EXACT detail splits $6/$4', t.includes('$6.00') && t.includes('$4.00'), '');
  }
  await addExpense(ap, { amount: '2000', desc: 'QA-TEST Percent2', splitBtn: 'Percentages', fills: { Alice: '50', Bob: '25', Charlie: '25' } });
  const afterPct = await totalBalance(ap);
  const pctId = await findExpenseId(ap, 'QA-TEST Percent2');
  created.pct2 = pctId;
  log('R2b', 'PERCENTAGE $20 creation + delta', !!pctId && Math.abs(afterPct - afterExact - 10) < 0.005, `id=${pctId} delta=${(afterPct - afterExact).toFixed(2)}`);

  // --- Bob: settle $0.01 to Alice; select label; overpayment guard
  const bp = await newPage(390, 844);
  await login(bp, 'bob@example.com');
  const bobBase = await totalBalance(bp);
  await bp.goto(B + '/settle', { waitUntil: 'networkidle' }); await bp.waitForTimeout(800);
  await bp.screenshot({ path: 'shots/after-settle-mobile.png' });
  const trig = bp.locator('[data-slot="select-trigger"], button[role="combobox"]').first();
  await trig.click(); await bp.waitForTimeout(600);
  const opt = bp.locator('[role="option"]:has-text("Alice"), [data-slot="select-item"]:has-text("Alice")').first();
  await opt.click(); await bp.waitForTimeout(500);
  const trigText = (await trig.innerText()).trim();
  log('R9', 'Settle select shows name not raw id', trigText.includes('Alice') && !/^u\d+$/.test(trigText), `trigger="${trigText}"`);
  const amt = bp.locator('input[inputmode="decimal"], input[type="number"], input[placeholder*="0"]').first();
  await amt.fill('0.01');
  const recBtn = bp.locator('button:has-text("Record Manual Cash Payment")').first();
  await recBtn.scrollIntoViewIfNeeded();
  await recBtn.click(); await bp.waitForTimeout(3000);
  const bobAfter = await totalBalance(bp);
  log('R10', 'Settle $0.01 recorded (bob delta +0.01)', Math.abs(bobAfter - bobBase - 0.01) < 0.005, `delta=${(bobAfter - bobBase).toFixed(2)} url=${bp.url()}`);

  // overpayment
  await bp.goto(B + '/settle', { waitUntil: 'networkidle' }); await bp.waitForTimeout(800);
  const trig2 = bp.locator('[data-slot="select-trigger"], button[role="combobox"]').first();
  await trig2.click(); await bp.waitForTimeout(500);
  await bp.locator('[role="option"]:has-text("Alice"), [data-slot="select-item"]:has-text("Alice")').first().click(); await bp.waitForTimeout(400);
  await bp.locator('input[inputmode="decimal"], input[type="number"], input[placeholder*="0"]').first().fill('99999');
  const rec2 = bp.locator('button:has-text("Record Manual Cash Payment")').first();
  await rec2.scrollIntoViewIfNeeded(); await rec2.click(); await bp.waitForTimeout(2500);
  const bobAfter2 = await totalBalance(bp);
  const bodyNow = await bp.innerText('body');
  log('R11', 'Overpayment blocked', Math.abs(bobAfter2 - bobAfter) < 0.005, `delta=${(bobAfter2 - bobAfter).toFixed(2)}`);

  // --- Bob: apartment switcher → QA-TEST Apt → expense → paywall → IDOR prep
  await bp.goto(B + '/roommates', { waitUntil: 'networkidle' }); await bp.waitForTimeout(800);
  const sel = bp.locator('select[aria-label="Switch apartment"]');
  const selCount = await sel.count();
  log('R12', 'Apartment switcher visible (bob has 2)', selCount > 0, `count=${selCount}`);
  let idorId = null;
  if (selCount) {
    const opts = await sel.locator('option').allInnerTexts();
    console.log('switcher options:', opts.join(' | '));
    const qaOpt = opts.find(o => o.includes('QA-TEST'));
    if (qaOpt) {
      await sel.selectOption({ label: qaOpt }); await bp.waitForTimeout(2500);
      await bp.goto(B + '/roommates', { waitUntil: 'networkidle' }); await bp.waitForTimeout(800);
      const rmT = await bp.innerText('body');
      log('R13', 'Switched to QA-TEST Apt context', rmT.includes('QA-TEST'), '');
      // paywall: add roommate in FREE apt with 1 member
      const addBtn = bp.locator('button:has-text("Add"), button:has-text("Invite")').first();
      if (await addBtn.count()) {
        await addBtn.click(); await bp.waitForTimeout(1000);
        const nameIn = bp.locator('input[placeholder*="Name" i], input[name*="name" i]').first();
        const emailIn = bp.locator('input[type="email"], input[placeholder*="Email" i]').first();
        if (await nameIn.count() && await emailIn.count()) {
          await nameIn.fill('QA Phantom');
          await emailIn.fill('qa-phantom@example.com');
          const submit = bp.locator('button:has-text("Add Roommate"), button[type="submit"]').last();
          await submit.click(); await bp.waitForTimeout(2500);
          const t2 = await bp.innerText('body');
          const paywall = /upgrade|basic|pro plan|subscription/i.test(t2);
          await bp.screenshot({ path: 'shots/after-paywall.png' });
          log('R14', 'Paywall modal on FREE limit', paywall, '');
        } else log('R14', 'Paywall modal on FREE limit', false, 'form inputs not found');
      }
      // IDOR expense in QA apt (bob only member, EQUAL $5 = 500)
      await addExpense(bp, { amount: '500', desc: 'QA-TEST IDOR', splitBtn: null, fills: null });
      idorId = await findExpenseId(bp, 'QA-TEST IDOR');
      created.idor = idorId;
      log('R15', 'Expense created in QA apt', !!idorId, `id=${idorId}`);
    }
  }
  // IDOR: alice (non-member of QA apt) opens it
  if (idorId) {
    await ap.goto(B + '/expense/' + idorId, { waitUntil: 'networkidle' }); await ap.waitForTimeout(800);
    const t = await ap.innerText('body');
    log('R16', 'IDOR blocked for non-member', !t.includes('QA-TEST IDOR'), `url=${ap.url()}`);
  }
  // Bob switches back to Downtown Loft
  await bp.goto(B + '/roommates', { waitUntil: 'networkidle' }); await bp.waitForTimeout(800);
  const sel2 = bp.locator('select[aria-label="Switch apartment"]');
  if (await sel2.count()) {
    const opts = await sel2.locator('option').allInnerTexts();
    const home = opts.find(o => !o.includes('QA-TEST'));
    if (home) { await sel2.selectOption({ label: home }); await bp.waitForTimeout(2000); }
  }
  const bobHome = await totalBalance(bp);
  log('R17', 'Bob back in Downtown Loft (balance restored)', Math.abs(bobHome - bobAfter2) < 0.005, `bobHome=${bobHome} expect=${bobAfter2}`);

  fs.writeFileSync('retest2-results.json', JSON.stringify({ results, created }, null, 2));
} catch (e) {
  console.log('FATAL', e.message);
  fs.writeFileSync('retest2-results.json', JSON.stringify({ results, created, fatal: e.message }, null, 2));
}
await browser.close();
