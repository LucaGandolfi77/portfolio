import { expect, test } from '@playwright/test';
import { WATCHES } from '../../../projects/casa-meridiana/js/watches-data.js';

const APP = '/projects/casa-meridiana/';

test.describe.configure({ mode: 'serial' });
test.use({ trace: 'off' });

function collectErrors(page) {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() !== 'error') return;
    errors.push(message.text());
  });
  return errors;
}

async function waitReady(page) {
  await page.waitForFunction(() => document.documentElement.dataset.ready === '1', null, { timeout: 25000 });
}

async function selectWatch(page, id) {
  await page.locator(`[data-watch="${id}"]`).click();
  await page.waitForFunction((watchId) => {
    const s = window.__MERIDIANA__ && window.__MERIDIANA__.state;
    return s && s.selected === watchId && s.modelLoaded === true;
  }, id, { timeout: 15000 });
  await page.waitForTimeout(120);
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    try {
      localStorage.setItem('pf.lang', 'en');
      localStorage.setItem('pf.theme', 'dark');
    } catch (error) { /* ignore */ }
  });
});

test('Cabinet of 11 original Blender watches, local assets and responsive stage', async ({ page }) => {
  test.setTimeout(120000);
  const errors = collectErrors(page);
  const external = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (url.origin !== 'http://127.0.0.1:4173') external.push(request.url());
  });
  await page.goto(APP);
  await waitReady(page);

  await expect(page.locator('.pf-shell__title')).toHaveText('Casa Meridiana');
  await expect(page.locator('.pf-shell__back')).toHaveAttribute('href', '../../projects.html');
  await expect(page.locator('h1')).toHaveText('CASA MERIDIANA');
  await expect(page.locator('h1')).toHaveCount(1);
  await expect(page.locator('.cm-logo')).toBeVisible();
  await expect(page.locator('.cm-watch')).toHaveCount(11); // 10 visible + locked secret
  await expect(page.locator('.cm-watch.is-locked')).toHaveCount(1);
  await expect(page.locator('.cm-watch:not(.is-locked)')).toHaveCount(10);
  await expect.poll(async () => page.evaluate(() => Array.from(document.querySelectorAll('.cm-watch:not(.is-locked) img'))
    .every((img) => img.complete && img.naturalWidth > 0))).toBe(true);

  const meta = await page.evaluate(() => ({
    overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    serif: document.fonts.check('600 28px "Cormorant Garamond"'),
    sans: document.fonts.check('500 14px Inter'),
    h1Font: getComputedStyle(document.querySelector('h1')).fontFamily,
    cardRadius: parseFloat(getComputedStyle(document.querySelector('.cm-card')).borderRadius),
    canvas: (() => { const c = document.getElementById('watchCanvas'); return { w: c.width, h: c.height }; })()
  }));
  expect(meta.overflow).toBeLessThanOrEqual(1);
  expect(meta.serif).toBe(true);
  expect(meta.sans).toBe(true);
  expect(meta.h1Font).toContain('Cormorant Garamond');
  expect(meta.cardRadius).toBeGreaterThanOrEqual(16);
  expect(meta.canvas.w).toBeGreaterThan(100);
  expect(meta.canvas.h).toBeGreaterThan(100);
  expect(external, external.join('\n')).toEqual([]);

  const viewportMeta = await page.locator('meta[name="viewport"]').getAttribute('content');
  expect(viewportMeta).not.toContain('user-scalable=no');

  const isMobile = page.viewportSize().width <= 820;
  const controls = await page.evaluate(() => Array.from(document.querySelectorAll('.cm-viewbtns .cm-chip, #soundToggle, #timeMachineJump'))
    .filter((el) => el.getBoundingClientRect().width > 0 && el.getBoundingClientRect().height > 0)
    .map((el) => ({ label: el.textContent.trim(), h: Math.round(el.getBoundingClientRect().height) })));
  for (const control of controls) {
    expect(control.h, control.label).toBeGreaterThanOrEqual(isMobile ? 44 : 36);
  }

  // Every visible watch loads its own Blender GLB and exposes its name + complications.
  for (const watch of WATCHES.filter((w) => !w.hidden)) {
    await selectWatch(page, watch.id);
    await expect(page.locator('#watchName')).toHaveText(watch.name);
    await expect(page.locator('#watchNumberBadge')).toContainText(watch.number);
    const state = await page.evaluate(() => ({ ...window.__MERIDIANA__.state, profile: undefined }));
    expect(state.modelLoaded).toBe(true);
    expect(state.selected).toBe(watch.id);
  }

  expect(errors, errors.join('\n')).toEqual([]);
});

