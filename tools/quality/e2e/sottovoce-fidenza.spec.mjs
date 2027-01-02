import { existsSync } from 'node:fs';
import { expect, test, webkit } from '@playwright/test';
import { lightGL } from './helpers/light-gl.mjs';

/* Sottovoce: a wander through Fidenza. Software rendering is slow, so the light graphics are used and limits are wide. */
const APP = '/projects/sottovoce-fidenza/';
test.describe.configure({ mode: 'serial' });
test.setTimeout(300_000);
/* The software renderer draws every pixel on the processor: a smaller desktop window keeps loaded machines within the limits. */
test.beforeEach(async ({ page }, info) => { if (info.project.name === 'chromium') await page.setViewportSize({ width: 800, height: 520 }); });
const state = (page) => page.evaluate(() => sottovoce.s);
async function open(page, query = '', gfx = 'low') {
  if (!/postcard|night/.test(test.info().title)) await lightGL(page);   // these are real pictures: drawn in full
  const errors = []; page.on('pageerror', (e) => errors.push(e.message)); page.on('response', (r) => r.url().includes('/sottovoce-fidenza/') && r.status() >= 400 && errors.push(`${r.status()} ${r.url()}`));
  await page.addInitScript((g) => { if (!localStorage.getItem('sottovoce-fidenza:v1')) localStorage.setItem('sottovoce-fidenza:v1', JSON.stringify({ gfx: g })); }, gfx);
  await page.goto(APP + query); await expect(page.locator('body')).toHaveAttribute('data-ready', '1', { timeout: 120_000 }); return errors;
}
/* Fingers: real touch events where the browser lets a test send them, the mouse on the desktop, pointer events in WebKit. */
async function hands(page, how) {
  if (how === 'mouse') return { down: async ([x, y]) => { await page.mouse.move(x, y); await page.mouse.down(); }, move: ([x, y]) => page.mouse.move(x, y), up: () => page.mouse.up() };
  if (how === 'webkit') { const send = (type, ps) => page.evaluate(([t, l]) => l.forEach(([x, y], i) => document.getElementById('view').dispatchEvent(new PointerEvent(t, { pointerId: 11 + i, pointerType: 'touch', isPrimary: !i, clientX: x, clientY: y, bubbles: true, cancelable: true }))), [type, ps]); let l = []; return { down: (...p) => send('pointerdown', l = p), move: (...p) => send('pointermove', l = p), up: () => send('pointerup', l) }; }
  const c = await page.context().newCDPSession(page), send = (type, ps) => c.send('Input.dispatchTouchEvent', { type, touchPoints: ps.map(([x, y], id) => ({ x, y, id })) }); return { down: (...p) => send('touchStart', p), move: (...p) => send('touchMove', p), up: () => send('touchEnd', []) };
}
async function firstRide(page, how) {
  await page.locator('#go').click(); await expect(page.locator('#hud')).toBeVisible(); const a = await state(page), { width: w, height: h } = page.viewportSize(), f = await hands(page, how);
  await f.down([w * 0.4, h * 0.6]); await expect.poll(async () => { const b = await state(page); return Math.hypot(b.x - a.x, b.z - a.z); }, { timeout: 60_000 }).toBeGreaterThan(3);
  await f.move([w * 0.4, h * 0.6 + 88]); await expect.poll(async () => (await state(page)).v, { timeout: 30_000 }).toBeLessThan(0.3); await f.up(); const b = await state(page); expect(b.errors).toEqual([]); return b;
}
const finger = (info) => info.project.name === 'mobile-chromium' ? 'touch' : 'mouse';

