import { chromium } from 'playwright-core';
import fs from 'fs';
const exe = process.env.HOME + '/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell';
const B = 'https://roomexpense-seven.vercel.app';
const browser = await chromium.launch({ executablePath: exe, args: ['--no-sandbox'] });
const results = [];
function log(id, name, pass, detail = '') { results.push({ id, name, pass, detail }); console.log(`${pass ? 'PASS' : 'FAIL'} [${id}] ${name} ${detail}`); }
const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 }, proxy: { server: 'http://127.0.0.1:18080' } });
const page = await ctx.newPage();
try {
  await page.goto(B + '/login', { waitUntil: 'networkidle' });
  await page.fill('input[type="email"]', 'alice@example.com');
  await page.fill('input[type="password"]', 'password');
  await page.click('button[type="submit"]');
  await page.waitForURL('**/dashboard', { timeout: 25000 });
  await page.goto(B + '/roommates', { waitUntil: 'networkidle' }); await page.waitForTimeout(1000);
  await page.locator('button:has-text("Create New")').click(); await page.waitForTimeout(1000);
  await page.getByPlaceholder('Sarah', { exact: true }).fill('QA Invite');
  await page.getByPlaceholder('sarah@example.com', { exact: true }).fill('qa-invite@example.com');
  await page.locator('button:has-text("Add Roommate")').click(); await page.waitForTimeout(3000);
  await page.goto(B + '/roommates', { waitUntil: 'networkidle' }); await page.waitForTimeout(1000);
  const t = await page.innerText('body');
  await page.screenshot({ path: 'shots/after-phantom-added.png' });
  log('P1', 'Phantom QA Invite added + PHANTOM badge', t.includes('QA Invite') && t.includes('PHANTOM'), '');
  // remove
  const row = page.locator('div').filter({ hasText: 'QA Invite' }).last();
  const rm = row.locator('button:has(svg.lucide-trash-2)').first();
  if (await rm.count()) {
    await rm.click(); await page.waitForTimeout(1200);
    const conf = page.locator('button:has-text("Remove"), button:has-text("Confirm"), button:has-text("Yes"), button:has-text("Delete")').last();
    if (await conf.count()) { await conf.click(); await page.waitForTimeout(2500); }
    await page.goto(B + '/roommates', { waitUntil: 'networkidle' }); await page.waitForTimeout(800);
    const t2 = await page.innerText('body');
    log('P2', 'QA Invite removed', !t2.includes('QA Invite'), '');
  } else log('P2', 'QA Invite removed', false, 'remove btn not found');
  fs.writeFileSync('retest6-results.json', JSON.stringify({ results }, null, 2));
} catch (e) {
  console.log('FATAL', e.message);
  fs.writeFileSync('retest6-results.json', JSON.stringify({ results, fatal: e.message }, null, 2));
}
await browser.close();