test('Complications: chrono, moon, perpetual calendar (2100), slide rule, compass, solar, GMT, tourbillon, dive', async ({ page }) => {
  test.setTimeout(120000);
  const errors = collectErrors(page);
  await page.goto(APP);
  await waitReady(page);

  // Pista 62 — chronograph, tachymeter, reset and flyback hold.
  await selectWatch(page, 'pista-62');
  await page.locator('[data-action="chrono-toggle"]').click();
  await page.waitForTimeout(420);
  await page.locator('[data-action="chrono-toggle"]').click();
  await expect(page.locator('#watchReadout')).toContainText('Tachymeter');
  expect(await page.evaluate(() => window.__MERIDIANA__.state.chronoMs)).toBeGreaterThan(250);
  await page.locator('[data-action="chrono-reset"]').click();
  expect(await page.evaluate(() => window.__MERIDIANA__.state.chronoMs)).toBeLessThan(80);
  await page.locator('[data-pusher="A"]').dispatchEvent('pointerdown', { pointerId: 11, pointerType: 'touch', isPrimary: true, button: 0 });
  await page.locator('[data-pusher="B"]').dispatchEvent('pointerdown', { pointerId: 12, pointerType: 'touch', isPrimary: false, button: 0 });
  await page.waitForTimeout(520);
  await expect(page.locator('#watchReadout')).toContainText('FLYBACK');
  await page.locator('[data-pusher="A"]').dispatchEvent('pointerup', { pointerId: 11, pointerType: 'touch', isPrimary: true, button: 0 });
  await page.locator('[data-pusher="B"]').dispatchEvent('pointerup', { pointerId: 12, pointerType: 'touch', isPrimary: false, button: 0 });

  // Selene — real moon phase and Time Machine.
  await selectWatch(page, 'selene');
  await page.evaluate(() => window.__MERIDIANA__.setTime('2026-12-29T12:00:00'));
  await page.waitForTimeout(250);
  await expect(page.locator('#watchReadout')).toContainText('Waning gibbous');
  await expect(page.locator('#watchReadout')).toContainText('2027');

  // Annuario — Gregorian perpetual calendar, 2100 is not a leap year.
  await selectWatch(page, 'annuario');
  await page.evaluate(() => window.__MERIDIANA__.setTime('2100-02-28T12:00:00'));
  await page.waitForTimeout(200);
  await page.locator('[data-action="perp"][data-unit="day"][data-dir="1"]').click();
  await expect(page.locator('#watchReadout')).toContainText('1 March 2100');
  await expect(page.locator('#watchReadout')).toContainText('2100 is not a leap year');

  // Rotta 9 — circular slide rule.
  await selectWatch(page, 'rotta-9');
  await page.locator('[data-action="slide"]').click();
  await expect(page.locator('#watchReadout')).toContainText('480');

  // Esploratore 43 — compass sun bearing and hacking.
  await selectWatch(page, 'esploratore-43');
  await page.locator('[data-action="hack"]').click();
  await expect(page.locator('#watchReadout')).toContainText('Crown pulled');
  await page.evaluate(() => window.__MERIDIANA__.setTime('2026-06-21T12:00:00'));
  await page.waitForTimeout(200);
  await expect(page.locator('#watchReadout')).toContainText('180°');

  // Solare — solar charge.
  await selectWatch(page, 'solare');
  const solarBefore = await page.evaluate(() => window.__MERIDIANA__.state.profile.solar);
  await page.locator('[data-action="solar-expose"]').click();
  expect(await page.evaluate(() => window.__MERIDIANA__.state.profile.solar)).toBeGreaterThan(solarBefore);

  // Meridiano 24 — city selector.
  await selectWatch(page, 'meridiano-24');
  await page.locator('#citySelect').selectOption('new-york');
  await expect(page.locator('#watchReadout')).toContainText('New York');

  // Regolatore 60 — winding, showcase, back view and exploded view.
  await selectWatch(page, 'regolatore-60');
  const reserveBefore = await page.evaluate(() => window.__MERIDIANA__.state.profile.reserve);
  await page.locator('[data-action="wind"]').click();
  expect(await page.evaluate(() => window.__MERIDIANA__.state.profile.reserve)).toBeGreaterThan(reserveBefore);
  await page.locator('[data-action="showcase"]').click();
  expect(await page.evaluate(() => window.__MERIDIANA__.state.showcase)).toBe(true);
  await page.locator('#viewBack').click();
  await page.waitForFunction(() => window.__MERIDIANA__.viewer.pose.targetRotY > 3);
  await page.waitForFunction(() => Math.abs(window.__MERIDIANA__.viewer.pose.curRotY - window.__MERIDIANA__.viewer.pose.targetRotY) < 0.05, null, { timeout: 15000 });
  await page.locator('#explodeBtn').click();
  await page.waitForFunction(() => window.__MERIDIANA__.viewer.pose.explodeT > 0.5, null, { timeout: 15000 });

  // Abisso 300 — bezel and Lume.
  await selectWatch(page, 'abisso-300');
  await page.locator('#lumeBtn').click();
  expect(await page.evaluate(() => window.__MERIDIANA__.state.lume)).toBe(true);
  await expect(page.locator('#watchStage')).toHaveClass(/is-lume/);
  await page.locator('[data-action="bezel-plus"]').click();
  expect(await page.evaluate(() => window.__MERIDIANA__.state.profile.bezel)).toBe(1);
  await expect(page.locator('#watchReadout')).toContainText('Bezel elapsed');

  expect(errors, errors.join('\n')).toEqual([]);
});

