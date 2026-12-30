import { expect, test } from '@playwright/test';
import fs from 'node:fs';
import { lightGL } from './helpers/light-gl.mjs';

const APP = '/projects/privacy-audit/';
const ORIGIN = 'http://127.0.0.1:4173';

test.describe.configure({ mode: 'serial' });
test.setTimeout(90_000);
test.use({ serviceWorkers: 'block' });

function collectErrors(page) {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() !== 'error') return;
    errors.push(message.text());
  });
  return errors;
}

function watchExternal(page) {
  const external = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (url.origin !== ORIGIN) external.push(request.url());
  });
  return external;
}

async function openApp(page, options = {}) {
  await lightGL(page, 20);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(({ lang, theme, seed, cookies }) => {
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
      for (const [name, value] of Object.entries(cookies || {})) {
        document.cookie = `${name}=${value}; path=/`;
      }
    } catch (err) { /* ignore */ }
  }, {
    lang: options.lang || 'en',
    theme: options.theme || 'light',
    seed: options.seed || null,
    cookies: options.cookies || null
  });
  page.setDefaultTimeout(15000);
  await page.goto(`${APP}index.html`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!window.__PRIVACY__, null, { timeout: 15000 });
}

async function waitScene(page) {
  await page.waitForFunction(() => {
    const d = window.__PRIVACY__ && window.__PRIVACY__.sceneDebug();
    return Boolean(d && d.scene && d.scene.loaded);
  }, null, { timeout: 30000 });
}

async function waitSnapshot(page) {
  await page.waitForFunction(() => Boolean(window.__PRIVACY__ && window.__PRIVACY__.state().snapshot), null, { timeout: 15000 });
}

async function shellSelect(page, selector, value) {
  if (!(await page.locator(selector).isVisible())) await page.locator('.pf-shell__menu-btn').click();
  await page.locator(selector).selectOption(value);
  if (await page.locator('.pf-shell__menu-btn').getAttribute('aria-expanded') === 'true') {
    await page.locator('.pf-shell__menu-btn').click();
  }
}

async function seedDatabases(page) {
  await page.evaluate(async () => {
    const make = (name, count) => new Promise((resolve, reject) => {
      const req = indexedDB.open(name, 1);
      req.onupgradeneeded = () => { req.result.createObjectStore('items', { autoIncrement: true }); };
      req.onsuccess = () => {
        const db = req.result;
        const tx = db.transaction('items', 'readwrite');
        const store = tx.objectStore('items');
        for (let i = 0; i < count; i += 1) store.put({ i, text: 'x'.repeat(24) });
        tx.oncomplete = () => { db.close(); resolve(); };
        tx.onerror = () => { db.close(); reject(tx.error); };
      };
      req.onerror = () => reject(req.error);
    });
    await make('PrivacyAuditDB', 2);
    await make('OtherAppDB', 3);
  });
}

async function downloadText(page, trigger) {
  const downloadPromise = page.waitForEvent('download');
  await trigger();
  const download = await downloadPromise;
  const file = await download.path();
  return { name: download.suggestedFilename(), text: fs.readFileSync(file, 'utf8') };
}

