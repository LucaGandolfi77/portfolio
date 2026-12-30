import { expect, test } from '@playwright/test';
import fs from 'node:fs';

const APP = '/projects/workout/index.html';
const LS_KEY = 'pf.workout.save.v2';
const LEGACY_KEY = 'workout.settings.v1';

test.use({ locale: 'en-US', video: 'off' });
test.describe.configure({ timeout: 120_000 });

async function boot(page, { theme = 'dark', lang = 'en', clear = true, url = APP } = {}) {
  await page.addInitScript(({ theme, lang, clear }) => {
    localStorage.setItem('pf.theme', theme);
    localStorage.setItem('pf.lang', lang);
    localStorage.setItem('site_lang', lang);
    if (clear && !sessionStorage.getItem('__pl_cleared')) {
      localStorage.removeItem('pf.workout.save.v2');
      localStorage.removeItem('workout.settings.v1');
      sessionStorage.setItem('__pl_cleared', '1');
    }
  }, { theme, lang, clear });
  await page.goto(url);
  await page.waitForFunction(() => !!window.__PULSE__, null, { timeout: 20000 });
}

async function start(page) {
  await page.locator('#heroStartBtn').click();
  await page.waitForFunction(() => window.__PULSE__.snapshot().heroOpen === false, null, { timeout: 10000 });
  await expect(page.locator('#hud')).toBeVisible();
}

async function snap(page) {
  return page.evaluate(() => window.__PULSE__.snapshot());
}

function trackErrors(page) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  return errors;
}

function trackExternal(page) {
  const external = [];
  page.on('request', (req) => {
    const url = req.url();
    if (url.startsWith('http://127.0.0.1:4173') || url.startsWith('data:') || url.startsWith('blob:')) return;
    external.push(url);
  });
  return external;
}

