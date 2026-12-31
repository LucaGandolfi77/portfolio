import { expect, test } from '@playwright/test';
import { lightGL } from './helpers/light-gl.mjs';

const APP = '/games/pinball-classic/';
const TABLES = [
  { id: 'orbital', name: 'Orbital Cadet', move: 'Overdrive', chip: 'Overdrive' },
  { id: 'clockwork', name: 'Clockwork Alchemist', move: 'Time Dilation', chip: 'Time Dilation' },
  { id: 'abyssal', name: 'Abyssal Pearl', move: 'Tide Surge', chip: 'Tide Surge' },
  { id: 'vinyl', name: 'Vinyl Rush', move: 'Scratch Burst', chip: 'Scratch Burst' }
];

test.describe.configure({ mode: 'serial' });
test.setTimeout(90_000);
test.use({ serviceWorkers: 'block' });

function isMobile(testInfo) {
  return testInfo.project.name.includes('mobile');
}

async function tapOrClick(locator, testInfo) {
  if (isMobile(testInfo)) await locator.tap();
  else await locator.click();
}

function collectErrors(page) {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() !== 'error') return;
    const text = message.text();
    if (/AudioContext was not allowed to start/i.test(text)) return;
    errors.push(text);
  });
  return errors;
}

async function openApp(page, options = {}) {
  await lightGL(page, 20);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(({ lang, theme }) => {
    try {
      localStorage.setItem('pf.lang', lang || 'en');
      localStorage.setItem('pf.theme', theme || 'dark');
    } catch (err) { /* ignore */ }
  }, { lang: options.lang || 'en', theme: options.theme || 'dark' });
  await page.goto(`${APP}index.html`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!window.__pinball, null, { timeout: 15000 });
}

async function waitPreview(page, tableId) {
  await page.waitForFunction((id) => {
    const renderer = window.__pinball && window.__pinball.previewRenderer();
    return Boolean(
      renderer && renderer.root && renderer.table && renderer.table.id === id &&
      document.getElementById('previewLoading').hidden && document.getElementById('previewFallback').hidden === true
    );
  }, tableId, { timeout: 25000 });
}

async function waitGame(page, tableId) {
  await page.waitForFunction((id) => {
    const api = window.__pinball;
    const renderer = api && api.renderer();
    const state = api && api.getState();
    return Boolean(
      renderer && renderer.root && renderer.table && renderer.table.id === id &&
      state && state.view === 'game' && document.getElementById('gameLoading').hidden
    );
  }, tableId, { timeout: 25000 });
}

async function startManualGame(page, tableId) {
  await page.evaluate((id) => {
    const api = window.__pinball;
    api.setManual(true);
    return api.startGame(id);
  }, tableId);
  await waitGame(page, tableId);
}

async function finishGame(page, score) {
  await page.evaluate((value) => {
    const api = window.__pinball;
    const session = api.getSession();
    session.score = value;
    session.ballsLeft = 1;
    session.ballSaveUsed = true;
    session.ballSaveUntil = 0;
    session.captures = {};
    session.physics.timeScale = 1;
    session.physics.balls = session.physics.balls.filter((ball) => ball.active);
    const ball = session.physics.balls[0];
    if (ball) {
      ball.active = true;
      ball.inLane = false;
      ball.capturedBy = null;
      ball.x = 50;
      ball.y = 174;
      ball.vx = 0;
      ball.vy = 200;
    }
    api.tick(1 / 60, false);
  }, score);
  await expect(page.locator('#gameOverModal')).toBeVisible();
}

