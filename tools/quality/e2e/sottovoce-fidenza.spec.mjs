import { existsSync } from 'node:fs';
import { expect, test, webkit } from '@playwright/test';

/* Sottovoce: a bicycle ride through Fidenza. Software rendering is slow, so the light graphics are used and limits are wide. */
const APP = '/projects/sottovoce-fidenza/';
test.describe.configure({ mode: 'serial' });
test.setTimeout(180_000);
const state = (page) => page.evaluate(() => sottovoce.s);
async function open(page, query = '', gfx = 'low') {
  const errors = []; page.on('pageerror', (e) => errors.push(e.message)); page.on('response', (r) => r.url().includes('/sottovoce-fidenza/') && r.status() >= 400 && errors.push(`${r.status()} ${r.url()}`));
  await page.addInitScript((g) => { if (!localStorage.getItem('sottovoce-fidenza:v1')) localStorage.setItem('sottovoce-fidenza:v1', JSON.stringify({ gfx: g })); }, gfx);
  await page.goto(APP + query); await expect(page.locator('body')).toHaveAttribute('data-ready', '1', { timeout: 120_000 }); return errors;
}
async function firstRide(page) {
  await page.locator('#go').click(); await expect(page.locator('#hud')).toBeVisible(); const a = await state(page), box = page.viewportSize();
  await page.mouse.move(box.width * 0.4, box.height * 0.6); await page.mouse.down();
  await expect.poll(async () => { const b = await state(page); return Math.hypot(b.x - a.x, b.z - a.z); }, { timeout: 60_000 }).toBeGreaterThan(3); await page.mouse.up();
  const b = await state(page); expect(b.errors).toEqual([]); return b;
}

test('a finger is enough for the first ride, and the page never scrolls or blocks zoom', async ({ page }) => {
  const errors = await open(page, '?lang=it&p=porta'); await expect(page.locator('h1')).toHaveText('Sottovoce'); await firstRide(page);
  await expect(page.locator('#stub')).toContainText('Tardo pomeriggio'); expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  expect(await page.locator('meta[name=viewport]').getAttribute('content')).not.toMatch(/user-scalable|maximum-scale/); expect(errors).toEqual([]);
});
test('stopping in front of the Duomo tells a story, in the chosen language', async ({ page }) => {
  await open(page, '?lang=en&p=duomo'); await page.locator('#go').click(); await expect(page.locator('#story')).toBeVisible({ timeout: 60_000 }); expect((await page.locator('#story').textContent()).length).toBeGreaterThan(20); await expect(page.locator('html')).toHaveAttribute('lang', 'en');
});
test('the map moves the bicycle, and a reload carries on from there', async ({ page }) => {
  const errors = await open(page, '?lang=it'); await page.locator('#go').click(); await page.locator('#bMap').click(); await expect(page.locator('#mapV')).toBeVisible(); await expect(page.locator('#mCard .list button')).toHaveCount(5);
  const b = await page.locator('#mapC').boundingBox(); await page.mouse.click(b.x + b.width / 2, b.y + b.height * 0.42); await page.locator('#mCard .stamp').click(); await expect(page.locator('#mapV')).toBeHidden();
  await expect.poll(async () => page.evaluate(() => { const o = JSON.parse(localStorage.getItem('sottovoce-fidenza:v1')); return !!o.at && Math.hypot(o.at.x - sottovoce.s.x, o.at.z - sottovoce.s.z) < 3; }), { timeout: 60_000 }).toBe(true); const was = await state(page);
  await page.reload(); await expect(page.locator('body')).toHaveAttribute('data-ready', '1', { timeout: 120_000 }); const now = await state(page); expect(Math.hypot(now.x - was.x, now.z - was.z)).toBeLessThan(4); expect(errors).toEqual([]);
});
test('a guided ride goes by itself; season, settings and postcard work', async ({ page }) => {
  const errors = await open(page, '?lang=it'); await page.locator('#go').click(); await page.locator('#bMap').click(); await page.locator('#mCard .list button').first().click(); const a = await state(page); expect(a.auto).toBe(true);
  await expect.poll(async () => { const b = await state(page); return Math.hypot(b.x - a.x, b.z - a.z); }, { timeout: 60_000 }).toBeGreaterThan(3);
  await page.locator('#stub').click(); await page.getByRole('button', { name: 'Inverno' }).click(); await page.getByRole('button', { name: 'Nebbia' }).click(); await page.locator('#sClose').click(); await expect(page.locator('#mood')).toContainText('inverno, nebbia');
  await page.locator('#bMenu').click(); await page.getByText('Mancino').click(); await expect(page.locator('body')).toHaveClass(/left/); await expect(page.locator('#sBody')).toContainText('OpenStreetMap'); await page.locator('#sClose').click();
  await page.locator('#bPhoto').click(); await page.locator('#pShoot').click(); await expect(page.locator('#cardI')).toHaveJSProperty('complete', true); await expect.poll(() => page.locator('#cardI').evaluate((i) => i.naturalWidth), { timeout: 30_000 }).toBeGreaterThan(900); expect(errors).toEqual([]);
});
test('the whole town rides without a connection', async ({ page, context }) => {
  await open(page, '?lang=it'); await page.locator('#go').click(); await expect(page.locator('body')).toHaveAttribute('data-offline', '1', { timeout: 90_000 }); await context.setOffline(true);
  await page.reload(); await expect(page.locator('body')).toHaveAttribute('data-ready', '1', { timeout: 120_000 }); await firstRide(page); await context.setOffline(false);
});
test('WebKit rides too', async ({ baseURL }, info) => {
  test.skip(info.project.name !== 'mobile-chromium' || !existsSync(webkit.executablePath()), 'needs a local WebKit');
  const browser = await webkit.launch(); try { const c = await browser.newContext({ baseURL, permissions: [], viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, locale: 'it-IT' }), page = await c.newPage(), errors = await open(page, '?p=porta'); await firstRide(page); expect(errors).toEqual([]); } finally { await browser.close(); }
});
