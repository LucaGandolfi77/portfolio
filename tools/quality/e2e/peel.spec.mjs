import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const APP = '/projects/peel/';

// Each case loads a 26 MB WASM model: run this spec serially so it does not
// starve the rest of the parallel suite (or itself) on slower machines.
test.describe.configure({ mode: 'serial' });

const HERE = dirname(fileURLToPath(import.meta.url));
const PHOTO_LUCA = resolve(HERE, '../../../assets/profile/luca-800.webp');
const PHOTO_BUSINESS = resolve(HERE, '../../../assets/profile/business-800.webp');
const PHOTO_CORGI = resolve(HERE, '../../../projects/peel/tests/fixtures/corgi-cc0.webp');

async function openApp(page) {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error' && !/favicon/i.test(message.text())) errors.push(message.text());
  });
  await page.goto(APP);
  await expect(page.locator('#homeView')).toBeVisible();
  return errors;
}

async function loadPhoto(page, file = PHOTO_LUCA) {
  await page.setInputFiles('#fileInput', file);
  await page.waitForFunction(() => window.__peel && window.__peel.getState().ready === true, null, { timeout: 55000 });
  await expect(page.locator('#processing')).toBeHidden();
  await expect(page.locator('#dock')).toBeVisible();
}

function stagePixel(page, nx, ny) {
  return page.evaluate(([x, y]) => {
    const canvas = document.getElementById('stageCanvas');
    const ctx = canvas.getContext('2d');
    const px = Math.min(canvas.width - 1, Math.max(0, Math.floor(x * canvas.width)));
    const py = Math.min(canvas.height - 1, Math.max(0, Math.floor(y * canvas.height)));
    const data = ctx.getImageData(px, py, 1, 1).data;
    return { r: data[0], g: data[1], b: data[2], a: data[3] };
  }, [nx, ny]);
}

async function waitForOfflineCache(page) {
  await page.waitForFunction(async () => {
    const needed = [
      '/models/modnet.onnx',
      '/models/mobilesam_vision_quantized.onnx',
      '/models/mobilesam_decoder_quantized.onnx'
    ];
    if (!('serviceWorker' in navigator) || !navigator.serviceWorker.controller) return false;
    const keys = await caches.keys();
    const urls = [];
    for (const key of keys) {
      const cache = await caches.open(key);
      for (const request of await cache.keys()) urls.push(request.url);
    }
    const hasWasm = urls.some((url) => url.includes('/vendor/ort/ort-wasm-simd-threaded.wasm'));
    return hasWasm && needed.every((part) => urls.some((url) => url.includes(part)));
  }, null, { timeout: 30000 });
}

async function tapCorgi(page) {
  const box = await page.locator('#stageCanvas').boundingBox();
  await page.mouse.click(box.x + box.width * 0.5, box.y + box.height * 0.52);
  await page.waitForFunction(() => {
    const s = window.__peel && window.__peel.getState();
    return s && s.ready === true && s.tapMode === false;
  }, null, { timeout: 30000 });
}

