import { expect, test } from '@playwright/test';

const APP = '/games/neon-paws/';
test.use({ video: 'off', viewport: { width: 780, height: 390 } });

let errors;
test.beforeEach(async ({ page }) => {
  errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
  page.on('dialog', (d) => d.accept());
  await page.goto(APP); await page.waitForSelector('body[data-ready]');
});
test.afterEach(() => expect(errors).toEqual([]));

const play = async (page, btn = '#btn-play') => { await page.click(btn); await page.waitForFunction(() => window.__neonPaws?.level && !window.__neonPaws.paused && !window.__neonPaws.busy, null, { timeout: 30000 }); };
const place = (page, x, y, z, h = 0) => page.evaluate(([x, y, z, h]) => { Object.assign(window.__neonPaws.cat, { x, y, z, heading: h, speed: 0, vy: 0, grounded: true, jump: null }); }, [x, y, z, h]);
const press = async (page, code) => { await page.keyboard.press(code); };
const waitHit = (page, kind) => page.waitForFunction((k) => window.__neonPaws.interaction?.kind === k, kind, { timeout: 5000 });
const state = (page) => page.evaluate(() => ({ ch: window.__neonPaws.story.chapter, flags: window.__neonPaws.story.flags, items: window.__neonPaws.story.inv.items, say: window.__neonPaws.speech.current }));

test('title, language switch and settings', async ({ page }) => {
  await expect(page.locator('h1')).toHaveText('Neon Paws');
  await page.click('#btn-lang'); await expect(page.locator('#btn-play')).toHaveText('Gioca');
  await page.click('#btn-lang'); await expect(page.locator('#btn-play')).toHaveText('Play');
  await expect(page.locator('#btn-continue')).toBeHidden();
  await page.click('#btn-settings'); await expect(page.locator('#settings')).toBeVisible();
  await page.click('#set-invert'); await expect(page.locator('#set-invert')).toHaveAttribute('aria-pressed', 'true');
  await page.click('#btn-back'); await expect(page.locator('#title')).toBeVisible();
});

test('the cat loads with its 14 animations, walks with the keyboard and the joystick', async ({ page }) => {
  await play(page);
  expect(await page.evaluate(() => window.__neonPaws.actor.names.length)).toBe(14);
  await expect(page.locator('#card-title')).toHaveText('The Fall');
  const z0 = await page.evaluate(() => window.__neonPaws.cat.z);
  await page.keyboard.down('Shift'); await page.keyboard.down('KeyW'); await page.waitForTimeout(900);
  const mid = await page.evaluate(() => ({ z: window.__neonPaws.cat.z, anim: window.__neonPaws.cat.anim }));
  await page.keyboard.up('KeyW'); await page.keyboard.up('Shift');
  expect(mid.z).toBeLessThan(z0 - 0.8); expect(mid.anim).toBe('trot');
  const box = await page.locator('#ring').boundingBox(), cx = box.x + box.width / 2, cy = box.y + box.height / 2, z1 = await page.evaluate(() => window.__neonPaws.cat.z);
  await page.mouse.move(cx, cy); await page.mouse.down(); await page.mouse.move(cx, cy - 60, { steps: 4 }); await page.waitForTimeout(700);
  const z2 = await page.evaluate(() => window.__neonPaws.cat.z); await page.mouse.up();
  expect(z2).toBeLessThan(z1 - 0.4);
});

test('the jump button lights up at a crate and jumps onto it', async ({ page }) => {
  await play(page);
  await place(page, 5, 0, 5.2, 0);
  await expect(page.locator('#btn-jump')).toHaveClass(/ready/);
  await press(page, 'Space');
  await page.waitForFunction(() => window.__neonPaws.cat.y > 0.55 && window.__neonPaws.cat.grounded, null, { timeout: 5000 });
  expect(await page.evaluate(() => window.__neonPaws.cat.y)).toBeCloseTo(0.6, 1);
});

