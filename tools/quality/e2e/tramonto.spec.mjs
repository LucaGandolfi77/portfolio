import { expect, test } from '@playwright/test';

const APP = '/projects/tramonto/';

// WebGL scene + fake camera: keep the spec serial and skip trace recording,
// which is unstable with continuous canvas frames in headless Chromium.
test.describe.configure({ mode: 'serial' });
test.use({ trace: 'off', reducedMotion: 'reduce' });

const MILAN = { latitude: 45.4642, longitude: 9.19 };

function collectErrors(page) {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() !== 'error') return;
    const text = message.text();
    if (/^INFO:|XNNPACK|TensorFlow Lite|gl_context|GL Driver|WebGL/i.test(text)) return;
    errors.push(text);
  });
  return errors;
}

async function setGeo(context) {
  await context.grantPermissions(['geolocation', 'camera']);
  await context.setGeolocation(MILAN);
}

async function waitScene(page) {
  await page.waitForFunction(() => {
    const state = window.__tramonto && window.__tramonto.getState();
    return state && state.sceneReady === true && document.documentElement.dataset['3d'] === 'on';
  }, null, { timeout: 25000 });
}

async function startApp(page) {
  await page.click('#btn-start');
  await page.waitForFunction(() => window.__tramonto.getState().started === true, null, { timeout: 12000 });
}

test('boots the 3D glass observatory, tracks heading and live sun data', async ({ page, context }) => {
  test.setTimeout(60000);
  const errors = collectErrors(page);
  await setGeo(context);
  await page.goto(APP);

  await expect(page).toHaveTitle(/Sunset Compass/);
  await expect(page.locator('h1')).toHaveText('Sunset Compass');
  await expect(page.locator('h1')).toHaveCount(1);
  await expect(page.locator('.back-link')).toHaveAttribute('href', '../../projects.html');
  await expect(page.locator('#view-home')).toBeVisible();
  await expect(page.locator('#view-app')).toBeHidden();
  await waitScene(page);
  await page.evaluate(() => window.__tramonto.setNow('2026-06-21T18:35:00Z'));
  await page.waitForTimeout(250);

  // Home shows real pre-start data and the glass card.
  await expect(page.locator('#home-sun-alt')).toContainText('5°');
  await expect(page.locator('#home-sunset')).toHaveText(/\d{2}:\d{2}/);
  await expect(page.locator('html')).toHaveAttribute('data-phase', 'golden');
  const homeGlass = await page.locator('.home-card').evaluate((el) => {
    const cs = getComputedStyle(el);
    return {
      backdrop: cs.backdropFilter || cs.webkitBackdropFilter || '',
      radius: parseFloat(cs.borderRadius),
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
    };
  });
  expect(homeGlass.backdrop).toContain('blur');
  expect(homeGlass.radius).toBeGreaterThan(20);
  expect(homeGlass.overflow).toBeLessThanOrEqual(1);

  const homeTargets = await page.evaluate(() => [...document.querySelectorAll('.view-home button, .view-home a')]
    .filter((el) => el.offsetParent !== null)
    .map((el) => {
      const r = el.getBoundingClientRect();
      return { id: el.id || el.className, w: Math.round(r.width), h: Math.round(r.height) };
    }));
  expect(homeTargets.length).toBeGreaterThanOrEqual(3);
  expect(Math.min(...homeTargets.map((t) => t.h))).toBeGreaterThanOrEqual(44);
  expect(Math.min(...homeTargets.map((t) => t.w))).toBeGreaterThanOrEqual(44);

  await startApp(page);
  await expect(page.locator('#view-home')).toBeHidden();
  await expect(page.locator('#view-app')).toBeVisible();
  await expect(page.locator('#view-compass')).toBeVisible();
  await expect(page.locator('#view-camera')).toBeHidden();
  await expect(page.locator('#view-tracker')).toBeHidden();

  let state = await page.evaluate(() => window.__tramonto.getState());
  expect(state.mode).toBe('compass');
  expect(state.phase).toBe('golden');
  expect(state.sceneReady).toBe(true);
  expect(state.sceneFailed).toBe(false);
  expect(state.demo).toBe(false);
  expect(Math.abs(state.lat - MILAN.latitude)).toBeLessThan(0.01);
  expect(state.sunAlt).toBeGreaterThan(4);
  expect(state.sunAlt).toBeLessThan(6.5);
  await expect(page.locator('#loc-text')).toContainText('45.4642°N');
  await expect(page.locator('#phase-chip')).toHaveText('Luce dorata');
  await expect(page.locator('#cd-time')).toHaveText(/\d{2}:\d{2}:\d{2}/);
  await expect(page.locator('#cd-sub')).toContainText(state.sunset);
  await expect(page.locator('#sun-readout')).toContainText('5°');
  await expect(page.locator('#nav-compass')).toHaveClass(/\bon\b/);

  const canvas = await page.locator('#scene3d').evaluate((el) => ({ w: el.width, h: el.height, cw: el.clientWidth, ch: el.clientHeight }));
  expect(canvas.w).toBeGreaterThan(0);
  expect(canvas.h).toBeGreaterThan(0);
  expect(canvas.cw).toBeGreaterThan(0);
  expect(canvas.ch).toBeGreaterThan(0);

  // Drag rotates the 3D dial and updates the heading.
  await page.evaluate(() => {
    const el = document.querySelector('#view-compass');
    const fire = (type, x) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 5, clientX: x, clientY: 420, button: 0 }));
    fire('pointerdown', 220);
    fire('pointermove', 340);
    fire('pointerup', 340);
  });
  await expect.poll(async () => (await page.evaluate(() => window.__tramonto.getState())).heading).toBeGreaterThan(35);
  const dragged = (await page.evaluate(() => window.__tramonto.getState())).heading;

  // Device orientation sets heading (alpha 90 => 270°).
  await page.evaluate(() => {
    window.dispatchEvent(new DeviceOrientationEvent('deviceorientation', { alpha: 90, beta: 0, gamma: 0 }));
  });
  await expect.poll(async () => (await page.evaluate(() => window.__tramonto.getState())).heading).toBe(270);
  expect(dragged).not.toBe(270);
  await page.evaluate(() => window.__tramonto.setHeading(0));

  const appGlass = await page.evaluate(() => {
    const sample = (selector) => {
      const el = document.querySelector(selector);
      const cs = getComputedStyle(el);
      return cs.backdropFilter || cs.webkitBackdropFilter || '';
    };
    const targets = [...document.querySelectorAll('#view-app button')]
      .filter((el) => el.offsetParent !== null)
      .map((el) => {
        const r = el.getBoundingClientRect();
        return { id: el.id || el.textContent.trim().slice(0, 18), w: Math.round(r.width), h: Math.round(r.height) };
      });
    return {
      sunCard: sample('.sun-card'),
      dock: sample('.dock'),
      targets,
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
    };
  });
  expect(appGlass.sunCard).toContain('blur');
  expect(appGlass.dock).toContain('blur');
  expect(appGlass.overflow).toBeLessThanOrEqual(1);
  expect(Math.min(...appGlass.targets.map((t) => t.h))).toBeGreaterThanOrEqual(44);
  expect(Math.min(...appGlass.targets.map((t) => t.w))).toBeGreaterThanOrEqual(44);
  expect(errors).toEqual([]);
});

