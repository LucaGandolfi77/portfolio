/* Automated browser run: opens the game on desktop and phone viewports, plays every case start to
   finish through the real UI, and fails on any console error. Needs Playwright and a static server:
     python3 -m http.server 8765 --bind 127.0.0.1   (from the repo root)
     PLAYWRIGHT=/path/to/node_modules/playwright node games/csi-milano/tools/playthrough.mjs [--shots DIR] [--quality 2d|auto] */
import path from 'node:path';
const PW = process.env.PLAYWRIGHT || path.resolve('tools/quality/node_modules/playwright/index.mjs');
const { chromium } = await import(PW.endsWith('.mjs') ? PW : path.join(PW, 'index.mjs'));
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const BASE = arg('--url', 'http://127.0.0.1:8765/games/csi-milano/');
const SHOTS = arg('--shots', null);
const QUALITY = arg('--quality', 'auto');
const ONLY = arg('--case', null);
const VIEWPORTS = [['desktop', { width: 1280, height: 800 }, false], ['phone', { width: 390, height: 844 }, true]].filter(([n]) => !arg('--vp') || arg('--vp') === n);

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
let failed = 0;
for (const [name, viewport, mobile] of VIEWPORTS) {
  const ctx = await browser.newContext({ viewport, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: mobile ? 2 : 1 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.addInitScript((q) => { localStorage.setItem('csi-milano.nebbia.v1', JSON.stringify({ v: 1, settings: { lang: 'it', difficulty: 'normal', quality: q, music: 0, sfx: 0 }, cases: {}, current: null, tutorialSeen: {} })); }, QUALITY);
  await page.goto(BASE, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__nr);
  const ids = await page.evaluate(async () => (await import('./js/cases/index.js')).CASES.map((c) => c.id));
  for (const id of ids) {
    if (ONLY && id !== ONLY) continue;
    const t0 = Date.now();
    page.evaluate((x) => window.__nr.startCase(x), id);
    await page.waitForFunction(() => !document.querySelector('#dialogue').classList.contains('hidden') || window.__nr.state, null, { timeout: 60000 });
    await page.waitForTimeout(1500);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}-${id}-1-intro.png` });
    for (let i = 0; i < 30; i++) { if (await page.locator('#dialogue.hidden').count()) break; await page.click('#dialogue'); await page.waitForTimeout(60); }
    await page.waitForTimeout(800);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}-${id}-2-scene.png` });
    const status = await page.evaluate(() => window.__nr.autoplay());
    const render = await page.evaluate(() => window.__nr.render);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}-${id}-3-closed.png` });
    console.log(`${name} ${id}: ${status} (${render}) in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
    if (status !== 'solved') failed++;
    await page.click('[data-files]').catch(() => {});
  }
  if (errors.length) { failed++; console.log(`${name} console errors:\n  ` + errors.join('\n  ')); }
  await ctx.close();
}
await browser.close();
process.exit(failed ? 1 : 0);
