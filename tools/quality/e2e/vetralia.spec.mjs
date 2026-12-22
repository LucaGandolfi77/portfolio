import { expect, test } from '@playwright/test';

const APP = '/games/vetralia/';
test.use({ video: 'off', viewport: { width: 844, height: 390 }, locale: 'it-IT' });
test.setTimeout(90000);

let errors;
test.beforeEach(({ page }) => {
  errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
});
test.afterEach(() => expect(errors).toEqual([]));

const boot = async (page, { taught = true, ...prefs } = {}) => {
  await page.addInitScript((p) => { if (!localStorage.getItem('vetralia-save-v1')) localStorage.setItem('vetralia-save-v1', JSON.stringify(p)); }, { taught, ...prefs });
  await page.goto(APP + '?seed=7'); await page.waitForSelector('body[data-ready]', { timeout: 40000 });
};
const start = async (page) => { await page.click('#btn-play'); await page.click('#btn-start'); await page.waitForFunction(() => window.__vetralia.screen === 'play'); };
const me = (page) => page.evaluate(() => { const p = window.__vetralia.player; return { x: p.x, z: p.z, spring: p.spring, winding: p.winding, face: p.face }; });

/* Dita vere: due tocchi contemporanei attraverso il protocollo del browser. */
const fingers = async (page) => { const c = await page.context().newCDPSession(page); return (type, touchPoints) => c.send('Input.dispatchTouchEvent', { type, touchPoints }); };

test('scelta di automa e livello, ricordata dopo il ricaricamento; lingua', async ({ page }) => {
  await boot(page);
  await expect(page.locator('h1')).toHaveText('Vetralia');
  await page.click('#btn-play');
  await expect(page.locator('.hero')).toHaveCount(6);
  await page.click('.hero[data-id="silfo"]'); await page.click('#levels [data-id="legend"]');
  await page.click('#btn-back'); await page.click('#btn-options'); await page.click('[data-k="lang"]');
  await expect(page.locator('#btn-close')).toHaveText('Back');
  await page.reload(); await page.waitForSelector('body[data-ready]', { timeout: 40000 }); await page.click('#btn-play');
  await expect(page.locator('.hero[data-id="silfo"]')).toHaveAttribute('aria-checked', 'true');
  await expect(page.locator('#levels [data-id="legend"]')).toHaveAttribute('aria-checked', 'true');
  await expect(page.locator('#btn-start')).toHaveText('Play');
});

test('due dita: muoversi e sparare insieme scarica la molla; la Chiave la ricarica da fermi', async ({ page }) => {
  await boot(page); await start(page);
  const touch = await fingers(page), L = { x: 170, y: 290, id: 1 }, A = { x: 520, y: 270, id: 2 }, a = await me(page);
  await touch('touchStart', [L]); await touch('touchMove', [{ ...L, x: 230 }]);
  await touch('touchStart', [{ ...L, x: 230 }, A]); await touch('touchMove', [{ ...L, x: 230 }, { ...A, x: 570 }]);
  await page.waitForFunction(() => window.__vetralia.player.spring < 70);
  const b = await me(page); expect(b.x).toBeGreaterThan(a.x + 0.5); expect(b.face).toBeCloseTo(Math.PI / 2, 1);
  await touch('touchEnd', []);
  const box = await page.locator('#btn-key').boundingBox();
  await touch('touchStart', [{ x: box.x + 48, y: box.y + 48, id: 3 }]);
  await page.waitForFunction((s) => window.__vetralia.player.spring > s + 15, b.spring);
  await touch('touchEnd', []);
  await page.waitForFunction(() => window.__vetralia.player.winding === 0);
});

test('mancini: gli stick si scambiano di posto', async ({ page }) => {
  await boot(page, { lefty: true }); await start(page);
  const touch = await fingers(page), R = { x: 680, y: 290, id: 1 }, a = await me(page);
  await touch('touchStart', [R]); await touch('touchMove', [{ ...R, x: 735 }]);
  await page.waitForFunction((x) => window.__vetralia.player.x > x + 0.5, a.x);
  await touch('touchEnd', []);
  expect((await page.locator('#btn-key').boundingBox()).x).toBeLessThan(200);
});

