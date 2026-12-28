import { expect, test } from '@playwright/test';

const APP = '/games/anolini/'; // also tells scripts/ci-e2e-scope.mjs which game this spec covers
const url = process.env.ANOLINI_URL || APP;
test.use({ hasTouch: true, viewport: { width: 390, height: 844 }, locale: 'it-IT', serviceWorkers: 'block' });
const KEY = 'casa-anolini-v1';

/* The hand of the player: points are given on the table, in the units of the game. */
async function hand(page, browserName) {
  const touch = browserName === 'chromium' ? await page.context().newCDPSession(page) : null;
  /* one question to the page for a whole gesture: on a slow machine every question waits for a frame */
  const pixels = (pts) => page.evaluate((pts) => { const c = globalThis.__casa, y = c.cur.height(); return pts.map(([x, z]) => { const q = c.stage.screen(x, y, z); return [q.x, q.y]; }); }, pts);
  const send = async (type, p) => {
    if (touch) return touch.send('Input.dispatchTouchEvent', { type: { down: 'touchStart', move: 'touchMove', up: 'touchEnd' }[type], touchPoints: p && type !== 'up' ? [{ x: p[0], y: p[1] }] : [] });
    if (p) await page.mouse.move(p[0], p[1]); if (type === 'down') await page.mouse.down(); if (type === 'up') await page.mouse.up();
  };
  const raw = async (pts, hold = 0) => { for (const [i, p] of pts.entries()) await send(i ? 'move' : 'down', p); if (hold) await page.waitForTimeout(hold); await send('up'); };
  /* down and up leave together: on a slow machine two separate messages would become a long press */
  const dab = async (x, z) => { const [p] = await pixels([[x, z]]); await Promise.all([send('down', p), send('up', p)]); };
  const drag = async (pts, hold) => { await raw(await pixels(pts), hold); };
  return { raw, drag, dab, pixels, send };
}
const title = (page) => page.locator('#title'), percent = async (page) => Number(await page.locator('#pencil').getAttribute('aria-valuenow'));
const circle = (r, n = 40, cx = 0, cz = 0) => Array.from({ length: n }, (_, i) => [cx + r * Math.cos(i * 0.4), cz + r * Math.sin(i * 0.4)]);
const X = (i) => (i - 2) * 0.845;
const seed = (page, save) => page.addInitScript(([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, v); }, [KEY, JSON.stringify(save)]);
const at = (step, more = {}) => ({ v: 2, moves: [], step, work: 0, filled: Array(5).fill(step > 2), folded: step > 3, cut: Array(5).fill(step > 3), cooked: step > 4 ? 'right' : null, open: true, sound: false, ...more });

const tapper = (browserName) => (l) => (browserName === 'chromium' ? l.tap() : l.click());
const watch = (page) => { const errors = []; page.on('pageerror', (e) => errors.push(e.message)); return errors; };

/* The dinner by hand, in four parts that start where the one before ends. The next test plays it all in one go. */
test('Casa Anolini — cena con le dita, 1: quaderno e ricarica', async ({ page, browserName }) => {
  test.setTimeout(120000);
  const errors = watch(page); await page.goto(url);
  const h = await hand(page, browserName), tap = tapper(browserName);
  /* il quaderno si apre da solo la prima volta */
  await expect(page.locator('#book')).toBeVisible(); await expect(page.locator('#book h2').first()).toHaveText('Anolini in brodo');
  await tap(page.locator('.go').first()); await expect(page.locator('#book')).toBeHidden(); await expect(title(page)).toHaveText('Mescola farina e uova');
  /* un tocco fermo non impasta */
  await h.drag([[0.4, 0.4]]); expect(await percent(page)).toBe(0);
  await h.drag(circle(0.75)); await expect.poll(() => percent(page)).toBeGreaterThan(15); const before = await page.evaluate(() => Math.round(globalThis.__casa.game.s.work * 100)); // the pencil line follows a frame later
  /* ricaricando a metà del passo il lavoro resta */
  await page.reload(); await expect(title(page)).toHaveText('Mescola farina e uova'); await expect.poll(() => percent(page)).toBe(before);
  expect(errors).toEqual([]);
});

