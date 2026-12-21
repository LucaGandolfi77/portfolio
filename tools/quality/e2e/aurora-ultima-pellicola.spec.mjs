import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';

/* AURORA — L'ULTIMA PELLICOLA is a Vite app: the test runs on its build
   (projects/aurora-ultima-pellicola/dist, built before the test job). */
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const DIST = join(ROOT, 'projects', 'aurora-ultima-pellicola', 'dist', 'index.html');
const APP = '/projects/aurora-ultima-pellicola/dist/';

test.skip(!existsSync(DIST), 'build the app first: cd projects/aurora-ultima-pellicola && npm run build');
test.use({ video: 'off' });
/* Un solo worker per progetto: le scene 3D in software WebGL sono affamate di memoria. */
test.describe.configure({ mode: 'serial' });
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

test.describe("AURORA — L'ULTIMA PELLICOLA", () => {
  test('title localization, dialog focus, Blender kit, quality profiles and HUD labels', async ({ page }, testInfo) => {
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('response', (r) => r.url().includes('/projects/aurora-ultima-pellicola/') && r.status() >= 400 && errors.push(`${r.status()} ${r.url()}`));

    await page.goto(APP);
    await expect(page.locator('[data-action="new-game"]')).toBeVisible({ timeout: 30_000 });

    /* Localized document metadata and title controls. */
    await expect(page.locator('html')).toHaveAttribute('lang', 'it');
    await expect(page.locator('html')).toHaveAttribute('data-aurora-lang', 'it');
    await expect(page.locator('.title-copy .eyebrow')).toContainText('Cinque rulli');
    await expect(page.locator('.title-screen')).toBeVisible();
    for (const action of ['lang', 'sound', 'about']) {
      await expect(page.locator(`.title-actions [data-action="${action}"]`)).toHaveAttribute('aria-label', /.+/);
    }
    await page.locator('.title-actions [data-action="lang"]').click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.locator('html')).toHaveAttribute('data-aurora-lang', 'en');
    await expect(page.locator('.title-copy h2')).toHaveText('The Last Reel');
    await expect(page.locator('.title-copy .eyebrow')).toContainText('Five reels');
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
    await expect(page.locator('.title-copy h1')).toHaveText('AURORA');

    await enterFirstChapter(page);
    /* The props come from the Blender kit (kit-aurora.glb), not the backup. */
    await expect(page.locator('html')).toHaveAttribute('data-aurora-kit', 'loaded', { timeout: 30_000 });
    await expect(page.locator('#scene')).toBeVisible();
    /* Auto quality resolves to a real tier on every device (software WebGL in CI). */
    await expect(page.locator('html')).toHaveAttribute('data-aurora-quality', /^(low|medium|high)$/);
    await expect(page.locator('html')).toHaveAttribute('data-aurora-quality-choice', 'auto');
    /* HUD controls expose accessible names. */
    const labels = await page.locator('.hud-actions .icon-button').evaluateAll((els) =>
      els.map((el) => el.getAttribute('aria-label') || '')
    );
    expect(labels).toHaveLength(6);
    expect(labels.every((label) => label.trim().length > 0)).toBe(true);

    /* Ada walks: no errors while the world renders in software WebGL. */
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
    await expect(page.locator('html')).toHaveAttribute('data-aurora-quality-choice', 'high');
    expect(await page.evaluate(() => localStorage.getItem('aurora.graphics.v1'))).toBe('high');
    await expect(page.locator('[data-action="graphics"]')).toContainText(/Alta|High/i);
    await expect(page.locator('html')).toHaveAttribute('data-aurora-quality', /^(low|medium|high)$/);

    await page.locator('[data-action="graphics"]').dispatchEvent('click');
    await expect(page.locator('html')).toHaveAttribute('data-aurora-quality-choice', 'medium');
    await expect(page.locator('[data-action="graphics"]')).toContainText(/Media|Medium/i);
    expect(await page.evaluate(() => localStorage.getItem('aurora.graphics.v1'))).toBe('medium');

    await page.locator('[data-action="graphics"]').dispatchEvent('click');
    await expect(page.locator('html')).toHaveAttribute('data-aurora-quality-choice', 'low');
    await expect(page.locator('[data-action="graphics"]')).toContainText(/Bassa|Low/i);
    expect(await page.evaluate(() => localStorage.getItem('aurora.graphics.v1'))).toBe('low');

    await page.locator('[data-action="graphics"]').dispatchEvent('click');
    await expect(page.locator('html')).toHaveAttribute('data-aurora-quality-choice', 'auto');
    await expect(page.locator('[data-action="graphics"]')).toContainText(/Auto/i);
    expect(await page.evaluate(() => localStorage.getItem('aurora.graphics.v1'))).toBe('auto');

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

  test('red reel, hidden ending and reel replay work from a saved state', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const facts = ['vistaEttore', 'madreLiliana', 'sedieNino', 'bigliettoPia', 'pianoMimo', 'reelSegreta', 'lampadaPronta'];
    const flags = ['ninoFiducia', 'piaFiducia', 'mimoFiducia'];
    await page.addInitScript(({ facts: seedFacts, flags: seedFlags }) => {
      try {
        localStorage.setItem('aurora.lang.v1', 'it');
        localStorage.setItem('aurora.sound.v1', 'off');
        localStorage.setItem('aurora.save.v1', JSON.stringify({
          version: 1,
          chapter: 5,
          facts: seedFacts,
          flags: seedFlags,
          completed: [],
          rewinds: 3,
          dialogue: { dialogueId: 'd5_finale', nodeId: 'fin3', baseFlags: seedFlags, baseCompleted: [], rewound: false },
          lastDialogue: null,
          finalChoice: null
        }));
      } catch {
        /* ignore */
      }
    }, { facts, flags });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(APP);
    await expect(page.locator('[data-action="continue"]')).toBeVisible({ timeout: 30_000 });
    await page.locator('[data-action="continue"]').click();
    await expect(page.locator('#app')).toHaveAttribute('data-screen', 'game', { timeout: 60_000 });
    await expect(page.locator('.dialogue-box')).toBeVisible({ timeout: 30_000 });
    /* Variante condizionata: la pellicola è integra. */
    await expect(page.locator('.dialogue-text')).toContainText('La pellicola rossa è integra');
    await expect(page.locator('.film-hud')).toHaveAttribute('aria-label', /7 fotogrammi chiave, 3 alleanze, 3 giunte/);
    await page.locator('[data-action="choice"][data-id="proietta"]').dispatchEvent('click');
    await expect(page.locator('.reel-sequence')).toBeVisible({ timeout: 15_000 });
    await expect(page.locator('.reel-caption')).toContainText(/Pia e Fulvio|Pasqua 1941/);
    await page.locator('[data-reel-action="skip"]').click();
    await expect(page.locator('.ending-screen')).toBeVisible({ timeout: 10_000 });
    await expect(page.locator('.ending-card h1')).toHaveText('Aurora');
    /* Dopo il primo finale si può rivedere un rullo dal titolo. */
    await page.locator('.ending-actions [data-action="chapters"]').dispatchEvent('click');
    await expect(page.locator('#reels-title')).toBeVisible({ timeout: 10_000 });
    await page.locator('[data-action="start-chapter"][data-chapter="2"]').dispatchEvent('click');
    await expect(page.locator('#app')).toHaveAttribute('data-screen', 'game', { timeout: 60_000 });
    await expect(page.locator('#chapter-card-title')).toHaveText('Il paese', { timeout: 30_000 });
    expect(errors).toEqual([]);
  });

  test('reading mode takes over without WebGL: places, dialogue, journal and first hint', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.addInitScript(() => {
      const orig = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, ...args) {
        if (typeof type === 'string' && type.toLowerCase().startsWith('webgl')) return null;
        return orig.call(this, type, ...args);
      };
      try {
        localStorage.setItem('aurora.lang.v1', 'it');
        localStorage.setItem('aurora.sound.v1', 'off');
      } catch {
        /* ignore */
      }
    });
    await page.goto(APP);
    await page.waitForSelector('[data-action="new-game"]', { timeout: 30_000 });
    await page.locator('[data-action="new-game"]').click();
    await expect(page.locator('[data-action="intro-next"]')).toBeVisible({ timeout: 15_000 });
    await page.locator('[data-action="intro-next"]').click();
    await expect(page.locator('[data-action="begin-story"]')).toBeVisible({ timeout: 15_000 });
    await page.locator('[data-action="begin-story"]').click();
    /* Senza WebGL 2 si entra nel libro 2D, senza schermate di errore. */
    await expect(page.locator('.book-screen')).toBeVisible({ timeout: 15_000 });
    await expect(page.locator('#chapter-card-title')).toHaveText('La cabina', { timeout: 10_000 });
    await page.locator('[data-action="begin-chapter"]').dispatchEvent('click');
    await expect(page.locator('.book-places .place-card').first()).toBeVisible({ timeout: 10_000 });
    await expect(page.locator('.first-hint')).toBeVisible();
    await page.locator('[data-action="dismiss-hint"]').dispatchEvent('click');
    await expect(page.locator('.first-hint')).toHaveCount(0);
    /* Dialogo di lettura: due passi, un fotogramma. */
    await page.locator('.place-card[data-dialogue="d1_borsa"]').click();
    await expect(page.locator('.dialogue-box')).toBeVisible();
    await expect(page.locator('.dialogue-text')).toContainText('Scuola di Cinematografia');
    await page.locator('[data-action="advance"]').dispatchEvent('click');
    await expect(page.locator('.dialogue-text')).toContainText('Ammissione confermata');
    await page.locator('[data-action="advance"]').dispatchEvent('click');
    await expect(page.locator('.dialogue-box')).toHaveCount(0);
    /* Diario: tracker 1/18 e voce sbloccata. */
    await page.locator('.book-top [data-action="journal"]').dispatchEvent('click');
    await expect(page.locator('.journal-progress')).toContainText('1/18');
    await expect(page.locator('.film-frame')).toHaveCount(1);
    await page.locator('.journal-modal [data-action="close-overlay"]').first().dispatchEvent('click');
    await expect(page.locator('.journal-modal')).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test('honours prefers-reduced-motion on the title screen', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(APP);
    await expect(page.locator('[data-action="new-game"]')).toBeVisible({ timeout: 30_000 });
    await expect(page.locator('html')).toHaveAttribute('data-aurora-motion', 'reduced');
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
    await expect(page.locator('html')).toHaveAttribute('data-aurora-kit', 'loaded', { timeout: 30_000 });
    await expect(page.locator('#scene')).toBeVisible();

    const lost = await page.evaluate(() => {
      const canvas = document.querySelector('#scene');
      const gl = canvas?.getContext('webgl2');
      const ext = gl?.getExtension('WEBGL_lose_context');
      if (!ext) return false;
      window.__auroraContextExt = ext;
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
      window.__auroraContextExt?.restoreContext();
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
    await page.route(/kit-aurora\.glb$/, (route) => route.abort());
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
    await expect(page.locator('html')).toHaveAttribute('data-aurora-kit', 'fallback', { timeout: 30_000 });
    await expect(page.locator('#scene')).toBeVisible();
    await page.keyboard.down('d');
    await page.waitForTimeout(1200);
    await page.keyboard.up('d');
    expect(errors).toEqual([]);
  });

  test('audio mix, sound captions and auto-advance work in reading mode', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.addInitScript(() => {
      const orig = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, ...args) {
        if (typeof type === 'string' && type.toLowerCase().startsWith('webgl')) return null;
        return orig.call(this, type, ...args);
      };
      try {
        localStorage.setItem('aurora.lang.v1', 'it');
        localStorage.setItem('aurora.sound.v1', 'off');
      } catch {
        /* ignore */
      }
    });
    await page.goto(APP);
    await page.waitForSelector('[data-action="new-game"]', { timeout: 30_000 });
    await page.locator('[data-action="new-game"]').click();
    await page.locator('[data-action="intro-next"]').click();
    await page.locator('[data-action="begin-story"]').click();
    await expect(page.locator('.book-screen')).toBeVisible({ timeout: 15_000 });
    await page.locator('[data-action="begin-chapter"]').dispatchEvent('click');
    await expect(page.locator('.book-places .place-card').first()).toBeVisible({ timeout: 10_000 });

    /* Menu: quattro slider di volume, didascalie e avanzamento automatico. */
    await page.locator('.book-top [data-action="menu"]').dispatchEvent('click');
    await expect(page.locator('.audio-mix input[type="range"]')).toHaveCount(4);
    await page.locator('input[data-volume="master"]').evaluate((el) => {
      el.value = '50';
      el.dispatchEvent(new Event('input', { bubbles: true }));
    });
    const volumes = await page.evaluate(() => JSON.parse(localStorage.getItem('aurora.audio.v1') || '{}'));
    expect(volumes.master).toBe(0.5);
    await page.locator('[data-action="captions"]').dispatchEvent('click');
    await expect(page.locator('[data-action="captions"]')).toContainText(/Sì|On/i);
    expect(await page.evaluate(() => localStorage.getItem('aurora.captions.v1'))).toBe('on');
    await page.locator('[data-action="auto-advance"]').dispatchEvent('click');
    expect(await page.evaluate(() => localStorage.getItem('aurora.auto.v1'))).toBe('on');
    await page.locator('.menu-modal [data-action="close-overlay"]').first().dispatchEvent('click');
    await expect(page.locator('.menu-modal')).toHaveCount(0);

    /* Riavvolgere mostra la didascalia del suono. */
    await page.locator('.place-card[data-dialogue="d1_borsa"]').click();
    await expect(page.locator('.dialogue-box')).toBeVisible();
    await page.locator('.dialogue-box [data-action="rewind"]').dispatchEvent('click');
    await expect(page.locator('#caption')).toHaveClass(/show/);
    await expect(page.locator('#caption')).toContainText(/riavvolge/i);
    /* Con l'avanzamento automatico le battute senza scelta scorrono da sole. */
    await expect(page.locator('.dialogue-text')).toContainText('Ammissione confermata', { timeout: 12_000 });
    await expect(page.locator('.dialogue-box')).toHaveCount(0, { timeout: 12_000 });
    expect(errors).toEqual([]);
  });

  test('serves the shell and cached heavy assets offline through the service worker', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(APP);
    await expect(page.locator('[data-action="new-game"]')).toBeVisible({ timeout: 30_000 });
    const cached = await page.evaluate(async () => {
      const registration = await navigator.serviceWorker.ready;
      (navigator.serviceWorker.controller ?? registration.active)?.postMessage({ type: 'warm-heavy' });
      const urls = [
        './models/kit-aurora.glb',
        './art/floor-wood-detail.webp',
        './art/decal-clock-face.webp',
        './art/orm-metal.webp'
      ].map((asset) => new URL(asset, location.href).href);
      const deadline = Date.now() + 30_000;
      while (Date.now() < deadline) {
        const keys = (await caches.keys()).filter((key) => key.startsWith('aurora-ultima-pellicola--'));
        for (const key of keys) {
          const cache = await caches.open(key);
          const found = await Promise.all(urls.map((url) => cache.match(url, { ignoreVary: true })));
          if (found.every(Boolean)) return true;
        }
        await new Promise((resolve) => setTimeout(resolve, 250));
      }
      return false;
    });
    expect(cached).toBe(true);

    await page.context().setOffline(true);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.locator('[data-action="new-game"]')).toBeVisible({ timeout: 30_000 });
    const asset = await page.evaluate(async () => {
      const response = await fetch(new URL('./models/kit-aurora.glb', location.href).href);
      return { ok: response.ok, size: (await response.arrayBuffer()).byteLength };
    });
    expect(asset.ok).toBe(true);
    expect(asset.size).toBeGreaterThan(100_000);
    expect(errors).toEqual([]);
  });
});
