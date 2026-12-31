import { expect, test } from '@playwright/test';
import { lightGL } from './helpers/light-gl.mjs';

const APP = '/projects/soundscape-studio/';
const STATE_KEY = 'pf.soundscape.state';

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
          if (localStorage.getItem(key) == null) {
            localStorage.setItem(key, typeof value === 'string' ? value : JSON.stringify(value));
          }
        }
      }
    } catch (err) { /* ignore */ }
  }, { lang: options.lang || 'en', theme: options.theme || 'light', seed: options.seed || null });
  page.setDefaultTimeout(15000);
  await page.goto(`${APP}index.html`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!window.__SOUNDSCAPE__, null, { timeout: 15000 });
}

async function waitScene(page) {
  await page.waitForFunction(() => {
    const d = window.__SOUNDSCAPE__ && window.__SOUNDSCAPE__.sceneDebug();
    return Boolean(d && d.scene && d.scene.loaded);
  }, null, { timeout: 30000 });
}

async function stored(page) {
  return page.evaluate((key) => {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  }, STATE_KEY);
}

async function shellSelect(page, selector, value) {
  if (!(await page.locator(selector).isVisible())) await page.locator('.pf-shell__menu-btn').click();
  await page.locator(selector).selectOption(value);
  if (await page.locator('.pf-shell__menu-btn').getAttribute('aria-expanded') === 'true') {
    await page.locator('.pf-shell__menu-btn').click();
  }
}

async function setRange(page, selector, value) {
  await page.locator(selector).evaluate((el, v) => {
    el.value = String(v);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }, value);
}

