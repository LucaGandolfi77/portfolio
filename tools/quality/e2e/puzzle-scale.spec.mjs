import { expect, test } from '@playwright/test';

const APP = '/projects/puzzle-scale/';

test.describe.configure({ mode: 'serial', timeout: 60000 });

async function openApp(page) {
  await page.goto(APP);
  await page.waitForFunction(() => window.__puzzleScale && window.__puzzleScale.ready);
}

const getState = (page) => page.evaluate(() => window.__puzzleScale.getState());

async function clickCell(page, r, c) {
  await page.locator('#board').evaluate((el) => el.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' }));
  await page.waitForTimeout(35);
  const point = await page.evaluate(([row, col]) => window.__puzzleScale.getCellPoint(row, col), [r, c]);
  await page.mouse.click(point.x, point.y);
}

async function solvePattern(page, delay = 70) {
  const s = await getState(page);
  for (const cell of s.sequence) {
    await clickCell(page, cell.r, cell.c);
    await page.waitForTimeout(delay);
  }
}

test('titolo: vetro Liquid Glass, diorama Blender e fallback progressivo', async ({ page, isMobile }) => {
  const errors = [];
  const external = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
  page.on('request', (req) => {
    const url = new URL(req.url());
    if (url.origin !== 'http://127.0.0.1:4173') external.push(req.url());
  });
  await openApp(page);
  await expect(page.locator('h1')).toHaveText('SCALE PUZZLE');
  await expect(page.locator('#playBtn')).toBeVisible();
  await expect(page.locator('#dailyBtn')).toBeVisible();
  await expect(page.locator('#titleStats .sp-title__stat')).toHaveCount(4);
  await expect(page.locator('.sp-stage__details img')).toHaveCount(3);
  await expect(page.locator('#titleStage')).toHaveAttribute('data-engine', /^(webgl|frames|still)$/);
  await page.waitForTimeout(1600);

  const engine = await page.locator('#titleStage').getAttribute('data-engine');
  expect(['webgl', 'frames', 'still']).toContain(engine);
  if (engine === 'webgl') {
    await expect(page.locator('.sp-viewer-canvas')).toHaveCount(1);
  } else {
    await expect(page.locator('#titleModel')).toBeVisible();
    const natural = await page.locator('#titleModel').evaluate((img) => ({ w: img.naturalWidth, h: img.naturalHeight }));
    expect(natural.w).toBeGreaterThan(0);
  }

  if (!isMobile && engine === 'frames') {
    const before = await page.locator('#titleModel').getAttribute('src');
    expect(before).toContain('turntable/prism-');
    const box = await page.locator('#titleArt').boundingBox();
    await page.mouse.move(box.x + box.width * 0.62, box.y + box.height * 0.5);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.18, box.y + box.height * 0.5, { steps: 8 });
    await page.mouse.up();
    await expect.poll(async () => page.locator('#titleModel').getAttribute('src')).not.toBe(before);
    await expect(page.locator('#titleModel')).toHaveAttribute('src', /turntable\/prism-\d\d\.webp/);
  }
  expect(external).toEqual([]);
  expect(errors).toEqual([]);
});

