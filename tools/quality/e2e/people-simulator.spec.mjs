import { expect, test } from '@playwright/test';
import { lightGL } from './helpers/light-gl.mjs';

const APP = '/projects/people-simulator/';
const STATE_KEY = 'pf.people.save.v1';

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
  await page.waitForFunction(() => !!window.__PEOPLE__, null, { timeout: 15000 });
}

async function waitScene(page) {
  await page.waitForFunction(() => {
    const d = window.__PEOPLE__ && window.__PEOPLE__.sceneDebug();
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

async function clickStateOnMap(page, name) {
  const point = await page.evaluate((n) => window.__PEOPLE__.stateScreenPoint(n), name);
  expect(point, `screen point for ${name}`).toBeTruthy();
  await page.locator('#mapCanvas').click({ position: { x: point.x, y: point.y } });
}

test('map & shell: 3D Blender scene, selection, favorites, controls, events, timeline, compare, language and theme', async ({ page }) => {
  const errors = collectErrors(page);
  const external = watchExternal(page);
  await openApp(page);
  await waitScene(page);

  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect(page.locator('.pf-shell__title')).toHaveText('People Simulator 3D');
  await expect(page).toHaveTitle('People Simulator 3D — A Living Model of the USA');
  await expect(page.locator('h1')).toHaveCount(1);
  await expect(page.locator('h1')).toHaveText('People Simulator 3D');

  const meta = await page.evaluate(() => {
    const glass = getComputedStyle(document.querySelector('.ps-top'));
    const card = getComputedStyle(document.querySelector('.ps-card'));
    const stage = getComputedStyle(document.querySelector('#stageWrap'));
    return {
      backdrop: glass.backdropFilter || glass.webkitBackdropFilter || '',
      radius: parseFloat(glass.borderRadius),
      cardRadius: parseFloat(card.borderRadius),
      stageRadius: parseFloat(stage.borderRadius),
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      bodyBg: getComputedStyle(document.body).backgroundColor,
      ambient: !!document.querySelector('.ps-ambient'),
      viewport: document.querySelector('meta[name="viewport"]').content,
      manifest: document.querySelector('link[rel="manifest"]').getAttribute('href')
    };
  });
  expect(meta.backdrop).toContain('blur');
  expect(meta.radius).toBeGreaterThanOrEqual(20);
  expect(meta.cardRadius).toBeGreaterThanOrEqual(20);
  expect(meta.stageRadius).toBeGreaterThanOrEqual(18);
  expect(meta.overflow).toBeLessThanOrEqual(1);
  expect(meta.bodyBg).toBe('rgb(238, 243, 251)');
  expect(meta.ambient).toBe(true);
  expect(meta.viewport).not.toContain('user-scalable=no');
  expect(meta.viewport).not.toContain('maximum-scale=1');
  expect(meta.manifest).toBe('./manifest.webmanifest');

  const dbg = await page.evaluate(() => window.__PEOPLE__.sceneDebug());
  expect(dbg.webgl).toBe(true);
  expect(dbg.sceneMode).toBe('3d');
  expect(dbg.scene.kind).toBe('map3d');
  expect(dbg.scene.loaded).toBe(true);
  expect(dbg.scene.states).toBe(51);
  expect(dbg.scene.triangles).toBeGreaterThan(10000);
  expect(dbg.scene.nodes).toBeGreaterThanOrEqual(55);
  expect(dbg.scene.reducedMotion).toBe(true);
  expect(dbg.scene.sample.CA).toMatch(/^[0-9a-f]{6}$/);
  expect(dbg.scene.sample.NY).toMatch(/^[0-9a-f]{6}$/);
  await expect(page.locator('#app')).toHaveAttribute('data-scene', '3d');
  await expect(page.locator('#mapCanvas')).toBeVisible();
  await expect(page.locator('#mapLoading')).toBeHidden();
  await expect(page.locator('#mapFallback')).toBeHidden();
  await expect(page.locator('#stageBadge')).toHaveText('Blender 3D · 51 states');
  await expect(page.locator('#mapHint')).toContainText('Drag to orbit');

  // Initial HUD and cards.
  await expect(page.locator('#clockTime')).toHaveText(/^\d{2}:\d{2}$/);
  await expect(page.locator('#clockZone')).toHaveText('ET');
  await expect(page.locator('#stateSelect option')).toHaveCount(52);
  await expect(page.locator('#eventSelect option')).toHaveCount(6);
  await expect(page.locator('#stateSelect')).toHaveValue('');
  await expect(page.locator('#eventSelect')).toHaveValue('none');
  await expect(page.locator('#eventBadgeText')).toHaveText('Normal day');
  await expect(page.locator('#stName')).toHaveText('United States');
  await expect(page.locator('#stNick')).toHaveText('50 states + DC');
  await expect(page.locator('#stPop')).toHaveText('334.9M');
  await expect(page.locator('#dominantName')).not.toHaveText('—');
  await expect(page.locator('#dominantPct')).toHaveText(/^\d+%$/);
  await expect(page.locator('#activityDonut svg')).toHaveCount(1);
  await expect(page.locator('#activityBars .bar-row')).toHaveCount(13);
  await expect(page.locator('#metrics .ps-metric')).toHaveCount(5);
  await expect(page.locator('#sparkline svg')).toHaveCount(1);
  await expect(page.locator('#dayStrip .day-cell')).toHaveCount(24);
  await expect(page.locator('#cohorts .ps-cohort')).toHaveCount(3);
  await expect(page.locator('#favorites')).toContainText('No favorites yet');
  await expect(page.locator('#favBtn')).toBeDisabled();
  await expect(page.locator('#playLabel')).toHaveText('Pause');

  await page.evaluate(() => window.__PEOPLE__.setManual(true));
  await page.evaluate(() => window.__PEOPLE__.tick(0.05, true));

  // Hover tooltip and click selection on the 3D map (raycasting).
  const tipPoint = await page.evaluate(() => window.__PEOPLE__.stateScreenPoint('Texas'));
  const canvasBox = await page.locator('#mapCanvas').boundingBox();
  await page.mouse.move(canvasBox.x + tipPoint.x, canvasBox.y + tipPoint.y);
  await expect(page.locator('#mapTip')).toBeVisible();
  await expect(page.locator('#mapTip')).toContainText('Texas');
  await page.mouse.move(canvasBox.x + 12, canvasBox.y - 30);
  await expect(page.locator('#mapTip')).toBeHidden();

  await clickStateOnMap(page, 'Colorado');
  await expect.poll(() => page.evaluate(() => window.__PEOPLE__.state().selected)).toBe('Colorado');
  await expect(page.locator('#stateSelect')).toHaveValue('Colorado');
  await expect(page.locator('#stName')).toHaveText('Colorado');
  await expect(page.locator('#stNick')).toHaveText('The Centennial State');
  await expect(page.locator('#stPop')).toHaveText('5.9M');
  await expect(page.locator('#stGdp')).toHaveText('$456B');
  await expect(page.locator('#stIncome')).toHaveText('$87,698');
  await expect(page.locator('#clockZone')).toHaveText('MT');
  await expect(page.locator('#pulseState')).toHaveText('Colorado');
  await expect(page.locator('#favBtn')).toBeEnabled();
  const afterSelect = await page.evaluate(() => window.__PEOPLE__.sceneDebug());
  expect(afterSelect.scene.selected).toBe('Colorado');
  await page.evaluate(() => window.__PEOPLE__.tick(0.25, true));

  // Favorites: add, persist, select from chip, remove.
  await page.click('#favBtn');
  await expect(page.locator('#favBtn')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#favorites .ps-chip')).toHaveCount(1);
  await expect(page.locator('#favorites .ps-chip')).toContainText('Colorado');
  await expect(page.locator('#toastMsg')).toHaveText('Added to favorites.');
  expect((await stored(page)).favorites).toEqual(['Colorado']);
  expect((await page.evaluate(() => window.__PEOPLE__.profile().favorites))).toEqual(['Colorado']);

  await page.selectOption('#stateSelect', 'Texas');
  await expect(page.locator('#stName')).toHaveText('Texas');
  await expect(page.locator('#stNick')).toHaveText('The Lone Star State');
  await expect(page.locator('#clockZone')).toHaveText('CT');
  await expect(page.locator('#favorites .ps-chip')).not.toHaveClass(/is-on/);
  await page.locator('#favorites .ps-chip').click();
  await expect(page.locator('#stName')).toHaveText('Colorado');
  await page.selectOption('#stateSelect', '');
  await expect(page.locator('#stName')).toHaveText('United States');
  await expect(page.locator('#stNick')).toHaveText('50 states + DC');
  await expect(page.locator('#favBtn')).toBeDisabled();
  await page.locator('#favorites .ps-chip').click();
  await expect(page.locator('#stateSelect')).toHaveValue('Colorado');

  // Controls: play/pause, speed cycle, +1 hour, +1 day.
  await page.click('#playBtn');
  await expect(page.locator('#playLabel')).toHaveText('Play');
  await expect(page.locator('#playIconUse')).toHaveAttribute('href', '#i-play');
  expect((await page.evaluate(() => window.__PEOPLE__.state().running))).toBe(false);
  await page.click('#playBtn');
  await expect(page.locator('#playLabel')).toHaveText('Pause');
  await expect(page.locator('#playIconUse')).toHaveAttribute('href', '#i-pause');

  await expect(page.locator('#speedLabel')).toHaveText('4×');
  await page.click('#speedBtn');
  await expect(page.locator('#speedLabel')).toHaveText('20×');
  expect((await stored(page)).settings.speed).toBe(20);
  for (let i = 0; i < 3; i += 1) await page.click('#speedBtn');
  await expect(page.locator('#speedLabel')).toHaveText('4×');

  const tBeforeHour = await page.evaluate(() => window.__PEOPLE__.state().time);
  await page.click('#stepHour');
  const t1 = await page.evaluate(() => window.__PEOPLE__.state().time);
  expect(new Date(t1).getTime() - new Date(tBeforeHour).getTime()).toBe(3600000);
  await page.click('#stepDay');
  const t2 = await page.evaluate(() => window.__PEOPLE__.state().time);
  expect(new Date(t2).getTime() - new Date(t1).getTime()).toBe(24 * 3600000);

  // Timeline jumps forward by the clicked index.
  await page.locator('#dayStrip .day-cell').nth(3).click();
  const t3 = await page.evaluate(() => window.__PEOPLE__.state().time);
  expect(new Date(t3).getTime() - new Date(t2).getTime()).toBe(3 * 3600000);
  await expect(page.locator('#dayStrip .day-cell').nth(0)).toHaveClass(/is-now/);

  // Event select updates mix, badge, scene and persistence.
  const mixBefore = await page.evaluate(() => window.__PEOPLE__.state().mix);
  await page.selectOption('#eventSelect', 'snow');
  await expect(page.locator('#eventBadgeText')).toHaveText('Snow day');
  await expect(page.locator('#eventLabel')).toHaveAttribute('data-event', 'snow');
  await expect(page.locator('#pulseEvent')).toHaveText('Snow day');
  const snowState = await page.evaluate(() => ({ mix: window.__PEOPLE__.state().mix, event: window.__PEOPLE__.state().event, dbg: window.__PEOPLE__.sceneDebug().scene.event }));
  expect(snowState.event).toBe('snow');
  expect(snowState.dbg).toBe('snow');
  expect(snowState.mix.home).toBeGreaterThan(mixBefore.home);
  expect((await stored(page)).settings.event).toBe('snow');

  // Map camera: keyboard, buttons, drag and reset.
  await page.locator('#mapCanvas').focus();
  const beforeKey = await page.evaluate(() => window.__PEOPLE__.sceneDebug().scene);
  await page.keyboard.press('ArrowRight');
  const afterKey = await page.evaluate(() => window.__PEOPLE__.sceneDebug().scene);
  expect(afterKey.yaw).toBeGreaterThan(beforeKey.yaw);
  await page.keyboard.press('Home');
  let cam = await page.evaluate(() => window.__PEOPLE__.sceneDebug().scene);
  expect(cam.yaw).toBeCloseTo(0, 5);
  expect(cam.pitch).toBeCloseTo(0.86, 5);
  expect(cam.zoom).toBe(1);

  await page.click('#zoomIn');
  expect((await page.evaluate(() => window.__PEOPLE__.sceneDebug().scene)).zoom).toBeLessThan(1);
  await page.click('#zoomOut');
  await page.click('#resetView');
  expect((await page.evaluate(() => window.__PEOPLE__.sceneDebug().scene)).zoom).toBeCloseTo(1, 5);

  const box = await page.locator('#mapCanvas').boundingBox();
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height * 0.38;
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  await page.mouse.move(cx + 64, cy + 22, { steps: 5 });
  await page.mouse.up();
  cam = await page.evaluate(() => window.__PEOPLE__.sceneDebug().scene);
  expect(cam.yaw).toBeGreaterThan(0.1);
  expect(cam.pitch).toBeGreaterThan(0.86);
  await page.click('#resetView');
  cam = await page.evaluate(() => window.__PEOPLE__.sceneDebug().scene);
  expect(cam.yaw).toBeCloseTo(0, 5);
  expect(cam.pitch).toBeCloseTo(0.86, 5);

  // Compare modal.
  await page.click('#compareBtn');
  await expect(page.locator('#modal')).toBeVisible();
  await expect(page.locator('#modalTitle')).toHaveText('Compare states');
  await expect(page.locator('#cmpA option')).toHaveCount(52);
  await expect(page.locator('#cmpB option')).toHaveCount(52);
  await expect(page.locator('#cmpGrid .ps-cmp')).toHaveCount(2);
  await expect(page.locator('#cmpA')).toHaveValue('Colorado');
  await expect(page.locator('#cmpB')).toHaveValue('New York');
  await page.selectOption('#cmpB', 'Florida');
  await expect(page.locator('#cmpGrid .ps-cmp h3').nth(1)).toHaveText('Florida');
  await page.selectOption('#cmpA', '');
  await expect(page.locator('#cmpGrid .ps-cmp h3').nth(0)).toHaveText('United States');
  await expect(page.locator('#cmpGrid .ps-cmp').nth(0)).toContainText('Happiness');
  await page.keyboard.press('Escape');
  await expect(page.locator('#modal')).toBeHidden();
  await expect(page.locator('#compareBtn')).toBeFocused();

  // Scenario modal applies an event and stores the scenario.
  await page.click('#scenarioBtn');
  await expect(page.locator('#modalTitle')).toHaveText('Inject an event');
  await expect(page.locator('.ps-evcard')).toHaveCount(6);
  await expect(page.locator('.ps-evcard:has(input:checked)')).toContainText('Snow day');
  await page.locator('input[name="sc-event"][value="holiday"]').check();
  await expect(page.locator('.ps-evcard:has(input:checked)')).toContainText('Holiday');
  await page.locator('#modalActions .ps-btn--primary').click();
  await expect(page.locator('#modal')).toBeHidden();
  await expect(page.locator('#eventBadgeText')).toHaveText('Holiday');
  await expect(page.locator('#toastMsg')).toHaveText('Scenario applied.');
  expect((await stored(page)).settings.event).toBe('holiday');
  const profile = await page.evaluate(() => window.__PEOPLE__.profile());
  expect(profile.scenarios.length).toBe(1);
  expect(profile.scenarios[0]).toMatchObject({ event: 'holiday', state: 'Colorado' });

  // Tutorial modal.
  await page.click('#tutorialBtn');
  await expect(page.locator('#modalTitle')).toHaveText('How it works');
  await expect(page.locator('.ps-tut__step')).toHaveCount(3);
  await expect(page.locator('.ps-keys li')).toHaveCount(4);
  await page.locator('#modalActions .ps-btn--primary').click();
  await expect(page.locator('#modal')).toBeHidden();

  // Language via Project Shell: static and dynamic UI update.
  await shellSelect(page, '[data-lang-select]', 'it');
  await expect(page.locator('html')).toHaveAttribute('lang', 'it');
  await expect(page.locator('#tutorialBtn')).toContainText('Come funziona');
  await expect(page.locator('.ps-card--pulse h2')).toHaveText('In questo momento la maggior parte delle persone è');
  await expect(page.locator('#eventBadgeText')).toHaveText('Festività');
  await expect(page.locator('#stateSelect option').first()).toHaveText('Stati Uniti');
  await expect(page.locator('#tutorialBtn')).toHaveAttribute('aria-label', 'Come funziona');
  await expect(page.locator('#favorites .ps-chip')).toContainText('Colorado');
  await page.click('#tutorialBtn');
  await expect(page.locator('#modalTitle')).toHaveText('Come funziona');
  await page.keyboard.press('Escape');
  await expect(page.locator('#modal')).toBeHidden();
  await shellSelect(page, '[data-lang-select]', 'en');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('#tutorialBtn')).toContainText('How it works');
  await expect(page.locator('.ps-card--pulse h2')).toHaveText('Right now, most people are');
  await expect(page.locator('#eventBadgeText')).toHaveText('Holiday');

  // Theme via Project Shell.
  await shellSelect(page, '[data-theme-select]', 'dark');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe('rgb(7, 12, 24)');
  await shellSelect(page, '[data-theme-select]', 'light');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe('rgb(238, 243, 251)');

  // Favorite removal via button.
  await page.click('#favBtn');
  await expect(page.locator('#favBtn')).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('#toastMsg')).toHaveText('Removed from favorites.');
  await expect(page.locator('#favorites')).toContainText('No favorites yet');
  expect((await stored(page)).favorites).toEqual([]);

  expect(external, external.join('\n')).toEqual([]);
  expect(errors).toEqual([]);
});

test('fallback & legacy: no WebGL uses interactive 2D map; legacy profile migrates', async ({ page }) => {
  const errors = collectErrors(page);
  await page.addInitScript(() => {
    const orig = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function patched(type, ...args) {
      if (typeof type === 'string' && /webgl/i.test(type)) return null;
      return orig.call(this, type, ...args);
    };
  });
  await openApp(page, {
    theme: 'dark',
    seed: {
      [STATE_KEY]: JSON.stringify({
        settings: { speed: 60, event: 'gameday', theme: 'dark', lang: 'en', wpm: 12 },
        favorites: ['Nevada', 'Ghost'],
        scenarios: [],
        lastState: 'Nevada'
      })
    }
  });
  await page.waitForFunction(() => {
    const d = window.__PEOPLE__ && window.__PEOPLE__.sceneDebug();
    return Boolean(d && d.fallback && d.fallback.loaded);
  }, null, { timeout: 20000 });

  const dbg = await page.evaluate(() => window.__PEOPLE__.sceneDebug());
  expect(dbg.webgl).toBe(false);
  expect(dbg.sceneMode).toBe('2d');
  expect(dbg.scene).toBe(null);
  expect(dbg.fallback).toMatchObject({ kind: 'map2d', loaded: true, states: 51 });
  await expect(page.locator('#app')).toHaveAttribute('data-scene', '2d');
  await expect(page.locator('#mapFallback')).toBeVisible();
  await expect(page.locator('#mapCanvas')).toBeHidden();
  await expect(page.locator('#mapLoading')).toBeHidden();
  await expect(page.locator('#stageBadge')).toHaveText('2D map');
  await expect(page.locator('#mapHint')).toHaveText('Click a state to explore its day · scroll to zoom');
  await expect(page.locator('#mapFallbackSvg path.state')).toHaveCount(51);
  await expect(page.locator('.ps-fallback-note')).toHaveText('WebGL is not available: showing the 2D map.');

  // Legacy profile: sanitized favorites, persisted settings honored.
  const legacyProfile = await page.evaluate(() => window.__PEOPLE__.profile());
  expect(legacyProfile.favorites).toEqual(['Nevada']);
  expect(legacyProfile.settings.speed).toBe(60);
  expect(legacyProfile.settings.event).toBe('gameday');
  expect(legacyProfile.settings.wpm).toBe(12);
  expect(legacyProfile.lastState).toBe('Nevada');
  await expect(page.locator('#stateSelect')).toHaveValue('Nevada');
  await expect(page.locator('#eventSelect')).toHaveValue('gameday');
  await expect(page.locator('#eventBadgeText')).toHaveText('Game day');
  await expect(page.locator('#speedLabel')).toHaveText('60×');
  await expect(page.locator('#stName')).toHaveText('Nevada');
  await expect(page.locator('#favorites .ps-chip')).toHaveCount(1);

  // Clicking an SVG state selects it and highlights the path.
  await page.locator('#mapFallbackSvg path.state[data-name="Texas"]').click({ force: true });
  await expect.poll(() => page.evaluate(() => window.__PEOPLE__.state().selected)).toBe('Texas');
  await expect(page.locator('#mapFallbackSvg path.selected')).toHaveCount(1);
  await expect(page.locator('#mapFallbackSvg path.selected')).toHaveAttribute('data-name', 'Texas');
  await expect(page.locator('#stName')).toHaveText('Texas');

  // Select from dropdown works in fallback, zoom and reset do not throw.
  await page.selectOption('#stateSelect', 'California');
  await expect(page.locator('#mapFallbackSvg path.selected')).toHaveAttribute('data-name', 'California');
  await page.click('#zoomIn');
  await page.click('#zoomOut');
  await page.click('#resetView');

  // Controls still drive the simulation and charts in 2D mode.
  await page.click('#stepHour');
  await page.selectOption('#eventSelect', 'snow');
  await expect(page.locator('#eventBadgeText')).toHaveText('Snow day');
  await expect(page.locator('#clockTime')).toHaveText(/^\d{2}:\d{2}$/);
  await expect(page.locator('#activityBars .bar-row')).toHaveCount(13);

  // Compare modal works without WebGL.
  await page.click('#compareBtn');
  await expect(page.locator('#cmpGrid .ps-cmp')).toHaveCount(2);
  await page.keyboard.press('Escape');
  await expect(page.locator('#modal')).toBeHidden();

  // Saves normalize the legacy profile to version 2 on next write.
  await page.click('#favBtn'); // remove Nevada
  await page.click('#favBtn'); // add Nevada again
  const raw = await stored(page);
  expect(raw.version).toBe(2);
  expect(raw.favorites).toEqual(['Nevada']);
  expect(raw.settings).toMatchObject({ speed: 60, event: 'snow', theme: 'dark', lang: 'en' });

  // Reload keeps the selected state and settings.
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!window.__PEOPLE__ && window.__PEOPLE__.sceneDebug().fallback?.loaded, null, { timeout: 20000 });
  await expect(page.locator('#stateSelect')).toHaveValue('California');
  await expect(page.locator('#eventSelect')).toHaveValue('snow');
  await expect(page.locator('#speedLabel')).toHaveText('60×');
  await expect(page.locator('#stName')).toHaveText('California');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  expect(errors).toEqual([]);
});

test.describe('offline', () => {
  test.use({ serviceWorkers: 'allow' });

  test('service worker precaches shell, Three.js, GLB, data and icons for offline use', async ({ page, context }) => {
    const errors = collectErrors(page);
    await page.goto(`${APP}manifest.webmanifest`, { waitUntil: 'domcontentloaded' });
    await page.evaluate(async () => {
      for (const name of ['pf-people-shell-v1', 'people-simulator--0.1.0--oldbuild', 'unrelated-other-app--cache']) {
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
    await page.waitForFunction(() => !!window.__PEOPLE__, null, { timeout: 15000 });
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 20000 });

    const cached = await page.evaluate(async () => {
      const keys = await caches.keys();
      const name = keys.find((key) => key.startsWith('people-simulator--'));
      if (!name) return { name: null, keys, urls: [] };
      const cache = await caches.open(name);
      const requests = await cache.keys();
      return { name, keys, urls: requests.map((req) => new URL(req.url).pathname) };
    });
    expect(cached.name).toMatch(/^people-simulator--\d+\.\d+\.\d+--/);
    expect(cached.keys).toContain('unrelated-other-app--cache');
    expect(cached.keys).not.toContain('pf-people-shell-v1');
    expect(cached.keys).not.toContain('people-simulator--0.1.0--oldbuild');
    expect(cached.urls.length).toBeGreaterThanOrEqual(34);
    for (const needle of [
      '/projects/people-simulator/index.html',
      '/projects/people-simulator/css/app.css',
      '/projects/people-simulator/js/main.js',
      '/projects/people-simulator/js/ui.js',
      '/projects/people-simulator/js/charts.js',
      '/projects/people-simulator/js/geo.js',
      '/projects/people-simulator/js/icons.js',
      '/projects/people-simulator/js/renderer3d.js',
      '/projects/people-simulator/js/model.js',
      '/projects/people-simulator/js/engine.js',
      '/projects/people-simulator/js/config.js',
      '/projects/people-simulator/js/i18n.js',
      '/projects/people-simulator/js/storage.js',
      '/projects/people-simulator/js/glass.js',
      '/projects/people-simulator/vendor/three.module.js',
      '/projects/people-simulator/vendor/three-addons/GLTFLoader.js',
      '/projects/people-simulator/vendor/d3.min.js',
      '/projects/people-simulator/vendor/topojson.min.js',
      '/projects/people-simulator/data/us-states-10m.json',
      '/projects/people-simulator/models/people.glb',
      '/projects/people-simulator/assets/hero.webp',
      '/projects/people-simulator/icons/icon-192.png',
      '/projects/people-simulator/icons/og-image.png',
      '/projects/people-simulator/manifest.webmanifest',
      '/projects/people-simulator/icon.svg',
      '/projects/_shared/shell.js',
      '/projects/_shared/tokens.css'
    ]) {
      expect(cached.urls, needle).toContain(needle);
    }

    await context.setOffline(true);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => !!window.__PEOPLE__, null, { timeout: 15000 });
    await waitScene(page);
    await expect(page.locator('h1')).toHaveText('People Simulator 3D');
    await page.evaluate(() => window.__PEOPLE__.setManual(true));
    await page.evaluate(() => window.__PEOPLE__.tick(0.05, true));
    await page.selectOption('#stateSelect', 'Texas');
    await expect(page.locator('#stName')).toHaveText('Texas');
    await page.selectOption('#eventSelect', 'holiday');
    await expect(page.locator('#eventBadgeText')).toHaveText('Holiday');
    await page.click('#stepHour');
    await expect(page.locator('#clockZone')).toHaveText('CT');
    await page.click('#compareBtn');
    await expect(page.locator('#cmpGrid .ps-cmp')).toHaveCount(2);
    await page.keyboard.press('Escape');
    const dbg = await page.evaluate(() => window.__PEOPLE__.sceneDebug());
    expect(dbg.scene.states).toBe(51);
    await context.setOffline(false);
    expect(errors).toEqual([]);
  });
});