test('select view: Blender previews, glass, theme, language and local assets', async ({ page }, testInfo) => {
  const errors = collectErrors(page);
  const external = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (url.origin !== 'http://127.0.0.1:4173') external.push(request.url());
  });
  await openApp(page);
  await waitPreview(page, 'orbital');

  await expect(page.locator('.pf-shell__title')).toHaveText('Pinball Classic 3D');
  await expect(page.locator('h1')).toHaveCount(1);
  await expect(page.locator('h1')).toHaveText('Pinball Classic 3D');
  await expect(page.locator('#heroTitle')).toHaveText('Choose your table');
  await expect(page.locator('#tableName')).toHaveText('Orbital Cadet');
  await expect(page.locator('#tableMoveName')).toHaveText('Overdrive');
  await expect(page.locator('#tableMissions li')).toHaveCount(3);
  await expect(page.locator('#previewLoading')).toBeHidden();
  await expect(page.locator('#previewFallback')).toBeHidden();
  await expect(page.locator('#tableList .pc-table-card')).toHaveCount(4);
  await expect(page.locator('[data-i18n="heroChip3"]')).toHaveText('4 tables · offline PWA');

  const initial = await page.evaluate(() => {
    const api = window.__pinball;
    const renderer = api.previewRenderer();
    const canvas = document.getElementById('previewCanvas');
    const rect = canvas.getBoundingClientRect();
    const glass = getComputedStyle(document.querySelector('.pc-hero'));
    const manifest = document.querySelector('link[rel="manifest"]');
    return {
      root: Boolean(renderer && renderer.root),
      table: renderer.table.id,
      triangles: renderer.renderer.info.render.triangles,
      canvas: { w: rect.width, h: rect.height, cw: canvas.width, ch: canvas.height },
      backdrop: glass.backdropFilter || glass.webkitBackdropFilter || '',
      radius: parseFloat(glass.borderRadius),
      manifest: manifest ? manifest.getAttribute('href') : '',
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      cards: Array.from(document.querySelectorAll('.pc-table-card img')).map((img) => ({
        ok: img.complete && img.naturalWidth > 0, src: img.getAttribute('src')
      })),
      theme: document.documentElement.dataset.theme,
      bodyBg: getComputedStyle(document.body).backgroundColor,
      viewport: document.querySelector('meta[name="viewport"]').content,
      h1Count: document.querySelectorAll('h1').length
    };
  });
  expect(initial.root).toBe(true);
  expect(initial.table).toBe('orbital');
  expect(initial.triangles).toBeGreaterThan(500);
  expect(initial.canvas.w).toBeGreaterThan(120);
  expect(initial.canvas.h).toBeGreaterThan(120);
  expect(initial.canvas.cw).toBeGreaterThan(120);
  expect(initial.backdrop).toContain('blur');
  expect(initial.radius).toBeGreaterThanOrEqual(20);
  expect(initial.manifest).toBe('./manifest.webmanifest');
  expect(initial.overflow).toBeLessThanOrEqual(1);
  expect(initial.cards).toEqual([
    { ok: true, src: 'assets/orbital.webp' },
    { ok: true, src: 'assets/clockwork.webp' },
    { ok: true, src: 'assets/abyssal.webp' },
    { ok: true, src: 'assets/vinyl.webp' }
  ]);
  expect(initial.theme).toBe('dark');
  expect(initial.bodyBg).toBe('rgb(6, 8, 24)');
  expect(initial.viewport).not.toContain('user-scalable=no');
  expect(initial.viewport).not.toContain('maximum-scale=1');

  // Every table card swaps the 3D model, info panel and preview.
  for (let index = 0; index < TABLES.length; index += 1) {
    const table = TABLES[index];
    await page.locator('.pc-table-card').nth(index).click();
    await expect(page.locator('.pc-table-card').nth(index)).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#tableName')).toHaveText(table.name);
    await expect(page.locator('#tableMoveName')).toHaveText(table.move);
    await expect(page.locator('#tableTagline')).not.toBeEmpty();
    await expect(page.locator('#tableBadge')).toBeHidden();
    await waitPreview(page, table.id);
    const info = await page.evaluate(() => {
      const renderer = window.__pinball.previewRenderer();
      return {
        table: renderer.table.id,
        triangles: renderer.renderer.info.render.triangles,
        nodes: Array.from(renderer.nodes.keys()),
        move: document.getElementById('tableMoveName').textContent,
        missions: document.querySelectorAll('#tableMissions li').length
      };
    });
    expect(info.table).toBe(table.id);
    expect(info.triangles).toBeGreaterThan(500);
    expect(info.nodes).toEqual(expect.arrayContaining(['FlipperL', 'FlipperR', 'Bumper_0', 'Target_0', 'Spinner', 'Centerpiece']));
    expect(info.move).toBe(table.move);
    expect(info.missions).toBe(3);
  }

  // Theme via Project Shell.
  await page.locator('.pf-shell__menu-btn').click();
  await page.locator('[data-theme-select]').selectOption('light');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe('rgb(232, 237, 255)');
  await page.locator('[data-theme-select]').selectOption('dark');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe('rgb(6, 8, 24)');

  // Language via Project Shell updates static and dynamic content.
  await page.locator('[data-lang-select]').selectOption('it');
  await expect(page.locator('html')).toHaveAttribute('lang', 'it');
  await expect(page.locator('#heroTitle')).toHaveText('Scegli il tuo tavolo');
  await expect(page.locator('#playBtn span')).toHaveText('Gioca');
  await expect(page.locator('#rulesBtn span')).toHaveText('Come si gioca');
  await expect(page.locator('#tableFamily')).toHaveText('Tavolo Blender 3D');
  await expect(page.locator('#tableTagline')).toContainText('Ritmo');
  await expect(page.locator('.pc-table-card').nth(0)).toContainText('Record');
  await expect(page.locator('[data-i18n="heroChip3"]')).toHaveText('4 tavoli · PWA offline');
  await page.locator('[data-lang-select]').selectOption('en');
  await expect(page.locator('#heroTitle')).toHaveText('Choose your table');
  await expect(page.locator('#tableFamily')).toHaveText('Blender 3D Table');

  // Rules modal from the select view.
  await page.locator('#rulesBtn').click();
  await expect(page.locator('#rulesModal')).toBeVisible();
  await expect(page.locator('#rulesTitle')).toHaveText('Vinyl Rush');
  await expect(page.locator('#rulesBody .pc-rules__section')).toHaveCount(4);
  await expect(page.locator('#rulesBody .pc-rules__section').nth(2).locator('li')).toHaveCount(3);
  await page.keyboard.press('Escape');
  await expect(page.locator('#rulesModal')).toBeHidden();

  // Responsive grid + no horizontal overflow.
  const layout = await page.evaluate(() => {
    const grid = getComputedStyle(document.querySelector('.pc-tables')).gridTemplateColumns.split(' ').filter(Boolean);
    return {
      columns: grid.length,
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
    };
  });
  expect(layout.columns).toBe(isMobile(testInfo) ? 2 : 4);
  expect(layout.overflow).toBeLessThanOrEqual(1);
  expect(external, external.join('\n')).toEqual([]);
  expect(errors).toEqual([]);
});