test('Casa Anolini — cena con le dita, 2: impasto', async ({ page, browserName }) => {
  test.setTimeout(120000); await seed(page, at(0));
  const errors = watch(page); await page.goto(url); await expect(title(page)).toHaveText('Mescola farina e uova');
  const h2 = await hand(page, browserName);
  /* short arcs: a finger that never lifts goes on into the kneading, and on a slow machine a whole turn is long enough for that */
  for (let i = 0; i < 30 && await title(page).textContent() === 'Mescola farina e uova'; i++) await h2.drag(circle(0.7, 80).slice((i % 8) * 8, (i % 8) * 8 + 9));
  await expect(title(page)).toHaveText('Lavora la pasta'); await expect.poll(() => page.evaluate(() => globalThis.__casa.cur.gather)).toBe(1);
  for (let i = 0; i < 25 && await title(page).textContent() === 'Lavora la pasta'; i++) await h2.drag([[-0.4, 0.4], [-0.2, 0.2], [0, 0], [0.2, -0.2], [0.4, -0.4]]);
  await expect(title(page)).toHaveText('Tira la sfoglia', { timeout: 20000 });
  expect(errors).toEqual([]);
});

test('Casa Anolini — cena con le dita, 3: sfoglia, ripieno e taglio', async ({ page, browserName }) => {
  test.setTimeout(120000); await seed(page, at(1));
  const errors = watch(page); await page.goto(url); await expect(title(page)).toHaveText('Tira la sfoglia');
  const h2 = await hand(page, browserName);
  for (let i = 0; i < 40 && await percent(page) < 100 && await title(page).textContent() === 'Tira la sfoglia'; i++) await h2.drag(i % 3 ? [[0, -1], [0, -0.5], [0, 0], [0, 0.5], [0, 1], [0, 0.5], [0, 0], [0, -0.5], [0, -1]] : [[-1, 0], [-0.5, 0], [0, 0], [0.5, 0], [1, 0], [0, 0], [-1, 0]]);
  await expect(title(page)).toHaveText('Posa il ripieno', { timeout: 20000 }); await expect.poll(() => page.evaluate(() => globalThis.__casa.cur.k)).toBe(1);
  /* un tocco breve non basta, tenendo premuto cade una noce */
  await h2.dab(X(0), 0.47); expect(await percent(page)).toBe(0);
  for (let i = 0; i < 5; i++) { const [p] = await h2.pixels([[X(i), 0.47]]); await h2.send('down', p); await expect.poll(() => page.evaluate((i) => globalThis.__casa.game.s.filled[i], i), { timeout: 20000 }).toBe(true); await h2.send('up'); }
  await expect(title(page)).toHaveText('Copri con il lembo', { timeout: 20000 });
  await h2.drag([[0, -0.9], [0, -0.8]]); await expect(title(page)).toHaveText('Copri con il lembo');
  await h2.drag([[0, -0.9], [0, -0.4], [0, 0.1], [0, 0.6]]); await expect(title(page)).toHaveText('Taglia con lo stampo', { timeout: 20000 });
  await expect.poll(() => page.evaluate(() => { const s = globalThis.__casa.stage; return Math.abs(s.view.z - s.goal.z); })).toBeLessThan(0.01);
  for (let i = 0; i < 5; i++) await h2.drag([[X(i), 0.47]]);
  await expect(title(page)).toHaveText('Versa nel brodo', { timeout: 20000 });
  expect(errors).toEqual([]);
});

