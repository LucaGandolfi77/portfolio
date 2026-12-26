import { existsSync } from 'node:fs';
import { expect, test, webkit } from '@playwright/test';
import { lightGL } from './helpers/light-gl.mjs';

/* Scalpel 2 is static: no build step, served from the repo. The hands are the game's own Bot, but
   here it only says where a finger should go: every gesture is a real touch on the real page. */
const APP = '/games/scalpel-2/';
test.use({ deviceScaleFactor: 1, video: 'off', viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, locale: 'it-IT', serviceWorkers: 'block' });
test.setTimeout(150_000);
test.describe.configure({ mode: 'default' }); // one at a time: every page is a full 3D scene

function collectErrors(page) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('response', (r) => { if (r.url().includes(APP) && r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });
  return errors;
}
const ready = (page) => page.waitForFunction(() => window.__scalpel2?.ready, null, { timeout: 40_000 });
const open = async (page, base = '') => { await lightGL(page); await page.goto(base + APP); await ready(page); };
const saved = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('scalpel2_save')));

async function finger(page) {
  if (page.context().browser().browserType().name() === 'chromium') {
    const cdp = await page.context().newCDPSession(page), send = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
    return { down: (x, y) => send('touchStart', [{ x, y }]), move: (x, y) => send('touchMove', [{ x, y }]), up: () => send('touchEnd', []) };
  }
  const fire = (type) => (x = null, y = null) => page.evaluate(([t, px, py]) => {
    const [cx, cy] = window.__fingerAt = px === null ? window.__fingerAt : [px, py];
    const el = window.__fingerOn && t !== 'pointerdown' ? window.__fingerOn : document.elementFromPoint(cx, cy);
    window.__fingerOn = el; el?.dispatchEvent(new PointerEvent(t, { bubbles: true, cancelable: true, pointerId: 7, pointerType: 'touch', isPrimary: true, clientX: cx, clientY: cy }));
  }, [type, x, y]);
  return { down: fire('pointerdown'), move: fire('pointermove'), up: fire('pointerup') };
}

/** From the title to the first incision, as a new player. */
async function firstSteps(page) {
  await page.locator('.main').first().tap();
  for (let i = 0; i < 40 && !(await page.evaluate(() => window.__scalpel2.s.running)); i++) {
    const skip = page.locator('#screen .thin:visible, #screen .main:visible').first();
    if (await skip.count()) await skip.tap({ timeout: 2000 }).catch(() => {});
    await page.waitForTimeout(300);
  }
  await page.waitForFunction(() => window.__scalpel2.s.running, null, { timeout: 30_000 });
}

/** Plays the running operation with one finger until `until` says so. */
async function operate(page, { until = () => false, pick = 0 } = {}) {
  await page.evaluate(async (choice) => {
    const { Bot } = await import('/games/scalpel-2/js/sim/bot.js');
    const app = window.__scalpel2; let bot; let op; let t = 0;
    window.__want = () => {
      const s = app.s; if (app.at !== 'op' || !s.op || !s.running) return { at: app.at };
      if (s.op !== op) { op = s.op; t = op.t; bot = new Bot(op, { pick: choice }); }
      let c = {}; const n = Math.max(1, Math.round((op.t - t) * 60)); t = op.t;
      for (let i = 0; i < n; i++) c = { ...bot.step(1 / 60) };
      if (c.down) { const q = s.stage.toScreen(c.x, c.y, s.field.workZ), f = s.offset(); c.px = q.x - f.x; c.py = q.y - f.y; }
      return { ...c, cur: op.tool, phase: op.pi, at: app.at };
    };
  }, pick);
  const f = await finger(page), end = Date.now() + 200_000; let down = false;
  while (Date.now() < end) {
    const w = await page.evaluate(() => window.__want());
    if (w.at !== 'op' || until(w)) break;
    if (w.choose != null) { await page.locator('.opt').nth(w.choose).tap({ timeout: 3000 }).catch(() => {}); continue; }
    if (w.tool && w.tool !== w.cur) { if (down) { await f.up(); down = false; } await page.locator(`[data-tool=${w.tool}]`).tap(); continue; }
    if (w.hold != null && !down) await page.locator('#hold').tap();
    if (w.down) { await (down ? f.move : f.down)(w.px, w.py); down = true; } else if (down) { await f.up(); down = false; } else await page.waitForTimeout(8);
  }
  if (down) await f.up();
}

async function wholeOperation(page, base) {
  const errors = collectErrors(page);
  await open(page, base); await expect(page.locator('#screen')).toContainText(/fantasia/i);
  await firstSteps(page); await operate(page);
  await expect(page.locator('.tot')).toBeVisible({ timeout: 15_000 });
  const s = await saved(page); expect(s.done.vetro.total).toBeGreaterThan(50); expect(s.open).toBe(2); expect(s.choices.length).toBe(1);
  await page.reload(); await ready(page); expect((await saved(page)).done.vetro.total).toBe(s.done.vetro.total);
  await page.evaluate(() => window.__scalpel2.go('log')); await expect(page.locator('#screen')).toContainText('Il nodo');
  expect(errors).toEqual([]);
}

test('a new player completes the first operation by touch, and it is still there after a reload', async ({ page }, info) => { test.skip(info.project.name !== 'mobile-chromium', 'once is enough'); test.setTimeout(300_000); await wholeOperation(page); });