test('a finger is enough for the first ride, and the page never scrolls or blocks zoom', async ({ page }, info) => {
  const errors = await open(page, '?lang=it&p=porta'); await expect(page.locator('h1')).toHaveText('Sottovoce'); await firstRide(page, finger(info));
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
test('a visit that begins at night shows the town, not just the sky', async ({ page }) => {
  await open(page, '?lang=it&p=garibaldi&s=autumn&t=night&w=clear'); await page.locator('#go').click(); await expect(page.locator('#hud')).toBeVisible();
  expect(await page.evaluate(() => { const E = sottovoce.eng, gl = E.r.getContext(), b = sottovoce.bike; while (gl.getError()); E.render(b.x, b.z, b.h); return gl.getError(); })).toBe(0);   // a shadow map never prepared makes every wall an invalid draw
});
test('a guided ride goes by itself; seasons change', async ({ page }) => {
  const errors = await open(page, '?lang=it'); await page.locator('#go').click(); await page.locator('#bMap').click(); await page.locator('#mCard .list button').first().click(); const a = await state(page); expect(a.auto).toBe(true);
  await expect.poll(async () => { const b = await state(page); return Math.hypot(b.x - a.x, b.z - a.z); }, { timeout: 60_000 }).toBeGreaterThan(3);
  await page.locator('#stub').click(); await page.getByRole('button', { name: 'Inverno' }).click(); await page.getByRole('button', { name: 'Nebbia' }).click(); await page.locator('#sClose').click(); await expect(page.locator('#mood')).toContainText('inverno, nebbia'); expect(errors).toEqual([]);
});
test('settings are kept and a postcard comes out', async ({ page }) => {
  const errors = await open(page, '?lang=it'); await page.locator('#go').click();
  await page.locator('#bMenu').click(); await page.getByText('Mancino').click(); await expect(page.locator('body')).toHaveClass(/left/); await expect(page.locator('#sBody')).toContainText('OpenStreetMap'); await page.locator('#sClose').click();
  await page.locator('#bPhoto').click(); await page.locator('#pShoot').click(); await expect(page.locator('#cardI')).toHaveJSProperty('complete', true); await expect.poll(() => page.locator('#cardI').evaluate((i) => i.naturalWidth), { timeout: 30_000 }).toBeGreaterThan(900); expect(errors).toEqual([]);
});
test('the whole town rides without a connection', async ({ page, context }, info) => {
  await open(page, '?lang=it'); await page.locator('#go').click(); await expect(page.locator('body')).toHaveAttribute('data-offline', '1', { timeout: 90_000 }); await context.setOffline(true);
  await page.reload(); await expect(page.locator('body')).toHaveAttribute('data-ready', '1', { timeout: 120_000 }); await firstRide(page, finger(info)); await context.setOffline(false);
});
test('two thumbs: one steers while the other pedals, and left-handed swaps them', async ({ page }, info) => {
  test.skip(info.project.name !== 'mobile-chromium', 'needs two fingers'); await page.addInitScript(() => localStorage.setItem('sottovoce-fidenza:v1', JSON.stringify({ gfx: 'low', control: 'two', assist: false, hints: 9 })));
  await open(page, '?p=garibaldi'); await page.locator('#go').click(); const { width: w, height: h } = page.viewportSize(), f = await hands(page, 'touch'), turn = async () => { const a = (await state(page)).h; await expect.poll(async () => { const b = await state(page); return Math.abs(Math.atan2(Math.sin(b.h - a), Math.cos(b.h - a))); }, { timeout: 60_000 }).toBeGreaterThan(0.25); const b = (await state(page)).h; return Math.sign(Math.atan2(Math.sin(b - a), Math.cos(b - a))); };
  const L = [w * 0.2, h * 0.6], R = [w * 0.7, h * 0.6]; await f.down(L, R); await f.move([L[0] + 60, L[1]], R); expect(await turn()).toBe(1); await f.up();
  await page.locator('#bMenu').click(); await page.getByText(/Mancino|Left-handed/).click(); await page.locator('#sClose').click(); await f.down(L, R); await f.move(L, [R[0] - 60, R[1]]); expect(await turn()).toBe(-1); await f.up();
});
test('vehicle and view are a choice, on the cover and on the way, and are remembered', async ({ page }) => {
  const errors = await open(page, '?lang=it&p=garibaldi'); await page.locator('#cMode').selectOption('foot'); await page.locator('#cView').selectOption('third'); await page.locator('#go').click(); expect(await state(page)).toMatchObject({ mode: 'foot', view: 'third' });
  const cam = () => page.evaluate(() => { const c = sottovoce.eng.cam.position, b = sottovoce.bike; return Math.hypot(c.x - b.x, c.z - b.z); }); await expect.poll(cam, { timeout: 30_000 }).toBeGreaterThan(1); await page.locator('#bView').click(); await expect.poll(cam, { timeout: 30_000 }).toBeLessThan(0.8);
  await page.locator('#bMode').click(); await page.getByRole('button', { name: 'Motorino' }).click(); await expect(page.locator('#sheet')).toBeHidden(); expect((await state(page)).mode).toBe('moped'); await expect(page.locator('#bBell')).toHaveAttribute('aria-label', 'Clacson');
  await page.reload(); await expect(page.locator('body')).toHaveAttribute('data-ready', '1', { timeout: 120_000 }); expect(await state(page)).toMatchObject({ mode: 'moped', view: 'first' }); expect(errors).toEqual([]);
});
test('the jetpack climbs while the arrow is held, must land before changing, and comes down', async ({ page }) => {
  const errors = await open(page, '?lang=it&p=garibaldi&m=jet&v=third'); await page.locator('#go').click(); const hold = (id, t) => page.locator(id).dispatchEvent(t, { pointerId: 21, pointerType: 'touch', bubbles: true, cancelable: true });
  await hold('#bUp', 'pointerdown'); await expect.poll(async () => (await state(page)).alt, { timeout: 90_000 }).toBeGreaterThan(3); await hold('#bUp', 'pointerup'); await page.keyboard.press('Digit1'); expect((await state(page)).mode).toBe('jet'); await expect(page.locator('#hint')).toContainText('Prima atterra');
  await hold('#bDown', 'pointerdown'); await expect.poll(async () => (await state(page)).alt, { timeout: 90_000 }).toBeLessThan(0.1); await hold('#bDown', 'pointerup'); await page.keyboard.press('Digit1'); expect((await state(page)).mode).toBe('foot'); expect(errors).toEqual([]);
});
test('a parked car can be taken, driven and left', async ({ page }, info) => {
  const errors = await open(page, '?lang=it&p=garibaldi&m=foot&v=third'); await page.locator('#go').click(); await expect(page.locator('#bHand')).toBeHidden();
  const was = await page.evaluate(() => { const S = sottovoce, w = S.eng.world; for (const l of ['small', 'city', 'suv'].map((k) => S.garage.things[k])) for (const o of l) for (const s of [1, -1]) { const q = { x: o.x + Math.cos(o.yaw) * 1.5 * s, z: o.z - Math.sin(o.yaw) * 1.5 * s }; if (!w.push({ ...q }, 0.3)) { S.put({ ...q, h: 0 }); return { x: o.x, z: o.z }; } } });
  await expect(page.locator('#bCar')).toBeVisible({ timeout: 30_000 }); await expect(page.locator('#bCar')).toHaveAttribute('aria-label', 'Sali in auto'); if (finger(info) === 'mouse') await page.keyboard.press('KeyF'); else await page.locator('#bCar').tap(); await expect.poll(async () => (await state(page)).mode).toBe('car'); await expect(page.locator('#bHand')).toBeVisible(); await expect(page.locator('#bAuto')).toBeHidden(); await expect(page.locator('#bBell')).toHaveAttribute('aria-label', 'Clacson');
  await page.keyboard.down('KeyW'); await page.waitForTimeout(2500); await page.keyboard.up('KeyW'); await page.keyboard.down('KeyS'); await expect.poll(async () => { const s = await state(page); return Math.hypot(s.x - was.x, s.z - was.z); }, { timeout: 60_000 }).toBeGreaterThan(1); await page.keyboard.up('KeyS'); await expect.poll(async () => Math.abs((await state(page)).v), { timeout: 60_000 }).toBeLessThan(0.5);
  await page.locator('#bCar').click(); await expect.poll(async () => (await state(page)).mode).toBe('foot'); await expect(page.locator('#bHand')).toBeHidden(); await expect(page.locator('#bCar')).toBeVisible({ timeout: 30_000 }); expect(errors).toEqual([]);
});
test('odd jobs: three parcels are delivered and paid, a race counts down, a job can be left', async ({ page }) => {
  const errors = await open(page, '?lang=it&p=garibaldi&m=bike&v=third'); await page.locator('#go').click(); await page.locator('#bJob').click(); await expect(page.locator('#sBody .list button')).toHaveCount(5); await page.getByRole('button', { name: 'Consegne' }).click(); await expect(page.locator('#jobT')).toHaveText('Ritira i pacchi');
  const there = async (n) => { await page.evaluate(() => { const S = sottovoce, b = S.bike, g = S.jobs.goal; b.x = g.x; b.z = g.z; b.v = 0; }); await expect.poll(() => page.evaluate(() => sottovoce.jobs.step + sottovoce.jobs.n), { timeout: 60_000 }).toBe(n); }; for (const n of ['drop0', 'drop1', 'drop2', 'done3']) await there(n);
  await expect(page.locator('#jobT')).toHaveText(/^\+\d+ €$/); await page.locator('#jobX').click(); await expect(page.locator('#job')).toBeHidden(); await page.locator('#bJob').click(); await expect(page.locator('#sBody')).toContainText(/In tasca: (9|1\d) €/);
  await page.getByRole('button', { name: 'Il giro dei viali' }).click(); await there('run0'); await expect(page.locator('#jobS')).toContainText('1/14'); await page.locator('#jobX').click(); await expect(page.locator('#job')).toBeHidden(); expect(errors).toEqual([]);
});
test('the car radio changes station, goes off and remembers', async ({ page }) => {
  await page.addInitScript(() => { if (!localStorage.getItem('sottovoce-fidenza:v1')) localStorage.setItem('sottovoce-fidenza:v1', JSON.stringify({ gfx: 'low', hints: 9 })); }); const errors = await open(page, '?lang=it&p=garibaldi&m=foot'); await page.locator('#go').click(); const b = page.locator('#bRadio'); await expect(b).toBeHidden();
  await page.evaluate(() => { const S = sottovoce, w = S.eng.world; for (const o of S.garage.things.small) for (const s of [1, -1]) { const q = { x: o.x + Math.cos(o.yaw) * 1.5 * s, z: o.z - Math.sin(o.yaw) * 1.5 * s }; if (!w.push({ ...q }, 0.3)) { S.put({ ...q, h: 0 }); return; } } }); await expect(page.locator('#bCar')).toBeVisible(); await page.keyboard.press('f'); await expect(b).toHaveAttribute('aria-label', 'Autoradio: Radio Balera', { timeout: 5000 });
  await page.keyboard.press('t'); await expect(page.locator('#hint')).toContainText('Radio Tangenziale'); for (const n of ['Radio Nebbiolina', 'Radio Frizzantina', 'Spenta']) { await b.click(); await expect(b).toHaveAttribute('aria-label', `Autoradio: ${n}`); } await b.click(); await b.click(); expect(await page.evaluate(() => JSON.parse(localStorage.getItem('sottovoce-fidenza:v1')).radio)).toBe('ring');
  await page.keyboard.press('f'); await expect(b).toBeHidden(); expect(errors).toEqual([]);
});
test('the wardens come, take a fine when you stop, and can be switched off', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('sottovoce-fidenza:v1', JSON.stringify({ gfx: 'low', hints: 9, purse: 30 }))); const errors = await open(page, '?lang=it&p=campi&m=foot'); await page.locator('#go').click(); await expect(page.locator('#heat')).toBeHidden();
  await page.evaluate(() => { sottovoce.watch.heat = 2.2; }); await expect(page.locator('#heat')).toBeVisible(); await expect(page.locator('#heat')).toHaveAttribute('aria-label', 'Vigili: livello 2 di 3');
  await page.waitForFunction(() => sottovoce.watch.units.length > 0); await page.evaluate(() => { sottovoce.watch.met = true; sottovoce.watch.ev.push({ t: 'fine', level: 2, sum: 10 }); sottovoce.watch.heat = 0; }); await expect(page.locator('#hint')).toContainText('Multa di 10 €'); await expect(page.locator('#heat')).toBeHidden(); expect(await page.evaluate(() => JSON.parse(localStorage.getItem('sottovoce-fidenza:v1')).purse)).toBe(20);
  await page.evaluate(() => { sottovoce.watch.heat = 1.5; }); await expect(page.locator('#heat')).toBeVisible(); await page.locator('#bMenu').click({ timeout: 5000 }); await page.locator('#sheet').getByText('Vigili', { exact: true }).click({ timeout: 5000 }); await page.keyboard.press('Escape'); await expect(page.locator('#heat')).toBeHidden(); expect(await page.evaluate(() => sottovoce.watch.units.length)).toBe(0); expect(errors).toEqual([]);
});
test('the shop sells colours and horns, takes the money once and remembers', async ({ page }) => {
  await page.addInitScript(() => { if (!localStorage.getItem('sottovoce-fidenza:v1')?.includes('own')) localStorage.setItem('sottovoce-fidenza:v1', JSON.stringify({ gfx: 'low', hints: 9, purse: 30 })); }); const errors = await open(page, '?lang=it&p=garibaldi&m=moped'); await page.locator('#go').click();
  const good = (id) => page.locator(`[data-id="${id}"]`), shop = async () => { await page.locator('#bJob').click(); await page.locator('#shop').click(); }; await shop(); await expect(page.locator('#sBody')).toContainText('Hai 30 €'); await expect(good('horn.brass')).toBeDisabled(); await good('ride.cherry').click(); await expect(good('ride.cherry')).toHaveAttribute('aria-pressed', 'true'); await good('coat.ochre').click(); await expect(page.locator('#sBody')).toContainText('Hai 8 €'); await good('ride').click(); await good('ride.cherry').click(); await expect(page.locator('#sBody')).toContainText('Hai 8 €');
  await page.reload(); await expect(page.locator('body')).toHaveAttribute('data-ready', '1', { timeout: 120_000 }); await page.locator('#go').click(); await shop(); await expect(page.locator('#sBody')).toContainText('Hai 8 €'); await expect(good('coat.ochre')).toHaveAttribute('aria-pressed', 'true'); expect(errors).toEqual([]);
});
test('the little map is drawn and can be switched off', async ({ page }) => {
  const errors = await open(page, '?lang=it&p=garibaldi'); await page.locator('#go').click(); const ink = () => page.locator('#mini').evaluate((c) => c.width ? new Set(new Uint32Array(c.getContext('2d').getImageData(0, 0, c.width, c.height).data.buffer)).size : 0); await expect.poll(ink, { timeout: 30_000 }).toBeGreaterThan(20);
  await page.locator('#bMenu').click(); await page.getByText('Minimappa').click(); await page.locator('#sClose').click(); await expect(page.locator('#mini')).toBeHidden(); await page.reload(); await expect(page.locator('body')).toHaveAttribute('data-ready', '1', { timeout: 120_000 }); await page.locator('#go').click(); await expect(page.locator('#bMap')).toBeVisible(); await expect(page.locator('#mini')).toBeHidden(); expect(errors).toEqual([]);
});
test('a real place is found by name and becomes the starting point', async ({ page }) => {
  const errors = await open(page, '?lang=it'); await page.locator('#go').click(); await page.locator('#bMap').click(); await page.locator('#eat').click(); await page.locator('#mCard .find').fill('caffe'); await expect(page.locator('#mCard .list button').first()).toBeVisible(); await page.locator('#mCard .find').fill('zzz'); await expect(page.locator('#mCard')).toContainText('Nessun locale'); await page.locator('#mCard .find').fill('gelateria 900');
  await page.locator('#mCard .list button').click(); await expect(page.locator('#mCard')).toContainText('OpenStreetMap'); await page.locator('#mCard .stamp').click(); const s = await state(page); expect(Math.hypot(s.x + 72.4, s.z + 5.8)).toBeLessThan(9); expect(errors).toEqual([]);
});
test('a lost picture says so and offers a way back', async ({ page }) => {
  await open(page, '?lang=it'); await page.locator('#go').click(); await page.waitForTimeout(1200); await page.evaluate(() => sottovoce.eng.r.getContext().getExtension('WEBGL_lose_context').loseContext());
  await expect(page.locator('#cStep')).toContainText('La grafica si è interrotta'); await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await expect(page.locator('#cover button.stamp:visible')).toHaveText('Riprova'); expect((await state(page)).state).toBe('lost');
});
for (const gfx of ['auto', 'low']) test(`the houses are mirrored in shiny things, except on low graphics: ${gfx}`, async ({ page }) => {
  const errors = await open(page, '?lang=it&p=garibaldi&m=foot', gfx); await page.locator('#go').click(); await page.waitForTimeout(800);
  const s = await page.evaluate(() => { const e = sottovoce.eng, m = e.mirror; return { tier: e.tier, near: !!m && Math.hypot(m.at.x - sottovoce.bike.x, m.at.z - sottovoce.bike.z) < 13, gl: e.r.getContext().getError() }; }); expect(s.near).toBe(s.tier > 0 || (gfx === 'auto' && s.near)); if (gfx === 'low') expect(s.tier).toBe(0); expect(s.gl).toBe(0); expect(errors).toEqual([]);
});
test('WebKit: ride by touch, map, reload', async ({ baseURL }, info) => {
  test.skip(info.project.name !== 'mobile-chromium' || !existsSync(webkit.executablePath()), 'needs a local WebKit');
  const browser = await webkit.launch(); try {
    const c = await browser.newContext({ baseURL, permissions: [], viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, locale: 'it-IT' }), page = await c.newPage(), errors = await open(page, '?p=porta'); await firstRide(page, 'webkit');
    await page.locator('#bMap').tap(); await expect(page.locator('#mCard .list button')).toHaveCount(5); const b = await page.locator('#mapC').boundingBox(); await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height * 0.42); await page.locator('#mCard .stamp').tap(); await page.waitForTimeout(6500); const was = await state(page);
    await page.reload(); await expect(page.locator('body')).toHaveAttribute('data-ready', '1', { timeout: 120_000 }); const now = await state(page); expect(Math.hypot(now.x - was.x, now.z - was.z)).toBeLessThan(4); expect(errors).toEqual([]);
  } finally { await browser.close(); }
});