test('dynamic phases follow the real sun and update the glass theme', async ({ page, context }) => {
  test.setTimeout(60000);
  const errors = collectErrors(page);
  await setGeo(context);
  await page.goto(APP);
  await waitScene(page);
  await startApp(page);

  const cases = [
    ['2026-06-21T11:00:00Z', 'day', 'Giorno', 60],
    ['2026-06-21T18:35:00Z', 'golden', 'Luce dorata', 5],
    ['2026-06-21T19:45:00Z', 'blue', 'Blue hour', -6],
    ['2026-06-21T23:00:00Z', 'night', 'Notte', -10]
  ];
  for (const [iso, phase, label, altLimit] of cases) {
    await page.evaluate((value) => window.__tramonto.setNow(value), iso);
    await expect(page.locator('html')).toHaveAttribute('data-phase', phase);
    await expect(page.locator('#phase-chip')).toHaveText(label);
    const state = await page.evaluate(() => window.__tramonto.getState());
    expect(state.phase).toBe(phase);
    if (altLimit > 0) expect(state.sunAlt).toBeGreaterThan(altLimit);
    else expect(state.sunAlt).toBeLessThan(0);
    const accent = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--accent').trim());
    expect(accent.length).toBeGreaterThan(3);
  }
  await page.evaluate(() => window.__tramonto.setNow('2026-06-21T23:00:00Z'));
  await expect(page.locator('#cd-label')).toHaveText('Notte');
  await page.evaluate(() => window.__tramonto.setNow(null));
  expect(errors).toEqual([]);
});

