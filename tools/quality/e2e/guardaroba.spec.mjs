import { expect, test } from '@playwright/test';
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import net from 'node:net';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url)), APP = '/projects/guardaroba/', FIX = resolve(HERE, '../../../projects/guardaroba/tests/fixtures');
const photo = (path, name) => ({ name, mimeType: 'image/jpeg', buffer: readFileSync(path) });
const SHIRT = resolve(FIX, 'maglia.jpg'), SHOES = resolve(FIX, 'scarpe.jpg');

// The cut-out model is heavy: one case at a time.
test.describe.configure({ mode: 'serial', timeout: 150000 });

async function open(page, base = '') {
  const errors = []; page.on('pageerror', (e) => errors.push(e.message)); page.on('request', (q) => { if (/^https?:/.test(q.url()) && new URL(q.url()).hostname !== '127.0.0.1') errors.push(`outside: ${q.url()}`); if (q.method() !== 'GET') errors.push(`sends: ${q.url()}`); });
  // the native share menu cannot be driven: use the plain download
  await page.addInitScript(() => Object.defineProperty(navigator, 'canShare', { value: undefined })); await page.goto(base + APP); await dressed(page); return errors;
}
const dressed = (page) => expect(page.locator('#v-dress[data-drawn]')).toBeVisible({ timeout: 30000 });
const go = (page, v) => page.locator(`#nav [data-v=${v}]`).click();
/** Reads the app's own state through its modules. */
const state = (page) => page.evaluate(async () => { const { S } = await import('/projects/guardaroba/js/state.js'); return { own: S.items.filter((i) => !i.sample).map(({ id, cat, w, h, ok }) => ({ id, cat, w, h, ok })), items: S.items.length, looks: S.looks.length, worn: S.worn.map((w) => w.id), avatar: S.avatar?.body }; });
async function bring(page, files) { await go(page, 'wardrobe'); await page.click('#add'); await page.setInputFiles('#fPhotos', files); await expect(page.locator('#queue')).toBeVisible(); await expect(page.locator('#queue')).toHaveCount(0, { timeout: 110000 }); }
const pictureOfStage = (page) => page.evaluate(() => { const c = document.getElementById('stage'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0, s = 0; for (let i = 0; i < d.length; i += 64) { if (d[i + 3] > 128) n++; s = (s * 31 + d[i] + d[i + 1] * 3) % 1000003; } return { n, s }; });

test('samples dress the avatar, a look is kept after reload, samples go away with one tap', async ({ page }) => {
  const errors = await open(page), a = await pictureOfStage(page); expect(a.n).toBeGreaterThan(500);
  await page.click('#shuffle'); await expect.poll(async () => (await pictureOfStage(page)).s).not.toBe(a.s);
  await page.click('#saveLook'); await page.click('#lookGo'); await go(page, 'looks'); await expect(page.locator('.look img')).toHaveCount(1); await page.reload(); await expect(page.locator('.look img')).toHaveCount(1);
  await go(page, 'week'); await expect(page.locator('.days li')).toHaveCount(7); await page.click('#fill'); await expect(page.locator('.days img').first()).toBeVisible();
  await go(page, 'wardrobe'); await page.click('#samples button'); const yes = page.locator('dialog.ask .danger'); await yes.click({ timeout: 2500 }).catch(() => {}); await expect.poll(async () => (await state(page)).items).toBe(0); expect(errors).toEqual([]);
});

test('photos become garments: cut out, corrected, worn, backed up and restored', async ({ page }) => {
  const errors = await open(page); await bring(page, [photo(SHIRT, 'maglia.jpg'), photo(SHOES, 'scarpe.jpg'), photo(SHIRT, 'copia.jpg'), { name: 'rotto.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('no') }]);
  const s = await state(page); expect(s.own.map((i) => i.cat).sort()).toEqual(['shoes', 'top']); for (const i of s.own) expect(Math.min(i.w, i.h)).toBeGreaterThan(200); // the garment, not a crumb nor the frame
  await expect(page.locator('#problems')).toBeVisible();
  const id = s.own.find((i) => i.cat === 'top').id; await page.evaluate(async (x) => { const { edit } = await import('/projects/guardaroba/js/view-item.js'); edit(x); }, id);
  const cut = page.locator('canvas.cut'); await expect(page.locator('.tools [data-k=erase]')).toBeVisible(); const print = () => cut.evaluate((c) => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let v = 0; for (let i = 0; i < d.length; i += 40) v = (v * 31 + d[i]) % 1000003; return v; }), before = await print();
  await page.locator('.tools [data-k=erase]').click(); await cut.scrollIntoViewIfNeeded(); const b = await cut.boundingBox(); await page.mouse.move(b.x + b.width * 0.35, b.y + b.height * 0.5); await page.mouse.down(); await page.mouse.move(b.x + b.width * 0.65, b.y + b.height * 0.5, { steps: 5 }); await page.mouse.up(); await expect.poll(print).not.toBe(before); const erased = await print();
  await page.locator('.tools [data-k=tap]').click(); await cut.click({ position: { x: b.width / 2, y: b.height * 0.4 } }); await expect.poll(print, { timeout: 40000 }).not.toBe(erased); await expect(page.locator('canvas.cut.busy')).toHaveCount(0);
  await page.click('#tryOn'); await dressed(page); await expect.poll(async () => (await state(page)).worn).toContain(id); expect((await state(page)).own.find((i) => i.id === id).ok).toBe(true);
  await page.click('#saveLook'); await page.click('#lookGo'); await expect.poll(async () => (await state(page)).looks).toBe(1); const full = await state(page);
  await page.click('#gear'); await page.click('#export'); const [file] = await Promise.all([page.waitForEvent('download'), page.click('#saveBackup')]), path = test.info().outputPath('copia.zip'); await file.saveAs(path);
  await page.evaluate(async () => { const { wipe } = await import('/projects/guardaroba/js/state.js'); await wipe(); }); expect((await state(page)).items).toBe(0);
  await page.setInputFiles('#fBackup', path); await expect.poll(async () => (await state(page)).items, { timeout: 20000 }).toBe(full.items); const back = await state(page); expect(back.own).toEqual(full.own); expect(back.looks).toBe(1); expect(errors).toEqual([]);
});

test('a whole folder: paused, page closed, resumed; then anchor points and a removed part', async ({ page }) => {
  const errors = await open(page); await go(page, 'wardrobe'); await page.click('#add'); await page.setInputFiles('#fFolder', FIX); await page.locator('#queue button').click();
  await expect.poll(async () => page.evaluate(async () => { const { queue } = await import('/projects/guardaroba/js/importer.js'); return queue.paused && !queue.running; }), { timeout: 60000 }).toBe(true); const before = (await state(page)).own.length; expect(before).toBeLessThan(2);
  await page.reload(); await expect(page.locator('#queue')).toBeVisible(); expect((await state(page)).own).toHaveLength(before); await page.locator('#queue button').first().click(); await expect(page.locator('#queue')).toHaveCount(0, { timeout: 110000 }); const { own } = await state(page); expect(own.map((i) => i.cat).sort()).toEqual(['shoes', 'top']);
  const id = own.find((i) => i.cat === 'top').id; await page.evaluate(async (x) => { const { putOn } = await import('/projects/guardaroba/js/view-dress.js'), { item, emit } = await import('/projects/guardaroba/js/state.js'); putOn(item(x)); emit('go:dress'); }, id); await expect.poll(async () => (await state(page)).worn).toContain(id); await page.waitForTimeout(800); const plain = await pictureOfStage(page);
  await page.evaluate(async (x) => { const { points } = await import('/projects/guardaroba/js/view-item.js'); await points(x); }, id); const pts = page.locator('.anchors .pt'); expect(await pts.count()).toBeGreaterThan(5); await page.screenshot({ path: test.info().outputPath('punti.png') });
  const hem = pts.nth(1), b = await hem.boundingBox(); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down(); await page.mouse.move(b.x + b.width / 2 + 12, b.y + b.height / 2 - 30, { steps: 4 }); await page.mouse.up(); await page.locator('dialog footer .main').click(); await expect.poll(async () => (await pictureOfStage(page)).s, { timeout: 15000 }).not.toBe(plain.s); await page.screenshot({ path: test.info().outputPath('dopo.png') });
  await page.evaluate(async (x) => { const { edit } = await import('/projects/guardaroba/js/view-item.js'); edit(x); }, id); const cut = page.locator('canvas.cut'), print = () => cut.evaluate((c) => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let v = 0; for (let i = 0; i < d.length; i += 40) v = (v * 31 + d[i]) % 1000003; return v; });
  await page.locator('.tools [data-k=not]').click(); const p0 = await print(), c = await cut.boundingBox(); await cut.click({ position: { x: c.width * 0.27, y: c.height * 0.5 } }); // a sleeve is not always a separate part: either something goes, or the app says so and points to the eraser
  await expect.poll(async () => (await print()) !== p0 || /gomma|eraser/i.test(await page.locator('.photo .say').textContent()), { timeout: 40000, intervals: [200] }).toBe(true); await page.screenshot({ path: test.info().outputPath('tolto.png') }); expect(errors).toEqual([]);
});

test('works with the server gone, on a device that never opened Peel', async ({ page, context }) => {
  const port = await new Promise((ok) => { const s = net.createServer().listen(0, '127.0.0.1', () => { const { port: p } = s.address(); s.close(() => ok(p)); }); }), base = `http://127.0.0.1:${port}`;
  const server = spawn(process.execPath, ['serve.mjs'], { cwd: resolve(HERE, '..'), env: { ...process.env, PORT: String(port) }, stdio: ['ignore', 'pipe', 'ignore'] });
  try {
    await new Promise((ok) => server.stdout.once('data', ok)); await open(page, base); await page.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 30000 }); await bring(page, [SHOES]);
    await page.waitForFunction(async () => (await caches.match('/projects/peel/vendor/ort/ort-wasm-simd-threaded.wasm')) && (await caches.match('/projects/peel/vendor/ort/ort-wasm-simd-threaded.mjs')) && (await caches.match('/projects/peel/vendor/ort/ort.wasm.min.mjs')), null, { timeout: 30000 });
    const gone = new Promise((ok) => server.once('exit', ok)); server.kill(); await gone; await page.close();
    const later = await context.newPage(), errors = []; later.on('pageerror', (e) => errors.push(e.message)); await later.goto(base + APP); await dressed(later); expect((await state(later)).own).toHaveLength(1);
    await bring(later, [SHIRT]); expect((await state(later)).own.map((i) => i.cat).sort()).toEqual(['shoes', 'top']); expect(errors).toEqual([]);
  } finally { server.kill(); }
});
