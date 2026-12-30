import { expect, test } from '@playwright/test';
import { lightGL } from './helpers/light-gl.mjs';

const APP = '/projects/croquet/';
const STATE_KEY = 'pf.crochet.state';

test.describe.configure({ mode: 'serial' });
test.setTimeout(90_000);
test.use({ serviceWorkers: 'block' });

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

function watchExternal(page) {
  const external = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (url.origin !== 'http://127.0.0.1:4173') external.push(request.url());
  });
  return external;
}

async function openApp(page, options = {}) {
  await lightGL(page, 20);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(({ lang, theme, seed }) => {
    try {
      localStorage.setItem('pf.lang', lang || 'en');
      localStorage.setItem('pf.theme', theme || 'light');
      if (seed) {
        for (const [key, value] of Object.entries(seed)) {
          if (localStorage.getItem(key) == null) localStorage.setItem(key, String(value));
        }
      }
    } catch (err) { /* ignore */ }
  }, { lang: options.lang || 'en', theme: options.theme || 'light', seed: options.seed || null });
  page.setDefaultTimeout(15000);
  await page.goto(`${APP}index.html`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!window.__CROQUET__, null, { timeout: 15000 });
}

async function waitLearn(page) {
  await page.waitForFunction(() => {
    const d = window.__CROQUET__ && window.__CROQUET__.sceneDebug();
    return Boolean(d && d.learn && d.learn.loaded);
  }, null, { timeout: 30000 });
}

async function waitPractice(page) {
  await page.waitForFunction(() => {
    const d = window.__CROQUET__ && window.__CROQUET__.sceneDebug();
    return Boolean(d && d.practice && d.practice.loaded);
  }, null, { timeout: 30000 });
}

async function stored(page) {
  return page.evaluate((key) => {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  }, STATE_KEY);
}

function digits(text) {
  return Number(String(text).replace(/[^\d]/g, ''));
}

async function shellSelect(page, selector, value) {
  if (!(await page.locator(selector).isVisible())) await page.locator('.pf-shell__menu-btn').click();
  await page.locator(selector).selectOption(value);
  if (await page.locator('.pf-shell__menu-btn').getAttribute('aria-expanded') === 'true') {
    await page.locator('.pf-shell__menu-btn').click();
  }
}

async function simHit(page, offsetMs = 0) {
  return page.evaluate((offset) => {
    const A = window.__CROQUET__;
    A.game().cycleHit = false;
    A.setPhase(0.82 + offset / A.game().period);
    return A.tapPractice();
  }, offsetMs);
}

async function hideActive(page) {
  await page.evaluate(() => {
    if (document.activeElement && typeof document.activeElement.blur === 'function') document.activeElement.blur();
  });
}