test('AR camera marks obstacles, migrates legacy storage and clears them', async ({ page, context }) => {
  test.setTimeout(70000);
  const errors = collectErrors(page);
  await setGeo(context);
  await page.addInitScript(() => {
    try {
      if (!localStorage.getItem('pf.tramonto.obstacles')) {
        localStorage.setItem('sunset_obstacles', JSON.stringify([
          { id: 7, azimuth: 180, altitude: 12, time: '09:00' }
        ]));
      }
    } catch (e) { /* ignore */ }
  });
  await page.goto(APP);
  await waitScene(page);
  await page.evaluate(() => window.__tramonto.setNow('2026-06-21T18:35:00Z'));
  await startApp(page);

  // Legacy storage is migrated into the new key on start.
  let state = await page.evaluate(() => window.__tramonto.getState());
  expect(state.obstacles).toBe(1);
  expect(state.obstaclesList[0].id).toBe(7);
  const migrated = await page.evaluate(() => JSON.parse(localStorage.getItem('pf.tramonto.obstacles')));
  expect(migrated).toHaveLength(1);

  // Face the sun before opening AR so the trajectory is inside the viewport.
  await page.evaluate(() => {
    const sunAz = window.__tramonto.getState().sunAz;
    window.__tramonto.setHeading(Math.round(sunAz));
  });
  await page.click('#nav-camera');
  await expect(page.locator('#view-camera')).toBeVisible();
  await expect(page.locator('#view-compass')).toBeHidden();
  await page.waitForFunction(() => window.__tramonto.getState().cameraActive === true, null, { timeout: 12000 });
  await expect(page.locator('#ar-fallback')).toBeHidden();
  await expect(page.locator('#ar-sun-info')).toContainText('°');
  await expect(page.locator('#ar-obs-info')).toContainText('1');

  const overlay = await page.evaluate(() => ({
    paths: document.querySelectorAll('#ar-svg path').length,
    circles: document.querySelectorAll('#ar-svg circle').length,
    viewBox: document.querySelector('#ar-svg').getAttribute('viewBox')
  }));
  expect(overlay.paths).toBeGreaterThanOrEqual(5);
  expect(overlay.circles).toBeGreaterThanOrEqual(5);
  expect(overlay.viewBox).toMatch(/^0 0 \d+ \d+$/);

  // Tap the AR viewport to mark a new obstacle.
  const tapBox = await page.locator('#ar-tap').boundingBox();
  const tapPos = { x: Math.round(tapBox.width / 2), y: Math.round(tapBox.height * 0.42) };
  await page.locator('#ar-tap').click({ position: tapPos });
  await expect.poll(async () => (await page.evaluate(() => window.__tramonto.getState())).obstacles).toBe(2);
  await expect(page.locator('#toast')).toContainText('Ostacolo segnato');
  state = await page.evaluate(() => window.__tramonto.getState());
  expect(state.obstaclesList[1].azimuth).toBeCloseTo(state.heading % 360, 0);
  let stored = await page.evaluate(() => JSON.parse(localStorage.getItem('pf.tramonto.obstacles')));
  expect(stored).toHaveLength(2);

  // Tapping the same marker removes only that obstacle.
  await page.locator('#ar-tap').click({ position: tapPos });
  await expect.poll(async () => (await page.evaluate(() => window.__tramonto.getState())).obstacles).toBe(1);
  await expect(page.locator('#toast')).toContainText('Ostacolo rimosso');
  stored = await page.evaluate(() => JSON.parse(localStorage.getItem('pf.tramonto.obstacles')));
  expect(stored).toHaveLength(1);
  expect(stored[0].id).toBe(7);

  // Marking again restores the marker for the compass + clear flow.
  await page.locator('#ar-tap').click({ position: tapPos });
  await expect.poll(async () => (await page.evaluate(() => window.__tramonto.getState())).obstacles).toBe(2);

  await page.click('#nav-compass');
  await expect(page.locator('#obs-count')).toHaveText('2');

  await page.click('#nav-camera');
  await page.waitForFunction(() => window.__tramonto.getState().cameraActive === true, null, { timeout: 12000 });
  await expect(page.locator('#ar-fallback')).toBeHidden();
  await page.click('#btn-clear-obs');
  await expect.poll(async () => (await page.evaluate(() => window.__tramonto.getState())).obstacles).toBe(0);
  await expect(page.locator('#ar-obs-info')).toContainText('0');
  expect(await page.evaluate(() => localStorage.getItem('pf.tramonto.obstacles'))).toBe('[]');
  expect(errors).toEqual([]);
});