test('desktop: Pulse hero, Blender turntable, guide, 30 exercise GIF library, detail attribution and offline precache', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name.includes('mobile'), 'desktop layout checks');
  await page.setViewportSize({ width: 1280, height: 860 });
  const errors = trackErrors(page);
  const external = trackExternal(page);
  await boot(page);

  await expect(page.locator('h1')).toHaveText('PULSE');
  await expect(page.locator('h1')).toHaveCount(1);
  await expect(page.locator('.pf-shell__title')).toHaveText('Pulse');
  await expect(page.locator('.pf-shell__back')).toHaveAttribute('href', '../../projects.html');
  await expect(page.locator('#heroOverlay')).toBeVisible();
  await expect(page.locator('#hud')).toBeHidden();
  await expect(page.locator('#heroStartLabel')).toHaveText('Start training');
  await expect(page.locator('#heroResume')).toContainText('Default circuit');
  await expect(page.locator('#pulseFrame')).toHaveAttribute('src', /assets\/workout\/turntable\/pulse-\d{2}\.webp/);
  const basics = await page.evaluate(() => ({
    display: document.fonts.check('700 28px "Space Grotesk"'),
    body: document.fonts.check('400 16px "Inter"'),
    overflow: document.documentElement.scrollWidth - window.innerWidth
  }));
  expect(basics.display).toBe(true);
  expect(basics.body).toBe(true);
  expect(basics.overflow).toBeLessThanOrEqual(1);

  // Blender turntable keyboard navigation.
  await page.locator('#pulseStage').focus();
  const frameSrc = await page.locator('#pulseFrame').getAttribute('src');
  const frameIndex = Number(frameSrc.match(/pulse-(\d{2})\.webp/)[1]);
  const frameCode = (n) => `pulse-${String(((n % 24) + 24) % 24).padStart(2, '0')}.webp`;
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('#pulseFrame')).toHaveAttribute('src', new RegExp(frameCode(frameIndex + 1)));
  await page.keyboard.press('ArrowLeft');
  await expect(page.locator('#pulseFrame')).toHaveAttribute('src', new RegExp(frameCode(frameIndex)));
  await page.keyboard.press('ArrowLeft');
  await expect(page.locator('#pulseFrame')).toHaveAttribute('src', new RegExp(frameCode(frameIndex - 1)));

  // Guide dialog from hero.
  await page.locator('#heroHelpBtn').click();
  await expect(page.locator('#helpDialog')).toBeVisible();
  await expect(page.locator('#helpTitle')).toHaveText('Training guide');
  await expect(page.locator('#helpDialog')).toContainText('Gym visual');
  await expect(page.locator('#helpDialog')).toContainText('Space');
  await page.locator('#helpClose').click();
  await expect(page.locator('#helpDialog')).toBeHidden();

  // Enter training.
  await start(page);
  await expect(page.locator('#heroOverlay')).toBeHidden();
  await expect(page.locator('#btnStart')).toBeEnabled();
  await expect(page.locator('#currentName')).toHaveText('Push-up');
  await expect(page.locator('#currentGif')).toHaveAttribute('src', /assets\/exercises\/gifs\/0662-.*\.gif/);
  await expect.poll(async () => page.evaluate(() => {
    const img = document.getElementById('currentGif');
    return img.complete && img.naturalWidth === 180 && img.naturalHeight === 180;
  })).toBe(true);
  await expect(page.locator('#listCount')).toHaveText('30');
  await expect(page.locator('#exerciseList .ex-row')).toHaveCount(30);
  await expect(page.locator('#chipRow .chip')).toHaveCount(6);
  await expect(page.locator('#nextValue')).toHaveText('Kneeling Push-up');
  await expect(page.locator('#progressMeta')).toHaveText('Exercise 1 of 30');
  await expect(page.locator('#workInput')).toHaveValue('45');
  await expect(page.locator('#restInput')).toHaveValue('15');
  await expect(page.locator('#roundsInput')).toHaveValue('1');
  await expect(page.locator('#btnSkip')).toBeDisabled();
  await expect(page.locator('.library-foot')).toContainText('Gym visual');
  await expect(page.locator('.form-caption')).toContainText('Gym visual');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);

  // Category filters use Blender glass tokens and dataset categories.
  await page.locator('#chipRow .chip[data-category="core"]').click();
  await expect(page.locator('#listCount')).toHaveText('6');
  await expect(page.locator('#exerciseList .ex-row')).toHaveCount(6);
  await expect(page.locator('#currentName')).toHaveText('3/4 Sit-up');
  await expect(page.locator('#currentGif')).toHaveAttribute('src', /assets\/exercises\/gifs\/0001-.*\.gif/);
  await page.locator('#chipRow .chip[data-category="all"]').click();
  await expect(page.locator('#exerciseList .ex-row')).toHaveCount(30);
  await expect(page.locator('#currentName')).toHaveText('Push-up');

  // Search narrows the circuit.
  await page.locator('#searchInput').fill('plank');
  await expect(page.locator('#listCount')).toHaveText('2');
  await expect(page.locator('#exerciseList .ex-row')).toHaveCount(2);
  await expect(page.locator('#currentName')).toHaveText('Plank with Twist');
  await page.locator('#searchInput').fill('');
  await expect(page.locator('#listCount')).toHaveText('30');

  // Select Burpee and inspect its form guide.
  const burpeeRow = page.locator('#exerciseList .ex-row[data-id="1160"]');
  await burpeeRow.scrollIntoViewIfNeeded();
  await burpeeRow.locator('.ex-card').click();
  await expect(page.locator('#currentName')).toHaveText('Burpee');
  await expect(page.locator('#currentGif')).toHaveAttribute('src', /assets\/exercises\/gifs\/1160-.*\.gif/);
  await expect(page.locator('#toasts')).toContainText('Current exercise: Burpee');
  await expect(page.locator('#progressMeta')).toHaveText('Exercise 25 of 30');
  await burpeeRow.locator('.ex-detail').click();
  await expect(page.locator('#detailDialog')).toBeVisible();
  await expect(page.locator('#detailTitle')).toHaveText('Burpee');
  await expect(page.locator('#detailGif')).toHaveAttribute('src', /assets\/exercises\/gifs\/1160-.*\.gif/);
  await expect.poll(async () => page.evaluate(() => {
    const img = document.getElementById('detailGif');
    return img.complete && img.naturalWidth === 180 && img.naturalHeight === 180;
  })).toBe(true);
  await expect(page.locator('#detailSteps li')).toHaveCount(7);
  await expect(page.locator('#detailSteps')).toContainText('squat');
  await expect(page.locator('#detailDialog .media-credit')).toContainText('© Gym visual — gymvisual.com');
  await expect(page.locator('#detailDialog .media-credit')).toContainText('exercises-dataset');
  await page.locator('#detailClose2').click();
  await expect(page.locator('#detailDialog')).toBeHidden();
  await page.locator('#openDetailBtn').click();
  await expect(page.locator('#detailDialog')).toBeVisible();
  await expect(page.locator('#detailTitle')).toHaveText('Burpee');
  await page.locator('#detailUse').click();
  await expect(page.locator('#detailDialog')).toBeHidden();
  await expect(page.locator('#currentName')).toHaveText('Burpee');

  // Service worker precaches Blender, fonts and exercise media.
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await expect.poll(async () => page.evaluate(async () => {
    if (!('caches' in window)) return false;
    const urls = [
      './models/pulse-core.glb',
      './assets/workout/hero.webp',
      './assets/workout/turntable/pulse-00.webp',
      './assets/workout/icons/core.webp',
      './fonts/space-grotesk-latin.woff2',
      './assets/exercises/exercises.json',
      './assets/exercises/gifs/0662-I4hDWkc.gif',
      './assets/exercises/thumbs/1160-dK9394r.jpg'
    ];
    const hits = await Promise.all(urls.map((url) => caches.match(url)));
    return hits.every(Boolean);
  }), { timeout: 25000 }).toBe(true);

  // Offline boot and cached GIF from the service worker.
  await page.context().setOffline(true);
  await page.reload();
  await page.waitForFunction(() => !!window.__PULSE__, null, { timeout: 20000 });
  await expect(page.locator('#heroOverlay')).toBeVisible();
  await expect.poll(async () => page.evaluate(() => {
    const img = document.getElementById('pulseFrame');
    return img.complete && img.naturalWidth > 0;
  }), { timeout: 10000 }).toBe(true);
  await start(page);
  await expect.poll(async () => page.evaluate(() => {
    const img = document.getElementById('currentGif');
    return img.complete && img.naturalWidth === 180;
  }), { timeout: 10000 }).toBe(true);
  await page.context().setOffline(false);

  expect(external, external.join('\n')).toEqual([]);
  expect(errors, errors.join('\n')).toEqual([]);
});

