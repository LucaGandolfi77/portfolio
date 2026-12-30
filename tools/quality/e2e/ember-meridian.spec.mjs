import { expect, test } from '@playwright/test';

const APP = '/games/ember-meridian/?debug=1';
test.use({ video: 'off', deviceScaleFactor: 1 });
test.setTimeout(120000);
let errors;
test.beforeEach(({ page }) => {
  errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
});
test.afterEach(() => { expect(errors).toEqual([]); });

const launch = async (page) => {
  await page.goto(APP);
  await page.waitForFunction(() => window.__game?.engine);
  // A tap on a phone: a mouse click would hand the controls back to mouse and keyboard
  const go = page.locator('#btnLaunch');
  await (test.info().title.includes('joystick is there') ? go.tap() : go.click());
  await expect(page.locator('body')).toHaveClass(/in-game/);
  await page.evaluate(() => { window.__game.engine.state.immortalMode = true; });
};
const shown = (page) => page.locator('#actionMain .act-btn:visible, #btnMore:visible');

test.describe('desktop', () => {
  test.use({ viewport: { width: 1280, height: 760 } });

  test('a light bar without joystick, and the site bar steps aside', async ({ page }) => {
    await launch(page);
    await expect(shown(page)).toHaveCount(4);
    await expect(page.locator('#joystickZone')).toBeHidden();
    await expect(page.locator('#site-top-bar')).toBeHidden();
  });

  test('slow or missing models never stop the game', async ({ page }) => {
    let n = 0;
    await page.route('**/*.glb', async (route) => {
      if (route.request().url().includes('goliath')) return route.fulfill({ status: 200, body: 'not a model' });
      await new Promise((ok) => setTimeout(ok, (n++ % 8) * 350));
      return route.continue();
    });
    await launch(page);
    await expect.poll(() => page.evaluate(() => window.__game.renderer.scenery.traffic.length), { timeout: 60000 }).toBeGreaterThan(0);
    expect(await page.evaluate(() => window.__game.renderer.templates.has('goliath'))).toBe(false);
  });

  test('levels unlock actions, the rest waits in the tray', async ({ page }) => {
    await launch(page);
    await expect(page.locator('#btnMore')).toBeHidden();
    await page.evaluate(() => { window.__game.engine.state.level = 9; });
    await expect(shown(page)).toHaveCount(6); // five actions and the tray button
    await page.locator('#btnMore').click();
    await expect(page.locator('#actionTray')).toBeVisible();
    await expect(page.locator('#actionTray #btnCloak')).toBeVisible();
  });

  test('a destroyed enemy breaks apart, in 3D and without errors in 2D', async ({ page }) => {
    await launch(page);
    const kill = () => page.evaluate(async () => {
      const { engine: e, renderer: r } = window.__game;
      const p = e.state.player;
      const a = e.spawnAlien('saimon', p.x + 150, p.y);
      const frame = () => new Promise((ok) => requestAnimationFrame(ok));
      for (let i = 0; i < 4; i++) await frame();
      e.damageAlien(a, 1e6, true);
      for (let i = 0; i < 3; i++) await frame();
      return { gone: !e.state.aliens.includes(a), pieces: r.remains.pool.filter((q) => q.life > 0).length };
    });
    const solid = await kill();
    expect(solid.gone).toBe(true);
    expect(solid.pieces).toBeGreaterThan(2);
    // Killed right on top of the player, only the enemy breaks
    const close = await page.evaluate(async () => {
      const { engine: e, renderer: r } = window.__game;
      const frame = () => new Promise((ok) => requestAnimationFrame(ok));
      const a = e.spawnAlien('streuner', e.state.player.x + 10, e.state.player.y);
      for (let i = 0; i < 3; i++) await frame();
      const ship = r.instances.get('player');
      const drawn = r.instances.has(a.id);
      e.damageAlien(a, 1e6, true);
      for (let i = 0; i < 3; i++) await frame();
      return { drawn, ship: !!ship && r.instances.get('player') === ship, alien: r.instances.has(a.id) };
    });
    expect(close).toEqual({ drawn: true, ship: true, alien: false });
    await page.evaluate(() => window.__game.renderer.setMode2D(true));
    expect((await kill()).gone).toBe(true);
  });
});

test.describe('phone', () => {
  test.use({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true });

  test('the action row fits the screen and the joystick is there', async ({ page }) => {
    await launch(page);
    await expect(page.locator('#joystickZone')).toBeVisible();
    await page.evaluate(() => { window.__game.engine.state.level = 9; });
    await expect(shown(page)).toHaveCount(6);
    for (const b of await shown(page).all()) {
      const box = await b.boundingBox();
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(390);
    }
  });

  test('the options lead back to the site', async ({ page }) => {
    await launch(page);
    await page.locator('#btnOptions').click();
    await page.locator('#btnExit').click();
    await page.waitForURL((u) => !u.pathname.includes('ember-meridian'));
  });
});