test('Casa Anolini — cena con le dita, 4: cottura e tavola', async ({ page, browserName }) => {
  test.setTimeout(120000); await seed(page, at(4));
  const errors = watch(page); await page.goto(url); await expect(title(page)).toHaveText('Versa nel brodo');
  const h2 = await hand(page, browserName), action = page.locator('#action'), tap = tapper(browserName);
  /* lasciato a metà strada il tagliere torna indietro */
  await h2.drag([[14, 2.7], [14, 2.4]]); await expect(title(page)).toHaveText('Versa nel brodo');
  await h2.drag([[14, 2.7], [14, 2], [14, 1.4], [14, 0.9]]); await expect(title(page)).toHaveText('Lasciali andare');
  /* troppo presto: niente rimproveri, si aspetta e basta */
  const skim = () => page.evaluate(() => { const c = globalThis.__casa.cur; return [14 + c.sk.x, c.sk.z]; });
  await h2.drag([await skim(), [15, 0.6], [14, -0.3]]); await expect(title(page)).toHaveText(/Ancora un momento|Lasciali andare/); expect(await page.evaluate(() => globalThis.__casa.game.s.step)).toBe(4);
  await expect(title(page)).toHaveText('Sono a galla', { timeout: 60000 });
  await h2.drag([await skim(), [15, 0.6], ...circle(0.8, 24, 14, -0.3)]); await expect(title(page)).toHaveText('Una grattugiata', { timeout: 20000 });
  await page.locator('[data-pick="cloth:righe"]').click(); await page.locator('[data-pick="plate:salvia"]').click();
  for (let i = 0; i < 20 && await title(page).textContent() === 'Una grattugiata'; i++) await h2.drag([[27.5, 0.2], [28.5, 0.4], [27.5, 0.6], [28.5, 0.8], [27.5, 0.5]]);
  await expect(title(page)).toHaveText('Buon appetito'); await expect(action).toHaveText('Cucina ancora');
  const book = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)).book, KEY); expect(book.parma).toMatchObject({ times: 1, last: { cloth: 'righe', plate: 'salvia' } });
  /* tocco subito dopo uno scorrimento veloce, senza pause: non deve perdersi */
  await expect.poll(() => page.evaluate(() => { const s = globalThis.__casa.stage; return Math.abs(s.view.el - s.goal.el); })).toBeLessThan(0.1);
  await h2.raw([[200, 260], [200, 200], [200, 120]]); await tap(action);
  await expect(title(page)).toHaveText('Mescola farina e uova'); expect(await percent(page)).toBe(0);
  expect(errors).toEqual([]);
});

test('Casa Anolini — a cena si mangia, con il dito e con la tastiera', async ({ page, browserName }) => {
  test.setTimeout(120000); await seed(page, at(5, { cheese: 1, served: true }));
  const errors = watch(page); await page.goto(url); await expect(title(page)).toHaveText('Buon appetito');
  const h = await hand(page, browserName), eaten = () => page.evaluate(() => globalThis.__casa.game.s.eaten.filter(Boolean).length);
  const plate = () => page.evaluate(() => { const q = globalThis.__casa.stage.screen(28, 0.4, 0.4); return [q.x, q.y]; });
  /* disegnare sul vetro non tocca il piatto, nemmeno se il dito ci finisce sopra */
  const [x, y] = await plate(); await h.raw([[120, 160], [160, 180], [180, 240], [x, y]]); expect(await eaten()).toBe(0); expect(await page.evaluate(() => Math.min(...globalThis.__casa.game.supper.glass.f))).toBeLessThan(0.3);
  /* un tocco, un anolino; ricaricando a metà il piatto resta com'era */
  for (let i = 1; i <= 4; i++) { await h.raw([await plate()]); await expect.poll(eaten).toBe(i); }
  await page.evaluate(() => globalThis.__casa.game.save()); await page.reload(); await expect(title(page)).toHaveText('Buon appetito'); expect(await eaten()).toBe(4); expect(await page.evaluate(() => globalThis.__casa.game.supper.served.filter((q) => q.visible).length)).toBe(5);
  await page.locator('#scene').focus(); for (let i = 5; i <= 9; i++) { await page.keyboard.press('Space'); await expect.poll(eaten).toBe(i); }
  await expect(title(page)).toHaveText('Piatto pulito', { timeout: 20000 }); await h.raw([await plate()]); expect(await eaten()).toBe(9);
  await tapper(browserName)(page.locator('#action')); await expect(title(page)).toHaveText('Mescola farina e uova'); expect(await eaten()).toBe(0); expect(errors).toEqual([]);
});

