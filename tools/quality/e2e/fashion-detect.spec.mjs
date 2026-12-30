import { expect, test } from '@playwright/test';

const APP = '/projects/fashion-detect/index.html';

test.use({ locale: 'en-US', video: 'off', serviceWorkers: 'block' });
test.describe.configure({ timeout: 60_000 });

const WORKER_OK = `
const MAP = {
  dress: 0.62, 'red evening dress': 0.55, jacket: 0.12, 'brown leather jacket': 0.08,
  shirt: 0.05, 'white casual sneakers': 0.04, 'blue denim jeans': 0.03,
  sneakers: 0.02, boots: 0.02, heels: 0.02, 'black high heels': 0.02, 'black ankle boots': 0.02
};
self.onmessage = (event) => {
  const m = event.data || {};
  if (m.type === 'load') {
    self.postMessage({ type: 'progress', pct: 42 });
    setTimeout(() => self.postMessage({ type: 'ready', device: 'wasm', model: 'stub' }), 30);
  } else if (m.type === 'classify') {
    const labels = (m.labels || []).map((label) => ({ label, score: MAP[label] ?? 0.02 }));
    labels.sort((a, b) => b.score - a.score);
    setTimeout(() => self.postMessage({ type: 'result', id: m.id, labels }), 10);
  }
};`;

const WORKER_LOW = `
const MAP = { sneakers: 0.34, boots: 0.31, 'white casual sneakers': 0.2, dress: 0.04, jacket: 0.03 };
self.onmessage = (event) => {
  const m = event.data || {};
  if (m.type === 'load') {
    setTimeout(() => self.postMessage({ type: 'ready', device: 'wasm', model: 'stub' }), 20);
  } else if (m.type === 'classify') {
    const labels = (m.labels || []).map((label) => ({ label, score: MAP[label] ?? 0.02 }));
    labels.sort((a, b) => b.score - a.score);
    setTimeout(() => self.postMessage({ type: 'result', id: m.id, labels }), 10);
  }
};`;

const WORKER_FAIL = `
self.onmessage = (event) => {
  if (event.data && event.data.type === 'load') {
    self.postMessage({ type: 'error', id: null, message: 'simulated model failure' });
  }
};`;

const TINY_PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');

async function boot(page, { worker = WORKER_OK, route = null } = {}) {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.addInitScript(() => {
    localStorage.setItem('pf.lang', 'en');
    localStorage.setItem('pf.theme', 'dark');
  });
  if (route) await route();
  else await page.route('**/js/vision-worker.js', (r) => r.fulfill({ status: 200, contentType: 'application/javascript', body: worker }));
  await page.goto(APP, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__fashion, null, { timeout: 15000 });
  return errors;
}

test('Liquid Glass shell, Atelier Prism stage, demo scan and results', async ({ page, isMobile }) => {
  const errors = await boot(page);
  await expect(page.locator('h1')).toHaveText('FASHION DETECT');
  await expect(page.locator('.fd-hero__note')).toBeVisible();
  await expect(page.locator('.fd-stage__details img')).toHaveCount(3);
  await expect(page.locator('#atelierStage')).toHaveAttribute('data-engine', /^(webgl|frames|still)$/);
  const engine = await page.locator('#atelierStage').getAttribute('data-engine');
  if (engine === 'webgl') {
    await expect(page.locator('.fd-viewer-canvas')).toHaveCount(1);
    await expect(page.locator('#atelierArt')).toHaveClass(/has-viewer/);
  } else {
    await expect(page.locator('#atelierModel')).toBeVisible();
    await expect(page.locator('#atelierModel')).toHaveAttribute('src', /assets\/fashion\/(?:state-idle|turntable\/fashion-\d\d)\.webp/);
  }
  await expect(page.locator('#analyzeBtn')).toBeDisabled();
  await expect(page.locator('#offlineBar')).toBeHidden();
  await expect(page.locator('#resultEmpty')).toBeVisible();
  await expect(page.locator('#historyList .fd-history__empty')).toBeVisible();

  // Demo illustration: preview, metadata and local palette work without the model.
  await page.locator('#demoBtn').click();
  await expect(page.locator('#previewWrap')).toBeVisible();
  await expect(page.locator('#previewKind')).toHaveText('demo illustration');
  await expect(page.locator('#previewDims')).toHaveText('480 × 600 px');
  await expect(page.locator('#quickPalette .fd-swatch')).not.toHaveCount(0);
  await expect(page.locator('#analyzeBtn')).toBeEnabled();
  await expect(page.locator('#atelierStage')).toHaveAttribute('data-state', 'scanning');

  // Analysis with deterministic CLIP stub.
  await page.locator('#analyzeBtn').click();
  await page.waitForFunction(() => !!window.__fashion.state.result, null, { timeout: 15000 });
  await expect(page.locator('#resultContent')).toBeVisible();
  await expect(page.locator('#resultEmpty')).toBeHidden();
  await expect(page.locator('#resultTitle')).toHaveText('Dress');
  await expect(page.locator('#resultScore')).toHaveText('62%');
  await expect(page.locator('#resultConfidence')).toHaveText('High confidence');
  await expect(page.locator('.fd-rank__row')).toHaveCount(5);
  await expect(page.locator('.fd-rank__row').first()).toContainText('Dress');
  await expect(page.locator('#resultLowHint')).toBeHidden();
  await expect(page.locator('#paletteList .fd-swatch-card')).not.toHaveCount(0);
  await expect(page.locator('#productList .fd-product').first()).toContainText('Red Dress');
  await expect(page.locator('#productList .fd-product').first()).toContainText('55% match');
  await expect(page.locator('#modelStatus')).toHaveAttribute('data-state', 'ready');
  await expect(page.locator('#modelStatusText')).toHaveText('Ready');
  await expect(page.locator('#analyzeError')).toBeHidden();
  await expect(page.locator('#atelierStage')).toHaveAttribute('data-state', 'result');
  await expect(page.locator('#historyCount')).toContainText('1 scans');
  await expect(page.locator('.fd-history__card')).toHaveCount(1);
  await expect(page.locator('.fd-history__card')).toContainText('Dress');
  const state = await page.evaluate(() => window.__fashion.state);
  expect(state.result.top.label).toBe('dress');
  expect(state.result.confidence).toBe('high');
  expect(state.history.length).toBe(1);
  expect(state.palette.length).toBeGreaterThanOrEqual(2);
  expect(state.modelReady).toBe(true);

  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(1);
  if (isMobile) {
    expect(await page.locator('.fd-stage__details').evaluate((el) => getComputedStyle(el).display)).toBe('none');
    const sticky = await page.locator('#analyzeBtn').boundingBox();
    expect(sticky.width).toBeGreaterThan(120);
  }
  expect(errors).toEqual([]);
});

