import { expect, test } from '@playwright/test';

const APP = '/projects/mira/';

async function start(page) {
  await page.goto(APP);
  await page.click('#btnStart');
  await expect(page.locator('#statusModel')).toHaveText('AI ready', { timeout: 60000 });
  await expect(page.locator('#scanFaces')).not.toHaveText('0 faces', { timeout: 30000 });
}

test.describe.configure({ mode: 'serial' });

test.describe('MIRA', () => {
  test('stacks a lens and a look, scans a palette and captures a photo', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name === 'vision-mobile', 'The heavy camera pipeline is covered on desktop; mobile has a layout test.');
    test.setTimeout(120000);
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));

    await start(page);

    await page.locator('.cat-pill', { hasText: 'ANIMALS' }).click();
    await page.locator('.lens', { hasText: 'Doggo' }).first().click();
    await expect(page.locator('#stackTitle')).toHaveText('Doggo');

    await page.click('[data-shelf="looks"]');
    await page.locator('.look-card', { hasText: 'Van Gogh' }).click();
    await expect(page.locator('#stackTitle')).toHaveText('Doggo + Van Gogh');
    await expect(page.locator('.look-card.on')).toContainText('Van Gogh');

    const painted = await page.evaluate(() => {
      const canvas = document.querySelector('#fxCanvas');
      const data = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
      let alpha = 0;
      for (let index = 3; index < data.length; index += 4) if (data[index] > 0) alpha += 1;
      return alpha;
    });
    expect(painted).toBeGreaterThan(500);

    await page.click('[data-shelf="scan"]');
    await page.click('#btnAnalyze');
    await expect(page.locator('#paletteResult .season')).toHaveText(/Winter|Summer|Autumn|Spring/);
    await expect(page.locator('#btnStyleCard')).toBeEnabled();

    await page.click('[data-shelf="play"]');
    await page.click('#btnPlay2');
    await expect(page.locator('#gamePanel')).toBeVisible();
    await expect(page.locator('#playLives')).toHaveText('3');

    await page.click('[data-shelf="studio"]');
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.click('#btnShutter')
    ]);
    expect(download.suggestedFilename()).toMatch(/^mira-.*\.jpg$/);
    await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('pf.mira.gallery_v1') || '[]').length)).toBeGreaterThan(0);

    await page.click('[data-shelf="studio"]');
    await page.click('#btnNeural');
    await expect(page.locator('#neuralModal')).toBeVisible();
    await expect(page.locator('.neural-style')).toHaveCount(5);
    await page.locator('#neuralModal [data-close]').click();
    await expect(page.locator('#neuralModal')).toBeHidden();

    expect(errors).toEqual([]);
  });

  test('loads hands, Puppet and the hand game', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name === 'vision-mobile', 'The hand model is exercised on desktop; mobile keeps the layout test.');
    test.setTimeout(240000);
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));

    await start(page);
    await page.locator('.cat-pill', { hasText: 'HANDS' }).click();
    await page.locator('.lens', { hasText: 'Air Draw' }).first().click();
    await expect(page.locator('#stackTitle')).toHaveText('Air Draw');
    await expect(page.locator('#handTray')).toBeVisible();
    await expect(page.locator('#stickerTray')).toHaveClass(/hidden/);
    await expect(page.locator('#handStatus')).toContainText(/ready|unavailable/, { timeout: 60000 });
    if (await page.locator('#handStatus').textContent().then((text) => text.includes('ready'))) {
      await page.locator('#handSize').fill('10');
      await expect(page.locator('#handSizeVal')).toHaveText('10');
      await page.click('#btnAirClear');
      await expect(page.locator('#btnAirUndo')).toBeDisabled();
      await page.locator('.lens', { hasText: 'Nail Art' }).click();
      await expect(page.locator('#stackTitle')).toHaveText('Nail Art');
      await expect(page.locator('#handTray')).toHaveClass(/nails/);
      await expect(page.locator('.nail-preset')).toHaveCount(6);
      await page.locator('.nail-preset').nth(1).click();
      await expect(page.locator('.nail-preset.on')).toHaveAttribute('title', 'Ombré');
      await page.locator('.lens', { hasText: 'Puppet' }).click();
      await expect(page.locator('#stackTitle')).toHaveText('Puppet');
      await expect(page.locator('#handTray')).toHaveClass(/puppet/);
      await expect(page.locator('.puppet-chip')).toHaveCount(12);
      await page.locator('.puppet-chip').nth(1).click();
      await page.click('[data-shelf="play"]');
      await page.click('#inputHand');
      await expect(page.locator('#inputHand')).toHaveClass(/on/);
      await page.click('#btnPlay2');
      await expect(page.locator('#gamePanel')).toBeVisible();
      await expect(page.locator('#playHint')).toContainText(/pinch|hand/i);
    }
    expect(errors).toEqual([]);
  });

  test('loads the Portrait lenses and detects a person', async ({ page }) => {
    test.setTimeout(90000);
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await start(page);
    await page.locator('.cat-pill', { hasText: 'PORTRAIT' }).click();
    await page.locator('.lens', { hasText: 'Aura' }).first().click();
    await expect(page.locator('#portraitTray')).toBeVisible();
    await expect(page.locator('#portraitStatus')).toContainText(/ready|detected|unavailable/, { timeout: 60000 });
    await page.locator('.lens', { hasText: 'Soft focus' }).click();
    await expect(page.locator('#stackTitle')).toHaveText('Soft focus');
    expect(errors).toEqual([]);
  });

  test('a recipe link restores the exact stack', async ({ page }) => {
    test.setTimeout(120000);
    await page.goto(APP + '?lens=cat&look=cyber&stickers=crown&intensity=0.4');
    await page.click('#btnStart');
    await expect(page.locator('#statusModel')).toHaveText('AI ready', { timeout: 60000 });
    await expect(page.locator('#stackTitle')).toHaveText('Kitty + Cyberpunk');
    await expect(page.locator('.look-card.on')).toContainText('Cyberpunk');
    await expect(page.locator('.sticker.on')).toHaveCount(1);

    await page.click('#btnShare');
    await expect(page.locator('#shareModal')).toBeVisible();
    await expect(page.locator('#shareInput')).toHaveValue(/lens=cat/);
    await expect(page.locator('#shareInput')).toHaveValue(/look=cyber/);
    await expect(page.locator('#shareInput')).toHaveValue(/stickers=crown/);
  });

  test('mobile layout keeps the shutter and shelves inside the viewport', async ({ page }) => {
    await page.goto(APP);
    await expect(page.locator('#bottomBar')).toBeVisible();
    const viewport = page.viewportSize();
    const shutter = await page.locator('#btnShutter').boundingBox();
    expect(shutter).toBeTruthy();
    expect(shutter.x).toBeGreaterThanOrEqual(0);
    expect(shutter.y + shutter.height).toBeLessThanOrEqual(viewport.height + 1);
    expect(shutter.x + shutter.width).toBeLessThanOrEqual(viewport.width + 1);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  });
});
