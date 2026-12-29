import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';

const APP = '/projects/text-lab/';

async function pngFile(page, lines, options = {}) {
  const base64 = await page.evaluate(
    ({ lines, angle }) => {
      const canvas = document.createElement('canvas');
      canvas.width = 1100;
      canvas.height = 360;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#111111';
      ctx.textBaseline = 'middle';
      ctx.save();
      if (angle) {
        ctx.translate(canvas.width / 2, canvas.height / 2);
        ctx.rotate((angle * Math.PI) / 180);
        ctx.translate(-canvas.width / 2, -canvas.height / 2);
      }
      ctx.font = 'bold 92px Arial, sans-serif';
      ctx.fillText(lines[0] || '', 140, 140);
      ctx.font = 'bold 64px Arial, sans-serif';
      ctx.fillText(lines[1] || '', 140, 245);
      ctx.restore();
      return canvas.toDataURL('image/png').split(',')[1];
    },
    { lines, angle: options.angle || 0 }
  );
  return {
    name: options.name || 'ocr-test.png',
    mimeType: 'image/png',
    buffer: Buffer.from(base64, 'base64')
  };
}

async function previewSize(page) {
  return page.locator('#previewCanvas').evaluate((canvas) => ({
    width: canvas.width,
    height: canvas.height
  }));
}

