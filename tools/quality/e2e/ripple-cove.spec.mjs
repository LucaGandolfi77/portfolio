import { expect, test } from '@playwright/test';

/* Ripple Cove — import, Blender art, fishing loop, catalogue surfaces, PWA. */
const APP = '/games/ripple-cove-pwa/';
test.use({ video: 'off', viewport: { width: 390, height: 844 } });
test.setTimeout(90_000);

function collectErrors(page) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('response', (r) => {
    if (r.url().includes('/games/ripple-cove-pwa/') && r.status() >= 400) {
      errors.push(`${r.status()} ${r.url()}`);
    }
  });
  return errors;
}

async function open(page) {
  await page.goto(APP);
  await page.waitForFunction(() => window.__ripple && typeof window.__ripple.phase === 'function', null, { timeout: 25_000 });
  const hello = page.locator('#p-hello');
  if (await hello.isVisible()) await page.locator('#hello-go').click();
  await expect(page.locator('#hud')).toBeVisible();
  await page.waitForFunction(() => window.__ripple.artStatus().shore, null, { timeout: 25_000 });
}

const bucketCount = (page) => page.evaluate(() =>
  window.__ripple.state().bucket.reduce((total, fish) => total + fish.n, 0));

test('boots, loads Blender art and starts the onboarding', async ({ page }) => {
  const errors = collectErrors(page);
  await open(page);

  const counts = await page.evaluate(() => ({
    fish: window.__ripple.fish().length,
    legends: window.__ripple.legends().length,
    phase: window.__ripple.phase(),
    seen: window.__ripple.state().seen,
  }));
  expect(counts).toMatchObject({ fish: 84, legends: 12, phase: 'idle', seen: true });

  const art = await page.evaluate(() => window.__ripple.artStatus());
  expect(art.shore).toBe(true);
  expect(art.foreground).toBe(true);
  expect(art.fish).toBeGreaterThan(0);

  const canvas = await page.locator('#scene').boundingBox();
  expect(canvas.width).toBeGreaterThan(300);
  expect(canvas.height).toBeGreaterThan(600);

  await page.locator('#nav button[data-panel="settings"]').click();
  await expect(page.locator('.portfolio-back')).toHaveAttribute('href', '../../games.html');
  expect(errors).toEqual([]);
});

test('casts, hooks a fish, battles, catches and keeps it', async ({ page }) => {
  const errors = collectErrors(page);
  await open(page);
  const before = await bucketCount(page);

  await page.evaluate(() => window.__ripple.cast());
  await expect.poll(() => page.evaluate(() => window.__ripple.phase())).toBe('wait');
  await page.evaluate(() => window.__ripple.forceBite());
  await expect(page.locator('#battle')).toBeVisible();
  await page.waitForFunction(() => document.querySelector('#b-fish img')?.complete);

  await page.evaluate(() => window.__ripple.setHold(true));
  await expect.poll(() => page.evaluate(() => window.__ripple.battle().held)).toBe(true);
  await page.evaluate(() => window.__ripple.endBattle(true));

  await expect(page.locator('#card')).toBeVisible();
  await page.waitForFunction(() => document.querySelector('#c-emoji img')?.complete);
  await expect(page.locator('#c-emoji img')).toHaveAttribute('src', /assets\/generated\/fish\/.+\.webp/);
  const name = await page.locator('#c-name').innerText();
  expect(name.length).toBeGreaterThan(2);

  await page.locator('#c-keep').click();
  await expect(page.locator('#card')).toBeHidden();
  expect(await bucketCount(page)).toBe(before + 1);
  expect(errors).toEqual([]);
});

