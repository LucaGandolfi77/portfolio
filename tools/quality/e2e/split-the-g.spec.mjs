import { expect, test } from '@playwright/test';
import { lightGL } from './helpers/light-gl.mjs';

test.describe('Split the G 3D PWA', () => {
  test('renders 3D pint in first person, drinks on hold, straightens and scores the G', async ({ page, baseURL }) => {
    const errors = [];
    const origin = new URL(baseURL).origin;
    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
    page.on('response', (res) => {
      const url = new URL(res.url());
      if (url.origin === origin && url.pathname !== '/favicon.ico' && res.status() >= 400) {
        errors.push(`HTTP ${res.status()}: ${url.pathname}`);
      }
    });

    await lightGL(page);
    await page.goto('/games/split-the-g/index.html', { waitUntil: 'load' });

    const modal = page.locator('#menu-modal');
    await expect(modal).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2);
    expect(overflow).toBe(false);

    // Pour pint
    await page.locator('#btn-start').click();
    await expect(modal).toBeHidden();
    await expect(page.locator('#drink-dock')).toBeVisible();

    // Hold the drink button until the pint is tipped well past the rim (the
    // game reads its own clock, capped at 50 ms a frame, so a slow software-GL
    // runner needs more wall time than a phone), keep drinking a moment, then
    // release to straighten and inspect the G
    const btn = page.locator('#btn-drink');
    const box = await btn.boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await expect.poll(async () => parseInt(await page.locator('#tilt-deg').textContent(), 10), { timeout: 15000 }).toBeGreaterThanOrEqual(60);
    await page.waitForTimeout(300);
    await page.mouse.up();

    // Result card appears after pint settles (0.42 s of calm game time)
    await expect(page.locator('#result-card')).toBeVisible({ timeout: 20000 });
    await expect(page.locator('#res-mm')).toContainText('mm');

    // Pour another pint cleanly
    await page.locator('#btn-next-pint').click();
    await expect(page.locator('#result-card')).toBeHidden();
    await expect(page.locator('#drink-dock')).toBeVisible();

    expect(errors).toEqual([]);
  });
});