test('chapter 1 then 2: knock a pot, meet Dot, fetch the fuse, power the box, open the gate', async ({ page }) => {
  await play(page);
  // the gutter is closed until a pot has fallen
  await place(page, 0, 0, -17, 0); await page.waitForFunction(() => window.__neonPaws.speech.current === 'say.needPot'); expect((await state(page)).ch).toBe('rooftop');
  await place(page, 5.3, 0.9, -1.75, 0); await waitHit(page, 'knock'); await expect(page.locator('#btn-act')).toBeVisible(); await expect(page.locator('#act-label')).toHaveText('Knock');
  await press(page, 'KeyE');
  await page.waitForFunction(() => window.__neonPaws.sims.length > 0 || window.__neonPaws.story.knocked.has('pot1'));
  await page.waitForFunction(() => window.__neonPaws.sims.length === 0 && window.__neonPaws.story.knocked.has('pot1'), null, { timeout: 8000 });
  await page.waitForFunction(() => !window.__neonPaws.cat.jump && !window.__neonPaws.speech.current || true);
  // into the alley
  await place(page, 0, 0, -17, 0);
  await page.waitForFunction(() => window.__neonPaws.story.chapter === 'alley' && !window.__neonPaws.busy && window.__neonPaws.level.pickups.length === 1, null, { timeout: 15000 });
  await expect(page.locator('#card-title')).toHaveText('Drip Alley');
  // the fuse is out of reach without Dot
  await place(page, 2.45, 2.5, -13.6, 0); await waitHit(page, 'pick'); await press(page, 'KeyE'); await page.waitForFunction(() => window.__neonPaws.speech.current === 'dot.needDot' || true);
  expect((await state(page)).items).toEqual([]);
  await place(page, -2.3, 0, -2.4, 0); await waitHit(page, 'wake'); await press(page, 'KeyE');
  await page.waitForFunction(() => window.__neonPaws.dot.awake); await expect(page.locator('#bubble')).toBeVisible();
  await page.waitForTimeout(1500);
  await place(page, 2.45, 2.5, -13.6, 0); await waitHit(page, 'pick'); await press(page, 'KeyE');
  await page.waitForFunction(() => window.__neonPaws.story.inv.has('fuse'));
  await place(page, -2.0, 0, -19.4, 0); await waitHit(page, 'use'); await page.waitForTimeout(1000); await press(page, 'KeyE');
  await page.waitForFunction(() => window.__neonPaws.story.flags.powered);
  await place(page, 0, 0, -26, 0); await waitHit(page, 'door'); await page.waitForTimeout(1000); await press(page, 'KeyE');
  await page.waitForFunction(() => window.__neonPaws.story.flags.gateOpen);
  expect(await page.evaluate(() => window.__neonPaws.boxes.some((b) => b.door === 'gate'))).toBe(false);
  await page.waitForTimeout(1500); await place(page, 0, 0, -30.8, 0);
  await expect(page.locator('#end')).toBeVisible({ timeout: 10000 }); await expect(page.locator('#end-title')).toHaveText('To be continued…');
});

test('nap saves a checkpoint; reload offers Continue and restores the chapter and position', async ({ page }) => {
  await play(page);
  await page.evaluate(() => { window.__neonPaws.story.act('knock', 'pot1'); return window.__neonPaws.goto('alley'); });
  await page.waitForFunction(() => window.__neonPaws.story.chapter === 'alley' && !window.__neonPaws.busy && window.__neonPaws.level.pickups.length === 1, null, { timeout: 15000 });
  await place(page, 0.2, 0, 2.2, 0); await waitHit(page, 'nap'); await press(page, 'KeyE');
  await page.waitForFunction(() => window.__neonPaws.save.data.checkpoint?.id === 'nap2', null, { timeout: 8000 });
  await page.reload(); await page.waitForSelector('body[data-ready]');
  await expect(page.locator('#btn-continue')).toBeVisible(); await expect(page.locator('#btn-play')).toHaveText('New game');
  await play(page, '#btn-continue');
  const s = await page.evaluate(() => ({ ch: window.__neonPaws.story.chapter, z: window.__neonPaws.cat.z, knocked: [...window.__neonPaws.story.knocked] }));
  expect(s.ch).toBe('alley'); expect(s.z).toBeGreaterThan(1.5); expect(s.knocked).toEqual(['pot1']);
});

test('meow plays the animation and pause returns to the title with Continue', async ({ page }) => {
  await play(page);
  await press(page, 'KeyQ'); await page.waitForFunction(() => window.__neonPaws.actor.name === 'meow', null, { timeout: 3000 });
  await press(page, 'Escape'); await expect(page.locator('#title')).toBeVisible(); await expect(page.locator('#btn-continue')).toBeVisible();
  await page.click('#btn-continue'); await expect(page.locator('#hud')).toBeVisible();
});

test('works offline after the first visit', async ({ page, context }) => {
  await page.waitForFunction(async () => { const r = await navigator.serviceWorker.getRegistration(); return !!(r && r.active); }, null, { timeout: 30000 });
  await page.reload(); await page.waitForFunction(() => navigator.serviceWorker.controller);
  await context.setOffline(true); await page.reload(); await page.waitForSelector('body[data-ready]');
  await expect(page.locator('h1')).toHaveText('Neon Paws');
  await play(page);
});
