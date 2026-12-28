import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';

const APP = '/projects/coloring/';

async function canvasPixel(page, x, y) {
  return page.locator('#c').evaluate((canvas, [px, py]) => {
    const data = canvas.getContext('2d').getImageData(px, py, 1, 1).data;
    return [...data];
  }, [x, y]);
}

async function centerCanvas(page) {
  await page.locator('#c').evaluate((canvas) => canvas.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await page.waitForTimeout(60);
  return page.locator('#c').boundingBox();
}

async function clickCanvas(page, nx, ny) {
  const box = await centerCanvas(page);
  await page.mouse.click(box.x + box.width * nx, box.y + box.height * ny);
}

async function dragCanvas(page, fromX, fromY, toX, toY) {
  const box = await centerCanvas(page);
  await page.mouse.move(box.x + box.width * fromX, box.y + box.height * fromY);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * toX, box.y + box.height * toY, { steps: 8 });
  await page.mouse.up();
}

async function setRange(page, selector, value) {
  await page.locator(selector).evaluate((input, next) => {
    input.value = String(next);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }, value);
}

async function makePhotoBuffer(page) {
  const base64 = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 200;
    canvas.height = 200;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 200, 200);
    ctx.fillStyle = '#e63946';
    ctx.fillRect(60, 60, 80, 80);
    return canvas.toDataURL('image/png').split(',')[1];
  });
  return Buffer.from(base64, 'base64');
}

