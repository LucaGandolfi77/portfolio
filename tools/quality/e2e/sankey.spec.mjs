import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';

const APP = '/projects/sankey/index.html';

test.describe('Sankey Studio', () => {
  test('renders live, handles presets, errors, focus, persistence and exports', async ({ page }) => {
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

    await expect(page.locator('h1')).toHaveText('Sankey Generator');
    await expect(page.locator('#dataStats')).toHaveText('11 nodes · 11 flows');
    await expect(page.locator('.node')).toHaveCount(11);
    await expect(page.locator('.link')).toHaveCount(11);
    await expect(page.locator('#stNodes')).toContainText('11');
    await expect(page.locator('#stLinks')).toContainText('11');
    await expect(page.locator('#stTotal')).toContainText('5,700');

    await page.selectOption('#preset', 'energia');
    await expect(page.locator('#dataInput')).toHaveValue(/Primaria,Generazione elettrica,3200/);
    await expect(page.locator('#dataStats')).toContainText('11 flows');
    await expect(page.locator('.link')).toHaveCount(11);

    // Custom data, malformed lines, self-loop ignored, duplicate merge.
    await page.fill('#dataInput', 'Sorgente,Destinazione,10\nriga rotta\nSorgente,Sorgente,5\nSorgente,Destinazione,5');
    await expect(page.locator('#preset')).toHaveValue('custom');
    await expect(page.locator('#errBox')).toBeVisible();
    await expect(page.locator('#errBox')).toContainText('Line 2');
    await expect(page.locator('#errBox')).toContainText('Line 3');
    await expect(page.locator('.node')).toHaveCount(2);
    await expect(page.locator('.link')).toHaveCount(1);
    await expect(page.locator('#dataStats')).toHaveText('2 nodes · 1 flow');
    await expect(page.locator('#stTotal')).toContainText('15');

    // Keyboard accessible node focus.
    const node = page.locator('.node').first();
    await expect(node).toHaveAttribute('tabindex', '0');
    await expect(node).toHaveAttribute('role', 'button');
    await node.locator('rect').click();
    await expect(node).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#announce')).toContainText('isolated');
    await node.focus();
    await page.keyboard.press('Enter');
    await expect(node).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('#announce')).toContainText('Focus cleared');
    await page.keyboard.press('Enter');
    await expect(node).toHaveAttribute('aria-pressed', 'true');
    await page.keyboard.press('Escape');
    await expect(node).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('#announce')).toContainText('Focus cleared');

    // Exports: PNG, JPG and SVG with fixed file names.
    const [png] = await Promise.all([page.waitForEvent('download'), page.click('#dlPng')]);
    expect(png.suggestedFilename()).toBe('sankey.png');
    const pngBuffer = await readFile(await png.path());
    expect(pngBuffer.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
    const [jpg] = await Promise.all([page.waitForEvent('download'), page.click('#dlJpg')]);
    expect(jpg.suggestedFilename()).toBe('sankey.jpg');
    const jpgBuffer = await readFile(await jpg.path());
    expect(jpgBuffer.subarray(0, 2).toString('hex')).toBe('ffd8');
    const [svg] = await Promise.all([page.waitForEvent('download'), page.click('#dlSvg')]);
    expect(svg.suggestedFilename()).toBe('sankey.svg');
    const svgText = await readFile(await svg.path(), 'utf8');
    expect(svgText).toContain('<svg');
    expect(svgText).toContain('class="link flink"');
    expect(svgText).not.toContain('tabindex');
    expect(svgText).not.toContain('aria-label');

    // Layout, palette and visibility settings persist across reloads.
    await page.locator('#nodeWidth').fill('30');
    await page.selectOption('#scheme', 'custom');
    await expect(page.locator('#colorRow')).toBeVisible();
    await page.locator('#nodeColor').evaluate((el) => {
      el.value = '#ff0055';
      el.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await page.uncheck('#showLinkValues');
    await expect(page.locator('.lv')).toHaveCount(0);
    await page.waitForTimeout(250);

    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('pf.sankey.save.v1')));
    expect(stored.settings.nodeWidth).toBe(30);
    expect(stored.settings.scheme).toBe('custom');
    expect(stored.settings.nodeColor).toBe('#ff0055');
    expect(stored.settings.showLinks).toBe(false);
    expect(stored.data).toContain('Sorgente,Destinazione,10');

    await page.reload();
    await expect(page.locator('h1')).toHaveText('Sankey Generator');
    await expect(page.locator('#dataInput')).toHaveValue(/Sorgente,Destinazione,10/);
    await expect(page.locator('#nodeWidth')).toHaveValue('30');
    await expect(page.locator('#scheme')).toHaveValue('custom');
    await expect(page.locator('#colorRow')).toBeVisible();
    await expect(page.locator('#nodeColor')).toHaveValue('#ff0055');
    await expect(page.locator('#showLinkValues')).not.toBeChecked();
    await expect(page.locator('.node')).toHaveCount(2);

    // Reset needs confirmation, Escape cancels, confirm restores defaults.
    await page.click('#resetBtn');
    await expect(page.locator('#modal')).toBeVisible();
    await expect(page.locator('#modalTitle')).toHaveText('Reset example');
    await page.keyboard.press('Escape');
    await expect(page.locator('#modal')).toBeHidden();
    await page.click('#resetBtn');
    await page.locator('#modalActions button').last().click();
    await expect(page.locator('#modal')).toBeHidden();
    await expect(page.locator('#dataInput')).toHaveValue(/Stipendio,Spese fisse,1200/);
    await expect(page.locator('#nodeWidth')).toHaveValue('24');
    await expect(page.locator('#scheme')).toHaveValue('category');
    await expect(page.locator('#showLinkValues')).toBeChecked();
    await expect(page.locator('.node')).toHaveCount(11);

    expect(external).toEqual([]);
    expect(errors).toEqual([]);
  });

  test('mobile layout has no overflow and readable controls', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem('pf.lang', 'en');
      localStorage.setItem('pf.theme', 'light');
    });
    await page.goto(APP);
    await expect(page.locator('h1')).toHaveText('Sankey Generator');
    await expect(page.locator('.node').first()).toBeVisible();
    const metrics = await page.evaluate(() => {
      const rect = (selector) => document.querySelector(selector)?.getBoundingClientRect();
      return {
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
        theme: document.documentElement.getAttribute('data-theme'),
        editorFont: parseFloat(getComputedStyle(document.querySelector('#dataInput')).fontSize),
        buttonHeight: rect('#renderBtn')?.height,
        exportHeight: rect('#dlPng')?.height,
        editorHeight: rect('#dataInput')?.height,
        stageVisible: !!rect('#scroll')
      };
    });
    expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.innerWidth + 1);
    expect(metrics.theme).toBe('light');
    expect(metrics.editorFont).toBeGreaterThanOrEqual(16);
    expect(metrics.buttonHeight).toBeGreaterThanOrEqual(44);
    expect(metrics.exportHeight).toBeGreaterThanOrEqual(44);
    expect(metrics.editorHeight).toBeGreaterThanOrEqual(120);
    expect(metrics.stageVisible).toBe(true);
  });

  test('switches language and keeps offline shell working with local d3', async ({ page, context }) => {
    await page.goto(APP);
    await page.click('.pf-shell__menu-btn');
    await page.selectOption('[data-lang-select]', 'it');
    await page.keyboard.press('Escape');
    await expect(page.locator('.sk-tagline')).toContainText('Diagrammi di flusso');
    await expect(page.locator('#renderBtn')).toContainText('Aggiorna grafico');
    await expect(page.locator('#dataStats')).toContainText('nodi');
    await expect(page.locator('h1')).toHaveText('Generatore Sankey');

    await page.evaluate(async () => { await navigator.serviceWorker.ready; });
    await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 10000 });
    await context.setOffline(true);
    try {
      await page.reload();
      await expect(page.locator('h1')).toHaveText('Generatore Sankey');
      await expect(page.locator('.node').first()).toBeVisible();
      await page.fill('#dataInput', 'A,B,10');
      await expect(page.locator('.link')).toHaveCount(1);
      await expect(page.locator('#dataStats')).toContainText('2 nodi');
    } finally {
      await context.setOffline(false);
    }
  });
});
