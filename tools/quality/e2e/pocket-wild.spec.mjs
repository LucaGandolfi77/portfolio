import { test, expect } from '@playwright/test';
import { lightGL } from './helpers/light-gl.mjs';

const APP = '/projects/pocket-wild/';
test.describe.configure({ mode: 'serial', timeout: 150000 });

const open = async (page, q = '?nosw') => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await lightGL(page);
  await page.goto(APP + q);
  await page.waitForSelector('body.ready', { timeout: 90000 });
  return errors;
};
const hit = async (page, sel) => { const b = await page.locator(sel).boundingBox(); await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2); };
/** Walks with the same stick values a thumb would give, to a point or (x = 'friend') to the first friend, which moves:
 *  towards it the stick is eased when close, because it runs away from a player who rushes in. The limit is 40 s of game
 *  time: a slow machine plays in slow motion, and a wall clock would stop the walk half way. */
const walk = (page, x, z, near = 1.6) => page.evaluate(async ([x, z, near]) => {
  const a = window.__pw, t = a.sim.S.time, live = x === 'friend', to = () => { const m = live && a.sim.mobs.find((q) => q.first); return m ? [m.x, m.z] : [x, z]; };
  const gap = () => { const [tx, tz] = to(); return [tx - a.sim.P.x, tz - a.sim.P.z]; };
  while (a.sim.S.time - t < 40) {
    if (a.talking) a.panels.endScene();
    const [dx, dz] = gap(), d = Math.hypot(dx, dz); if (d < near) break;
    const s = Math.sin(a.view.camYaw), k = Math.cos(a.view.camYaw), push = live && d < 8 ? 0.45 : 1; a.input.sx = (-dx * k + dz * s) / d * push; a.input.sy = (dx * s + dz * k) / d * push;
    await new Promise((r) => setTimeout(r, 30));
  }
  a.input.sx = a.input.sy = 0; return Math.hypot(...gap());
}, [x, z, near]);
/** Walks up to the first friend and presses the action button once it is offered. */
const greet = async (page) => { await expect(async () => { await walk(page, 'friend', 0, 1.7); await expect(page.locator('#b-act')).toBeVisible({ timeout: 1500 }); await hit(page, '#b-act'); }).toPass({ timeout: 60000 }); };

test('from a new game to the first drawn friend, then reload', async ({ page }) => {
  const errors = await open(page);
  await page.locator('[data-t="new"]').click();
  await page.locator('.skip').click();
  expect(await walk(page, -23, 109)).toBeLessThan(1.7);
  for (let i = 0; i < 16 && await page.evaluate(() => (__pw.sim.S.inv.legno || 0) < 6); i++) { await hit(page, '#b-attack'); await page.waitForTimeout(650); }
  expect(await page.evaluate(() => __pw.sim.S.inv.legno)).toBeGreaterThanOrEqual(6);
  await walk(page, 2, 121, 2.2);
  await page.waitForTimeout(400);
  await hit(page, '#b-act');
  await expect.poll(() => page.evaluate(() => __pw.sim.S.base.lamp)).toBe(1);
  await expect.poll(() => page.evaluate(() => { if (__pw.talking) __pw.panels.endScene(); return !!__pw.sim.mobs.find((m) => m.first); })).toBe(true);
  await page.evaluate(() => { __pw.sim.S.inv.bacca = 6; });
  for (let i = 0; i < 6 && await page.evaluate(() => __pw.sim.mobs.find((m) => m.first).calm < 1); i++) {
    await greet(page); await page.waitForTimeout(3300);
  }
  await greet(page);
  await expect.poll(() => page.evaluate(() => !!__pw.sim.draw && __pw.hud.box?.s > 0)).toBe(true);
  await page.waitForTimeout(500);
  const pts = await page.evaluate(() => { const d = __pw.sim.draw, b = __pw.hud.box; return Array.from({ length: d.n + 1 }, (_, i) => d.at(i)).map((q) => [b.x + q[0] * b.s, b.y + q[1] * b.s]); });
  await page.mouse.move(...pts[0]); await page.mouse.down();
  for (const q of pts) { await page.mouse.move(...q); await page.waitForTimeout(25); }
  await page.mouse.up();
  await expect.poll(() => page.evaluate(() => __pw.sim.S.crew.length), { timeout: 30000 }).toBe(1);
  await page.evaluate(() => __pw.store());
  await page.reload(); await page.waitForSelector('body.ready', { timeout: 90000 });
  await page.locator('[data-t="cont"]').click();
  expect(await page.evaluate(() => [__pw.sim.S.crew.length, __pw.sim.S.base.lamp])).toEqual([1, 1]);
  expect(errors).toEqual([]);
});

test('menus open, language switches, the page can still be zoomed', async ({ page }) => {
  const errors = await open(page);
  await page.locator('[data-t="new"]').click(); await page.locator('.skip').click();
  for (const k of ['bag', 'crew', 'tech', 'map', 'diary', 'opts']) { await page.evaluate((t) => __pw.panels.show(t), k); await expect(page.locator('#panel h2').first()).toBeVisible(); }
  await page.locator('[data-k="lang"][data-v="en"]').click(); await expect(page.locator('#panel h2').first()).toHaveText('Options');
  await page.locator('[data-k="lang"][data-v="it"]').click(); await expect(page.locator('#panel h2').first()).toHaveText('Opzioni');
  expect(await page.locator('meta[name=viewport]').getAttribute('content')).not.toMatch(/user-scalable|maximum-scale/);
  expect(errors).toEqual([]);
});

test('the save of the old 2D game is never deleted and is offered as a file', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('pocketwild_save', '{"old":1}'));
  await open(page);
  await expect(page.locator('[data-t="olddl"]')).toBeVisible();
  await page.locator('[data-t="new"]').click(); await page.locator('.skip').click();
  await page.evaluate(() => __pw.store());
  expect(await page.evaluate(() => localStorage.pocketwild_save)).toBe('{"old":1}');
});

test('starts without a network after the first visit', async ({ page, context }) => {
  await open(page, '');
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller), { timeout: 60000 }).toBe(true);
  await context.setOffline(true);
  const errors = await open(page, '');
  await page.locator('[data-t="new"]').click(); await page.locator('.skip').click();
  await page.evaluate(() => { const s = __pw.sim; s.mob({ sp: 'organodrago', lvl: 3, x: s.P.x + 5, z: s.P.z }); });
  await expect.poll(() => page.evaluate(() => [...__pw.view.actors.values()].length), { timeout: 20000 }).toBeGreaterThan(0);
  expect(errors).toEqual([]);
  await context.setOffline(false);
});

test('the old address leads to the new game', async ({ page }) => {
  await page.goto(APP + 'legacy-pocket-wild.html');
  await page.waitForURL(/pocket-wild\/index\.html/);
});
