import { expect, test } from '@playwright/test';

test.describe('EMICICLO — 400-Seat Parliament Simulator', () => {
  test('loads, creates new party, switches coalition, and simulates decree vote', async ({ page, baseURL }) => {
    const errors = [];
    const origin = new URL(baseURL).origin;
    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
    page.on('response', (res) => {
      const url = new URL(res.url());
      if (url.origin === origin && url.pathname !== '/favicon.ico' && res.status() >= 400) {
        errors.push(`HTTP ${res.status()}: ${url.pathname}`);
      }
    });

    await page.goto('/games/emiciclo/index.html', { waitUntil: 'load' });
    await expect(page.locator('#menu-modal')).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2);
    expect(overflow).toBe(false);

    // Start game (the first run opens the quick-start tutorial)
    await page.locator('#btn-start').click();
    if (await page.locator('#tutorial-modal').isVisible()) {
      await page.locator('#btn-tut-skip').click();
    }
    await expect(page.locator('#menu-modal')).toBeHidden();

    // Open Alleanze tab and create a new party
    await page.locator('.tab-btn[data-tab="alleanze"]').click();
    await page.locator('#btn-open-party-modal').click();
    await expect(page.locator('#party-modal')).toBeVisible();
    await page.locator('#btn-create-party').click();
    await expect(page.locator('#party-modal')).toBeHidden();

    // Open Decreti tab and call a vote
    await page.locator('.tab-btn[data-tab="decreti"]').click();
    await page.locator('#btn-call-vote').click();

    // Should switch to Aula and display Tabellone Montecitorio
    await expect(page.locator('.scoreboard-card')).toBeVisible({ timeout: 5000 });
    expect(errors).toEqual([]);
  });
});
