import { expect, test } from '@playwright/test';
import { PLANS } from '../../../games/wait-for-rider/test/bot.mjs';
import { SPOTS } from '../../../games/wait-for-rider/js/sim/night.js';
import { ENDINGS, EVENTS } from '../../../games/wait-for-rider/js/data/story.js';

const APP = '/games/wait-for-rider/', SAVE = 'wfr.save.v2';
test.use({ video: 'off', deviceScaleFactor: 1, viewport: { width: 390, height: 664 }, locale: 'it-IT' });
test.setTimeout(150000);
let errors;
test.beforeEach(({ page, baseURL }) => {
  errors = []; const mine = new URL(baseURL).origin;
  page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('request', (r) => { if (/^https?:/.test(r.url()) && !r.url().startsWith(mine)) errors.push('foreign ' + r.url()); });
});
test.afterEach(() => { expect(errors).toEqual([]); });

const open = async (page, q = '?nosw&seed=4', save) => { if (save) await page.addInitScript(([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)); }, save); await page.goto(APP + 'index.html' + q); await expect(page.locator('body')).toHaveAttribute('data-screen', 'title', { timeout: 40000 }); };
const start = async (page) => { await page.click('#newGameBtn'); await expect(page.locator('body')).toHaveAttribute('data-screen', 'play', { timeout: 20000 }); };
const look = async (page) => { const s = await page.evaluate(() => { const n = window.__wfr.night; return n && { over: n.over, busy: window.__wfr.busy, menu: n.menu && { id: n.menu.id, c: n.menu.c.map((x) => ({ l: x.l, fx: x.fx })) }, peep: !!n.peep, keypad: !!n.keypad, cue: n.cue && { spot: n.cue.spot }, loc: n.loc, t: n.t, eta: n.eta, act: n.act, hunger: n.hunger, fear: n.fear, dignity: n.dignity, battery: n.battery, power: n.power, plugged: n.plugged, phone: n.phone, dead: n.dead, pot: n.pot, proc: { ...n.proc }, cheese: n.cheese, stair: n.stair, hid: n.hid, flags: [...n.flags], known: [...n.known] }; }); if (s) { s.flags = new Set(s.flags); s.known = new Set(s.known); } return s; };
/** Turns with the arrow until the big button offers the thing, then presses it. False when the night interrupted. */
async function reach(page, id) {
  for (let i = 0; i < 40; i++) {
    await page.waitForFunction(() => { const s = window.__wfr.stage.S, n = window.__wfr.night; return n.menu || n.peep || n.over || Math.abs(s.yaw - s.ty) + Math.abs(s.pitch - s.tp) < 0.02 && s.pos.distanceTo(s.to) < 0.05; }, null, { timeout: 15000 });
    await page.waitForTimeout(60); const [at, open] = await page.evaluate(() => { const n = window.__wfr.night; return [document.getElementById('bAct').dataset.s, !!(n.menu || n.peep || n.over || n.phone)]; });
    if (open) return false; if (at === id) { await page.click('#bAct'); return true; } await page.click('#bR');
  }
  throw new Error('out of reach: ' + id);
}
/** Plays a night to its end. Answers are clicks on real buttons; with `hands`, things are reached with the arrows too. Only the waiting is shortened. */
async function playOut(page, plan, hands = false) {
  let rnd = 7; const r = () => (rnd = rnd * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < 2500; i++) {
    const s = await look(page); if (s.over) return s.over; if (s.busy) { await page.waitForTimeout(40); continue; }
    if (s.menu) { const k = plan.choose?.(s, s.menu.c) ?? -1; await page.waitForTimeout(280); await page.locator(`#shC button[data-i="${k >= 0 ? k : r() * s.menu.c.length | 0}"]`).click({ timeout: 5000 }).catch(() => {}); continue; }
    if (s.peep) { await page.click('#pB'); continue; }
    if (s.keypad) { if (plan.code) for (const d of plan.code) await page.locator('#pdK button', { hasText: d }).first().click(); else await page.click('#pdN'); await page.waitForTimeout(400); continue; }
    let cancel = false; s.cancel = () => { cancel = true; }; const a = plan.act?.(s, r); if (cancel) { await page.click('#phC'); await page.click('#phC'); continue; }
    if (a === 'phone') { if (!s.phone) await page.click('#bPhone'); } else if (a && hands) await reach(page, a); else if (a) await page.evaluate((x) => window.__wfr.touch(x), a);
    await page.evaluate(() => window.__wfr.step(1.5));
  }
  throw new Error('the night did not end');
}