test('studio: 3D observatory, live scan, tabs, scoped cleanup, export, language and theme', async ({ page }) => {
  const errors = collectErrors(page);
  const external = watchExternal(page);
  await openApp(page, {
    seed: { 'pa:testkey': 'hello-world', 'pf.demo': 'keep-me' },
    cookies: { pa_theme: 'dark', other_cookie: 'val' }
  });
  await waitScene(page);
  await waitSnapshot(page);
  await seedDatabases(page);
  await page.click('#refreshBtn');
  await expect.poll(() => page.evaluate(() => window.__PRIVACY__.state().summary.score)).toBe(67);
  await expect(page.locator('#refreshBtn')).not.toHaveClass(/is-scanning/);
  const snap0 = await page.evaluate(() => window.__PRIVACY__.state().snapshot);
  const permExposure = ['notifications', 'geolocation'].filter((k) => ['granted', 'default', 'prompt'].includes(snap0.permissions[k])).length;
  const permLabel = { granted: 'granted', denied: 'denied', default: 'default', prompt: 'default', unsupported: 'unsupported' }[snap0.permissions.notifications] || 'unsupported';

  // Document shell and Liquid Glass.
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect(page.locator('.pf-shell__title')).toHaveText('Privacy Audit 3D');
  await expect(page).toHaveTitle('Privacy Audit 3D — Local Data Transparency');
  await expect(page.locator('h1')).toHaveCount(1);
  await expect(page.locator('h1')).toHaveText('Privacy Audit 3D');

  const meta = await page.evaluate(() => {
    const glass = getComputedStyle(document.querySelector('.pa-top'));
    const card = getComputedStyle(document.querySelector('.pa-card'));
    const stage = getComputedStyle(document.querySelector('.pa-stage'));
    return {
      backdrop: glass.backdropFilter || glass.webkitBackdropFilter || '',
      radius: parseFloat(glass.borderRadius),
      cardRadius: parseFloat(card.borderRadius),
      stageRadius: parseFloat(stage.borderRadius),
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      bodyBg: getComputedStyle(document.body).backgroundColor,
      ambient: !!document.querySelector('.pa-ambient'),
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
  expect(meta.bodyBg).toBe('rgb(238, 242, 251)');
  expect(meta.ambient).toBe(true);
  expect(meta.viewport).not.toContain('user-scalable=no');
  expect(meta.viewport).not.toContain('maximum-scale=1');
  expect(meta.manifest).toBe('./manifest.webmanifest');
  expect(meta.skipHidden).toBe(true);

  // 3D observatory loaded from the Blender GLB and driven by the live snapshot.
  const dbg = await page.evaluate(() => window.__PRIVACY__.sceneDebug());
  expect(dbg.webgl).toBe(true);
  expect(dbg.sceneMode).toBe('3d');
  expect(dbg.scene.kind).toBe('audit3d');
  expect(dbg.scene.loaded).toBe(true);
  expect(dbg.scene.nodes).toBe(58);
  expect(dbg.scene.triangles).toBeGreaterThan(8000);
  expect(dbg.scene.calls).toBeGreaterThan(20);
  expect(dbg.scene.reducedMotion).toBe(true);
  expect(dbg.scene.tokens).toEqual({ cookies: 2, storage: 4, database: 5, permissions: permExposure });
  expect(dbg.scene.tokenTones).toEqual({
    cookies: 'low', storage: 'medium', database: 'medium',
    permissions: permExposure === 0 ? 'idle' : permExposure <= 3 ? 'low' : 'medium'
  });
  expect(dbg.scene.score).toBe(67);
  expect(dbg.scene.tone).toBe('warn');
  await expect(page.locator('#app')).toHaveAttribute('data-scene', '3d');
  await expect(page.locator('#auditCanvas')).toBeVisible();
  await expect(page.locator('#stageLoading')).toBeHidden();
  await expect(page.locator('#stageFallback')).toBeHidden();
  await expect(page.locator('#stageBadge')).toHaveText('Blender 3D · live privacy scan');
  await expect(page.locator('#stageHint')).toContainText('Drag to orbit');

  // Score, stats, pills and details reflect the seeded snapshot.
  await expect(page.locator('#scoreValue')).toHaveText('67');
  await expect(page.locator('#scoreLabel')).toHaveText('Some traces found');
  await expect(page.locator('#scoreRingWrap')).toHaveAttribute('data-tone', 'warn');
  await expect(page.locator('#statCookies')).toHaveText('2');
  await expect(page.locator('#statStorage')).toHaveText('4');
  await expect(page.locator('#statIdb')).toHaveText('5');
  await expect(page.locator('#statIdbSub')).toHaveText('2 databases');
  await expect(page.locator('#statPermissions')).toHaveText(permLabel);
  await expect(page.locator('#statPwaSub')).toHaveText('Browser tab');
  await expect(page.locator('#securePill')).toHaveText('Secure context');
  await expect(page.locator('#securePill')).toHaveClass(/good/);
  await expect(page.locator('#standalonePill')).toHaveText('Browser tab');
  await expect(page.locator('#auditTime')).toHaveText(/\d{2}:\d{2}:\d{2}/);
  await expect(page.locator('.pa-detail-section')).toHaveCount(5);
  const cookiesSection = page.locator('.pa-detail-section[data-section="cookies"]');
  await expect(cookiesSection).toContainText('HttpOnly cookies are invisible to JavaScript');
  await expect(cookiesSection.locator('.pa-detail-row')).toHaveCount(2);
  await expect(cookiesSection).toContainText('pa_theme');
  await expect(cookiesSection.locator('.pa-detail-row', { hasText: 'pa_theme' }).locator('.pa-tag')).toHaveText('App data');
  await expect(cookiesSection.locator('.pa-detail-row', { hasText: 'other_cookie' }).locator('.pa-tag')).toHaveText('Unknown');
  await expect(page.locator('.pa-detail-section[data-section="storage"] .pa-detail-row')).toHaveCount(4);
  const idbSection = page.locator('.pa-detail-section[data-section="idb"]');
  await expect(idbSection.locator('.pa-db-card')).toHaveCount(2);
  await expect(idbSection).toContainText('PrivacyAuditDB');
  await expect(idbSection).toContainText('OtherAppDB');
  await expect(idbSection.locator('.pa-db-card', { hasText: 'PrivacyAuditDB' })).toContainText('2 records');
  await expect(idbSection.locator('.pa-db-card', { hasText: 'OtherAppDB' })).toContainText('3 records');

  // Manual frame clock, camera orbit, zoom and reset.
  await page.evaluate(() => window.__PRIVACY__.setManual(true));
  await page.evaluate(() => window.__PRIVACY__.tick(0.02, true));
  const cam0 = await page.evaluate(() => window.__PRIVACY__.sceneDebug().scene);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.locator('#auditCanvas').focus();
  await page.keyboard.press('ArrowRight');
  let cam = await page.evaluate(() => window.__PRIVACY__.sceneDebug().scene);
  expect(cam.yaw).toBeGreaterThan(cam0.yaw);
  await page.keyboard.press('Home');
  cam = await page.evaluate(() => window.__PRIVACY__.sceneDebug().scene);
  expect(cam.yaw).toBeCloseTo(0, 5);
  expect(cam.pitch).toBeCloseTo(cam0.pitch, 5);
  expect(cam.zoom).toBe(1);
  await page.click('#zoomIn');
  expect((await page.evaluate(() => window.__PRIVACY__.sceneDebug().scene)).zoom).toBeLessThan(1);
  await page.click('#zoomOut');
  await page.click('#resetView');
  expect((await page.evaluate(() => window.__PRIVACY__.sceneDebug().scene)).zoom).toBeCloseTo(1, 5);
  const box = await page.locator('#auditCanvas').boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height * 0.5);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 70, box.y + box.height * 0.5 + 18, { steps: 5 });
  await page.mouse.up();
  cam = await page.evaluate(() => window.__PRIVACY__.sceneDebug().scene);
  expect(cam.yaw).toBeGreaterThan(0.1);
  await page.click('#resetView');
  cam = await page.evaluate(() => window.__PRIVACY__.sceneDebug().scene);
  expect(cam.yaw).toBeCloseTo(0, 5);

  // Clicking each data token opens and flashes its detail section.
  for (const [category, section] of [['cookies', 'cookies'], ['storage', 'storage'], ['database', 'idb'], ['permissions', 'permissions']]) {
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.evaluate(() => window.__PRIVACY__.tick(0.016, true));
    const pt = await page.evaluate((cat) => window.__PRIVACY__.tokenScreenPoint(cat), category);
    expect(pt).toBeTruthy();
    await page.mouse.click(pt.x, pt.y);
    await expect.poll(() => page.evaluate(() => window.__PRIVACY__.state().tab)).toBe('details');
    await expect(page.locator(`.pa-detail-section[data-section="${section}"]`)).toHaveClass(/is-flash/);
    await expect(page.locator('.pa-detail-section.is-flash')).toHaveCount(1);
  }
  await page.evaluate(() => window.scrollTo(0, 0));

  // Tabs: mouse and keyboard shortcuts.
  await page.click('#tabControls');
  await expect(page.locator('#panel-controls')).toBeVisible();
  await expect(page.locator('#tabControls')).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('#tabDetails')).toHaveAttribute('aria-selected', 'false');
  await page.keyboard.press('3');
  await expect(page.locator('#panel-export')).toBeVisible();
  await expect(page.locator('#exportLabel')).toHaveText('Download JSON');
  await page.keyboard.press('4');
  await expect(page.locator('#panel-log')).toBeVisible();
  await page.keyboard.press('1');
  await expect(page.locator('#panel-details')).toBeVisible();

  // Keyboard rescan picks up new app data.
  await page.evaluate(() => { localStorage.setItem('pa:shortcut', '1'); window.scrollTo(0, 0); });
  await page.keyboard.press('r');
  await expect.poll(() => page.evaluate(() => (window.__PRIVACY__.state().snapshot.localStorage.items || []).some((i) => i.key === 'pa:shortcut'))).toBe(true);
  await expect.poll(() => page.evaluate(() => window.__PRIVACY__.state().summary.score)).toBe(64);
  await expect(page.locator('#statStorage')).toHaveText('5');
  await expect(page.locator('#statStorageSub')).toHaveText(/bytes/);

  // Tutorial modal: content, Escape and focus restoration.
  await page.click('#tutorialBtn');
  await expect(page.locator('#modal')).toBeVisible();
  await expect(page.locator('#modalTitle')).toHaveText('How it works');
  await expect(page.locator('.pa-tut__step')).toHaveCount(3);
  await expect(page.locator('.pa-keys li')).toHaveCount(3);
  await page.keyboard.press('Escape');
  await expect(page.locator('#modal')).toBeHidden();
  await expect(page.locator('#tutorialBtn')).toBeFocused();

  // App-scope cleanup: cookies.
  await page.click('#tabControls');
  await page.click('#clearCookiesApp');
  await expect(page.locator('#modal')).toBeVisible();
  await expect(page.locator('#modalTitle')).toHaveText('Confirm action');
  await expect(page.locator('.pa-danger__lead')).toContainText('All readable cookies');
  await expect(page.locator('.pa-danger__lead')).toContainText('“OK”');
  await expect(page.locator('.pa-danger__warning')).toBeHidden();
  await expect(page.locator('#dangerConfirmInput')).toBeFocused();
  await page.fill('#dangerConfirmInput', 'ok');
  await page.click('#modalActions .pa-btn--danger');
  await expect(page.locator('#modal')).toBeVisible();
  await expect(page.locator('#dangerConfirmError')).toBeVisible();
  await expect(page.locator('#dangerConfirmError')).toHaveText('Type the requested word exactly to confirm.');
  await expect(page.locator('#dangerConfirmInput')).toHaveAttribute('aria-invalid', 'true');
  await page.fill('#dangerConfirmInput', 'OK');
  await expect(page.locator('#dangerConfirmError')).toBeHidden();
  await page.click('#modalActions .pa-btn--danger');
  await expect(page.locator('#modal')).toBeHidden();
  await expect.poll(() => page.evaluate(() => window.__PRIVACY__.state().snapshot.cookies.total)).toBe(1);
  const cookieAfter = await page.evaluate(() => document.cookie);
  expect(cookieAfter).toContain('other_cookie=val');
  expect(cookieAfter).not.toContain('pa_theme');
  await expect(page.locator('#toastMsg')).toHaveText('1 app cookies (HttpOnly not affected)');
  await expect(page.locator('#scoreValue')).toHaveText('64');
  let logs = await page.evaluate(() => window.__PRIVACY__.state().log);
  expect(logs[0]).toMatchObject({ action: 'cookies', status: 'ok' });

  // App-scope cleanup: localStorage keeps other apps and preferences.
  await page.click('#clearLsApp');
  await expect(page.locator('.pa-danger__warning')).toBeHidden();
  await page.fill('#dangerConfirmInput', 'OK');
  await page.click('#modalActions .pa-btn--danger');
  await expect(page.locator('#modal')).toBeHidden();
  await expect.poll(() => page.evaluate(() => Object.keys(localStorage).sort())).toEqual(['pa:log', 'pf.demo', 'pf.lang', 'pf.theme']);
  await expect.poll(() => page.evaluate(() => window.__PRIVACY__.state().snapshot.localStorage.total)).toBe(4);
  await expect(page.locator('#toastMsg')).toHaveText('3 app keys removed');
  await expect(page.locator('#statStorage')).toHaveText('4');
  await expect(page.locator('#scoreValue')).toHaveText('70');

  // App-scope cleanup: IndexedDB deletes only PrivacyAuditDB.
  await page.click('#clearIdbApp');
  await expect(page.locator('.pa-danger__warning')).toBeHidden();
  await page.fill('#dangerConfirmInput', 'OK');
  await page.click('#modalActions .pa-btn--danger');
  await expect(page.locator('#modal')).toBeHidden();
  await expect.poll(() => page.evaluate(async () => (await indexedDB.databases()).map((d) => d.name))).toEqual(['OtherAppDB']);
  await expect.poll(() => page.evaluate(() => window.__PRIVACY__.state().snapshot.indexedDb.totalRecords)).toBe(3);
  await expect(page.locator('#toastMsg')).toHaveText('1/1 databases deleted (app)');
  await expect(page.locator('#statIdb')).toHaveText('3');
  await expect(page.locator('#statIdbSub')).toHaveText('1 databases');
  await expect(page.locator('#scoreValue')).toHaveText('76');
  await expect(page.locator('#scoreLabel')).toHaveText('Some traces found');

  // Nothing to clear: no modal, just feedback.
  await page.click('#clearCookiesApp');
  await expect(page.locator('#modal')).toBeHidden();
  await expect(page.locator('#toastMsg')).toHaveText('Nothing to remove.');

  // Export: redacted JSON, then raw TXT.
  await page.click('#tabExport');
  await expect(page.locator('#exportLabel')).toHaveText('Download JSON');
  const jsonExport = await downloadText(page, () => page.click('#exportBtn'));
  expect(jsonExport.name).toMatch(/^privacy-audit-\d{4}-\d{2}-\d{2}\.json$/);
  const report = JSON.parse(jsonExport.text);
  expect(report.origin).toBe(ORIGIN);
  expect(report.secureContext).toBe(true);
  expect(report.summary).toMatchObject({
    readableCookies: 1,
    localStorageKeys: 4,
    indexedDbDatabases: 1,
    indexedDbRecords: 3,
    notifications: snap0.permissions.notifications,
    privacyScore: 76,
    privacyTone: 'warn',
    readableSurface: 8
  });
  expect(report.summary.localStorageBytes).toBeGreaterThan(10);
  expect(report.cookies).toEqual([{ name: 'other_cookie', value: '••••', scope: 'unknown' }]);
  expect(report.localStorage.find((i) => i.key === 'pf.demo')).toEqual({ key: 'pf.demo', size: 7, value: '••••', scope: 'other' });
  expect(report.localStorage.some((i) => i.key === 'pa:log')).toBe(true);
  expect(jsonExport.text).not.toContain('keep-me');
  expect(report.notes.join(' ')).toMatch(/redacted by default/);
  await expect(page.locator('#toastMsg')).toHaveText('Report downloaded');

  await page.locator('.pa-radio__opt', { hasText: 'TXT' }).click();
  await expect(page.locator('#fmtTxt')).toBeChecked();
  await expect(page.locator('#exportLabel')).toHaveText('Download TXT');
  await page.locator('.pa-switch-row').click();
  await expect(page.locator('#includeValues')).toBeChecked();
  const txtExport = await downloadText(page, () => page.click('#exportBtn'));
  expect(txtExport.name).toMatch(/^privacy-audit-\d{4}-\d{2}-\d{2}\.txt$/);
  expect(txtExport.text).toMatch(/^PRIVACY AUDIT REPORT/);
  expect(txtExport.text).toContain('Privacy score: 76 (warn)');
  expect(txtExport.text).toContain('other_cookie = val [unknown]');
  expect(txtExport.text).toContain('pf.demo (7 bytes) = keep-me [other]');
  expect(txtExport.text).toContain('Values were included intentionally.');

  // Activity log lists exports and clears.
  await page.click('#tabLog');
  await expect(page.locator('.pa-log__item')).toHaveCount(4);
  const firstLog = page.locator('.pa-log__item').first();
  await expect(firstLog).toContainText('export');
  await expect(firstLog).toContainText('txt, values included');
  await expect(firstLog.locator('.pa-log__status')).toHaveText('ok');
  await page.click('#clearLogBtn');
  await expect(page.locator('#toastMsg')).toHaveText('Activity log cleared');
  await expect(page.locator('.pa-log__empty')).toHaveText('No actions yet. Cleanups, exports and scans appear here.');
  logs = await page.evaluate(() => window.__PRIVACY__.state().log);
  expect(logs).toEqual([]);

  // Notifications guidance modal logs an info entry.
  await page.click('#tabControls');
  await page.click('#notifBtn');
  await expect(page.locator('#modalTitle')).toHaveText('Notifications');
  await expect(page.locator('.pa-guide p')).toHaveCount(3);
  await expect(page.locator('.pa-guide')).toContainText('Chrome: Settings');
  await page.locator('#modalActions .pa-btn--primary').click();
  await expect(page.locator('#modal')).toBeHidden();
  logs = await page.evaluate(() => window.__PRIVACY__.state().log);
  expect(logs).toHaveLength(1);
  expect(logs[0]).toMatchObject({ action: 'notifications', status: 'info' });

  // All-scope cleanup requires the typed phrase DELETE ALL and warns first.
  await page.click('#clearLsAll');
  await expect(page.locator('.pa-danger__warning')).toBeVisible();
  await expect(page.locator('.pa-danger__warning')).toContainText('other apps');
  await expect(page.locator('#dangerConfirmInput')).toHaveAttribute('placeholder', 'DELETE ALL');
  await page.fill('#dangerConfirmInput', 'OK');
  await page.click('#modalActions .pa-btn--danger');
  await expect(page.locator('#modal')).toBeVisible();
  await expect(page.locator('#dangerConfirmError')).toBeVisible();
  await page.fill('#dangerConfirmInput', 'DELETE ALL');
  await page.click('#modalActions .pa-btn--danger');
  await expect(page.locator('#modal')).toBeHidden();
  await expect.poll(() => page.evaluate(() => Object.keys(localStorage))).toEqual(['pa:log']);
  await expect.poll(() => page.evaluate(() => window.__PRIVACY__.state().snapshot.localStorage.total)).toBe(1);
  await expect(page.locator('#toastMsg')).toHaveText('all site keys removed');
  await expect(page.locator('#scoreValue')).toHaveText('85');

  await page.click('#clearCookiesAll');
  await expect(page.locator('.pa-danger__warning')).toBeVisible();
  await page.fill('#dangerConfirmInput', 'DELETE ALL');
  await page.click('#modalActions .pa-btn--danger');
  await expect(page.locator('#modal')).toBeHidden();
  await expect.poll(() => page.evaluate(() => document.cookie)).toBe('');
  await expect.poll(() => page.evaluate(() => window.__PRIVACY__.state().snapshot.cookies.total)).toBe(0);
  await expect(page.locator('#toastMsg')).toHaveText('1 readable cookies (HttpOnly not affected)');
  await expect(page.locator('#scoreValue')).toHaveText('88');

  await page.click('#clearIdbAll');
  await expect(page.locator('.pa-danger__warning')).toBeVisible();
  await page.fill('#dangerConfirmInput', 'DELETE ALL');
  await page.click('#modalActions .pa-btn--danger');
  await expect(page.locator('#modal')).toBeHidden();
  await expect.poll(() => page.evaluate(async () => (await indexedDB.databases()).length)).toBe(0);
  await expect.poll(() => page.evaluate(() => window.__PRIVACY__.state().snapshot.indexedDb.totalDbs)).toBe(0);
  await expect(page.locator('#toastMsg')).toHaveText('1/1 databases deleted (all)');
  await expect(page.locator('#scoreValue')).toHaveText('97');
  await expect(page.locator('#scoreLabel')).toHaveText('Light footprint');
  await expect(page.locator('#scoreRingWrap')).toHaveAttribute('data-tone', 'good');

  // Language via Project Shell updates static and dynamic UI.
  await shellSelect(page, '[data-lang-select]', 'it');
  await expect(page.locator('html')).toHaveAttribute('lang', 'it');
  await expect(page.locator('.pa-tagline')).toHaveText('Trasparenza dati locali · scanner Blender · zero server');
  await expect(page.locator('#refreshBtn')).toContainText('Riscansiona');
  await expect(page.locator('#tutorialBtn')).toContainText('Come funziona');
  await expect(page.locator('#tabDetails')).toContainText('Dettagli');
  await expect(page.locator('#tabControls')).toContainText('Controlli');
  await expect(page.locator('#tabLog')).toContainText('Attività');
  await expect(page.locator('#scoreLabel')).toHaveText('Impronta leggera');
  await expect(page.locator('#securePill')).toHaveText('Contesto sicuro');
  await expect(page.locator('#standalonePill')).toHaveText('Scheda browser');
  await expect(page.locator('.pa-detail-section[data-section="permissions"] summary')).toContainText('Permessi');
  await expect(page.locator('.pa-detail-section[data-section="pwa"] summary')).toContainText('Stato PWA');
  await page.click('#tabExport');
  await expect(page.locator('#exportLabel')).toHaveText('Scarica TXT');
  await page.click('#tabDetails');
  await page.click('#tutorialBtn');
  await expect(page.locator('#modalTitle')).toHaveText('Come funziona');
  await page.keyboard.press('Escape');
  await expect(page.locator('#modal')).toBeHidden();
  await shellSelect(page, '[data-lang-select]', 'en');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('#refreshBtn')).toContainText('Rescan now');
  await expect(page.locator('#tabDetails')).toContainText('Details');
  await expect(page.locator('#scoreLabel')).toHaveText('Light footprint');

  // Theme via Project Shell.
  await shellSelect(page, '[data-theme-select]', 'dark');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe('rgb(7, 12, 28)');
  await shellSelect(page, '[data-theme-select]', 'light');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe('rgb(238, 242, 251)');

  expect(external, external.join('\n')).toEqual([]);
  expect(errors).toEqual([]);
});