test.describe('Coloring Studio', () => {
  test('colors a template, undoes/redoes and exports PNG', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto(APP);
    await expect(page.locator('h1')).toHaveText('Coloring Studio');
    await expect(page.locator('.coloring-tplitem')).toHaveCount(72);

    expect(await canvasPixel(page, 500, 300)).toEqual([255, 255, 255, 255]);
    await clickCanvas(page, 0.5, 0.3);
    await expect.poll(async () => (await canvasPixel(page, 500, 300))[0]).toBe(230);
    await expect(page.locator('#undoBtn')).toBeEnabled();

    await page.click('#undoBtn');
    await expect.poll(async () => (await canvasPixel(page, 500, 300))[0]).toBe(255);
    await page.click('#redoBtn');
    await expect.poll(async () => (await canvasPixel(page, 500, 300))[0]).toBe(230);

    await page.click('[data-tool="brush"]');
    await expect(page.locator('[data-tool="brush"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#tolRow')).toBeHidden();
    await page.click('.coloring-swatch[data-color="#3a86ff"]');
    await setRange(page, '#sizeR', 48);
    await expect(page.locator('#sizeV')).toHaveText('48');
    await dragCanvas(page, 0.12, 0.08, 0.46, 0.08);
    const stroke = await canvasPixel(page, 300, 80);
    expect(stroke[2]).toBeGreaterThan(200);
    expect(stroke[0]).toBeLessThan(120);

    await page.keyboard.press('Control+z');
    await expect.poll(async () => (await canvasPixel(page, 300, 80))[0]).toBe(255);
    await page.keyboard.press('Control+Shift+z');
    await expect.poll(async () => (await canvasPixel(page, 300, 80))[2]).toBeGreaterThan(200);

    for (const tool of ['rainbow', 'spray', 'eraser']) {
      await page.click(`[data-tool="${tool}"]`);
      await expect(page.locator(`[data-tool="${tool}"]`)).toHaveAttribute('aria-pressed', 'true');
      await expect(page.locator('#tolRow')).toBeHidden();
    }
    await page.click('[data-tool="fill"]');
    await expect(page.locator('#tolRow')).toBeVisible();
    await setRange(page, '#tolR', 48);
    await expect(page.locator('#tolV')).toHaveText('48');

    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.click('#saveBtn')
    ]);
    expect(download.suggestedFilename()).toMatch(/^coloring-studio-.*\.png$/);
    const buffer = await readFile(await download.path());
    expect(buffer.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');

    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('pf.coloring.settings')));
    expect(stored.color).toBe('#3a86ff');
    expect(stored.size).toBe(48);
    expect(stored.tolerance).toBe(48);
    await page.reload();
    await expect(page.locator('[data-tool="fill"]')).toHaveAttribute('aria-pressed', 'true');
    expect(await page.evaluate(() => window.__coloring.getState().color)).toBe('#3a86ff');
    expect(await page.evaluate(() => window.__coloring.getState().size)).toBe(48);
    expect(errors).toEqual([]);
  });

  test('browses templates, favorites, switches language and outlines a photo', async ({ page }) => {
    await page.goto(APP);
    await page.selectOption('#tplCategory', 'Animals');
    await expect(page.locator('.coloring-tplitem')).toHaveCount(16);
    await page.fill('#tplSearch', 'dog');
    await expect(page.locator('.coloring-tplitem')).toHaveCount(1);
    await expect(page.locator('.coloring-tpl__name')).toHaveText('Dog');
    await page.click('.coloring-tpl[data-tpl="dog"]');
    await expect(page.locator('#currentName')).toHaveText('Dog');
    expect(await page.evaluate(() => window.__coloring.getState().recentTemplates)).toContain('dog');

    await page.click('[data-fav="dog"]');
    await expect(page.locator('[data-fav="dog"]')).toHaveAttribute('aria-pressed', 'true');
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('pf.coloring.favorites')))).toContain('dog');
    await page.fill('#tplSearch', '');
    await page.selectOption('#tplCategory', 'All');
    await page.click('#favoritesToggle');
    await expect(page.locator('.coloring-tplitem')).toHaveCount(1);
    await expect(page.locator('.coloring-tpl__name')).toHaveText('Dog');
    await page.click('#favoritesToggle');

    await page.selectOption('#tplCategory', 'Space');
    const spaceCount = await page.locator('.coloring-tplitem').count();
    expect(spaceCount).toBeGreaterThan(1);
    const before = await page.locator('#currentName').textContent();
    await page.click('#randomTpl');
    await expect.poll(async () => page.locator('#currentName').textContent()).not.toBe(before);
    await page.selectOption('#tplCategory', 'All');

    // Language switch from the shared portfolio shell.
    await page.click('.pf-shell__menu-btn');
    await page.selectOption('[data-lang-select]', 'it');
    await page.keyboard.press('Escape');
    await expect(page.locator('.coloring-kicker')).toContainText('Studio Blender');
    await expect(page.locator('[data-tool="fill"] .coloring-tool__label')).toHaveText('Riempimento');
    const animalOption = await page.locator('#tplCategory option[value="Animals"]').textContent();
    expect(animalOption).toBe('Animali');
    await page.selectOption('#tplCategory', 'Animals');
    await page.fill('#tplSearch', 'cat');
    await page.click('.coloring-tpl[data-tpl="cat"]');
    await expect(page.locator('#currentName')).toHaveText('Gatto');
    await page.fill('#tplSearch', '');
    await page.selectOption('#tplCategory', 'All');

    // Photo upload with Color, B&W and Outlines modes.
    const photo = await makePhotoBuffer(page);
    await page.setInputFiles('#fileInput', {
      name: 'photo.png',
      mimeType: 'image/png',
      buffer: photo
    });
    await expect(page.locator('#photoGroup')).toBeVisible();
    await expect(page.locator('#currentName')).toHaveText('Foto');
    await expect.poll(async () => (await canvasPixel(page, 500, 500))[0]).toBe(230);
    expect((await canvasPixel(page, 500, 500))[1]).toBe(57);

    await page.click('[data-pmode="gray"]');
    await expect.poll(async () => (await canvasPixel(page, 500, 500))[0]).toBe(110);
    expect((await canvasPixel(page, 500, 500))[1]).toBe(110);
    await page.click('[data-pmode="edges"]');
    await expect.poll(async () => (await canvasPixel(page, 500, 500))[0]).toBe(255);
    const edge = await canvasPixel(page, 300, 500);
    expect(edge[0]).toBeLessThan(210);
    expect(edge[1]).toBeLessThan(210);

    await page.click('.coloring-tpl[data-tpl="heart"]');
    await expect(page.locator('#photoGroup')).toBeHidden();
    await expect(page.locator('#currentName')).toHaveText('Cuore');
  });

  test('mobile layout has no overflow and readable controls', async ({ page }) => {
    await page.goto(APP);
    const metrics = await page.evaluate(() => {
      const rect = (selector) => document.querySelector(selector)?.getBoundingClientRect();
      const style = (selector) => getComputedStyle(document.querySelector(selector));
      return {
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
        canvasHeight: rect('#canvasWrap')?.height,
        canvas: rect('#c')?.height,
        toolHeight: rect('.coloring-tool')?.height,
        uploadHeight: rect('#uploadBtn')?.height,
        saveHeight: rect('#saveBtn')?.height,
        searchHeight: rect('#tplSearch')?.height,
        searchFont: parseFloat(style('#tplSearch').fontSize),
        swatchHeight: rect('.coloring-swatch')?.height,
        stageHeight: rect('.coloring-stage-card')?.height
      };
    });
    expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.innerWidth + 1);
    expect(metrics.canvasHeight).toBeGreaterThanOrEqual(280);
    expect(metrics.canvas).toBeGreaterThanOrEqual(260);
    expect(metrics.toolHeight).toBeGreaterThanOrEqual(44);
    expect(metrics.uploadHeight).toBeGreaterThanOrEqual(44);
    expect(metrics.saveHeight).toBeGreaterThanOrEqual(44);
    expect(metrics.searchHeight).toBeGreaterThanOrEqual(44);
    expect(metrics.searchFont).toBeGreaterThanOrEqual(16);
    expect(metrics.swatchHeight).toBeGreaterThanOrEqual(44);
  });

  test('Blender glass studio rotates on desktop and falls back to a still', async ({ page }) => {
    await page.goto(APP);
    await expect(page.locator('#sceneModel')).toBeVisible();
    const fine = await page.evaluate(
      () => window.matchMedia('(pointer: fine)').matches && window.innerWidth >= 900
    );
    if (fine) {
      await expect(page.locator('#sceneStage')).toHaveAttribute('data-turntable', 'on', { timeout: 15000 });
      await expect(page.locator('#sceneModel')).toHaveAttribute('src', /turntable/);
      const before = await page.locator('#sceneModel').getAttribute('src');
      await page.locator('#sceneArt').focus();
      await page.keyboard.press('ArrowRight');
      await expect(page.locator('#sceneModel')).not.toHaveAttribute('src', before);
    } else {
      await expect(page.locator('#sceneStage')).toHaveAttribute('data-turntable', 'off');
      await expect(page.locator('#sceneModel')).toHaveAttribute('src', /state-idle\.webp/);
    }
  });

  test('service worker serves the studio and templates offline', async ({ page, context }) => {
    await page.goto(APP);
    const state = await page.evaluate(async () => {
      const registration = await navigator.serviceWorker.ready;
      return { scope: registration.scope, keys: await caches.keys() };
    });
    expect(state.scope).toContain('/projects/coloring/');
    expect(state.keys.some((key) => key.startsWith('coloring-studio--'))).toBe(true);

    await page.reload();
    await context.setOffline(true);
    try {
      await page.reload();
      await expect(page.locator('h1')).toHaveText('Coloring Studio');
      await expect(page.locator('.coloring-tplitem')).toHaveCount(72);
      await page.selectOption('#tplCategory', 'Animals');
      await page.fill('#tplSearch', 'dog');
      await page.click('.coloring-tpl[data-tpl="dog"]');
      await expect(page.locator('#currentName')).toHaveText('Dog');
    } finally {
      await context.setOffline(false);
    }
  });
});