for (const id of ['closed', 'you_are_the_rider', 'cancel_order', 'plain_pasta']) test(`a whole night with real buttons: ${id}`, async ({ page }) => {
  test.setTimeout(300000); await page.setViewportSize({ width: 320, height: 480 }); // a whole night without a graphics card is slow: fewer pixels, more time
  await open(page); await start(page); expect(await playOut(page, PLANS[id], id === 'you_are_the_rider')).toBe(id); // that one goes down the stairs using only the buttons on screen
  const e = ENDINGS.find((x) => x.id === id); await expect(page.locator('#rcT')).toHaveText(e.t[0], { timeout: 20000 }); const d = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)), SAVE); expect(d.runs).toBe(1); expect(d.endings[id].n).toBe(1);
  await page.locator('#paper button').last().click(); await expect(page.locator('#title')).toBeVisible(); await expect(page.locator('#tNav')).toContainText('1/12');
});

test('hands: dragging turns, tapping a thing touches it, watching stops the pot', async ({ page }) => {
  await open(page); await start(page); await page.waitForTimeout(400); await page.locator('#shC button').click(); await page.waitForFunction(() => !window.__wfr.night.menu && !window.__wfr.busy);
  const yaw = () => page.evaluate(() => window.__wfr.stage.S.ty), before = await yaw(); await page.mouse.move(300, 260); await page.mouse.down(); await page.mouse.move(120, 260, { steps: 6 }); await page.mouse.up(); expect(Math.abs(await yaw() - before)).toBeGreaterThan(0.2);
  await page.evaluate(() => { window.__wfr.night.step = ((f) => (dt, g) => { window.__gaze = g; f(dt, g); })(window.__wfr.night.step); window.__wfr.stage.lookAt('stove'); }); await page.waitForTimeout(1500);
  const p = await page.evaluate(() => window.__wfr.stage.visible().find((v) => v.id === 'stove')); await page.mouse.click(p.x, p.y); await page.waitForFunction(() => window.__wfr.night.pot === 'water');
  const pot = () => page.evaluate(() => window.__wfr.night.proc.pot); await page.waitForTimeout(600); const a = await pot(); await page.waitForTimeout(700); expect(await pot()).toBe(a);
  await page.click('#bL'); await page.click('#bL'); await page.click('#bL'); await page.waitForTimeout(1500); expect(await pot()).toBeGreaterThan(a);
});

test('everything in every place can be reached with the arrows, and tapped where it is drawn', async ({ page }) => {
  test.setTimeout(240000); await open(page); await start(page);
  for (const [place, ids] of Object.entries(SPOTS)) {
    await page.evaluate(async (l) => { const n = window.__wfr.night; n.step = () => {}; n.menu = null; n.drain(); document.getElementById('sheet').classList.remove('on'); window.__wfr.stage.shift = 0; n.loc = l; n.stair = 99; n.drift = l === 'home' ? 'picture' : null; await window.__wfr.stage.enter(l, 1); window.__got = []; n.touch = (id) => { window.__got.push(id); return true; }; }, place);
    const tapped = new Set(), offered = new Set();
    for (let i = 0; i < 30 && (tapped.size < ids.length || offered.size < ids.length); i++) {
      await page.waitForFunction(() => { const s = window.__wfr.stage.S; return Math.abs(s.yaw - s.ty) + Math.abs(s.pitch - s.tp) < 0.02 && s.pos.distanceTo(s.to) < 0.05; }); await page.waitForTimeout(60);
      const v = await page.evaluate(() => { const at = document.getElementById('bAct').dataset.s, m = window.__wfr.stage.visible().find((x) => x.id === at); return { at, x: m?.x, y: m?.y, top: m && document.elementFromPoint(m.x, m.y)?.id }; });
      if (v.at) { offered.add(v.at); if (v.top === 'gl' && !tapped.has(v.at)) { await page.mouse.click(v.x, v.y); expect(await page.evaluate(() => window.__got.at(-1)), place).toBe(v.at); tapped.add(v.at); await page.evaluate(() => window.__wfr.stage.free()); } }
      await page.click('#bR');
    }
    expect([...offered].sort(), place).toEqual([...ids].sort()); expect([...tapped].sort(), place).toEqual([...ids].sort());
  }
});

