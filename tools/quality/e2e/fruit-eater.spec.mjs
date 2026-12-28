import { expect, test } from '@playwright/test';

const APP = '/projects/fruit-eater/';

// Every case brings up MediaPipe FaceLandmarker + WebGL + a fake camera:
// keep this spec serial so it does not starve itself or other parallel specs.
test.describe.configure({ mode: 'serial' });
// Continuous camera/canvas frames make trace recording unstable in Chromium
// headless (ENOENT during context teardown); screenshots still capture failures.
test.use({ trace: 'off' });

function collectErrors(page) {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() !== 'error') return;
    const text = message.text();
    // MediaPipe / WebGL drivers log informational lines through console.error.
    if (/^INFO:|XNNPACK|TensorFlow Lite|gl_context|GL Driver|WebGL/i.test(text)) return;
    errors.push(text);
  });
  return errors;
}

async function waitForGame(page) {
  await page.waitForFunction(() => window.__fruitEater && window.__fruitEater.getState().loadingHidden === true, null, { timeout: 45000 });
  await page.waitForFunction(() => window.__fruitEater.getState().modelsReady === true, null, { timeout: 15000 });
}

test('Fruit Eater boots with local FaceMesh, glass HUD, 2D/3D toggle, restart and camera switch', async ({ page }) => {
  test.setTimeout(70000);
  const errors = collectErrors(page);
  await page.goto(APP);

  await expect(page.locator('#game')).toBeVisible();
  await expect(page.locator('h1')).toHaveText('Fruit Eater');
  await expect(page.locator('.back-btn')).toHaveAttribute('href', '../../projects.html');
  await expect(page.locator('#score-board')).toHaveText('0');
  await expect(page.locator('#best-board')).toHaveText('0');

  await waitForGame(page);
  let state = await page.evaluate(() => window.__fruitEater.getState());
  expect(state.loadingHidden).toBe(true);
  expect(state.loadingError).toBe(false);
  expect(state.mode).toBe('3d');
  expect(state.modelsReady).toBe(true);
  expect(state.spritesReady).toBe(true);
  expect(state.sprites).toBe(10);
  expect(state.twoDAlpha).toBe(0.9);
  expect(state.is3DMode).toBe(true);

  const canvasSize = await page.locator('#output_canvas').evaluate((canvas) => ({ w: canvas.width, h: canvas.height }));
  expect(canvasSize.w).toBeGreaterThan(0);
  expect(canvasSize.h).toBeGreaterThan(0);

  // 3D mode active: mode pill pressed, 3D canvas visible.
  await expect(page.locator('#mode-btn')).toBeEnabled();
  await expect(page.locator('#mode-btn')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#mode-label')).toHaveText('3D');
  await expect(page.locator('#game')).toHaveAttribute('data-mode', '3d');
  await expect(page.locator('#three_canvas')).toBeVisible();

  // Toggle to 2D custom sprites and back to 3D.
  await page.click('#mode-btn');
  await expect(page.locator('#mode-label')).toHaveText('2D');
  await expect(page.locator('#mode-btn')).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('#game')).toHaveAttribute('data-mode', '2d');
  await expect(page.locator('#three_canvas')).toBeHidden();
  await page.waitForFunction(() => window.__fruitEater.getState().fruitCount > 0, null, { timeout: 12000 });
  await page.click('#mode-btn');
  await expect(page.locator('#mode-label')).toHaveText('3D');
  await expect(page.locator('#mode-btn')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#three_canvas')).toBeVisible();

  // Restart clears the live fruit list and score.
  await page.click('#restart-btn');
  await expect(page.locator('#score-board')).toHaveText('0');
  state = await page.evaluate(() => window.__fruitEater.getState());
  expect(state.score).toBe(0);

  // Switch camera stops the front stream and starts the rear camera.
  await page.click('#camera-btn');
  await page.waitForFunction(() => {
    const s = window.__fruitEater.getState();
    return s.frontCamera === false && s.loadingHidden === true;
  }, null, { timeout: 20000 });
  await expect(page.locator('#output_canvas')).not.toHaveClass(/mirrored/);
  await expect(page.locator('#three_canvas')).not.toHaveClass(/mirrored/);

  // Glass topbar + dock surfaces and touch-sized controls.
  const ui = await page.evaluate(() => {
    const brand = document.querySelector('.brand-pill');
    const dock = document.querySelector('.dock');
    const btns = Array.from(document.querySelectorAll('.dock-btn, .back-btn')).map((el) => ({
      h: Math.round(el.getBoundingClientRect().height),
      w: Math.round(el.getBoundingClientRect().width)
    }));
    return {
      brandRadius: parseFloat(getComputedStyle(brand).borderRadius),
      dockRadius: parseFloat(getComputedStyle(dock).borderRadius),
      backdrop: getComputedStyle(dock).backdropFilter || getComputedStyle(dock).webkitBackdropFilter || '',
      btns,
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
    };
  });
  expect(ui.brandRadius).toBeGreaterThan(10);
  expect(ui.dockRadius).toBeGreaterThan(16);
  expect(Math.min(...ui.btns.map((b) => b.h))).toBeGreaterThanOrEqual(44);
  expect(Math.min(...ui.btns.map((b) => b.w))).toBeGreaterThanOrEqual(44);
  expect(ui.overflow).toBeLessThanOrEqual(1);
  expect(errors).toEqual([]);
});

test('custom 2D fruit emojis render with exactly 10% transparency (alpha 0.90)', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto(APP);
  const result = await page.evaluate(async () => {
    const sprites = await import('./js/fruit-sprites.js');
    const emoji = await import('./js/emoji2d.js');
    // White sprite over opaque black: alpha 0.90 yields ~230 grey, not 255.
    const target = document.createElement('canvas');
    target.width = 60;
    target.height = 60;
    const ctx = target.getContext('2d', { willReadFrequently: true });
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, 60, 60);
    const white = document.createElement('canvas');
    white.width = 10;
    white.height = 10;
    const wctx = white.getContext('2d');
    wctx.fillStyle = '#ffffff';
    wctx.fillRect(0, 0, 10, 10);
    ctx.globalAlpha = 0.4; // must be overridden to 0.90 for the sprite, then restored
    const drawn = emoji.drawEmoji2D(ctx, white, 30, 30, 20, 0);
    const after = ctx.globalAlpha;
    ctx.globalAlpha = 1;
    const pixel = ctx.getImageData(30, 30, 1, 1).data;
    return {
      drawn,
      after,
      pixel: Array.from(pixel),
      names: sprites.FRUIT_TYPES.map((f) => f.name),
      svgCount: Object.keys(sprites.FRUIT_SVGS).length,
      alpha: sprites.TWO_D_ALPHA,
      transparency: sprites.TWO_D_TRANSPARENCY,
      emojiAlpha: emoji.TWO_D_ALPHA
    };
  });
  expect(result.alpha).toBe(0.9);
  expect(result.emojiAlpha).toBe(0.9);
  expect(result.transparency).toBe(0.1);
  expect(result.names).toHaveLength(10);
  expect(result.svgCount).toBe(10);
  expect(result.drawn).toBe(true);
  expect(result.after).toBe(0.4);
  expect(result.pixel[3]).toBe(255);
  // 255 * 0.9 = 229.5 → 230; 10% of the black backdrop shows through.
  expect(result.pixel[0]).toBeGreaterThanOrEqual(228);
  expect(result.pixel[0]).toBeLessThanOrEqual(231);
  expect(errors).toEqual([]);
});