test('gameplay: keyboard launch, flippers, signature move, pause, settings and rules', async ({ page }) => {
  const errors = collectErrors(page);
  await openApp(page);
  await waitPreview(page, 'orbital');

  await page.locator('#playBtn').click();
  await waitGame(page, 'orbital');
  await expect(page.locator('#selectView')).toBeHidden();
  await expect(page.locator('#gameView')).toBeVisible();
  await expect(page.locator('#hudScore')).toHaveText('0');
  await expect(page.locator('#hudMultiplier')).toHaveText('×1');
  await expect(page.locator('#hudBalls')).toHaveText('●●●');
  await expect(page.locator('#tableBadge')).toHaveText('Orbital Cadet');
  await expect(page.locator('#launchBtn')).toBeEnabled();
  await expect(page.locator('#moveBtn')).toBeDisabled();

  // Hold Space to charge, release to launch.
  await page.keyboard.down('Space');
  await expect(page.locator('#launchBtn')).toHaveClass(/is-charging/);
  await page.waitForTimeout(350);
  await page.keyboard.up('Space');
  // The real frame loop disables Launch once the ball has left the lane.
  await expect(page.locator('#launchBtn')).toBeDisabled({ timeout: 10000 });
  // From here on advance frames deterministically (no software-GL waits).
  const afterLaunch = await page.evaluate(() => {
    const api = window.__pinball;
    api.setManual(true);
    for (let i = 0; i < 70; i += 1) api.tick(1 / 60, false);
    const session = api.getSession();
    return {
      launches: session.launches,
      skillShots: session.stats.skillShots,
      inLane: session.physics.balls.some((ball) => ball.inLane && ball.active),
      score: session.score,
      ballSaveHidden: document.getElementById('hudBallSave').hidden,
      hudScore: document.getElementById('hudScore').textContent
    };
  });
  expect(afterLaunch.launches).toBe(1);
  expect(afterLaunch.skillShots).toBeGreaterThanOrEqual(1);
  expect(afterLaunch.inLane).toBe(false);
  expect(afterLaunch.score).toBeGreaterThan(0);
  expect(afterLaunch.ballSaveHidden).toBe(false);
  expect(afterLaunch.hudScore).toBe(afterLaunch.score.toLocaleString('en-US'));

  // Flippers respond to arrow keys and touch buttons.
  const tick = (count) => page.evaluate((frames) => {
    for (let i = 0; i < frames; i += 1) window.__pinball.tick(1 / 60, false);
  }, count);
  await page.keyboard.down('ArrowLeft');
  await tick(4);
  expect(await page.evaluate(() => window.__pinball.getSession().physics.flippers.left.angle)).toBeLessThan(-0.2);
  await page.keyboard.up('ArrowLeft');
  await tick(6);
  expect(await page.evaluate(() => window.__pinball.getSession().physics.flippers.left.angle)).toBeGreaterThan(0.3);
  await page.keyboard.down('ArrowRight');
  await tick(4);
  expect(await page.evaluate(() => window.__pinball.getSession().physics.flippers.right.angle)).toBeGreaterThan(Math.PI - 0.1);
  await page.keyboard.up('ArrowRight');
  await tick(6);
  await page.locator('#flipL').dispatchEvent('pointerdown', { pointerId: 1, pointerType: 'touch', isPrimary: true });
  await expect(page.locator('#flipL')).toHaveClass(/is-down/);
  await tick(4);
  expect(await page.evaluate(() => window.__pinball.getSession().physics.flippers.left.angle)).toBeLessThan(-0.2);
  await page.locator('#flipL').dispatchEvent('pointerup', { pointerId: 1, pointerType: 'touch', isPrimary: true });
  await expect(page.locator('#flipL')).not.toHaveClass(/is-down/);

  // Charge the signature move and trigger Overdrive through the dock button.
  await page.evaluate(() => {
    const api = window.__pinball;
    const session = api.getSession();
    session.moveCharge = 5;
    api.tick(1 / 60, false);
  });
  await expect(page.locator('#moveBtn')).toBeEnabled();
  await expect(page.locator('#moveBtn')).toHaveClass(/is-ready/);
  await page.locator('#moveBtn').click();
  await page.evaluate(() => window.__pinball.tick(1 / 60, false));
  await expect(page.locator('#moveBtn')).toHaveClass(/is-active/);
  await expect(page.locator('#banner')).toContainText('OVERDRIVE');
  await expect(page.locator('#hudWidget')).toContainText('Overdrive');
  const overdrive = await page.evaluate(() => {
    const session = window.__pinball.getSession();
    return { used: session.movesUsed, until: session.modes.overdriveUntil, elapsed: session.elapsed };
  });
  expect(overdrive.used).toBe(1);
  expect(overdrive.until).toBeGreaterThan(overdrive.elapsed);

  // Audio toggle persists.
  await expect(page.locator('#soundBtn')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#soundBtn').click();
  await expect(page.locator('#soundBtn')).toHaveAttribute('aria-pressed', 'false');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('pf.pinball-classic.prefs')).sound)).toBe(false);
  await page.locator('#soundBtn').click();
  await expect(page.locator('#soundBtn')).toHaveAttribute('aria-pressed', 'true');

  // Pause with keyboard, change settings, resume.
  await page.keyboard.press('p');
  await expect(page.locator('#pauseModal')).toBeVisible();
  await expect(page.locator('#pauseTitle')).toHaveText('Paused');
  expect(await page.evaluate(() => window.__pinball.getSession().state)).toBe('paused');
  const pausedElapsed = await page.evaluate(() => window.__pinball.getSession().elapsed);
  await page.waitForTimeout(200);
  expect(await page.evaluate(() => window.__pinball.getSession().elapsed)).toBe(pausedElapsed);
  await page.locator('#qualitySelect').selectOption('low');
  await page.locator('#cameraSelect').selectOption('close');
  await page.locator('label[for="soundCheck"]').click();
  await page.locator('label[for="motionCheck"]').click();
  await expect(page.locator('#soundCheck')).not.toBeChecked();
  await expect(page.locator('#motionCheck')).toBeChecked();
  await page.locator('#resumeBtn').click();
  await expect(page.locator('#pauseModal')).toBeHidden();
  expect(await page.evaluate(() => window.__pinball.getSession().state)).toBe('playing');
  await expect(page.locator('#soundBtn')).toHaveAttribute('aria-pressed', 'false');
  const settings = await page.evaluate(() => {
    const api = window.__pinball;
    const renderer = api.renderer();
    return {
      prefs: api.getState().prefs,
      stored: JSON.parse(localStorage.getItem('pf.pinball-classic.prefs')),
      quality: renderer.quality,
      camera: renderer.cameraMode,
      reduced: renderer.reducedMotion,
      reducedClass: document.documentElement.classList.contains('reduce-motion')
    };
  });
  expect(settings.prefs).toEqual({ quality: 'low', camera: 'close', sound: false, reducedMotion: true });
  expect(settings.stored).toEqual(settings.prefs);
  expect(settings.quality).toBe('low');
  expect(settings.camera).toBe('close');
  expect(settings.reduced).toBe(true);
  expect(settings.reducedClass).toBe(true);

  // Rules from inside the game pauses and Escape resumes.
  await page.locator('#gameRulesBtn').click();
  await expect(page.locator('#rulesModal')).toBeVisible();
  await expect(page.locator('#rulesTitle')).toHaveText('Orbital Cadet');
  await expect(page.locator('#rulesBody')).toContainText('Overdrive');
  expect(await page.evaluate(() => window.__pinball.getSession().state)).toBe('paused');
  await page.keyboard.press('Escape');
  await expect(page.locator('#rulesModal')).toBeHidden();
  expect(await page.evaluate(() => window.__pinball.getSession().state)).toBe('playing');

  // Pause + Change table returns to the selection preserving settings on reload.
  await page.locator('#pauseBtn').click();
  await expect(page.locator('#pauseModal')).toBeVisible();
  await page.locator('#pauseChangeTable').click();
  await expect(page.locator('#selectView')).toBeVisible();
  await expect(page.locator('#gameView')).toBeHidden();
  await waitPreview(page, 'orbital');
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!window.__pinball);
  await waitPreview(page, 'orbital');
  const reloadedPrefs = await page.evaluate(() => window.__pinball.getState().prefs);
  expect(reloadedPrefs).toEqual({ quality: 'low', camera: 'close', sound: false, reducedMotion: true });
  await expect(page.locator('#soundBtn')).toHaveAttribute('aria-pressed', 'false');
  expect(errors).toEqual([]);
});

