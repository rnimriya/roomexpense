import { chromium } from 'playwright-core';
import fs from 'fs';
const exe = process.env.HOME + '/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell';
const B = 'https://roomexpense-seven.vercel.app';
const OUT = process.env.HOME + '/workspace/roomexpense/audit-2026-12-04/shots';
fs.mkdirSync(OUT, { recursive: true });
const proxy = { server: 'http://127.0.0.1:18080' };
const browser = await chromium.launch({ executablePath: exe, args: ['--no-sandbox'] });
const results = { pages: [], responsive: [], axe: [], errors: [] };

async function login(ctx) {
  const page = await ctx.newPage();
  await page.goto(B + '/login', { waitUntil: 'networkidle', timeout: 60000 });
  await page.fill('input[type="email"]', 'alice@example.com');
  await page.fill('input[type="password"]', 'password');
  await page.click('button[type="submit"]');
  await page.waitForURL('**/dashboard', { timeout: 30000 });
  await page.waitForTimeout(800);
  return page;
}

async function auditPage(page, name) {
  return await page.evaluate(() => {
    const imgs = [...document.querySelectorAll('img')].map(i => ({ src: (i.getAttribute('src')||'').slice(0,80), alt: i.getAttribute('alt'), broken: i.complete && i.naturalWidth === 0 }));
    const smallTargets = [...document.querySelectorAll('button, a, [role="button"], input[type="checkbox"], input[type="radio"]')]
      .map(el => { const r = el.getBoundingClientRect(); return { tag: el.tagName, label: (el.getAttribute('aria-label') || el.textContent || '').trim().slice(0,30), w: Math.round(r.width), h: Math.round(r.height) }; })
      .filter(t => (t.h > 0 && t.h < 44) || (t.w > 0 && t.w < 44));
    return {
      url: location.pathname,
      title: document.title,
      hScroll: document.documentElement.scrollWidth > window.innerWidth + 1,
      docW: document.documentElement.scrollWidth, winW: window.innerWidth,
      brokenImgs: imgs.filter(i => i.broken),
      imgCount: imgs.length,
      smallTargets: smallTargets.slice(0, 12),
      smallTargetCount: smallTargets.length,
    };
  }).catch(e => ({ error: String(e).slice(0,150) }));
}

