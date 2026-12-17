import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';

/* SETA E SILICIO is a Vite app: the test runs on its build
   (projects/seta-e-silicio/dist, built by CI before this job). */
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const DIST = join(ROOT, 'projects', 'seta-e-silicio', 'dist', 'index.html');
const APP = '/projects/seta-e-silicio/dist/';

test.skip(!existsSync(DIST), 'build the app first: cd projects/seta-e-silicio && npm run build');
test.use({ video: 'off' });
/* The town is rendered in software (SwiftShader) here: slow, so generous. */
test.setTimeout(180_000);

async function enterFirstChapter(page) {
  await page.locator('[data-action="new-game"]').click();
  await expect(page.locator('[data-action="intro-next"]')).toBeVisible({ timeout: 30_000 });
  await page.locator('[data-action="intro-next"]').click();
  await expect(page.locator('[data-action="begin-story"]')).toBeVisible({ timeout: 30_000 });
  await page.locator('[data-action="begin-story"]').click();
  await expect(page.locator('#app')).toHaveAttribute('data-screen', 'game', { timeout: 60_000 });
  /* Software WebGL runs at ~1 fps here: a real pointer click waits for the
     input roundtrip across many frames. Dispatch the click instead, which
     still goes through the app's delegated handler. */
  await page.locator('[data-action="begin-chapter"]').dispatchEvent('click');
}

test.describe('SETA E SILICIO', () => {
  test('loads the Blender kit and enters the 3D world', async ({ page }, testInfo) => {
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('response', (r) => r.url().includes('/projects/seta-e-silicio/') && r.status() >= 400 && errors.push(`${r.status()} ${r.url()}`));

    await page.goto(APP);
    await expect(page.locator('[data-action="new-game"]')).toBeVisible({ timeout: 30_000 });
    await enterFirstChapter(page);
    /* The props come from the Blender kit (kit-suzhou.glb), not the backup. */
    await expect(page.locator('html')).toHaveAttribute('data-seta-kit', 'loaded', { timeout: 30_000 });
    await expect(page.locator('#scene')).toBeVisible();
    /* Auto quality resolves to a real tier on every device (software WebGL in CI). */
    await expect(page.locator('html')).toHaveAttribute('data-seta-quality', /^(low|medium|high)$/);
    await expect(page.locator('html')).toHaveAttribute('data-seta-quality-choice', 'auto');
    /* Mei walks: no errors while the world renders in software WebGL. */
    await page.keyboard.down('d');
    await page.waitForTimeout(1500);
    await page.keyboard.up('d');
    /* Pause menu: the graphics choice cycles and persists (mobile + desktop). */
    await page.locator('[data-action="menu"]').dispatchEvent('click');
    await expect(page.locator('[data-action="graphics"]')).toContainText(/Auto/i);
    await page.locator('[data-action="graphics"]').dispatchEvent('click');
    await expect(page.locator('html')).toHaveAttribute('data-seta-quality-choice', 'high');
    expect(await page.evaluate(() => localStorage.getItem('seta.graphics.v1'))).toBe('high');
    await expect(page.locator('[data-action="graphics"]')).toContainText(/Alta|High/i);
    await expect(page.locator('html')).toHaveAttribute('data-seta-quality', /^(low|medium|high)$/);
    if (testInfo.project.name.startsWith('mobile')) {
      /* Touch targets rispettano le linee guida iOS (>= 44px) e il joystick c'è. */
      const iconBox = await page.locator('.icon-button').first().boundingBox();
      expect(iconBox?.height ?? 0).toBeGreaterThanOrEqual(44);
      await page.locator('[data-action="close-overlay"]').first().dispatchEvent('click');
      await expect(page.locator('.joystick')).toBeVisible();
      const joyBox = await page.locator('.joystick').boundingBox();
      expect(joyBox?.width ?? 0).toBeGreaterThanOrEqual(44);
    }
    expect(errors).toEqual([]);
  });

  test('without the Blender kit the game falls back to its procedural models', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.route(/kit-suzhou\.glb$/, (route) => route.abort());
    /* No service worker either: its precache fetches the kit bypassing the
       page route above and would serve it from cache (loading, not fallback). */
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'serviceWorker', {
        value: { register: () => Promise.reject(new Error('service worker disabled in test')) },
        configurable: true
      });
    });

    await page.goto(APP);
    await expect(page.locator('[data-action="new-game"]')).toBeVisible({ timeout: 30_000 });
    await enterFirstChapter(page);
    await expect(page.locator('html')).toHaveAttribute('data-seta-kit', 'fallback', { timeout: 30_000 });
    await expect(page.locator('#scene')).toBeVisible();
    await page.keyboard.down('d');
    await page.waitForTimeout(1200);
    await page.keyboard.up('d');
    expect(errors).toEqual([]);
  });
});
