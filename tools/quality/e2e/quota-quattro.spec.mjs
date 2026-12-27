import { expect, test } from '@playwright/test';
import { replay, play, legalMoves, fromCells } from '../../../games/forza4/js/core/rules.js';
import { analyse } from '../../../games/forza4/js/core/engine.js';
import { PUZZLES } from '../../../games/forza4/js/puzzles.js';

const APP = '/games/forza4/index.html', SAVE = 'quota4.save.v1';
// the two whole matches take minutes in 3D without a graphics card: CI plays them on the flat board, the shorter tests keep the 3D one
const LONG = process.env.CI ? '?view=flat' : '';
// density 1: CI draws without a graphics card, and these tests check behaviour, not pixels
test.use({ video: 'off', deviceScaleFactor: 1, viewport: { width: 390, height: 664 }, locale: 'it-IT' });
test.setTimeout(150000);
let errors;
test.beforeEach(({ page, baseURL }) => {
  errors = []; const mine = new URL(baseURL).origin;
  page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('request', (r) => { if (/^https?:/.test(r.url()) && !r.url().startsWith(mine)) errors.push('foreign ' + r.url()); });
});
test.afterEach(() => { expect(errors).toEqual([]); });
const open = async (page, q = '', save) => { if (save) await page.addInitScript(([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, v); }, [SAVE, JSON.stringify(save)]); await page.goto(APP + q); await page.waitForSelector('body[data-ready]', { timeout: 40000 }); };
const look = (page) => page.evaluate(() => { const s = window.__quota.state; return s && { moves: s.moves, first: s.first, variant: s.variant, over: s.over, winner: s.winner, turn: s.turn, cells: [...s.cells] }; });
const myTurn = (page) => page.waitForFunction(() => window.__quota.mine || (window.__quota.state?.over && !window.__quota.busy), null, { timeout: 30000 });
const tap = async (page, c) => { const b = await page.locator('#cols button').nth(c).boundingBox(); await page.mouse.click(b.x + b.width / 2, b.y + b.height * 0.6); };
const saved = (page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), SAVE);
const best = (s, depth = 9) => analyse(s, { depth, ms: 400 }).moves[0].move;
/** Plays a whole game with real clicks; the test side uses the engine to choose. */
async function playOut(page, choose = best) {
  for (let i = 0; i < 60; i++) { await myTurn(page); const s = await look(page); if (s.over) return s; await tap(page, choose(replay({ variant: s.variant, first: s.first }, s.moves))); await page.waitForFunction((n) => window.__quota.state.moves.length > n, s.moves.length); }
  throw new Error('the game did not end');
}

test('a full match: win, snowflakes, next hut, review and playing on', async ({ page }) => {
  await open(page, LONG); await page.click('#newGameBtn'); let end = await playOut(page);
  for (let k = 0; k < 4 && end.winner !== 1; k++) { await page.click('#eNext'); await page.waitForFunction(() => window.__quota.state && !window.__quota.state.over); end = await playOut(page); }
  expect(end.winner).toBe(1); await expect(page.locator('#eT')).toHaveText('Hai vinto'); await expect(page.locator('#eF li')).toHaveCount(2);
  const d = await saved(page); expect(d.stats.win).toBe(1); expect(d.stars.ghiro).toEqual([1, 0, 1]); expect(d.match).toBeNull();
  expect(await page.evaluate(() => [localStorage.forza4_lang, JSON.parse(localStorage.forza4_scores).player])).toEqual(['it', 1]);
  await page.click('#eRev'); await page.waitForFunction(() => window.__quota.review.done, null, { timeout: 40000 }); await expect(page.locator('#rP')).toContainText(/momento decisivo|mossa decisiva/);
  await page.click('#rPrev'); await expect(page.locator('#rP')).toContainText('Mossa'); await page.click('#rHere'); await myTurn(page); expect((await look(page)).over).toBe(false); expect((await saved(page)).stats.win).toBe(1);
  await page.click('#bBack'); await expect(page.locator('[data-hut=marmotta]')).toHaveAttribute('aria-disabled', 'false'); await expect(page.locator('[data-hut=stambecco]')).toHaveAttribute('aria-disabled', 'true');
});

