import { expect, test } from '@playwright/test';
import { lightGL } from './helpers/light-gl.mjs';

/*
 * Spoon River: the hill opens, a grave can be read, graphics and language change at runtime,
 * a townsperson talks, photo mode develops a picture. Software WebGL is slow, so the scene
 * starts in Low quality and buttons are pressed through the DOM instead of waiting for frames.
 */
const PAGE = '/games/spoon-river/index.html?debug';
const KEY = 'spoon-river-hill-v2';

test.describe('Spoon River', () => {
  test.setTimeout(120_000);

  let errors;
  test.beforeEach(async ({ page }, info) => {
    errors = [];
    if (!info.title.includes('photograph')) await lightGL(page);   // the photograph is a real picture: drawn in full
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(key => {
      if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({ quality: 'low', weather: 'clear', sound: false }));
    }, KEY);
  });
  test.afterEach(() => expect(errors).toEqual([]));

  const press = (page, selector) => page.evaluate(s => document.querySelector(s).click(), selector);
  const saved = page => page.evaluate(k => JSON.parse(localStorage.getItem(k)), KEY);

  async function enter(page) {
    await page.goto(PAGE);
    await expect(page.locator('#start-btn')).toBeEnabled({ timeout: 60_000 });
    await press(page, '#start-btn');
    await expect(page.locator('#hud')).toBeVisible();
  }

  test('reads a grave, lights a candle and keeps both after a reload', async ({ page }) => {
    await enter(page);
    await page.evaluate(() => window.__spoonRiver.teleportNear('the-hill'));
    await expect(page.locator('#prompt-name')).toHaveText('#1 The Hill', { timeout: 30_000 });
    await press(page, '#prompt');
    await expect(page.locator('#reader-title')).toHaveText('The Hill');
    await expect(page.locator('#reader-poem')).toContainText('sleeping on the hill');
    await press(page, '#reader-candle');
    await expect(page.locator('#hud-candles')).toHaveText('🕯 1');
    const s = await saved(page);
    expect([s.read, s.candles, s.missionIndex]).toEqual([['the-hill'], ['the-hill'], 2]);
    await enter(page);
    await expect(page.locator('#hud-count')).toContainText('1 / 246');
  });

  test('changes graphics, weather, time and language without errors', async ({ page }) => {
    await enter(page);
    await press(page, '#btn-settings');
    await press(page, '[data-opt="quality:medium"]');
    await expect(page.locator('body')).toHaveAttribute('data-tier', 'medium');
    await press(page, '[data-opt="weather:rain"]');
    await press(page, '[data-opt="time:cycle"]');
    await expect(page.locator('#btn-atmo')).toContainText(/\d\d:\d0/, { timeout: 30_000 });
    await press(page, '[data-opt="language:it"]');
    await expect(page.locator('#settings-title')).toHaveText('Impostazioni');
    await expect(page.locator('html')).toHaveAttribute('lang', 'it');
    await expect(page.locator('#mission-hud-clues')).toContainText('cerca');
    await press(page, '[data-opt="quality:low"]');
    await expect(page.locator('body')).toHaveAttribute('data-tier', 'low');
    const s = await saved(page);
    expect([s.quality, s.weather, s.atmosphere]).toEqual(['low', 'rain', 'cycle']);
    // the sky takes up the new weather on the next frame
    await expect.poll(() => page.evaluate(() => window.__spoonRiver.getRenderInfo().weather.kind)).toBe('rain');
  });

  test('talks to the custodian, follows a story thread, develops a photograph', async ({ page }) => {
    await enter(page);
    await page.evaluate(() => {
      Object.assign(window.__spoonRiver.debugScene.player, { x: 2.3, z: 41.6 });
    });
    await expect(page.locator('#prompt-name')).toHaveText('Tobias Crane', { timeout: 30_000 });
    await press(page, '#prompt');
    await expect(page.locator('#dialogue')).toBeVisible();
    for (let i = 0; i < 4; i++) await press(page, '#dialogue-next');
    await expect(page.locator('#dialogue')).toBeHidden();
    expect((await saved(page)).met).toEqual({ sexton: 1 });

    await press(page, '#btn-book');
    await press(page, '[data-jtab="threads"]');
    await expect(page.locator('.story-node')).toHaveCount(8);
    await expect(page.locator('.thread-members li')).toHaveCount(2);
    await press(page, '#journal-close');

    await press(page, '#btn-photo');
    await expect(page.locator('#photo-bar')).toBeVisible();
    await press(page, '[data-film="sepia"]');
    const download = page.waitForEvent('download');
    await press(page, '#photo-shoot');
    expect((await download).suggestedFilename()).toMatch(/^oak-hill-sepia-\d+\.png$/);
    await press(page, '#photo-exit');
    await expect(page.locator('#hud')).toBeVisible();
  });
});
