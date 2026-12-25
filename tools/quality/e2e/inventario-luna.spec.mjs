import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';

/* L'INVENTARIO DELLA LUNA is a Vite film PWA: tests run on its build
   (projects/l-inventario-della-luna/dist, produced by `npm run build` or CI). */
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const DIST = join(ROOT, 'projects', 'l-inventario-della-luna', 'dist', 'index.html');
const APP = '/projects/l-inventario-della-luna/dist/';
const SETTINGS_KEY = 'linventariodellaluna.v1.settings';

test.skip(!existsSync(DIST), 'build the film first: cd projects/l-inventario-della-luna && npm run build');
test.use({
  video: 'off',
  viewport: { width: 960, height: 540 },
  deviceScaleFactor: 1,
  launchOptions: {
    args: ['--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required']
  }
});
test.setTimeout(240_000);

function collectErrors(page) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(`JS: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    const text = m.text();
    if (/AudioContext encountered an error/.test(text)) return;
    errors.push(`console: ${text}`);
  });
  page.on('response', (r) => {
    if (r.url().includes('/projects/l-inventario-della-luna/') && r.status() >= 400) {
      errors.push(`${r.status()} ${r.url()}`);
    }
  });
  return errors;
}

async function openApp(page, settings = {}) {
  await page.addInitScript(([key, data]) => {
    window.localStorage.setItem(key, JSON.stringify(data));
  }, [SETTINGS_KEY, {
    quality: 'low',
    subtitles: true,
    subtitleSize: 'medium',
    voices: false,
    volume: 0.5,
    muted: true,
    speed: 1,
    cinema: false,
    language: 'it',
    reducedEffects: false,
    ...settings
  }]);
  await page.goto(APP);
  await page.waitForFunction(() => document.querySelector('#loading')?.classList.contains('is-done'), null, {
    timeout: 90_000
  });
  await expect(page.locator('#menu')).toBeVisible();
  await page.waitForTimeout(500);
}

const state = (page) => page.evaluate(() => window.__INVENTARIO_LUNA__.getState());

test('PWA manifest, social meta, bilingual UI, transcript, acts and behind the scenes', async ({ page }) => {
  const errors = collectErrors(page);
  await openApp(page);

  /* Manifest & social meta */
  const manifestRes = await page.request.get(`${APP}manifest.webmanifest`);
  expect(manifestRes.ok()).toBe(true);
  const manifest = await manifestRes.json();
  expect(manifest.display).toBe('standalone');
  expect(manifest.icons.some((icon) => icon.sizes === '512x512' && icon.purpose === 'maskable')).toBe(true);
  expect(manifest.screenshots).toHaveLength(2);
  for (const shot of manifest.screenshots) {
    expect((await page.request.get(`${APP}${shot.src}`)).ok()).toBe(true);
  }
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', /og-poster\.jpg$/);
  await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute('content', 'summary_large_image');
  const jsonLd = await page.locator('script[type="application/ld+json"]').textContent();
  expect(JSON.parse(jsonLd)['@type']).toBe('Movie');
  expect(JSON.parse(jsonLd).duration).toBe('PT13M37S');
  expect((await page.request.get(`${APP}og-poster.jpg`)).ok()).toBe(true);

  /* Service worker generated at build time */
  const swRes = await page.request.get(`${APP}sw.js`);
  expect(swRes.ok()).toBe(true);
  const swText = await swRes.text();
  expect(swText).toContain('l-inventario-della-luna-1.4.0-');
  expect(swText).toContain('assets/models/');

  /* Acts panel */
  await page.locator('#btn-menu-acts').click();
  await expect(page.locator('#acts-panel')).toBeVisible();
  await expect(page.locator('.act-row')).toHaveCount(6);
  await expect(page.locator('.act-row').first()).toContainText('ATTO I');
  await page.keyboard.press('Escape');
  await expect(page.locator('#acts-panel')).toBeHidden();

  /* Settings: language switch IT -> EN, then back from the menu */
  await page.locator('#btn-menu-settings').click();
  await expect(page.locator('#settings-panel')).toBeVisible();
  await page.locator('#language-select').selectOption('en');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('#settings-title')).toHaveText('Settings');
  await page.locator('#btn-transcript').click();
  await expect(page.locator('#transcript-panel')).toBeVisible();
  await expect(page.locator('.transcript__act')).toHaveCount(6);
  await expect(page.locator('.transcript__line')).toHaveCount(218);
  await expect(page.locator('.transcript__line').first()).toContainText('Angelica! Angelica!');
  await expect(page.locator('.transcript__act h3').first()).toContainText('ACT I');
  await page.locator('#btn-close-transcript').click();
  await page.locator('#btn-close-settings').click();
  await expect(page.locator('#btn-watch span')).toHaveText('Watch the film');
  await expect(page.locator('#btn-menu-language')).toHaveText('Italiano');
  await page.locator('#btn-menu-language').click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'it');
  await expect(page.locator('#btn-watch span')).toHaveText('Guarda il film');

  /* Behind the scenes: gallery, compressed 3D model viewer, soundtrack list */
  await page.locator('#btn-menu-extras').click();
  await expect(page.locator('#extras-panel')).toBeVisible();
  await expect(page.locator('#extras-gallery img')).toHaveCount(8);
  await expect
    .poll(() =>
      page.locator('#extras-gallery img').first().evaluate((img) => img.complete && img.naturalWidth > 100)
    )
    .toBe(true);
  await page.locator('#tab-models').click();
  await page.waitForFunction(() => document.getElementById('model-status')?.dataset.state === 'ready', null, {
    timeout: 30_000
  });
  await page.locator('#tab-music').click();
  await expect(page.locator('.track')).toHaveCount(6);
  await page.locator('#btn-close-extras').click();
  await expect(page.locator('#extras-panel')).toBeHidden();

  expect(errors).toEqual([]);
});

test('film streams by act, switches subtitles IT/EN live and ends with shareable end card', async ({ page }) => {
  const errors = collectErrors(page);
  await openApp(page, { language: 'en' });

  await page.locator('#btn-watch').click();
  await page.waitForFunction(
    () => {
      const s = window.__INVENTARIO_LUNA__.getState();
      return s.mode === 'film' && s.playing === true && Boolean(s.stage);
    },
    null,
    { timeout: 90_000 }
  );
  await expect(page.locator('#hud')).toBeVisible();
  await expect(page.locator('#menu')).toHaveAttribute('aria-hidden', 'true');
  const duration = (await state(page)).duration;
  expect(duration).toBeGreaterThan(800);

  /* English subtitles at a known line, then live switch to Italian */
  await page.evaluate(() => window.__INVENTARIO_LUNA__.seek(21));
  await expect(page.locator('.subtitles__text')).toContainText("For three nights Orlando hasn't slept", {
    timeout: 45_000
  });
  await expect(page.locator('.subtitles__speaker')).toHaveText('PASTORE');
  await page.locator('[data-action="settings"]').click();
  await expect(page.locator('#settings-panel')).toBeVisible();
  await page.locator('#language-select').selectOption('it');
  await expect(page.locator('.subtitles__text')).toContainText('Da tre notti Orlando non dorme', {
    timeout: 15_000
  });
  await page.locator('#btn-close-settings').click();
  await expect(page.locator('#menu')).toHaveAttribute('aria-hidden', 'true');

  /* Jump to the final act (lazy loaded) and reach the end card */
  await page.evaluate((d) => window.__INVENTARIO_LUNA__.seek(d - 1.1), duration);
  await page.waitForFunction(() => window.__INVENTARIO_LUNA__.getState().mode === 'ended', null, {
    timeout: 120_000
  });
  await expect(page.locator('#end-card')).toBeVisible();
  await expect(page.locator('#end-title')).toHaveText("L'INVENTARIO DELLA LUNA");
  await expect(page.locator('.end-card__more a')).toHaveCount(3);
  await expect(page.locator('.end-card__more a').first()).toHaveAttribute('href', '../la-corona-e-la-testa-v2/');
  await expect(page.locator('#btn-end-share')).toBeVisible();
  await expect(page.locator('#btn-end-share')).toBeVisible();

  /* Share fallback: clipboard copy with toast */
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'share', { value: undefined, configurable: true });
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: async () => undefined },
      configurable: true
    });
  });
  await page.locator('#btn-end-share').click();
  await expect(page.locator('#toast')).toContainText('Link copiato negli appunti');

  expect(errors).toEqual([]);
});