test('two players in Thaw: the row melts, someone wins, the count is right', async ({ page }) => {
  await open(page, LONG); await page.click('#hTwo'); await page.click('#hut [data-v=thaw]'); await page.click('#uGo');
  let s = replay({ variant: 'thaw' }, []); const line = [0, 1, 2, 3, 4, 5, 6];
  for (const c of line) { await myTurn(page); await tap(page, c); s = play(s, c); await page.waitForFunction((n) => window.__quota.state.moves.length === n, s.moves.length); }
  await myTurn(page); expect((await look(page)).cells).toEqual(new Array(42).fill(0)); await expect(page.locator('#flat td.q, #flat td.e')).toHaveCount(0);
  const end = await playOut(page, (g) => best(g, g.moves.length % 2 ? 1 : 7)); expect(end.over).toBe(true); expect((await saved(page)).stats.two).toBe(1); await expect(page.locator('#eT')).toHaveText(/Vince|Pareggio/);
});

test('advice explains, undo takes back two moves, both cost the third snowflake', async ({ page }) => {
  await open(page); await page.click('#newGameBtn'); await myTurn(page); await page.click('#bHint'); await expect(page.locator('#bubble')).toContainText(/Colonna \d/);
  await tap(page, 3); await page.waitForFunction(() => window.__quota.state.moves.length >= 2); await myTurn(page); await page.click('#bUndo'); expect((await look(page)).moves).toEqual([]);
  expect((await saved(page)).match.helped).toBe(true); await page.click('#bUndo'); expect((await look(page)).moves).toEqual([]);
});

test('daily puzzle: a wrong move is refused, the right line solves it', async ({ page }) => {
  await open(page); await page.click('#hDaily'); await myTurn(page); const day = await page.evaluate(() => window.__quota.day()), [n, cells] = PUZZLES[day % PUZZLES.length];
  const right = best(fromCells(cells, 1), 42), wrong = legalMoves(fromCells(cells, 1)).find((c) => c !== right);
  await tap(page, wrong); await expect(page.locator('#bubble')).toContainText('Riprova', { timeout: 15000 }); await page.click('#bUndo'); let s = fromCells(cells, 1);
  for (let k = 0; k < n; k++) { await myTurn(page); s = replay({ cells, turn: 1 }, (await look(page)).moves); await tap(page, best(s, 42)); await page.waitForFunction((m) => window.__quota.state.moves.length > m, s.moves.length); }
  await expect(page.locator('#eT')).toHaveText('Risolto!', { timeout: 15000 }); expect((await saved(page)).daily.streak).toBe(1); await page.click('#eNext'); await myTurn(page); await expect(page.locator('#sWho')).toContainText('Problema 1');
});

test('keyboard and screen reader: a game without a pointer', async ({ page }) => {
  await open(page); await page.focus('#hTwo'); await page.keyboard.press('Enter'); await page.focus('#uGo'); await page.keyboard.press('Enter'); await myTurn(page);
  await page.focus('#bMenu'); await page.keyboard.press('Enter'); await expect(page.locator('#menu')).toBeVisible(); expect((await look(page)).moves).toEqual([]); await page.keyboard.press('Escape'); await expect(page.locator('#menu')).toBeHidden(); await expect(page.locator('#bMenu')).toBeFocused();
  await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowLeft'); await page.keyboard.press('Enter'); await page.waitForFunction(() => window.__quota.state.moves.length === 1); await expect(page.locator('#live')).toContainText('colonna'); await expect(page.locator('#cols button').nth(3)).toHaveAttribute('aria-label', 'Colonna 4, 1 pedina, Quarzo');
  for (const k of ['1', '4', '1', '4', '1', '4']) { await myTurn(page); const m = (await look(page)).moves.length; await page.keyboard.press(k); await page.waitForFunction((x) => window.__quota.state.moves.length > x, m); }
  await expect(page.locator('#eT')).toHaveText('Vince Quarzo', { timeout: 10000 }); await expect(page.locator('#flat td.q')).toHaveCount(4);
});

