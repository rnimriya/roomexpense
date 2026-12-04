import { chromium } from 'playwright-core';
import fs from 'fs';
const exe = process.env.HOME + '/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell';
const B = 'https://roomexpense-seven.vercel.app';
const browser = await chromium.launch({ executablePath: exe, args: ['--no-sandbox'] });
const results = [];
function log(id, name, pass, detail = '') { results.push({ id, name, pass, detail }); console.log(`${pass ? 'PASS' : 'FAIL'} [${id}] ${name} ${detail}`); }
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, proxy: { server: 'http://127.0.0.1:18080' } });
const page = await ctx.newPage();
try {
  await page.goto(B + '/login', { waitUntil: 'networkidle' });
  await page.fill('input[type="email"]', 'bob@example.com');
  await page.fill('input[type="password"]', 'password');
  await page.click('button[type="submit"]');
  await page.waitForURL('**/dashboard', { timeout: 25000 });
  await page.goto(B + '/roommates', { waitUntil: 'networkidle' }); await page.waitForTimeout(800);
  const sel = page.locator('select[aria-label="Switch apartment"]');
  const opts = await sel.locator('option').allInnerTexts();
  const qaOpt = opts.find(o => o.includes('QA-TEST'));
  await sel.selectOption({ label: qaOpt }); await page.waitForTimeout(2500);
  await page.goto(B + '/roommates', { waitUntil: 'networkidle' }); await page.waitForTimeout(800);
  await page.locator('button:has-text("Create New")').click(); await page.waitForTimeout(1000);
  await page.getByPlaceholder('Sarah', { exact: true }).fill('QA Phantom');
  await page.getByPlaceholder('sarah@example.com', { exact: true }).fill('qa-phantom@example.com');
  await page.locator('button:has-text("Add Roommate")').click(); await page.waitForTimeout(3000);
  const t = await page.innerText('body');
  await page.screenshot({ path: 'shots/after-paywall.png' });
  const paywall = /upgrade|basic|pro|subscription|paypal/i.test(t);
  log('R14', 'Paywall modal on FREE limit (QA apt)', paywall, t.slice(0, 200).replace(/\n+/g, ' | '));
  // switch back
  await page.goto(B + '/roommates', { waitUntil: 'networkidle' }); await page.waitForTimeout(800);
  const sel2 = page.locator('select[aria-label="Switch apartment"]');
  const opts2 = await sel2.locator('option').allInnerTexts();
  const home = opts2.find(o => !o.includes('QA-TEST'));
  await sel2.selectOption({ label: home }); await page.waitForTimeout(2000);
  fs.writeFileSync('retest3-results.json', JSON.stringify({ results }, null, 2));
} catch (e) {
  console.log('FATAL', e.message);
  fs.writeFileSync('retest3-results.json', JSON.stringify({ results, fatal: e.message }, null, 2));
}
await browser.close();