test('learn: Blender 3D stage, 7 stitches, 25 steps, progress, settings, shell theme and language', async ({ page }) => {
  const errors = collectErrors(page);
  const external = watchExternal(page);
  await openApp(page);
  await waitLearn(page);

  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect(page.locator('.pf-shell__title')).toHaveText('Crochet Studio 3D');
  await expect(page.locator('h1')).toHaveCount(1);
  await expect(page.locator('h1')).toHaveText('Crochet Studio 3D');
  await expect(page).toHaveTitle('Crochet Studio 3D — Visual Guide & Practice');
  await expect(page.locator('#tabLearn')).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('#learnView')).toBeVisible();
  await expect(page.locator('#practiceView')).toBeHidden();
  await expect(page.locator('#learnCanvas')).toBeVisible();
  await expect(page.locator('#learnLoading')).toBeHidden();
  await expect(page.locator('#learnFallback')).toBeHidden();

  const meta = await page.evaluate(() => {
    const glass = getComputedStyle(document.querySelector('.cr-top'));
    const tabs = getComputedStyle(document.querySelector('.cr-tabs'));
    const stage = getComputedStyle(document.querySelector('#learnStageWrap'));
    return {
      backdrop: glass.backdropFilter || glass.webkitBackdropFilter || '',
      radius: parseFloat(glass.borderRadius),
      tabsRadius: parseFloat(tabs.borderRadius),
      stageRadius: parseFloat(stage.borderRadius),
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      bodyBg: getComputedStyle(document.body).backgroundColor,
      ambient: !!document.querySelector('.cr-ambient'),
      viewport: document.querySelector('meta[name="viewport"]').content,
      manifest: document.querySelector('link[rel="manifest"]').getAttribute('href')
    };
  });
  expect(meta.backdrop).toContain('blur');
  expect(meta.radius).toBeGreaterThanOrEqual(20);
  expect(meta.tabsRadius).toBeGreaterThanOrEqual(20);
  expect(meta.stageRadius).toBeGreaterThanOrEqual(18);
  expect(meta.overflow).toBeLessThanOrEqual(1);
  expect(meta.bodyBg).toBe('rgb(248, 236, 226)');
  expect(meta.ambient).toBe(true);
  expect(meta.viewport).not.toContain('user-scalable=no');
  expect(meta.viewport).not.toContain('maximum-scale=1');
  expect(meta.manifest).toBe('./manifest.webmanifest');

  const dbg = await page.evaluate(() => window.__CROQUET__.sceneDebug());
  expect(dbg.webgl).toBe(true);
  expect(dbg.learnFallback).toBe(false);
  expect(dbg.learn.kind).toBe('learn');
  expect(dbg.learn.loaded).toBe(true);
  expect(dbg.learn.activeStitch).toBe('knot');
  expect(dbg.learn.activeStep).toBe(0);
  expect(dbg.learn.activeNode).toBe('knot_s0');
  expect(dbg.learn.visibleSteps).toEqual(['knot_s0']);
  expect(dbg.learn.triangles).toBeGreaterThan(1000);
  expect(dbg.learn.reducedMotion).toBe(true);
  expect(dbg.learn.nodes).toEqual(expect.arrayContaining([
    'CrochetRoot', 'HookRig', 'Hook', 'HookHandle', 'YarnBall', 'YarnBallWrap_0',
    'TargetLoop', 'StitchTile', 'knot_s0', 'magic_s3', 'dc_s3', 'sc_s3'
  ]));

  // Catalogue and lesson content.
  await expect(page.locator('#stitchChips .cr-chip')).toHaveCount(7);
  await expect(page.locator('#stepDots .cr-dot')).toHaveCount(3);
  await expect(page.locator('#stepList .cr-stepbtn')).toHaveCount(3);
  await expect(page.locator('#capStep')).toHaveText('Step 1/3');
  await expect(page.locator('#capTitle')).toHaveText('Make a loop');
  await expect(page.locator('#capDesc')).toContainText('Lay the yarn across your palm');
  await expect(page.locator('#capStatus')).toHaveText('In progress');
  await expect(page.locator('#capTip')).toContainText('Leave a 4″ tail');
  await expect(page.locator('#capMistake')).toContainText('Don’t pull it tight yet');
  await expect(page.locator('#capBadges')).toContainText('US: Slip knot');
  await expect(page.locator('#capBadges')).toContainText('UK: Slip knot');
  await expect(page.locator('#capBadges')).toContainText('1/3 steps');
  await expect(page.locator('#masteryChip')).toHaveText('0/7 mastered');
  await expect(page.locator('#progLabel')).toHaveText('Step 1/3');
  await expect(page.locator('#progPct')).toHaveText('100%');
  await expect(page.locator('#btnPrev')).toBeDisabled();
  await expect(page.locator('#btnNext')).toBeEnabled();

  const s0 = await stored(page);
  expect(s0).toMatchObject({ version: 2, progress: { knot: 1 }, prefs: { sound: true } });
  expect(s0.best.zen).toEqual({ easy: 0, normal: 0, hard: 0 });

  // Camera orbit: drag on the canvas, reset view, keyboard orbit without changing step.
  const box = await page.locator('#learnCanvas').boundingBox();
  expect(box && box.width > 200 && box.height > 200).toBe(true);
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  await page.mouse.move(cx + 70, cy + 24, { steps: 5 });
  await page.mouse.up();
  const dragged = await page.evaluate(() => window.__CROQUET__.sceneDebug().learn);
  expect(dragged.yaw).toBeGreaterThan(0.1);
  expect(dragged.pitch).toBeGreaterThan(0.02);
  await page.click('#learnResetView');
  let cam = await page.evaluate(() => window.__CROQUET__.sceneDebug().learn);
  expect(cam.yaw).toBeCloseTo(0, 5);
  expect(cam.pitch).toBeCloseTo(0, 5);

  await page.locator('#learnCanvas').focus();
  await page.keyboard.press('ArrowRight');
  cam = await page.evaluate(() => window.__CROQUET__.sceneDebug().learn);
  expect(cam.yaw).toBeGreaterThan(0.1);
  expect(await page.evaluate(() => window.__CROQUET__.state().learn.step)).toBe(0);
  await page.keyboard.press('Home');
  cam = await page.evaluate(() => window.__CROQUET__.sceneDebug().learn);
  expect(cam.yaw).toBeCloseTo(0, 5);

  // Step navigation via keyboard (outside canvas), dots and list.
  await hideActive(page);
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('#capStep')).toHaveText('Step 2/3');
  await expect(page.locator('#capTitle')).toHaveText('Pull the tail through');
  await expect(page.locator('#progLabel')).toHaveText('Step 2/3');
  let stepDbg = await page.evaluate(() => window.__CROQUET__.sceneDebug().learn);
  expect(stepDbg.activeStep).toBe(1);
  expect(stepDbg.activeNode).toBe('knot_s1');
  expect(stepDbg.visibleSteps).toEqual(['knot_s1']);
  expect((await stored(page)).progress.knot).toBe(2);

  await page.locator('#stepDots .cr-dot').nth(2).click();
  await expect(page.locator('#capStep')).toHaveText('Step 3/3');
  await expect(page.locator('#capTitle')).toHaveText('Tighten onto the hook');
  await expect(page.locator('#capStatus')).toHaveText('Mastered');
  await expect(page.locator('#masteryChip')).toHaveText('1/7 mastered');
  await expect(page.locator('[data-stitch="knot"] .cr-chip__done')).toBeVisible();
  await expect(page.locator('#btnNext')).toBeDisabled();
  expect((await stored(page)).progress.knot).toBe(3);

  // Scrub and replay.
  await page.locator('#scrub').evaluate((el) => {
    el.value = '40';
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await expect(page.locator('#progPct')).toHaveText('40%');
  expect(await page.evaluate(() => document.getElementById('progFill').style.width)).toBe('40%');
  await page.click('#btnReplay');
  await expect(page.locator('#progPct')).toHaveText('100%');

  // Autoplay via manual ticks (reduced motion: hold each step then advance and stop at the end).
  await page.evaluate(() => {
    window.__CROQUET__.setManual(true);
    window.__CROQUET__.goStep(0);
  });
  await expect(page.locator('#progLabel')).toHaveText('Step 1/3');
  await page.click('#btnPlay');
  await expect.poll(() => page.evaluate(() => window.__CROQUET__.state().learn.playing)).toBe(true);
  await expect(page.locator('#playIconUse')).toHaveAttribute('href', '#i-pause');
  await page.evaluate(() => window.__CROQUET__.tick(0.6, false));
  expect(await page.evaluate(() => window.__CROQUET__.state().learn.step)).toBe(0);
  await page.evaluate(() => window.__CROQUET__.tick(0.6, false));
  expect(await page.evaluate(() => window.__CROQUET__.state().learn.step)).toBe(1);
  expect(await page.evaluate(() => window.__CROQUET__.state().learn.playing)).toBe(true);
  await page.evaluate(() => window.__CROQUET__.tick(1.2, false));
  expect(await page.evaluate(() => window.__CROQUET__.state().learn.step)).toBe(2);
  await page.evaluate(() => window.__CROQUET__.tick(1.2, false));
  expect(await page.evaluate(() => window.__CROQUET__.state().learn.playing)).toBe(false);
  await expect(page.locator('#playIconUse')).toHaveAttribute('href', '#i-play');

  // Switch stitch: Double Crochet has 4 steps and a different 3D node.
  await page.click('[data-stitch="dc"]');
  await expect(page.locator('#capStep')).toHaveText('Step 1/4');
  await expect(page.locator('#capTitle')).toHaveText('Yarn over first');
  await expect(page.locator('#stepDots .cr-dot')).toHaveCount(4);
  await expect(page.locator('#stepList .cr-stepbtn')).toHaveCount(4);
  stepDbg = await page.evaluate(() => window.__CROQUET__.sceneDebug().learn);
  expect(stepDbg.activeStitch).toBe('dc');
  expect(stepDbg.activeNode).toBe('dc_s0');
  expect(stepDbg.visibleSteps).toEqual(['dc_s0']);
  expect(stepDbg.triangles).toBeGreaterThan(1000);
  await expect(page.locator('#learnPreview')).toHaveAttribute('src', 'assets/stitches/dc.webp');
  await expect(page.locator('[data-stitch="dc"]')).toHaveClass(/is-on/);

  // Step list click; progress accumulates.
  await page.locator('#stepList .cr-stepbtn').nth(3).click();
  await expect(page.locator('#capStep')).toHaveText('Step 4/4');
  await expect(page.locator('#capTitle')).toHaveText('Yo, pull through the last 2');
  expect((await stored(page)).progress).toEqual({ knot: 3, dc: 4 });

  // Sound toggle persists.
  await page.click('#soundBtn');
  await expect(page.locator('#soundBtn')).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('#soundIconUse')).toHaveAttribute('href', '#i-mute');
  await expect(page.locator('#toastMsg')).toHaveText('Sound muted.');
  expect((await stored(page)).prefs.sound).toBe(false);
  await page.click('#soundBtn');
  await expect(page.locator('#soundBtn')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#soundIconUse')).toHaveAttribute('href', '#i-sound');
  expect((await stored(page)).prefs.sound).toBe(true);

  // Settings modal, labels, switch, focus restore and Escape.
  await page.click('#settingsBtn');
  await expect(page.locator('#settingsModal')).toBeVisible();
  await expect(page.locator('#soundCheck')).toBeChecked();
  await expect(page.locator('#settingsProgress')).toHaveText('2/7 stitches mastered · 7 steps completed');
  await page.locator('label.cr-switch').click();
  await expect(page.locator('#soundBtn')).toHaveAttribute('aria-pressed', 'false');
  expect((await stored(page)).prefs.sound).toBe(false);
  await page.locator('label.cr-switch').click();
  await expect(page.locator('#soundBtn')).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Escape');
  await expect(page.locator('#settingsModal')).toBeHidden();
  await expect(page.locator('#settingsBtn')).toBeFocused();

  // Reset progress with confirm dialog (cancel keeps data, confirm clears it).
  await page.click('#settingsBtn');
  await page.click('#resetProgressBtn');
  await expect(page.locator('#confirmModal')).toBeVisible();
  await expect(page.locator('#confirmTitle')).toHaveText('Reset learn progress?');
  await expect(page.locator('#confirmText')).toHaveText('Completed steps and mastered stitch badges will be cleared.');
  await page.click('#confirmCancel');
  await expect(page.locator('#confirmModal')).toBeHidden();
  expect((await stored(page)).progress).toEqual({ knot: 3, dc: 4 });

  await page.click('#settingsBtn');
  await page.click('#resetProgressBtn');
  await page.click('#confirmOk');
  await expect(page.locator('#confirmModal')).toBeHidden();
  await expect(page.locator('#masteryChip')).toHaveText('0/7 mastered');
  await expect(page.locator('#capStatus')).toHaveText('Not started');
  await expect(page.locator('#capBadges')).toContainText('0/4 steps');
  await expect(page.locator('[data-stitch="knot"] .cr-chip__done')).toHaveCount(0);
  await expect(page.locator('#toastMsg')).toHaveText('Learn progress reset.');
  expect((await stored(page)).progress).toEqual({});

  // Done button closes settings modal.
  await page.click('#settingsBtn');
  await page.click('#settingsDone');
  await expect(page.locator('#settingsModal')).toBeHidden();

  // Theme via Project Shell.
  await shellSelect(page, '[data-theme-select]', 'dark');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe('rgb(23, 17, 26)');
  await shellSelect(page, '[data-theme-select]', 'light');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe('rgb(248, 236, 226)');

  // Language via Project Shell: dynamic captions, badges, tabs and settings copy update.
  await shellSelect(page, '[data-lang-select]', 'it');
  await expect(page.locator('html')).toHaveAttribute('lang', 'it');
  await expect(page.locator('#tabPractice')).toHaveText('Pratica');
  await expect(page.locator('#capTitle')).toHaveText('Gettata, tira attraverso le ultime 2');
  await expect(page.locator('#capStep')).toHaveText('Step 4/4');
  await expect(page.locator('#masteryChip')).toHaveText('0/7 completati');
  await expect(page.locator('#settingsBtn')).toHaveAttribute('aria-label', 'Impostazioni');
  await page.click('#settingsBtn');
  await expect(page.locator('#settingsModal h2')).toHaveText('Impostazioni');
  await expect(page.locator('#settingsProgress')).toHaveText('0/7 punti completati · 0 step svolti');
  await page.click('#settingsDone');
  await shellSelect(page, '[data-lang-select]', 'en');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('#tabPractice')).toHaveText('Practice');
  await expect(page.locator('#capTitle')).toHaveText('Yo, pull through the last 2');

  expect(external, external.join('\n')).toEqual([]);
  expect(errors).toEqual([]);
});