test('desktop: timer phases, steppers, pause/skip/reset/complete, history persistence, toggles, i18n and theme', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name.includes('mobile'), 'desktop flows');
  await page.setViewportSize({ width: 1280, height: 860 });
  const errors = trackErrors(page);
  await boot(page);
  await start(page);

  // Steppers update settings and persist.
  await page.locator('.step-btn[data-key="work"][data-delta="5"]').click();
  await page.locator('.step-btn[data-key="rest"][data-delta="5"]').click();
  await page.locator('.step-btn[data-key="rounds"][data-delta="1"]').click();
  await expect(page.locator('#workInput')).toHaveValue('50');
  await expect(page.locator('#restInput')).toHaveValue('20');
  await expect(page.locator('#roundsInput')).toHaveValue('2');
  let s = await snap(page);
  expect(s.work).toBe(50);
  expect(s.rest).toBe(20);
  expect(s.rounds).toBe(2);
  expect(s.progressMeta).toContain('Round 1 of 2');
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('pf.workout.save.v2')));
  expect(stored.work).toBe(50);
  expect(stored.rounds).toBe(2);

  // Real timer flow with 1-second phases.
  await page.evaluate(() => window.__PULSE__.setSettings({ work: 1, rest: 1, rounds: 1 }));
  await expect(page.locator('#workInput')).toHaveValue('1');
  await expect(page.locator('#restInput')).toHaveValue('1');
  await expect(page.locator('#roundsInput')).toHaveValue('1');

  await page.locator('#btnStart').click();
  await expect.poll(async () => (await snap(page)).phase).toBe('work');
  await expect(page.locator('#btnStart')).toHaveText('Pause');
  await expect(page.locator('#btnSkip')).toBeEnabled();
  await expect(page.locator('#chipRow .chip').first()).toBeDisabled();
  await expect(page.locator('#searchInput')).toBeDisabled();
  await page.waitForFunction(() => window.__PULSE__.snapshot().phase === 'rest', null, { timeout: 4000 });
  await expect(page.locator('#phaseLabel')).toHaveText('Rest');
  await expect(page.locator('#timeLabel')).toHaveText('BREATHE');
  s = await snap(page);
  expect(s.done).toContain('0662');
  expect(s.currentId).toBe('0662');
  // Skip the rest -> next exercise.
  await page.locator('#btnSkip').click();
  await expect.poll(async () => (await snap(page)).currentId).toBe('3211');
  await expect(page.locator('#currentName')).toHaveText('Kneeling Push-up');
  await expect.poll(async () => (await snap(page)).phase).toBe('work');
  // Pause -> resume -> skip -> reset.
  await page.locator('#btnStart').click();
  await expect(page.locator('#btnStart')).toHaveText('Resume');
  await expect(page.locator('#btnSkip')).toBeDisabled();
  await page.waitForTimeout(400);
  expect((await snap(page)).running).toBe(false);
  await page.locator('#btnStart').click();
  await expect(page.locator('#btnStart')).toHaveText('Pause');
  await page.locator('#btnSkip').click();
  await expect.poll(async () => (await snap(page)).phase).toMatch(/rest|work/);
  await page.locator('#btnReset').click();
  await expect.poll(async () => (await snap(page)).phase).toBe('ready');
  await expect(page.locator('#timerDisplay')).toHaveText('00:00');
  await expect(page.locator('#toasts')).toContainText('Timer reset');
  await expect(page.locator('#btnStart')).toHaveText('Start');
  s = await snap(page);
  expect(s.done).toEqual([]);
  expect(s.running).toBe(false);

  // Two-exercise circuit completes and records history.
  await page.locator('#searchInput').fill('plank');
  await expect(page.locator('#listCount')).toHaveText('2');
  await page.evaluate(() => window.__PULSE__.setSettings({ work: 1, rest: 1, rounds: 1 }));
  await page.locator('#btnStart').click();
  await expect.poll(async () => (await snap(page)).phase).toBe('work');
  await page.waitForFunction(() => window.__PULSE__.snapshot().phase === 'complete', null, { timeout: 9000 });
  await expect(page.locator('#completeNote')).toBeVisible();
  await expect(page.locator('#controls')).toBeHidden();
  await expect(page.locator('#cnStats')).toHaveText('2 exercises × 1 rounds');
  await expect(page.locator('#cnTime')).toContainText('Active plan');
  await expect(page.locator('#toasts')).toContainText('Workout complete!');
  await expect(page.locator('#statSessions')).toBeVisible();
  await expect(page.locator('#statSessions')).toHaveText('1 sessions');
  s = await snap(page);
  expect(s.history.sessions).toBe(1);
  expect(s.history.totalSec).toBe(3);
  expect(s.history.lastExercises).toBe(2);
  expect(s.completeVisible).toBe(true);
  const storedAfter = await page.evaluate(() => JSON.parse(localStorage.getItem('pf.workout.save.v2')));
  expect(storedAfter.history.sessions).toBe(1);
  expect(storedAfter.history.totalSec).toBe(3);

  // Do it again restarts immediately, reset returns to ready without losing history.
  await page.locator('#btnAgain').click();
  await expect.poll(async () => (await snap(page)).phase).toBe('work');
  await expect(page.locator('#completeNote')).toBeHidden();
  await page.locator('#btnReset').click();
  await expect.poll(async () => (await snap(page)).phase).toBe('ready');
  expect((await snap(page)).history.sessions).toBe(1);

  // Toggles persist.
  await page.locator('#toggleSound').click();
  await expect(page.locator('#toggleSound')).toHaveAttribute('aria-pressed', 'false');
  await page.locator('#toggleVoice').click();
  await expect(page.locator('#toggleVoice')).toHaveAttribute('aria-pressed', 'true');
  s = await snap(page);
  expect(s.sound).toBe(false);
  expect(s.voice).toBe(true);

  // Reload: hero offers to continue, history and settings persist.
  await page.reload();
  await page.waitForFunction(() => !!window.__PULSE__, null, { timeout: 20000 });
  await expect(page.locator('#heroStartLabel')).toHaveText('Continue training');
  await expect(page.locator('#heroResume')).toContainText('Last session: 2 exercises');
  await expect(page.locator('#heroResume')).toContainText('1 min');
  await expect(page.locator('#heroResume')).toContainText('1 total sessions');
  await start(page);
  s = await snap(page);
  expect(s.history.sessions).toBe(1);
  expect(s.work).toBe(1);
  expect(s.rest).toBe(1);
  expect(s.rounds).toBe(1);
  expect(s.sound).toBe(false);
  expect(s.voice).toBe(true);
  await expect(page.locator('#toggleSound')).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('#toggleVoice')).toHaveAttribute('aria-pressed', 'true');

  // Language via Project Shell.
  await page.locator('.pf-shell__menu-btn').click();
  await page.locator('[data-lang-select]').selectOption('it');
  await expect(page.locator('#libraryPanel h2')).toHaveText('Circuito');
  await expect(page.locator('#btnStart')).toHaveText('Avvia');
  await expect(page.locator('#helpBtn')).toHaveAttribute('aria-label', 'Guida');
  await page.keyboard.press('Escape');
  await page.locator('#helpBtn').click();
  await expect(page.locator('#helpTitle')).toHaveText('Guida all’allenamento');
  await expect(page.locator('#helpDialog')).toContainText('Gym visual');
  await page.locator('#helpClose').click();
  await page.locator('.pf-shell__menu-btn').click();
  await page.locator('[data-lang-select]').selectOption('en');
  await expect(page.locator('#libraryPanel h2')).toHaveText('Circuit');
  await expect(page.locator('#btnStart')).toHaveText('Start');
  await page.keyboard.press('Escape');

  // Theme via Project Shell.
  await page.locator('.pf-shell__menu-btn').click();
  await page.locator('[data-theme-select]').selectOption('light');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  const btnBg = await page.evaluate(() => getComputedStyle(document.getElementById('btnStart')).backgroundImage);
  expect(btnBg).toContain('linear-gradient');
  await page.locator('[data-theme-select]').selectOption('dark');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.keyboard.press('Escape');

  // Keyboard shortcuts: H help, arrows change exercise, Space start/pause, R reset.
  await page.evaluate(() => { if (document.activeElement) document.activeElement.blur(); });
  await page.keyboard.press('ArrowRight');
  await expect.poll(async () => (await snap(page)).pos).toBe(1);
  await page.keyboard.press('ArrowLeft');
  await expect.poll(async () => (await snap(page)).pos).toBe(0);
  await page.keyboard.press('KeyH');
  await expect(page.locator('#helpDialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#helpDialog')).toBeHidden();
  await page.keyboard.press('Space');
  await expect.poll(async () => (await snap(page)).phase).toBe('work');
  await page.keyboard.press('Space');
  await expect.poll(async () => (await snap(page)).running).toBe(false);
  await page.keyboard.press('KeyR');
  await expect.poll(async () => (await snap(page)).phase).toBe('ready');

  expect(errors, errors.join('\n')).toEqual([]);
});

