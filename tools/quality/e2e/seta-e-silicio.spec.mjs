import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';

/* SETA E SILICIO is a Vite app: the test runs on its build
   (projects/seta-e-silicio/dist, built before the test job). */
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

async function focusedInDialog(page, selector) {
  return page.evaluate((sel) => Boolean(document.activeElement?.closest(sel)), selector);
}

test.describe('SETA E SILICIO', () => {
  test('title localization, dialog focus, Blender kit, quality profiles and HUD labels', async ({ page }, testInfo) => {
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('response', (r) => r.url().includes('/projects/seta-e-silicio/') && r.status() >= 400 && errors.push(`${r.status()} ${r.url()}`));

    await page.goto(APP);
    await expect(page.locator('[data-action="new-game"]')).toBeVisible({ timeout: 30_000 });

    /* Localized document metadata and title controls. */
    await expect(page.locator('html')).toHaveAttribute('lang', 'it');
    await expect(page.locator('html')).toHaveAttribute('data-seta-lang', 'it');
    await expect(page.locator('.title-copy .eyebrow')).toContainText('Cinque episodi');
    await expect(page.locator('.title-screen')).toBeVisible();
    for (const action of ['lang', 'sound', 'about']) {
      await expect(page.locator(`.title-actions [data-action="${action}"]`)).toHaveAttribute('aria-label', /.+/);
    }
    await page.locator('.title-actions [data-action="lang"]').click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.locator('html')).toHaveAttribute('data-seta-lang', 'en');
    await expect(page.locator('h1')).toHaveText('SILK & SILICON');
    await expect(page.locator('.title-copy .eyebrow')).toContainText('Five episodes');
    await expect(page.locator('[data-action="new-game"]')).toContainText('New story');

    /* About dialog: accessible name, focus moved in, Tab trapped, Escape closes. */
    await page.locator('.title-actions [data-action="about"]').click();
    const about = page.locator('.modal-layer[role="dialog"]');
    await expect(about).toBeVisible();
    await expect(about).toHaveAttribute('aria-modal', 'true');
    await expect(about).toHaveAttribute('aria-labelledby', 'help-title');
    await expect(about).toBeFocused();
    await page.keyboard.press('Tab');
    expect(await focusedInDialog(page, '.modal-layer')).toBe(true);
    await page.keyboard.press('Shift+Tab');
    expect(await focusedInDialog(page, '.modal-layer')).toBe(true);
    await page.keyboard.press('Escape');
    await expect(page.locator('.modal-layer')).toHaveCount(0);
    await expect(page.locator('[data-action="new-game"]')).toBeVisible();

    /* Toggle back to Italian to keep the rest of the run in the default locale. */
    await page.locator('.title-actions [data-action="lang"]').click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'it');
    await expect(page.locator('h1')).toHaveText('SETA E SILICIO');

    await enterFirstChapter(page);
    /* The props come from the Blender kit (kit-suzhou.glb), not the backup. */
    await expect(page.locator('html')).toHaveAttribute('data-seta-kit', 'loaded', { timeout: 30_000 });
    /* The people of the first chapter are loaded before it starts. */
    await expect(page.locator('html')).toHaveAttribute('data-seta-people', /\bmei\b.*\bnainai\b/);
    await expect(page.locator('#scene')).toBeVisible();
    /* Auto quality resolves to a real tier on every device (software WebGL in CI). */
    await expect(page.locator('html')).toHaveAttribute('data-seta-quality', /^(low|medium|high)$/);
    await expect(page.locator('html')).toHaveAttribute('data-seta-quality-choice', 'auto');
    /* HUD controls expose accessible names. */
    const labels = await page.locator('.hud-actions .icon-button').evaluateAll((els) =>
      els.map((el) => el.getAttribute('aria-label') || '')
    );
    expect(labels).toHaveLength(5);
    expect(labels.every((label) => label.trim().length > 0)).toBe(true);

    /* Mei walks: no errors while the world renders in software WebGL. */
    await page.keyboard.down('d');
    await page.waitForTimeout(1500);
    await page.keyboard.up('d');

    /* Pause menu: accessible dialog, focus trap and graphics profile cycling. */
    await page.locator('[data-action="menu"]').dispatchEvent('click');
    const menu = page.locator('.modal-layer[role="dialog"]');
    await expect(menu).toBeVisible();
    await expect(menu).toHaveAttribute('aria-labelledby', 'menu-title');
    await expect(menu).toBeFocused();
    await page.keyboard.press('Tab');
    expect(await focusedInDialog(page, '.modal-layer')).toBe(true);

    await expect(page.locator('[data-action="graphics"]')).toContainText(/Auto/i);
    await page.locator('[data-action="graphics"]').dispatchEvent('click');
    await expect(page.locator('html')).toHaveAttribute('data-seta-quality-choice', 'high');
    expect(await page.evaluate(() => localStorage.getItem('seta.graphics.v1'))).toBe('high');
    await expect(page.locator('[data-action="graphics"]')).toContainText(/Alta|High/i);
    await expect(page.locator('html')).toHaveAttribute('data-seta-quality', /^(low|medium|high)$/);

    await page.locator('[data-action="graphics"]').dispatchEvent('click');
    await expect(page.locator('html')).toHaveAttribute('data-seta-quality-choice', 'medium');
    await expect(page.locator('[data-action="graphics"]')).toContainText(/Media|Medium/i);
    expect(await page.evaluate(() => localStorage.getItem('seta.graphics.v1'))).toBe('medium');

    await page.locator('[data-action="graphics"]').dispatchEvent('click');
    await expect(page.locator('html')).toHaveAttribute('data-seta-quality-choice', 'low');
    await expect(page.locator('[data-action="graphics"]')).toContainText(/Bassa|Low/i);
    expect(await page.evaluate(() => localStorage.getItem('seta.graphics.v1'))).toBe('low');

    await page.locator('[data-action="graphics"]').dispatchEvent('click');
    await expect(page.locator('html')).toHaveAttribute('data-seta-quality-choice', 'auto');
    await expect(page.locator('[data-action="graphics"]')).toContainText(/Auto/i);
    expect(await page.evaluate(() => localStorage.getItem('seta.graphics.v1'))).toBe('auto');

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

  test('honours prefers-reduced-motion on the title screen', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(APP);
    await expect(page.locator('[data-action="new-game"]')).toBeVisible({ timeout: 30_000 });
    await expect(page.locator('html')).toHaveAttribute('data-seta-motion', 'reduced');
    const reduced = await page.evaluate(() => {
      const chip = document.querySelector('.chip-button');
      const duration = chip ? getComputedStyle(chip).transitionDuration : '';
      const numeric = parseFloat(duration);
      const seconds = duration.endsWith('ms') ? numeric / 1000 : numeric;
      return {
        matches: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
        seconds
      };
    });
    expect(reduced.matches).toBe(true);
    expect(reduced.seconds).toBeLessThanOrEqual(0.001);
  });

  test('recovers the 3D world after a lost WebGL context', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(APP);
    await expect(page.locator('[data-action="new-game"]')).toBeVisible({ timeout: 30_000 });
    await enterFirstChapter(page);
    await expect(page.locator('html')).toHaveAttribute('data-seta-kit', 'loaded', { timeout: 30_000 });
    await expect(page.locator('#scene')).toBeVisible();

    const lost = await page.evaluate(() => {
      const canvas = document.querySelector('#scene');
      const gl = canvas?.getContext('webgl2');
      const ext = gl?.getExtension('WEBGL_lose_context');
      if (!ext) return false;
      window.__setaContextExt = ext;
      ext.loseContext();
      return true;
    });
    expect(lost).toBe(true);
    const card = page.locator('.context-card');
    await expect(card).toBeVisible({ timeout: 5_000 });
    await expect(card).toHaveAttribute('role', 'alertdialog');
    await expect(card).toHaveAttribute('aria-modal', 'true');
    await expect(card).toHaveAttribute('aria-labelledby', 'gpu-overlay-title');
    await expect(page.locator('#gpu-overlay-title')).toBeVisible();
    expect(
      await page.evaluate(() => Boolean(document.activeElement?.closest('.context-card')))
    ).toBe(true);

    await page.evaluate(() => {
      window.__setaContextExt?.restoreContext();
    });
    await expect(page.locator('#gpu-overlay')).toBeHidden({ timeout: 20_000 });
    await expect(page.locator('#scene')).toBeVisible();
    await page.keyboard.down('d');
    await page.waitForTimeout(800);
    await page.keyboard.up('d');
    expect(errors).toEqual([]);
  });

  test('one visit to the title screen is enough to play offline', async ({ page }) => {
    await page.goto(APP);
    await expect(page.locator('[data-action="new-game"]')).toBeVisible({ timeout: 30_000 });
    const cached = () => page.evaluate(async () => {
      const urls = [];
      for (const name of await caches.keys()) urls.push(...(await (await caches.open(name)).keys()).map((r) => r.url));
      return urls.join(' ');
    });
    /* The 3D world is loaded on demand: the worker has to find its modules by itself. */
    for (const file of [/assets\/world-/, /assets\/three\.module-/, /assets\/GLTFLoader-/, /assets\/kit-/, /kit-suzhou\.glb/, /people\/mei\.glb/, /people\/zhou\.glb/, ...['alba', 'piazza', 'giardino', 'pioggia', 'lanterne'].flatMap((id) => ['-ground.webp', '-volume.webp', '.json'].map((end) => new RegExp(`light/${id}${end.replaceAll('.', '\\.')}`)))]) {
      await expect.poll(cached, { timeout: 60_000 }).toMatch(file);
    }
  });

  const missing = /\/light\//;
  for (const [chapter, name, blocked, expected] of [
    [1, 'baked', null, 'baked'], [2, 'baked', null, 'baked'], [3, 'baked', null, 'baked'], [4, 'baked', null, 'baked'], [5, 'baked', null, 'baked'],
    [3, 'missing', missing, 'live'], [4, 'missing', missing, 'live'], [5, 'missing', missing, 'live']
  ]) {
    test(`chapter ${chapter} with ${name} light`, async ({ page }) => {
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      /* three.js reports a shader that does not compile only on the console. */
      page.on('console', (m) => { if (m.type() === 'error' && m.text().includes('THREE.')) errors.push(m.text()); });
      if (blocked) {
        await page.route(blocked, (route) => route.abort());
        await page.addInitScript(() => {
          Object.defineProperty(navigator, 'serviceWorker', {
            value: { register: () => Promise.reject(new Error('service worker disabled in test')) },
            configurable: true
          });
        });
      }
      await page.addInitScript((number) => {
        localStorage.setItem('seta.save.v1', JSON.stringify({ version: 1, chapter: number, facts: [], flags: [], completed: [], rewinds: 0, dialogue: null, lastDialogue: null, finalChoice: null }));
      }, chapter);
      await page.goto(APP);
      await page.locator('[data-action="continue"]').click({ timeout: 30_000 });
      await expect(page.locator('html')).toHaveAttribute('data-seta-light', expected, { timeout: 30_000 });
      await expect(page.locator('#scene')).toBeVisible();
      await page.waitForTimeout(800);
      expect(errors).toEqual([]);
    });
  }

  test('without the Blender kit the game falls back to its procedural models', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.route(/(kit-suzhou|people\/[a-z0-9]+)\.glb$/, (route) => route.abort());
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
    expect(await page.evaluate(() => document.documentElement.dataset.setaPeople ?? 'none')).toBe('none');
    await expect(page.locator('#scene')).toBeVisible();
    await page.keyboard.down('d');
    await page.waitForTimeout(1200);
    await page.keyboard.up('d');
    expect(errors).toEqual([]);
  });
});
