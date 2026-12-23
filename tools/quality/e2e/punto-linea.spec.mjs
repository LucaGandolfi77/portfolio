import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';

/* PUNTO · LINEA runs on its Vite build (games/punto-linea/dist). The 3D diorama
   renders in software WebGL in CI, so we give generous timeouts and dispatch
   delegated clicks when the GPU loop is busy. */
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const DIST = join(ROOT, 'games', 'punto-linea', 'dist', 'index.html');
const APP = '/games/punto-linea/dist/';

test.skip(!existsSync(DIST), 'build the game first: cd games/punto-linea && npm run build');
test.use({ video: 'off', trace: 'off' });
test.setTimeout(240_000);

const SAVE_KEY = 'puntoLinea.save.v1';
const SETTINGS_KEY = 'puntoLinea.settings.v1';

async function tap(page, selector) {
  const loc = typeof selector === 'string' ? page.locator(selector).first() : selector;
  await loc.waitFor({ state: 'attached', timeout: 30_000 });
  await loc.dispatchEvent('click');
}

async function openTitle(page) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('response', (r) => {
    if (r.url().includes('/games/punto-linea/') && r.status() >= 400) errors.push(`${r.status()} ${r.url()}`);
  });
  await page.goto(APP, { waitUntil: 'domcontentloaded' });
  await expect(page.locator('[data-action="new-game"]')).toBeVisible({ timeout: 30_000 });
  return errors;
}

async function enterStory(page) {
  await tap(page, '[data-action="new-game"]');
  await expect(page.locator('[data-action="begin-story"]')).toBeVisible({ timeout: 20_000 });
  await tap(page, '[data-action="begin-story"]');
  await expect(page.locator('#app')).toHaveAttribute('data-screen', 'game', { timeout: 30_000 });
  await expect(page.locator('.story-panel')).toBeVisible({ timeout: 20_000 });
}

async function advanceToLesson(page) {
  for (let i = 0; i < 14; i += 1) {
    if (await page.locator('[data-action="start-lesson"]').count()) return;
    await tap(page, '[data-action="next-line"]');
    await page.waitForTimeout(120);
  }
  await expect(page.locator('[data-action="start-lesson"]')).toBeVisible();
}

async function seedSave(page, save) {
  await page.addInitScript(({ key, value }) => {
    localStorage.setItem(key, JSON.stringify(value));
  }, { key: SAVE_KEY, value: save });
}

