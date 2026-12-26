/* TEMPORARY: why does "Cucina ancora" ignore a tap on the Linux runners? To be removed before the PR is ready. */
import { test } from '@playwright/test';
const APP = '/games/anolini/';
test.use({ hasTouch: true, viewport: { width: 390, height: 844 }, video: 'off', trace: 'off', serviceWorkers: 'block' });
/* swipe: fast = the finger leaves at full speed; rest = it stops for 200 ms first. gap = pause between swipe and tap. */
for (const swipe of ['fast', 'rest']) for (const gap of [0, 100, 300, 700]) for (const n of [1, 2]) test(`${swipe} gap ${gap} #${n}`, async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('casa-anolini-v1', '{"step":4,"moves":[],"sound":true}'); window.__ev = [];
    for (const k of ['pointerdown', 'pointerup', 'pointercancel', 'touchstart', 'touchend', 'touchcancel', 'click', 'contextmenu']) addEventListener(k, (e) => window.__ev.push(`${k}@${Math.round(performance.now())}:${e.target.id || e.target.tagName}`), true);
  });
  await page.goto(APP);
  const cdp = await page.context().newCDPSession(page), r = await page.locator('#scene').boundingBox();
  const send = (type, p) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [{ x: r.x + r.width * p[0] / 100, y: r.y + r.height * p[1] / 100 }] : [] });
  const drag = async (pts, rest) => { for (const [i, p] of pts.entries()) await send(i ? 'touchMove' : 'touchStart', p); if (rest) { await page.waitForTimeout(200); await send('touchMove', [pts.at(-1)[0] + 0.3, pts.at(-1)[1]]); } await send('touchEnd'); };
  await drag([[50, 83], [50, 60], [50, 40]]);
  await page.waitForFunction(() => parseFloat(document.querySelector('#needle')?.style.left) > 65);
  await drag([[50, 54], [50, 42], [50, 25]], swipe === 'rest');
  if (gap) await page.waitForTimeout(gap);
  await page.evaluate(() => window.__ev.push('TAP')); await page.locator('#action').tap(); await page.waitForTimeout(800);
  console.log('DIAG', swipe, gap, (await page.locator('#action').textContent()).trim(), '|', (await page.evaluate(() => window.__ev.slice(window.__ev.indexOf('TAP') - 3))).join(' '));
});