test('pausa ferma la partita, abbandona torna alla scelta', async ({ page }) => {
  await boot(page); await start(page);
  await page.click('#btn-pause'); await expect(page.locator('#paused')).toBeVisible();
  const t = await page.evaluate(() => window.__vetralia.match.t); await page.waitForTimeout(400);
  expect(await page.evaluate(() => window.__vetralia.match.t)).toBe(t);
  await page.click('#btn-options2'); await page.click('#btn-close'); await expect(page.locator('#paused')).toBeVisible();
  await page.click('#btn-quit'); await expect(page.locator('#choose')).toBeVisible();
});

test('ottavo ingranaggio: vittoria, tabella e vittoria salvata', async ({ page }) => {
  await boot(page); await start(page);
  await page.evaluate(() => { const v = window.__vetralia; v.match.score[0] = 7; Object.assign(v.player, { gears: 1, x: -13, z: 1.2, safe: 9 }); });
  await expect(page.locator('#result')).toBeVisible({ timeout: 40000 });
  await expect(page.locator('#result-title')).toHaveText('Melodia completa!'); await expect(page.locator('#result-table tbody tr')).toHaveCount(6);
  expect(await page.evaluate(() => window.__vetralia.prefs.wins['ottavia.apprentice'])).toBe(1);
  await page.click('#btn-again'); await page.waitForFunction(() => window.__vetralia.screen === 'play' && !window.__vetralia.match.over);
});

test('prima partita: le istruzioni avanzano da sole e si possono saltare', async ({ page }) => {
  await boot(page, { taught: false }); await start(page);
  await expect(page.locator('#lesson')).toBeVisible(); const first = await page.locator('#lesson span').textContent();
  await page.keyboard.down('KeyD'); await expect(page.locator('#lesson span')).not.toHaveText(first, { timeout: 20000 }); await page.keyboard.up('KeyD');
  await page.click('#btn-skip'); await expect(page.locator('#lesson')).toBeHidden();
  expect(await page.evaluate(() => window.__vetralia.prefs.taught)).toBe(true);
});

test('offline: dopo la prima visita si gioca senza rete', async ({ page, context }) => {
  await boot(page);
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 30000 });
  await context.setOffline(true); await page.reload();
  await page.waitForSelector('body[data-ready]', { timeout: 40000 }); await start(page);
  await context.setOffline(false);
});

test('verticale: nessun comando fuori schermo o sovrapposto', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await boot(page); await page.click('#btn-play');
  const sheet = await page.locator('#choose').evaluate((e) => ({ w: e.scrollWidth - e.clientWidth })); expect(sheet.w).toBeLessThanOrEqual(1);
  const go = await page.locator('#btn-start').boundingBox(); expect(go.y + go.height).toBeLessThanOrEqual(667);
  await page.click('#btn-start');
  const boxes = [];
  for (const id of ['#btn-key', '#btn-full', '#btn-pause', '#score']) boxes.push(await page.locator(id).boundingBox());
  for (const b of boxes) { expect(b.x).toBeGreaterThanOrEqual(0); expect(b.x + b.width).toBeLessThanOrEqual(375); expect(b.y + b.height).toBeLessThanOrEqual(667); }
  expect(boxes[3].x + boxes[3].width).toBeLessThanOrEqual(boxes[2].x); expect(boxes[1].y + boxes[1].height).toBeLessThanOrEqual(boxes[0].y);
});

for (const hero of ['ottavia', 'soffiotto', 'silfo', 'ghisa', 'cardano', 'pinna']) test(`${hero}: colpo, Mossa e rientro senza errori`, async ({ page }) => {
  await boot(page, { hero }); await start(page);
  await page.mouse.move(600, 200); await page.keyboard.down('KeyJ');
  await page.waitForFunction(() => window.__vetralia.player.spring < 90);
  await page.keyboard.up('KeyJ');
  await page.evaluate(() => { window.__vetralia.player.charge = 1; }); await page.keyboard.press('KeyE');
  await page.waitForFunction(() => window.__vetralia.player.charge < 0.9);
  await page.evaluate(() => { const p = window.__vetralia.player; p.safe = 0; p.alive = false; p.hp = 0; p.respawn = 0.5; });
  await page.waitForFunction(() => window.__vetralia.player.alive);
  await page.waitForTimeout(600);
});