test('Peel lifts a person automatically and exports transparent PNG + styled JPEG', async ({ page }) => {
  test.setTimeout(70000);
  const errors = await openApp(page);
  await expect(page.locator('#homeView h1')).toContainText(/persona|person/i);
  await loadPhoto(page);
  expect((await page.evaluate(() => window.__peel.getState())).ready).toBe(true);

  // Transparent default: corners are clear, the person stays opaque.
  expect((await stagePixel(page, 0.02, 0.02)).a).toBeLessThan(10);
  expect((await stagePixel(page, 0.98, 0.02)).a).toBeLessThan(10);
  expect((await stagePixel(page, 0.5, 0.5)).a).toBeGreaterThan(220);

  // Compare toggles the original photo in place.
  await page.click('#compareBtn');
  await expect(page.locator('#compareBtn')).toHaveAttribute('aria-pressed', 'true');
  const originalCorner = await stagePixel(page, 0.02, 0.02);
  expect(originalCorner.a).toBeGreaterThan(240);
  expect(originalCorner.r + originalCorner.g + originalCorner.b).toBeGreaterThan(20);
  await page.click('#compareBtn');
  await expect(page.locator('#compareBtn')).toHaveAttribute('aria-pressed', 'false');
  expect((await stagePixel(page, 0.02, 0.02)).a).toBeLessThan(10);

  // Transparent PNG download (RGBA IHDR).
  const [pngDownload] = await Promise.all([page.waitForEvent('download'), page.click('#saveBtn')]);
  expect(pngDownload.suggestedFilename()).toMatch(/^peel-\d{8}-\d{4}\.png$/);
  const png = readFileSync(await pngDownload.path());
  expect(png.subarray(1, 4).toString('ascii')).toBe('PNG');
  expect(png.readUInt32BE(16)).toBe(800);
  expect(png.readUInt32BE(20)).toBe(800);
  expect(png[25]).toBe(6); // RGBA
  expect(png.length).toBeGreaterThan(50000);

  // Aurora backdrop + sticker outline.
  await page.click('[data-backdrop="aurora"]');
  await expect(page.locator('[data-backdrop="aurora"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#backdropName')).toHaveText('Aurora');
  await page.click('#stickerBtn');
  await expect(page.locator('#stickerBtn')).toHaveAttribute('aria-pressed', 'true');
  await page.waitForFunction(() => window.__peel.getState().outlineValid === true);
  expect((await stagePixel(page, 0.02, 0.02)).a).toBe(255);

  const [jpgDownload] = await Promise.all([page.waitForEvent('download'), page.click('#saveBtn')]);
  expect(jpgDownload.suggestedFilename()).toMatch(/^peel-\d{8}-\d{4}\.jpg$/);
  const jpg = readFileSync(await jpgDownload.path());
  expect(jpg[0]).toBe(0xff);
  expect(jpg[1]).toBe(0xd8);
  expect(jpg.length).toBeGreaterThan(20000);

  // Share is visible and labelled even when the browser has no Web Share API.
  await expect(page.locator('#shareBtn')).toHaveAccessibleName(/share|condividi/i);
  expect(errors).toEqual([]);
});