test('Casa Anolini — su un telefono lento un tocco vale una volta sola', async ({ page }) => {
  await seed(page, at(5, { cheese: 1, served: true })); await page.goto(url); await expect(page.locator('#action')).toHaveText('Cucina ancora');
  /* il click del browser arriva quasi un secondo dopo il dito */
  const busy = await page.evaluate(async () => {
    const b = document.querySelector('#action'), r = b.getBoundingClientRect(), at = { bubbles: true, isPrimary: true, button: 0, pointerId: 7, detail: 1, clientX: r.x + r.width / 2, clientY: r.y + r.height / 2 };
    b.dispatchEvent(new PointerEvent('pointerdown', at)); b.dispatchEvent(new PointerEvent('pointerup', at)); await new Promise((ok) => setTimeout(ok, 900)); b.dispatchEvent(new MouseEvent('click', at)); return globalThis.__casa.busy;
  });
  await expect(title(page)).toHaveText('Mescola farina e uova'); expect(busy).toBe(false);
});

test('Casa Anolini — «Dammi una mano» porta a tavola i tortelli', async ({ page }) => {
  test.setTimeout(240000); await seed(page, at(0, { recipe: 'erbetta', work: 0.4, calm: true }));
  /* every title is written down when it changes, so a short step cannot be missed */
  await page.addInitScript(() => { const seen = globalThis.__titles = []; new MutationObserver(() => { const q = document.querySelector('#title')?.textContent; if (q && q !== seen.at(-1)) seen.push(q); }).observe(document, { childList: true, characterData: true, subtree: true }); });
  await page.goto(url); const action = page.locator('#action');
  await expect.poll(async () => { if (await action.textContent() === 'Dammi una mano') await action.click(); return page.evaluate(() => globalThis.__casa?.game.s.served); }, { timeout: 200000, intervals: [250] }).toBe(true);
  const seen = await page.evaluate(() => globalThis.__titles), order = ['Lavora la pasta', 'Tira la sfoglia', 'Posa il ripieno', 'Copri con il lembo', 'Passa la rotella', 'Versa nell’acqua', 'Una grattugiata'];
  expect(seen.filter((q) => order.includes(q))).toEqual(order);
});

test('Casa Anolini — tastiera e salvataggi vecchi', async ({ page }) => {
  test.setTimeout(120000); await seed(page, { step: 3, moves: [0, 1], sound: false, folded: true }); await page.goto(url);
  await expect(title(page)).toHaveText('Taglia con lo stampo'); expect(await page.evaluate(() => globalThis.__casa.game.s.cut.filter(Boolean).length)).toBe(1); const scene = page.locator('#scene'); await scene.focus();
  for (let i = 0; i < 6 && await title(page).textContent() === 'Taglia con lo stampo'; i++) { await page.keyboard.press('Space'); await page.waitForTimeout(250); }
  await expect(title(page)).toHaveText('Versa nel brodo', { timeout: 20000 });
  await scene.focus(); for (let i = 0; i < 14 && await title(page).textContent() === 'Versa nel brodo'; i++) { await page.keyboard.press('ArrowUp'); if (i < 2) await page.waitForTimeout(1600); /* chi preme piano non perde il vassoio */ if (i === 1) expect(await page.evaluate(() => globalThis.__casa.cur.tp.z)).toBeLessThan(2.5); }
  await expect(title(page)).toHaveText('Lasciali andare');
  await page.locator('#options').focus(); await page.keyboard.press('Enter'); await page.locator('[data-lang="en"]').focus(); await page.keyboard.press('Enter'); await expect(title(page)).toHaveText(/Let them go|They are floating/); await page.keyboard.press('Escape'); await expect(page.locator('#settings')).toBeHidden();
});