test('practice: 3D rhythm scene, scoring, combo, pause, timed end, levels and records reset', async ({ page }) => {
  const errors = collectErrors(page);
  const external = watchExternal(page);
  await openApp(page);
  await waitLearn(page);

  await page.click('#tabPractice');
  await expect(page.locator('#tabPractice')).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('#tabPractice')).toHaveClass(/is-on/);
  await expect(page.locator('#practiceView')).toBeVisible();
  await expect(page.locator('#learnView')).toBeHidden();
  await waitPractice(page);

  const dbg0 = await page.evaluate(() => window.__CROQUET__.sceneDebug().practice);
  expect(dbg0.kind).toBe('practice');
  expect(dbg0.loaded).toBe(true);
  expect(dbg0.targetPhase).toBe(0.82);
  expect(dbg0.triangles).toBeGreaterThan(3000);
  expect(dbg0.swatchCount).toBe(0);
  expect(dbg0.fabricCount).toBe(0);
  expect(dbg0.nodes).toEqual(expect.arrayContaining(['HookRig', 'Hook', 'HookHandle', 'TargetLoop', 'StitchTile', 'YarnBall']));

  await expect(page.locator('#ovStart')).toBeVisible();
  await expect(page.locator('#ovPause')).toBeHidden();
  await expect(page.locator('#ovOver')).toBeHidden();
  await expect(page.locator('#modePills .cr-pill')).toHaveCount(3);
  await expect(page.locator('#diffPills .cr-pill')).toHaveCount(3);
  await expect(page.locator('#modePills [data-mode="zen"]')).toHaveClass(/is-on/);
  await expect(page.locator('#diffPills [data-diff="normal"]')).toHaveClass(/is-on/);
  await expect(page.locator('#extraK')).toHaveText('Mode');
  await expect(page.locator('#extraV')).toHaveText('Endless');
  await expect(page.locator('#bestV')).toHaveText('0');
  await expect(page.locator('#scoreV')).toHaveText('0');
  await expect(page.locator('#accV')).toHaveText('—');
  await expect(page.locator('#comboV')).toHaveText('×1');

  await page.evaluate(() => window.__CROQUET__.setManual(true));
  await page.click('#btnStart');
  await expect(page.locator('#ovStart')).toBeHidden();
  expect((await page.evaluate(() => window.__CROQUET__.game())).status).toBe('running');
  await expect(page.locator('#app')).toHaveAttribute('data-status', 'running');

  // Perfect hit via Space (startPractice focuses the canvas).
  await page.evaluate(() => window.__CROQUET__.setPhase(0.82));
  await page.keyboard.press('Space');
  await expect(page.locator('#scoreV')).toHaveText('150');
  await expect(page.locator('#stitchV')).toHaveText('1');
  await expect(page.locator('#accV')).toHaveText('100%');
  await expect(page.locator('#comboV')).toHaveText('×1');
  await expect(page.locator('#bestV')).toHaveText('150');
  await expect.poll(() => page.evaluate(() => window.__CROQUET__.sceneDebug().practice.swatchCount)).toBe(1);
  const floats = await page.evaluate(() => document.getElementById('floatLayer').textContent);
  expect(floats).toContain('PERFECT +150');
  let state = await page.evaluate(() => window.__CROQUET__.game());
  expect(state.fabric).toEqual(['perfect']);
  expect(state.period).toBe(1500 - 26);
  expect((await stored(page)).best.zen.normal).toBe(150);

  // Good hit (70 ms off target): 80 points, mint tile, accuracy stays 100%.
  const goodEvents = await simHit(page, 70);
  expect(goodEvents[0]).toMatchObject({ type: 'hit', grade: 'good', points: 80 });
  await expect(page.locator('#scoreV')).toHaveText('230');
  await expect(page.locator('#stitchV')).toHaveText('2');
  await expect.poll(() => page.evaluate(() => window.__CROQUET__.sceneDebug().practice.swatchCount)).toBe(2);
  expect((await page.evaluate(() => window.__CROQUET__.game())).fabric).toEqual(['perfect', 'good']);

  // Missed tap resets combo and lowers accuracy.
  const missEvents = await simHit(page, -500);
  expect(missEvents[0]).toMatchObject({ type: 'miss', reason: 'tap' });
  await expect(page.locator('#scoreV')).toHaveText('230');
  await expect(page.locator('#stitchV')).toHaveText('3');
  await expect(page.locator('#accV')).toHaveText('67%');
  await expect(page.locator('#comboV')).toHaveText('×1');
  expect((await page.evaluate(() => document.getElementById('floatLayer').textContent))).toContain('Missed!');
  const missDbg = await page.evaluate(() => window.__CROQUET__.sceneDebug().practice);
  expect(missDbg.swatchCount).toBe(2, 'misses do not add swatch tiles');

  // Build a 5-hit combo: multiplier becomes x2 and the 6th hit scores 300.
  for (let i = 0; i < 5; i += 1) {
    const ev = await simHit(page, 0);
    expect(ev[0]).toMatchObject({ type: 'hit', grade: 'perfect' });
  }
  await expect(page.locator('#comboV')).toHaveText('×2');
  await expect(page.locator('#scoreV')).toHaveText('1,130');
  await simHit(page, 0);
  await expect(page.locator('#scoreV')).toHaveText('1,430');
  await expect(page.locator('#comboV')).toHaveText('×2');
  await expect(page.locator('#stitchV')).toHaveText('9');
  await expect(page.locator('#accV')).toHaveText('89%');
  await expect(page.locator('#bestV')).toHaveText('1,430');
  await expect.poll(() => page.evaluate(() => window.__CROQUET__.sceneDebug().practice.swatchCount)).toBe(8);
  expect((await stored(page)).best.zen.normal).toBe(1430);

  // Pause with P: clock and phase freeze; resume with button and keyboard.
  await page.locator('#practiceCanvas').focus();
  await page.keyboard.press('p');
  await expect(page.locator('#ovPause')).toBeVisible();
  await expect(page.locator('#ovPause h3')).toHaveText('Paused');
  expect((await page.evaluate(() => window.__CROQUET__.game())).status).toBe('paused');
  const frozen = await page.evaluate(() => {
    const A = window.__CROQUET__;
    const before = { phase: A.game().phase, score: A.game().score, elapsed: A.game().elapsed };
    A.tick(0.5, false);
    const ignored = A.tapPractice();
    const after = A.game();
    return { before, after: { phase: after.phase, score: after.score, elapsed: after.elapsed }, ignored };
  });
  expect(frozen.ignored).toEqual([]);
  expect(frozen.after.phase).toBe(frozen.before.phase);
  expect(frozen.after.score).toBe(frozen.before.score);
  expect(frozen.after.elapsed).toBe(frozen.before.elapsed);

  await page.click('#btnResume');
  await expect(page.locator('#ovPause')).toBeHidden();
  expect((await page.evaluate(() => window.__CROQUET__.game())).status).toBe('running');

  // Cycle wrap while a hit is armed does not count as a miss.
  const wrap = await page.evaluate(() => {
    const A = window.__CROQUET__;
    const g = A.game();
    g.cycleHit = false;
    A.setPhase(0.82);
    A.tapPractice();
    const missBefore = g.miss;
    const dt = ((1 - g.phase) + 0.05) * g.period / 1000;
    A.tick(dt, false);
    return { missBefore, missAfter: g.miss, cycleHit: g.cycleHit, phase: g.phase };
  });
  expect(wrap.missAfter).toBe(wrap.missBefore);
  expect(wrap.cycleHit).toBe(false);
  expect(wrap.phase).toBeLessThan(0.6);

  // Unravel resets the run but keeps the saved best.
  await page.click('#btnUnravel');
  await expect(page.locator('#ovStart')).toBeVisible();
  await expect(page.locator('#scoreV')).toHaveText('0');
  await expect(page.locator('#stitchV')).toHaveText('0');
  await expect(page.locator('#accV')).toHaveText('—');
  await expect(page.locator('#bestV')).toHaveText('1,730');
  await expect.poll(() => page.evaluate(() => window.__CROQUET__.sceneDebug().practice.swatchCount)).toBe(0);
  await expect(page.locator('#app')).toHaveAttribute('data-status', 'idle');

  // Pointer tap on the canvas (fresh zen run) scores a perfect hit.
  await page.click('#btnStart');
  await page.evaluate(() => {
    const A = window.__CROQUET__;
    A.game().cycleHit = false;
    A.setPhase(0.82);
  });
  await page.locator('#practiceCanvas').click({ position: { x: 140, y: 140 } });
  await expect(page.locator('#scoreV')).toHaveText('150');
  await expect(page.locator('#stitchV')).toHaveText('1');
  await page.click('#btnUnravel');

  // Timed mode + Hard: countdown ends at zero, stats overlay and record saved.
  await page.click('#modePills [data-mode="timed"]');
  await expect(page.locator('#modePills [data-mode="timed"]')).toHaveClass(/is-on/);
  await expect(page.locator('#extraK')).toHaveText('Time');
  await expect(page.locator('#extraV')).toHaveText('60s');
  await expect(page.locator('#ovStart')).toBeVisible();
  await page.click('#diffPills [data-diff="hard"]');
  await expect(page.locator('#diffPills [data-diff="hard"]')).toHaveClass(/is-on/);
  expect((await page.evaluate(() => window.__CROQUET__.game())).period).toBe(1250);

  await page.click('#btnStart');
  await simHit(page, 0);
  await expect(page.locator('#scoreV')).toHaveText('150');
  await expect(page.locator('#bestV')).toHaveText('150');
  await page.evaluate(() => window.__CROQUET__.tick(61, false));
  await expect(page.locator('#ovOver')).toBeVisible();
  await expect(page.locator('#overTitle')).toHaveText('Session complete!');
  await expect(page.locator('#overSub')).toHaveText('Time’s up — here’s your swatch.');
  await expect(page.locator('#newBest')).toBeVisible();
  await expect(page.locator('#overStats')).toContainText('150');
  await expect(page.locator('#overStats')).toContainText('Stitches');
  expect((await page.evaluate(() => window.__CROQUET__.game())).status).toBe('over');
  const timedState = await stored(page);
  expect(timedState.best.timed.hard).toBe(150);

  // Play again restarts the same mode/difficulty; Escape resumes from pause.
  await page.click('#btnAgain');
  await expect(page.locator('#ovOver')).toBeHidden();
  const again = await page.evaluate(() => window.__CROQUET__.game());
  expect(again.status).toBe('running');
  expect(again.mode).toBe('timed');
  expect(again.diff).toBe('hard');
  expect(again.score).toBe(0);
  await page.keyboard.press('p');
  await expect(page.locator('#ovPause')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#ovPause')).toBeHidden();
  expect((await page.evaluate(() => window.__CROQUET__.game())).status).toBe('running');
  await page.click('#btnUnravel');

  // Levels + Easy: 5 stages with growing goals, final win and best record.
  await page.click('#modePills [data-mode="levels"]');
  await page.click('#diffPills [data-diff="easy"]');
  await expect(page.locator('#extraK')).toHaveText('Level');
  await expect(page.locator('#extraV')).toHaveText('1/5 · 0/12');
  expect((await page.evaluate(() => window.__CROQUET__.game())).period).toBe(1800);

  const log = await page.evaluate(() => {
    const A = window.__CROQUET__;
    A.setManual(true);
    A.startPractice();
    const g = A.game();
    const log = [];
    const hitMany = (n) => {
      for (let i = 0; i < n; i += 1) {
        g.cycleHit = false;
        g.phase = 0.82;
        A.tapPractice();
      }
    };
    hitMany(12);
    log.push({ level: g.level, goal: g.levelGoal, hits: g.stitches, status: g.status, levelHits: g.levelHits });
    hitMany(16);
    log.push({ level: g.level, goal: g.levelGoal, hits: g.stitches, status: g.status, levelHits: g.levelHits });
    hitMany(72);
    log.push({
      level: g.level, goal: g.levelGoal, hits: g.stitches, status: g.status,
      won: g.won, score: g.score, maxCombo: g.maxCombo
    });
    return log;
  });
  expect(log[0]).toMatchObject({ level: 2, goal: 16, hits: 12, status: 'running', levelHits: 0 });
  expect(log[1]).toMatchObject({ level: 3, goal: 20, hits: 28, status: 'running', levelHits: 0 });
  expect(log[2]).toMatchObject({ level: 5, goal: 28, hits: 100, status: 'over', won: true, maxCombo: 100 });
  expect(log[2].score).toBe(68100);
  await expect(page.locator('#ovOver')).toBeVisible();
  await expect(page.locator('#overTitle')).toHaveText('Pattern complete!');
  await expect(page.locator('#overSub')).toHaveText('You finished all 5 levels!');
  await expect(page.locator('#newBest')).toBeVisible();
  await expect(page.locator('#overStats')).toContainText('100%');
  const levelsState = await stored(page);
  expect(levelsState.best.levels.easy).toBe(68100);
  expect(levelsState.best.zen.normal).toBe(1730);

  // Settings: progress summary and records reset with confirmation.
  await page.click('#settingsBtn');
  await expect(page.locator('#settingsModal')).toBeVisible();
  await expect(page.locator('#settingsProgress')).toHaveText('0/7 stitches mastered · 1 steps completed');
  await page.click('#resetRecordsBtn');
  await expect(page.locator('#confirmModal')).toBeVisible();
  await expect(page.locator('#confirmTitle')).toHaveText('Reset all records?');
  await expect(page.locator('#confirmText')).toHaveText('Best scores for every mode and speed will be cleared.');
  await page.click('#confirmCancel');
  expect((await stored(page)).best.levels.easy).toBe(68100);

  await page.click('#settingsBtn');
  await page.click('#resetRecordsBtn');
  await page.click('#confirmOk');
  await expect(page.locator('#toastMsg')).toHaveText('Records reset.');
  const cleared = await stored(page);
  for (const mode of ['zen', 'timed', 'levels']) {
    expect(cleared.best[mode]).toEqual({ easy: 0, normal: 0, hard: 0 });
  }
  await expect(page.locator('#newBest')).toBeHidden();
  await page.click('#btnAgain');
  await page.click('#btnUnravel');
  await expect(page.locator('#bestV')).toHaveText('0');

  expect(external, external.join('\n')).toEqual([]);
  expect(errors).toEqual([]);
});

