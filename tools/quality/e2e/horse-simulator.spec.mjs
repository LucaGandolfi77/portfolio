import { expect, test } from '@playwright/test';

const APP = '/projects/horse-simulator/';

test.describe.configure({ mode: 'serial' });
test.use({ trace: 'off' });

function collectErrors(page) {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() !== 'error') return;
    errors.push(message.text());
  });
  return errors;
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    try {
      localStorage.setItem('pf.lang', 'en');
      localStorage.setItem('pf.theme', 'dark');
    } catch (error) { /* ignore */ }
  });
});

test('Tartan & Turf shell, local assets, Paddock portraits and touch targets', async ({ page }) => {
  test.setTimeout(60000);
  const errors = collectErrors(page);
  const external = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (url.origin !== 'http://127.0.0.1:4173') external.push(request.url());
  });
  await page.goto(APP);
  await page.waitForFunction(() => !!window.__DERBY__);
  await page.waitForTimeout(400);

  // Shared shell + single h1 + local-only assets.
  await expect(page.locator('.pf-shell__title')).toHaveText('The Royal Derby');
  await expect(page.locator('.pf-shell__back')).toHaveAttribute('href', '../../projects.html');
  await expect(page.locator('h1')).toHaveText('THE ROYAL DERBY');
  await expect(page.locator('h1')).toHaveCount(1);
  await expect(page.locator('.rd-ribbon')).toBeVisible();
  const styles = await page.evaluate(() => {
    const ribbon = getComputedStyle(document.querySelector('.rd-ribbon'));
    const tab = getComputedStyle(document.querySelector('.tab.on'));
    return {
      ribbon: ribbon.backgroundImage,
      tab: tab.backgroundImage,
      serif: getComputedStyle(document.querySelector('h1')).fontFamily,
      fontLoaded: document.fonts.check('600 28px "Cormorant Garamond"'),
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
    };
  });
  expect(styles.ribbon).toContain('repeating-linear-gradient');
  expect(styles.tab).toContain('repeating-linear-gradient');
  expect(styles.serif).toContain('Cormorant Garamond');
  expect(styles.fontLoaded).toBe(true);
  expect(styles.overflow).toBeLessThanOrEqual(1);
  expect(external, external.join('\n')).toEqual([]);

  const viewportMeta = await page.locator('meta[name="viewport"]').getAttribute('content');
  expect(viewportMeta).not.toContain('user-scalable=no');

  // Main controls respect touch sizes.
  const minHeight = page.viewportSize().width <= 820 ? 44 : 40;
  const controls = await page.evaluate(() => Array.from(document.querySelectorAll('.tab, .stake, .bet-type, #startBtn, #soundToggle'))
    .filter((el) => el.getBoundingClientRect().width > 0 && el.getBoundingClientRect().height > 0)
    .map((el) => ({ id: el.id || el.textContent.trim(), h: Math.round(el.getBoundingClientRect().height) })));
  for (const control of controls) {
    expect(control.h, `${control.id}`).toBeGreaterThanOrEqual(minHeight);
  }

  // Paddock: eight Blender portraits, all loaded, with coat tags and silks swatches.
  await page.locator('[data-tab="paddock"]').click();
  await expect(page.locator('#tab-paddock')).toHaveClass(/on/);
  await expect(page.locator('.horse-portrait')).toHaveCount(8);
  await expect.poll(async () => page.evaluate(() => Array.from(document.querySelectorAll('.horse-portrait'))
    .every((img) => img.complete && img.naturalWidth > 0))).toBe(true);
  const coats = await page.locator('.coat-tag').allTextContents();
  expect(coats.slice(0, 4)).toEqual(['Bay', 'Chestnut', 'Black', 'Grey']);
  await expect(page.locator('.swatches .sw').first()).toBeVisible();

  // Service worker precaches the Blender model and the portraits for offline replay.
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await expect.poll(async () => page.evaluate(async () => {
    if (!('caches' in window)) return false;
    const glb = await caches.match('./models/royal-horse.glb');
    const portrait = await caches.match('./img/horses/portrait-bay.png');
    return !!(glb && portrait);
  }), { timeout: 15000 }).toBe(true);

  expect(errors, errors.join('\n')).toEqual([]);
});

test('simulated race, certificate, Blender GLB replay and PNG export', async ({ page }) => {
  test.setTimeout(90000);
  const errors = collectErrors(page);
  await page.goto(APP);
  await page.waitForFunction(() => !!window.__DERBY__);

  await page.evaluate(() => window.__DERBY__.simulateRace());
  await expect(page.locator('#resultModal')).toHaveClass(/on/);
  await expect(page.locator('#resWinner')).toContainText(/wins the race/i);
  await expect(page.locator('#resPortrait')).toBeVisible();
  await expect.poll(async () => page.evaluate(() => {
    const img = document.getElementById('resPortrait');
    return img.complete && img.naturalWidth > 0;
  })).toBe(true);
  await expect(page.locator('.seal')).toBeVisible();
  await expect(page.locator('#resVerdict')).toContainText(/Stewards/i);

  // Open the Blender 3D replay; the GLB must replace the fallback.
  await page.locator('#replayBtn').click();
  await expect(page.locator('#finishPanel')).toHaveClass(/on/);
  await page.waitForFunction(() => {
    const d = window.__DERBY__;
    return d.modelReady === true && d.modelKind === 'glb' && d.horseCount === 4;
  }, null, { timeout: 25000 });
  const canvas = page.locator('#finishCanvas');
  await expect(canvas).toBeVisible();
  const box = await canvas.boundingBox();
  expect(box.width).toBeGreaterThan(240);
  expect(box.height).toBeGreaterThan(160);

  await page.locator('#replayAngle').selectOption('trackside');
  await page.waitForTimeout(250);
  await page.locator('#replayAngle').selectOption('aerial');
  await page.waitForTimeout(250);
  await page.locator('#replayAngle').selectOption('front');
  await page.locator('#replayProgress').fill('65');
  await page.waitForTimeout(250);
  expect(await page.evaluate(() => window.__DERBY__.modelKind)).toBe('glb');

  await page.locator('#replayClose').click();
  await expect(page.locator('#finishPanel')).not.toHaveClass(/on/);
  await expect(page.locator('#resultModal')).toHaveClass(/on/);

  // Export the tartan certificate as PNG.
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.locator('#exportBtn').click()
  ]);
  expect(download.suggestedFilename()).toMatch(/^royal-derby-\d+\.png$/);

  expect(errors, errors.join('\n')).toEqual([]);
});