test('studio: 3D diorama, layer mixer, presets, play/stop, saved mixes, timer, language and theme', async ({ page }) => {
  const errors = collectErrors(page);
  const external = watchExternal(page);
  await openApp(page);
  await waitScene(page);

  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect(page.locator('.pf-shell__title')).toHaveText('Soundscape Studio 3D');
  await expect(page).toHaveTitle('Soundscape Studio 3D — Ambient Atelier');
  await expect(page.locator('h1')).toHaveCount(1);
  await expect(page.locator('h1')).toHaveText('Soundscape Studio 3D');

  const meta = await page.evaluate(() => {
    const glass = getComputedStyle(document.querySelector('.ss-top'));
    const card = getComputedStyle(document.querySelector('.ss-card'));
    const stage = getComputedStyle(document.querySelector('#stageWrap'));
    return {
      backdrop: glass.backdropFilter || glass.webkitBackdropFilter || '',
      radius: parseFloat(glass.borderRadius),
      cardRadius: parseFloat(card.borderRadius),
      stageRadius: parseFloat(stage.borderRadius),
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      bodyBg: getComputedStyle(document.body).backgroundColor,
      ambient: !!document.querySelector('.ss-ambient'),
      viewport: document.querySelector('meta[name="viewport"]').content,
      manifest: document.querySelector('link[rel="manifest"]').getAttribute('href'),
      skipHidden: document.querySelector('.pf-skip').getBoundingClientRect().bottom <= 0
    };
  });
  expect(meta.backdrop).toContain('blur');
  expect(meta.radius).toBeGreaterThanOrEqual(20);
  expect(meta.cardRadius).toBeGreaterThanOrEqual(20);
  expect(meta.stageRadius).toBeGreaterThanOrEqual(18);
  expect(meta.overflow).toBeLessThanOrEqual(1);
  expect(meta.bodyBg).toBe('rgb(237, 245, 240)');
  expect(meta.ambient).toBe(true);
  expect(meta.viewport).not.toContain('user-scalable=no');
  expect(meta.viewport).not.toContain('maximum-scale=1');
  expect(meta.manifest).toBe('./manifest.webmanifest');
  expect(meta.skipHidden).toBe(true);

  const dbg = await page.evaluate(() => window.__SOUNDSCAPE__.sceneDebug());
  expect(dbg.webgl).toBe(true);
  expect(dbg.sceneMode).toBe('3d');
  expect(dbg.scene.kind).toBe('diorama3d');
  expect(dbg.scene.loaded).toBe(true);
  expect(dbg.scene.nodes).toBeGreaterThanOrEqual(100);
  expect(dbg.scene.triangles).toBeGreaterThan(3000);
  expect(dbg.scene.zones).toEqual(['rain', 'forest', 'ocean', 'fire', 'night', 'stream']);
  expect(dbg.scene.layerTargets).toEqual({ rain: 0.55, forest: 0.55, ocean: 0.55, fire: 0.45, night: 0.5, stream: 0.5 });
  expect(dbg.scene.reducedMotion).toBe(true);
  await expect(page.locator('#app')).toHaveAttribute('data-scene', '3d');
  await expect(page.locator('#dioramaCanvas')).toBeVisible();
  await expect(page.locator('#stageLoading')).toBeHidden();
  await expect(page.locator('#stageFallback')).toBeHidden();
  await expect(page.locator('#stageBadge')).toHaveText('Blender 3D · 6 ambient layers');
  await expect(page.locator('#stageHint')).toContainText('Drag to orbit');

  // Initial glass-garden mix and UI structure.
  let state = await page.evaluate(() => window.__SOUNDSCAPE__.state());
  expect(state.status).toBe('ready');
  expect(state.playing).toBe(false);
  expect(state.activeIds).toEqual(['rain', 'forest', 'ocean', 'fire', 'night', 'stream']);
  expect(state.presetId).toBe('glass-garden');
  expect(state.settings.master).toBe(0.8);
  expect(state.settings.timerMinutes).toBe(25);
  expect(state.timer.status).toBe('idle');
  await expect(page.locator('#statusPill')).toHaveAttribute('data-status', 'ready');
  await expect(page.locator('#statusText')).toHaveText('Ready');
  await expect(page.locator('#activeCount')).toHaveText('6 active');
  await expect(page.locator('#playLabel')).toHaveText('Play mix');
  await expect(page.locator('#playIconUse')).toHaveAttribute('href', '#i-play');
  await expect(page.locator('.ss-layer')).toHaveCount(6);
  await expect(page.locator('.ss-preset')).toHaveCount(8);
  await expect(page.locator('#durationPills .ss-duration')).toHaveCount(4);
  await expect(page.locator('.ss-preset[data-preset="glass-garden"]')).toHaveClass(/is-on/);
  await expect(page.locator('.ss-preset[data-preset="glass-garden"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.ss-layer[data-layer="rain"]')).toHaveClass(/is-on/);
  await expect(page.locator('.ss-layer[data-layer="rain"] .ss-switch')).toHaveAttribute('aria-checked', 'true');
  await expect(page.locator('.ss-layer[data-layer="rain"] input[type="range"]')).toHaveValue('0.55');
  await expect(page.locator('#mixesList')).toContainText('No saved mixes yet');
  await expect(page.locator('#mixCount')).toHaveText('0');
  await expect(page.locator('#timerDisplay')).toHaveText('25:00');
  await expect(page.locator('#timerStatus')).toHaveText('Focus with your soundscape.');
  await expect(page.locator('#timerStartLabel')).toHaveText('Start timer');
  await expect(page.locator('#durationPills .ss-duration[data-minutes="25"]')).toHaveClass(/is-on/);

  await page.evaluate(() => window.__SOUNDSCAPE__.setManual(true));
  await page.evaluate(() => window.__SOUNDSCAPE__.tick(0.05, true));

  // Camera orbit: keyboard, buttons, drag and reset.
  await page.locator('#dioramaCanvas').focus();
  const cam0 = await page.evaluate(() => window.__SOUNDSCAPE__.sceneDebug().scene);
  await page.keyboard.press('ArrowRight');
  let cam = await page.evaluate(() => window.__SOUNDSCAPE__.sceneDebug().scene);
  expect(cam.yaw).toBeGreaterThan(cam0.yaw);
  await page.keyboard.press('Home');
  cam = await page.evaluate(() => window.__SOUNDSCAPE__.sceneDebug().scene);
  expect(cam.yaw).toBeCloseTo(0, 5);
  expect(cam.pitch).toBeCloseTo(cam0.pitch, 5);
  expect(cam.zoom).toBe(1);
  await page.click('#zoomIn');
  expect((await page.evaluate(() => window.__SOUNDSCAPE__.sceneDebug().scene)).zoom).toBeLessThan(1);
  await page.click('#zoomOut');
  await page.click('#resetView');
  expect((await page.evaluate(() => window.__SOUNDSCAPE__.sceneDebug().scene)).zoom).toBeCloseTo(1, 5);

  const box = await page.locator('#dioramaCanvas').boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height * 0.42);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 66, box.y + box.height * 0.42 + 20, { steps: 5 });
  await page.mouse.up();
  cam = await page.evaluate(() => window.__SOUNDSCAPE__.sceneDebug().scene);
  expect(cam.yaw).toBeGreaterThan(0.1);
  await page.click('#resetView');
  cam = await page.evaluate(() => window.__SOUNDSCAPE__.sceneDebug().scene);
  expect(cam.yaw).toBeCloseTo(0, 5);

  // Clicking a zone in the 3D garden toggles its layer.
  const firePoint = await page.evaluate(() => window.__SOUNDSCAPE__.zoneScreenPoint('fire'));
  expect(firePoint).toBeTruthy();
  await page.locator('#dioramaCanvas').click({ position: { x: firePoint.x, y: firePoint.y } });
  await expect.poll(() => page.evaluate(() => window.__SOUNDSCAPE__.state().settings.layers.fire.on)).toBe(false);
  state = await page.evaluate(() => window.__SOUNDSCAPE__.state());
  expect(state.activeIds).not.toContain('fire');
  expect(state.presetId).toBe(null);
  expect(state.status).toBe('ready');
  await expect(page.locator('.ss-layer[data-layer="fire"] .ss-switch')).toHaveAttribute('aria-checked', 'false');
  await expect(page.locator('.ss-preset[data-preset="glass-garden"]')).not.toHaveClass(/is-on/);
  let scene = await page.evaluate(() => window.__SOUNDSCAPE__.sceneDebug().scene);
  expect(scene.zones).not.toContain('fire');
  await page.locator('.ss-layer[data-layer="fire"] .ss-switch').click();
  await expect.poll(() => page.evaluate(() => window.__SOUNDSCAPE__.state().presetId)).toBe('glass-garden');
  await expect(page.locator('.ss-layer[data-layer="fire"] .ss-switch')).toHaveAttribute('aria-checked', 'true');

  // Layer volume sliders update state and UI.
  const rainSlider = page.locator('.ss-layer[data-layer="rain"] input[type="range"]');
  await rainSlider.evaluate((el) => { el.value = '0.8'; el.dispatchEvent(new Event('input', { bubbles: true })); });
  await expect(page.locator('.ss-layer[data-layer="rain"] output')).toHaveText('80%');
  state = await page.evaluate(() => window.__SOUNDSCAPE__.state());
  expect(state.settings.layers.rain.volume).toBe(0.8);
  expect(state.presetId).toBe(null);
  await expect(page.locator('.ss-preset[data-preset="glass-garden"]')).not.toHaveClass(/is-on/);
  await rainSlider.evaluate((el) => { el.value = '0.55'; el.dispatchEvent(new Event('input', { bubbles: true })); });
  await expect.poll(() => page.evaluate(() => window.__SOUNDSCAPE__.state().presetId)).toBe('glass-garden');

  // Play, pause, stop and live audio/visual energy.
  await page.click('#playBtn');
  await expect.poll(() => page.evaluate(() => window.__SOUNDSCAPE__.state().status)).toBe('playing');
  await expect(page.locator('#statusPill')).toHaveAttribute('data-status', 'playing');
  await expect(page.locator('#statusText')).toHaveText('Playing');
  await expect(page.locator('#playLabel')).toHaveText('Pause');
  await expect(page.locator('#playIconUse')).toHaveAttribute('href', '#i-pause');
  await expect(page.locator('.ss-layer[data-layer="rain"]')).toHaveClass(/is-playing/);
  await expect.poll(() => page.evaluate(() => window.__SOUNDSCAPE__.mixerDebug().built)).toBe(true);
  await page.evaluate(() => window.__SOUNDSCAPE__.tick(0.25, true));
  const playingDbg = await page.evaluate(() => ({ scene: window.__SOUNDSCAPE__.sceneDebug().scene, mixer: window.__SOUNDSCAPE__.mixerDebug() }));
  expect(playingDbg.scene.playing).toBe(true);
  expect(playingDbg.scene.energy).toBeGreaterThan(0.15);
  expect(playingDbg.mixer.available).toBe(true);
  expect(playingDbg.mixer.active).toEqual(['rain', 'forest', 'ocean', 'fire', 'night', 'stream']);
  const meterTransform = await page.locator('#levelMeter').evaluate((el) => el.style.transform);
  expect(meterTransform).toMatch(/scaleX\(/);

  await page.click('#stopBtn');
  await expect.poll(() => page.evaluate(() => window.__SOUNDSCAPE__.state().playing)).toBe(false);
  state = await page.evaluate(() => window.__SOUNDSCAPE__.state());
  expect(state.status).toBe('paused');
  await expect(page.locator('#playLabel')).toHaveText('Play mix');
  await expect(page.locator('#statusText')).toHaveText('Paused');
  await expect(page.locator('.ss-layer[data-layer="rain"]')).not.toHaveClass(/is-playing/);
  await page.click('#playBtn');
  await expect.poll(() => page.evaluate(() => window.__SOUNDSCAPE__.state().playing)).toBe(true);
  await page.click('#playBtn');
  await expect.poll(() => page.evaluate(() => window.__SOUNDSCAPE__.state().playing)).toBe(false);

  // Preset loads its mix and starts playback.
  await page.locator('.ss-preset[data-preset="calm-rain"]').click();
  await expect.poll(() => page.evaluate(() => window.__SOUNDSCAPE__.state().presetId)).toBe('calm-rain');
  await expect(page.locator('.ss-preset[data-preset="calm-rain"]')).toHaveClass(/is-on/);
  await expect(page.locator('#toastMsg')).toHaveText('Preset loaded.');
  state = await page.evaluate(() => window.__SOUNDSCAPE__.state());
  expect(state.playing).toBe(true);
  expect(state.status).toBe('playing');
  expect(state.activeIds).toEqual(['rain', 'night']);
  expect(state.settings.layers.rain.volume).toBe(0.8);
  expect(state.settings.layers.night.volume).toBe(0.12);
  await expect(page.locator('.ss-layer[data-layer="rain"]')).toHaveClass(/is-on/);
  await expect(page.locator('.ss-layer[data-layer="ocean"]')).not.toHaveClass(/is-on/);
  scene = await page.evaluate(() => window.__SOUNDSCAPE__.sceneDebug().scene);
  expect(scene.zones).toEqual(['rain', 'night']);

  // Save a custom mix with validation.
  await page.click('#saveMixBtn');
  await expect(page.locator('#modal')).toBeVisible();
  await expect(page.locator('#modalTitle')).toHaveText('Save this mix');
  await expect(page.locator('#mixNameInput')).toBeFocused();
  await page.locator('#modalActions .ss-btn--primary').click();
  await expect(page.locator('#mixNameError')).toBeVisible();
  await expect(page.locator('#mixNameError')).toHaveText('Give your mix a name.');
  await expect(page.locator('#modal')).toBeVisible();
  await page.fill('#mixNameInput', 'Rainy focus');
  await expect(page.locator('#mixNameError')).toBeHidden();
  await page.locator('#modalActions .ss-btn--primary').click();
  await expect(page.locator('#modal')).toBeHidden();
  await expect(page.locator('#toastMsg')).toHaveText('Mix saved.');
  await expect(page.locator('.ss-mix')).toHaveCount(1);
  await expect(page.locator('.ss-mix__text strong')).toHaveText('Rainy focus');
  await expect(page.locator('#mixCount')).toHaveText('1');
  await expect(page.locator('#mixesList')).not.toContainText('No saved mixes yet');
  const savedRaw = await stored(page);
  expect(savedRaw.mixes).toHaveLength(1);
  expect(savedRaw.mixes[0]).toMatchObject({ name: 'Rainy focus', master: 0.8 });
  expect(savedRaw.mixes[0].layers.rain).toEqual({ on: true, volume: 0.8 });
  expect(savedRaw.mixes[0].layers.night).toEqual({ on: true, volume: 0.12 });

  // Apply another preset, then load the saved mix back.
  await page.locator('.ss-preset[data-preset="glass-garden"]').click();
  await expect.poll(() => page.evaluate(() => window.__SOUNDSCAPE__.state().presetId)).toBe('glass-garden');
  await page.locator('.ss-mix__load').click();
  await expect(page.locator('#toastMsg')).toHaveText('Mix loaded.');
  state = await page.evaluate(() => window.__SOUNDSCAPE__.state());
  expect(state.activeIds).toEqual(['rain', 'night']);
  expect(state.settings.layers.rain.volume).toBe(0.8);
  expect(state.playing).toBe(true);
  expect(state.presetId).toBe('calm-rain');

  // Delete the saved mix with confirmation.
  await page.locator('.ss-mix__del').click();
  await expect(page.locator('#modal')).toBeVisible();
  await expect(page.locator('#modalTitle')).toHaveText('Delete this mix?');
  await expect(page.locator('#modalBody')).toContainText('Rainy focus');
  await page.locator('#modalActions .ss-btn--ghost').click();
  await expect(page.locator('.ss-mix')).toHaveCount(1);
  await page.locator('.ss-mix__del').click();
  await page.locator('#modalActions .ss-btn--danger').click();
  await expect(page.locator('#modal')).toBeHidden();
  await expect(page.locator('#toastMsg')).toHaveText('Mix removed.');
  await expect(page.locator('.ss-mix')).toHaveCount(0);
  await expect(page.locator('#mixCount')).toHaveText('0');
  await expect(page.locator('#mixesList')).toContainText('No saved mixes yet');
  expect((await stored(page)).mixes).toEqual([]);

  // Master and tone sliders.
  await setRange(page, '#masterSlider', 0.55);
  await expect(page.locator('#masterVal')).toHaveText('55%');
  expect((await page.evaluate(() => window.__SOUNDSCAPE__.state().settings.master))).toBe(0.55);
  await setRange(page, '#bassSlider', 6);
  await expect(page.locator('#bassVal')).toHaveText('+6 dB');
  await setRange(page, '#trebleSlider', -4);
  await expect(page.locator('#trebleVal')).toHaveText('-4 dB');
  await setRange(page, '#panSlider', 0.6);
  await expect(page.locator('#panVal')).toHaveText('R');
  await page.evaluate(() => window.__SOUNDSCAPE__.tick(0.05, true));
  expect((await page.evaluate(() => window.__SOUNDSCAPE__.sceneDebug().scene)).pan).toBe(0.6);
  await setRange(page, '#panSlider', -0.6);
  await expect(page.locator('#panVal')).toHaveText('L');
  await setRange(page, '#panSlider', 0);
  await expect(page.locator('#panVal')).toHaveText('C');
  const savedSliders = await stored(page);
  expect(savedSliders.settings).toMatchObject({ master: 0.55, bass: 6, treble: -4, pan: 0 });

  // Pomodoro timer: durations, start/pause/resume, completion and reset.
  await page.click('#stopBtn');
  await page.locator('#durationPills .ss-duration[data-minutes="5"]').click();
  await expect(page.locator('#timerDisplay')).toHaveText('05:00');
  await expect(page.locator('#durationPills .ss-duration[data-minutes="5"]')).toHaveClass(/is-on/);
  expect((await stored(page)).settings.timerMinutes).toBe(5);
  const ringStart = parseFloat(await page.locator('#timerRing').evaluate((el) => el.style.strokeDashoffset || '0'));
  await page.click('#timerStartBtn');
  await expect(page.locator('#timerStartLabel')).toHaveText('Pause timer');
  await expect(page.locator('#timerStatus')).toHaveText('Focus session in progress');
  expect((await page.evaluate(() => window.__SOUNDSCAPE__.timerState())).status).toBe('running');
  await page.evaluate(() => window.__SOUNDSCAPE__.advance(60000));
  await expect(page.locator('#timerDisplay')).toHaveText('04:00');
  const ringMid = parseFloat(await page.locator('#timerRing').evaluate((el) => el.style.strokeDashoffset));
  expect(ringMid).toBeGreaterThan(ringStart);
  await page.click('#timerStartBtn');
  await expect(page.locator('#timerStartLabel')).toHaveText('Resume timer');
  await expect(page.locator('#timerStatus')).toHaveText('Timer paused');
  await page.evaluate(() => window.__SOUNDSCAPE__.advance(45000));
  await expect(page.locator('#timerDisplay')).toHaveText('04:00');
  await page.click('#timerStartBtn');
  await expect(page.locator('#timerStartLabel')).toHaveText('Pause timer');
  await page.evaluate(() => window.__SOUNDSCAPE__.advance(240000));
  await expect(page.locator('#timerDisplay')).toHaveText('Done!');
  await expect(page.locator('#timerStatus')).toHaveText('Session complete — take a breath.');
  await expect(page.locator('#timerStartLabel')).toHaveText('Start timer');
  await expect(page.locator('#toastMsg')).toHaveText('Session complete — take a breath.');
  expect((await page.evaluate(() => window.__SOUNDSCAPE__.timerState())).status).toBe('done');
  await expect(page.locator('.ss-timer__ring')).toHaveAttribute('data-state', 'done');
  await page.click('#timerStartBtn');
  await expect(page.locator('#timerDisplay')).toHaveText('05:00');
  expect((await page.evaluate(() => window.__SOUNDSCAPE__.timerState())).status).toBe('running');
  await page.click('#timerResetBtn');
  await expect(page.locator('#timerDisplay')).toHaveText('05:00');
  await expect(page.locator('#timerStatus')).toHaveText('Focus with your soundscape.');
  expect((await page.evaluate(() => window.__SOUNDSCAPE__.timerState())).status).toBe('idle');

  // Tutorial modal + focus return.
  await page.click('#tutorialBtn');
  await expect(page.locator('#modalTitle')).toHaveText('How it works');
  await expect(page.locator('.ss-tut__step')).toHaveCount(3);
  await expect(page.locator('.ss-keys li')).toHaveCount(4);
  await page.keyboard.press('Escape');
  await expect(page.locator('#modal')).toBeHidden();
  await expect(page.locator('#tutorialBtn')).toBeFocused();

  // Language via Project Shell.
  await shellSelect(page, '[data-lang-select]', 'it');
  await expect(page.locator('html')).toHaveAttribute('lang', 'it');
  await expect(page.locator('#tutorialBtn')).toContainText('Come funziona');
  await expect(page.locator('.ss-tagline')).toHaveText('Atelier ambientale · diorama Blender · mixer procedurale');
  await expect(page.locator('.ss-layer[data-layer="rain"] .ss-layer__text strong')).toHaveText('Pioggia');
  await expect(page.locator('.ss-layer[data-layer="rain"] .ss-layer__text small')).toHaveText('Pioggia costante, gocce e increspature');
  await expect(page.locator('.ss-preset[data-preset="glass-garden"] strong')).toHaveText('Giardino di vetro');
  await expect(page.locator('#statusText')).toHaveText('In pausa');
  await expect(page.locator('#activeCount')).toHaveText('2 attivi');
  await expect(page.locator('#durationPills .ss-duration[data-minutes="5"]')).toHaveText('5 min');
  await page.click('#tutorialBtn');
  await expect(page.locator('#modalTitle')).toHaveText('Come funziona');
  await page.keyboard.press('Escape');
  await expect(page.locator('#modal')).toBeHidden();
  await shellSelect(page, '[data-lang-select]', 'en');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('.ss-layer[data-layer="rain"] .ss-layer__text strong')).toHaveText('Rain');
  await expect(page.locator('.ss-preset[data-preset="glass-garden"] strong')).toHaveText('Glass garden');
  await expect(page.locator('#tutorialBtn')).toContainText('How it works');

  // Theme via Project Shell.
  await shellSelect(page, '[data-theme-select]', 'dark');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe('rgb(7, 18, 15)');
  await shellSelect(page, '[data-theme-select]', 'light');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe('rgb(237, 245, 240)');

  expect(external, external.join('\n')).toEqual([]);
  expect(errors).toEqual([]);
});