test('Peel refines with the brush, undo and reset; mobile dock has 44px targets', async ({ page }) => {
  test.setTimeout(70000);
  const errors = await openApp(page);
  await loadPhoto(page);

  expect((await stagePixel(page, 0.5, 0.5)).a).toBeGreaterThan(220);

  await page.click('#refineBtn');
  await expect(page.locator('#refinePanel')).toBeVisible();
  await expect(page.locator('#dock')).toBeHidden();
  await expect(page.locator('#refineBtn')).toHaveAttribute('aria-pressed', 'true');
  await page.waitForTimeout(250);

  const box = await page.locator('#stageCanvas').boundingBox();
  const dragAcrossCenter = async () => {
    const y = box.y + box.height * 0.5;
    await page.mouse.move(box.x + box.width * 0.35, y);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.65, y, { steps: 10 });
    await page.mouse.up();
  };

  // Erase through the face.
  await dragAcrossCenter();
  await expect(page.locator('#undoBtn')).toBeEnabled();
  expect((await stagePixel(page, 0.5, 0.5)).a).toBeLessThan(80);

  // Undo restores the automatic matte.
  await page.click('#undoBtn');
  expect((await stagePixel(page, 0.5, 0.5)).a).toBeGreaterThan(200);

  // Erase again, then paint it back with Restore.
  await dragAcrossCenter();
  expect((await stagePixel(page, 0.5, 0.5)).a).toBeLessThan(80);
  await page.click('[data-brush-mode="restore"]');
  await expect(page.locator('[data-brush-mode="restore"]')).toHaveAttribute('aria-pressed', 'true');
  await dragAcrossCenter();
  expect((await stagePixel(page, 0.5, 0.5)).a).toBeGreaterThan(200);

  // Reset returns to the untouched auto matte and disables undo/reset.
  await page.click('#resetBtn');
  expect((await stagePixel(page, 0.5, 0.5)).a).toBeGreaterThan(200);
  await expect(page.locator('#undoBtn')).toBeDisabled();
  await expect(page.locator('#resetBtn')).toBeDisabled();

  // Brush size label updates.
  await page.locator('#brushSize').evaluate((el) => {
    el.value = '12';
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await expect(page.locator('#brushSizeValue')).toHaveText('12%');

  await page.click('#doneBtn');
  await expect(page.locator('#refinePanel')).toBeHidden();
  await expect(page.locator('#dock')).toBeVisible();
  await expect(page.locator('#refineBtn')).toHaveAttribute('aria-pressed', 'false');

  const viewport = page.viewportSize();
  if (viewport && viewport.width <= 760) {
    const smallTargets = await page.evaluate(() => Array.from(document.querySelectorAll('button'))
      .filter((button) => !button.hidden && button.offsetParent !== null && !button.classList.contains('pf-skip'))
      .map((button) => ({
        label: button.id || button.dataset.backdrop || button.className,
        height: Math.round(button.getBoundingClientRect().height),
        width: Math.round(button.getBoundingClientRect().width)
      }))
      .filter((item) => item.height < 44 || item.width < 44));
    expect(smallTargets).toEqual([]);
    const overflow = await page.evaluate(() => ({
      doc: document.documentElement.scrollWidth,
      viewport: document.documentElement.clientWidth
    }));
    expect(overflow.doc).toBeLessThanOrEqual(overflow.viewport + 1);
  }
  expect(errors).toEqual([]);
});

test('Peel cuts out a dog with a tap and exports a styled JPEG', async ({ page }) => {
  test.setTimeout(110000);
  const errors = await openApp(page);
  await page.setInputFiles('#fileInput', PHOTO_CORGI);
  await page.waitForFunction(() => {
    const s = window.__peel && window.__peel.getState();
    return s && (s.ready || s.tapMode);
  }, null, { timeout: 60000 });

  // The corgi is often peeled automatically as a salient subject; if MODNet
  // finds nothing, Peel opens Tap mode by itself. Either way we end in Tap.
  if (!(await page.evaluate(() => window.__peel.getState().tapMode))) {
    await expect(page.locator('#dock')).toBeVisible();
    await page.click('#tapBtn');
  }
  await expect(page.locator('#tapPanel')).toBeVisible();
  await expect(page.locator('#dock')).toBeHidden();
  await expect(page.locator('#tapBtn')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#tapTitle')).toContainText(/dog|object|cane|oggetto/i);
  await expect(page.locator('#tapStatus')).toHaveText(/Ready|Pronto/i, { timeout: 60000 });
  await expect(page.locator('#tapCancel')).toBeVisible();

  // Tap mode shows the untouched original so the dog is fully visible.
  expect((await stagePixel(page, 0.02, 0.02)).a).toBe(255);

  await tapCorgi(page);
  await expect(page.locator('#tapPanel')).toBeHidden();
  await expect(page.locator('#dock')).toBeVisible();
  await expect(page.locator('#tapBtn')).toHaveAttribute('aria-pressed', 'false');
  expect((await stagePixel(page, 0.02, 0.02)).a).toBeLessThan(10);
  expect((await stagePixel(page, 0.5, 0.45)).a).toBeGreaterThan(200);

  await page.click('[data-backdrop="dusk"]');
  const [download] = await Promise.all([page.waitForEvent('download'), page.click('#saveBtn')]);
  expect(download.suggestedFilename()).toMatch(/^peel-\d{8}-\d{4}\.jpg$/);
  const jpg = readFileSync(await download.path());
  expect(jpg[0]).toBe(0xff);
  expect(jpg[1]).toBe(0xd8);
  expect(jpg.length).toBeGreaterThan(15000);
  expect(errors).toEqual([]);
});

test('Peel keeps working offline after the first cutout, including Tap', async ({ page, context }) => {
  test.setTimeout(160000);
  const errors = await openApp(page);
  await loadPhoto(page, PHOTO_LUCA);

  // Warm the Tap module online: MobileSAM models and the runtime get cached.
  await page.click('#tapBtn');
  await expect(page.locator('#tapPanel')).toBeVisible();
  await expect(page.locator('#tapStatus')).toHaveText(/Ready|Pronto/i, { timeout: 60000 });
  await page.click('#tapCancel');
  await expect(page.locator('#dock')).toBeVisible();

  await expect(page.locator('#engineHint')).toBeHidden();
  await waitForOfflineCache(page);

  await context.setOffline(true);
  try {
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.locator('#homeView')).toBeVisible();

    // 1) Automatic people cutout, offline.
    await page.setInputFiles('#fileInput', PHOTO_BUSINESS);
    await page.waitForFunction(() => window.__peel && window.__peel.getState().ready === true, null, { timeout: 55000 });
    expect((await stagePixel(page, 0.02, 0.02)).a).toBeLessThan(10);
    expect((await stagePixel(page, 0.5, 0.55)).a).toBeGreaterThan(200);

    // 2) Tap a dog, offline, with the cached MobileSAM pack.
    await page.setInputFiles('#fileInput', PHOTO_CORGI);
    await page.waitForFunction(() => {
      const s = window.__peel && window.__peel.getState();
      return s && (s.ready || s.tapMode);
    }, null, { timeout: 55000 });
    if (!(await page.evaluate(() => window.__peel.getState().tapMode))) {
      await page.click('#tapBtn');
    }
    await expect(page.locator('#tapPanel')).toBeVisible();
    await expect(page.locator('#tapStatus')).toHaveText(/Ready|Pronto/i, { timeout: 60000 });
    await tapCorgi(page);
    expect((await stagePixel(page, 0.02, 0.02)).a).toBeLessThan(10);
    expect((await stagePixel(page, 0.5, 0.45)).a).toBeGreaterThan(200);
    await expect(page.locator('#processing')).toBeHidden();
  } finally {
    await context.setOffline(false);
  }
  expect(errors).toEqual([]);
});

test('Peel switches language, respects reduced motion and avoids horizontal overflow', async ({ page }) => {
  const errors = await openApp(page);
  const overflow = await page.evaluate(() => ({
    doc: document.documentElement.scrollWidth,
    viewport: document.documentElement.clientWidth
  }));
  expect(overflow.doc).toBeLessThanOrEqual(overflow.viewport + 1);

  await page.click('.pf-shell__menu-btn');
  await page.selectOption('[data-lang-select]', 'it');
  await expect(page.locator('#homeView h1')).toHaveText('La persona, senza sfondo.');
  await expect(page.locator('#pickBtn')).toContainText('Scegli una foto');
  await expect(page.locator('html')).toHaveAttribute('lang', 'it');
  await expect(page.locator('#installTitle')).toHaveText('Installa Peel');

  await page.selectOption('[data-lang-select]', 'en');
  await expect(page.locator('#homeView h1')).toHaveText('The person, minus the background.');
  await expect(page.locator('#pickBtn')).toContainText('Choose a photo');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');

  if (await page.locator('#installBtn').isVisible()) {
    await page.click('#installBtn');
    await expect(page.locator('#installSheet')).toHaveJSProperty('open', true);
    await expect(page.locator('#installSheet')).toContainText('Add to Home Screen');
    await page.click('#installClose');
    await expect(page.locator('#installSheet')).toHaveJSProperty('open', false);
  }

  await page.emulateMedia({ reducedMotion: 'reduce' });
  const duration = await page.evaluate(() => getComputedStyle(document.querySelector('.bg__aurora')).animationDuration);
  expect(parseFloat(duration)).toBeLessThan(0.05);
  await page.emulateMedia({ reducedMotion: 'no-preference' });

  expect(errors).toEqual([]);
});

test('Peel explains an unsupported file and returns home without loading the engine', async ({ page }) => {
  const errors = await openApp(page);
  await page.setInputFiles('#fileInput', { name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('not a photo') });
  await expect(page.locator('#processing')).toBeVisible();
  await expect(page.locator('#procTitle')).toHaveText(/can’t open this photo|Non riesco ad aprire questa foto/i);
  await expect(page.locator('#procRetry')).toBeHidden();
  await expect(page.locator('.stage__meta')).toBeHidden();
  await expect(page.locator('#procCancel')).toHaveText(/Choose another photo|Scegli un’altra foto/i);
  await page.click('#procCancel');
  await expect(page.locator('#homeView')).toBeVisible();
  await expect(page.locator('#editorView')).toBeHidden();
  expect(errors).toEqual([]);
});