test('desktop: legacy workout.settings.v1 migrates into pf.workout.save.v2', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name.includes('mobile'), 'desktop storage check');
  await page.setViewportSize({ width: 1280, height: 860 });
  const errors = trackErrors(page);
  await page.addInitScript(() => {
    localStorage.setItem('pf.theme', 'dark');
    localStorage.setItem('pf.lang', 'en');
    if (!sessionStorage.getItem('__pl_legacy')) {
      localStorage.removeItem('pf.workout.save.v2');
      localStorage.setItem('workout.settings.v1', JSON.stringify({ work: 60, rest: 20, rounds: 3, sound: false, voice: true }));
      sessionStorage.setItem('__pl_legacy', '1');
    }
  });
  await page.goto(APP);
  await page.waitForFunction(() => !!window.__PULSE__, null, { timeout: 20000 });
  await expect(page.locator('#heroStartLabel')).toHaveText('Continue training');
  await page.locator('#heroStartBtn').click();
  await page.waitForFunction(() => window.__PULSE__.snapshot().heroOpen === false);
  const s = await snap(page);
  expect(s.work).toBe(60);
  expect(s.rest).toBe(20);
  expect(s.rounds).toBe(3);
  expect(s.sound).toBe(false);
  expect(s.voice).toBe(true);
  await expect(page.locator('#workInput')).toHaveValue('60');
  await expect(page.locator('#restInput')).toHaveValue('20');
  await expect(page.locator('#roundsInput')).toHaveValue('3');
  await expect(page.locator('#toggleSound')).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('#toggleVoice')).toHaveAttribute('aria-pressed', 'true');
  const storage = await page.evaluate(() => ({
    v2: JSON.parse(localStorage.getItem('pf.workout.save.v2')),
    legacy: localStorage.getItem('workout.settings.v1')
  }));
  expect(storage.v2.v).toBe(2);
  expect(storage.v2.work).toBe(60);
  expect(storage.legacy).toBeNull();
  expect(errors, errors.join('\n')).toEqual([]);
});

