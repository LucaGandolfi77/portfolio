import { test, expect } from '@playwright/test';

const APP = '/projects/opis-film/';

async function start(page) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('response', (r) => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });
  await page.goto(`${APP}?debug`);
  await page.locator('#start').click();
  await expect(page.locator('#title')).toBeHidden({ timeout: 25000 });
  return errors;
}

test('il film parte, avanza e mostra tutte le inquadrature nelle due lingue', async ({ page }) => {
  test.setTimeout(90000);
  const errors = await start(page);
  await expect.poll(() => page.evaluate(() => window.__opis.state.t)).toBeGreaterThan(0.5);
  await page.locator('#play').click();
  const report = await page.evaluate(() => {
    const { TL, state, jumpTo, render } = window.__opis;
    const sub = document.getElementById('sub');
    const missing = [];
    for (const shot of TL.shots) {
      jumpTo(shot.start + shot.dur / 2);
      render();
      for (const it of shot.items) for (const lang of ['it', 'en']) {
        state.subs = lang;
        jumpTo(shot.start + (it.from + it.to) / 2);
        render();
        if (sub.hidden || !sub.textContent.includes(it[lang])) missing.push(`${shot.start} ${lang}`);
      }
    }
    return { shots: TL.shots.length, scenes: new Set(TL.shots.map((s) => s.scene)).size, missing };
  });
  expect(report.scenes).toBe(16);
  expect(report.shots).toBeGreaterThan(80);
  expect(report.missing).toEqual([]);
  expect(errors).toEqual([]);
});

test('finale, ripresa della posizione e nessuno scorrimento laterale', async ({ page }) => {
  await start(page);
  await page.evaluate(() => { const o = window.__opis; o.jumpTo(o.TL.shots.at(-1).start + o.TL.shots.at(-1).dur - 0.6); });
  await expect(page.locator('#end')).toBeVisible({ timeout: 15000 });
  await page.locator('#restart').click();
  await expect(page.locator('#end')).toBeHidden();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  await expect.poll(() => page.evaluate(() => window.__opis.state.t), { timeout: 20000 }).toBeGreaterThan(3);
  await page.reload();
  await expect(page.locator('#start')).toContainText('Riprendi');
});

test('dopo la prima apertura si riapre senza rete', async ({ page, context }) => {
  await page.goto(APP);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await context.setOffline(true);
  await page.reload();
  await page.locator('#start').click();
  await expect(page.locator('#title')).toBeHidden({ timeout: 25000 });
  await context.setOffline(false);
});
