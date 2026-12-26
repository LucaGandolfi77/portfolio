import { expect, test } from '@playwright/test';

const APP = '/games/tetris/index.html';
// density 1: CI draws without a graphics card, and these tests check behaviour, not pixels
test.use({ video: 'off', deviceScaleFactor: 1, viewport: { width: 390, height: 664 }, locale: 'it-IT' });
test.setTimeout(120000);
let errors, foreign;
test.beforeEach(({ page, baseURL }) => {
  errors = []; foreign = [];
  page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('request', (r) => { if (/^https?:/.test(r.url()) && !r.url().startsWith(new URL(baseURL).origin)) foreign.push(r.url()); });
});
test.afterEach(() => { expect(errors).toEqual([]); expect(foreign).toEqual([]); });
const open = async (page, q = '?debug&notut') => { await page.goto(APP + q); await page.waitForSelector('body[data-ready]'); };
const state = (page) => page.evaluate(() => { const g = window.vitralume.app.game; return g && { x: g.piece?.x, y: g.piece?.y, r: g.piece?.r, phase: g.phase, placed: g.placed, mode: g.mode, score: g.score, id: g.puzzle?.id, soft: g.soft }; });
// a match with a known piece and a grid that needs pouring
const setup = (page, board = ['1.1.111'], pieces = [{ shape: 'rod', a: 1 }, { shape: 'flag', a: 2 }], goal = { type: 'panes', n: 2 }) => page.evaluate(([board, pieces, goal]) => { const { app, Game } = window.vitralume; app.begin(new Game({ mode: 'puzzle', puzzle: { id: 'test', ch: 0, n: 1, board, pieces, goal } })); }, [board, pieces, goal]);
// glass cools after a few seconds: on a slow machine that would race the test's next gesture
const stayHot = (page) => page.evaluate(() => { Object.defineProperty(window.vitralume.app.game, 'hotFor', { value: 1e9 }); });
// a flick is judged by its speed, so it is sent in one go: moving the real mouse waits for a frame at every step,
// and without a graphics card that alone turns a flick into a slow pull
const flickBy = (page, dx, dy, steps) => page.evaluate(([dx, dy, steps]) => {
  const x = 195, y = 330, el = document.elementFromPoint(x, y);
  const send = (type, k) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 77, pointerType: 'touch', isPrimary: true, button: type === 'pointermove' ? -1 : 0, buttons: type === 'pointerup' ? 0 : 1, clientX: x + dx * k, clientY: y + dy * k }));
  send('pointerdown', 0); for (let i = 1; i <= steps; i++) send('pointermove', i / steps); send('pointerup', 1);
}, [dx, dy, steps]);
const drag = async (page, dx, dy, ms, steps = 8) => { if (!ms) return flickBy(page, dx, dy, steps); const x = 195, y = 330; await page.mouse.move(x, y); await page.mouse.down(); for (let i = 1; i <= steps; i++) { await page.mouse.move(x + (dx * i) / steps, y + (dy * i) / steps); if (ms) await page.waitForTimeout(ms / steps); } await page.mouse.up(); };

