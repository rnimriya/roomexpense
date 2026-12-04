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
async function dashData(page) {
  await page.goto(B + '/dashboard', { waitUntil: 'networkidle' });
  await page.waitForTimeout(600);
  const t = await page.innerText('body');
  const totalM = t.match(/TOTAL BALANCE\s*\n+\s*(-?\$[\d,]+\.\d{2})/);
  const total = totalM ? parseFloat(totalM[1].replace(/[$,]/g,'')) : null;
  const people = {};
  const re = /(Bob|Charlie|Pritam Kumar|Alice)\s*\n+\s*(owes you money|you owe|owes you|settled[^\n]*)\s*\n+\s*(-?\$[\d,]+\.\d{2})/g;
  let m; while ((m = re.exec(t))) people[m[1]] = { dir: m[2], amt: parseFloat(m[3].replace(/[$,]/g,'')) };
  return { total, people, text: t };
}
async function addExpense(page, { amount, desc, splitBtn, fills }) {
  await page.goto(B + '/expense/new', { waitUntil: 'networkidle' });
  for (const k of amount.split('')) await page.click(`button:text-is("${k}")`);
  await page.click('button:text-is("Continue")');
  await page.waitForTimeout(800);
  await page.getByPlaceholder('e.g. Internet Bill').pressSequentially(desc, { delay: 20 });
  await page.waitForTimeout(300);
  await page.click('button:text-is("Continue")');
  await page.waitForTimeout(900);
  if (splitBtn) {
    await page.locator(`button:has-text("${splitBtn}")`).first().click();
    await page.waitForTimeout(700);
  }
  if (fills) {
    for (const [name, val] of Object.entries(fills)) {
      const row = page.locator(`div:has(> *:text-is("${name}"))`).last();
      const inp = row.locator('input').first();
      if (await inp.count()) { await inp.fill(''); await inp.pressSequentially(val, { delay: 20 }); }
      else console.log('  fill: no input found for', name);
    }
    await page.waitForTimeout(400);
  }
  await page.click('button:text-is("Add Expense")');
  await page.waitForTimeout(2500);
  return page.url();
}
async function findExpenseId(page, descPart) {
  await page.goto(B + '/activity', { waitUntil: 'networkidle' });
  await page.waitForTimeout(600);
  const links = await page.$$eval('a', els => els.map(e => ({ t: e.innerText, h: e.getAttribute('href') })));
  const hit = links.find(l => l.h && l.h.startsWith('/expense/') && l.t.toLowerCase().includes(descPart.toLowerCase()));
  return hit ? hit.h.split('/').pop() : null;
}
const money = (n) => Math.round(n * 100) / 100;
let base, qaEqualId, qaExactId, qaPctId;
const alice = await newPage();
// T1 invalid login
try {
  await alice.goto(B + '/login', { waitUntil: 'networkidle' });
  await alice.fill('input[type="email"]', 'alice@example.com');
  await alice.fill('input[type="password"]', 'wrongpass123');
  await alice.click('button[type="submit"]');
  await alice.waitForTimeout(2500);
  const t = await alice.innerText('body');
  log('T1', 'invalid login rejected', alice.url().includes('/login') && /invalid|incorrect|failed|error/i.test(t), `url=${alice.url()}`);
} catch(e) { log('T1', 'invalid login rejected', false, String(e).slice(0,200)); }
// T6 eye toggle (before valid login)
try {
  const pw = alice.locator('input[type="password"]').first();
  const eye = alice.locator('button[aria-label*="password" i], button[aria-label*="Show" i]').first();
  await pw.fill('secret123');
  await eye.click(); await alice.waitForTimeout(300);
  const t1 = await alice.locator('input').evaluateAll(els => els.map(e => e.type));
  await eye.click(); await alice.waitForTimeout(300);
  const t2 = await alice.locator('input').evaluateAll(els => els.map(e => e.type));
  log('T6', 'password eye toggle', t1.includes('text') && t2.includes('password'), `after1=${t1} after2=${t2}`);
} catch(e) { log('T6', 'password eye toggle', false, String(e).slice(0,200)); }
// T5 Google button (no keys)
try {
  await alice.goto(B + '/login', { waitUntil: 'networkidle' });
  await alice.click('button:has-text("Continue with Google")');
  await alice.waitForTimeout(4000);
  const t = await alice.innerText('body').catch(()=> '');
  const crashed = /Application error|Internal Server Error/i.test(t);
  log('T5', 'Google button without keys: honest error, no crash', !crashed, `url=${alice.url()} text=${t.replace(/\n+/g,' ').slice(0,180)}`);
} catch(e) { log('T5', 'Google button without keys', false, String(e).slice(0,200)); }
// T2 valid login + baseline
try {
  await login(alice, 'alice@example.com');
  base = await dashData(alice);
  log('T2', 'valid login + dashboard loads', base.total !== null, `total=${base.total} people=${JSON.stringify(base.people)}`);
} catch(e) { log('T2', 'valid login', false, String(e).slice(0,200)); }
// T3 session persistence
try {
  await alice.reload({ waitUntil: 'networkidle' });
  log('T3', 'session persists on reload', alice.url().includes('/dashboard'), alice.url());
} catch(e) { log('T3', 'session persistence', false, String(e).slice(0,150)); }
// T4 protected route logged out
try {
  const p2 = await newPage();
  await p2.goto(B + '/dashboard', { waitUntil: 'networkidle' });
  log('T4', 'logged-out /dashboard redirects to login', p2.url().includes('/login'), p2.url());
  await p2.context().close();
} catch(e) { log('T4', 'protected redirect', false, String(e).slice(0,150)); }
// T7 forgot password
try {
  const p3 = await newPage();
  await p3.goto(B + '/forgot-password', { waitUntil: 'networkidle' });
  await p3.fill('input[type="email"]', 'alice@example.com');
  await p3.click('button[type="submit"]');
  await p3.waitForTimeout(3000);
  const t = await p3.innerText('body');
  log('T7', 'forgot password degrades honestly (no crash)', !/Application error|Internal Server Error/i.test(t), t.replace(/\n+/g,' ').slice(0,220));
  await p3.goto(B + '/reset-password', { waitUntil: 'networkidle' });
  const t2 = await p3.innerText('body');
  log('T7b', 'reset-password page loads without crash', !/Application error/i.test(t2), t2.replace(/\n+/g,' ').slice(0,150));
  await p3.context().close();
} catch(e) { log('T7', 'forgot password', false, String(e).slice(0,200)); }
// T8 EQUAL expense $30 among 4 members
try {
  await addExpense(alice, { amount: '30.00', desc: 'QA-TEST Equal', splitBtn: 'Equally' });
  qaEqualId = await findExpenseId(alice, 'QA-TEST Equal');
  const d = await dashData(alice);
  const dTotal = money(d.total - base.total);
  const dBob = money((d.people.Bob?.amt ?? 0) - (base.people.Bob?.amt ?? 0));
  log('T8', 'add EQUAL $30: alice +22.50, bob owes +7.50', !!qaEqualId && dTotal === 22.5 && dBob === 7.5, `id=${qaEqualId} dTotal=${dTotal} dBob=${dBob}`);
  base = d;
} catch(e) { log('T8', 'add EQUAL expense', false, String(e).slice(0,250)); }
// T9 EXACT $10: bob 6, charlie 4
try {
  await addExpense(alice, { amount: '10.00', desc: 'QA-TEST Exact', splitBtn: 'Exact Amounts', fills: { Bob: '6', Charlie: '4', Alice: '0', 'Pritam Kumar': '0' } });
  qaExactId = await findExpenseId(alice, 'QA-TEST Exact');
  const d = await dashData(alice);
  const dTotal = money(d.total - base.total);
  const dBob = money((d.people.Bob?.amt ?? 0) - (base.people.Bob?.amt ?? 0));
  const dChar = money((d.people.Charlie?.amt ?? 0) - (base.people.Charlie?.amt ?? 0));
  log('T9', 'add EXACT $10 (bob6/charlie4): alice +10, bob +6, charlie +4', !!qaExactId && dTotal === 10 && dBob === 6 && dChar === 4, `id=${qaExactId} dTotal=${dTotal} dBob=${dBob} dChar=${dChar}`);
  base = d;
} catch(e) { log('T9', 'add EXACT expense', false, String(e).slice(0,250)); }
// T10 PERCENTAGE $20: alice50 bob30 charlie20 pritam0
try {
  await addExpense(alice, { amount: '20.00', desc: 'QA-TEST Pct', splitBtn: 'Percentages', fills: { Alice: '50', Bob: '30', Charlie: '20', 'Pritam Kumar': '0' } });
  qaPctId = await findExpenseId(alice, 'QA-TEST Pct');
  const d = await dashData(alice);
  const dTotal = money(d.total - base.total);
  const dBob = money((d.people.Bob?.amt ?? 0) - (base.people.Bob?.amt ?? 0));
  const dChar = money((d.people.Charlie?.amt ?? 0) - (base.people.Charlie?.amt ?? 0));
  log('T10', 'add PCT $20 (50/30/20/0): alice +10, bob +6, charlie +4', !!qaPctId && dTotal === 10 && dBob === 6 && dChar === 4, `id=${qaPctId} dTotal=${dTotal} dBob=${dBob} dChar=${dChar}`);
  base = d;
} catch(e) { log('T10', 'add PERCENTAGE expense', false, String(e).slice(0,250)); }
// T11 edit QA-TEST Equal 30 -> 60 (ratio preserved: 15 each)
try {
  await alice.goto(`${B}/expense/${qaEqualId}`, { waitUntil: 'networkidle' });
  await alice.waitForTimeout(700);
  await alice.locator('button:has(svg.lucide-square-pen), button:has(svg.lucide-edit-2), button:has(svg.lucide-pen)').first().click().catch(async () => {
    // fallback: click second icon button in header area
    await alice.locator('button').nth(1).click();
  });
  await alice.waitForTimeout(800);
  const amtInp = alice.locator('input').filter({ hasNot: alice.locator('[placeholder*="dispute"]') }).first();
  await amtInp.fill('60.00');
  await alice.click('button:has-text("Save")').catch(async () => { await alice.click('button:has-text("Update")'); });
  await alice.waitForTimeout(2000);
  const t = await alice.innerText('body');
  const d = await dashData(alice);
  const dTotal = money(d.total - base.total);
  log('T11', 'edit EQUAL 30->60: alice +22.50 more, detail shows $15.00 splits', dTotal === 22.5 && t.includes('$15.00'), `dTotal=${dTotal} detailHas15=${t.includes('$15.00')}`);
  base = d;
} catch(e) { log('T11', 'edit expense', false, String(e).slice(0,250)); }
// T12 comment
try {
  await alice.goto(`${B}/expense/${qaEqualId}`, { waitUntil: 'networkidle' });
  await alice.getByPlaceholder(/dispute or message/i).fill('QA comment test');
  await alice.click('button:text-is("Send")');
  await alice.waitForTimeout(1800);
  const t = await alice.innerText('body');
  log('T12', 'comment posts and shows', t.includes('QA comment test'), '');
} catch(e) { log('T12', 'comment', false, String(e).slice(0,200)); }
// T13 bob cannot delete alice's expense
let bob;
try {
  bob = await newPage();
  await login(bob, 'bob@example.com');
  await bob.goto(`${B}/expense/${qaEqualId}`, { waitUntil: 'networkidle' });
  await bob.waitForTimeout(700);
  const trashCount = await bob.locator('button:has(svg.lucide-trash-2)').count();
  let blocked = trashCount === 0;
  if (trashCount > 0) {
    await bob.locator('button:has(svg.lucide-trash-2)').first().click();
    await bob.waitForTimeout(600);
    const confirm = bob.locator('button:has-text("Delete")').last();
    if (await confirm.count()) await confirm.click();
    await bob.waitForTimeout(1800);
    await bob.goto(`${B}/expense/${qaEqualId}`, { waitUntil: 'networkidle' });
    const t = await bob.innerText('body');
    blocked = t.includes('QA-TEST Equal'); // still exists => delete was blocked/failed
  }
  log('T13', 'non-creator non-admin (bob) cannot delete alice expense', blocked, `trashBtns=${trashCount}`);
} catch(e) { log('T13', 'delete permission', false, String(e).slice(0,250)); }
// T14 settle: bob pays alice $5; overpayment guard
try {
  await bob.goto(B + '/settle', { waitUntil: 'networkidle' });
  await bob.waitForTimeout(700);
  await bob.click('button:has-text("Select roommate")');
  await bob.waitForTimeout(600);
  await bob.locator('text=Alice').last().click();
  await bob.waitForTimeout(400);
  await bob.fill('input[type="number"]', '5');
  await bob.click('button:has-text("Record Manual Cash Payment")');
  await bob.waitForTimeout(2200);
  const d = await dashData(alice);
  const dBob = money((d.people.Bob?.amt ?? 0) - (base.people.Bob?.amt ?? 0));
  const dTotal = money(d.total - base.total);
  log('T14', 'settle bob->alice $5: bob owes -5, alice total -5', dBob === -5 && dTotal === -5, `dBob=${dBob} dTotal=${dTotal}`);
  base = d;
  // overpayment
  await bob.goto(B + '/settle', { waitUntil: 'networkidle' });
  await bob.waitForTimeout(700);
  await bob.click('button:has-text("Select roommate")');
  await bob.waitForTimeout(600);
  await bob.locator('text=Alice').last().click();
  await bob.waitForTimeout(400);
  await bob.fill('input[type="number"]', '999999');
  await bob.click('button:has-text("Record Manual Cash Payment")');
  await bob.waitForTimeout(2200);
  const d2 = await dashData(alice);
  log('T14b', 'overpayment $999999 blocked (no balance change)', money(d2.total - base.total) === 0, `dTotal=${money(d2.total - base.total)}`);
  base = d2;
} catch(e) { log('T14', 'settle flow', false, String(e).slice(0,250)); }
// T19 notifications bell
try {
  await alice.goto(B + '/dashboard', { waitUntil: 'networkidle' });
  const bell = alice.locator('button:has(svg.lucide-bell)').first();
  await bell.click();
  await alice.waitForTimeout(900);
  const t = await alice.innerText('body');
  log('T19', 'notifications bell opens panel', /notification|alert|no new/i.test(t), t.replace(/\n+/g,' ').slice(0,200));
} catch(e) { log('T19', 'notifications bell', false, String(e).slice(0,200)); }
// T17 profile edit name and back
try {
  await alice.goto(B + '/profile/account', { waitUntil: 'networkidle' });
  const nameInp = alice.locator('input[type="text"]').first();
  await nameInp.fill('Alice QA');
  await alice.click('button:has-text("Save Changes")');
  await alice.waitForTimeout(1800);
  await alice.goto(B + '/profile', { waitUntil: 'networkidle' });
  let t = await alice.innerText('body');
  const changed = t.includes('Alice QA');
  await alice.goto(B + '/profile/account', { waitUntil: 'networkidle' });
  await alice.locator('input[type="text"]').first().fill('Alice');
  await alice.click('button:has-text("Save Changes")');
  await alice.waitForTimeout(1800);
  log('T17', 'profile name edit saves (and restored)', changed, '');
} catch(e) { log('T17', 'profile edit', false, String(e).slice(0,200)); }
// T18 change password and back
try {
  await alice.goto(B + '/profile/security', { waitUntil: 'networkidle' });
  const pws = alice.locator('input[type="password"]');
  await pws.nth(0).fill('password'); await pws.nth(1).fill('password2'); await pws.nth(2).fill('password2');
  await alice.click('button:has-text("Update Password")');
  await alice.waitForTimeout(2000);
  const p4 = await newPage();
  await login(p4, 'alice@example.com', 'password2');
  const okNew = p4.url().includes('/dashboard');
  await p4.goto(B + '/profile/security', { waitUntil: 'networkidle' });
  const pws2 = p4.locator('input[type="password"]');
  await pws2.nth(0).fill('password2'); await pws2.nth(1).fill('password'); await pws2.nth(2).fill('password');
  await p4.click('button:has-text("Update Password")');
  await p4.waitForTimeout(2000);
  await p4.context().close();
  log('T18', 'change password works + restored to original', okNew, '');
} catch(e) { log('T18', 'change password', false, String(e).slice(0,250)); }
// T21 security: no bcrypt hashes in dashboard payload; unauth paypal 401; auth paypal honest 501
try {
  const html = await alice.content();
  const hashLeak = /\$2[aby]\$\d{2}\$/.test(html);
  log('T21a', 'no password hashes in dashboard payload', !hashLeak, '');
  const r1 = await fetch(B + '/api/paypal/create-order', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ apartmentId: 'a1', plan: 'PRO' }) });
  log('T21b', 'unauthenticated PayPal create-order rejected', r1.status === 401 || r1.status === 403, `status=${r1.status}`);
  const cookies = await alice.context().cookies();
  const cookieHdr = cookies.map(c => `${c.name}=${c.value}`).join('; ');
  const r2 = await fetch(B + '/api/paypal/create-order', { method: 'POST', headers: { 'Content-Type': 'application/json', Cookie: cookieHdr }, body: JSON.stringify({ apartmentId: 'a1', plan: 'PRO' }) });
  const body2 = await r2.text();
  log('T21c', 'authenticated PayPal create-order honest unconfigured (no fake success)', r2.status === 501 || /not configured/i.test(body2), `status=${r2.status} body=${body2.slice(0,150)}`);
} catch(e) { log('T21', 'security checks', false, String(e).slice(0,250)); }
// T22 logout
try {
  await alice.goto(B + '/dashboard', { waitUntil: 'networkidle' });
  await alice.click('button:has-text("EXIT")').catch(async () => { await alice.locator('text=EXIT').first().click(); });
  await alice.waitForTimeout(2000);
  await alice.goto(B + '/dashboard', { waitUntil: 'networkidle' });
  log('T22', 'logout then /dashboard redirects to login', alice.url().includes('/login'), alice.url());
} catch(e) { log('T22', 'logout', false, String(e).slice(0,200)); }
fs.writeFileSync('qa-2026-12-04/flow-results.json', JSON.stringify({ results, ids: { qaEqualId, qaExactId, qaPctId } }, null, 2));
console.log('DONE', results.filter(r=>r.pass).length + '/' + results.length + ' passed');
await browser.close();