test('denied camera shows the glass fallback and keeps the rest working', async ({ page, context }) => {
  test.setTimeout(60000);
  const errors = collectErrors(page);
  await setGeo(context);
  await page.addInitScript(() => {
    if (navigator.mediaDevices) {
      navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('Permission denied', 'NotAllowedError'));
    }
  });
  await page.goto(APP);
  await waitScene(page);
  await page.evaluate(() => window.__tramonto.setNow('2026-06-21T18:35:00Z'));
  await startApp(page);
  await page.click('#nav-camera');
  await expect(page.locator('#ar-fallback')).toBeVisible({ timeout: 10000 });
  await expect(page.locator('#ar-fallback-title')).toHaveText('Camera non disponibile');
  await expect(page.locator('#ar-fallback-text')).toContainText('Abilita i permessi');
  await page.evaluate(() => {
    const el = document.querySelector('#ar-tap');
    const rect = el.getBoundingClientRect();
    el.dispatchEvent(new MouseEvent('click', {
      bubbles: true,
      clientX: rect.left + rect.width / 2,
      clientY: rect.top + rect.height / 2
    }));
  });
  expect((await page.evaluate(() => window.__tramonto.getState())).obstacles).toBe(0);
  await page.click('#nav-compass');
  await expect(page.locator('#view-compass')).toBeVisible();
  expect(errors).toEqual([]);
});

test('timeline renders 12 solar hours and language switch persists', async ({ page, context }) => {
  test.setTimeout(60000);
  const errors = collectErrors(page);
  await setGeo(context);
  await page.goto(APP);
  await waitScene(page);

  await page.click('#home-lang');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('#btn-start')).toContainText('Start');
  await expect(page.locator('#home-lang')).toHaveText('IT');
  const savedLang = await page.evaluate(() => ({
    own: localStorage.getItem('pf.tramonto.lang'),
    legacy: localStorage.getItem('lang'),
    site: localStorage.getItem('site_lang')
  }));
  expect(savedLang).toEqual({ own: 'en', legacy: 'en', site: 'en' });
  await page.reload();
  await waitScene(page);
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('#btn-start')).toContainText('Start');

  await page.evaluate(() => window.__tramonto.setNow('2026-06-21T18:35:00Z'));
  await startApp(page);
  await expect(page.locator('#phase-chip')).toHaveText('Golden light');
  await expect(page.locator('#nav-compass')).toContainText('Compass');
  const sunset = (await page.evaluate(() => window.__tramonto.getState())).sunset;
  await page.click('#nav-tracker');
  await expect(page.locator('#view-tracker')).toBeVisible();
  await expect(page.locator('.trail-row')).toHaveCount(12);
  await expect(page.locator('.trail-hero-time')).toHaveText(sunset);
  await expect(page.locator('.trail-row .event-pill').first()).toBeVisible();
  const trackerGlass = await page.locator('.tracker-sheet').evaluate((el) => {
    const cs = getComputedStyle(el);
    return cs.backdropFilter || cs.webkitBackdropFilter || '';
  });
  expect(trackerGlass).toContain('blur');
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);

  await page.click('#btn-lang');
  await expect(page.locator('html')).toHaveAttribute('lang', 'it');
  await expect(page.locator('#phase-chip')).toHaveText('Luce dorata');
  await expect(page.locator('#nav-compass')).toContainText('Bussola');
  expect(errors).toEqual([]);
});