test('fallback & persistence: no WebGL uses Blender preview + 2D visualizer; state survives reload', async ({ page }) => {
  const errors = collectErrors(page);
  await page.addInitScript(() => {
    const orig = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function patched(type, ...args) {
      if (typeof type === 'string' && /webgl/i.test(type)) return null;
      return orig.call(this, type, ...args);
    };
  });
  const seedState = {
    version: 1,
    settings: {
      master: 0.65, bass: 4, treble: -3, pan: -0.5, timerMinutes: 15,
      layers: {
        rain: { on: true, volume: 0.9 },
        forest: { on: false, volume: 0.4 },
        ocean: { on: true, volume: 0.6 },
        fire: { on: false, volume: 0.5 },
        night: { on: false, volume: 0.5 },
        stream: { on: false, volume: 0.5 }
      }
    },
    mixes: [
      {
        id: 'seed-1', name: 'Seed mix', createdAt: 1700000000000,
        master: 0.4, bass: 0, treble: 0, pan: 0,
        layers: {
          rain: { on: true, volume: 0.5 },
          forest: { on: true, volume: 0.3 },
          ocean: { on: false, volume: 0.5 }, fire: { on: false, volume: 0.5 },
          night: { on: false, volume: 0.5 }, stream: { on: false, volume: 0.5 }
        }
      }
    ]
  };
  await openApp(page, { theme: 'dark', seed: { [STATE_KEY]: JSON.stringify(seedState) } });
  await page.waitForFunction(() => {
    const d = window.__SOUNDSCAPE__ && window.__SOUNDSCAPE__.sceneDebug();
    return Boolean(d && d.fallback && d.fallback.loaded);
  }, null, { timeout: 20000 });

  const dbg = await page.evaluate(() => window.__SOUNDSCAPE__.sceneDebug());
  expect(dbg.webgl).toBe(false);
  expect(dbg.sceneMode).toBe('2d');
  expect(dbg.scene).toBe(null);
  expect(dbg.fallback).toMatchObject({ kind: 'visual2d', loaded: true, active: ['rain', 'ocean'] });
  expect(dbg.fallback.width).toBeGreaterThan(200);
  expect(dbg.fallback.height).toBeGreaterThan(200);
  await expect(page.locator('#app')).toHaveAttribute('data-scene', '2d');
  await expect(page.locator('#stageFallback')).toBeVisible();
  await expect(page.locator('#dioramaCanvas')).toBeHidden();
  await expect(page.locator('#stageLoading')).toBeHidden();
  await expect(page.locator('#stageBadge')).toHaveText('2D visualizer');
  await expect(page.locator('#visual2d')).toBeVisible();
  await expect(page.locator('#fallbackPreview')).toHaveAttribute('src', 'assets/hero.webp');
  await expect.poll(() => page.locator('#fallbackPreview').evaluate((img) => img.naturalWidth)).toBeGreaterThan(300);
  await expect(page.locator('.ss-fallback-note')).toContainText('WebGL is not available');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

  // Seeded state is loaded and rendered.
  let state = await page.evaluate(() => window.__SOUNDSCAPE__.state());
  expect(state.status).toBe('ready');
  expect(state.activeIds).toEqual(['rain', 'ocean']);
  expect(state.presetId).toBe(null);
  expect(state.settings).toMatchObject({ master: 0.65, bass: 4, treble: -3, pan: -0.5, timerMinutes: 15 });
  await expect(page.locator('#masterVal')).toHaveText('65%');
  await expect(page.locator('#bassVal')).toHaveText('+4 dB');
  await expect(page.locator('#trebleVal')).toHaveText('-3 dB');
  await expect(page.locator('#panVal')).toHaveText('L');
  await expect(page.locator('#timerDisplay')).toHaveText('15:00');
  await expect(page.locator('.ss-layer[data-layer="rain"]')).toHaveClass(/is-on/);
  await expect(page.locator('.ss-layer[data-layer="forest"]')).not.toHaveClass(/is-on/);
  await expect(page.locator('.ss-mix')).toHaveCount(1);
  await expect(page.locator('.ss-mix__text strong')).toHaveText('Seed mix');

  // Playback works in fallback: audio and synthetic visual energy.
  await page.evaluate(() => window.__SOUNDSCAPE__.setManual(true));
  await page.click('#playBtn');
  await expect.poll(() => page.evaluate(() => window.__SOUNDSCAPE__.state().status)).toBe('playing');
  await page.evaluate(() => window.__SOUNDSCAPE__.tick(0.2, true));
  let scene = await page.evaluate(() => window.__SOUNDSCAPE__.sceneDebug());
  expect(scene.fallback.playing).toBe(true);
  expect(scene.fallback.active).toEqual(['rain', 'ocean']);
  await expect(page.locator('#activeCount')).toHaveText('2 active');
  await page.click('#stopBtn');
  await expect.poll(() => page.evaluate(() => window.__SOUNDSCAPE__.state().playing)).toBe(false);

  // Toggle another layer and save a mix from the fallback UI.
  await page.locator('.ss-layer[data-layer="fire"] .ss-switch').click();
  await expect(page.locator('.ss-layer[data-layer="fire"]')).toHaveClass(/is-on/);
  scene = await page.evaluate(() => window.__SOUNDSCAPE__.sceneDebug());
  expect(scene.fallback.active).toContain('fire');
  await expect(page.locator('.ss-stage__zoom')).toBeHidden();
  await page.evaluate(() => { window.__SOUNDSCAPE__.zoomIn(); window.__SOUNDSCAPE__.zoomOut(); window.__SOUNDSCAPE__.resetView(); });
  await page.click('#saveMixBtn');
  await page.fill('#mixNameInput', 'Fallback mix');
  await page.locator('#modalActions .ss-btn--primary').click();
  await expect(page.locator('#modal')).toBeHidden();
  await expect(page.locator('.ss-mix')).toHaveCount(2);
  await expect(page.locator('.ss-mix').first()).toContainText('Fallback mix');

  // Reload keeps state (seed only fills empty storage).
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => {
    const d = window.__SOUNDSCAPE__ && window.__SOUNDSCAPE__.sceneDebug();
    return Boolean(d && d.fallback && d.fallback.loaded);
  }, null, { timeout: 20000 });
  await expect(page.locator('.ss-mix')).toHaveCount(2);
  await expect(page.locator('.ss-mix').first()).toContainText('Fallback mix');
  state = await page.evaluate(() => window.__SOUNDSCAPE__.state());
  expect(state.activeIds).toEqual(['rain', 'ocean', 'fire']);
  expect(state.settings).toMatchObject({ master: 0.65, bass: 4, treble: -3, pan: -0.5, timerMinutes: 15 });
  await expect(page.locator('.ss-layer[data-layer="fire"]')).toHaveClass(/is-on/);
  await expect(page.locator('#app')).toHaveAttribute('data-scene', '2d');
  expect(errors).toEqual([]);
});

