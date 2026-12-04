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
async function addExpenseIdx(page, { amount, desc, splitBtn, fillsByIdx }) {
  await page.goto(B + '/expense/new', { waitUntil: 'networkidle' });
  for (const k of amount.split('')) await page.click(`button:text-is("${k}")`);
  await page.click('button:text-is("Continue")');
  await page.waitForTimeout(800);
  await page.getByPlaceholder('e.g. Internet Bill').pressSequentially(desc, { delay: 15 });
  await page.waitForTimeout(300);
  await page.click('button:text-is("Continue")');
  await page.waitForTimeout(900);
  await page.locator(`button:has-text("${splitBtn}")`).first().click();
  await page.waitForTimeout(700);
  if (fillsByIdx) {
    const inputs = page.locator('input[type="number"]');
    for (let i = 0; i < fillsByIdx.length; i++) {
      await inputs.nth(i).fill('');
      await inputs.nth(i).pressSequentially(String(fillsByIdx[i]), { delay: 15 });
    }
    await page.waitForTimeout(400);
  }
  const addBtn = page.locator('button:text-is("Add Expense")');
  const enabled = await addBtn.isEnabled().catch(()=>false);
  await addBtn.click();
  await page.waitForTimeout(2500);
  return enabled;
}
async function findExpenseId(page, descPart) {
  await page.goto(B + '/activity', { waitUntil: 'networkidle' });
  await page.waitForTimeout(600);
  const links = await page.$$eval('a', els => els.map(e => ({ t: e.innerText, h: e.getAttribute('href') })));
  const hit = links.find(l => l.h && l.h.startsWith('/expense/') && l.t.toLowerCase().includes(descPart.toLowerCase()));
  return hit ? hit.h.split('/').pop() : null;
}
const money = (n) => Math.round(n * 100) / 100;
const bob = await newPage();
await login(bob, 'bob@example.com');
let base = await dashTotal(bob);
console.log('bob baseline total', base);
// EXACT retry: order Bob, Charlie, Alice, Pritam -> Alice 6, Charlie 4
let qaExactId, qaPctId;
try {
  const en = await addExpenseIdx(bob, { amount: '10.00', desc: 'QA-TEST Exact', splitBtn: 'Exact Amounts', fillsByIdx: [0, 4, 6, 0] });
  qaExactId = await findExpenseId(bob, 'QA-TEST Exact');
  const now = await dashTotal(bob);
  log('T9r', 'EXACT $10 (alice6/charlie4) by bob: bob total +10', !!qaExactId && money(now - base) === 10, `id=${qaExactId} delta=${money(now-base)} btnEnabled=${en}`);
  base = now;
} catch(e) { log('T9r', 'EXACT retry', false, String(e).slice(0,250)); }
// PCT retry: Bob50 Charlie20 Alice30 Pritam0 on $20 -> bob net +10
try {
  const en = await addExpenseIdx(bob, { amount: '20.00', desc: 'QA-TEST Pct', splitBtn: 'Percentages', fillsByIdx: [50, 20, 30, 0] });
  qaPctId = await findExpenseId(bob, 'QA-TEST Pct');
  const now = await dashTotal(bob);
  log('T10r', 'PCT $20 (50/20/30/0) by bob: bob total +10', !!qaPctId && money(now - base) === 10, `id=${qaPctId} delta=${money(now-base)} btnEnabled=${en}`);
  base = now;
} catch(e) { log('T10r', 'PCT retry', false, String(e).slice(0,250)); }
// EDIT exact 10 -> 20 (ratio preserved: alice 12, charlie 8)
try {
  await bob.goto(`${B}/expense/${qaExactId}`, { waitUntil: 'networkidle' });
  await bob.waitForTimeout(700);
  const btnHtml = await bob.$$eval('button', els => els.map(e => e.innerHTML.slice(0,120)));
  console.log('DETAIL BUTTONS', JSON.stringify(btnHtml));
  const editBtn = bob.locator('button:has(svg.lucide-square-pen), button:has(svg.lucide-pen), button:has(svg.lucide-edit), button:has(svg.lucide-pencil)').first();
  await editBtn.click();
  await bob.waitForTimeout(900);
  const amtInp = bob.locator('input[type="number"], input[inputmode="decimal"]').first();
  await amtInp.fill('20.00');
  await bob.locator('button:has-text("Save"), button:has-text("Update")').first().click();
  await bob.waitForTimeout(2200);
  const t = await bob.innerText('body');
  const now = await dashTotal(bob);
  log('T11r', 'edit EXACT 10->20 ratio preserved (alice $12.00 owed shown)', t.includes('$12.00') && money(now - base) === 10, `delta=${money(now-base)} has12=${t.includes('$12.00')}`);
  base = now;
} catch(e) { log('T11r', 'edit retry', false, String(e).slice(0,300)); }
// SETTLE bob -> alice $5 + overpayment
try {
  await bob.goto(B + '/settle', { waitUntil: 'networkidle' });
  await bob.waitForTimeout(700);
  await bob.click('button:has-text("Select roommate")');
  await bob.waitForTimeout(600);
  await bob.locator('text=/Alice \\(You owe/').first().click();
  await bob.waitForTimeout(400);
  await bob.fill('input[type="number"]', '5');
  const rec = bob.locator('button:has-text("Record Manual Cash Payment")');
  console.log('settle btn enabled', await rec.isEnabled());
  await rec.click();
  await bob.waitForTimeout(2500);
  const now = await dashTotal(bob);
  log('T14r', 'settle bob->alice $5: bob total +5 (owes less)', money(now - base) === 5, `delta=${money(now-base)}`);
  base = now;
  await bob.goto(B + '/settle', { waitUntil: 'networkidle' });
  await bob.waitForTimeout(700);
  await bob.click('button:has-text("Select roommate")');
  await bob.waitForTimeout(600);
  await bob.locator('text=/Alice \\(You owe/').first().click();
  await bob.waitForTimeout(400);
  await bob.fill('input[type="number"]', '999999');
  await bob.locator('button:has-text("Record Manual Cash Payment")').click();
  await bob.waitForTimeout(2500);
  const now2 = await dashTotal(bob);
  log('T14br', 'overpayment $999999 blocked', money(now2 - base) === 0, `delta=${money(now2-base)}`);
  base = now2;
} catch(e) { log('T14r', 'settle retry', false, String(e).slice(0,300)); }
// PROFILE EDIT as bob
try {
  await bob.goto(B + '/profile/account', { waitUntil: 'networkidle' });
  await bob.waitForTimeout(600);
  const nameInp = bob.locator('input[type="text"]').first();
  await nameInp.fill('Bob QA');
  await bob.click('button:has-text("Save Changes")');
  await bob.waitForTimeout(1800);
  await bob.goto(B + '/profile', { waitUntil: 'networkidle' });
  const t = await bob.innerText('body');
  const changed = t.includes('Bob QA');
  await bob.goto(B + '/profile/account', { waitUntil: 'networkidle' });
  await bob.locator('input[type="text"]').first().fill('Bob');
  await bob.click('button:has-text("Save Changes")');
  await bob.waitForTimeout(1800);
  log('T17r', 'profile name edit saves (restored)', changed, '');
} catch(e) { log('T17r', 'profile edit retry', false, String(e).slice(0,250)); }
fs.writeFileSync('qa-2026-12-04/flow-results2.json', JSON.stringify({ results, ids: { qaExactId, qaPctId } }, null, 2));
console.log('DONE2', results.filter(r=>r.pass).length + '/' + results.length);
await browser.close();
