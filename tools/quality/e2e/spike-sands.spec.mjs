import { expect, test } from '@playwright/test';

const APP = '/games/spike-sands/';
test.use({ video: 'off', viewport: { width: 780, height: 390 } });

let errors;
const boot = async (page, q = '') => { await page.goto(APP + q); await page.waitForSelector('body[data-ready]'); };
test.beforeEach(async ({ page }) => {
  errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
});
test.afterEach(() => expect(errors).toEqual([]));

const S = (page) => page.evaluate(() => window.__spikeSands.state);
const start = async (page) => { await page.click('#btn-drill'); await page.click('#btn-go'); await page.waitForFunction(() => window.__spikeSands.state.running, null, { timeout: 30000 }); };

test('title, language, settings remembered after a reload', async ({ page }) => {
  await boot(page);
  await expect(page.locator('h1')).toHaveText('Spike Sands');
  await page.click('#btn-lang'); await expect(page.locator('#btn-drill')).toHaveText('Allenamento bagher');
  await page.click('#btn-settings'); await page.click('#set-reduce'); await expect(page.locator('#set-reduce')).toHaveAttribute('aria-pressed', 'true');
  await page.click('#set-quality'); await expect(page.locator('#qual')).toHaveText('Bassa');
  await page.reload(); await page.waitForSelector('body[data-ready]');
  await expect(page.locator('#btn-drill')).toHaveText('Allenamento bagher'); await expect(page.locator('body')).toHaveClass(/reduce/);
  await page.click('#btn-settings'); await expect(page.locator('#qual')).toHaveText('Bassa');
});

test('athlete choice: locked athletes cannot be picked, the choice is remembered', async ({ page }) => {
  await boot(page);
  await page.click('#btn-drill');
  await expect(page.locator('#roster .who')).toHaveCount(6); await expect(page.locator('#roster .who[disabled]')).toHaveCount(4);
  await page.locator('#roster .who', { hasText: 'Noa' }).click(); await expect(page.locator('#roster .who', { hasText: 'Noa' })).toHaveAttribute('aria-checked', 'true');
  await page.click('#btn-go'); await page.waitForFunction(() => window.__spikeSands.state.running, null, { timeout: 30000 });
  expect((await S(page)).athlete).toBe('noa');
});

test('the dig drill end to end with perfect timing: 10 balls, 30 points, 3 stars, a saved best', async ({ page }) => {
  test.setTimeout(240000);
  await boot(page, '?bot=perfect'); await start(page);
  expect(Object.keys(await page.evaluate(() => window.__spikeSands.contacts()))).toContain('dig');
  await page.waitForSelector('#result:not(.hidden)', { timeout: 200000 });
  const s = await S(page); expect(s.results).toEqual(Array(10).fill('perfect')); expect(s.score).toBe(30);
  await expect(page.locator('#stars')).toHaveText('★★★'); await expect(page.locator('#result-best')).toHaveText('New best!');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('spike-sands:v1')).best)).toBe(30);
});

test('timing with the keyboard: an early tap is ignored, a tap near contact is judged, no tap is a miss', async ({ page }) => {
  test.setTimeout(120000);
  await boot(page); await start(page);
  await page.waitForFunction(() => window.__spikeSands.state.stage === 'toss', null, { timeout: 30000 });
  await page.keyboard.press('Space');                                              // before the coach even hits: does not count
  await page.waitForFunction(() => { const s = window.__spikeSands.state; return s.stage === 'flight' && s.clock > s.tc - 0.05; }, null, { timeout: 30000, polling: 'raf' });
  await page.keyboard.press('Space');
  await page.waitForFunction(() => window.__spikeSands.state.results.length === 1, null, { timeout: 30000 });
  const r = (await S(page)).results[0]; expect(['perfect', 'good', 'weak']).toContain(r);
  await page.waitForFunction(() => window.__spikeSands.state.results.length === 2, null, { timeout: 30000 });
  expect((await S(page)).results[1]).toBe('miss');
});

test('pause stops the game clock and resumes', async ({ page }) => {
  await boot(page); await start(page);
  await page.click('#btn-pause'); await expect(page.locator('#pause')).toBeVisible();
  const c0 = (await S(page)).clock; await page.waitForTimeout(600); expect((await S(page)).clock).toBe(c0);
  await page.click('#btn-resume'); await page.waitForTimeout(600); expect((await S(page)).clock).toBeGreaterThan(c0);
  await page.keyboard.press('Escape'); await expect(page.locator('#pause')).toBeVisible();
  await page.click('#btn-quit'); await expect(page.locator('#title')).toBeVisible();
});

test('works offline after the first visit', async ({ page, context }) => {
  await boot(page);
  await page.waitForFunction(async () => { const r = await navigator.serviceWorker.getRegistration(); return !!(r && r.active); }, null, { timeout: 30000 });
  await page.reload(); await page.waitForFunction(() => navigator.serviceWorker.controller);
  await context.setOffline(true); await page.reload(); await page.waitForSelector('body[data-ready]');
  await expect(page.locator('h1')).toHaveText('Spike Sands');
  await start(page);
});

test('phone portrait: a rally plays in a tall viewport (screenshot kept)', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 780 });
  await boot(page, '?bot=good'); await page.click('#btn-drill'); await page.click('#btn-go');
  await page.waitForFunction(() => window.__spikeSands.state.running, null, { timeout: 30000 });
  await page.waitForFunction(() => window.__spikeSands.state.stage === 'flight', null, { timeout: 30000 });
  await page.screenshot({ path: test.info().outputPath('portrait.png') });
});
