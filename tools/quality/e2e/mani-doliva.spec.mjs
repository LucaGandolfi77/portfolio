import { expect, test } from '@playwright/test';

/* Mani d'Oliva is a single-file canvas game, served from the repo. */
const APP = '/games/mani-doliva/';
test.use({ video: 'off', viewport: { width: 390, height: 664 } });

let errors;
test.beforeEach(async ({ page }) => {
  errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.clock.install({ time: 0 });
  await page.goto(APP);
  await page.waitForFunction(() => window.__dbg);
  // the game only moves when a test moves the clock, so a slow machine changes nothing
  await page.clock.pauseAt(60_000);
});
test.afterEach(() => expect(errors).toEqual([]));

const dbg = (page, fn) => page.evaluate(fn);
const run = (page, ms) => page.clock.runFor(ms);
/** Advances the game in short steps until the condition holds. */
async function until(page, fn) {
  for (let i = 0; i < 100; i++) {
    if (await dbg(page, fn)) return;
    await run(page, 100);
  }
  throw new Error(`never happened: ${fn}`);
}
const state = (page) => dbg(page, () => {
  const { scene, P, S } = window.__dbg;
  return { scene, pen: S?.i ?? 0, dive: P?.dive ? [P.dive.c, P.dive.r] : null };
});
/** Game coordinates (360 x 640) to page coordinates. */
const at = (page, x, y) => dbg(page, () => [innerWidth, innerHeight])
  .then(([w, h]) => { const s = Math.min(w / 360, h / 640); return [(w - 360 * s) / 2 + x * s, (h - 640 * s) / 2 + y * s]; });
/** A finger stays down for a few frames, like a real tap. */
async function tap(page, x = 180, y = 560) {
  await page.mouse.move(...await at(page, x, y));
  await page.mouse.down();
  await run(page, 80);
  await page.mouse.up();
}
async function swipe(page, dx, dy) {
  await page.mouse.move(...await at(page, 180, 480));
  await page.mouse.down();
  await page.mouse.move(...await at(page, 180 + dx, 480 + dy), { steps: 2 });
  await page.mouse.up();
}
async function toIntro(page) {
  await tap(page, 180, 392); // NUOVA CARRIERA
  expect((await state(page)).scene).toBe('intro');
  await run(page, 350);
}

test('the tap that starts a season does not dive, and the first swipe counts', async ({ page }) => {
  await toIntro(page);
  await tap(page);
  expect(await state(page)).toEqual({ scene: 'pen', pen: 1, dive: null });
  await swipe(page, -90, -45);
  expect((await state(page)).dive).toEqual([0, 0]);
});

test('the tap that closes the slot does not dive, and the next swipe counts', async ({ page }) => {
  await toIntro(page);
  await tap(page);
  await dbg(page, () => window.__dbg.openSlot(false));
  await until(page, () => window.__dbg.SL().done && window.__dbg.SL().doneT > 0.5);
  await tap(page);
  expect(await state(page)).toEqual({ scene: 'pen', pen: 2, dive: null });
  await swipe(page, 90, 40);
  expect((await state(page)).dive).toEqual([2, 1]);
});

test('a finger already down when the next penalty starts does not dive', async ({ page }) => {
  await toIntro(page);
  await tap(page);
  await until(page, () => window.__dbg.P.phase === 'result');
  await page.mouse.move(...await at(page, 180, 480));
  await page.mouse.down();
  await until(page, () => window.__dbg.S.i === 2);
  await page.mouse.up();
  expect(await state(page)).toEqual({ scene: 'pen', pen: 2, dive: null });
});

test('a tap during the run-up still keeps the keeper in the middle', async ({ page }) => {
  await toIntro(page);
  await tap(page);
  await tap(page);
  expect((await state(page)).dive).toEqual([1, 1]);
});