test('same operation in WebKit', async ({ baseURL }, info) => {
  test.skip(info.project.name !== 'mobile-chromium' || !existsSync(webkit.executablePath()), 'needs a local WebKit');
  const browser = await webkit.launch(); try { const c = await browser.newContext({ permissions: [], viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, locale: 'it-IT', serviceWorkers: 'block' }); await wholeOperation(await c.newPage(), baseURL); } finally { await browser.close(); }
});

test('page hidden: the operation waits, and resumes where it was', async ({ page }) => {
  await open(page); await firstSteps(page);
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { get: () => true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
  expect(await page.evaluate(() => window.__scalpel2.at)).toBe('pause');
  const t = await page.evaluate(() => window.__scalpel2.s.op.t); await page.waitForTimeout(700); expect(await page.evaluate(() => window.__scalpel2.s.op.t)).toBe(t);
  await page.evaluate(() => { delete document.hidden; }); await page.locator('#screen .main').first().tap();
  await expect.poll(() => page.evaluate(() => window.__scalpel2.s.op.t)).toBeGreaterThan(t);
});

test('lost operation: it can be resumed from the phase where it went wrong', async ({ page }) => {
  test.setTimeout(300_000);
  await open(page); await firstSteps(page); await operate(page, { until: (w) => w.phase >= 2 });
  await page.evaluate(() => { const { op } = window.__scalpel2.s; window.__lost = op; op.st = 0.01; op.addBleeder({ x: 0, y: 0, rate: 9 }); });
  await page.waitForFunction(() => window.__scalpel2.at === 'failed', null, { timeout: 120_000 });
  const phase = await page.evaluate(() => window.__lost.pi);                       // where it went wrong: the last gesture may still have closed a phase
  await page.locator('#screen .main').first().tap();
  await page.waitForFunction(() => window.__scalpel2.s.running, null, { timeout: 30_000 });
  expect(await page.evaluate(() => window.__scalpel2.s.op.pi)).toBeLessThanOrEqual(phase); expect(await page.evaluate(() => window.__scalpel2.s.op.st)).toBeGreaterThan(20);
});

test('playing again brings a different case, kept when the operation is restarted', async ({ page }) => {
  const errors = collectErrors(page);
  await page.addInitScript(() => { if (!localStorage.getItem('scalpel2_save')) localStorage.setItem('scalpel2_save', JSON.stringify({ v: 2, open: 2, scene: { prologue: 1, vetro: 1 }, done: { vetro: { total: 80, rank: 2, level: 'mosso', plays: 1 } } })); });
  await open(page); const running = () => page.waitForFunction(() => window.__scalpel2.s.running, null, { timeout: 30_000 }), which = () => page.evaluate(() => window.__scalpel2.s.def.vid);
  await page.evaluate(() => { window.__scalpel2.play('vetro'); }); await running(); const first = await which(); expect(['altra', 'pipa']).toContain(first); expect((await saved(page)).vary.vetro).toBeGreaterThan(0);
  await page.evaluate(() => { window.__scalpel2.restart(); }); await running(); expect(await which()).toBe(first);
  await page.evaluate(() => { window.__scalpel2.s.stop(); window.__scalpel2.play('vetro'); }); await running(); expect(await which()).not.toBe(first); expect(errors).toEqual([]);
});

test('save of the old game: kept intact, and the player is told', async ({ page }) => {
  const old = JSON.stringify({ chapter: 3, completed: ['a'], settings: { lang: 'en' } });
  await page.addInitScript((s) => { if (!localStorage.getItem('scalpel2_save_v0')) localStorage.setItem('scalpel2_save', s); }, old);
  await open(page); expect(await page.evaluate(() => localStorage.getItem('scalpel2_save_v0'))).toBe(old);
  await page.locator('.main').first().tap(); await expect(page.locator('#screen')).toBeVisible();
});

test.describe('offline', () => {
  test.use({ serviceWorkers: 'allow' });
  test('after the first visit the game opens and plays without network', async ({ page, context }) => {
    await open(page); await page.evaluate(() => navigator.serviceWorker.ready); await page.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 30_000 });
    await context.setOffline(true); await page.reload(); await ready(page); await firstSteps(page);
    expect(await page.evaluate(() => window.__scalpel2.s.op.def.id)).toBe('vetro'); await context.setOffline(false);
  });
});

for (const [name, size] of Object.entries({ portrait: { width: 375, height: 667 }, landscape: { width: 844, height: 390 } })) {
  test(`${name}: controls stay on screen and are big enough for a thumb`, async ({ page }) => {
    await page.setViewportSize(size); await open(page); await firstSteps(page);
    for (const left of [false, true]) {
      await page.evaluate((v) => window.__scalpel2.set('left', v), left);
      for (const el of await page.locator('.tool, #hold, #pause').all()) { const b = await el.boundingBox(); expect(Math.min(b.width, b.height)).toBeGreaterThanOrEqual(38); expect(b.x).toBeGreaterThanOrEqual(0); expect(b.y).toBeGreaterThanOrEqual(0); expect(b.x + b.width).toBeLessThanOrEqual(size.width); expect(b.y + b.height).toBeLessThanOrEqual(size.height); }
    }
  });
}