test('classica: tap, errore, hint, undo, stelle, sblocco e Continua dopo reload', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await openApp(page);
  await page.click('#playBtn');
  await expect.poll(async () => (await getState(page)).screen).toBe('game');
  let s = await getState(page);
  expect(s.status).toBe('playing');
  expect(s.level).toBe(1);
  expect(s.mode).toBe('classic');
  expect(s.size).toBe(3);
  expect(s.sequence.length).toBe(3);

  const size = s.size;
  const wrong = { r: (s.sequence[0].r + 1) % size, c: s.sequence[0].c };
  await clickCell(page, wrong.r, wrong.c);
  await page.waitForTimeout(120);
  s = await getState(page);
  expect(s.lives).toBe(2);
  expect(s.combo).toBe(0);
  expect(s.moves).toBe(1);
  await expect(page.locator('#livesVal')).toHaveText('♥♥♡');

  await page.click('#hintBtn');
  s = await getState(page);
  expect(s.hints).toBe(1);
  expect(s.hintCell).toEqual(s.sequence[0]);

  await clickCell(page, s.sequence[0].r, s.sequence[0].c);
  await page.waitForTimeout(120);
  s = await getState(page);
  expect(s.progress).toBe(1);
  expect(s.combo).toBe(1);
  expect(s.hintCell).toBeNull();
  expect(s.score).toBeGreaterThan(0);

  await page.click('#undoBtn');
  s = await getState(page);
  expect(s.progress).toBe(0);
  expect(s.combo).toBe(0);

  await solvePattern(page);
  s = await getState(page);
  expect(s.status).toBe('complete');
  expect(s.stars).toBeGreaterThanOrEqual(1);
  expect(s.modalOpen).toBe(true);
  await expect(page.locator('#modal')).toBeVisible();
  await expect(page.locator('#modalTitle')).toHaveText(/Livello completato|Level complete/);
  await expect(page.locator('#modalActions button')).toHaveCount(2);
  expect(s.profile.stars['1']).toBe(s.stars);
  expect(s.profile.unlocked).toContain(2);
  expect(s.profile.xp).toBeGreaterThan(0);
  await expect(page.locator('#starsTotal')).not.toHaveText('0/600');

  await page.screenshot({ path: 'test-results/puzzle-scale-result.png' });
  await page.locator('#modalActions button').last().click();
  await expect.poll(async () => (await getState(page)).level).toBe(2);
  s = await getState(page);
  expect(s.status).toBe('playing');
  expect(s.modalOpen).toBe(false);

  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() => window.__puzzleScale && window.__puzzleScale.ready);
  await expect(page.locator('#playBtnLabel')).toContainText('2');
  await expect(page.locator('#titleSaveInfo')).not.toHaveText('');
  await page.click('#playBtn');
  await expect.poll(async () => (await getState(page)).screen).toBe('game');
  s = await getState(page);
  expect(s.level).toBe(2);
  expect(s.profile.unlocked).toContain(2);
  expect(errors).toEqual([]);
});

test('modalità: memoria con preview, zen senza vite, velocità continua, giornaliera', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await openApp(page);
  await page.click('#playBtn');
  await expect.poll(async () => (await getState(page)).screen).toBe('game');

  // Memory: preview from difficulty config (3s normal)
  await page.locator('[data-mode="memory"]').click();
  await expect.poll(async () => (await getState(page)).mode).toBe('memory');
  let s = await getState(page);
  expect(s.status).toBe('preview');
  await expect.poll(async () => (await getState(page)).status, { timeout: 8000 }).toBe('playing');
  await solvePattern(page);
  s = await getState(page);
  expect(s.status).toBe('complete');
  expect(s.modalOpen).toBe(true);
  await page.keyboard.press('Escape');
  await expect(page.locator('#modal')).toBeHidden();

  // Zen: mistakes never cost lives and never end the run
  await page.locator('[data-mode="zen"]').click();
  await expect.poll(async () => (await getState(page)).mode).toBe('zen');
  s = await getState(page);
  expect(s.status).toBe('playing');
  const wrong = { r: (s.sequence[0].r + 1) % s.size, c: s.sequence[0].c };
  await clickCell(page, wrong.r, wrong.c);
  await clickCell(page, wrong.r, wrong.c);
  await page.waitForTimeout(120);
  s = await getState(page);
  expect(s.lives).toBe(3);
  expect(s.status).toBe('playing');
  expect(s.misses).toBe(2);
  await expect(page.locator('#livesVal')).toHaveText('∞');
  await solvePattern(page);
  s = await getState(page);
  expect(s.status).toBe('complete');
  await page.keyboard.press('Escape');

  // Speed: 60s run, patterns auto-advance, result at timeout
  await page.locator('[data-mode="speed"]').click();
  await expect.poll(async () => (await getState(page)).mode).toBe('speed');
  s = await getState(page);
  expect(s.status).toBe('playing');
  expect(s.speedPatterns).toBe(0);
  await solvePattern(page);
  await expect.poll(async () => (await getState(page)).speedPatterns).toBe(1);
  s = await getState(page);
  expect(s.status).toBe('playing');
  expect(s.progress).toBe(0);
  expect(s.level).toBeGreaterThanOrEqual(2);
  await page.evaluate(() => window.__puzzleScale.advanceTime(61));
  await expect.poll(async () => (await getState(page)).status).toBe('gameover');
  s = await getState(page);
  expect(s.modalOpen).toBe(true);
  expect(s.profile.best.speed).toBeGreaterThan(0);
  await expect(page.locator('#modalTitle')).toHaveText(/Tempo scaduto|Time is up/);
  await page.locator('#modalActions button').last().click();
  await expect.poll(async () => (await getState(page)).screen).toBe('title');

  // Daily: fixed level and seed, preview, daily record saved
  await page.click('#dailyBtn');
  await expect.poll(async () => (await getState(page)).screen).toBe('game');
  s = await getState(page);
  expect(s.mode).toBe('daily');
  expect(s.level).toBe(s.daily.level);
  expect(s.status).toBe('preview');
  await page.evaluate(() => window.__puzzleScale.skipPreview());
  await expect.poll(async () => (await getState(page)).status).toBe('playing');
  await solvePattern(page, 50);
  await expect.poll(async () => (await getState(page)).status).toBe('complete');
  s = await getState(page);
  expect(s.daily.record).not.toBeNull();
  expect(s.daily.record.level).toBe(s.daily.level);
  expect(s.daily.record.score).toBeGreaterThan(0);
  expect(s.profile.achievements).toContain('daily-first');
  await expect(page.locator('#modalTitle')).toHaveText(/Livello completato|Level complete/);
  await page.locator('#modalActions button').last().click();
  await expect.poll(async () => (await getState(page)).screen).toBe('title');
  expect(errors).toEqual([]);
});