test('keyboard only: start, answer, turn, touch, phone, pause', async ({ page }) => {
  await open(page); await page.focus('#newGameBtn'); await page.keyboard.press('Enter'); await expect(page.locator('body')).toHaveAttribute('data-screen', 'play', { timeout: 20000 }); await expect(page.locator('#sheet')).toHaveClass(/on/); await page.waitForTimeout(400); await page.keyboard.press('1'); await page.waitForFunction(() => !window.__wfr.night.menu);
  const y = await page.evaluate(() => window.__wfr.stage.S.ty); await page.keyboard.press('ArrowLeft'); expect(await page.evaluate(() => window.__wfr.stage.S.ty)).toBeGreaterThan(y);
  await page.keyboard.press('p'); await expect(page.locator('#phE')).toHaveText('2 min'); await page.keyboard.press('Escape'); await expect(page.locator('#phone')).toBeHidden(); await page.keyboard.press('Escape'); await expect(page.locator('#page')).toBeVisible(); const t = await page.evaluate(() => window.__wfr.night.t); await page.waitForTimeout(500); expect(await page.evaluate(() => window.__wfr.night.t)).toBe(t);
  await page.locator('[data-k="lang-en"]').click(); await expect(page.locator('html')).toHaveAttribute('lang', 'en'); await expect(page.locator('#pgT')).toHaveText('Pause'); await page.keyboard.press('Escape'); await page.locator('#list button').first().focus(); await page.keyboard.press('Enter'); await page.waitForFunction(() => window.__wfr.night.menu);
});

test('endings found in 0.1.0 are kept, a broken save is survived', async ({ page }) => {
  await open(page, '?nosw', ['wfr_endings_v1', ['finally', 'basil', 'nonsense']]); await expect(page.locator('#tNav')).toContainText('2/12'); await page.locator('#tNav button', { hasText: 'Scontrini' }).click(); await expect(page.locator('.recs li:not(.no)')).toHaveCount(2);
  await page.evaluate((k) => localStorage.setItem(k, '{broken'), SAVE); await page.reload(); await expect(page.locator('body')).toHaveAttribute('data-screen', 'title', { timeout: 40000 }); await expect(page.locator('#tNav')).toContainText('2/12');
});

test('offline after the first visit, and only its own old caches are removed', async ({ page, context, browserName }) => {
  await page.goto('/index.html'); await page.evaluate(async () => { for (const n of ['wait-for-rider-v1', 'wait-for-rider--0.1.0--abc', 'someone-else-v1']) await caches.open(n); });
  errors = []; await open(page, ''); await page.evaluate(() => navigator.serviceWorker.ready); await page.waitForFunction(async () => { const k = await caches.keys(); return k.some((x) => x.startsWith('wait-for-rider--0.') && !x.includes('0.1.0')) && !k.includes('wait-for-rider-v1') && !k.includes('wait-for-rider--0.1.0--abc'); }, null, { timeout: 30000 });
  expect(await page.evaluate(() => caches.keys())).toContain('someone-else-v1'); test.skip(browserName === 'webkit', 'Playwright WebKit cannot reload a service-worker page offline');
  await context.setOffline(true); await page.reload(); await expect(page.locator('body')).toHaveAttribute('data-screen', 'title', { timeout: 40000 }); await start(page); await page.evaluate(() => window.__wfr.stage.enter('street', 1)); await page.evaluate(() => window.__wfr.stage.npc('dalia')); expect(await page.evaluate(() => window.__wfr.stage.actor)).toBe('dalia');
});

for (const [w, h] of [[320, 568], [390, 844], [844, 390], [768, 1024], [1280, 800]]) test(`everything fits at ${w}x${h}, in both languages and with large text`, async ({ page }) => {
  await page.setViewportSize({ width: w, height: h }); await open(page, '?nosw&seed=4', [SAVE, { v: 2, opts: { lang: w % 4 ? 'it' : 'en', text: 2 } }]);
  const inside = async (sel) => { for (const b of await page.locator(sel).evaluateAll((l) => l.filter((e) => e.getClientRects().length).map((e) => { const r = e.getBoundingClientRect(); return [e.id || e.textContent, r.left, r.top, r.right, r.bottom, r.height]; }))) { expect(b[1], b[0]).toBeGreaterThanOrEqual(-1); expect(b[2], b[0]).toBeGreaterThanOrEqual(-1); expect(b[3], b[0]).toBeLessThanOrEqual(w + 1); expect(b[4], b[0]).toBeLessThanOrEqual(h + 1); expect(b[5], b[0]).toBeGreaterThan(40); } };
  await inside('#tNav button, #tNav a, #title h1'); await start(page); await page.waitForTimeout(700); await inside('#sheet button'); await page.locator('#shC button').click(); await page.waitForTimeout(500); await inside('#bar button, #bPause');
  // the longest text of the story still leaves its answers reachable
  const long = EVENTS.reduce((a, e) => (e.x[0].length + e.c.length * 60 > a.x[0].length + a.c.length * 60 ? e : a)); await page.evaluate((e) => { const n = window.__wfr.night; n.menu = { id: e.id, x: e.x, c: e.c }; }, long); await page.locator('#bPause').click(); await page.locator('[data-k="text-2"]').click(); await page.keyboard.press('Escape');
  await page.locator('#shC button').last().scrollIntoViewIfNeeded(); await inside('#shC button:last-child'); expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(w);
});