test('legend, fishopedia, shop and IT/EN switch work', async ({ page }) => {
  const errors = collectErrors(page);
  await open(page);

  await page.evaluate(() => window.__ripple.forceLegend('currentking'));
  await expect(page.locator('#card')).toBeVisible();
  await expect(page.locator('#card')).toHaveAttribute('data-legend', '1');
  await page.waitForFunction(() => document.querySelector('#c-emoji img')?.complete);
  await expect(page.locator('#c-name')).toContainText('Re delle Correnti');
  await page.locator('#c-keep').click();

  await page.locator('#nav button[data-panel="fisho"]').click();
  await expect(page.locator('#p-fisho')).toBeVisible();
  await expect(page.locator('#fisho-progress')).toContainText('84');
  await page.locator('#dex-tabs button[data-dex="legends"]').click();
  await expect(page.locator('#fisho-list .fcard.legend')).toHaveCount(12);
  await expect(page.locator('#fisho-list .fcard.legend .art-img').first()).toBeVisible();
  await page.locator('#p-fisho .close').click();

  await page.locator('#nav button[data-panel="shop"]').click();
  await expect(page.locator('#p-shop')).toBeVisible();
  await page.waitForFunction(() => document.querySelector('#shop-body .art-img')?.complete);
  await expect(page.locator('#shop-body .art-img').first()).toBeVisible();
  await page.locator('#p-shop .close').click();

  await page.locator('#nav button[data-panel="settings"]').click();
  await page.selectOption('#set-lang', 'en');
  await expect(page.locator('#nav button[data-panel="shop"] small')).toHaveText('Shops');
  await expect(page.locator('#nav button[data-panel="fisho"] small')).toHaveText('Fishopedia');
  await page.selectOption('#set-lang', 'it');
  await expect(page.locator('#nav button[data-panel="shop"] small')).toHaveText('Negozi');
  expect(errors).toEqual([]);
});

test('cabin shows 3D furniture and the save survives a reload', async ({ page }) => {
  const errors = collectErrors(page);
  await open(page);

  await page.evaluate(() => window.__ripple.giveCoins(5000));
  await page.locator('#nav button[data-panel="shop"]').click();
  await page.locator('#shop-tabs button[data-tab="cabin"]').click();
  await page.locator('#shop-body .item').first().locator('button.act').click();
  await page.locator('#p-shop .close').click();
  await page.locator('#nav button[data-view="cabin"]').click();
  await expect(page.locator('#view-cabin')).toBeVisible();
  await expect(page.locator('#room .pitem').first()).toBeVisible();
  await page.waitForFunction(() => document.querySelector('#room .pitem img')?.complete);
  await expect(page.locator('#room .pitem img').first()).toBeVisible();

  await page.evaluate(() => window.__ripple.forceCatch(1));
  await page.locator('#c-keep').click();
  const dex = await page.evaluate(() => JSON.stringify(window.__ripple.state().dex));
  const coins = await page.evaluate(() => window.__ripple.state().coins);

  await page.reload();
  await page.waitForFunction(() => window.__ripple && typeof window.__ripple.phase === 'function', null, { timeout: 25_000 });
  expect(await page.evaluate(() => JSON.stringify(window.__ripple.state().dex))).toBe(dex);
  expect(await page.evaluate(() => window.__ripple.state().coins)).toBe(coins);
  expect(errors).toEqual([]);
});

test('service worker precaches the game and boots offline', async ({ page, context }) => {
  await open(page);
  await page.waitForFunction(() => navigator.serviceWorker && navigator.serviceWorker.controller, null, { timeout: 30_000 });
  await page.waitForFunction(async () => {
    const keys = await caches.keys();
    const name = keys.find((key) => key.startsWith('ripple-cove-pwa--'));
    if (!name) return false;
    const cache = await caches.open(name);
    return (await cache.keys()).length >= 100;
  }, null, { timeout: 60_000 });

  await context.setOffline(true);
  await page.reload();
  await page.waitForFunction(() => window.__ripple && typeof window.__ripple.phase === 'function', null, { timeout: 25_000 });
  await expect(page.locator('#hud')).toBeVisible();
  await expect(page.locator('#scene')).toBeVisible();
  await context.setOffline(false);
});