// ---- PART A: 390px dark, all screens ----
const appPages = [
  ['dashboard', '/dashboard'], ['activity', '/activity'], ['roommates', '/roommates'],
  ['settle', '/settle'], ['expense-new', '/expense/new'], ['profile', '/profile'],
  ['profile-account', '/profile/account'], ['profile-help', '/profile/help'],
  ['profile-notifications', '/profile/notifications'], ['profile-security', '/profile/security'],
  ['apartment-new', '/apartment/new'], ['grocery', '/grocery'], ['rent', '/rent'],
  ['reports', '/reports'], ['import', '/import'], ['billing-success', '/billing/success'],
];
const pubPages = [
  ['login', '/login'], ['register', '/register'], ['forgot-password', '/forgot-password'],
  ['reset-password', '/reset-password'], ['invite', '/invite/invite-token-123'],
  ['privacy', '/privacy'], ['terms', '/terms'], ['splitwise-alternative', '/splitwise-alternative'],
  ['tool-rent-split', '/tools/rent-split-calculator'], ['tool-bill-split', '/tools/bill-split-calculator'],
  ['not-found', '/this-page-does-not-exist-xyz'],
];
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, proxy });
  const page = await login(ctx);
  const href = await page.getAttribute('a[href^="/expense/"]:not([href="/expense/new"])', 'href').catch(() => null);
  const pages = [...appPages];
  if (href) pages.push(['expense-detail', href]);
  for (const [name, url] of pages) {
    const errs = [];
    const onErr = m => { if (m.type() === 'error') errs.push(m.text().slice(0,150)); };
    page.on('console', onErr);
    try {
      await page.goto(B + url, { waitUntil: 'networkidle', timeout: 60000 });
      await page.waitForTimeout(900);
      await page.screenshot({ path: `${OUT}/${name}-390-dark.png`, fullPage: true });
      const a = await auditPage(page, name);
      results.pages.push({ name, url, theme: 'dark', width: 390, ...a, consoleErrors: errs.slice(0,5) });
      console.log('shot', name, 'dark 390', a.hScroll ? 'HSCROLL!' : 'ok');
    } catch (e) { results.errors.push({ name, error: String(e).slice(0,200) }); console.log('FAIL', name, String(e).slice(0,120)); }
    page.off('console', onErr);
  }
  await ctx.storageState({ path: '/tmp/audit-state.json' });
  await ctx.close();
}
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, proxy });
  const page = await ctx.newPage();
  for (const [name, url] of pubPages) {
    const errs = [];
    const onErr = m => { if (m.type() === 'error') errs.push(m.text().slice(0,150)); };
    page.on('console', onErr);
    try {
      await page.goto(B + url, { waitUntil: 'networkidle', timeout: 60000 });
      await page.waitForTimeout(900);
      await page.screenshot({ path: `${OUT}/${name}-390-dark.png`, fullPage: true });
      const a = await auditPage(page, name);
      results.pages.push({ name, url, theme: 'dark', width: 390, ...a, consoleErrors: errs.slice(0,5) });
      console.log('shot', name, 'dark 390', a.hScroll ? 'HSCROLL!' : 'ok');
    } catch (e) { results.errors.push({ name, error: String(e).slice(0,200) }); console.log('FAIL', name, String(e).slice(0,120)); }
    page.off('console', onErr);
  }
  await ctx.close();
}
// ---- PART B: light spot-checks ----
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, proxy, storageState: '/tmp/audit-state.json' });
  const page = await ctx.newPage();
  await page.addInitScript(() => { try { localStorage.setItem('rentify-theme', 'light'); } catch(e){} });
  for (const [name, url] of [['dashboard','/dashboard'],['activity','/activity'],['profile','/profile']]) {
    try {
      await page.goto(B + url, { waitUntil: 'networkidle', timeout: 60000 });
      await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'light'));
      await page.waitForTimeout(900);
      await page.screenshot({ path: `${OUT}/${name}-390-light.png`, fullPage: true });
      console.log('shot', name, 'light 390');
    } catch (e) { console.log('FAIL light', name, String(e).slice(0,120)); }
  }
  await ctx.close();
  const pctx = await browser.newContext({ viewport: { width: 390, height: 844 }, proxy });
  const ppage = await pctx.newPage();
  await ppage.addInitScript(() => { try { localStorage.setItem('rentify-theme', 'light'); } catch(e){} });
  await ppage.goto(B + '/login', { waitUntil: 'networkidle', timeout: 60000 });
  await ppage.evaluate(() => document.documentElement.setAttribute('data-theme', 'light'));
  await ppage.waitForTimeout(900);
  await ppage.screenshot({ path: `${OUT}/login-390-light.png`, fullPage: true });
  console.log('shot login light 390');
  await pctx.close();
}
// ---- PART C: responsive widths ----
const widths = [320, 360, 375, 390, 414, 430, 768, 820, 1024, 1280, 1366, 1440, 1920];
async function responsiveCheck(page, name, url, w) {
  await page.setViewportSize({ width: w, height: 900 });
  await page.goto(B + url, { waitUntil: 'networkidle', timeout: 60000 }).catch(()=>{});
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${OUT}/resp-${name}-${w}.png` });
  const m = await page.evaluate(() => {
    const nav = document.querySelector('div.fixed.bottom-3');
    let navInfo = null;
    if (nav) { const r = nav.getBoundingClientRect(); navInfo = { w: Math.round(r.width), h: Math.round(r.height), bottomGap: Math.round(window.innerHeight - r.bottom) }; }
    return { hScroll: document.documentElement.scrollWidth > window.innerWidth + 1, docW: document.documentElement.scrollWidth, winW: window.innerWidth, navInfo };
  }).catch(() => ({}));
  results.responsive.push({ name, width: w, ...m });
  console.log('resp', name, w, m.hScroll ? 'HSCROLL!' : 'ok');
}
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 900 }, proxy, storageState: '/tmp/audit-state.json' });
  const page = await ctx.newPage();
  for (const w of widths) await responsiveCheck(page, 'dashboard', '/dashboard', w);
  for (const w of [320, 768, 1920]) {
    await responsiveCheck(page, 'activity', '/activity', w);
    await responsiveCheck(page, 'expense-new', '/expense/new', w);
    await responsiveCheck(page, 'profile', '/profile', w);
  }
  await ctx.close();
  const pctx = await browser.newContext({ viewport: { width: 390, height: 900 }, proxy });
  const ppage = await pctx.newPage();
  for (const w of widths) await responsiveCheck(ppage, 'login', '/login', w);
  await pctx.close();
}
// ---- PART D: axe-core ----
const axeSrc = fs.readFileSync(process.env.HOME + '/workspace/roomexpense/node_modules/axe-core/axe.min.js', 'utf8');
async function runAxe(page, name) {
  await page.addScriptTag({ content: axeSrc });
  const res = await page.evaluate(async () => {
    const r = await window.axe.run(document, { resultTypes: ['violations'] });
    return r.violations.map(v => ({ id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.length, sample: v.nodes.slice(0,2).map(n => n.target.join(' ')) }));
  });
  results.axe.push({ name, violations: res });
  console.log('axe', name, res.length, 'violation types');
}
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, proxy, storageState: '/tmp/audit-state.json' });
  const page = await ctx.newPage();
  await page.goto(B + '/dashboard', { waitUntil: 'networkidle', timeout: 60000 });
  await page.waitForTimeout(800);
  await runAxe(page, 'dashboard-dark-390').catch(e => console.log('axe fail dash', String(e).slice(0,150)));
  await ctx.close();
  const pctx = await browser.newContext({ viewport: { width: 390, height: 844 }, proxy });
  const ppage = await pctx.newPage();
  await ppage.goto(B + '/login', { waitUntil: 'networkidle', timeout: 60000 });
  await ppage.waitForTimeout(800);
  await runAxe(ppage, 'login-dark-390').catch(e => console.log('axe fail login', String(e).slice(0,150)));
  await ppage.goto(B + '/tools/rent-split-calculator', { waitUntil: 'networkidle', timeout: 60000 });
  await ppage.waitForTimeout(800);
  await runAxe(ppage, 'tool-rent-dark-390').catch(e => console.log('axe fail tool', String(e).slice(0,150)));
  await pctx.close();
}
fs.writeFileSync(process.env.HOME + '/workspace/roomexpense/audit-2026-12-04/shots/audit-results.json', JSON.stringify(results, null, 2));
await browser.close();
console.log('DONE');