test('practice: legacy storage migrates, and practice state seeds survive reload', async ({ page }) => {
  const errors = collectErrors(page);
  await openApp(page, {
    seed: {
      crochet_progress_v2: '{"magic":2,"chain":4}',
      crochet_sound_v2: '0',
      crochet_best_v2_zen_easy: '360',
      crochet_best_v2_levels_hard: '1200'
    }
  });
  await waitLearn(page);
  const s = await stored(page);
  expect(s).toMatchObject({
    version: 2,
    progress: { magic: 2, chain: 4 },
    prefs: { sound: false }
  });
  expect(s.best.zen.easy).toBe(360);
  expect(s.best.levels.hard).toBe(1200);
  await expect(page.locator('#soundBtn')).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('#soundIconUse')).toHaveAttribute('href', '#i-mute');
  await expect(page.locator('#masteryChip')).toHaveText('1/7 mastered');
  await expect(page.locator('[data-stitch="chain"] .cr-chip__done')).toBeVisible();
  await expect(page.locator('#capBadges')).toContainText('1/3 steps');

  await page.click('#tabPractice');
  await waitPractice(page);
  await page.click('#modePills [data-mode="zen"]');
  await page.click('#diffPills [data-diff="easy"]');
  await expect(page.locator('#bestV')).toHaveText('360');
  await page.click('#modePills [data-mode="levels"]');
  await page.click('#diffPills [data-diff="hard"]');
  await expect(page.locator('#bestV')).toHaveText('1,200');
  expect(errors).toEqual([]);
});