test('fallback: no WebGL shows the Blender preview and Canvas 2D scanner with full controls', async ({ page }) => {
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
    seed: { 'pa:testkey': 'hello', 'pf.demo': 'keep' },
    cookies: { pa_theme: 'dark' }
  });
  await page.waitForFunction(() => {
    const d = window.__PRIVACY__ && window.__PRIVACY__.sceneDebug();
    return Boolean(d && d.fallback && d.fallback.loaded);
  }, null, { timeout: 20000 });
  await waitSnapshot(page);
  await seedDatabases(page);
  await page.click('#refreshBtn');
  await expect.poll(() => page.evaluate(() => window.__PRIVACY__.sceneDebug().fallback.score)).toBe(70);
  const fbSnap = await page.evaluate(() => window.__PRIVACY__.state().snapshot);
  const fbPermExposure = ['notifications', 'geolocation'].filter((k) => ['granted', 'default', 'prompt'].includes(fbSnap.permissions[k])).length;

  const dbg = await page.evaluate(() => window.__PRIVACY__.sceneDebug());
  expect(dbg.webgl).toBe(false);
  expect(dbg.sceneMode).toBe('2d');
  expect(dbg.scene).toBe(null);
  expect(dbg.fallback).toMatchObject({ kind: 'scanner2d', loaded: true, score: 70, tone: 'warn' });
  expect(dbg.fallback.width).toBeGreaterThan(200);
  expect(dbg.fallback.height).toBeGreaterThan(200);
  expect(dbg.fallback.tokens).toEqual({ cookies: 1, storage: 4, database: 5, permissions: fbPermExposure });
  await expect(page.locator('#app')).toHaveAttribute('data-scene', '2d');
  await expect(page.locator('#stageFallback')).toBeVisible();
  await expect(page.locator('#auditCanvas')).toBeHidden();
  await expect(page.locator('#stageLoading')).toBeHidden();
  await expect(page.locator('#stageBadge')).toHaveText('2D scanner');
  await expect(page.locator('#visual2d')).toBeVisible();
  await expect(page.locator('#fallbackPreview')).toHaveAttribute('src', 'assets/hero.webp');
  await expect.poll(() => page.locator('#fallbackPreview').evaluate((img) => img.naturalWidth)).toBeGreaterThan(300);
  await expect(page.locator('.pa-fallback-note')).toContainText('WebGL is not available');
  await expect(page.locator('.pa-stage__zoom')).toBeHidden();
  await expect(page.locator('.pa-stage__hint')).toBeHidden();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('#scoreValue')).toHaveText('70');
  await expect(page.locator('#statCookies')).toHaveText('1');
  await expect(page.locator('#statIdb')).toHaveText('5');

  await page.evaluate(() => window.__PRIVACY__.setManual(true));
  await page.evaluate(() => window.__PRIVACY__.tick(0.02, true));
  const fb = await page.evaluate(() => window.__PRIVACY__.sceneDebug().fallback);
  expect(fb.reducedMotion).toBe(true);
  expect(fb.scanPulse).toBeGreaterThan(0);

  // Controls, export and theme still work without WebGL.
  await page.click('#tabControls');
  await page.click('#clearCookiesApp');
  await page.fill('#dangerConfirmInput', 'OK');
  await page.click('#modalActions .pa-btn--danger');
  await expect(page.locator('#modal')).toBeHidden();
  await expect.poll(() => page.evaluate(() => document.cookie)).toBe('');
  await expect(page.locator('#scoreValue')).toHaveText('70');
  await page.click('#clearIdbApp');
  await page.fill('#dangerConfirmInput', 'OK');
  await page.click('#modalActions .pa-btn--danger');
  await expect(page.locator('#modal')).toBeHidden();
  await expect.poll(() => page.evaluate(async () => (await indexedDB.databases()).map((d) => d.name))).toEqual(['OtherAppDB']);
  await expect(page.locator('#scoreValue')).toHaveText('76');
  await page.click('#tabExport');
  await page.locator('.pa-radio__opt', { hasText: 'TXT' }).click();
  await expect(page.locator('#fmtTxt')).toBeChecked();
  const ex = await downloadText(page, () => page.click('#exportBtn'));
  expect(ex.name).toMatch(/\.txt$/);
  expect(ex.text).toContain('PRIVACY AUDIT REPORT');
  expect(ex.text).not.toContain('keep');
  await page.click('#tutorialBtn');
  await expect(page.locator('#modalTitle')).toHaveText('How it works');
  await page.keyboard.press('Escape');
  await expect(page.locator('#modal')).toBeHidden();
  expect(errors).toEqual([]);
});