test.describe('PUNTO · LINEA — L\'ultima voce', () => {
  test('title, localisation, audio toggle, settings, Blender kit and notebook', async ({ page }) => {
    const errors = await openTitle(page);
    await expect(page.locator('#app')).toHaveAttribute('data-lang', 'it');
    await expect(page.locator('html')).toHaveAttribute('lang', 'it');
    await expect(page.locator('.game-title')).toContainText('PUNTO');
    await expect(page.locator('.game-title')).toContainText('LINEA');
    await expect(page.locator('.game-sub')).toHaveText("L'ultima voce");
    await expect(page.locator('.title-copy .eyebrow')).toContainText('PWA narrativa Morse');
    await expect(page.locator('.title-postcard img')).toBeVisible();

    /* The Blender GLB diorama is really loaded (not the fallback). */
    await expect(page.locator('html')).toHaveAttribute('data-punto-linea-kit', 'loaded', { timeout: 60_000 });
    await expect(page.locator('html')).toHaveAttribute('data-punto-linea-webgl', /ready|restored/);

    /* Language switch IT -> EN -> IT. */
    await tap(page, '.title-top [data-action="set-lang"][data-lang="en"]');
    await expect(page.locator('#app')).toHaveAttribute('data-lang', 'en');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.locator('.game-title')).toContainText('DOT');
    await expect(page.locator('[data-action="new-game"]')).toContainText('New game');
    await expect(page.locator('.title-facts')).toContainText('Morse lessons');
    await tap(page, '.title-top [data-action="set-lang"][data-lang="it"]');
    await expect(page.locator('.game-title')).toContainText('PUNTO');
    await expect(page.locator('[data-action="new-game"]')).toContainText('Nuova partita');

    /* Sound toggle = lights-only mode. */
    await tap(page, '.title-top [data-action="toggle-audio"]');
    await expect(page.locator('#app')).toHaveAttribute('data-audio-mode', 'lights');
    await expect(page.locator('#app')).toHaveClass(/lights-only/);
    await tap(page, '.title-top [data-action="toggle-audio"]');
    await expect(page.locator('#app')).toHaveAttribute('data-audio-mode', 'sound');

    /* Settings modal: live sliders and persisted preferences. */
    await tap(page, '.title-top [data-action="set-lang"]');
    await expect(page.locator('#app')).toHaveAttribute('data-lang', 'it');
    await tap(page, '.title-top [data-action="set-lang"][data-lang="it"]');
    await tap(page, '[data-action="new-game"]');
    await expect(page.locator('[data-action="begin-story"]')).toBeVisible();
    await expect(page.locator('#app')).toHaveAttribute('data-screen', 'intro');
    await tap(page, '[data-action="begin-story"]');
    await expect(page.locator('#app')).toHaveAttribute('data-screen', 'game');
    await expect(page.locator('.story-panel')).toBeVisible();
    await expect(page.locator('.night-pill')).toContainText('Notte 1 di 5');
    await expect(page.locator('.night-ribbon')).toContainText('21 dicembre 1987');
    await expect(page.locator('.story-panel')).toHaveAttribute('data-speaker', 'narrator');

    /* Touch the living diorama: Briciola purrs and a caption appears. */
    await expect(page.locator('.diorama-dock')).toBeVisible();
    await expect(page.locator('[data-action="diorama-interact"]')).toHaveCount(4);
    await tap(page, '[data-action="diorama-interact"][data-target="cat"]');
    await expect(page.locator('.toast-root')).toContainText('Briciola');
    await expect(page.locator('.toast')).toContainText('fusa');

    await tap(page, '[data-action="open-notebook"]');
    await expect(page.locator('.modal-card')).toBeVisible();
    await expect(page.locator('.modal-card')).toHaveAttribute('aria-modal', 'true');
    await expect(page.locator('.note-entry').first()).toContainText('La stazione');
    await tap(page, '.tab[data-tab="polaroids"]');
    await expect(page.locator('.polaroid-card')).toHaveCount(5);
    await expect(page.locator('.polaroid-card.locked')).toHaveCount(5);
    await tap(page, '.tab[data-tab="alphabet"]');
    expect(await page.locator('.mastery-cell').count()).toBeGreaterThanOrEqual(38);
    await expect(page.locator('.mastery-cell').first()).toContainText('A');
    await tap(page, '.tab[data-tab="lessons"]');
    expect(await page.locator('.lesson-row').count()).toBe(24);
    await tap(page, '[data-action="close-modal"]');
    await expect(page.locator('.modal-card')).toHaveCount(0);

    /* Advance the opening scene to the first lesson. */
    await advanceToLesson(page);
    await expect(page.locator('.lesson-card')).toContainText('Lezione 1 di 24');
    await expect(page.locator('.lesson-card h2')).toHaveText('Tre tasti nel buio');
    await expect(page.locator('.symbol-chip')).toHaveCount(3);

    await tap(page, '[data-action="open-settings"]');
    const wpm = page.locator('input[data-setting="wpm"]');
    await wpm.evaluate((el) => {
      el.value = '10';
      el.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await expect(page.locator('[data-value-for="wpm"]')).toHaveText('10 WPM');
    const stored = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) || '{}'), SETTINGS_KEY);
    expect(stored.wpm).toBe(10);
    await page.locator('input[data-setting="largeText"]').evaluate((el) => el.click());
    await expect(page.locator('#app')).toHaveClass(/large-text/);
    await tap(page, '[data-action="close-modal"]');

    /* Save persisted on the device and the story can be resumed. */
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.locator('[data-action="continue-game"]')).toBeVisible({ timeout: 30_000 });
    await tap(page, '[data-action="continue-game"]');
    await expect(page.locator('.lesson-card')).toBeVisible({ timeout: 30_000 });
    expect(errors).toEqual([]);
  });

  test('completes the first lesson through listen, recognise, key and message', async ({ page }) => {
    const errors = await openTitle(page);
    await enterStory(page);
    await advanceToLesson(page);
    await tap(page, '[data-action="start-lesson"]');
    await expect(page.locator('.lesson-panel')).toHaveAttribute('data-lesson-phase', '0');
    await expect(page.locator('.drill-card')).toHaveCount(5);
    await expect(page.locator('.phase-pill')).toContainText('Ascolta');
    await expect(page.locator('.lesson-progress')).toHaveCount(0);
    await tap(page, '[data-action="lesson-next"]');

    /* Recognise E, T, I: make one mistake on E to check gentle feedback, then recover. */
    await expect(page.locator('.lesson-panel')).toHaveAttribute('data-lesson-phase', '1');
    const targets = ['E', 'T', 'I'];
    for (let idx = 0; idx < targets.length; idx += 1) {
      await expect(page.locator('.lesson-panel')).toHaveAttribute('data-lesson-phase', '1');
      const target = targets[idx];
      if (idx === 0) {
        await tap(page, '.choice-btn[data-choice="T"]');
        await expect(page.locator('.feedback.wrong')).toBeVisible();
        await expect(page.locator('.choice-btn[data-choice="T"]')).toBeDisabled();
      }
      await tap(page, `.choice-btn[data-choice="${target}"]`);
      await expect(page.locator('.feedback.correct')).toBeVisible();
      await expect(page.locator('.choice-btn.correct')).toContainText(target);
      await tap(page, '[data-action="lesson-next"]');
    }

    /* Write E (.) and T (-) with the dot/dash keys and send. */
    await expect(page.locator('.lesson-panel')).toHaveAttribute('data-lesson-phase', '2');
    await expect(page.locator('.write-prompt')).toContainText('E');
    await tap(page, '[data-action="write-send"]');
    await expect(page.locator('.feedback.wrong')).toBeVisible();
    await tap(page, '[data-action="key-element"][data-element="."]');
    await expect(page.locator('.write-display')).toHaveAttribute('data-write-input', '.');
    await tap(page, '[data-action="write-send"]');
    await expect(page.locator('.feedback.correct')).toBeVisible();
    await expect(page.locator('.feedback.correct')).toContainText('E');
    await tap(page, '[data-action="lesson-next"]');
    await expect(page.locator('.write-prompt')).toContainText('T');
    /* Hold the telegraph key long enough for a dash: ~3 units at 8 WPM. */
    const key = page.locator('.telegraph-key');
    await key.dispatchEvent('pointerdown', { pointerId: 7, pointerType: 'touch', isPrimary: true });
    await page.waitForTimeout(460);
    await key.dispatchEvent('pointerup', { pointerId: 7, pointerType: 'touch', isPrimary: true });
    await expect(page.locator('.write-display')).toHaveAttribute('data-write-input', '-');
    await tap(page, '[data-action="write-send"]');
    await expect(page.locator('.feedback.correct')).toContainText('T');
    await tap(page, '[data-action="lesson-next"]');

    /* Context: decode the received E and read the story explanation. */
    await expect(page.locator('.lesson-panel')).toHaveAttribute('data-lesson-phase', '3');
    await expect(page.locator('.radio-message code')).toHaveText('·');
    await tap(page, '.choice-btn[data-choice="I"]');
    await expect(page.locator('.feedback.wrong')).toBeVisible();
    await tap(page, '.choice-btn[data-choice="E"]');
    await expect(page.locator('.feedback.correct')).toContainText('Un punto solo');
    await tap(page, '[data-action="finish-lesson"]');

    await expect(page.locator('.lesson-complete')).toContainText('Lezione completata');
    await expect(page.locator('.summary-stats')).toContainText('%');
    await tap(page, '[data-action="continue-story"]');
    await expect(page.locator('.story-panel')).toBeVisible();
    await expect(page.locator('.hud-step')).toContainText('3/9');

    const save = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) || '{}'), SAVE_KEY);
    expect(save.progress.completedLessons).toContain('l01');
    expect(save.progress.solvedContexts).toContain('l01');
    expect(save.progress.solvedContexts.length).toBe(1);
    expect(save.mastery.T.level).toBeGreaterThanOrEqual(1);

    /* Reload resumes at the next scene, not at the title or first line. */
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.locator('[data-action="continue-game"]')).toBeVisible({ timeout: 30_000 });
    await tap(page, '[data-action="continue-game"]');
    await expect(page.locator('.story-panel')).toBeVisible({ timeout: 30_000 });
    await expect(page.locator('.hud-step')).toContainText('3/9');
    await expect(page.locator('.story-text')).toContainText('Punto, linea');
    expect(errors).toEqual([]);
  });

  test('telegraph key keyboard, lights-only, reduced motion and mobile touch targets', async ({ page }) => {
    await seedSave(page, { progress: { introSeen: true, night: 1, blockIndex: 1, completedLessons: [], notes: ['n-station'], flags: { introSeen: true } } });
    await page.addInitScript(({ key }) => {
      localStorage.setItem(key, JSON.stringify({ lang: 'it', lightsOnly: true, wpm: 8, farnsworth: 8, volume: 0.8, tone: 640, reducedMotion: 'auto', largeText: false, leftHanded: true }));
    }, { key: SETTINGS_KEY });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(APP, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('[data-action="continue-game"]')).toBeVisible({ timeout: 30_000 });
    await expect(page.locator('#app')).toHaveClass(/lights-only/);
    await expect(page.locator('#app')).toHaveClass(/reduced-motion/);
    await expect(page.locator('#app')).toHaveClass(/left-handed/);
    await expect(page.locator('#app')).toHaveAttribute('data-audio-mode', 'lights');
    await expect(page.locator('html')).toHaveAttribute('data-punto-linea-kit', 'loaded', { timeout: 60_000 });
    await tap(page, '[data-action="continue-game"]');
    await expect(page.locator('[data-action="start-lesson"]')).toBeVisible({ timeout: 30_000 });
    await tap(page, '[data-action="start-lesson"]');
    await expect(page.locator('.lesson-panel')).toHaveAttribute('data-lesson-phase', '0');
    await tap(page, '[data-action="lesson-next"]');

    /* Recognise with the physical keyboard (choice numbers 1-4). */
    for (const target of ['E', 'T', 'I']) {
      const buttons = await page.locator('.choice-btn').all();
      for (let i = 0; i < buttons.length; i += 1) {
        const choice = await buttons[i].getAttribute('data-choice');
        if (choice === target) {
          await page.keyboard.press(String(i + 1));
          break;
        }
      }
      await expect(page.locator('.feedback.correct')).toBeVisible();
      await tap(page, '[data-action="lesson-next"]');
    }

    /* Write with the keyboard: ArrowLeft is dot, ArrowRight is dash, Backspace clears. */
    await expect(page.locator('.lesson-panel')).toHaveAttribute('data-lesson-phase', '2');
    await page.keyboard.press('ArrowLeft');
    await expect(page.locator('.write-display')).toHaveAttribute('data-write-input', '.');
    await tap(page, '[data-action="write-send"]');
    await expect(page.locator('.feedback.correct')).toContainText('E');
    await tap(page, '[data-action="lesson-next"]');
    await page.keyboard.press('ArrowLeft');
    await expect(page.locator('.write-display')).toHaveAttribute('data-write-input', '.');
    await page.keyboard.press('Backspace');
    await expect(page.locator('.write-display')).toHaveAttribute('data-write-input', '');
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('.write-display')).toHaveAttribute('data-write-input', '-');
    await tap(page, '[data-action="write-send"]');
    await expect(page.locator('.feedback.correct')).toContainText('T');

    /* Touch targets stay usable on the mobile project too. */
    const box = await page.locator('.key-element.dot').boundingBox();
    expect(box.width).toBeGreaterThanOrEqual(44);
    expect(box.height).toBeGreaterThanOrEqual(44);
    const keyBox = await page.locator('.telegraph-key').boundingBox();
    expect(keyBox.width).toBeGreaterThanOrEqual(100);
    expect(keyBox.height).toBeGreaterThanOrEqual(80);
    expect(errors).toEqual([]);
  });

  test('ending variants, open station practice hub, free key and adaptive review', async ({ page }) => {
    const completedLessons = Array.from({ length: 24 }, (_, i) => `l${String(i + 1).padStart(2, '0')}`);
    const solvedContexts = completedLessons.slice(0, 12);
    const mastery = {};
    for (const sym of ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M', 'N', 'O', 'P', 'Q', 'R', 'S', 'T']) {
      mastery[sym] = { level: 4, attempts: 6, correct: 6, streak: 5, lastSeen: 10, due: 0 };
    }
    const today = new Date();
    const dayStr = (offset) => {
      const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() + offset);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    };
    await seedSave(page, {
      progress: {
        introSeen: true, night: 5, blockIndex: 0, completedLessons, solvedContexts,
        notes: ['n-station', 'n-briciola', 'n-notebook', 'n-bianca', 'n-clear-air', 'n-school'],
        polaroids: ['p1', 'p2', 'p3', 'p4'],
        activity: { [dayStr(0)]: 360000, [dayStr(-1)]: 240000, [dayStr(-2)]: 60000 },
        flags: { introSeen: true, storyDone: true, endingSeen: true },
        stats: { signalsHeard: 120, signalsSent: 40, correct: 90, mistakes: 12, keyPresses: 260, listeningMs: 420000 }
      },
      mastery, bestSpeedWpm: 8
    });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(APP, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('[data-action="continue-game"]')).toBeVisible({ timeout: 30_000 });
    await tap(page, '[data-action="continue-game"]');
    await expect(page.locator('#app')).toHaveAttribute('data-screen', 'ending', { timeout: 30_000 });
    await expect(page.locator('.ending-title')).toHaveText('ARIA SERENA');
    await expect(page.locator('.ending-body p')).toHaveCount(3);
    await expect(page.locator('.ending-body')).toContainText('Bianca è viva');
    await expect(page.locator('.ending-code')).toHaveCount(3);
    await expect(page.locator('.ending-codes')).toContainText('CQ CQ DE I4RON K');
    await expect(page.locator('.ending-codes')).toContainText('ARIA SERENA');
    await expect(page.locator('.ending-codes')).toContainText('73 TU');
    await expect(page.locator('.ending-variant')).toHaveCount(2);
    await expect(page.locator('.ending-variants')).toContainText('Maestra di ascolto');
    await expect(page.locator('.ending-variants')).toContainText('La targa di Ronciglio');
    await tap(page, '[data-action="play-end-code"]');
    await tap(page, '[data-action="open-practice"]');
    await expect(page.locator('#app')).toHaveAttribute('data-screen', 'practice');
    await expect(page.locator('.practice-card')).toHaveCount(6);
    await expect(page.locator('.practice-grid')).toContainText('Ascolto rapido');
    await expect(page.locator('.practice-grid')).toContainText('Dettato');
    await expect(page.locator('.practice-grid')).toContainText('QSO guidato');
    await expect(page.locator('.stat-grid')).toContainText('20');

    /* Progress notebook: heatmap, weakest signals, suggested WPM, goals. */
    await tap(page, '[data-action="open-progress"]');
    await expect(page.locator('#app')).toHaveAttribute('data-screen', 'progress');
    await expect(page.locator('.progress-screen')).toBeVisible();
    await expect(page.locator('.heat-cell')).toHaveCount(28);
    await expect(page.locator('.progress-kpi')).toHaveCount(4);
    await expect(page.locator('.progress-kpis')).toContainText('4/5');
    await expect(page.locator('.progress-kpis')).toContainText('8 WPM');
    await expect(page.locator('.weakest-cell').first()).toBeVisible();
    await expect(page.locator('.goal-row')).toHaveCount(3);
    await expect(page.locator('.goal-row.done')).toHaveCount(1);
    await expect(page.locator('.progress-wpm')).toContainText('8.5 WPM');
    await tap(page, '[data-action="apply-wpm"]');
    const applied = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) || '{}'), SETTINGS_KEY);
    expect(applied.wpm).toBe(8.5);
    await tap(page, '.progress-actions [data-action="open-practice"]');
    await expect(page.locator('.practice-card')).toHaveCount(6);

    /* Free key: tap a dot, wait for the letter boundary and read E. */
    await tap(page, '[data-action="start-mode"][data-mode="free"]');
    await expect(page.locator('[data-practice-kind="free"]')).toBeVisible();
    await tap(page, '[data-action="free-element"][data-element="."]');
    await expect(page.locator('.free-current')).toContainText('·');
    await page.waitForTimeout(1350);
    await expect(page.locator('[data-free-text]')).toHaveText('E');
    await tap(page, '[data-action="mode-quit"]');
    await expect(page.locator('.practice-card')).toHaveCount(6);

    /* Guided QSO: first reply is I4RON, entered with dot/dash buttons. */
    await tap(page, '[data-action="start-mode"][data-mode="qso"]');
    await expect(page.locator('[data-practice-kind="qso"]')).toBeVisible();
    await expect(page.locator('.qso-heard')).toContainText('CQ CQ DE I4RON K');
    await tap(page, '[data-action="qso-hint"]');
    await expect(page.locator('.qso-hint')).toContainText('I4RON');
    for (const el of ['..', '....-', '.-.', '---', '-.']) {
      for (const ch of el) await tap(page, `[data-action="qso-element"][data-element="${ch}"]`);
    }
    await tap(page, '[data-action="qso-send"]');
    await expect(page.locator('.feedback.correct')).toContainText('I4RON');
    await expect(page.locator('[data-action="qso-next"]')).toBeVisible();
    await tap(page, '[data-action="mode-quit"]');

    /* Adaptive review: eight weakest/due signals, solved via options. */
    await tap(page, '[data-action="start-mode"][data-mode="review"]');
    await expect(page.locator('[data-practice-kind="quiz"]')).toBeVisible();
    for (let q = 0; q < 8; q += 1) {
      if (await page.locator('.practice-results').count()) break;
      const choiceCount = await page.locator('.choice-btn:not([disabled])').count();
      for (let i = 0; i < choiceCount; i += 1) {
        if (await page.locator('.practice-results').count()) break;
        if (await page.locator('.feedback.correct').count()) break;
        const btn = page.locator('.choice-btn:not([disabled])').first();
        await btn.dispatchEvent('click');
        await page.waitForTimeout(60);
      }
      if (await page.locator('[data-action="quiz-next"]').count()) await tap(page, '[data-action="quiz-next"]');
      await page.waitForTimeout(120);
    }
    await expect(page.locator('.practice-results')).toBeVisible({ timeout: 30_000 });
    await expect(page.locator('.practice-results')).toContainText('Risultato');
    await tap(page, '[data-action="mode-quit"]');
    await expect(page.locator('.practice-card')).toHaveCount(6);
    expect(errors).toEqual([]);
  });

  test('dictation tapes and adaptive dictation in the open station', async ({ page }) => {
    const completedLessons = Array.from({ length: 24 }, (_, i) => `l${String(i + 1).padStart(2, '0')}`);
    await seedSave(page, {
      progress: { introSeen: true, night: 5, blockIndex: 0, completedLessons, notes: ['n-station'], flags: { introSeen: true, storyDone: true, endingSeen: true }, stats: { signalsHeard: 100, signalsSent: 20, correct: 80, mistakes: 5, keyPresses: 120, listeningMs: 300000 } },
      bestSpeedWpm: 8
    });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(APP, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('[data-action="continue-game"]')).toBeVisible({ timeout: 30_000 });
    await tap(page, '[data-action="continue-game"]');
    await expect(page.locator('.ending-screen')).toBeVisible({ timeout: 30_000 });
    await tap(page, '[data-action="open-practice"]');
    await expect(page.locator('.practice-card')).toHaveCount(6);

    await tap(page, '[data-action="start-mode"][data-mode="dictation"]');
    await expect(page.locator('[data-practice-kind="dictation-menu"]')).toBeVisible();
    await expect(page.locator('.tape-card[data-action="start-tape"]')).toHaveCount(12);
    await expect(page.locator('.tape-card.locked')).toHaveCount(0);
    await expect(page.locator('[data-action="start-adaptive"]')).toBeVisible();

    /* First tape: three groups, typed and checked one by one. */
    await tap(page, '.tape-card[data-action="start-tape"][data-tape="t01"]');
    await expect(page.locator('.dictation-panel[data-adaptive="false"]')).toBeVisible();
    for (const [i, group] of ['SERA', 'MARE', 'DORA'].entries()) {
      await expect(page.locator('.quiz-meta')).toContainText(`${i + 1}/3`);
      await expect(page.locator('[data-dictation-input]')).toBeVisible();
      await page.locator('[data-dictation-input]').fill(group.toLowerCase());
      await tap(page, '[data-action="dictation-check"]');
      await expect(page.locator('[data-dictation-result]')).toBeVisible();
      await expect(page.locator('.dictation-result.correct')).toBeVisible();
      await expect(page.locator('.dictation-chars .char.ok')).toHaveCount(group.length);
      await tap(page, '[data-action="dictation-next"]');
    }
    await expect(page.locator('.practice-results')).toBeVisible({ timeout: 15_000 });
    await expect(page.locator('.practice-results')).toContainText('Nastro completato');
    await expect(page.locator('.practice-results')).toContainText('3/3');
    const history = await page.evaluate(() => JSON.parse(localStorage.getItem('puntoLinea.practice.v1') || '{}'));
    expect(history.history.at(-1).mode).toBe('dictation');
    await tap(page, '[data-action="mode-quit"]');
    await expect(page.locator('.practice-card')).toHaveCount(6);

    /* Adaptive dictation: a wrong transcription makes the speed ease down gently. */
    await tap(page, '[data-action="start-mode"][data-mode="dictation"]');
    await tap(page, '[data-action="start-adaptive"]');
    await expect(page.locator('.dictation-panel[data-adaptive="true"]')).toBeVisible();
    await expect(page.locator('.dictation-speed')).toContainText('8 WPM');
    await page.waitForTimeout(350);
    await page.locator('[data-dictation-input]').fill('ZZZZZZ');
    await tap(page, '[data-action="dictation-check"]');
    await expect(page.locator('[data-dictation-result]')).toBeVisible();
    await expect(page.locator('.dictation-adaptive-note')).toContainText('7.5 WPM');
    await expect(page.locator('.dictation-speed')).toContainText('7.5 WPM');
    await tap(page, '[data-action="mode-quit"]');
    await expect(page.locator('.practice-card')).toHaveCount(6);
    expect(errors).toEqual([]);
  });

  test('transmits the final message on the key and reaches the ending', async ({ page }) => {
    const completedLessons = Array.from({ length: 24 }, (_, i) => `l${String(i + 1).padStart(2, '0')}`);
    await seedSave(page, {
      progress: {
        introSeen: true, night: 5, blockIndex: 6, completedLessons, solvedContexts: completedLessons.slice(0, 8),
        notes: ['n-station'], flags: { introSeen: true },
        stats: { signalsHeard: 80, signalsSent: 20, correct: 60, mistakes: 6, keyPresses: 90, listeningMs: 240000 }
      },
      mastery: { "73": { level: 4, attempts: 6, correct: 6, streak: 5, lastSeen: 5, due: 40 }, A: { level: 4, attempts: 6, correct: 6, streak: 5, lastSeen: 5, due: 40 } },
      bestSpeedWpm: 8
    });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(APP, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('[data-action="continue-game"]')).toBeVisible({ timeout: 30_000 });
    await tap(page, '[data-action="continue-game"]');
    await expect(page.locator('.finale-panel')).toHaveAttribute('data-finale-stage', '0', { timeout: 30_000 });
    await expect(page.locator('.finale-panel')).toContainText("L'ultima voce");
    await expect(page.locator('.finale-panel')).toContainText('ARIA SERENA');

    /* Empty send gives gentle feedback, then show the code. */
    await tap(page, '[data-action="finale-send"]');
    await expect(page.locator('.feedback.wrong')).toBeVisible();
    await tap(page, '[data-action="finale-hint"]');
    await expect(page.locator('[data-finale-code]')).toContainText('·');

    const MORSE = { A: '.-', R: '.-.', I: '..', S: '...', E: '.', N: '-.', '7': '--...', '3': '...--' };
    const rhythm = (text) => text.replace(/ /g, '').split('').map((ch) => MORSE[ch]).join('');
    const keyIn = async (text) => {
      for (const el of rhythm(text)) {
        await tap(page, `[data-action="finale-element"][data-element="${el}"]`);
      }
    };

    /* Message 1: ARIA SERENA, then message 2: 73. */
    await keyIn('ARIA SERENA');
    await expect(page.locator('.write-display')).toHaveAttribute('data-finale-input', rhythm('ARIA SERENA'));
    await tap(page, '[data-action="finale-send"]');
    await expect(page.locator('.finale-panel')).toHaveAttribute('data-finale-stage', '1');
    await expect(page.locator('.write-prompt')).toContainText('73');
    await keyIn('73');
    await tap(page, '[data-action="finale-send"]');
    await expect(page.locator('.finale-panel')).toHaveAttribute('data-finale-stage', '2');
    await expect(page.locator('.finale-answer-text')).toContainText('I4RON DE MICHELE. ARIA SERENA. 73, VIOLA. K.');
    await expect(page.locator('.finale-incoming code')).toContainText('·');
    await tap(page, '[data-action="finale-replay"]');
    await tap(page, '[data-action="finale-continue"]');

    /* The last scene closes the fifth night and opens the ending. */
    await expect(page.locator('.story-panel')).toBeVisible({ timeout: 15_000 });
    await expect(page.locator('.night-pill')).toContainText('Notte 5 di 5');
    for (let i = 0; i < 4; i += 1) {
      if (await page.locator('.story-panel').count()) await tap(page, '[data-action="next-line"]');
    }
    await expect(page.locator('.chapter-overlay')).toBeVisible({ timeout: 15_000 });
    await tap(page, '[data-action="finish-night"]');
    await expect(page.locator('.ending-title')).toHaveText('ARIA SERENA', { timeout: 15_000 });
    const saved = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) || '{}'), SAVE_KEY);
    expect(saved.progress.flags.storyDone).toBe(true);
    expect(saved.progress.polaroids).toContain('p5');
    expect(errors).toEqual([]);
  });
});
