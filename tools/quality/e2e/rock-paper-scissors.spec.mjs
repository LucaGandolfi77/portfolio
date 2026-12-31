import { expect, test } from '@playwright/test';

const APP = '/projects/rock-paper-scissors/';

async function waitReady(page, timeout = 90000) {
  await page.waitForFunction(
    () => window.__rps && window.__rps.getState().modelLoaded && window.__rps.getState().cameraReady,
    null,
    { timeout }
  );
}

test.describe('Rock Paper Scissors', () => {
  test('loads the local hand model, plays a round and uses no CDN', async ({ page }) => {
    test.setTimeout(120000);
    const errors = [];
    const remote = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('request', (request) => {
      const url = request.url();
      if (/^https?:/i.test(url) && !url.startsWith('http://127.0.0.1:4173/')) remote.push(url);
    });
    await page.addInitScript(() => {
      localStorage.setItem('pf.lang', 'en');
      localStorage.setItem('pf.theme', 'dark');
    });
    await page.goto(APP);
    await expect(page.locator('h1')).toContainText('Rock Paper Scissors');
    await waitReady(page);
    await expect(page.locator('#loader-overlay')).toBeHidden({ timeout: 5000 });
    await expect(page.locator('#start-btn')).toBeEnabled();
    await expect(page.locator('#engine-badge')).toHaveAttribute('data-state', 'ready');
    const state = await page.evaluate(() => window.__rps.getState());
    expect(['GPU', 'CPU']).toContain(state.delegate);
    expect(state.simd).toBe(true);
    expect(await page.evaluate(() => caches.keys())).toContain('rps-vision-v1');

    const metrics = await page.evaluate(() => {
      const rect = (selector) => document.querySelector(selector)?.getBoundingClientRect();
      return {
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
        startHeight: rect('#start-btn')?.height,
        controlsBottom: rect('.rps-controls')?.bottom,
        viewportHeight: window.innerHeight,
        video: rect('#video'),
        overlay: rect('#overlay'),
        statusFont: parseFloat(getComputedStyle(document.querySelector('#status-text')).fontSize)
      };
    });
    expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.innerWidth + 1);
    expect(metrics.startHeight).toBeGreaterThanOrEqual(44);
    expect(metrics.controlsBottom).toBeLessThanOrEqual(metrics.viewportHeight + 1);
    expect(metrics.video.width).toBeGreaterThan(0);
    expect(metrics.overlay.width).toBeGreaterThan(0);
    expect(metrics.statusFont).toBeGreaterThanOrEqual(20);

    await page.click('#start-btn');
    await expect(page.locator('#status-text')).toHaveText('3');
    await page.waitForFunction(() => window.__rps.getState().phase === 'result', null, { timeout: 10000 });
    await expect(page.locator('#start-label')).toHaveText('Play again');
    await expect(page.locator('#ai-move')).not.toHaveText('');
    await expect(page.locator('#status-text')).toHaveText(/No gesture detected|DRAW!|YOU WIN!|AI WINS!/);
    await expect(page.locator('#start-btn')).toBeEnabled();
    expect(remote).toEqual([]);
    expect(errors).toEqual([]);

    await page.reload();
    await waitReady(page, 60000);
    expect(await page.evaluate(() => window.__rps.getState().modelCached)).toBe(true);
  });

  test('serves the shell and cached vision model offline', async ({ page, context }) => {
    test.setTimeout(180000);
    test.skip((page.viewportSize()?.width || 1000) < 700, 'offline check covered on desktop');
    await page.goto(APP);
    await waitReady(page);
    await page.evaluate(async () => { await navigator.serviceWorker.ready; });
    await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 10000 });
    await context.setOffline(true);
    try {
      await page.reload();
      await waitReady(page, 90000);
      await expect(page.locator('#start-btn')).toBeEnabled();
      expect(await page.evaluate(() => window.__rps.getState().modelCached)).toBe(true);
      await page.click('#start-btn');
      await page.waitForFunction(() => window.__rps.getState().phase === 'result', null, { timeout: 10000 });
      await expect(page.locator('#start-label')).toHaveText('Play again');
    } finally {
      await context.setOffline(false);
    }
  });
});