test.describe('mobile', () => {
  test.use({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });

  test('mobile: Italian dark theme, 2x2 tabs, touch controls and confirm flow', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'mobile project only');
    const errors = collectErrors(page);
    await openApp(page, {
      lang: 'it',
      theme: 'dark',
      seed: { 'pa:nota': 'ciao' },
      cookies: { pa_tema: 'scuro' }
    });
    await waitScene(page);
    await waitSnapshot(page);
    await expect(page.locator('html')).toHaveAttribute('lang', 'it');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(page.locator('#scoreValue')).toHaveText('88');
    await expect(page.locator('#scoreLabel')).toHaveText('Impronta leggera');
    await expect(page.locator('#tabDetails')).toContainText('Dettagli');
    await expect(page.locator('#refreshBtn')).toContainText('Riscansiona');
    await expect(page.locator('#stageBadge')).toContainText('Blender 3D');

    const layout = await page.evaluate(() => {
      const tabs = [...document.querySelectorAll('.pa-tab')].map((t) => {
        const r = t.getBoundingClientRect();
        return { tab: t.dataset.tab, x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) };
      });
      const badge = document.getElementById('stageBadge').getBoundingClientRect();
      const zoom = document.querySelector('.pa-stage__zoom').getBoundingClientRect();
      const stage = document.querySelector('.pa-stage').getBoundingClientRect();
      return {
        tabs,
        overflow: document.documentElement.scrollWidth - innerWidth,
        badgeRight: Math.round(badge.right),
        zoomLeft: Math.round(zoom.left),
        stageWidth: Math.round(stage.width),
        stageHeight: Math.round(stage.height),
        badgeOverflow: getComputedStyle(document.getElementById('stageBadge')).textOverflow,
        buttonHeight: Math.round(document.getElementById('refreshBtn').getBoundingClientRect().height),
        tabHeight: Math.round(document.querySelector('.pa-tab').getBoundingClientRect().height)
      };
    });
    expect(layout.overflow).toBeLessThanOrEqual(1);
    expect(layout.tabs).toHaveLength(4);
    const rows = new Set(layout.tabs.map((t) => t.y));
    expect(rows.size).toBe(2);
    expect(new Set(layout.tabs.slice(0, 2).map((t) => t.x)).size).toBe(2);
    expect(layout.tabs[0].y).toBe(layout.tabs[1].y);
    expect(layout.tabs[2].y).toBe(layout.tabs[3].y);
    for (const tab of layout.tabs) {
      expect(tab.h).toBeGreaterThanOrEqual(42);
      expect(tab.w).toBeGreaterThan(140);
    }
    expect(layout.badgeRight).toBeLessThan(layout.zoomLeft - 4);
    expect(layout.badgeOverflow).toBe('ellipsis');
    expect(layout.stageHeight).toBeGreaterThan(300);
    expect(layout.stageWidth).toBeLessThanOrEqual(390);
    expect(layout.buttonHeight).toBeGreaterThanOrEqual(42);
    expect(layout.tabHeight).toBeGreaterThanOrEqual(42);

    // Camera controls remain reachable on touch layouts.
    await page.evaluate(() => window.__PRIVACY__.setManual(true));
    await page.evaluate(() => window.__PRIVACY__.tick(0.02, true));
    await page.locator('#zoomIn').tap();
    expect((await page.evaluate(() => window.__PRIVACY__.sceneDebug().scene)).zoom).toBeLessThan(1);
    await page.locator('#resetView').tap();
    expect((await page.evaluate(() => window.__PRIVACY__.sceneDebug().scene)).zoom).toBeCloseTo(1, 5);

    // Tab switching and typed confirmation via tap.
    await page.locator('#tabControls').tap();
    await expect(page.locator('#panel-controls')).toBeVisible();
    await page.locator('#clearLsApp').tap();
    await expect(page.locator('#modal')).toBeVisible();
    const modalBox = await page.locator('.pa-modal__box').boundingBox();
    expect(modalBox.x).toBeGreaterThanOrEqual(0);
    expect(modalBox.x + modalBox.width).toBeLessThanOrEqual(390);
    const buttonHeights = await page.locator('#modalActions .pa-btn').evaluateAll((nodes) => nodes.map((n) => Math.round(n.getBoundingClientRect().height)));
    expect(buttonHeights.every((h) => h >= 42)).toBe(true);
    await page.fill('#dangerConfirmInput', 'OK');
    await page.locator('#modalActions .pa-btn--danger').tap();
    await expect(page.locator('#modal')).toBeHidden();
    await expect.poll(() => page.evaluate(() => localStorage.getItem('pa:nota'))).toBe(null);
    await expect(page.locator('#toast')).toHaveClass(/is-on/);
    const toastBox = await page.locator('#toast').boundingBox();
    expect(toastBox.x).toBeGreaterThanOrEqual(0);
    expect(toastBox.x + toastBox.width).toBeLessThanOrEqual(390);

    // Language and theme via the mobile shell menu.
    await shellSelect(page, '[data-lang-select]', 'en');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.locator('#tabDetails')).toContainText('Details');
    await expect(page.locator('#tabControls')).toContainText('Controls');
    await shellSelect(page, '[data-theme-select]', 'light');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await expect.poll(() => page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe('rgb(238, 242, 251)');
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
    expect(errors).toEqual([]);
  });
});

