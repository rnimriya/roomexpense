import { chromium } from 'playwright-core';
const exe = process.env.HOME + '/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell';
const browser = await chromium.launch({ executablePath: exe, args: ['--no-sandbox'] });
const ctx = await browser.newContext({ proxy: { server: 'http://127.0.0.1:18080' } });
const page = await ctx.newPage();
await page.goto('https://roomexpense-seven.vercel.app/settle', { waitUntil: 'networkidle' });
await page.waitForTimeout(1500);
const info = await page.evaluate(async () => {
  await document.fonts.ready;
  const loaded = [...document.fonts].map(f => `${f.family} ${f.weight} ${f.status}`);
  const c = document.createElement('canvas').getContext('2d');
  const measure = (font, txt) => { c.font = font; return Math.round(c.measureText(txt).width * 100) / 100; };
  const out = { loaded: loaded.slice(0, 12) };
  for (const w of [400, 500, 700, 800]) {
    out['w' + w] = {
      withSpaces: measure(`${w} 20px Manrope`, 'You do not owe anyone'),
      noSpaces: measure(`${w} 20px Manrope`, 'Youdonotoweanyone'),
      spaceOnly: measure(`${w} 20px Manrope`, ' '),
    };
  }
  const el = document.querySelector('p');
  if (el) { const cs = getComputedStyle(el); out.sampleP = { fontFamily: cs.fontFamily, fontWeight: cs.fontWeight, letterSpacing: cs.letterSpacing, wordSpacing: cs.wordSpacing }; }
  return out;
});
console.log(JSON.stringify(info, null, 1));
await browser.close();