test('all four tables load their Blender model and fire their signature move', async ({ page }) => {
  const errors = collectErrors(page);
  await openApp(page);
  await waitPreview(page, 'orbital');

  for (const table of TABLES) {
    await startManualGame(page, table.id);
    const model = await page.evaluate(() => {
      const api = window.__pinball;
      const renderer = api.renderer();
      const canvas = document.getElementById('gameCanvas');
      const rect = canvas.getBoundingClientRect();
      const nodes = Array.from(renderer.nodes.keys());
      return {
        table: renderer.table.id,
        triangles: renderer.renderer.info.render.triangles,
        hasFlippers: nodes.includes('FlipperL') && nodes.includes('FlipperR'),
        hasCenterpiece: nodes.includes('Centerpiece'),
        badge: document.getElementById('tableBadge').textContent,
        hudWidget: document.getElementById('hudWidget').textContent,
        canvas: { w: rect.width, h: rect.height, cw: canvas.width, ch: canvas.height },
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
      };
    });
    expect(model.table).toBe(table.id);
    expect(model.triangles).toBeGreaterThan(500);
    expect(model.hasFlippers).toBe(true);
    expect(model.hasCenterpiece).toBe(true);
    expect(model.badge).toContain(table.name);
    expect(model.canvas.w).toBeGreaterThan(150);
    expect(model.canvas.h).toBeGreaterThan(200);
    expect(model.overflow).toBeLessThanOrEqual(1);

    await page.evaluate(() => {
      const api = window.__pinball;
      const session = api.getSession();
      session.moveCharge = 5;
      api.tick(1 / 60, false);
    });
    await expect(page.locator('#moveBtn')).toBeEnabled();
    await page.locator('#moveBtn').click();
    await page.evaluate(() => window.__pinball.tick(1 / 60, false));
    const moved = await page.evaluate((id) => {
      const session = window.__pinball.getSession();
      const modeKey = { orbital: 'overdriveUntil', clockwork: 'timeDilationUntil', abyssal: 'surgeUntil', vinyl: 'scratchUntil' }[id];
      return {
        used: session.movesUsed,
        active: session.modes[modeKey] > session.elapsed,
        charge: session.moveCharge,
        multiplier: session.multiplier,
        title: document.getElementById('moveBtn').getAttribute('title'),
        banner: document.getElementById('banner').textContent,
        widget: document.getElementById('hudWidget').textContent
      };
    }, table.id);
    expect(moved.used).toBe(1);
    expect(moved.active).toBe(true);
    expect(moved.charge).toBe(0);
    expect(moved.banner.trim().length).toBeGreaterThan(0);
    expect(moved.widget).toContain(table.chip);
    if (table.id === 'vinyl') expect(moved.multiplier).toBe(2);
    await expect(page.locator('#moveBtn')).toHaveClass(/is-active/);

    // Each table exposes its own rules in the in-game modal.
    await page.locator('#gameRulesBtn').click();
    await expect(page.locator('#rulesModal')).toBeVisible();
    await expect(page.locator('#rulesTitle')).toHaveText(table.name);
    await expect(page.locator('#rulesBody')).toContainText(table.move);
    await page.keyboard.press('Escape');
    await expect(page.locator('#rulesModal')).toBeHidden();
  }
  await page.locator('#pauseBtn').click();
  await page.locator('#pauseChangeTable').click();
  await expect(page.locator('#selectView')).toBeVisible();
  expect(errors).toEqual([]);
});