test.describe('offline', () => {
  test.use({ serviceWorkers: 'allow' });

  test('service worker precaches shell, Three.js, GLB, assets and icons for offline use', async ({ page, context }) => {
    const errors = collectErrors(page);
    await page.goto(`${APP}manifest.webmanifest`, { waitUntil: 'domcontentloaded' });
    await page.evaluate(async () => {
      for (const name of ['pa-v2', 'privacy-audit--0.1.0--oldbuild', 'unrelated-other-app--cache']) {
        const cache = await caches.open(name);
        await cache.put('/stale.txt', new Response('stale'));
      }
      localStorage.setItem('pf.lang', 'en');
      localStorage.setItem('pf.theme', 'light');
      localStorage.setItem('pa:offline', '1');
    });
    await lightGL(page, 20);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setDefaultTimeout(15000);
    await page.goto(`${APP}index.html`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => !!window.__PRIVACY__, null, { timeout: 15000 });
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 20000 });
    await waitScene(page);
    await waitSnapshot(page);

    const cached = await page.evaluate(async () => {
      const keys = await caches.keys();
      const name = keys.find((key) => key.startsWith('privacy-audit--'));
      if (!name) return { name: null, keys, urls: [] };
      const cache = await caches.open(name);
      const requests = await cache.keys();
      return { name, keys, urls: requests.map((req) => new URL(req.url).pathname) };
    });
    expect(cached.name).toMatch(/^privacy-audit--0\.2\.0--/);
    expect(cached.keys).toContain('unrelated-other-app--cache');
    expect(cached.keys).not.toContain('pa-v2');
    expect(cached.keys).not.toContain('privacy-audit--0.1.0--oldbuild');
    expect(cached.urls.length).toBeGreaterThanOrEqual(31);
    for (const needle of [
      '/projects/privacy-audit/index.html',
      '/projects/privacy-audit/css/app.css',
      '/projects/privacy-audit/js/main.js',
      '/projects/privacy-audit/js/ui.js',
      '/projects/privacy-audit/js/renderer3d.js',
      '/projects/privacy-audit/js/visual2d.js',
      '/projects/privacy-audit/js/audit.js',
      '/projects/privacy-audit/js/actions.js',
      '/projects/privacy-audit/js/exporter.js',
      '/projects/privacy-audit/js/model.js',
      '/projects/privacy-audit/js/i18n.js',
      '/projects/privacy-audit/js/config.js',
      '/projects/privacy-audit/js/icons.js',
      '/projects/privacy-audit/js/glass.js',
      '/projects/privacy-audit/vendor/three.module.js',
      '/projects/privacy-audit/vendor/three-addons/GLTFLoader.js',
      '/projects/privacy-audit/models/privacy.glb',
      '/projects/privacy-audit/assets/hero.webp',
      '/projects/privacy-audit/icons/icon-192.png',
      '/projects/privacy-audit/icons/og-image.png',
      '/projects/privacy-audit/manifest.webmanifest',
      '/projects/privacy-audit/icon.svg',
      '/projects/_shared/shell.js',
      '/projects/_shared/tokens.css'
    ]) {
      expect(cached.urls, needle).toContain(needle);
    }

    await context.setOffline(true);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => !!window.__PRIVACY__, null, { timeout: 15000 });
    await waitScene(page);
    await waitSnapshot(page);
    await expect(page.locator('h1')).toHaveText('Privacy Audit 3D');
    await expect(page.locator('#app')).toHaveAttribute('data-scene', '3d');
    await expect(page.locator('#statStorage')).toHaveText('3');
    await expect(page.locator('#scoreValue')).toHaveText('91');
    const scene = await page.evaluate(() => window.__PRIVACY__.sceneDebug().scene);
    expect(scene.loaded).toBe(true);
    expect(scene.nodes).toBe(58);
    expect(scene.triangles).toBeGreaterThan(8000);

    // Full app remains interactive offline: cleanup, export, language.
    await page.click('#tabControls');
    await page.click('#clearLsApp');
    await page.fill('#dangerConfirmInput', 'OK');
    await page.click('#modalActions .pa-btn--danger');
    await expect(page.locator('#modal')).toBeHidden();
    await expect.poll(() => page.evaluate(() => localStorage.getItem('pa:offline'))).toBe(null);
    const keys = await page.evaluate(() => Object.keys(localStorage).sort());
    expect(keys).toContain('pa:log');
    expect(keys).toContain('pf.theme');
    await page.click('#tabExport');
    const ex = await downloadText(page, () => page.click('#exportBtn'));
    expect(ex.name).toMatch(/\.json$/);
    const report = JSON.parse(ex.text);
    expect(report.summary.privacyScore).toBe(91);
    await shellSelect(page, '[data-lang-select]', 'it');
    await expect(page.locator('html')).toHaveAttribute('lang', 'it');
    await expect(page.locator('#tabControls')).toContainText('Controlli');
    await shellSelect(page, '[data-lang-select]', 'en');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await context.setOffline(false);
    expect(errors).toEqual([]);
  });
});
