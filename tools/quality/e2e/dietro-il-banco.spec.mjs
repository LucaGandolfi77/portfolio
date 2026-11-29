import { expect, test } from '@playwright/test';

/* Dietro il Banco is a static ES-module PWA: no build, served from the repo. */
const APP = '/games/dietro-il-banco/';
test.use({ video: 'off', viewport: { width: 390, height: 664 } });
test.setTimeout(90_000);

function collectErrors(page) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('response', (r) => r.url().includes('/games/') && r.status() >= 400 && errors.push(`${r.status()} ${r.url()}`));
  return errors;
}
async function open(page) {
  await page.addInitScript(() => localStorage.setItem('lang', 'it'));
  await page.goto(APP);
  await expect(page.locator('html')).toHaveAttribute('data-ready', '1');
}
const c = (page, fn, arg) => page.evaluate(fn, arg);
const next = (page) => c(page, async () => {
  const B = await import('./js/bar.js');
  const { RECIPE } = await import('./js/data.js');
  const z = window.__banco;
  return B.nextStep(RECIPE[z.ev.orders[z.ev.i].recipe], z.bar);
});

/** Follows the guide with the real buttons; the pour is held on the game clock. */
async function makeGuided(page) {
  await c(page, () => window.__banco.freeze());
  for (let i = 0; i < 40; i++) {
    const s = await next(page);
    if (s.kind === 'serve') return;
    if (s.kind === 'glass') await page.locator(`[data-act="glass"][data-id="${s.id}"]`).click();
    else if (s.kind === 'ice') await page.locator('[data-act="ice"]').click();
    else if (s.kind === 'tool') await page.locator(`[data-act="tool"][data-id="${s.id}"]`).click();
    else if (s.kind === 'work' || s.kind === 'strain' || s.kind === 'garnish') {
      const hand = await c(page, () => window.__banco.bar.hand);
      if (hand) { await page.locator(`.hits [data-id="${hand}"]`).click(); await expect(page.locator('.hint')).not.toContainText('Rimetti'); }
      if (s.kind === 'work') await c(page, () => window.__banco.hold(3000));
      else if (s.kind === 'strain') await page.locator('[data-act="strain"]').click();
      else await page.locator(`[data-act="garnish"][data-id="${s.id}"]`).click();
    }
    else if (s.kind === 'bottle') {
      if ((await c(page, () => window.__banco.bar.hand)) !== s.id) await page.locator(`.hits [data-id="${s.id}"]`).click();
      await c(page, async ([id, cl]) => {
        const { BOTTLE } = await import('./js/data.js');
        const z = window.__banco, have = (z.bar.inTool[id] || 0) + (z.bar.inGlass[id] || 0);
        z.hold(((cl - have) / BOTTLE[id].rate) * 1000);
      }, [s.id, s.cl]);
    }
  }
}

test.describe('Dietro il Banco', () => {
  test('the first evening is the Italian aperitivo, guided, and a drink can be made by hand', async ({ page }) => {
    const errors = collectErrors(page);
    await open(page);
    await page.locator('[data-act="levels"]').click();
    await expect(page.locator('.level').first()).toContainText('Aperitivo italiano');
    await expect(page.locator('.level:disabled')).toHaveCount(4);
    await page.locator('[data-act="start"][data-id="1"]').click();
    await expect(page.locator('.hits button')).toHaveCount(13);
    await expect(page.locator('.hint')).toContainText('bicchiere');
    await makeGuided(page);
    await page.locator('[data-act="serve"]').click();
    await expect(page.locator('.card .big')).toContainText('100');
    await expect(page.locator('.card .st')).toHaveText('★★★');
    expect(errors).toEqual([]);
  });

  test('holding the big button pours for as long as it is held', async ({ page }) => {
    await open(page);
    await c(page, () => window.__banco.start(1));
    await page.locator('[data-act="glass"][data-id="tumbler-basso"]').click();
    await page.locator('[data-act="tool"][data-id="glass"]').click();
    await page.locator('.hits [data-id="bitter"]').click();
    const box = await page.locator('.act').boundingBox();
    await page.mouse.move(box.x + 30, box.y + box.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(700);
    await page.mouse.up();
    const got = await c(page, () => window.__banco.bar.inGlass.bitter || 0);
    expect(got).toBeGreaterThan(0.8);
    expect(got).toBeLessThan(4);
    await page.waitForTimeout(300);
    expect(await c(page, () => window.__banco.bar.inGlass.bitter)).toBe(got);
  });

  test('mistakes show in the verdict', async ({ page }) => {
    await open(page);
    await c(page, () => { const z = window.__banco; z.freeze(); z.start(1); });
    await page.locator('[data-act="glass"][data-id="flute"]').click();
    await page.locator('[data-act="tool"][data-id="glass"]').click();
    await page.locator('.hits [data-id="vodka"]').click();
    await c(page, () => window.__banco.hold(1500));
    await page.locator('[data-act="serve"]').click();
    await expect(page.locator('.card ul')).toContainText('Bicchiere sbagliato');
    await expect(page.locator('.card ul')).toContainText('Vodka');
  });

  test('a whole evening passed opens the next one and is saved', async ({ page }) => {
    const errors = collectErrors(page);
    await open(page);
    await c(page, () => window.__banco.start(1));
    for (let i = 0; i < 6; i++) {
      await c(page, () => window.__banco.perfect());
      await page.locator('[data-act="serve"]').click();
      await page.locator(i < 5 ? '[data-act="next"]' : '[data-act="close"]').click();
    }
    await expect(page.locator('.card h2')).toHaveText('Serata riuscita!');
    await expect(page.locator('.card')).toContainText('Il mixing glass');
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-ready', '1');
    await page.locator('[data-act="levels"]').click();
    await expect(page.locator('[data-act="start"][data-id="2"]')).toBeEnabled();
    expect(errors).toEqual([]);
  });

  test('a shaken drink: shake by holding, strain, the bubbles go in the glass', async ({ page }) => {
    await open(page);
    await c(page, () => {
      const z = window.__banco;
      z.save.unlocked = 5;
      z.start(5);
      z.ev.orders[0].recipe = 'french-75';
    });
    await c(page, () => window.__banco.freeze());
    await makeGuided(page);
    await page.locator('[data-act="serve"]').click();
    await expect(page.locator('.card .big')).toContainText('100');
  });

  test('from the fourth evening customers do not wait forever', async ({ page }) => {
    await open(page);
    await c(page, () => { const z = window.__banco; z.save.unlocked = 4; z.start(4); z.freeze(); z.wait(101000); });
    await expect(page.locator('.card ul')).toContainText('stancato');
  });

  test('fits a small phone and works in English', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await page.addInitScript(() => localStorage.setItem('lang', 'en'));
    await page.goto(APP);
    await expect(page.locator('html')).toHaveAttribute('data-ready', '1');
    await expect(page.locator('h1')).toHaveText('Behind the Bar');
    await c(page, () => window.__banco.start(1));
    for (const sel of ['.ticket', '.stage', '[data-act="glass"] >> nth=0', '[data-act="tool"] >> nth=2', '.act', '[data-act="serve"]']) await expect(page.locator(sel)).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  });

  test('works offline after the first visit', async ({ page, context }) => {
    await open(page);
    await page.evaluate(() => navigator.serviceWorker.ready);
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
    await context.setOffline(true);
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-ready', '1');
    await page.locator('[data-act="levels"]').click();
    await page.locator('[data-act="start"][data-id="1"]').click();
    await expect(page.locator('.hits button')).toHaveCount(13);
    await context.setOffline(false);
  });
});
