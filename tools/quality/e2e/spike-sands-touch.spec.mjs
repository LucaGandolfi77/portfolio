import { expect, test } from '@playwright/test';

const APP = '/games/spike-sands/';
test.use({ video: 'off', hasTouch: true, isMobile: true, viewport: { width: 390, height: 664 } });

let errors;
test.beforeEach(async ({ page }) => {
  errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
});
test.afterEach(() => expect(errors).toEqual([]));

const startDrill = async (page) => {
  await page.goto(APP); await page.waitForSelector('body[data-ready]');
  await page.tap('#btn-drill'); await page.tap('#btn-go');
  await page.waitForFunction(() => window.__spikeSands.state.running, null, { timeout: 40000 });
};

test('the court layer receives touches (not disabled by aria-hidden + a11y.css)', async ({ page }) => {
  await startDrill(page);
  const r = await page.evaluate(() => {
    const el = document.getElementById('court-touch');
    const hit = document.elementFromPoint(innerWidth / 2, innerHeight / 2);
    return { pe: getComputedStyle(el).pointerEvents, hit: hit && hit.id, aria: el.getAttribute('aria-hidden') };
  });
  expect(r.pe).not.toBe('none');
  expect(r.hit).toBe('court-touch');
  expect(r.aria).toBeNull();
});

test('a real tap during the dig drill is registered', async ({ page }) => {
  test.setTimeout(90000);
  await startDrill(page);
  await page.waitForFunction(() => { const s = window.__spikeSands.state; return s.stage === 'flight' && s.clock > s.tc - 0.3; }, null, { timeout: 30000, polling: 'raf' });
  await page.touchscreen.tap(195, 400);
  await page.waitForFunction(() => window.__spikeSands.state.results.length >= 1, null, { timeout: 30000 });
  expect((await page.evaluate(() => window.__spikeSands.state.lastDig)).tapped).toBe(true);
});