test('custom labels, presets, low confidence, history persistence and clearing', async ({ page }) => {
  const errors = await boot(page, { worker: WORKER_LOW });

  await page.locator('#labelPresets [data-preset="shoes"]').click();
  await expect(page.locator('#labelsInput')).toHaveValue('sneakers, boots, heels, sandals, loafers');
  await expect(page.locator('#labelPresets [data-preset="shoes"]')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#labelsInput').fill('sneakers, boots');
  await page.locator('#labelsInput').blur();
  await expect(page.locator('#labelPresets .is-active')).toHaveCount(0);

  await page.locator('#demoBtn').click();
  await expect(page.locator('#previewWrap')).toBeVisible();
  await page.locator('#analyzeBtn').click();
  await page.waitForFunction(() => !!window.__fashion.state.result, null, { timeout: 15000 });
  await expect(page.locator('#resultTitle')).toHaveText('Sneakers');
  await expect(page.locator('#resultScore')).toHaveText('34%');
  await expect(page.locator('#resultConfidence')).toHaveText('Low confidence');
  await expect(page.locator('#resultLowHint')).toBeVisible();
  await expect(page.locator('#resultLowHint')).toContainText('Low confidence');
  await expect(page.locator('.fd-rank__row')).toHaveCount(2);
  await expect(page.locator('#productList .fd-product').first()).toContainText('White Sneakers');
  expect(await page.evaluate(() => window.__fashion.state.settings.preset)).toBe('custom');

  // Reload: labels and history survive, saved scan can be reopened without the model.
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() => window.__fashion, null, { timeout: 15000 });
  await expect(page.locator('#labelsInput')).toHaveValue('sneakers, boots');
  await expect(page.locator('.fd-history__card')).toHaveCount(1);
  await expect(page.locator('.fd-history__card')).toContainText('Sneakers');
  await expect(page.locator('#analyzeBtn')).toBeDisabled();
  await page.locator('[data-view-scan]').click();
  await expect(page.locator('#resultContent')).toBeVisible();
  await expect(page.locator('#resultTitle')).toHaveText('Sneakers');
  await expect(page.locator('#resultConfidence')).toHaveText('Low confidence');
  await expect(page.locator('#historyList .fd-history__card')).toHaveClass(/is-active/);
  await expect(page.locator('#atelierStage')).toHaveAttribute('data-state', 'result');
  expect(await page.evaluate(() => window.__fashion.state.analyzeDisabled)).toBe(true);

  // Removing the saved scan resets the panel.
  await page.locator('[data-remove-scan]').click();
  await expect(page.locator('#historyList .fd-history__empty')).toBeVisible();
  await expect(page.locator('#resultEmpty')).toBeVisible();
  await expect(page.locator('#previewEmpty')).toBeVisible();

  // New scan, then clear history through the accessible modal.
  await page.locator('#demoBtn').click();
  await expect(page.locator('#previewWrap')).toBeVisible();
  await page.locator('#analyzeBtn').click();
  await page.waitForFunction(() => !!window.__fashion.state.result, null, { timeout: 15000 });
  await expect(page.locator('#historyCount')).toContainText('1 scans');
  await page.locator('#clearHistory').click();
  await expect(page.locator('#modal')).toBeVisible();
  await page.locator('#modalCancel').click();
  await expect(page.locator('#historyList .fd-history__card')).toHaveCount(1);
  await page.locator('#clearHistory').click();
  await page.locator('#modalConfirm').click();
  await expect(page.locator('#historyList .fd-history__empty')).toBeVisible();
  await expect(page.locator('#clearHistory')).toBeHidden();
  expect(await page.evaluate(() => window.__fashion.state.history.length)).toBe(0);
  expect(errors).toEqual([]);
});