test('without WebGL the flat board plays a full match', async ({ page }) => {
  await page.addInitScript(() => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k, ...a) { return /webgl/.test(k) ? null : g.call(this, k, ...a); }; });
  page.on('console', () => { errors = errors.filter((e) => !/WebGL/i.test(e)); });
  await open(page); await expect(page.locator('body')).toHaveClass(/flat/); await page.click('#newGameBtn'); const end = await playOut(page); expect(end.over).toBe(true); await expect(page.locator('#end')).toBeVisible(); errors = errors.filter((e) => !/WebGL/i.test(e));
});

test('a game survives a reload, and works offline with the opponent and the 3D models', async ({ page, context, browserName }) => {
  await open(page); await page.evaluate(() => navigator.serviceWorker.ready); await page.click('#newGameBtn'); await myTurn(page); await tap(page, 3); await page.waitForFunction(() => window.__quota.state.moves.length >= 2); await myTurn(page); const before = (await look(page)).moves;
  await page.waitForFunction(async () => { const k = (await caches.keys()).find((x) => x.startsWith('forza4--')); return k && (await (await caches.open(k)).keys()).length > 30; });
  test.skip(browserName === 'webkit', 'Playwright WebKit cannot reload a service-worker page offline'); await context.setOffline(true); await page.reload(); await page.waitForSelector('body[data-ready]', { timeout: 40000 });
  await expect(page.locator('body')).not.toHaveClass(/flat/); await expect(page.locator('#newGameBtn')).toContainText('Continua'); await page.click('#newGameBtn'); expect((await look(page)).moves).toEqual(before);
  await myTurn(page); await tap(page, 2); await page.waitForFunction((n) => window.__quota.state.moves.length >= n + 2, before.length, { timeout: 20000 });
});