test('fallback: without WebGL learn shows Blender previews and practice uses the 2D table', async ({ page }) => {
  const errors = collectErrors(page);
  await page.addInitScript(() => {
    const orig = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function patched(type, ...args) {
      if (typeof type === 'string' && /webgl/i.test(type)) return null;
      return orig.call(this, type, ...args);
    };
  });
  await openApp(page, { theme: 'dark' });
  await page.waitForFunction(() => {
    const d = window.__CROQUET__ && window.__CROQUET__.sceneDebug();
    return Boolean(d && d.learnFallback === true);
  }, null, { timeout: 15000 });

  await expect(page.locator('#learnFallback')).toBeVisible();
  await expect(page.locator('#learnCanvas')).toBeHidden();
  await expect(page.locator('#learnLoading')).toBeHidden();
  await expect(page.locator('#learnResetView')).toBeHidden();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  const fb = await page.evaluate(() => {
    const A = window.__CROQUET__;
    return {
      debug: A.sceneDebug(),
      src: document.getElementById('learnPreview').getAttribute('src'),
      natural: document.getElementById('learnPreview').naturalWidth
    };
  });
  expect(fb.debug.webgl).toBe(false);
  expect(fb.debug.learnFallback).toBe(true);
  expect(fb.debug.learn).toBe(null);
  expect(fb.debug.practiceFallback).toBe(false);
  expect(fb.src).toBe('assets/stitches/knot.webp');
  await expect.poll(() => page.locator('#learnPreview').evaluate((img) => img.naturalWidth)).toBeGreaterThan(100);

  await page.click('[data-stitch="magic"]');
  await expect(page.locator('#capStep')).toHaveText('Step 1/4');
  await expect(page.locator('#learnPreview')).toHaveAttribute('src', 'assets/stitches/magic.webp');
  await expect.poll(() => page.locator('#learnPreview').evaluate((img) => img.naturalWidth)).toBeGreaterThan(100);
  await page.click('#btnNext');
  await expect(page.locator('#capStep')).toHaveText('Step 2/4');
  await expect(page.locator('#capTitle')).toHaveText('Hook into the ring, grab a strand');

  await page.click('#tabPractice');
  await page.waitForFunction(() => {
    const d = window.__CROQUET__ && window.__CROQUET__.sceneDebug();
    return Boolean(d && d.practiceFallback === true);
  }, null, { timeout: 15000 });
  await expect(page.locator('#practiceFallback')).toBeVisible();
  await expect(page.locator('#practiceFallbackCanvas')).toBeVisible();
  await expect(page.locator('#practiceCanvas')).toBeHidden();
  await expect(page.locator('#practiceLoading')).toBeHidden();
  await expect(page.locator('.cr-fallback-note')).toHaveText('WebGL is not available: using the 2D practice table.');
  const pfb = await page.evaluate(() => window.__CROQUET__.sceneDebug());
  expect(pfb.practice).toBe(null);
  expect(pfb.practiceFallback).toBe(true);
  expect(pfb.fallback2d).toMatchObject({ kind: 'fallback2d', loaded: true });
  expect(pfb.fallback2d.width).toBeGreaterThan(200);
  expect(pfb.fallback2d.height).toBeGreaterThan(200);

  await page.evaluate(() => window.__CROQUET__.setManual(true));
  await page.click('#btnStart');
  await expect(page.locator('#ovStart')).toBeHidden();
  await page.evaluate(() => {
    const A = window.__CROQUET__;
    A.game().cycleHit = false;
    A.setPhase(0.82);
  });
  await page.locator('#practiceFallbackCanvas').click({ position: { x: 100, y: 100 } });
  await expect(page.locator('#scoreV')).toHaveText('150');
  await expect(page.locator('#stitchV')).toHaveText('1');
  await expect(page.locator('#accV')).toHaveText('100%');
  const g = await page.evaluate(() => window.__CROQUET__.game());
  expect(g.fabric).toEqual(['perfect']);
  expect(g.status).toBe('running');
  await simHit(page, 70);
  await expect(page.locator('#scoreV')).toHaveText('230');
  await page.click('#btnUnravel');
  await expect(page.locator('#ovStart')).toBeVisible();
  expect(errors).toEqual([]);
});