test('file upload, model error with retry and offline banner', async ({ page, context }) => {
  let failFirst = true;
  const errors = await boot(page, {
    route: () => page.route('**/js/vision-worker.js', (r) => r.fulfill({
      status: 200, contentType: 'application/javascript', body: failFirst ? WORKER_FAIL : WORKER_OK
    }))
  });

  await page.locator('#fileInput').setInputFiles({ name: 'outfit.png', mimeType: 'image/png', buffer: TINY_PNG });
  await expect(page.locator('#previewWrap')).toBeVisible();
  await expect(page.locator('#previewKind')).toHaveText('photo');
  await expect(page.locator('#previewDims')).toHaveText('1 × 1 px');
  await expect(page.locator('#analyzeBtn')).toBeEnabled();

  // First model load fails: accessible error, retry control and error stage.
  await page.locator('#analyzeBtn').click();
  await expect(page.locator('#analyzeError')).toBeVisible();
  await expect(page.locator('#analyzeErrorTitle')).toHaveText('The vision model could not be loaded');
  await expect(page.locator('#modelStatus')).toHaveAttribute('data-state', 'error');
  await expect(page.locator('#modelStatusText')).toHaveText('Load failed');
  await expect(page.locator('#retryModelBtn')).toBeVisible();
  await expect(page.locator('#atelierStage')).toHaveAttribute('data-state', 'error');
  await expect(page.locator('#resultContent')).toBeHidden();
  expect(await page.evaluate(() => window.__fashion.state.errorVisible)).toBe(true);

  // Retry creates a fresh worker; it loads and immediately analyses the pending photo.
  failFirst = false;
  await page.locator('#retryModelBtn').click();
  await page.waitForFunction(() => !!window.__fashion.state.result, null, { timeout: 15000 });
  await expect(page.locator('#resultTitle')).toHaveText('Dress');
  await expect(page.locator('#analyzeError')).toBeHidden();
  await expect(page.locator('#modelStatus')).toHaveAttribute('data-state', 'ready');
  await expect(page.locator('#retryModelBtn')).toBeHidden();
  await expect(page.locator('#atelierStage')).toHaveAttribute('data-state', 'result');
  await expect(page.locator('.fd-history__card')).toHaveCount(1);

  // Offline event toggles the banner; palette and history remain local.
  await context.setOffline(true);
  await expect(page.locator('#offlineBar')).toBeVisible();
  await context.setOffline(false);
  await expect(page.locator('#offlineBar')).toBeHidden();
  expect(errors).toEqual([]);
});

test('PWA: service worker precaches shell, Blender assets, fonts, vendor and products', async ({ browser }) => {
  const context = await browser.newContext({ locale: 'en-US', serviceWorkers: 'allow' });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(APP, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__fashion, null, { timeout: 15000 });
  const info = await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    const keys = await caches.keys();
    const key = keys.find((k) => k.startsWith('fashion-detector--0.2.0--'));
    if (!key) return { keys, assets: [] };
    const cache = await caches.open(key);
    const requests = await cache.keys();
    return { key, assets: requests.map((r) => new URL(r.url).pathname) };
  });
  expect(info.key).toBeTruthy();
  for (const suffix of [
    '/projects/fashion-detect/index.html',
    '/projects/fashion-detect/css/app.css',
    '/projects/fashion-detect/js/main.js',
    '/projects/fashion-detect/js/vision-worker.js',
    '/projects/fashion-detect/models3d/fashion-prism.glb',
    '/projects/fashion-detect/assets/fashion/hero.webp',
    '/projects/fashion-detect/assets/fashion/state-idle.webp',
    '/projects/fashion-detect/assets/fashion/state-error.webp',
    '/projects/fashion-detect/assets/fashion/detail-form.webp',
    '/projects/fashion-detect/assets/fashion/turntable/fashion-00.webp',
    '/projects/fashion-detect/assets/fashion/turntable/fashion-35.webp',
    '/projects/fashion-detect/assets/fashion/products/dress.webp',
    '/projects/fashion-detect/fonts/inter-latin.woff2',
    '/projects/fashion-detect/vendor/three.module.js',
    '/projects/_shared/shell.js'
  ]) {
    expect(info.assets).toContain(suffix);
  }
  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute('href', 'manifest.webmanifest');
  const manifest = await page.evaluate(async () => (await fetch('manifest.webmanifest')).json());
  expect(manifest.name).toBe('Fashion Detect — Liquid Glass Atelier');
  expect(manifest.display).toBe('standalone');

  // Offline navigation: the precached shell still boots.
  await context.setOffline(true);
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() => window.__fashion, null, { timeout: 15000 });
  await expect(page.locator('h1')).toHaveText('FASHION DETECT');
  await context.setOffline(false);
  expect(errors).toEqual([]);
  await context.close();
});
