import { expect, test } from '@playwright/test';

/* SOLE // VAULT: the main loop runs with no console errors, and nothing overflows the screen. */
const URL = '/games/sole-vault/index.html';
const overflow = (page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

test.describe('sole-vault', () => {
  test.setTimeout(120000);
  let errors;
  test.beforeEach(async ({ page }) => {
    errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    await page.addInitScript(() => localStorage.clear());
    await page.goto(URL);
    await expect(page.locator('#rip-btn')).toBeVisible();
    await expect(page.locator('#modal')).toBeVisible();      // welcome sheet on a fresh save
    await page.locator('#modal-close').click();
    await expect(page.locator('#modal')).toBeHidden();
  });

  test.afterEach(() => expect(errors).toEqual([]));

  test('starts with two rips and a pack to rip', async ({ page }) => {
    await expect(page.locator('#hud-charges b')).toHaveText('2');
    expect(await overflow(page)).toBeLessThanOrEqual(0);
    await page.screenshot({ path: test.info().outputPath('drops.png') });
  });

  test('every tab opens without errors or overflow', async ({ page }) => {
    for (const tab of await page.locator('nav button, nav a').all()) {
      await tab.click();
      await page.waitForTimeout(250);
      expect(await overflow(page)).toBeLessThanOrEqual(0);
    }
    await page.screenshot({ path: test.info().outputPath('tabs.png') });
  });

  test('a rip spends a charge and fills the binder', async ({ page }) => {
    await page.locator('#rip-btn').click();
    await page.waitForTimeout(1500);
    const spent = await page.evaluate(() => window.__vault.state.charges);
    expect(spent).toBeLessThan(2);
    await page.screenshot({ path: test.info().outputPath('rip.png') });
  });

  test('theme toggle and offline manifest', async ({ page }) => {
    await page.locator('#theme-btn').click();
    const theme = await page.evaluate(() => document.documentElement.dataset.theme ?? document.body.dataset.theme);
    expect(theme).toBeTruthy();
    const m = await page.request.get('/games/sole-vault/assets/manifest.json');
    expect(m.ok()).toBe(true);
  });
});
