import { expect, test } from '@playwright/test';

/* BOUNCER BLITZ 7 — difficulty is saved, the old single high score moves to
   NORMAL, and every level (plus overtime) starts without errors. */
const APP = '/games/bouncer-blitz/?debug';

test.use({
  video: 'off',
  launchOptions: { args: ['--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] }
});
test.setTimeout(120_000);

function collectErrors(page) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(`JS: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    if (/AudioContext encountered an error|WebGL|GPU stall/.test(m.text())) return;
    errors.push(`console: ${m.text()}`);
  });
  page.on('response', (r) => {
    if (r.url().includes('/games/bouncer-blitz/') && r.status() >= 400) errors.push(`${r.status()} ${r.url()}`);
  });
  return errors;
}

test('difficulty is saved and the old high score moves to NORMAL', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto(APP);
  await page.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('bouncer_blitz_high_score_v1', '4321');
  });
  await page.reload();
  await page.waitForFunction(() => window.__bb);

  await expect(page.locator('.diff-btn')).toHaveCount(6);
  await expect(page.locator('.diff-btn[data-diff="normal"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#start-high-score')).toHaveText(/4.?321/);

  await page.locator('.diff-btn[data-diff="brutal"]').click();
  await expect(page.locator('#diff-desc')).toContainText('HP x1.80');
  await page.reload();
  await page.waitForFunction(() => window.__bb);

  await expect(page.locator('.diff-btn[data-diff="brutal"]')).toHaveAttribute('aria-pressed', 'true');
  expect(await page.evaluate(() => window.__bb.difficultyId)).toBe('brutal');
  expect(await page.evaluate(() => window.__bb.records.normal.best)).toBe(4321);
  expect(errors).toEqual([]);
});

test('every level, the last boss and overtime start cleanly', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto(APP);
  await page.waitForFunction(() => window.__bb);
  await page.locator('#btn-play').click();

  // First wave of each of the 8 levels, the gala boss wave, then overtime.
  for (const wave of [1, 4, 7, 10, 13, 16, 19, 22, 24, 25, 28]) {
    await page.evaluate((w) => window.__bb.debugJumpToWave(w), wave);
    await page.waitForTimeout(700);
    const state = await page.evaluate(() => {
      const g = window.__bb;
      g.player.hp = g.player.maxHp; // keep the run alive while we jump around
      return {
        mode: g.mode,
        wave: g.wave,
        endless: g.levelInfo.endless,
        live: g.enemies.length + g.waveEnemiesRemaining,
        bad: g.enemies.filter((e) => !Number.isFinite(e.hp) || !Number.isFinite(e.x)).length,
      };
    });
    expect(state.mode, `wave ${wave}`).toBe('playing');
    expect(state.wave).toBe(wave);
    expect(state.endless).toBe(wave > 24);
    expect(state.live, `wave ${wave} has enemies`).toBeGreaterThan(0);
    expect(state.bad).toBe(0);
  }
  await expect(page.locator('#arsenal .arsenal-chip, #arsenal button').first()).toBeVisible();
  expect(errors).toEqual([]);
});