test('game over, local records, top five, missions and Grand Circuit', async ({ page }) => {
  const errors = collectErrors(page);
  await openApp(page);
  await waitPreview(page, 'orbital');

  await startManualGame(page, 'orbital');
  await page.evaluate(() => {
    const session = window.__pinball.getSession();
    session.missions[0].done = true;
  });
  await finishGame(page, 12345);
  await expect(page.locator('#gameOverTitle')).toHaveText('Game Over');
  await expect(page.locator('#gameOverEyebrow')).toHaveText('Orbital Cadet');
  await expect(page.locator('#finalScore')).toHaveText('12,345');
  await expect(page.locator('#newRecordBadge')).toBeVisible();
  await expect(page.locator('#gameOverMissions li.is-done')).toHaveCount(1);
  let profile = await page.evaluate(() => JSON.parse(localStorage.getItem('pf.pinball-classic.profile')));
  expect(profile.tables.orbital.best).toBe(12345);
  expect(profile.tables.orbital.plays).toBe(1);
  expect(profile.tables.orbital.top).toEqual([12345]);
  expect(profile.tables.orbital.missions['orbital-cdt']).toBe(true);

  // Play again: lower score is kept in the top five, not marked as record.
  await page.locator('#playAgainBtn').click();
  await expect(page.locator('#gameOverModal')).toBeHidden();
  await waitGame(page, 'orbital');
  await expect(page.locator('#hudScore')).toHaveText('0');
  await finishGame(page, 8000);
  await expect(page.locator('#newRecordBadge')).toBeHidden();
  await expect(page.locator('#finalScore')).toHaveText('8,000');
  await page.locator('#playAgainBtn').click();
  await waitGame(page, 'orbital');
  for (const score of [100, 9000, 7000, 6000, 500]) {
    await finishGame(page, score);
    await page.locator('#playAgainBtn').click();
    await expect(page.locator('#gameOverModal')).toBeHidden();
    await waitGame(page, 'orbital');
  }
  await finishGame(page, 400);
  profile = await page.evaluate(() => JSON.parse(localStorage.getItem('pf.pinball-classic.profile')));
  expect(profile.tables.orbital.best).toBe(12345);
  expect(profile.tables.orbital.plays).toBe(8);
  expect(profile.tables.orbital.top).toEqual([12345, 9000, 8000, 7000, 6000]);
  await page.locator('#gameOverTablesBtn').click();
  await expect(page.locator('#selectView')).toBeVisible();
  await waitPreview(page, 'orbital');
  await expect(page.locator('.pc-table-card').nth(0)).toContainText('12,345');

  // Grand Circuit: four tables, cumulative score.
  await page.locator('#circuitBtn').click();
  await expect(page.locator('#circuitModal')).toBeVisible();
  await expect(page.locator('#circuitList div')).toHaveCount(4);
  for (const table of TABLES) await expect(page.locator('#circuitList')).toContainText(table.name);
  await page.locator('#circuitStartBtn').click();
  await expect(page.locator('#circuitModal')).toBeHidden();
  await waitGame(page, 'orbital');
  await expect(page.locator('#tableBadge')).toHaveText('Table 1/4 · Orbital Cadet');
  await finishGame(page, 1000);
  await expect(page.locator('#gameOverEyebrow')).toContainText('Table 1/4');
  await expect(page.locator('#gameOverEyebrow')).toContainText('Circuit total: 1,000');
  await expect(page.locator('#playAgainBtn span')).toHaveText('Next table');
  await page.locator('#playAgainBtn').click();
  await waitGame(page, 'clockwork');
  await expect(page.locator('#tableBadge')).toHaveText('Table 2/4 · Clockwork Alchemist');
  await finishGame(page, 2000);
  await expect(page.locator('#gameOverEyebrow')).toContainText('Table 2/4');
  await page.locator('#playAgainBtn').click();
  await waitGame(page, 'abyssal');
  await expect(page.locator('#tableBadge')).toHaveText('Table 3/4 · Abyssal Pearl');
  await finishGame(page, 3000);
  await expect(page.locator('#gameOverEyebrow')).toContainText('Circuit total: 6,000');
  await page.locator('#playAgainBtn').click();
  await waitGame(page, 'vinyl');
  await expect(page.locator('#tableBadge')).toHaveText('Table 4/4 · Vinyl Rush');
  await finishGame(page, 4000);
  await expect(page.locator('#gameOverTitle')).toHaveText('Circuit complete!');
  await expect(page.locator('#gameOverEyebrow')).toHaveText('Circuit total');
  await expect(page.locator('#finalScore')).toHaveText('10,000');
  await expect(page.locator('#playAgainBtn span')).toHaveText('Play again');
  profile = await page.evaluate(() => JSON.parse(localStorage.getItem('pf.pinball-classic.profile')));
  expect(profile.circuitBest).toBe(10000);
  expect(profile.circuits).toBe(1);
  expect(profile.tables.clockwork.best).toBe(2000);
  expect(profile.tables.abyssal.best).toBe(3000);
  expect(profile.tables.vinyl.best).toBe(4000);
  expect(profile.tables.orbital.best).toBe(12345);
  const state = await page.evaluate(() => window.__pinball.getState());
  expect(state.circuit).toBeNull();
  await page.locator('#gameOverTablesBtn').click();
  await expect(page.locator('#selectView')).toBeVisible();
  await expect(page.locator('#tableName')).toHaveText('Vinyl Rush');
  await expect(page.locator('.pc-table-card').nth(3)).toHaveAttribute('aria-pressed', 'true');
  await waitPreview(page, 'vinyl');
  expect(errors).toEqual([]);
});