test.describe('Text Lab', () => {
  test('extracts text, rotates, downloads and works offline', async ({ page, context }) => {
    test.setTimeout(120000);
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.addInitScript(() => {
      localStorage.setItem(
        'pf.text.settings',
        JSON.stringify({ language: 'eng', grayscale: false, contrast: false, facing: 'environment' })
      );
    });

    await page.goto(APP);
    await expect(page.locator('h1')).toHaveText('Turn images into text');

    const base64 = await page.evaluate(() => {
      const canvas = document.createElement('canvas');
      canvas.width = 1100;
      canvas.height = 360;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#111111';
      ctx.textBaseline = 'middle';
      ctx.font = 'bold 92px Arial, sans-serif';
      ctx.fillText('HELLO TEXT LAB', 55, 140);
      ctx.font = 'bold 64px Arial, sans-serif';
      ctx.fillText('OCR WORKS 2026', 55, 245);
      return canvas.toDataURL('image/png').split(',')[1];
    });

    const file = {
      name: 'ocr-test.png',
      mimeType: 'image/png',
      buffer: Buffer.from(base64, 'base64')
    };
    await page.setInputFiles('#imageInput', file);

    await expect(page.locator('#resultContent')).toBeVisible({ timeout: 120000 });
    await expect(page.locator('#resultText')).toHaveValue(/HELLO TEXT LAB/);
    await expect(page.locator('#resultText')).toHaveValue(/OCR WORKS 2026/);
    await expect(page.locator('#statConfidence')).toContainText('%');
    await expect(page.locator('#statWords')).not.toHaveText('0');
    await expect(page.locator('#engineStatus')).toHaveAttribute('data-state', 'ready');
    await expect(page.locator('.textlab-history__item')).toHaveCount(1);

    const before = await page.locator('#previewCanvas').evaluate((canvas) => ({
      width: canvas.width,
      height: canvas.height
    }));
    await page.click('#rotateRight');
    const after = await page.locator('#previewCanvas').evaluate((canvas) => ({
      width: canvas.width,
      height: canvas.height
    }));
    expect(after.width).toBe(before.height);
    expect(after.height).toBe(before.width);

    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.click('#resultDownload')
    ]);
    expect(download.suggestedFilename()).toMatch(/^text-lab-.*\.txt$/);

    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await page.reload();
    await context.setOffline(true);
    try {
      await page.reload();
      await page.setInputFiles('#imageInput', file);
      await expect(page.locator('#resultText')).toHaveValue(/HELLO TEXT LAB/, { timeout: 120000 });
    } finally {
      await context.setOffline(false);
    }
    expect(errors).toEqual([]);
  });

  test('restores and clears the local history', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem(
        'pf.text.history',
        JSON.stringify([
          {
            id: 'stored-1',
            text: 'Stored OCR text\nSecond line',
            language: 'eng',
            confidence: 88,
            createdAt: Date.now()
          }
        ])
      );
    });
    await page.goto(APP);
    await expect(page.locator('.textlab-history__item')).toHaveCount(1);
    await page.click('.textlab-history__open');
    await expect(page.locator('#resultText')).toHaveValue(/Stored OCR text/);
    await expect(page.locator('#confidenceBadge')).toHaveText('88%');
    await expect(page.locator('#statTime')).toHaveText('—');

    await page.click('#clearHistoryBtn');
    await expect(page.locator('dialog[open]')).toBeVisible();
    await page.click('[data-dialog-confirm]');
    await expect(page.locator('.textlab-history__item')).toHaveCount(0);
    await expect(page.locator('#historyEmpty')).toBeVisible();
    expect(await page.evaluate(() => localStorage.getItem('pf.text.history'))).toBe('[]');
  });

  test('switches language and persists OCR settings', async ({ page }) => {
    await page.goto(APP);
    await page.click('.pf-shell__menu-btn');
    await page.selectOption('[data-lang-select]', 'it');
    await page.keyboard.press('Escape');
    await expect(page.locator('h1')).toHaveText('Trasforma le immagini in testo');

    await expect(page.locator('#languageChips [data-lang="eng"]')).toHaveAttribute('aria-pressed', 'true');
    await page.click('#languageChips [data-lang="eng"]');
    await expect(page.locator('#languageChips [data-lang="eng"]')).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('#languageChips [data-lang="ita"]')).toHaveAttribute('aria-pressed', 'true');
    await page.click('.textlab-preprocess [data-toggle="contrast"]');
    const settings = await page.evaluate(() => JSON.parse(localStorage.getItem('pf.text.settings')));
    expect(settings.language).toBe('ita');
    expect(settings.contrast).toBe(true);

    await page.reload();
    await expect(page.locator('h1')).toHaveText('Trasforma le immagini in testo');
    await expect(page.locator('#languageChips [data-lang="eng"]')).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('#languageChips [data-lang="ita"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.textlab-preprocess [data-toggle="contrast"]')).toHaveAttribute('aria-pressed', 'true');
  });

  test('starts and stops the camera in scan mode', async ({ page }) => {
    await page.goto(APP + '#camera');
    await expect(page.locator('#cameraToggle')).toBeVisible();
    await page.click('#cameraToggle');
    await expect(page.locator('#cameraStatus')).toHaveAttribute('data-state', 'running');
    await expect(page.locator('#cameraToggle')).toContainText('Stop camera');
    await expect(page.locator('#captureBtn')).toBeEnabled();
    await expect(page.locator('#torchBtn')).toBeEnabled();
    await expect(page.locator('#autoCaptureBtn')).toBeEnabled();
    await page.click('#autoCaptureBtn');
    await expect(page.locator('#autoCaptureBtn')).toHaveAttribute('aria-pressed', 'true');
    const advanced = await page.evaluate(() => JSON.parse(localStorage.getItem('pf.text.advanced') || '{}'));
    expect(advanced.autoCapture).toBe(true);
    await page.click('#autoCaptureBtn');
    await expect(page.locator('#autoCaptureBtn')).toHaveAttribute('aria-pressed', 'false');
    await page.click('#cameraToggle');
    await expect(page.locator('#cameraStatus')).toHaveAttribute('data-state', 'idle');
    await expect(page.locator('#cameraPlaceholder')).toBeVisible();
  });

  test('legacy Text Recognition URL opens camera mode', async ({ page }) => {
    await page.goto('/projects/text-lab/legacy-text_recognition.html');
    await expect(page).toHaveURL(/\/projects\/text-lab\/index\.html#camera$/);
    await expect(page.locator('#modeSwitch [data-mode="camera"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#cameraPlaceholder')).toBeVisible();
  });

  test('mobile layout has no overflow and readable controls', async ({ page }) => {
    await page.goto(APP);
    const metrics = await page.evaluate(() => {
      const mode = document.querySelector('#modeSwitch [data-mode="image"]');
      const choose = document.querySelector('#chooseImageBtn');
      const stage = document.querySelector('#stage');
      const textarea = document.querySelector('#resultText');
      return {
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
        modeHeight: mode.getBoundingClientRect().height,
        chooseHeight: choose.getBoundingClientRect().height,
        stageHeight: stage.getBoundingClientRect().height,
        textareaFont: parseFloat(getComputedStyle(textarea).fontSize)
      };
    });
    expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.innerWidth + 1);
    expect(metrics.modeHeight).toBeGreaterThanOrEqual(44);
    expect(metrics.chooseHeight).toBeGreaterThanOrEqual(44);
    expect(metrics.stageHeight).toBeGreaterThan(280);
    expect(metrics.textareaFont).toBeGreaterThanOrEqual(16);
  });

  test('service worker serves the shell offline', async ({ page, context }) => {
    await page.goto(APP);
    const state = await page.evaluate(async () => {
      const registration = await navigator.serviceWorker.ready;
      return { scope: registration.scope, keys: await caches.keys() };
    });
    expect(state.scope).toContain('/projects/text-lab/');
    expect(state.keys.some((key) => key.startsWith('text-lab--'))).toBe(true);

    await page.reload();
    await context.setOffline(true);
    try {
      await page.reload();
      await expect(page.locator('h1')).toBeVisible();
      await expect(page.locator('#dropZone')).toBeVisible();
      await expect(page.locator('#chooseImageBtn')).toBeEnabled();
    } finally {
      await context.setOffline(false);
    }
  });

  test('advanced workspace, overlays, exports and history tools', async ({ page }) => {
    test.setTimeout(120000);
    await page.addInitScript(() => {
      localStorage.setItem(
        'pf.text.settings',
        JSON.stringify({ language: 'eng', grayscale: false, contrast: false, facing: 'environment' })
      );
    });
    await page.goto(APP);
    const file = await pngFile(page, ['HELLO TEXT LAB', 'OCR WORKS 2026']);
    await page.setInputFiles('#imageInput', file);
    await expect(page.locator('#resultContent')).toBeVisible({ timeout: 120000 });
    await expect(page.locator('#resultText')).toHaveValue(/HELLO TEXT LAB/);
    await expect(page.locator('#statSentences')).not.toHaveText('0');
    await expect(page.locator('#statParagraphs')).not.toHaveText('0');
    await expect(page.locator('#statTopWords')).not.toHaveText('—');

    const painted = await page.locator('#overlayCanvas').evaluate((canvas) => {
      const ctx = canvas.getContext('2d');
      if (!ctx) return 0;
      const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      let count = 0;
      for (let i = 3; i < data.length; i += 4) if (data[i]) count += 1;
      return count;
    });
    expect(painted).toBeGreaterThan(0);

    const overlay = await page.locator('#overlayCanvas').boundingBox();
    expect(overlay).not.toBeNull();
    await page.mouse.click(overlay.x + overlay.width * 0.16, overlay.y + overlay.height * 0.38);
    const selection = await page.locator('#resultText').evaluate((area) => ({
      start: area.selectionStart,
      end: area.selectionEnd,
      text: area.value.slice(area.selectionStart, area.selectionEnd)
    }));
    expect(selection.end).toBeGreaterThan(selection.start);
    expect(selection.text.toUpperCase()).toContain('HELLO');

    await page.fill('#findInput', 'HELLO');
    await page.fill('#replaceInput', 'CIAO');
    await page.click('#replaceAllBtn');
    await expect(page.locator('#resultText')).toHaveValue(/CIAO TEXT LAB/);
    await page.selectOption('#transformSelect', 'lower');
    await page.click('#transformApply');
    await expect(page.locator('#resultText')).toHaveValue(/ciao text lab/);

    const [jsonDownload] = await Promise.all([
      page.waitForEvent('download'),
      page.click('#resultExportJson')
    ]);
    expect(jsonDownload.suggestedFilename()).toMatch(/\.json$/);
    const jsonPath = await jsonDownload.path();
    const exported = JSON.parse(await readFile(jsonPath, 'utf8'));
    expect(exported.text).toMatch(/ciao text lab/);
    const [mdDownload] = await Promise.all([
      page.waitForEvent('download'),
      page.click('#resultExportMd')
    ]);
    expect(mdDownload.suggestedFilename()).toMatch(/\.md$/);
    const [csvDownload] = await Promise.all([
      page.waitForEvent('download'),
      page.click('#resultExportCsv')
    ]);
    expect(csvDownload.suggestedFilename()).toMatch(/\.csv$/);

    await page.selectOption('#preprocessPreset', 'document');
    await expect(page.locator('.textlab-preprocess [data-adv-toggle="binarize"]')).toHaveAttribute('aria-pressed', 'true');
    const advanced = await page.evaluate(() => JSON.parse(localStorage.getItem('pf.text.advanced') || '{}'));
    expect(advanced.preset).toBe('document');
    expect(advanced.binarize).toBe(true);

    const beforeCrop = await previewSize(page);
    await page.click('#autoCropBtn');
    await expect.poll(async () => (await previewSize(page)).width).toBeLessThan(beforeCrop.width);
    const afterCrop = await previewSize(page);
    expect(afterCrop.height).toBeLessThan(beforeCrop.height);
    await expect(page.locator('#staleBadge')).toBeVisible();

    await page.click('.textlab-history__pin');
    await expect(page.locator('.textlab-history__pin')).toHaveAttribute('aria-pressed', 'true');
    const pinnedHistory = await page.evaluate(() => JSON.parse(localStorage.getItem('pf.text.history')));
    expect(pinnedHistory[0].pinned).toBe(true);
    await page.fill('#historySearch', 'no-such-scan');
    await expect(page.locator('.textlab-history__item')).toHaveCount(0);
    await page.fill('#historySearch', 'hello');
    await expect(page.locator('.textlab-history__item')).toHaveCount(1);

    const [historyDownload] = await Promise.all([
      page.waitForEvent('download'),
      page.click('#historyExportBtn')
    ]);
    const exportedHistory = await readFile(await historyDownload.path(), 'utf8');
    expect(JSON.parse(exportedHistory).items.length).toBe(1);
    await page.click('#clearHistoryBtn');
    await expect(page.locator('dialog[open]')).toBeVisible();
    await page.click('[data-dialog-confirm]');
    await expect(page.locator('.textlab-history__item')).toHaveCount(0);
    await page.setInputFiles('#historyImportInput', {
      name: 'text-lab-history.json',
      mimeType: 'application/json',
      buffer: Buffer.from(exportedHistory)
    });
    await expect(page.locator('.textlab-history__item')).toHaveCount(1);
    await expect(page.locator('.textlab-history__item')).toContainText('HELLO TEXT LAB');
  });

  test('batch queue reads several images in sequence', async ({ page }) => {
    test.setTimeout(180000);
    await page.addInitScript(() => {
      localStorage.setItem(
        'pf.text.settings',
        JSON.stringify({ language: 'eng', grayscale: false, contrast: false, facing: 'environment' })
      );
    });
    await page.goto(APP);
    const first = await pngFile(page, ['BATCH ONE', 'FIRST PAGE'], { name: 'batch-one.png' });
    const second = await pngFile(page, ['BATCH TWO', 'SECOND PAGE'], { name: 'batch-two.png' });
    await page.setInputFiles('#imageInput', [first, second]);
    await expect(page.locator('#batchPanel')).toBeVisible();
    await expect(page.locator('.textlab-batch__item')).toHaveCount(2);
    await expect(page.locator('#resultText')).toHaveValue(/=== batch-one\.png/, { timeout: 180000 });
    await expect(page.locator('#resultText')).toHaveValue(/BATCH TWO/);
    await expect(page.locator('.textlab-batch__status[data-state="done"]')).toHaveCount(2);
    await page.click('#batchClear');
    await expect(page.locator('#batchPanel')).toBeHidden();
    expect(await page.locator('.textlab-batch__item').count()).toBe(0);
  });

  test('deskew straightens a tilted page', async ({ page }) => {
    test.setTimeout(120000);
    await page.addInitScript(() => {
      localStorage.setItem(
        'pf.text.settings',
        JSON.stringify({ language: 'eng', grayscale: false, contrast: false, facing: 'environment' })
      );
    });
    await page.goto(APP);
    const file = await pngFile(page, ['SKEWED TEXT', 'STRAIGHTEN ME 2026'], { name: 'skewed.png', angle: 4 });
    await page.setInputFiles('#imageInput', file);
    await expect(page.locator('#resultContent')).toBeVisible({ timeout: 120000 });
    const before = await page.locator('#previewCanvas').evaluate((canvas) => canvas.toDataURL());
    await page.click('#deskewBtn');
    const after = await page.locator('#previewCanvas').evaluate((canvas) => canvas.toDataURL());
    expect(after).not.toBe(before);
    await expect(page.locator('#staleBadge')).toBeVisible();
  });

  test('Blender lens rotates on desktop and falls back to a still', async ({ page }) => {
    await page.goto(APP);
    await expect(page.locator('#stageModel')).toBeVisible();
    const fine = await page.evaluate(
      () => window.matchMedia('(pointer: fine)').matches && window.innerWidth >= 900
    );
    if (fine) {
      await expect(page.locator('#stageScene')).toHaveAttribute('data-turntable', 'on', { timeout: 15000 });
      const before = await page.locator('#stageModel').getAttribute('src');
      await page.locator('#stageArt').focus();
      await page.keyboard.press('ArrowRight');
      await expect(page.locator('#stageModel')).not.toHaveAttribute('src', before);
    } else {
      await expect(page.locator('#stageScene')).toHaveAttribute('data-turntable', 'off');
      await expect(page.locator('#stageModel')).toHaveAttribute('src', /state-idle\.webp/);
    }
  });
});
