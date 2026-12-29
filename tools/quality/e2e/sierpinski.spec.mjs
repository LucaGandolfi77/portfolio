import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';

const APP = '/projects/sierpinski/index.html';

test.describe('Fractal Observatory', () => {
  test('renders on demand, controls fractals, favorites, quality and exports', async ({ page }) => {
    const errors = [];
    const external = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('request', (request) => {
      const url = request.url();
      if (!url.startsWith('http://127.0.0.1:4173') && !url.startsWith('data:') && !url.startsWith('blob:')) external.push(url);
    });
    await page.addInitScript(() => {
      localStorage.setItem('pf.lang', 'en');
      localStorage.setItem('pf.theme', 'dark');
      try {
        Object.defineProperty(navigator, 'share', { value: undefined, configurable: true });
        Object.defineProperty(navigator, 'canShare', { value: undefined, configurable: true });
      } catch (error) { /* ignore */ }
    });
    await page.goto(APP);

    await expect(page.locator('h1')).toHaveText('FRACTAL OBSERVATORY');
    await expect(page.locator('#cv')).toBeVisible();
    await page.waitForFunction(() => window.__fractalDebug && window.__fractalDebug.draws >= 1);
    await expect(page.locator('#hud')).toContainText('6,561 elements');
    await expect(page.locator('#hud')).toContainText('zoom 1.00×');

    // Idle: the render loop sleeps instead of redrawing forever.
    await page.waitForTimeout(350);
    const idle0 = await page.evaluate(() => window.__fractalDebug.draws);
    await page.waitForTimeout(500);
    const idle1 = await page.evaluate(() => window.__fractalDebug.draws);
    expect(idle1).toBe(idle0);
    await expect(page.locator('#hud')).toContainText('FPS —');

    // Chaos Game accumulates incrementally and can be paused.
    await page.click('[data-form="chaos"]');
    await page.waitForFunction(() => window.__fractalDebug.chaosPoints > 2000, null, { timeout: 5000 });
    await expect(page.locator('#hud')).toContainText('points');
    const beforePause = await page.evaluate(() => window.__fractalDebug.chaosPoints);
    await page.click('#tab-actions');
    await expect(page.locator('#pauseBtn')).toBeVisible();
    await page.click('#pauseBtn');
    await expect(page.locator('#pauseBtn')).toHaveText('Resume chaos');
    await page.waitForTimeout(300);
    const paused0 = await page.evaluate(() => ({ points: window.__fractalDebug.chaosPoints, draws: window.__fractalDebug.draws }));
    await page.waitForTimeout(450);
    const paused1 = await page.evaluate(() => ({ points: window.__fractalDebug.chaosPoints, draws: window.__fractalDebug.draws }));
    expect(paused0.points).toBeGreaterThan(beforePause);
    expect(paused1.points).toBe(paused0.points);
    expect(paused1.draws).toBe(paused0.draws);
    await page.click('#pauseBtn');
    await expect(page.locator('#pauseBtn')).toHaveText('Pause chaos');

    // Form switch, favorite and restore.
    await page.click('#tab-forms');
    await page.click('[data-form="koch"]');
    await expect(page.locator('[data-form="koch"]')).toHaveClass(/active/);
    await expect(page.locator('#hud')).toContainText('elements');
    await page.click('#tab-actions');
    await page.click('#favBtn');
    await expect(page.locator('#favBtn')).toHaveAttribute('aria-pressed', 'true');
    await page.click('#tab-forms');
    await page.click('[data-form="tri"]');
    await expect(page.locator('[data-form="tri"]')).toHaveClass(/active/);
    await page.click('[data-fav="koch"]');
    await expect(page.locator('[data-form="koch"]')).toHaveClass(/active/);
    await expect(page.locator('[data-fav="koch"]')).toContainText('Koch Snowflake');

    // Parameters + quality + palette persist.
    await page.click('#tab-params');
    await page.locator('#param-depth').fill('3');
    await expect(page.locator('#pv-depth')).toHaveText('3');
    await page.click('#tab-style');
    await page.selectOption('#qualitySel', 'low');
    await page.click('[data-pal="ice"]');
    await expect(page.locator('[data-pal="ice"]')).toHaveClass(/active/);
    await page.selectOption('#bgSel', 'grid');
    await page.waitForTimeout(300);
    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('pf.fractal.save.v2')));
    expect(stored.settings.quality).toBe('low');
    expect(stored.settings.palette).toBe('ice');
    expect(stored.settings.bg).toBe('grid');
    expect(stored.params.koch.depth).toBe(3);
    expect(stored.favorites).toContain('koch');

    // Keyboard camera controls on the canvas.
    await page.locator('#cv').focus();
    await page.keyboard.press('+');
    await page.keyboard.press(']');
    await expect(page.locator('#hud')).toContainText('zoom 1.15×');
    await expect(page.locator('#hud')).toContainText('rotation 6°');
    await page.keyboard.press('0');
    await expect(page.locator('#hud')).toContainText('zoom 1.00×');
    await expect(page.locator('#hud')).toContainText('rotation 0°');

    // PNG and SVG exports with fixed filenames.
    await page.click('#tab-actions');
    const [png] = await Promise.all([page.waitForEvent('download'), page.click('#pngBtn')]);
    expect(png.suggestedFilename()).toMatch(/^fractal-koch-\d+\.png$/);
    const pngBuffer = await readFile(await png.path());
    expect(pngBuffer.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
    const [svg] = await Promise.all([page.waitForEvent('download'), page.click('#svgBtn')]);
    expect(svg.suggestedFilename()).toBe('fractal-koch.svg');
    const svgText = await readFile(await svg.path(), 'utf8');
    expect(svgText).toContain('<svg');
    expect(svgText).toContain('<path');

    // URL state is synced and restores after reload.
    await page.waitForFunction(() => location.search.includes('f=koch'));
    const params = new URL(page.url()).searchParams;
    expect(params.get('f')).toBe('koch');
    expect(params.get('p')).toBeTruthy();
    await page.reload();
    await expect(page.locator('[data-form="koch"]')).toHaveClass(/active/);
    await page.waitForFunction(() => window.__fractalDebug && window.__fractalDebug.draws >= 1);
    await expect(page.locator('#hud')).toContainText('193 elements');
    await expect(page.locator('#qualitySel')).toHaveValue('low');
    await page.click('#tab-params');
    await expect(page.locator('#param-depth')).toHaveValue('3');
    await page.click('#tab-style');
    await expect(page.locator('[data-pal="ice"]')).toHaveClass(/active/);

    // Reset settings needs confirmation; Escape cancels and restores focus.
    await page.click('#tab-actions');
    await page.click('#resetSettingsBtn');
    await expect(page.locator('#modal')).toBeVisible();
    await expect(page.locator('#modalTitle')).toHaveText('Reset settings');
    await page.keyboard.press('Escape');
    await expect(page.locator('#modal')).toBeHidden();
    await expect(page.locator('#resetSettingsBtn')).toBeFocused();
    await page.click('#resetSettingsBtn');
    await page.locator('#modalActions button').last().click();
    await expect(page.locator('#modal')).toBeHidden();
    await page.waitForFunction(() => window.__fractalDebug && window.__fractalDebug.quality === 'auto');
    await expect(page.locator('[data-form="tri"]')).toHaveClass(/active/);
    await expect(page.locator('#hud')).toContainText('6,561 elements');
    await page.click('#tab-forms');
    await expect(page.locator('#favChips')).toContainText('No favorites yet');

    expect(external).toEqual([]);
    expect(errors).toEqual([]);
  });

  test('mobile layout has no overflow and readable glass controls', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem('pf.lang', 'en');
      localStorage.setItem('pf.theme', 'light');
    });
    await page.goto(APP);
    await expect(page.locator('h1')).toHaveText('FRACTAL OBSERVATORY');
    await expect(page.locator('#cv')).toBeVisible();
    await expect.poll(() => page.evaluate(() => document.documentElement.getAttribute('data-theme'))).toBe('light');
    const handle = page.locator('#sheetHandle');
    await expect(handle).toHaveAttribute('aria-expanded', 'true');
    await handle.click();
    await expect(handle).toHaveAttribute('aria-expanded', 'false');
    await handle.click();
    await expect(handle).toHaveAttribute('aria-expanded', 'true');

    await page.click('#tab-style');
    const metrics = await page.evaluate(() => {
      const rect = (selector) => document.querySelector(selector)?.getBoundingClientRect();
      return {
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
        stageBg: getComputedStyle(document.querySelector('#stage')).backgroundColor,
        selectFont: parseFloat(getComputedStyle(document.querySelector('#qualitySel')).fontSize),
        selectHeight: rect('#qualitySel')?.height,
        tabHeight: rect('#tab-style')?.height,
        rangeHeight: rect('#glowRange')?.height,
        howHeight: rect('#howBtn')?.height,
        handleHeight: rect('#sheetHandle')?.height
      };
    });
    expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.innerWidth + 1);
    expect(metrics.stageBg).toBe('rgb(2, 3, 10)');
    expect(metrics.selectFont).toBeGreaterThanOrEqual(16);
    expect(metrics.selectHeight).toBeGreaterThanOrEqual(44);
    expect(metrics.tabHeight).toBeGreaterThanOrEqual(44);
    expect(metrics.rangeHeight).toBeGreaterThanOrEqual(44);
    expect(metrics.howHeight).toBeGreaterThanOrEqual(44);
    expect(metrics.handleHeight).toBeGreaterThanOrEqual(44);
    await page.click('#tab-actions');
    const btnHeight = await page.locator('#randomBtn').evaluate((el) => el.getBoundingClientRect().height);
    expect(btnHeight).toBeGreaterThanOrEqual(44);
  });

  test('switches language and keeps the offline shell working', async ({ page, context }) => {
    await page.goto(APP);
    await page.click('.pf-shell__menu-btn');
    await page.selectOption('[data-lang-select]', 'it');
    await page.keyboard.press('Escape');
    await expect(page.locator('#howBtn')).toHaveText('Come usare');
    await expect(page.locator('#tab-forms')).toHaveText('Forme');
    await expect(page.locator('[data-form="tri"]')).toContainText('Triangolo di Sierpinski');

    await page.evaluate(async () => { await navigator.serviceWorker.ready; });
    await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 10000 });
    await context.setOffline(true);
    try {
      await page.reload();
      await expect(page.locator('#tab-forms')).toHaveText('Forme');
      await page.waitForFunction(() => window.__fractalDebug && window.__fractalDebug.draws >= 1);
      await page.click('[data-form="koch"]');
      await expect(page.locator('[data-form="koch"]')).toHaveClass(/active/);
      await expect(page.locator('#hud')).toContainText('elementi');
    } finally {
      await context.setOffline(false);
    }
  });
});