test('responsive touch dock, tap launch, flippers and pause', async ({ page }, testInfo) => {
  const errors = collectErrors(page);
  await openApp(page);
  await waitPreview(page, 'orbital');

  if (isMobile(testInfo)) {
    const selectLayout = await page.evaluate(() => ({
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      cols: getComputedStyle(document.querySelector('.pc-tables')).gridTemplateColumns.split(' ').filter(Boolean).length,
      dockHidden: getComputedStyle(document.getElementById('nudgeBtn')).display === 'none'
    }));
    expect(selectLayout.overflow).toBeLessThanOrEqual(1);
    expect(selectLayout.cols).toBe(2);
    expect(selectLayout.dockHidden).toBe(true);
  }

  await tapOrClick(page.locator('#playBtn'), testInfo);
  await waitGame(page, 'orbital');
  await page.waitForTimeout(150);

  const metrics = await page.evaluate(() => {
    const rect = (node) => {
      const box = node.getBoundingClientRect();
      return { x: box.x, y: box.y, w: box.width, h: box.height, bottom: box.bottom, right: box.right };
    };
    const ids = ['flipL', 'flipR', 'launchBtn', 'moveBtn', 'pauseBtn'];
    return {
      vw: innerWidth,
      vh: innerHeight,
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      controls: Object.fromEntries(ids.map((id) => [id, rect(document.getElementById(id))])),
      stage: rect(document.getElementById('stageWrap')),
      hud: rect(document.querySelector('.pc-hud')),
      dock: rect(document.querySelector('.pc-dock'))
    };
  });
  expect(metrics.overflow).toBeLessThanOrEqual(1);
  for (const id of ['flipL', 'flipR', 'launchBtn', 'moveBtn', 'pauseBtn']) {
    const box = metrics.controls[id];
    expect(box.w, `${id} width`).toBeGreaterThan(30);
    expect(box.h, `${id} height`).toBeGreaterThanOrEqual(id === 'pauseBtn' ? 38 : 43);
    expect(box.x, `${id} left`).toBeGreaterThanOrEqual(0);
    expect(box.right, `${id} right`).toBeLessThanOrEqual(metrics.vw + 1);
  }
  expect(metrics.stage.h).toBeGreaterThan(180);
  expect(metrics.stage.bottom).toBeLessThanOrEqual(metrics.dock.y + 1);
  expect(metrics.dock.bottom).toBeLessThanOrEqual(metrics.vh + 1);
  expect(metrics.hud.bottom).toBeLessThanOrEqual(metrics.stage.y + 1);

  // Tap Launch: a tap is a quick press-release and still launches the ball.
  await tapOrClick(page.locator('#launchBtn'), testInfo);
  await expect.poll(() => page.evaluate(() => window.__pinball.getSession().launches), { timeout: 8000 }).toBe(1);
  const mobileTick = (count) => page.evaluate((frames) => {
    const api = window.__pinball;
    api.setManual(true);
    for (let i = 0; i < frames; i += 1) api.tick(1 / 60, false);
  }, count);
  await mobileTick(70);
  const mobileLaunch = await page.evaluate(() => {
    const session = window.__pinball.getSession();
    return { skillShots: session.stats.skillShots, score: session.score, inLane: session.physics.balls.some((ball) => ball.inLane && ball.active) };
  });
  expect(mobileLaunch.skillShots).toBeGreaterThanOrEqual(1);
  expect(mobileLaunch.score).toBeGreaterThan(0);
  expect(mobileLaunch.inLane).toBe(false);

  await page.locator('#flipL').dispatchEvent('pointerdown', { pointerId: 7, pointerType: 'touch', isPrimary: true });
  await expect(page.locator('#flipL')).toHaveClass(/is-down/);
  await mobileTick(4);
  expect(await page.evaluate(() => window.__pinball.getSession().physics.flippers.left.angle)).toBeLessThan(-0.2);
  await page.locator('#flipL').dispatchEvent('pointerup', { pointerId: 7, pointerType: 'touch', isPrimary: true });
  await mobileTick(6);
  await page.locator('#flipR').dispatchEvent('pointerdown', { pointerId: 8, pointerType: 'touch', isPrimary: true });
  await mobileTick(4);
  expect(await page.evaluate(() => window.__pinball.getSession().physics.flippers.right.angle)).toBeGreaterThan(Math.PI - 0.1);
  await page.locator('#flipR').dispatchEvent('pointerup', { pointerId: 8, pointerType: 'touch', isPrimary: true });

  await tapOrClick(page.locator('#pauseBtn'), testInfo);
  await expect(page.locator('#pauseModal')).toBeVisible();
  await expect(page.locator('#resumeBtn')).toBeVisible();
  const resumeHeight = await page.locator('#resumeBtn').evaluate((node) => node.getBoundingClientRect().height);
  expect(resumeHeight).toBeGreaterThanOrEqual(44);
  await tapOrClick(page.locator('#resumeBtn'), testInfo);
  await expect(page.locator('#pauseModal')).toBeHidden();
  expect(await page.evaluate(() => window.__pinball.getSession().state)).toBe('playing');
  expect(errors).toEqual([]);
});