for (const [name, viewport, save] of [['320x568', { width: 320, height: 568 }, at(5, { cheese: 0.4 })], ['320x568 grande', { width: 320, height: 568 }, at(5, { cheese: 0.4, big: true })], ['667x375', { width: 667, height: 375 }, at(4)], ['667x375 grande', { width: 667, height: 375 }, at(5, { cheese: 0.4, big: true })], ['568x320', { width: 568, height: 320 }, at(5, { cheese: 0.4 })], ['844x390 grande', { width: 844, height: 390 }, at(5, { cheese: 0.4, big: true })], ['320x568 a cena, grande', { width: 320, height: 568 }, at(5, { cheese: 1, served: true, big: true })], ['568x320 a cena', { width: 568, height: 320 }, at(5, { cheese: 1, served: true })]]) {
  test(`Casa Anolini — tutto a portata di dito, ${name}`, async ({ page }) => {
    await page.setViewportSize(viewport); await seed(page, save); await page.goto(url); await expect(title(page)).not.toBeEmpty();
    /* un carattere più largo di quello del Mac, come può capitare su altri dispositivi */
    await page.addStyleTag({ content: ':root{--hand:"DejaVu Sans",Verdana,sans-serif;font-family:"DejaVu Serif",Verdana,serif!important}' }); await page.waitForTimeout(400);
    const bad = await page.evaluate(() => { const out = [], W = innerWidth, H = innerHeight, side = document.querySelector('#paper').getBoundingClientRect(); for (const el of document.querySelectorAll('button:not(dialog *),#title,#hint')) { const r = el.getBoundingClientRect(); if (r.left < -0.5 || r.right > W + 0.5 || r.top < -0.5 || r.bottom > H + 0.5) out.push(`${el.id || el.dataset.pick} esce`); if (el.tagName === 'BUTTON' && (r.width < 43 || r.height < 43)) out.push(`${el.id || el.dataset.pick} piccolo`); if (el.scrollWidth > el.clientWidth + 1) out.push(`${el.id} tagliato`); } const f = globalThis.__casa.stage.free; if (f.h < 110 || f.w < 200) out.push(`tavolo ${f.w}x${f.h}`); if (document.documentElement.scrollWidth > W) out.push('pagina larga'); return out; });
    expect(bad).toEqual([]);
  });
}
for (const [width, height] of [[320, 568], [844, 390], [667, 375], [568, 320]]) test(`Casa Anolini — il quaderno mostra subito il pulsante, ${width}x${height}`, async ({ page }) => {
  await page.setViewportSize({ width, height }); await page.goto(url); await expect(page.locator('#book')).toBeVisible(); await page.waitForTimeout(400);
  const go = await page.locator('.leaf .go').first().boundingBox(), box = await page.locator('.pages').boundingBox();
  expect(go.height).toBeGreaterThanOrEqual(43); expect(go.y).toBeGreaterThanOrEqual(box.y); expect(go.y + go.height).toBeLessThanOrEqual(box.y + box.height + 0.5);
});
test.describe('senza rete', () => {
  test.use({ serviceWorkers: 'allow' });
  test('Casa Anolini — si apre e si gioca offline', async ({ page, context, browserName }) => {
    test.skip(browserName !== 'chromium', 'setOffline ferma anche il service worker in WebKit'); test.setTimeout(90000);
    await page.goto(url); await page.evaluate(() => navigator.serviceWorker.ready); await expect.poll(() => page.evaluate(async () => { for (const k of await caches.keys()) if (k.startsWith('anolini--')) return (await (await caches.open(k)).keys()).length; return 0; }), { timeout: 30000 }).toBeGreaterThan(15);
    await page.reload(); await context.setOffline(true); await page.evaluate((v) => { Object.assign(globalThis.__casa.game.s, v); }, at(4)); await page.reload(); await expect(title(page)).toHaveText('Versa nel brodo'); await page.locator('#action').click(); await expect(title(page)).toHaveText('Lasciali andare', { timeout: 20000 });
  });
});
