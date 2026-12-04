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
async function totalBalance(page) {
  await page.goto(B + '/dashboard', { waitUntil: 'networkidle' });
  await page.waitForTimeout(600);
  const t = await page.innerText('body');
  const m = t.match(/TOTAL BALANCE\s*\n+\s*(-?\$[\d,]+\.\d{2})/);
  return m ? parseFloat(m[1].replace(/[$,]/g, '')) : null;
}
async function deleteExpense(page, id, label) {
  await page.goto(B + '/expense/' + id, { waitUntil: 'networkidle' });
  await page.waitForTimeout(800);
  const before = await page.innerText('body');
  if (!before.includes(label)) { log('DEL', label, false, 'not found on detail page'); return; }
  const trash = page.locator('button:has(svg.lucide-trash-2), button[aria-label*="elete" i], button:has-text("Delete")').first();
  if (!(await trash.count())) { log('DEL', label, false, 'no delete button'); return; }
  await trash.click(); await page.waitForTimeout(1000);
  const confirm = page.locator('button:has-text("Delete"), button:has-text("Confirm"), button:has-text("Yes")').last();
  if (await confirm.count()) { await confirm.click(); await page.waitForTimeout(2500); }
  await page.goto(B + '/activity', { waitUntil: 'networkidle' }); await page.waitForTimeout(600);
  const t = await page.innerText('body');
  log('DEL', label, !t.includes(label), `url=${page.url()}`);
}
try {
  const ap = await newPage();
  await login(ap, 'alice@example.com');
  await deleteExpense(ap, 'cmx7x4xzx000008l5guo2oam4', 'QA-TEST Equal');
  await deleteExpense(ap, 'cmx7xvg4m000008jvpjvgy9hu', 'QA-TEST Percent');
  await deleteExpense(ap, 'cmx7xxqnx000008jsdhit1ro4', 'QA-TEST Exact2');
  await deleteExpense(ap, 'cmx7xy4w7000808jv8lz4cloy', 'QA-TEST Percent2');
  const aliceFinal = await totalBalance(ap);
  log('C1', 'Alice total back to baseline-0.01', Math.abs(aliceFinal - 4903.36) < 0.005, `final=${aliceFinal} expect=4903.36`);

  const bp = await newPage();
  await login(bp, 'bob@example.com');
  await bp.goto(B + '/roommates', { waitUntil: 'networkidle' }); await bp.waitForTimeout(800);
  const sel = bp.locator('select[aria-label="Switch apartment"]');
  const opts = await sel.locator('option').allInnerTexts();
  const qaOpt = opts.find(o => o.includes('QA-TEST'));
  await sel.selectOption({ label: qaOpt }); await bp.waitForTimeout(2500);
  await deleteExpense(bp, 'cmx7xz883000008l5mfflxsn7', 'QA-TEST IDOR');
  await bp.goto(B + '/roommates', { waitUntil: 'networkidle' }); await bp.waitForTimeout(800);
  const sel2 = bp.locator('select[aria-label="Switch apartment"]');
  const opts2 = await sel2.locator('option').allInnerTexts();
  const home = opts2.find(o => !o.includes('QA-TEST'));
  await sel2.selectOption({ label: home }); await bp.waitForTimeout(2000);
  const bobFinal = await totalBalance(bp);
  log('C2', 'Bob back home, total consistent', Math.abs(bobFinal - (-3148.86)) < 0.005, `final=${bobFinal} expect=-3148.86`);
  fs.writeFileSync('cleanup-results.json', JSON.stringify({ results }, null, 2));
} catch (e) {
  console.log('FATAL', e.message);
  fs.writeFileSync('cleanup-results.json', JSON.stringify({ results, fatal: e.message }, null, 2));
}
await browser.close();
