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
  const bodyBefore = await page.innerText('body');
  await page.click('button:text-is("Add Expense")');
  await page.waitForTimeout(3000);
  return { url: page.url(), bodyBefore };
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
  const page = await newPage();
  await login(page, 'alice@example.com');
  const base = await totalBalance(page);
  console.log('baseline alice total:', base);

  // R1 EXACT $10: Bob 6, Charlie 4
  const r1 = await addExpense(page, { amount: '10', desc: 'QA-TEST Exact', splitBtn: 'Exact Amounts', fills: { Bob: '6', Charlie: '4' } });
  const afterExact = await totalBalance(page);
  const exactId = await findExpenseId(page, 'QA-TEST Exact');
  created.exact = exactId;
  log('R1', 'EXACT expense creation', !!exactId && Math.abs(afterExact - base - 10) < 0.005, `id=${exactId} delta=${(afterExact - base).toFixed(2)} (expect +10.00) url=${r1.url}`);

  // R2 PERCENTAGE $20: Alice 50, Bob 25, Charlie 25
  const r2 = await addExpense(page, { amount: '20', desc: 'QA-TEST Percent', splitBtn: 'Percentage', fills: { Alice: '50', Bob: '25', Charlie: '25' } });
  const afterPct = await totalBalance(page);
  const pctId = await findExpenseId(page, 'QA-TEST Percent');
  created.pct = pctId;
  log('R2', 'PERCENTAGE expense creation', !!pctId && Math.abs(afterPct - afterExact - 10) < 0.005, `id=${pctId} delta=${(afterPct - afterExact).toFixed(2)} (expect +10.00) url=${r2.url}`);

  // R3 expense detail splits check (EXACT)
  if (exactId) {
    await page.goto(B + '/expense/' + exactId, { waitUntil: 'networkidle' });
    await page.waitForTimeout(600);
    const t = await page.innerText('body');
    log('R3', 'EXACT detail splits 6/4', t.includes('$6.00') && t.includes('$4.00'), '');
  }

  // R4 profile edit name round-trip
  await page.goto(B + '/profile', { waitUntil: 'networkidle' });
  await page.waitForTimeout(600);
  const acct = page.locator('a:has-text("Account"), button:has-text("Account")').first();
  if (await acct.count()) { await acct.click(); await page.waitForTimeout(1200); }
  const nameInput = page.locator('input[type="text"], input:not([type])').first();
  let profileOk = false, profileDetail = 'no input';
  if (await nameInput.count()) {
    const orig = await nameInput.inputValue();
    await nameInput.fill('Alice QA');
    const save = page.locator('button:has-text("Save"), button:has-text("Update")').first();
    if (await save.count()) { await save.click(); await page.waitForTimeout(2000); }
    await page.reload({ waitUntil: 'networkidle' }); await page.waitForTimeout(800);
    const now = await page.locator('input[type="text"], input:not([type])').first().inputValue();
    profileOk = now === 'Alice QA'; profileDetail = `orig=${orig} now=${now}`;
    // restore
    await page.locator('input[type="text"], input:not([type])').first().fill(orig || 'Alice');
    const save2 = page.locator('button:has-text("Save"), button:has-text("Update")').first();
    if (await save2.count()) { await save2.click(); await page.waitForTimeout(2000); }
  }
  log('R4', 'Profile name edit + restore', profileOk, profileDetail);

  // Screenshots (desktop dashboard FAB + avatars, mobile pages)
  await page.goto(B + '/dashboard', { waitUntil: 'networkidle' }); await page.waitForTimeout(800);
  await page.screenshot({ path: 'shots/after-dashboard-desktop.png' });
  const fab = await page.evaluate(() => {
    const els = [...document.querySelectorAll('a,button')].filter(e => e.textContent.includes('ADD'));
    if (!els.length) return null;
    const r = els[0].getBoundingClientRect();
    return { right: Math.round(window.innerWidth - r.right), x: Math.round(r.x) };
  });
  // app column: max-w 480 centered → column right edge at (1440+480)/2=960 → FAB right offset from viewport right should be ~1440-960+20=500
  log('R5', 'FAB tracks app column on desktop', !!fab && fab.right > 400, JSON.stringify(fab));

  const mp = await newPage(390, 844);
  await login(mp, 'alice@example.com');
  await mp.goto(B + '/roommates', { waitUntil: 'networkidle' }); await mp.waitForTimeout(800);
  await mp.screenshot({ path: 'shots/after-roommates-mobile.png' });
  const rmText = await mp.innerText('body');
  log('R6', 'Pritam not PHANTOM + name visible', rmText.includes('Pritam Kumar') && !rmText.includes('PHANTOM'), '');
  await mp.goto(B + '/profile', { waitUntil: 'networkidle' }); await mp.waitForTimeout(800);
  await mp.screenshot({ path: 'shots/after-profile-mobile.png' });
  const profText = await mp.innerText('body');
  const logoOk = await mp.locator('img[src="/logo.webp"]').count();
  log('R7', 'Profile header logo (no RoomiePay)', logoOk > 0 && !profText.includes('RoomiePay'), `logoImgs=${logoOk}`);
  await mp.goto(B + '/dashboard', { waitUntil: 'networkidle' }); await mp.waitForTimeout(800);
  await mp.screenshot({ path: 'shots/after-dashboard-mobile.png' });
  const oval = await mp.evaluate(() => {
    const imgs = [...document.querySelectorAll('img')].filter(i => i.alt && i.closest('[class*="rounded-full"], [data-slot="avatar"]') || (i.width === 40 && i.height === 40));
    return imgs.slice(0, 6).map(i => { const r = i.getBoundingClientRect(); return `${Math.round(r.width)}x${Math.round(r.height)}`; });
  });
  console.log('avatar img sizes:', oval.join(' '));

  // R8 forgot-password: no BottomNav
  const fp = await newPage(390, 844);
  await fp.goto(B + '/forgot-password', { waitUntil: 'networkidle' }); await fp.waitForTimeout(600);
  await fp.screenshot({ path: 'shots/after-forgot-mobile.png' });
  const navCount = await fp.locator('nav, [class*="bottom-0"]').count();
  const fpText = await fp.innerText('body');
  log('R8', 'No BottomNav on forgot-password', !fpText.includes('Roommates') || navCount === 0, `navEls=${navCount}`);

  fs.writeFileSync('retest1-results.json', JSON.stringify({ results, created }, null, 2));
} catch (e) {
  console.log('FATAL', e.message);
  fs.writeFileSync('retest1-results.json', JSON.stringify({ results, created, fatal: e.message }, null, 2));
}
await browser.close();