test('impostazioni: audio, volume, effetti, contrasto, lingua e pagine livelli', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await openApp(page);
  await page.click('#playBtn');
  await expect.poll(async () => (await getState(page)).screen).toBe('game');

  await expect(page.locator('.sp-level')).toHaveCount(20);
  await expect(page.locator('#pageLabel')).toHaveText(/1 \/ 10/);
  await expect(page.locator('.sp-level.is-locked')).toHaveCount(19);
  await page.click('#pageNext');
  await expect(page.locator('#pageLabel')).toHaveText(/2 \/ 10/);
  await expect(page.locator('.sp-level').first()).toHaveAttribute('data-level', '21');
  await page.click('#jumpCurrent');
  await expect(page.locator('#pageLabel')).toHaveText(/1 \/ 10/);

  await expect(page.locator('#soundBtn')).toHaveAttribute('aria-pressed', 'true');
  await page.click('#soundBtn');
  await expect(page.locator('#soundBtn')).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('#soundBtn')).toHaveClass(/is-muted/);
  expect((await getState(page)).settings.sound).toBe(false);
  await page.click('#soundBtn');
  expect((await getState(page)).settings.sound).toBe(true);

  await page.click('#settingsBtn');
  await expect(page.locator('#modal')).toBeVisible();
  await page.locator('[data-setting="sound"]').click();
  expect((await getState(page)).settings.sound).toBe(false);
  await page.locator('[data-setting="sound"]').click();
  await page.locator('[data-setting="effects"]').click();
  expect((await getState(page)).settings.effects).toBe(false);
  await page.locator('[data-setting="contrast"]').click();
  expect((await getState(page)).settings.contrast).toBe(true);
  await expect(page.locator('html')).toHaveClass(/sp-contrast/);
  await page.locator('#settingVolume').evaluate((el) => {
    el.value = '0.35';
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
  expect((await getState(page)).settings.volume).toBeCloseTo(0.35, 2);
  await page.click('#modalClose');
  await expect(page.locator('#modal')).toBeHidden();

  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() => window.__puzzleScale && window.__puzzleScale.ready);
  let s = await getState(page);
  expect(s.settings.effects).toBe(false);
  expect(s.settings.contrast).toBe(true);
  expect(s.settings.volume).toBeCloseTo(0.35, 2);
  await expect(page.locator('html')).toHaveClass(/sp-contrast/);

  await page.evaluate(() => window.ProjectShell.setLang('en'));
  await expect(page.locator('#undoBtn')).toContainText('Undo');
  await expect(page.locator('.sp-title__hint')).toContainText('Arrows');
  expect((await getState(page)).lang).toBe('en');
  await page.evaluate(() => window.ProjectShell.setLang('it'));
  await expect(page.locator('#undoBtn')).toContainText('Annulla');
  await expect(page.locator('.sp-title__hint')).toContainText('Frecce');
  expect((await getState(page)).lang).toBe('it');
  expect(errors).toEqual([]);
});