test.describe('offline', () => {
  test.use({ serviceWorkers: 'allow' });

  test('service worker precaches shell, Three.js, GLB, assets and icons for offline use', async ({ page, context }) => {
    const errors = collectErrors(page);
    await page.goto(`${APP}manifest.webmanifest`, { waitUntil: 'domcontentloaded' });
    await page.evaluate(async () => {
      for (const name of ['soundscape-studio-v1', 'soundscape-studio--0.1.0--oldbuild', 'unrelated-other-app--cache']) {
        const cache = await caches.open(name);
        await cache.put('/stale.txt', new Response('stale'));
      }
    });
    await lightGL(page, 20);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.addInitScript(() => {
      try {
        localStorage.setItem('pf.lang', 'en');
        localStorage.setItem('pf.theme', 'light');
      } catch (err) { /* ignore */ }
    });
    await page.setDefaultTimeout(15000);
    await page.goto(`${APP}index.html`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => !!window.__SOUNDSCAPE__, null, { timeout: 15000 });
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 20000 });

    const cached = await page.evaluate(async () => {
      const keys = await caches.keys();
      const name = keys.find((key) => key.startsWith('soundscape-studio--'));
      if (!name) return { name: null, keys, urls: [] };
      const cache = await caches.open(name);
      const requests = await cache.keys();
      return { name, keys, urls: requests.map((req) => new URL(req.url).pathname) };
    });
    expect(cached.name).toMatch(/^soundscape-studio--\d+\.\d+\.\d+--/);
    expect(cached.keys).toContain('unrelated-other-app--cache');
    expect(cached.keys).not.toContain('soundscape-studio-v1');
    expect(cached.keys).not.toContain('soundscape-studio--0.1.0--oldbuild');
    expect(cached.urls.length).toBeGreaterThanOrEqual(29);
    for (const needle of [
      '/projects/soundscape-studio/index.html',
      '/projects/soundscape-studio/css/app.css',
      '/projects/soundscape-studio/js/main.js',
      '/projects/soundscape-studio/js/ui.js',
      '/projects/soundscape-studio/js/renderer3d.js',
      '/projects/soundscape-studio/js/visual2d.js',
      '/projects/soundscape-studio/js/mixer.js',
      '/projects/soundscape-studio/js/model.js',
      '/projects/soundscape-studio/js/storage.js',
      '/projects/soundscape-studio/js/i18n.js',
      '/projects/soundscape-studio/js/config.js',
      '/projects/soundscape-studio/js/icons.js',
      '/projects/soundscape-studio/js/glass.js',
      '/projects/soundscape-studio/vendor/three.module.js',
      '/projects/soundscape-studio/vendor/three-addons/GLTFLoader.js',
      '/projects/soundscape-studio/models/soundscape.glb',
      '/projects/soundscape-studio/assets/hero.webp',
      '/projects/soundscape-studio/icons/icon-192.png',
      '/projects/soundscape-studio/icons/og-image.png',
      '/projects/soundscape-studio/manifest.webmanifest',
      '/projects/soundscape-studio/icon.svg',
      '/projects/_shared/shell.js',
      '/projects/_shared/tokens.css'
    ]) {
      expect(cached.urls, needle).toContain(needle);
    }

    await context.setOffline(true);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => !!window.__SOUNDSCAPE__, null, { timeout: 15000 });
    await waitScene(page);
    await expect(page.locator('h1')).toHaveText('Soundscape Studio 3D');
    await page.evaluate(() => window.__SOUNDSCAPE__.setManual(true));
    await page.evaluate(() => window.__SOUNDSCAPE__.tick(0.05, true));
    await page.locator('.ss-preset[data-preset="calm-rain"]').click();
    await expect.poll(() => page.evaluate(() => window.__SOUNDSCAPE__.state().presetId)).toBe('calm-rain');
    await expect(page.locator('#statusText')).toHaveText('Playing');
    await page.locator('.ss-layer[data-layer="rain"] .ss-switch').click();
    await expect.poll(() => page.evaluate(() => window.__SOUNDSCAPE__.state().settings.layers.rain.on)).toBe(false);
    await page.click('#saveMixBtn');
    await page.fill('#mixNameInput', 'Offline mix');
    await page.locator('#modalActions .ss-btn--primary').click();
    await expect(page.locator('.ss-mix')).toHaveCount(1);
    await page.locator('#durationPills .ss-duration[data-minutes="5"]').click();
    await page.click('#timerStartBtn');
    await page.evaluate(() => window.__SOUNDSCAPE__.advance(60000));
    await expect(page.locator('#timerDisplay')).toHaveText('04:00');
    const scene = await page.evaluate(() => window.__SOUNDSCAPE__.sceneDebug());
    expect(scene.scene.loaded).toBe(true);
    expect(scene.scene.nodes).toBeGreaterThanOrEqual(100);
    await context.setOffline(false);
    expect(errors).toEqual([]);
  });
});
