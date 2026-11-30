import { expect, test } from '@playwright/test';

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

    await page.goto('/games/split-the-g/index.html', { waitUntil: 'load' });

    const modal = page.locator('#menu-modal');
    await expect(modal).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2);
    expect(overflow).toBe(false);

    // Pour pint
    await page.locator('#btn-start').click();
    await expect(modal).toBeHidden();
    await expect(page.locator('#drink-dock')).toBeVisible();

    // Hold drink button for ~1.1s then release to straighten & inspect the G
    const btn = page.locator('#btn-drink');
    const box = await btn.boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(1150);
    await page.mouse.up();

    // Result card appears after pint settles
    await expect(page.locator('#result-card')).toBeVisible({ timeout: 6000 });
    await expect(page.locator('#res-mm')).toContainText('mm');

    // Pour another pint cleanly
    await page.locator('#btn-next-pint').click();
    await expect(page.locator('#result-card')).toBeHidden();
    await expect(page.locator('#drink-dock')).toBeVisible();

    expect(errors).toEqual([]);
  });
});