test('a denied camera shows the glass error card and Try again recovers', async ({ page }) => {
  test.setTimeout(70000);
  const errors = collectErrors(page);
  await page.addInitScript(() => {
    const original = navigator.mediaDevices ? navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices) : null;
    let first = true;
    if (navigator.mediaDevices && original) {
      navigator.mediaDevices.getUserMedia = async (constraints) => {
        if (first) {
          first = false;
          throw new DOMException('Permission denied', 'NotAllowedError');
        }
        return original(constraints);
      };
    }
  });
  await page.goto(APP);
  await expect(page.locator('#loading')).toBeVisible();
  await expect(page.locator('#loading')).toHaveClass(/is-error/, { timeout: 45000 });
  await expect(page.locator('#loading-title')).toHaveText('Camera not available');
  await expect(page.locator('#loading-detail')).toContainText('Camera access is needed');
  await expect(page.locator('#retry-btn')).toBeVisible();

  await page.click('#retry-btn');
  await page.waitForFunction(() => {
    const s = window.__fruitEater.getState();
    return s.loadingHidden === true && s.loadingError === false;
  }, null, { timeout: 30000 });
  await expect(page.locator('#retry-btn')).toBeHidden();
  await expect(page.locator('#face-state')).toBeVisible();
  expect(errors).toEqual([]);
});

test('the arcade stays playable offline with local FaceMesh and 3D assets', async ({ page, context }) => {
  test.setTimeout(80000);
  const errors = collectErrors(page);
  await page.goto(APP);
  await waitForGame(page);
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.waitForFunction(async () => {
    if (!navigator.serviceWorker.controller) return false;
    const names = await caches.keys();
    let hasModel = false;
    let hasGlb = false;
    let hasThree = false;
    for (const name of names) {
      const cache = await caches.open(name);
      const urls = (await cache.keys()).map((r) => r.url);
      if (urls.some((u) => u.includes('/_vision/models/face_landmarker.task'))) hasModel = true;
      if (urls.some((u) => u.includes('/fruit-eater/models/fruits.glb'))) hasGlb = true;
      if (urls.some((u) => u.includes('/games/_vendor/three.module.js'))) hasThree = true;
    }
    return hasModel && hasGlb && hasThree;
  }, null, { timeout: 25000 });

  await context.setOffline(true);
  try {
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.__fruitEater && window.__fruitEater.getState().loadingHidden === true, null, { timeout: 45000 });
    const state = await page.evaluate(() => window.__fruitEater.getState());
    expect(state.loadingHidden).toBe(true);
    expect(state.spritesReady).toBe(true);
    expect(state.sprites).toBe(10);
    await expect(page.locator('#mode-btn')).toBeEnabled();
    await expect(page.locator('.dock')).toBeVisible();
  } finally {
    await context.setOffline(false);
  }
  expect(errors).toEqual([]);
});