test('WebGL fallback keeps the HUD playable without a 3D cabinet', async ({ browser }) => {
  const context = await browser.newContext({ serviceWorkers: 'block' });
  const page = await context.newPage();
  const errors = collectErrors(page);
  await page.addInitScript(() => {
    try {
      localStorage.setItem('pf.lang', 'en');
      localStorage.setItem('pf.theme', 'dark');
    } catch (err) { /* ignore */ }
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function patched(type, ...args) {
      if (type === 'webgl' || type === 'webgl2' || type === 'experimental-webgl') return null;
      return original.call(this, type, ...args);
    };
  });
  await page.goto(`${APP}index.html`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!window.__pinball, null, { timeout: 15000 });
  await expect(page.locator('#previewFallback')).toBeVisible();
  await expect(page.locator('#previewLoading')).toBeHidden();
  await expect(page.locator('#tableList .pc-table-card')).toHaveCount(4);
  expect(await page.evaluate(() => window.__pinball.previewRenderer())).toBeNull();

  await page.locator('#playBtn').click();
  await expect(page.locator('#gameView')).toBeVisible();
  await expect(page.locator('#gameFallback')).toBeVisible();
  await expect(page.locator('#gameLoading')).toBeHidden();
  await expect(page.locator('#gameFallback')).toContainText('WebGL 2 is not available');
  await expect(page.locator('#tableBadge')).toHaveText('Orbital Cadet');
  expect(await page.evaluate(() => window.__pinball.getState().session.state)).toBe('playing');

  await page.keyboard.down('Space');
  await page.waitForTimeout(300);
  await page.keyboard.up('Space');
  await expect.poll(() => page.evaluate(() => window.__pinball.getSession().launches), { timeout: 5000 }).toBe(1);
  await expect.poll(() => page.evaluate(() => window.__pinball.getSession().score), { timeout: 8000 }).toBeGreaterThan(0);
  await expect(page.locator('#hudScore')).not.toHaveText('0');
  expect(errors).toEqual([]);
  await context.close();
});

