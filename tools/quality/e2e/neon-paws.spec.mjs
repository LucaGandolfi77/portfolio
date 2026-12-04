import { expect, test } from '@playwright/test';

const APP = '/games/neon-paws/';
test.use({ video: 'off', viewport: { width: 780, height: 390 } });

let errors;
test.beforeEach(async ({ page }) => {
  errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
  await page.goto(APP); await page.waitForSelector('body[data-ready]');
});
test.afterEach(() => expect(errors).toEqual([]));

const play = async (page) => { await page.click('#btn-play'); await page.waitForFunction(() => window.__neonPaws?.cat && !window.__neonPaws.paused, null, { timeout: 30000 }); };

test('title, language switch and settings', async ({ page }) => {
  await expect(page.locator('h1')).toHaveText('Neon Paws');
  await page.click('#btn-lang'); await expect(page.locator('#btn-play')).toHaveText('Gioca');
  await page.click('#btn-lang'); await expect(page.locator('#btn-play')).toHaveText('Play');
  await page.click('#btn-settings'); await expect(page.locator('#settings')).toBeVisible();
  await page.click('#set-invert'); await expect(page.locator('#set-invert')).toHaveAttribute('aria-pressed', 'true');
  await page.click('#btn-back'); await expect(page.locator('#title')).toBeVisible();
});

test('the cat loads with its 14 animations and walks with the keyboard', async ({ page }) => {
  await play(page);
  expect(await page.evaluate(() => window.__neonPaws.actor.names.length)).toBe(14);
  const z0 = await page.evaluate(() => window.__neonPaws.cat.z);
  await page.keyboard.down('Shift'); await page.keyboard.down('KeyW'); await page.waitForTimeout(900);
  const mid = await page.evaluate(() => ({ z: window.__neonPaws.cat.z, anim: window.__neonPaws.cat.anim }));
  await page.keyboard.up('KeyW'); await page.keyboard.up('Shift');
  expect(mid.z).toBeLessThan(z0 - 0.8); expect(mid.anim).toBe('trot');
});

test('the virtual joystick moves the cat', async ({ page }) => {
  await play(page);
  const z0 = await page.evaluate(() => window.__neonPaws.cat.z);
  const box = await page.locator('#ring').boundingBox(), cx = box.x + box.width / 2, cy = box.y + box.height / 2;
  await page.mouse.move(cx, cy); await page.mouse.down(); await page.mouse.move(cx, cy - 60, { steps: 4 }); await page.waitForTimeout(700);
  const z1 = await page.evaluate(() => window.__neonPaws.cat.z); await page.mouse.up();
  expect(z1).toBeLessThan(z0 - 0.4);
});

test('the jump button lights up at a ledge and jumps onto it', async ({ page }) => {
  await play(page);
  await page.evaluate(() => { const c = window.__neonPaws.cat; Object.assign(c, { x: 0, z: -3.8, y: 0, heading: 0, speed: 0 }); });
  await expect(page.locator('#btn-jump')).toHaveClass(/ready/);
  await page.keyboard.press('Space');
  await page.waitForFunction(() => window.__neonPaws.cat.y > 1.05 && window.__neonPaws.cat.grounded, null, { timeout: 5000 });
  const c = await page.evaluate(() => ({ y: window.__neonPaws.cat.y, z: window.__neonPaws.cat.z }));
  expect(c.y).toBeCloseTo(1.1, 1); expect(c.z).toBeLessThan(-4.4);
});

test('meow plays the animation and pause returns to the title', async ({ page }) => {
  await play(page);
  await page.keyboard.press('KeyQ');
  await page.waitForFunction(() => window.__neonPaws.actor.name === 'meow', null, { timeout: 3000 });
  await page.keyboard.press('Escape'); await expect(page.locator('#title')).toBeVisible();
});

test('works offline after the first visit', async ({ page, context }) => {
  await page.waitForFunction(async () => { const r = await navigator.serviceWorker.getRegistration(); return !!(r && r.active); }, null, { timeout: 30000 });
  await page.reload(); await page.waitForFunction(() => navigator.serviceWorker.controller);
  await context.setOffline(true); await page.reload(); await page.waitForSelector('body[data-ready]');
  await expect(page.locator('h1')).toHaveText('Neon Paws');
  await play(page);
});