test('timeline time travel moves the sun through night and resets', async ({ page, context }) => {
  test.setTimeout(60000);
  const errors = collectErrors(page);
  await setGeo(context);
  await page.goto(APP);
  await waitScene(page);
  await page.evaluate(() => window.__tramonto.setNow('2026-06-21T18:35:00Z'));
  await startApp(page);
  await expect(page.locator('html')).toHaveAttribute('data-phase', 'golden');

  await page.click('#nav-tracker');
  await expect(page.locator('#view-tracker')).toBeVisible();
  await expect(page.locator('#time-travel')).toHaveValue('0');
  await expect(page.locator('#time-travel-label')).toHaveText('Ora');
  await expect(page.locator('#time-reset')).toBeDisabled();

  await page.locator('#time-travel').evaluate((el, value) => {
    el.value = String(value);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }, 120);
  await expect(page.locator('#time-travel-label')).toHaveText('+2h');
  await expect(page.locator('#time-reset')).toBeEnabled();
  await expect(page.locator('html')).toHaveAttribute('data-phase', 'night');
  const shifted = await page.evaluate(() => window.__tramonto.getState());
  expect(shifted.timeOffsetMin).toBe(120);
  expect(shifted.effectiveNow).toBe('2026-06-21T20:35:00.000Z');
  expect(shifted.phase).toBe('night');
  await expect(page.locator('.trail-row')).toHaveCount(12);
  await expect(page.locator('.trail-row.now')).toContainText('ORA');
  await expect(page.locator('.trail-row.now .trail-alt')).toContainText('▼');

  const layout = await page.evaluate(() => {
    const sheet = document.querySelector('.tracker-sheet');
    const reset = document.querySelector('#time-reset').getBoundingClientRect();
    const slider = document.querySelector('#time-travel').getBoundingClientRect();
    return {
      overflow: Math.max(
        document.documentElement.scrollWidth - document.documentElement.clientWidth,
        sheet.scrollWidth - sheet.clientWidth
      ),
      resetH: Math.round(reset.height),
      sliderH: Math.round(slider.height)
    };
  });
  expect(layout.overflow).toBeLessThanOrEqual(2);
  expect(layout.resetH).toBeGreaterThanOrEqual(44);
  expect(layout.sliderH).toBeGreaterThanOrEqual(44);

  await page.click('#time-reset');
  await expect(page.locator('#time-travel')).toHaveValue('0');
  await expect(page.locator('#time-travel-label')).toHaveText('Ora');
  await expect(page.locator('#time-reset')).toBeDisabled();
  await expect(page.locator('html')).toHaveAttribute('data-phase', 'golden');
  expect((await page.evaluate(() => window.__tramonto.getState())).timeOffsetMin).toBe(0);
  expect(errors).toEqual([]);
});

test('offline reload keeps the 3D Blender scene, icons and shell working', async ({ page, context }) => {
  test.setTimeout(80000);
  const errors = collectErrors(page);
  await setGeo(context);
  await page.goto(APP);
  await waitScene(page);
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await page.reload();
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller), null, { timeout: 15000 });
  await waitScene(page);

  await expect.poll(async () => page.evaluate(async () => {
    const names = await caches.keys();
    const name = names.find((entry) => entry.startsWith('tramonto--'));
    if (!name) return [];
    const cache = await caches.open(name);
    return (await cache.keys()).map((request) => new URL(request.url).pathname);
  }), { timeout: 15000 }).toEqual(expect.arrayContaining([
    expect.stringContaining('/projects/tramonto/index.html'),
    expect.stringContaining('/projects/tramonto/styles.css'),
    expect.stringContaining('/projects/tramonto/js/scene3d.js'),
    expect.stringContaining('/projects/tramonto/models/tramonto.glb'),
    expect.stringContaining('/projects/tramonto/icons/icon-192.png'),
    expect.stringContaining('/games/_vendor/three.module.js'),
    expect.stringContaining('/games/_vendor/three-addons/GLTFLoader.js')
  ]));

  await context.setOffline(true);
  try {
    await page.reload({ waitUntil: 'domcontentloaded' });
    await waitScene(page);
    await expect(page.locator('#view-home')).toBeVisible();
    await expect(page.locator('h1')).toHaveText('Sunset Compass');
    await page.evaluate(() => window.__tramonto.setNow('2026-06-21T18:35:00Z'));
    await startApp(page);
    await expect(page.locator('#view-compass')).toBeVisible();
    const offline = await page.evaluate(async () => {
      const icon = await fetch('./icons/icon-512.png');
      const model = await fetch('./models/tramonto.glb');
      return {
        iconOk: icon.ok,
        iconType: icon.headers.get('content-type') || '',
        modelOk: model.ok,
        sceneReady: window.__tramonto.getState().sceneReady,
        phase: window.__tramonto.getState().phase
      };
    });
    expect(offline.iconOk).toBe(true);
    expect(offline.iconType).toContain('image/png');
    expect(offline.modelOk).toBe(true);
    expect(offline.sceneReady).toBe(true);
    expect(offline.phase).toBe('golden');
  } finally {
    await context.setOffline(false);
  }
  expect(errors).toEqual([]);
});