test('touch: drag moves, tap turns, a slow pull never drops, a flick does', async ({ page }) => {
  await open(page); await setup(page); const cell = await page.evaluate(() => window.vitralume.app.view.cellCss);
  await drag(page, cell * 2.05, 4, 200); expect((await state(page)).x).toBe(4);
  await drag(page, -cell * 9, 0, 300); expect((await state(page)).x).toBe(0);
  await page.mouse.click(200, 300); expect((await state(page)).r).toBe(1);
  await drag(page, 0, 150, 700, 14); let s = await state(page); expect(s.placed).toBe(0); expect(s.y).toBeGreaterThan(1); expect(s.soft).toBe(false);
  await drag(page, 120, 130, 0, 5); s = await state(page); expect(s.placed).toBe(0); // a diagonal move is not a drop
  await drag(page, 3, 150, 0, 4); expect((await state(page)).placed).toBe(1);
});
test('touch: a tap on molten glass pours it, a drag keeps the shape', async ({ page }) => {
  await open(page); await setup(page); await stayHot(page); await page.keyboard.press('ArrowLeft'); await drag(page, 0, 150, 0, 4); expect((await state(page)).phase).toBe('hot'); await expect(page.locator('#hint')).toContainText('cola');
  await page.mouse.click(200, 300); await expect.poll(() => page.evaluate(() => window.vitralume.app.game.panes)).toBe(1);
  await setup(page); await stayHot(page); await page.keyboard.press('ArrowLeft'); await drag(page, 0, 150, 0, 4); await drag(page, 40, 0, 0, 4); await expect.poll(async () => (await state(page)).phase).toBe('fall'); expect(await page.evaluate(() => window.vitralume.app.game.panes)).toBe(0);
});
test('the same flick cannot drop two pieces, and a drag cannot reach the next one by accident', async ({ page }) => {
  await open(page); await setup(page, ['8888888'], [{ shape: 'rod', a: 1 }, { shape: 'rod', a: 2 }, { shape: 'rod', a: 3 }]);
  await page.mouse.move(195, 200); await page.mouse.down(); await page.keyboard.press('Space'); await expect.poll(async () => (await state(page)).phase).toBe('fall'); await page.mouse.move(195, 400); await page.mouse.up(); expect((await state(page)).placed).toBe(1);
});
test('keyboard: move with repeat, turn, drop, undo, pause', async ({ page }) => {
  await open(page); await setup(page); await page.keyboard.down('ArrowLeft'); await expect.poll(async () => (await state(page)).x).toBe(0); await page.keyboard.up('ArrowLeft');
  await page.keyboard.press('ArrowUp'); expect((await state(page)).r).toBe(1); await page.keyboard.press('KeyZ'); expect((await state(page)).r).toBe(0); await page.keyboard.press('Space'); expect((await state(page)).placed).toBe(1);
  await page.keyboard.press('KeyU'); expect((await state(page)).placed).toBe(0); await page.keyboard.press('Escape'); await expect(page.locator('#s-pause')).toHaveClass(/on/); await page.keyboard.press('Escape'); await expect(page.locator('#s-game')).toHaveClass(/on/);
});
test('tutorial: four steps with real gestures, then the menu', async ({ page }) => {
  await open(page, '?debug'); const cell = await page.evaluate(() => window.vitralume.app.view.cellCss); const at = (id) => expect.poll(async () => (await state(page))?.id, { timeout: 9000 }).toBe(id); const flick = () => drag(page, 0, 150, 0, 4);
  await at('t1'); await expect(page.locator('#hint')).toContainText('Trascina'); await drag(page, cell * 2.05, 0, 200); await flick();
  await at('t2'); await page.mouse.click(200, 300); const x = (await state(page)).x; await drag(page, cell * (1 - x) - 5, 0, 200); await expect.poll(async () => (await state(page)).x).toBe(1); await flick();
  await at('t3'); await stayHot(page); await drag(page, -cell * 1.1, 0, 200); await flick(); await page.mouse.click(200, 300);
  await at('t4'); await drag(page, cell * 1.1, 0, 200); await flick(); await expect(page.locator('#s-home')).toHaveClass(/on/, { timeout: 9000 });
  await page.reload(); await page.waitForSelector('body[data-ready]'); await expect(page.locator('#s-home')).toHaveClass(/on/);
});
test('every puzzle can be won through the page', async ({ page }) => {
  await open(page); const bad = await page.evaluate(async () => {
    const { app, PUZZLES } = window.vitralume, out = []; for (const p of PUZZLES) { app.puzzle(p); const g = app.game; for (const [r, x, m] of p.sol) { while (g.piece.r !== r) app.act('rotate', null, 1); while (g.piece.x !== x) if (!app.act('move', null, Math.sign(x - g.piece.x))) break; app.act('drop'); if (g.phase === 'hot') app.act(m ? 'melt' : 'cool'); let n = 0; while (!g.done && g.phase !== 'fall' && n++ < 4000) g.step(); app.events(); app.draw(performance.now(), 0.016, true); } if (g.phase !== 'won') out.push(p.id); app.finish(); await new Promise((q) => setTimeout(q, 20)); } return out; });
  expect(bad).toEqual([]); await page.click('#emenu'); await expect(page.locator('#jcount')).toHaveText('30/30');
});
test('after two failures the solution can be shown; it does not count as solved', async ({ page }) => {
  await open(page); await page.click('[data-mode=journey]'); await page.click('#jgrid button');
  for (let k = 0; k < 2; k++) { for (let i = 0; i < 40 && !(await page.evaluate(() => window.vitralume.app.game.done)); i++) { await page.keyboard.press('Space'); await page.waitForTimeout(80); } await expect(page.locator('#s-end')).toHaveClass(/on/); await expect(page.locator('#et')).toHaveText('Pezzi finiti'); if (!k) await page.click('#eagain'); }
  await page.click('#esol'); await expect(page.locator('#hint')).toHaveText('Soluzione'); await expect.poll(() => page.evaluate(() => window.vitralume.app.demo?.k ?? 'end'), { timeout: 25000, intervals: [100] }).toBe('end');
  const s = await state(page); expect(s.phase).toBe('fall'); expect(s.placed).toBe(0); expect(await page.evaluate(() => Object.keys(window.vitralume.app.rec.puzzles).length)).toBe(0);
});
test('endless: an unfinished match is there after a reload; the result enters the records', async ({ page }) => {
  await open(page); await page.click('[data-mode=endless]'); await page.keyboard.press('Space'); await expect.poll(async () => (await state(page)).phase).toBe('fall'); await page.keyboard.press('Space'); await expect.poll(async () => (await state(page)).placed + ((await state(page)).phase === 'fall' ? 10 : 0)).toBe(12);
  await page.waitForTimeout(900); await page.reload(); await page.waitForSelector('body[data-ready]'); await page.click('[data-mode=endless]'); await page.click('#scont'); expect((await state(page)).placed).toBe(2);
  await page.evaluate(() => { const g = window.vitralume.app.game; g.score = 1230; }); for (let i = 0; i < 60 && !(await page.evaluate(() => window.vitralume.app.game.done)); i++) { await page.keyboard.press('Space'); await page.waitForTimeout(60); }
  await expect(page.locator('#s-end')).toHaveClass(/on/, { timeout: 8000 }); await expect(page.locator('#et')).toHaveText('La fornace è piena'); await page.click('#emenu'); await expect(page.locator('[data-mode=endless] i')).not.toBeEmpty();
});
test('daily and calm start and are what they say', async ({ page }) => {
  await open(page); await page.click('[data-mode=daily]'); expect((await state(page)).mode).toBe('daily'); await expect(page.locator('#hudsub')).toContainText('45'); await page.click('#bpause'); await page.click('#pmenu');
  await page.click('[data-mode=calm]'); const a = await state(page); await page.waitForTimeout(1500); expect((await state(page)).y).toBe(a.y); await page.keyboard.press('Space'); await page.waitForTimeout(900); await page.keyboard.press('KeyU'); expect((await state(page)).placed).toBeLessThanOrEqual(1);
});
for (const [w, h] of [[320, 568], [390, 664], [844, 342], [1280, 800]]) for (const locale of ['it-IT', 'en-GB']) test.describe(`${w}x${h} ${locale}`, () => {
  test.use({ viewport: { width: w, height: h }, locale });
  test('everything fits and buttons are large enough', async ({ page }) => {
    await open(page); const check = (sel) => page.evaluate((s) => [...document.querySelectorAll(`${s} button, ${s} a, ${s} select`)].filter((n) => n.offsetParent && !n.closest('.scroll')).map((n) => { const r = n.getBoundingClientRect(); return { t: n.id || n.textContent.trim().slice(0, 20), ok: r.left >= -1 && r.top >= -1 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1 && r.width >= 44 && r.height >= 43.5, r: [r.x, r.y, r.width, r.height].map(Math.round), cut: n.scrollWidth > n.clientWidth + 1 }; }).filter((q) => !q.ok || q.cut), sel);
    await page.waitForTimeout(600); await expect.poll(() => check('#s-home')).toEqual([]);
    await page.click('[data-mode=journey]'); await page.waitForTimeout(600); for (let c = 1; c <= 5; c++) { await page.click(`#jtabs button:nth-child(${c})`); await page.waitForTimeout(60); await expect.poll(() => check('#s-journey')).toEqual([]); }
    expect(await page.evaluate(() => { const n = document.querySelector('#jtabs'); return n.scrollWidth - n.clientWidth; })).toBeLessThanOrEqual(0);
    await page.click('#jgrid button'); await page.waitForTimeout(600); await expect.poll(() => check('#s-game')).toEqual([]);
    for (const btns of [false, true]) { const o = await page.evaluate((b) => { const { app } = window.vitralume; app.settings.buttons = b; app.apply(); const r = app.boardRect, hud = [...document.querySelectorAll('#hud > *, #buttons button')].filter((n) => n.offsetParent).map((n) => n.getBoundingClientRect()); const L = r.x - r.cell / 2, R = r.x + r.cell * 7.5, T = r.y - r.cell / 2, B = r.y + r.cell * 13.5; return { inside: L >= -1 && T >= -1 && R <= innerWidth + 1 && B <= innerHeight + 1, hits: hud.filter((q) => q.right > L + 1 && q.left < R - 1 && q.bottom > T + 1 && q.top < B - 1).length, cell: r.cell }; }, btns); expect(o.inside).toBe(true); expect(o.hits).toBe(0); expect(o.cell).toBeGreaterThan(20); await expect.poll(() => check('#s-game')).toEqual([]); }
    await page.click('#bpause'); await page.waitForTimeout(600); await expect.poll(() => check('#s-pause')).toEqual([]); await page.click('#s-pause [data-go=settings]'); await page.waitForTimeout(600); await expect.poll(() => check('#s-settings')).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
});
test('without WebGL 2 the game is still playable', async ({ page }) => { await open(page, '?debug&notut&flat'); await setup(page); await page.waitForTimeout(300); await page.keyboard.press('Space'); expect((await state(page)).placed).toBe(1); });
test('reduced motion and transparency are respected', async ({ page }) => { await page.emulateMedia({ reducedMotion: 'reduce' }); await open(page); expect(await page.evaluate(() => [window.vitralume.app.view.calm, document.documentElement.classList.contains('less')])).toEqual([true, true]); });
