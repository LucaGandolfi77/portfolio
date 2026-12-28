import { expect, test } from '@playwright/test';

const APP = '/projects/gba-emulator/';

test.use({ reducedMotion: 'reduce' });

test.describe('GBA Arcade — liquid glass', () => {
  test('home renders the glass library and the theme toggle persists', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));

    await page.goto(APP);
    await expect(page).toHaveTitle('GBA Arcade');
    await expect(page.locator('.hero')).toBeVisible();
    await expect(page.locator('.hero')).toHaveClass(/glass/);
    await expect(page.locator('.game-card[data-key]')).toHaveCount(3);
    await expect(page.locator('#uploadTile')).toBeVisible();
    await expect(page.locator('#libCount')).toHaveText('3 games');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'midnight');

    await page.click('#themeToggle');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'opal');
    await expect(page.locator('#themeToggleLabel')).toHaveText('Midnight');
    await expect.poll(async () => page.evaluate(() => JSON.parse(localStorage.getItem('gba-arcade.settings.v1') || '{}').glassTheme)).toBe('opal');

    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'opal');
    await expect(page.locator('#themeToggleLabel')).toHaveText('Midnight');
    await page.click('#themeToggle');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'midnight');

    expect(errors).toEqual([]);
  });

  test('settings sheet switches tabs, saves glass and emulator options', async ({ page }) => {
    await page.goto(APP);
    await page.click('#homeSettingsBtn');
    const wrap = page.locator('#sheetWrap');
    await expect(wrap).toHaveClass(/open/);
    await expect(page.locator('.sheet')).toHaveClass(/glass/);
    await expect(page.locator('.tab-panel[data-panel="graphics"]')).toHaveClass(/active/);

    // Glass theme from the Graphics segmented control
    await page.locator('.seg[data-setting="glassTheme"] button[data-value="opal"]').click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'opal');

    // Liquid motion switch
    await page.locator('.switch[data-setting="glassMotion"]').click();
    await expect(page.locator('.switch[data-setting="glassMotion"]')).not.toHaveClass(/on/);
    await expect(page.locator('html')).toHaveAttribute('data-motion', 'off');

    // Play tab: turbo speed, activation and mute
    await page.locator('.tab-btn[data-tab="play"]').click();
    await expect(page.locator('.tab-panel[data-panel="play"]')).toHaveClass(/active/);
    await page.locator('.seg[data-setting="turboSpeed"] button[data-value="4"]').click();
    await page.locator('.switch[data-setting="muted"]').click();

    await expect.poll(async () => page.evaluate(() => JSON.parse(localStorage.getItem('gba-arcade.settings.v1') || '{}'))).toMatchObject({
      glassTheme: 'opal',
      glassMotion: false,
      turboSpeed: '4',
      muted: true
    });

    // Keyboard closes the sheet
    await page.keyboard.press('Escape');
    await expect(wrap).not.toHaveClass(/open/);

    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'opal');
    await expect(page.locator('html')).toHaveAttribute('data-motion', 'off');
    await page.click('#homeSettingsBtn');
    await expect(page.locator('.switch[data-setting="glassMotion"]')).not.toHaveClass(/on/);
    await page.locator('.tab-btn[data-tab="play"]').click();
    await expect(page.locator('.seg[data-setting="turboSpeed"] button[data-value="4"]')).toHaveClass(/active/);
    await expect(page.locator('.switch[data-setting="muted"]')).toHaveClass(/on/);
  });

  test('loading failure offers retry/back, uploaded ROM can be deleted via the glass dialog', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.route('**/cdn.emulatorjs.org/**', (route) => route.abort());

    await page.goto(APP);
    await expect(page.locator('.game-card[data-key]')).toHaveCount(3);

    await page.setInputFiles('#fileInput', {
      name: 'Test ROM.gba',
      mimeType: 'application/octet-stream',
      buffer: Buffer.from([0, 1, 2, 3])
    });

    await expect(page.locator('#loading')).toHaveClass(/error/);
    await expect(page.locator('#loadTitle')).toHaveText('Could not start the game');
    await expect(page.locator('#loadRetryBtn')).toBeVisible();
    await expect(page.locator('#loadBackBtn')).toBeVisible();

    await page.click('#loadBackBtn');
    await expect(page.locator('.game-card[data-key]')).toHaveCount(4);
    await expect(page.locator('#libCount')).toHaveText('4 games');
    await expect(page.locator('.card-name', { hasText: 'Test ROM' })).toBeVisible();

    await page.locator('.game-card', { hasText: 'Test ROM' }).hover();
    await page.locator('.game-card', { hasText: 'Test ROM' }).locator('.card-del').click();
    await expect(page.locator('#dialog')).toHaveClass(/open/);
    await expect(page.locator('#dialogTitle')).toContainText('Test ROM');
    await expect(page.locator('.dialog-card')).toHaveClass(/glass/);
    await page.click('#dialogConfirm');
    await expect(page.locator('#toast')).toContainText('ROM deleted');
    await expect(page.locator('.game-card[data-key]')).toHaveCount(3);

    expect(errors).toEqual([]);
  });

  test('PWA shell is cached locally and stays usable offline', async ({ page, context }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));

    await page.goto(APP);
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
    await page.reload();
    await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller), null, { timeout: 15000 });

    await expect.poll(async () => page.evaluate(async () => {
      const names = await caches.keys();
      const name = names.find((entry) => entry.startsWith('gba-emulator--'));
      if (!name) return [];
      const cache = await caches.open(name);
      return (await cache.keys()).map((request) => new URL(request.url).pathname.split('/projects/gba-emulator/')[1] || '');
    }), { timeout: 15000 }).toEqual(expect.arrayContaining([
      'index.html',
      'css/app.css',
      'js/glass.js',
      'js/app.js',
      'manifest.webmanifest',
      'icons/icon.svg',
      'icons/icon-192.png',
      'icons/icon-512.png',
      'icons/icon-maskable-512.png',
      'icons/apple-touch-icon.png'
    ]));

    const manifest = await page.evaluate(() => fetch('./manifest.webmanifest').then((response) => response.json()));
    expect(manifest.icons.length).toBeGreaterThanOrEqual(3);
    for (const icon of manifest.icons) {
      expect(icon.src.startsWith('./icons/')).toBe(true);
    }

    await context.setOffline(true);
    try {
      await page.reload({ waitUntil: 'domcontentloaded' });
      await expect(page.locator('.hero')).toBeVisible();
      await expect(page.locator('.hero')).toHaveClass(/glass/);
      await expect(page.locator('.game-card[data-key]')).toHaveCount(3);
      await expect(page.locator('#libCount')).toHaveText('3 games');

      const offline = await page.evaluate(async () => {
        const glass = document.querySelector('.glass');
        const style = getComputedStyle(glass);
        const icon = await fetch('./icons/icon-192.png');
        return {
          backdrop: style.backdropFilter || style.webkitBackdropFilter || '',
          iconOk: icon.ok,
          iconType: icon.headers.get('content-type') || ''
        };
      });
      expect(offline.backdrop).toContain('blur');
      expect(offline.iconOk).toBe(true);
      expect(offline.iconType).toContain('image/png');
    } finally {
      await context.setOffline(false);
    }

    expect(errors).toEqual([]);
  });

  test('glass layout keeps touch targets at least 44px without horizontal overflow', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));

    await page.goto(APP);
    await expect(page.locator('.hero')).toBeVisible();

    const layout = await page.evaluate(() => {
      const visibleControls = [...document.querySelectorAll('.home button, .home a')]
        .filter((element) => element.offsetParent !== null);
      const small = visibleControls
        .filter((element) => {
          const rect = element.getBoundingClientRect();
          return rect.width < 44 || rect.height < 44;
        })
        .map((element) => ({
          id: element.id || element.className || element.textContent.trim().slice(0, 24),
          width: Math.round(element.getBoundingClientRect().width),
          height: Math.round(element.getBoundingClientRect().height)
        }));
      const scroller = document.querySelector('.home');
      const hero = document.querySelector('.hero');
      const style = getComputedStyle(hero);
      return {
        small,
        scrollOverflow: scroller.scrollWidth - scroller.clientWidth,
        docOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        radius: parseFloat(style.borderRadius),
        backdrop: style.backdropFilter || style.webkitBackdropFilter || ''
      };
    });
    expect(layout.small).toEqual([]);
    expect(layout.scrollOverflow).toBeLessThanOrEqual(1);
    expect(layout.docOverflow).toBeLessThanOrEqual(1);
    expect(layout.radius).toBeGreaterThan(20);
    expect(layout.backdrop).toContain('blur');

    await page.click('#homeSettingsBtn');
    await expect(page.locator('#sheetWrap')).toHaveClass(/open/);
    const sheet = await page.evaluate(() => {
      const close = document.querySelector('#sheetClose').getBoundingClientRect();
      const tabs = [...document.querySelectorAll('.tab-btn')].map((element) => {
        const rect = element.getBoundingClientRect();
        return [Math.round(rect.width), Math.round(rect.height)];
      });
      return { close: [Math.round(close.width), Math.round(close.height)], tabs };
    });
    expect(sheet.close[0]).toBeGreaterThanOrEqual(44);
    expect(sheet.close[1]).toBeGreaterThanOrEqual(44);
    for (const [width, height] of sheet.tabs) {
      expect(width).toBeGreaterThanOrEqual(44);
      expect(height).toBeGreaterThanOrEqual(44);
    }
    await page.keyboard.press('Escape');
    await expect(page.locator('#sheetWrap')).not.toHaveClass(/open/);

    expect(errors).toEqual([]);
  });
});
