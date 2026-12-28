import { expect, test } from '@playwright/test';

const APP = '/projects/qr-studio/';

async function decodePreview(page) {
  return page.evaluate(async () => {
    if (typeof window.jsQR !== 'function') {
      await new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = './js/vendor/jsQR.js';
        script.onload = resolve;
        script.onerror = reject;
        document.head.append(script);
      });
    }
    const canvas = document.querySelector('#qrCanvas');
    const context = canvas.getContext('2d');
    const image = context.getImageData(0, 0, canvas.width, canvas.height);
    const result = window.jsQR(image.data, canvas.width, canvas.height, {
      inversionAttempts: 'attemptBoth'
    });
    return result && result.data;
  });
}

async function setColor(page, selector, value) {
  await page.locator(selector).evaluate((el, next) => {
    el.value = next;
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }, value);
}

test.describe('QR Studio', () => {
  // Un solo worker per progetto: le decodifiche jsQR sono pesanti e in
  // parallelo spingevano i test vicini al timeout di 35 s.
  test.describe.configure({ mode: 'serial' });

  test('creates, renders and decodes a QR without network', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));

    await page.goto(APP);
    await expect(page.locator('h1')).toHaveText('Scan. Create. Keep it local.');
    await expect(page.locator('#fields input')).toHaveAttribute('type', 'url');

    await page.fill('#field-url', 'example.com');
    await expect(page.locator('#previewStage')).toHaveClass(/has-code/);
    await expect(page.locator('#matrixBadge')).toContainText('×');

    const decoded = await decodePreview(page);
    expect(decoded).toBe('https://example.com');

    for (const style of ['round', 'dot', 'square']) {
      await page.click(`#styleControl [data-style="${style}"]`);
      await expect(page.locator(`#styleControl [data-style="${style}"]`)).toHaveAttribute('aria-pressed', 'true');
      const styleDecoded = await decodePreview(page);
      expect(styleDecoded, `stile ${style}`).toBe('https://example.com');
    }

    await page.click('#saveBtn');
    await expect(page.locator('#historyCount')).toHaveText('1');
    await page.click('#tab-history');
    await expect(page.locator('.qr-history__item')).toHaveCount(1);
    await expect(page.locator('.qr-history__item')).toContainText('https://example.com');
    expect(errors).toEqual([]);
  });

  test('exports PNG and SVG files', async ({ page }) => {
    await page.goto(APP);
    await page.fill('#field-url', 'example.com');
    await expect(page.locator('#previewStage')).toHaveClass(/has-code/);

    const [png] = await Promise.all([
      page.waitForEvent('download'),
      page.click('#pngBtn')
    ]);
    expect(png.suggestedFilename()).toMatch(/\.png$/);

    const [svg] = await Promise.all([
      page.waitForEvent('download'),
      page.click('#svgBtn')
    ]);
    expect(svg.suggestedFilename()).toMatch(/\.svg$/);
  });

  test('legacy QR URLs redirect to the matching section', async ({ page }) => {
    await page.goto('/projects/qr-studio/legacy-qrcode.html');
    await expect(page).toHaveURL(/\/projects\/qr-studio\/index\.html#scan$/);
    await expect(page.locator('#tab-scan')).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('#panel-scan')).toBeVisible();

    await page.goto('/projects/qr-studio/legacy-create_qrcode.html');
    await expect(page).toHaveURL(/\/projects\/qr-studio\/index\.html#create$/);
    await expect(page.locator('#tab-create')).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('#panel-create')).toBeVisible();
  });

  test('switches language from the Project Shell', async ({ page }) => {
    await page.goto(APP);
    await page.click('.pf-shell__menu-btn');
    await page.selectOption('[data-lang-select]', 'it');

    await expect(page.locator('h1')).toHaveText('Scansiona. Crea. Resta in locale.');
    await expect(page.locator('#tab-create span')).toHaveText('Crea');
    await expect(page.locator('#tab-scan span')).toHaveText('Scansiona');
    await expect(page.locator('#saveBtn')).toHaveText('Salva');
    await expect(page.locator('#scanStatusBadge')).toHaveText('In attesa');
    await expect(page.locator('#typeChips .qr-type span').nth(1)).toHaveText('Testo');

    const lang = await page.evaluate(() => localStorage.getItem('pf.lang'));
    expect(lang).toBe('it');

    await page.selectOption('[data-lang-select]', 'en');
    await expect(page.locator('#tab-create span')).toHaveText('Create');
  });

  test('scans a QR from the camera (fake video)', async ({ page }) => {
    await page.goto(APP + '#scan');
    await page.click('#scanStart');

    await expect(page.locator('#scanResult')).toBeVisible({ timeout: 20000 });
    await expect(page.locator('#resultData')).toHaveText('https://example.com/camera-e2e');
    await expect(page.locator('#resultType')).toHaveText('Link');
    await expect(page.locator('#historyCount')).toHaveText('1');
    await expect(page.locator('#scanPlaceholder')).toBeVisible();
    await expect(page.locator('#scanExtra')).toBeHidden();
    await expect(page.locator('#scanTorch')).toBeHidden();
  });

  test('scans a QR from an uploaded image', async ({ page }) => {
    await page.goto(APP + '#scan');

    const base64 = await page.evaluate(async () => {
      const { buildMatrix, drawCanvas } = await import('./js/qr-render.js');
      const matrix = buildMatrix('https://example.com/upload-e2e', 'M');
      const canvas = document.createElement('canvas');
      drawCanvas(canvas, matrix, { size: 640 });
      return canvas.toDataURL('image/png').split(',')[1];
    });

    await page.setInputFiles('#scanFile', {
      name: 'qr-upload.png',
      mimeType: 'image/png',
      buffer: Buffer.from(base64, 'base64')
    });

    await expect(page.locator('#scanResult')).toBeVisible();
    await expect(page.locator('#resultData')).toHaveText('https://example.com/upload-e2e');
    await expect(page.locator('#historyCount')).toHaveText('1');
  });

  test('mobile layout: no horizontal overflow, 44px targets, 16px inputs', async ({ page }) => {
    await page.goto(APP);
    await page.fill('#field-url', 'example.com');
    await expect(page.locator('#previewStage')).toHaveClass(/has-code/);

    const metrics = await page.evaluate(() => {
      const tab = document.querySelector('.qr-tab');
      const input = document.querySelector('#fields input');
      const top = (selector) => {
        const el = document.querySelector(selector);
        return el ? el.getBoundingClientRect().top + window.scrollY : 0;
      };
      return {
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
        viewportWidth: window.innerWidth,
        tabHeight: tab.getBoundingClientRect().height,
        inputFontSize: parseFloat(getComputedStyle(input).fontSize),
        canvasWidth: document.querySelector('#qrCanvas').width,
        order: {
          content: top('.qr-content-card'),
          preview: top('.qr-preview-card'),
          style: top('.qr-style-card')
        }
      };
    });

    expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.innerWidth + 1);
    expect(metrics.tabHeight).toBeGreaterThanOrEqual(44);
    expect(metrics.inputFontSize).toBeGreaterThanOrEqual(16);
    expect(metrics.canvasWidth).toBeLessThanOrEqual(800);
    expect(metrics.canvasWidth).toBeGreaterThanOrEqual(256);
    if (metrics.viewportWidth < 960) {
      expect(metrics.order.content).toBeLessThan(metrics.order.preview);
      expect(metrics.order.preview).toBeLessThan(metrics.order.style);
    }
  });

  test('service worker caches the app and serves it offline (including lazy jsQR)', async ({ page, context }) => {
    await page.goto(APP);
    const state = await page.evaluate(async () => {
      const registration = await navigator.serviceWorker.ready;
      return { scope: registration.scope, keys: await caches.keys() };
    });
    expect(state.scope).toContain('/projects/qr-studio/');
    expect(state.keys.some((key) => key.startsWith('qr-studio--'))).toBe(true);

    const base64 = await page.evaluate(async () => {
      const { buildMatrix, drawCanvas } = await import('./js/qr-render.js');
      const matrix = buildMatrix('https://example.com/offline-e2e', 'M');
      const canvas = document.createElement('canvas');
      drawCanvas(canvas, matrix, { size: 640 });
      return canvas.toDataURL('image/png').split(',')[1];
    });

    await page.reload();
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    await context.setOffline(true);
    try {
      await page.reload({ waitUntil: 'domcontentloaded' });
      await expect(page.locator('h1')).toBeVisible();
      await expect(page.locator('#fields input')).toBeVisible();
      await page.click('#tab-scan');
      await page.setInputFiles('#scanFile', {
        name: 'qr-offline.png',
        mimeType: 'image/png',
        buffer: Buffer.from(base64, 'base64')
      });
      await expect(page.locator('#scanResult')).toBeVisible();
      await expect(page.locator('#resultData')).toHaveText('https://example.com/offline-e2e');
    } finally {
      await context.setOffline(false);
    }
  });

  test('validation: empty place and invalid phone do not create ghost QR codes', async ({ page }) => {
    await page.goto(APP);
    await page.click('#typeChips [data-type="geo"]');
    await expect(page.locator('#previewStage')).not.toHaveClass(/has-code/);
    await expect(page.locator('#previewEmpty')).toBeVisible();
    await expect(page.locator('#saveBtn')).toBeDisabled();
    await expect(page.locator('#pngBtn')).toBeDisabled();

    await page.click('#typeChips [data-type="phone"]');
    await page.fill('#field-phone', 'abc');
    await expect(page.locator('#previewStage')).not.toHaveClass(/has-code/);
    await page.fill('#field-phone', '+39 333 123 4567');
    await expect(page.locator('#previewStage')).toHaveClass(/has-code/);
    await expect(page.locator('#previewLabel')).toHaveText('+393331234567');
  });

  test('contrast warning appears for unreadable colours and clears on reset', async ({ page }) => {
    await page.goto(APP);
    await page.fill('#field-url', 'example.com');
    await expect(page.locator('#previewStage')).toHaveClass(/has-code/);
    await expect(page.locator('#contrastWarning')).toBeHidden();

    await setColor(page, '#fgColor', '#ffffff');
    await setColor(page, '#bgColor', '#ffffff');
    await expect(page.locator('#contrastWarning')).toBeVisible();
    await expect(page.locator('#contrastWarning')).toContainText(/contrast/i);
    // The QR is still generated: the warning is informational, not a blocker.
    await expect(page.locator('#previewStage')).toHaveClass(/has-code/);
    await expect(page.locator('#pngBtn')).toBeEnabled();

    await page.click('#resetStyle');
    await expect(page.locator('#contrastWarning')).toBeHidden();
    await expect(page.locator('#fgColor')).toHaveValue('#0a0d16');
  });

  test('type chips keep keyboard focus and jsQR loads only for Scan', async ({ page }) => {
    await page.goto(APP);
    await expect.poll(() => page.evaluate(() => typeof window.jsQR)).toBe('undefined');
    await expect(page.locator('script[src*="jsQR"]')).toHaveCount(0);

    const textChip = page.locator('#typeChips [data-type="text"]');
    await textChip.focus();
    await page.keyboard.press('Enter');
    await expect(textChip).toHaveAttribute('aria-pressed', 'true');
    expect(await page.evaluate(() => document.activeElement?.dataset?.type)).toBe('text');
    await expect(page.locator('#fields textarea')).toBeVisible();

    await page.click('#tab-scan');
    await expect.poll(() => page.evaluate(() => typeof window.jsQR), { timeout: 10000 }).toBe('function');
    await expect(page.locator('script[src*="jsQR"]')).toHaveCount(1);
    await expect(page.locator('#panel-scan')).toBeVisible();
    await expect(page.locator('#panel-create')).toBeHidden();
  });
});