test('mobile: hero touch turntable, timer/circuit tabs, filters, GIF detail, short workout and layout', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'mobile project only');
  await page.setViewportSize({ width: 390, height: 844 });
  const errors = trackErrors(page);
  await boot(page);
  await expect(page.locator('#heroOverlay')).toBeVisible();
  await expect(page.locator('h1')).toHaveText('PULSE');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);

  // Touch drag on the Blender turntable changes the frame.
  const stageBox = await page.locator('#pulseStage').boundingBox();
  const cdp = await page.context().newCDPSession(page);
  const touch = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
  const startFrame = await page.locator('#pulseFrame').getAttribute('src');
  const cx = stageBox.x + stageBox.width / 2, cy = stageBox.y + stageBox.height / 2;
  await touch('touchStart', [{ x: cx, y: cy, id: 1 }]);
  await touch('touchMove', [{ x: cx + 60, y: cy, id: 1 }]);
  await touch('touchMove', [{ x: cx + 120, y: cy, id: 1 }]);
  await touch('touchEnd', []);
  await expect(page.locator('#pulseFrame')).not.toHaveAttribute('src', startFrame);

  await page.locator('#heroStartBtn').tap();
  await page.waitForFunction(() => window.__PULSE__.snapshot().heroOpen === false, null, { timeout: 10000 });
  await expect(page.locator('.sheet-tabs')).toBeVisible();
  await expect(page.locator('#timerPanel')).toBeVisible();
  await expect(page.locator('#libraryPanel')).toBeHidden();
  await expect(page.locator('#currentName')).toHaveText('Push-up');
  await expect.poll(async () => page.evaluate(() => {
    const img = document.getElementById('currentGif');
    return img.complete && img.naturalWidth === 180;
  })).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);

  // Circuit view: filter + search + touch targets.
  await page.locator('#viewCircuitTab').tap();
  await expect(page.locator('#libraryPanel')).toBeVisible();
  await expect(page.locator('#timerPanel')).toBeHidden();
  await page.locator('#chipRow .chip[data-category="core"]').tap();
  await expect(page.locator('#listCount')).toHaveText('6');
  await expect(page.locator('#exerciseList .ex-row')).toHaveCount(6);
  const targets = await page.evaluate(() => Array.from(document.querySelectorAll('.chip, .ex-card, .ex-detail, .search-box, #viewCircuitTab'))
    .filter((el) => el.getBoundingClientRect().width > 0 && el.getBoundingClientRect().height > 0)
    .map((el) => ({ label: el.textContent.trim().slice(0, 18), h: Math.round(el.getBoundingClientRect().height) })));
  for (const t of targets) expect(t.h, `${t.label} height`).toBeGreaterThanOrEqual(36);
  await page.locator('#searchInput').fill('dead');
  await expect(page.locator('#listCount')).toHaveText('1');
  await expect(page.locator('#exerciseList .ex-row')).toHaveCount(1);
  await page.locator('#exerciseList .ex-row[data-id="0276"] .ex-card').tap();
  await expect(page.locator('#timerPanel')).toBeVisible();
  await expect(page.locator('#libraryPanel')).toBeHidden();
  await expect(page.locator('#currentName')).toHaveText('Dead Bug');
  await expect(page.locator('#currentGif')).toHaveAttribute('src', /assets\/exercises\/gifs\/0276-.*\.gif/);

  // Detail dialog fits the viewport and shows the GIF + attribution.
  await page.locator('#openDetailBtn').tap();
  await expect(page.locator('#detailDialog')).toBeVisible();
  const cardBox = await page.locator('#detailDialog .dialog-card').boundingBox();
  expect(cardBox.x).toBeGreaterThanOrEqual(0);
  expect(cardBox.x + cardBox.width).toBeLessThanOrEqual(391);
  await expect(page.locator('#detailTitle')).toHaveText('Dead Bug');
  await expect.poll(async () => page.evaluate(() => {
    const img = document.getElementById('detailGif');
    return img.complete && img.naturalWidth === 180;
  })).toBe(true);
  await expect(page.locator('#detailSteps li')).toHaveCount(7);
  await expect(page.locator('#detailDialog .media-credit')).toContainText('Gym visual');
  await page.locator('#detailClose2').tap();
  await expect(page.locator('#detailDialog')).toBeHidden();

  // Short single-exercise workout completes with local confetti and fits viewport.
  await page.evaluate(() => window.__PULSE__.setSettings({ work: 1, rest: 0, rounds: 1 }));
  await page.locator('#btnStart').tap();
  await expect.poll(async () => (await snap(page)).phase).toBe('work');
  await page.waitForFunction(() => window.__PULSE__.snapshot().phase === 'complete', null, { timeout: 5000 });
  await expect(page.locator('#completeNote')).toBeVisible();
  const noteBox = await page.locator('#completeNote').boundingBox();
  expect(noteBox.x).toBeGreaterThanOrEqual(0);
  expect(noteBox.x + noteBox.width).toBeLessThanOrEqual(391);
  const done = await snap(page);
  expect(done.history.sessions).toBe(1);
  expect(done.history.lastExercises).toBe(1);
  await expect(page.locator('#btnAgain')).toBeVisible();
  await page.locator('#btnAgain').tap();
  await expect.poll(async () => (await snap(page)).phase).toBe('work');
  await page.locator('#btnReset').tap();
  await expect.poll(async () => (await snap(page)).phase).toBe('ready');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);

  expect(errors, errors.join('\n')).toEqual([]);
});