test.describe('offline', () => {
  test.use({ serviceWorkers: 'allow' });

  test('service worker precaches the 3D shell, modules, vendor, GLB and icons for offline use', async ({ page, context }) => {
    const errors = collectErrors(page);
    // Seed stale caches from the same origin before the app registers its worker.
    await page.goto(`${APP}manifest.webmanifest`, { waitUntil: 'domcontentloaded' });
    await page.evaluate(async () => {
      for (const name of ['croquet-pwa-v1', 'crochet-simulator--0.1.0--oldbuild', 'unrelated-other-app--cache']) {
        const cache = await caches.open(name);
        await cache.put('/stale.txt', new Response('stale'));
      }
    });
    await lightGL(page, 20);
    await page.addInitScript(() => {
      try {
        localStorage.setItem('pf.lang', 'en');
        localStorage.setItem('pf.theme', 'light');
      } catch (err) { /* ignore */ }
    });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setDefaultTimeout(15000);
    await page.goto(`${APP}index.html`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => !!window.__CROQUET__, null, { timeout: 15000 });
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 20000 });

    const cached = await page.evaluate(async () => {
      const keys = await caches.keys();
      const name = keys.find((key) => key.startsWith('crochet-simulator--'));
      if (!name) return { name: null, keys, urls: [] };
      const cache = await caches.open(name);
      const requests = await cache.keys();
      return { name, keys, urls: requests.map((req) => new URL(req.url).pathname) };
    });
    expect(cached.name).toMatch(/^crochet-simulator--0\.2\.0--/);
    expect(cached.keys).toContain('unrelated-other-app--cache');
    expect(cached.keys).not.toContain('croquet-pwa-v1');
    expect(cached.keys).not.toContain('crochet-simulator--0.1.0--oldbuild');
    expect(cached.urls.length).toBeGreaterThanOrEqual(34);
    for (const needle of [
      '/projects/croquet/index.html',
      '/projects/croquet/css/app.css',
      '/projects/croquet/js/app.js',
      '/projects/croquet/js/stitches.js',
      '/projects/croquet/js/game.js',
      '/projects/croquet/js/storage.js',
      '/projects/croquet/js/i18n.js',
      '/projects/croquet/js/audio.js',
      '/projects/croquet/js/renderer3d.js',
      '/projects/croquet/js/fallback2d.js',
      '/projects/croquet/js/glass.js',
      '/projects/croquet/models/crochet.glb',
      '/projects/croquet/vendor/three.module.js',
      '/projects/croquet/vendor/three-addons/GLTFLoader.js',
      '/projects/croquet/vendor/three-addons/BufferGeometryUtils.js',
      '/projects/croquet/assets/hero.webp',
      '/projects/croquet/assets/stitches/magic.webp',
      '/projects/croquet/icons/icon-192.png',
      '/projects/croquet/icons/og-image.png',
      '/projects/croquet/manifest.webmanifest',
      '/projects/croquet/icon.svg',
      '/projects/_shared/shell.js',
      '/projects/_shared/tokens.css'
    ]) {
      expect(cached.urls, needle).toContain(needle);
    }

    await context.setOffline(true);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => !!window.__CROQUET__, null, { timeout: 15000 });
    await waitLearn(page);
    await expect(page.locator('h1')).toHaveText('Crochet Studio 3D');
    await page.click('[data-stitch="sc"]');
    await expect(page.locator('#capStep')).toHaveText('Step 1/4');
    await page.click('#tabPractice');
    await waitPractice(page);
    await page.evaluate(() => window.__CROQUET__.setManual(true));
    await page.click('#btnStart');
    await simHit(page, 0);
    await expect(page.locator('#scoreV')).toHaveText('150');
    await expect(page.locator('#stitchV')).toHaveText('1');
    await context.setOffline(false);
    expect(errors).toEqual([]);
  });
});