test('sliding chooses the column, letting go outside drops nothing, waiting costs no frames', async ({ page }) => {
  await open(page); await page.click('#hTwo'); await page.click('#uGo'); await myTurn(page); const at = async (c) => { const b = await page.locator('#cols button').nth(c).boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
  await page.mouse.move(...await at(0)); await page.mouse.down(); await page.mouse.move(...await at(5), { steps: 6 }); await page.mouse.up(); await page.waitForFunction(() => window.__quota.state.moves.length === 1); expect((await look(page)).moves).toEqual([5]); await myTurn(page);
  const [x] = await at(2); await page.mouse.move(...await at(2)); await page.mouse.down(); await page.mouse.move(x, 5, { steps: 4 }); await page.mouse.up(); await page.waitForTimeout(200); expect((await look(page)).moves).toEqual([5]);
  await page.waitForTimeout(700); const f = await page.evaluate(() => window.__quota.view.stats.frames); await page.waitForTimeout(1200); expect(await page.evaluate(() => window.__quota.view.stats.frames) - f).toBeLessThan(4);
});

for (const [w, h] of [[320, 568], [375, 553], [390, 844], [844, 390], [667, 331], [768, 1024], [1280, 800]]) test(`everything fits at ${w}x${h}`, async ({ page }) => {
  await page.setViewportSize({ width: w, height: h }); await open(page);
  const inside = async (sel) => { for (const b of await page.locator(sel).evaluateAll((l) => l.filter((e) => e.offsetParent || getComputedStyle(e).position === 'fixed').map((e) => { const r = e.getBoundingClientRect(); return [e.id || e.textContent, r.left, r.top, r.right, r.bottom, r.height]; }))) { expect(b[1], b[0]).toBeGreaterThanOrEqual(-1); expect(b[2], b[0]).toBeGreaterThanOrEqual(-1); expect(b[3], b[0]).toBeLessThanOrEqual(w + 1); expect(b[4], b[0]).toBeLessThanOrEqual(h + 1); } };
  await inside('#home button, #home a, #home h1'); await page.click('#newGameBtn'); await myTurn(page); await inside('#cols button, #bar button, #top button, #status, #bubble');
  const c = await page.locator('#cols button').first().boundingBox(); expect(c.width).toBeGreaterThan(h < 400 ? 30 : 34);
  const cover = await page.evaluate(() => { const a = document.getElementById('cols').getBoundingClientRect(); return [...document.querySelectorAll('#bar button, #bubble')].filter((e) => { const r = e.getBoundingClientRect(); return r.left < a.right && r.right > a.left && r.top < a.bottom - 2 && r.bottom > a.top; }).map((e) => e.id); }); expect(cover).toEqual([]);
});

const overlap = (page, sel) => page.evaluate((q) => { const a = document.getElementById('cols').getBoundingClientRect(), r = document.querySelector(q).getBoundingClientRect(); return r.width > 0 && r.left < a.right - 2 && r.right > a.left + 2 && r.top < a.bottom - 2 && r.bottom > a.top + 2; }, sel);
for (const [w, h] of [[1280, 800], [844, 390], [375, 553]]) test(`a full match at ${w}x${h}, and no card covers the board`, async ({ page }) => {
  await page.setViewportSize({ width: w, height: h }); await open(page, LONG); await page.click('#newGameBtn'); const end = await playOut(page); expect(end.over).toBe(true);
  await expect(page.locator('#end')).toBeVisible(); await page.waitForTimeout(500); expect(await overlap(page, '#end')).toBe(false);
  await page.click('#eRev'); await page.waitForFunction(() => window.__quota.review.done, null, { timeout: 40000 }); await page.waitForTimeout(500); expect(await overlap(page, '#rev')).toBe(false);
});

test('turning the phone with the menu open gives the same board back', async ({ page }) => {
  await open(page); await page.click('#newGameBtn'); await myTurn(page); const box = () => page.locator('#cols').boundingBox(), before = await box();
  await page.click('#bMenu'); for (const s of [{ width: 664, height: 390 }, { width: 390, height: 664 }]) { await page.setViewportSize(s); await page.waitForTimeout(500); expect((await box()).height).toBeGreaterThan(120); }
  const after = await box(); for (const k of ['x', 'y', 'width', 'height']) expect(Math.abs(after[k] - before[k]), k).toBeLessThan(2);
});

test('Miraggio Pass sees a finished game', async ({ page }) => {
  await open(page, LONG); const metric = () => page.evaluate(() => window.MIRAGGIO_CATALOG.find((g) => g.id === 'forza4').metric(localStorage));
  await page.click('#newGameBtn'); expect((await playOut(page)).over).toBe(true);
  await page.goto('/games/miraggio-pass/index.html'); await page.waitForFunction(() => window.MIRAGGIO_CATALOG); expect(await metric()).toBe(1); await expect(page.locator('body')).toContainText('Quota Quattro');
});

test('one frame a second: result and announcements still come on time', async ({ page }) => {
  await page.addInitScript(() => { window.requestAnimationFrame = (f) => setTimeout(() => f(performance.now()), 1000); window.cancelAnimationFrame = clearTimeout; });
  await open(page); await page.click('#hTwo'); await page.click('#uGo');
  for (const k of ['4', '1', '4', '1', '4', '1', '4']) { await myTurn(page); const m = (await look(page)).moves.length; await page.keyboard.press(k); await page.waitForFunction((x) => window.__quota.state.moves.length > x, m); }
  const wait = await page.evaluate(() => new Promise((done) => { const from = performance.now(), i = setInterval(() => { if (document.querySelector('#end.on')) { clearInterval(i); done(performance.now() - from); } }, 50); }));
  expect(wait).toBeLessThan(5000); await expect(page.locator('#live')).toContainText('colonna 4'); await expect(page.locator('#live')).toContainText('Vince Quarzo');
});