test('Quarzo 84 multi-button chords unlock Notturno 00; state and offline PWA survive reload', async ({ page, context }) => {
  test.setTimeout(120000);
  const errors = collectErrors(page);
  await page.goto(APP);
  await waitReady(page);
  await selectWatch(page, 'quarzo-84');

  // A single click still works: time -> date.
  await page.locator('.cm-key[data-button="BtnMode"]').click();
  expect(await page.evaluate(() => window.__MERIDIANA__.state.digitalMode)).toBe('date');

  // LIGHT + START = rainbow, without firing the individual buttons.
  await page.evaluate(() => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); });
  await page.waitForTimeout(60);
  await page.keyboard.down('l');
  await page.keyboard.down('s');
  await expect.poll(async () => page.evaluate(() => window.__MERIDIANA__.state.chord)).toBe('rainbow');
  await expect(page.locator('#watchReadout')).toContainText('Rainbow wave');
  await page.keyboard.up('l');
  await page.keyboard.up('s');
  await page.waitForFunction(() => window.__MERIDIANA__.state.chord === null, null, { timeout: 6000 });
  expect(await page.evaluate(() => window.__MERIDIANA__.state.digitalMode)).toBe('date');

  // All four buttons = wormhole + permanent unlock of Notturno 00.
  for (const id of ['BtnMode', 'BtnLight', 'BtnStart', 'BtnReset']) {
    await page.locator(`.cm-key[data-button="${id}"]`).dispatchEvent('pointerdown', { pointerId: 21, pointerType: 'touch', isPrimary: true, button: 0 });
  }
  await expect.poll(async () => page.evaluate(() => window.__MERIDIANA__.state.chord)).toBe('wormhole');
  expect(await page.evaluate(() => window.__MERIDIANA__.state.profile.unlockedSecret)).toBe(true);
  await expect(page.locator('[data-watch="notturno-00"]')).toHaveCount(1);
  for (const id of ['BtnMode', 'BtnLight', 'BtnStart', 'BtnReset']) {
    await page.locator(`.cm-key[data-button="${id}"]`).dispatchEvent('pointerup', { pointerId: 21, pointerType: 'touch', isPrimary: true, button: 0 });
  }
  await page.waitForFunction(() => window.__MERIDIANA__.state.chord === null, null, { timeout: 6000 });

  await selectWatch(page, 'notturno-00');
  await expect(page.locator('#watchName')).toHaveText('Notturno 00');
  await expect(page.locator('#panelSecret')).toBeVisible();
  await expect(page.locator('#watchReadout')).toContainText('Sidereal time');

  // Reload: secret card and selection persist.
  await page.reload({ waitUntil: 'domcontentloaded' });
  await waitReady(page);
  await expect(page.locator('[data-watch="notturno-00"]')).toHaveCount(1);
  await page.waitForFunction(() => window.__MERIDIANA__.state.selected === 'notturno-00' && window.__MERIDIANA__.state.modelLoaded === true, null, { timeout: 15000 });
  await expect(page.locator('#watchName')).toHaveText('Notturno 00');

  // Offline: service worker has the GLBs and cards, reload works and the 3D loads.
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await expect.poll(async () => page.evaluate(async () => {
    if (!('caches' in window)) return false;
    const a = await caches.match('./models3d/notturno-00.glb');
    const b = await caches.match('./models3d/abisso-300.glb');
    const c = await caches.match('./renders/cards/selene.png');
    return !!(a && b && c);
  }), { timeout: 20000 }).toBe(true);
  await context.setOffline(true);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await waitReady(page);
  await page.waitForFunction(() => window.__MERIDIANA__.state.modelLoaded === true, null, { timeout: 15000 });
  await expect(page.locator('h1')).toHaveText('CASA MERIDIANA');
  await expect(page.locator('#watchName')).toHaveText('Notturno 00');

  expect(errors, errors.join('\n')).toEqual([]);
});
