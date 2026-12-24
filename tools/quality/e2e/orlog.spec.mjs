import { expect, test } from '@playwright/test';

const APP = '/games/orlog/';
const LITE = '/games/orlog/?scene=off';

test.use({ reducedMotion: 'reduce' });

async function boot(page, app = LITE) {
  await page.addInitScript(() => {
    try { localStorage.removeItem('orlog_tutorial_done_v1'); } catch (e) {}
  });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('response', (response) => {
    if (response.status() >= 400) errors.push(response.status() + ' ' + response.url());
  });
  await page.goto(app, { waitUntil: 'networkidle' });
  await expect(page.locator('#startScreen')).toHaveClass(/active/);
  return errors;
}

test.describe.configure({ timeout: 60000 });

test.describe('ORLOG — Cozy Longhouse', () => {
  test('renders the 3D longhouse and guest portrait', async ({ page }) => {
    const errors = await boot(page, APP);
    await expect(page.locator('#world')).toBeVisible();
    await expect.poll(async () => page.evaluate(() => Boolean(window.__ORLOG__?.scene?.ready))).toBe(true);
    await page.click('#playBtn');
    await page.click('#tutorialStart');
    await expect(page.locator('#enemyPortrait')).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('boots the longhouse, starts a duel and offers all 13 favors and 15 guests (counts from 0.3.0)', async ({ page }) => {
    const errors = await boot(page);
    await expect(page.locator('[data-mode]')).toHaveCount(6);
    await expect(page.locator('#langBtn')).toHaveText('EN');
    await expect(page.locator('#startSubtitle')).toContainText('COZY');

    await page.click('#playBtn');
    await expect(page.locator('#tutorialOverlay')).not.toHaveClass(/hidden/);
    await expect(page.locator('#tutStep1')).toContainText('Roll');
    await page.click('#tutorialStart');
    await expect(page.locator('#gameScreen')).toHaveClass(/active/);
    await expect(page.locator('#enemyPortrait')).toBeVisible();
    await expect(page.locator('#bossDialogue')).not.toBeEmpty();

    await page.evaluate(() => document.getElementById('rollBtn').click());
    await page.waitForTimeout(240);
    await page.evaluate(() => document.getElementById('rollBtn').click());
    await page.waitForTimeout(240);
    await page.evaluate(() => document.getElementById('rollBtn').click());
    await expect(page.locator('#favorPanel')).not.toHaveClass(/hidden/);
    await expect(page.locator('[data-favor]')).toHaveCount(13);

    const hasFavor = await page.locator('[data-favor]:not([disabled])').count();
    if (hasFavor) {
      await page.evaluate(() => document.querySelector('[data-favor]:not([disabled])')?.click());
      await expect(page.locator('#roundBadge')).toContainText('Round 2');
    }

    await page.evaluate(() => document.getElementById('gameLoreBtn').click());
    await expect(page.locator('.lore-card')).toHaveCount(15);
    await expect(page.locator('.lore-portrait').first()).toBeVisible();
    await page.evaluate(() => document.getElementById('loreClose').click());

    expect(errors).toEqual([]);
  });

  test('language toggle translates the game and persists', async ({ page }) => {
    const errors = await boot(page);
    await page.click('#langBtn');
    await expect(page.locator('#langBtn')).toHaveText('IT');
    await expect(page.locator('#startSubtitle')).toContainText('DUELLO');
    await expect(page.locator('#playBtn')).toContainText('Inizia');
    await page.reload({ waitUntil: 'networkidle' });
    await expect(page.locator('#startSubtitle')).toContainText('DUELLO');
    await expect(page.locator('#langBtn')).toHaveText('IT');
    expect(errors).toEqual([]);
  });
});
