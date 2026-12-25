import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';

/* CARTA E SALE is a Vite app: the test runs on its build
   (projects/carta-e-sale/dist, built before the test job). */
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const DIST = join(ROOT, 'projects', 'carta-e-sale', 'dist', 'index.html');
const APP = '/projects/carta-e-sale/dist/';

test.skip(!existsSync(DIST), 'build the app first: cd projects/carta-e-sale && npm run build');
test.use({ video: 'off', trace: 'off' });
/* Salt Island is rendered in software (SwiftShader) here: slow, so generous. */
test.setTimeout(240_000);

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

test.describe('CARTA E SALE', () => {
  test('title localization, dialog focus, Blender kit, quality profiles and HUD labels', async ({ page }, testInfo) => {
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('response', (r) => r.url().includes('/projects/carta-e-sale/') && r.status() >= 400 && errors.push(`${r.status()} ${r.url()}`));

    await page.goto(APP);
    await expect(page.locator('[data-action="new-game"]')).toBeVisible({ timeout: 30_000 });

    /* Localized document metadata and title controls. */
    await expect(page.locator('html')).toHaveAttribute('lang', 'it');
    await expect(page.locator('html')).toHaveAttribute('data-carta-lang', 'it');
    await expect(page.locator('.title-copy .eyebrow')).toContainText('Cinque episodi');
    await expect(page.locator('.title-screen')).toBeVisible();
    for (const action of ['lang', 'sound', 'about']) {
      await expect(page.locator(`.title-actions [data-action="${action}"]`)).toHaveAttribute('aria-label', /.+/);
    }
    await page.locator('.title-actions [data-action="lang"]').click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.locator('html')).toHaveAttribute('data-carta-lang', 'en');
    await expect(page.locator('h1')).toHaveText('PAPER & SALT');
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
    await expect(page.locator('h1')).toHaveText('CARTA E SALE');

    await enterFirstChapter(page);
    /* The props come from the Blender kit (kit-punta-sale.glb), not the backup. */
    await expect(page.locator('html')).toHaveAttribute('data-carta-kit', 'loaded', { timeout: 30_000 });
    await expect(page.locator('#scene')).toBeVisible();
    /* Auto quality resolves to a real tier on every device (software WebGL in CI). */
    await expect(page.locator('html')).toHaveAttribute('data-carta-quality', /^(low|medium|high)$/);
    await expect(page.locator('html')).toHaveAttribute('data-carta-quality-choice', 'auto');
    /* HUD controls expose accessible names. */
    const labels = await page.locator('.hud-actions .icon-button').evaluateAll((els) =>
      els.map((el) => el.getAttribute('aria-label') || '')
    );
    expect(labels).toHaveLength(5);
    expect(labels.every((label) => label.trim().length > 0)).toBe(true);

    /* Vittoria walks: no errors while the world renders in software WebGL. */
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
    await expect(page.locator('html')).toHaveAttribute('data-carta-quality-choice', 'high');
    expect(await page.evaluate(() => localStorage.getItem('carta.graphics.v1'))).toBe('high');
    await expect(page.locator('[data-action="graphics"]')).toContainText(/Alta|High/i);
    await expect(page.locator('html')).toHaveAttribute('data-carta-quality', /^(low|medium|high)$/);

    await page.locator('[data-action="graphics"]').dispatchEvent('click');
    await expect(page.locator('html')).toHaveAttribute('data-carta-quality-choice', 'medium');
    await expect(page.locator('[data-action="graphics"]')).toContainText(/Media|Medium/i);
    expect(await page.evaluate(() => localStorage.getItem('carta.graphics.v1'))).toBe('medium');

    await page.locator('[data-action="graphics"]').dispatchEvent('click');
    await expect(page.locator('html')).toHaveAttribute('data-carta-quality-choice', 'low');
    await expect(page.locator('[data-action="graphics"]')).toContainText(/Bassa|Low/i);
    expect(await page.evaluate(() => localStorage.getItem('carta.graphics.v1'))).toBe('low');

    await page.locator('[data-action="graphics"]').dispatchEvent('click');
    await expect(page.locator('html')).toHaveAttribute('data-carta-quality-choice', 'auto');
    await expect(page.locator('[data-action="graphics"]')).toContainText(/Auto/i);
    expect(await page.evaluate(() => localStorage.getItem('carta.graphics.v1'))).toBe('auto');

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
    await expect(page.locator('html')).toHaveAttribute('data-carta-motion', 'reduced');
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
    await expect(page.locator('html')).toHaveAttribute('data-carta-kit', 'loaded', { timeout: 30_000 });
    await expect(page.locator('#scene')).toBeVisible();

    const lost = await page.evaluate(() => {
      const canvas = document.querySelector('#scene');
      const gl = canvas?.getContext('webgl2');
      const ext = gl?.getExtension('WEBGL_lose_context');
      if (!ext) return false;
      window.__cartaContextExt = ext;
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
      window.__cartaContextExt?.restoreContext();
    });
    await expect(page.locator('#gpu-overlay')).toBeHidden({ timeout: 20_000 });
    await expect(page.locator('#scene')).toBeVisible();
    await page.keyboard.down('d');
    await page.waitForTimeout(800);
    await page.keyboard.up('d');
    expect(errors).toEqual([]);
  });

  test('without the Blender kit the game falls back to its procedural models', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.route(/kit-punta-sale\.glb$/, (route) => route.abort());
    /* No service worker either: its cache warming fetches the kit bypassing the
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
    await expect(page.locator('html')).toHaveAttribute('data-carta-kit', 'fallback', { timeout: 30_000 });
    await expect(page.locator('#scene')).toBeVisible();
    await page.keyboard.down('d');
    await page.waitForTimeout(1200);
    await page.keyboard.up('d');
    expect(errors).toEqual([]);
  });

  test('enters the lamp room for the storm chapter and answers the language of flashes', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(APP);
    await page.evaluate(() => {
      localStorage.setItem('carta.mode.v1', '3d');
      const flags = ['lampadaAccesa', 'chapterComplete:paese'];
      const completed = ['c3_ada', 'c3_lia', 'c3_nino'];
      localStorage.setItem(
        'carta.save.v1',
        JSON.stringify({
          version: 1,
          chapter: 3,
          facts: ['diarioFaro', 'lucePerVittoria', 'lettera3'],
          flags,
          completed,
          rewinds: 0,
          dialogue: { dialogueId: 'c3_lanterna', nodeId: 't_lamp', baseFlags: flags, baseCompleted: completed, rewound: false },
          lastDialogue: null,
          finalChoice: null
        })
      );
    });
    await page.goto(APP);
    await expect(page.locator('[data-action="continue"]')).toBeVisible({ timeout: 30_000 });
    await page.locator('[data-action="continue"]').dispatchEvent('click');
    await expect(page.locator('#app')).toHaveAttribute('data-screen', 'game', { timeout: 60_000 });
    await expect(page.locator('html')).toHaveAttribute('data-carta-kit', 'loaded', { timeout: 60_000 });
    await expect(page.locator('html')).toHaveAttribute('data-carta-scene', 'lampRoom');
    await expect(page.locator('#scene')).toBeVisible();
    await expect(page.locator('.chapter-badge')).toContainText(/La notte del temporale/i);
    await expect(page.locator('.flash-game')).toBeVisible();
    await expect(page.locator('.flash-button')).toHaveCount(3);
    await expect(page.locator('.flash-hint')).toContainText(/Due lampi/i);

    /* Wrong signal (one long flash) stays in the lamp room with a gentle hint. */
    await page.locator('.flash-button[data-flash="one"]').dispatchEvent('click');
    await expect(page.locator('.flash-feedback')).toContainText(/muto/i);
    await expect(page.locator('.flash-game')).toBeVisible();

    /* Right signal via keyboard: two flashes from the lighthouse. */
    await page.keyboard.press('2');
    await expect(page.locator('.flash-game')).toHaveCount(0);
    await expect(page.locator('.dialogue-text')).toContainText(/Due lampi dal faro/i);
    await page.locator('[data-action="advance"]').dispatchEvent('click');
    await expect(page.locator('.chapter-overlay')).toBeVisible({ timeout: 30_000 });
    await expect(page.locator('html')).toHaveAttribute('data-carta-scene', 'exterior');
    const facts = await page.evaluate(() => JSON.parse(localStorage.getItem('carta.save.v1') || '{}').facts);
    expect(facts).toContain('segnaleSonoQui');
    expect(facts).toContain('diarioFaro');
    expect(errors).toEqual([]);
  });
});