test.describe('offline', () => {
  test.use({ serviceWorkers: 'allow' });

  test('service worker precaches models, assets, modules and vendor files for offline play', async ({ page, context }, testInfo) => {
    const errors = collectErrors(page);
    await openApp(page);
    await waitPreview(page, 'orbital');
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 20000 });

    const cached = await page.evaluate(async () => {
      const keys = await caches.keys();
      const entry = keys.find((key) => key.startsWith('pinball--'));
      if (!entry) return { entry: null, urls: [] };
      const cache = await caches.open(entry);
      const requests = await cache.keys();
      return { entry, urls: requests.map((request) => new URL(request.url).pathname) };
    });
    expect(cached.entry).toMatch(/^pinball--\d+\.\d+\.\d+--/);
    expect(cached.urls.length).toBeGreaterThanOrEqual(34);
    for (const needle of [
      '/games/pinball-classic/index.html',
      '/games/pinball-classic/js/app.js',
      '/games/pinball-classic/js/renderer3d.js',
      '/games/pinball-classic/js/rules.js',
      '/games/pinball-classic/models/orbital.glb',
      '/games/pinball-classic/models/clockwork.glb',
      '/games/pinball-classic/models/abyssal.glb',
      '/games/pinball-classic/models/vinyl.glb',
      '/games/pinball-classic/assets/orbital.webp',
      '/games/pinball-classic/assets/og.webp',
      '/games/pinball-classic/icons/icon-192.png',
      '/games/_vendor/three.module.js',
      '/games/_vendor/three-addons/GLTFLoader.js',
      '/projects/_shared/shell.js'
    ]) {
      expect(cached.urls, needle).toContain(needle);
    }
    expect(cached.urls.some((url) => url.endsWith('/projects/_shared/tokens.css'))).toBe(true);

    await context.setOffline(true);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => !!window.__pinball, null, { timeout: 15000 });
    await waitPreview(page, 'orbital');
    await expect(page.locator('.pc-table-card')).toHaveCount(4);
    await tapOrClick(page.locator('.pc-table-card').nth(2), testInfo);
    await waitPreview(page, 'abyssal');
    await tapOrClick(page.locator('#playBtn'), testInfo);
    await waitGame(page, 'abyssal');
    await tapOrClick(page.locator('#launchBtn'), testInfo);
    await expect.poll(() => page.evaluate(() => window.__pinball.getSession().launches), { timeout: 8000 }).toBe(1);
    const offlinePlay = await page.evaluate(() => {
      const api = window.__pinball;
      api.setManual(true);
      for (let i = 0; i < 70; i += 1) api.tick(1 / 60, false);
      return { score: api.getSession().score, skillShots: api.getSession().stats.skillShots };
    });
    expect(offlinePlay.skillShots).toBeGreaterThanOrEqual(1);
    expect(offlinePlay.score).toBeGreaterThan(0);
    await context.setOffline(false);
    expect(errors).toEqual([]);
  });
});