test('tastiera e accessibilità: modal con focus trap, cursore griglia, hint e undo', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await openApp(page);
  await page.click('#howBtn');
  await expect(page.locator('#modal')).toBeVisible();
  await expect(page.locator('#modalTitle')).not.toHaveText('');
  const inside = async () => page.evaluate(() => !!document.activeElement && !!document.activeElement.closest('.sp-modal__box'));
  await expect.poll(inside).toBe(true);
  for (let i = 0; i < 6; i += 1) {
    await page.keyboard.press('Tab');
    expect(await inside()).toBe(true);
  }
  await page.keyboard.press('Escape');
  await expect(page.locator('#modal')).toBeHidden();

  await page.click('#playBtn');
  await expect.poll(async () => (await getState(page)).screen).toBe('game');
  let s = await getState(page);
  expect(s.cursor).toEqual(s.sequence[0]);
  await page.keyboard.press('Enter');
  await expect.poll(async () => (await getState(page)).progress).toBe(1);

  const target = s.sequence[1];
  for (let i = 0; i < s.size + 1; i += 1) {
    s = await getState(page);
    if (s.cursor.r === target.r) break;
    await page.keyboard.press('ArrowDown');
  }
  for (let i = 0; i < s.size + 1; i += 1) {
    s = await getState(page);
    if (s.cursor.c === target.c) break;
    await page.keyboard.press('ArrowRight');
  }
  expect(s.cursor).toEqual(target);
  await page.keyboard.press('Enter');
  await expect.poll(async () => (await getState(page)).progress).toBe(2);

  await page.keyboard.press('KeyH');
  s = await getState(page);
  expect(s.hints).toBe(1);
  expect(s.hintCell).toEqual(s.sequence[2]);
  await expect(page.locator('#boardAnnounce')).not.toHaveText('');

  await page.keyboard.press('Control+z');
  await expect.poll(async () => (await getState(page)).progress).toBe(1);
  expect(errors).toEqual([]);
});

test('responsive, touch e PWA offline', async ({ page, isMobile, hasTouch }) => {
  const errors = [];
  const external = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
  page.on('request', (req) => {
    const url = new URL(req.url());
    if (url.origin !== 'http://127.0.0.1:4173') external.push(req.url());
  });
  await openApp(page);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
  const playBox = await page.locator('#playBtn').boundingBox();
  expect(playBox.height).toBeGreaterThanOrEqual(44);

  await page.click('#playBtn');
  await expect.poll(async () => (await getState(page)).screen).toBe('game');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
  for (const sel of ['#soundBtn', '#settingsBtn', '#homeBtn', '#undoBtn', '#hintBtn', '#nextBtn']) {
    const box = await page.locator(sel).boundingBox();
    expect(box.height).toBeGreaterThanOrEqual(44);
  }
  const boardBox = await page.locator('#board').boundingBox();
  expect(boardBox.width).toBeGreaterThan(260);

  if (isMobile || hasTouch) {
    const s = await getState(page);
    await page.locator('#board').evaluate((el) => el.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' }));
    await page.waitForTimeout(40);
    const point = await page.evaluate(([r, c]) => window.__puzzleScale.getCellPoint(r, c), [s.sequence[0].r, s.sequence[0].c]);
    await page.touchscreen.tap(point.x, point.y);
    await expect.poll(async () => (await getState(page)).progress).toBe(1);
    const hintBox = await page.locator('#hintBtn').boundingBox();
    expect(hintBox.height).toBeGreaterThanOrEqual(44);
  }

  const sw = await page.evaluate(async () => {
    if (!('serviceWorker' in navigator)) return { supported: false };
    const registration = await navigator.serviceWorker.ready;
    const keys = await caches.keys();
    let cached = 0;
    for (const key of keys) {
      const cache = await caches.open(key);
      cached += (await cache.keys()).length;
    }
    return { supported: true, active: !!registration.active, keys, cached };
  });
  expect(sw.supported).toBe(true);
  expect(sw.active).toBe(true);
  expect(sw.keys.some((key) => key.indexOf('puzzle-scale--0.2.0--') === 0)).toBe(true);
  expect(sw.cached).toBeGreaterThan(60);

  await page.context().setOffline(true);
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() => window.__puzzleScale && window.__puzzleScale.ready, null, { timeout: 12000 });
  await expect(page.locator('h1')).toHaveText('SCALE PUZZLE');
  await expect(page.locator('#playBtn')).toBeVisible();
  await page.context().setOffline(false);
  expect(external).toEqual([]);
  expect(errors).toEqual([]);
});
