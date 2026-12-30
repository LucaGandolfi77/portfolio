import { expect, test } from '@playwright/test';
import { lightGL } from './helpers/light-gl.mjs';

const APP = '/projects/silent-journal/';
const ORIGIN = 'http://127.0.0.1:4173';
const PASSWORD = 'quiet-moon-42';

test.describe.configure({ mode: 'serial' });
test.setTimeout(120_000);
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
  await page.addInitScript(({ lang, theme, privacy, seed }) => {
    try {
      localStorage.setItem('pf.lang', lang || 'en');
      localStorage.setItem('pf.theme', theme || 'light');
      if (privacy !== false) localStorage.setItem('sj_privacy_ok', '1');
      if (seed) {
        for (const [key, value] of Object.entries(seed)) localStorage.setItem(key, String(value));
      }
    } catch (err) { /* ignore */ }
  }, {
    lang: options.lang || 'en',
    theme: options.theme || 'light',
    privacy: options.privacy,
    seed: options.seed || null
  });
  page.setDefaultTimeout(15000);
  await page.goto(`${APP}index.html`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!window.__SILENT__, null, { timeout: 15000 });
}

async function waitScene(page) {
  await page.waitForFunction(() => {
    const d = window.__SILENT__ && window.__SILENT__.sceneDebug();
    return Boolean(d && d.scene && d.scene.loaded);
  }, null, { timeout: 30000 });
}

async function shellSelect(page, selector, value) {
  if (!(await page.locator(selector).isVisible())) await page.locator('.pf-shell__menu-btn').click();
  await page.locator(selector).selectOption(value);
  if (await page.locator('.pf-shell__menu-btn').getAttribute('aria-expanded') === 'true') {
    await page.locator('.pf-shell__menu-btn').click();
  }
}

async function unlock(page, password) {
  await page.fill('#passInput', password);
  await page.click('#authSubmit');
  await expect.poll(() => page.evaluate(() => window.__SILENT__.state().status)).toBe('unlocked');
}

async function saveEntry(page, title, text, expectedCount) {
  await page.click('#tabWrite');
  await page.fill('#entryTitle', title);
  await page.fill('#entryText', text);
  await page.click('#saveBtn');
  await expect.poll(() => page.evaluate(() => window.__SILENT__.state().entryCount)).toBe(expectedCount);
  await expect(page.locator('#entryTitle')).toHaveValue('');
  await expect(page.locator('#entryText')).toHaveValue('');
}

test('journal: privacy gate, vault creation, 3D vault, write/edit/search/delete, lock, language and theme', async ({ page }) => {
  const errors = collectErrors(page);
  const external = watchExternal(page);
  await openApp(page, { privacy: false });
  await waitScene(page);
  await expect(page.locator('#vaultTitle')).toHaveText('Create your private vault');
  await expect(page.locator('#privacyGate')).toBeVisible();
  await expect(page.locator('#privacyGateTitle')).toHaveText('Silent Journal — Privacy');
  await expect(page.locator('.sj-gate__list li')).toHaveCount(3);
  await expect(page.locator('#privacyOkBtn')).toBeFocused();
  await expect(page.locator('#privacyGate')).toContainText('AES-256-GCM');
  await page.click('#privacyOkBtn');
  await expect(page.locator('#privacyGate')).toBeHidden();
  expect(await page.evaluate(() => localStorage.getItem('sj_privacy_ok'))).toBe('1');

  // Document shell, Project Shell and Liquid Glass basics.
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect(page.locator('.pf-shell__title')).toHaveText('Silent Journal 3D');
  await expect(page).toHaveTitle('Silent Journal 3D — Private Encrypted Journal');
  await expect(page.locator('h1')).toHaveCount(1);
  await expect(page.locator('h1')).toHaveText('Silent Journal 3D');
  const meta = await page.evaluate(() => {
    const glass = getComputedStyle(document.querySelector('.sj-top'));
    const card = getComputedStyle(document.querySelector('.sj-card'));
    const stage = getComputedStyle(document.querySelector('.sj-stage'));
    return {
      backdrop: glass.backdropFilter || glass.webkitBackdropFilter || '',
      radius: parseFloat(glass.borderRadius),
      cardRadius: parseFloat(card.borderRadius),
      stageRadius: parseFloat(stage.borderRadius),
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      bodyBg: getComputedStyle(document.body).backgroundColor,
      ambient: !!document.querySelector('.sj-ambient'),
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
  expect(meta.bodyBg).toBe('rgb(241, 239, 250)');
  expect(meta.ambient).toBe(true);
  expect(meta.viewport).not.toContain('user-scalable=no');
  expect(meta.viewport).not.toContain('maximum-scale=1');
  expect(meta.manifest).toBe('./manifest.webmanifest');
  expect(meta.skipHidden).toBe(true);

  // 3D vault loaded from the Blender GLB.
  const dbg0 = await page.evaluate(() => window.__SILENT__.sceneDebug());
  expect(dbg0.webgl).toBe(true);
  expect(dbg0.sceneMode).toBe('3d');
  expect(dbg0.scene).toMatchObject({
    kind: 'journal3d', loaded: true, nodes: 78, status: 'setup', unlocked: false,
    entryCount: 0, crystalsVisible: 0, reducedMotion: true
  });
  expect(dbg0.scene.triangles).toBeGreaterThan(8000);
  expect(dbg0.scene.calls).toBeGreaterThan(20);
  await expect(page.locator('#app')).toHaveAttribute('data-scene', '3d');
  await expect(page.locator('#journalCanvas')).toBeVisible();
  await expect(page.locator('#stageLoading')).toBeHidden();
  await expect(page.locator('#stageFallback')).toBeHidden();
  await expect(page.locator('#stageBadge')).toHaveText('Blender 3D · encrypted journal');
  await expect(page.locator('#stageHint')).toContainText('Drag to orbit');
  await expect(page.locator('#lockBtn')).toBeHidden();
  await expect(page.locator('#stageState')).toHaveAttribute('data-status', 'setup');
  await expect(page.locator('#stageStateText')).toHaveText('Vault not created');
  await expect(page.locator('#stageEntries')).toHaveText('0');
  await expect(page.locator('#statEntries')).toHaveText('0');
  await expect(page.locator('#statCipher')).toHaveText('AES-256-GCM');
  await expect(page.locator('#statKdf')).toHaveText('PBKDF2');
  await expect(page.locator('#statStorage')).toHaveText('This device');
  await expect(page.locator('#writeLocked')).toBeVisible();
  await expect(page.locator('#editorWrap')).toBeHidden();
  await expect(page.locator('#confirmGroup')).toBeVisible();
  await expect(page.locator('#passLabel')).toHaveText('New passphrase');
  await expect(page.locator('#authSubmitLabel')).toHaveText('Create encrypted vault');

  // Password visibility toggle works on the auth form.
  await expect(page.locator('#passInput')).toHaveAttribute('type', 'password');
  await page.click('#togglePass');
  await expect(page.locator('#passInput')).toHaveAttribute('type', 'text');
  await expect(page.locator('#togglePass')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#togglePass')).toHaveAttribute('aria-label', 'Hide passphrase');
  await expect(page.locator('#togglePassIcon')).toHaveAttribute('href', '#i-eye-off');
  await page.click('#togglePass');
  await expect(page.locator('#passInput')).toHaveAttribute('type', 'password');
  await expect(page.locator('#togglePass')).toHaveAttribute('aria-label', 'Show passphrase');

  // Camera orbit, zoom and reset.
  await page.evaluate(() => window.__SILENT__.setManual(true));
  await page.evaluate(() => window.__SILENT__.tick(0.02, true));
  await page.evaluate(() => window.scrollTo(0, 0));
  const cam0 = await page.evaluate(() => window.__SILENT__.sceneDebug().scene);
  await page.locator('#journalCanvas').focus();
  await page.keyboard.press('ArrowRight');
  let cam = await page.evaluate(() => window.__SILENT__.sceneDebug().scene);
  expect(cam.yaw).toBeGreaterThan(cam0.yaw);
  await page.keyboard.press('Home');
  cam = await page.evaluate(() => window.__SILENT__.sceneDebug().scene);
  expect(cam.yaw).toBeCloseTo(0, 5);
  expect(cam.pitch).toBeCloseTo(cam0.pitch, 5);
  expect(cam.zoom).toBe(1);
  await page.click('#zoomIn');
  expect((await page.evaluate(() => window.__SILENT__.sceneDebug().scene)).zoom).toBeLessThan(1);
  await page.click('#zoomOut');
  await page.click('#resetView');
  expect((await page.evaluate(() => window.__SILENT__.sceneDebug().scene)).zoom).toBeCloseTo(1, 5);
  const cbox = await page.locator('#journalCanvas').boundingBox();
  await page.mouse.move(cbox.x + cbox.width / 2, cbox.y + cbox.height / 2);
  await page.mouse.down();
  await page.mouse.move(cbox.x + cbox.width / 2 + 70, cbox.y + cbox.height / 2 + 16, { steps: 5 });
  await page.mouse.up();
  cam = await page.evaluate(() => window.__SILENT__.sceneDebug().scene);
  expect(cam.yaw).toBeGreaterThan(0.1);
  await page.click('#resetView');
  expect((await page.evaluate(() => window.__SILENT__.sceneDebug().scene)).yaw).toBeCloseTo(0, 5);

  // Vault creation validation and creation.
  await page.fill('#passInput', 'short');
  await page.fill('#confirmPass', 'short');
  await page.click('#authSubmit');
  await expect(page.locator('#authError')).toHaveText('Use at least 8 characters.');
  await expect(page.locator('#passInput')).toHaveAttribute('aria-invalid', 'true');
  await expect.poll(() => page.evaluate(() => window.__SILENT__.state().status)).toBe('setup');
  await page.fill('#passInput', PASSWORD);
  await page.fill('#confirmPass', 'quiet-moon-43');
  await page.click('#authSubmit');
  await expect(page.locator('#authError')).toHaveText('The two passphrases do not match.');
  await expect.poll(() => page.evaluate(() => window.__SILENT__.state().status)).toBe('setup');
  await page.fill('#passInput', PASSWORD);
  await page.fill('#confirmPass', PASSWORD);
  await page.click('#authSubmit');
  await expect.poll(() => page.evaluate(() => window.__SILENT__.state().status)).toBe('unlocked');
  await expect(page.locator('#toastMsg')).toHaveText('Vault created — remember your passphrase.');
  await expect(page.locator('#authPanel')).toBeHidden();
  await expect(page.locator('#unlockedPanel')).toBeVisible();
  await expect(page.locator('#lockBtn')).toBeVisible();
  await expect(page.locator('#lockBtnLabel')).toHaveText('Lock journal');
  await expect(page.locator('#writeLocked')).toBeHidden();
  await expect(page.locator('#editorWrap')).toBeVisible();
  await expect(page.locator('#passInput')).toHaveValue('');
  await expect(page.locator('#confirmPass')).toHaveValue('');
  const auth = await page.evaluate(() => {
    const info = window.__SILENT__.authInfo();
    return { hasMeta: info.hasMeta, unlocked: info.unlocked, keys: Object.keys(info.meta || {}), saltLen: atob(info.meta.salt).length, checkLen: (info.meta.check || '').length, raw: localStorage.getItem('sj_meta_v1') };
  });
  expect(auth.hasMeta).toBe(true);
  expect(auth.unlocked).toBe(true);
  expect(auth.keys).toEqual(['salt', 'check']);
  expect(auth.saltLen).toBe(16);
  expect(auth.checkLen).toBeGreaterThan(40);
  expect(auth.raw).not.toContain(PASSWORD);
  expect(auth.raw).not.toContain('silent-journal-ok');
  await page.evaluate(() => window.__SILENT__.tick(0.02, true));
  let scene = await page.evaluate(() => window.__SILENT__.sceneDebug().scene);
  expect(scene).toMatchObject({ status: 'unlocked', unlocked: true, entryCount: 0, crystalsVisible: 0 });
  expect(scene.pulse).toBeGreaterThan(0.4);

  // Saving validation and entries.
  await page.click('#saveBtn');
  await expect(page.locator('#saveStatus')).toHaveText('Write something before saving.');
  await expect(page.locator('#toastMsg')).toHaveText('Write something before saving.');
  await expect.poll(() => page.evaluate(() => window.__SILENT__.state().entryCount)).toBe(0);

  await page.fill('#entryTitle', '');
  await page.fill('#entryText', 'No title needed');
  await expect(page.locator('#charCount')).toHaveText('15 characters');
  await page.click('#saveBtn');
  await expect.poll(() => page.evaluate(() => window.__SILENT__.state().entryCount)).toBe(1);
  await expect(page.locator('#toastMsg')).toHaveText('Entry encrypted and saved.');
  await expect(page.locator('#saveStatus')).toHaveText('Entry saved encrypted. Rest here.');
  await expect(page.locator('#entryText')).toHaveValue('');
  await expect(page.locator('#charCount')).toHaveText('0 characters');
  await expect(page.locator('#statEntries')).toHaveText('1');
  await expect(page.locator('#stageEntries')).toHaveText('1');
  await expect(page.locator('#stageState')).toHaveAttribute('data-status', 'unlocked');
  await expect(page.locator('#stageStateText')).toHaveText('Vault unlocked');
  let state = await page.evaluate(() => window.__SILENT__.state());
  expect(state.entries.find((e) => e.text === 'No title needed').title).toBe('Untitled entry');

  await saveEntry(page, 'First light', 'Tonight the city was quiet.\nI wrote three lines and felt calm.', 2);
  await saveEntry(page, 'Second entry', 'A walk by the river at dawn. Cold air, warm coffee.', 3);
  await page.click('#tabWrite');
  await page.fill('#entryTitle', 'Third thought');
  await page.fill('#entryText', 'Remember the dream about the glass library and the fox.');
  await page.locator('#entryText').press('Control+Enter');
  await expect.poll(() => page.evaluate(() => window.__SILENT__.state().entryCount)).toBe(4);
  await expect(page.locator('#toastMsg')).toHaveText('Entry encrypted and saved.');
  await expect(page.locator('#entryTitle')).toHaveValue('');

  await page.evaluate(() => window.__SILENT__.tick(0.02, true));
  scene = await page.evaluate(() => window.__SILENT__.sceneDebug().scene);
  expect(scene).toMatchObject({ status: 'unlocked', unlocked: true, entryCount: 4, crystalsVisible: 4 });
  expect(scene.pulse).toBeGreaterThan(0.4);
  state = await page.evaluate(() => window.__SILENT__.state());
  expect(state.entries.map((e) => e.title).sort()).toEqual(['First light', 'Second entry', 'Third thought', 'Untitled entry']);

  // IndexedDB holds only encrypted payloads with the legacy record shape.
  const rawDb = await page.evaluate(async () => {
    const db = await new Promise((resolve, reject) => {
      const req = indexedDB.open('SilentJournal');
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    const rows = await new Promise((resolve, reject) => {
      const tx = db.transaction('entries', 'readonly');
      const req = tx.objectStore('entries').getAll();
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return { count: rows.length, keys: [...new Set(rows.flatMap((r) => Object.keys(r)))].sort(), plain: JSON.stringify(rows).includes('river') || JSON.stringify(rows).includes('glass library') };
  });
  expect(rawDb.count).toBe(4);
  expect(rawDb.keys).toEqual(['encrypted', 'id', 'saved']);
  expect(rawDb.plain).toBe(false);

  // 3D anchor clicks switch to the matching panel.
  for (const [kind, expectedTab] of [['vault', 'security'], ['book', 'write'], ['entry', 'archive']]) {
    await page.evaluate(() => window.__SILENT__.setTab('write'));
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.evaluate(() => window.__SILENT__.tick(0.016, true));
    const pt = await page.evaluate(([k]) => window.__SILENT__.anchorScreenPoint(k, 0), [kind]);
    expect(pt).toBeTruthy();
    await page.mouse.click(pt.x, pt.y);
    await expect.poll(() => page.evaluate(() => window.__SILENT__.state().tab)).toBe(expectedTab);
  }
  await page.evaluate(() => window.scrollTo(0, 0));

  // Archive: count, cards, search, reader modal and focus restore.
  await page.click('#tabArchive');
  await expect(page.locator('#panel-archive')).toBeVisible();
  await expect(page.locator('#archiveCount')).toHaveText('4 entries');
  await expect(page.locator('.sj-entry')).toHaveCount(4);
  const titles = await page.locator('.sj-entry__title').allTextContents();
  expect(titles[0]).toBe('Third thought');
  expect(titles).toContain('Second entry');
  const secondCard = page.locator('.sj-entry', { hasText: 'Second entry' });
  await expect(secondCard).toContainText('A walk by the river at dawn');
  await expect(secondCard.locator('.sj-entry__date')).toContainText(/\d{4}/);
  await expect(secondCard.locator('.sj-entry__actions button')).toHaveText(['Read', 'Edit', 'Delete']);

  await page.fill('#searchInput', 'river');
  await expect(page.locator('.sj-entry')).toHaveCount(1);
  await expect(page.locator('.sj-entry__title')).toHaveText('Second entry');
  await page.fill('#searchInput', 'FOX');
  await expect(page.locator('.sj-entry')).toHaveCount(1);
  await expect(page.locator('.sj-entry__title')).toHaveText('Third thought');
  await page.fill('#searchInput', 'zzzz');
  await expect(page.locator('.sj-entry')).toHaveCount(0);
  await expect(page.locator('#archiveNoResults')).toBeVisible();
  await expect(page.locator('#archiveEmpty')).toBeHidden();
  await page.fill('#searchInput', '');
  await expect(page.locator('.sj-entry')).toHaveCount(4);

  const readSecond = page.locator('.sj-entry', { hasText: 'Second entry' }).locator('.sj-entry__actions button', { hasText: 'Read' });
  await readSecond.click();
  await expect(page.locator('#modal')).toBeVisible();
  await expect(page.locator('#modalTitle')).toHaveText('Second entry');
  await expect(page.locator('.sj-reader__meta')).toContainText('Saved');
  await expect(page.locator('.sj-reader__text')).toHaveText('A walk by the river at dawn. Cold air, warm coffee.');
  await expect(page.locator('#modalActions button')).toHaveText(['Close', 'Delete', 'Edit']);
  await page.keyboard.press('Escape');
  await expect(page.locator('#modal')).toBeHidden();
  await expect(readSecond).toBeFocused();

  // Delete action inside the reader opens the confirm modal (cancel first).
  await readSecond.click();
  await page.locator('#modalActions .sj-btn--danger').click();
  await expect(page.locator('#modalTitle')).toHaveText('Delete this entry?');
  await expect(page.locator('.sj-danger__lead')).toContainText('Second entry');
  await expect(page.locator('.sj-danger__warning')).toContainText('IndexedDB');
  await expect(page.locator('#modalActions button')).toHaveText(['Cancel', 'Delete entry']);
  await page.locator('#modalActions .sj-btn--ghost').click();
  await expect(page.locator('#modal')).toBeHidden();
  await expect(page.locator('.sj-entry')).toHaveCount(4);

  // Edit from the reader: prefill, update and return to archive.
  await readSecond.click();
  await page.locator('#modalActions .sj-btn--primary').click();
  await expect(page.locator('#modal')).toBeHidden();
  await expect.poll(() => page.evaluate(() => window.__SILENT__.state().tab)).toBe('write');
  await expect(page.locator('#panel-write')).toBeVisible();
  await expect(page.locator('#editingBanner')).toBeVisible();
  await expect(page.locator('#editingBanner')).toContainText('Editing');
  await expect(page.locator('#editingBanner')).toContainText('Second entry');
  await expect(page.locator('#entryTitle')).toHaveValue('Second entry');
  await expect(page.locator('#entryText')).toHaveValue('A walk by the river at dawn. Cold air, warm coffee.');
  await expect(page.locator('#saveLabel')).toHaveText('Update encrypted');
  await expect(page.locator('#clearLabel')).toHaveText('Cancel edit');
  state = await page.evaluate(() => window.__SILENT__.state());
  expect(state.editingId).toBe(3);
  await page.fill('#entryText', 'A walk by the river at dawn — edited.');
  await page.click('#saveBtn');
  await expect.poll(() => page.evaluate(() => window.__SILENT__.state().entries.find((e) => e.title === 'Second entry')?.text)).toBe('A walk by the river at dawn — edited.');
  await expect(page.locator('#toastMsg')).toHaveText('Entry updated.');
  await expect.poll(() => page.evaluate(() => window.__SILENT__.state().tab)).toBe('archive');
  await expect(page.locator('#panel-archive')).toBeVisible();
  await expect(page.locator('.sj-entry', { hasText: 'Second entry' })).toContainText('edited');
  await expect(page.locator('.sj-entry')).toHaveCount(4);
  const afterEdit = await page.evaluate(() => window.__SILENT__.state());
  expect(afterEdit.entries.find((e) => e.title === 'Second entry').id).toBe(3);
  expect(afterEdit.editingId).toBe(null);

  // Cancel edit discards without touching stored data.
  await page.locator('.sj-entry', { hasText: 'First light' }).locator('.sj-entry__actions button', { hasText: 'Edit' }).click();
  await expect(page.locator('#entryTitle')).toHaveValue('First light');
  await page.click('#cancelEditBtn');
  await expect(page.locator('#editingBanner')).toBeHidden();
  await expect(page.locator('#entryTitle')).toHaveValue('');
  await expect(page.locator('#saveLabel')).toHaveText('Save encrypted');
  await expect.poll(() => page.evaluate(() => window.__SILENT__.state().editingId)).toBe(null);

  // Delete with confirm: removes the row, updates crystals and counts.
  await page.click('#tabArchive');
  const untitledCard = page.locator('.sj-entry', { hasText: 'Untitled entry' });
  await untitledCard.locator('.sj-entry__actions button', { hasText: 'Delete' }).click();
  await expect(page.locator('#modalTitle')).toHaveText('Delete this entry?');
  await expect(page.locator('.sj-danger__lead')).toContainText('Untitled entry');
  await page.locator('#modalActions .sj-btn--danger').click();
  await expect(page.locator('#modal')).toBeHidden();
  await expect(page.locator('#toastMsg')).toHaveText('Entry deleted.');
  await expect.poll(() => page.evaluate(() => window.__SILENT__.state().entryCount)).toBe(3);
  await expect(page.locator('.sj-entry')).toHaveCount(3);
  await expect(page.locator('#archiveCount')).toHaveText('3 entries');
  await page.evaluate(() => window.__SILENT__.tick(0.02, true));
  scene = await page.evaluate(() => window.__SILENT__.sceneDebug().scene);
  expect(scene.crystalsVisible).toBe(3);
  await expect(page.locator('#statEntries')).toHaveText('3');

  // Delete from the reader modal.
  await page.locator('.sj-entry', { hasText: 'Third thought' }).locator('.sj-entry__actions button', { hasText: 'Read' }).click();
  await page.locator('#modalActions .sj-btn--danger').click();
  await expect(page.locator('#modalTitle')).toHaveText('Delete this entry?');
  await page.locator('#modalActions .sj-btn--danger').click();
  await expect(page.locator('#modal')).toBeHidden();
  await expect.poll(() => page.evaluate(() => window.__SILENT__.state().entryCount)).toBe(2);
  await expect(page.locator('.sj-entry')).toHaveCount(2);
  await expect(page.locator('#archiveCount')).toHaveText('2 entries');

  // Locking clears decrypted data from the DOM and keeps only the stored count.
  await page.click('#tabWrite');
  await page.fill('#entryTitle', 'Draft that should vanish');
  await page.fill('#entryText', 'Secret draft');
  await page.click('#lockBtn');
  await expect.poll(() => page.evaluate(() => window.__SILENT__.state().status)).toBe('locked');
  await expect(page.locator('#toastMsg')).toHaveText('Vault locked.');
  await expect(page.locator('#lockBtnLabel')).toHaveText('Unlock');
  await expect(page.locator('#vaultTitle')).toHaveText('Your journal is locked');
  await expect(page.locator('#vaultStatusPill')).toHaveText('Locked');
  await expect(page.locator('#vaultStatusPill')).toHaveClass(/warn/);
  await expect(page.locator('#authPanel')).toBeVisible();
  await expect(page.locator('#unlockedPanel')).toBeHidden();
  await expect(page.locator('#passLabel')).toHaveText('Passphrase');
  await expect(page.locator('#confirmGroup')).toBeHidden();
  await expect(page.locator('#authSubmitLabel')).toHaveText('Unlock journal');
  await expect(page.locator('#writeLocked')).toBeVisible();
  await expect(page.locator('#editorWrap')).toBeHidden();
  await expect(page.locator('#entryTitle')).toHaveValue('');
  await expect(page.locator('#entryText')).toHaveValue('');
  await expect(page.locator('#statEntries')).toHaveText('2');
  await expect(page.locator('#stageEntries')).toHaveText('2');
  await expect(page.locator('#stageState')).toHaveAttribute('data-status', 'locked');
  await expect(page.locator('#stageStateText')).toHaveText('Vault locked');
  await page.click('#tabArchive');
  await expect(page.locator('#archiveLocked')).toBeVisible();
  await expect(page.locator('.sj-entry')).toHaveCount(0);
  await expect(page.locator('#archiveList')).toBeHidden();
  await expect(page.locator('#archiveTools')).toBeHidden();
  state = await page.evaluate(() => window.__SILENT__.state());
  expect(state.entries).toEqual([]);
  expect(state.entryCount).toBe(2);
  await page.evaluate(() => window.__SILENT__.tick(0.02, true));
  scene = await page.evaluate(() => window.__SILENT__.sceneDebug().scene);
  expect(scene).toMatchObject({ status: 'locked', unlocked: false, entryCount: 2, crystalsVisible: 2 });
  const htmlLocked = await page.locator('#app').innerHTML();
  expect(htmlLocked).not.toContain('First light');
  expect(htmlLocked).not.toContain('edited');

  // Wrong passphrase, input clearing, and toggle while locked.
  await page.fill('#passInput', 'wrong-pass-123');
  await page.click('#authSubmit');
  await expect(page.locator('#authError')).toHaveText('Incorrect passphrase. Try again.');
  await expect(page.locator('#passInput')).toHaveAttribute('aria-invalid', 'true');
  await expect.poll(() => page.evaluate(() => window.__SILENT__.state().status)).toBe('locked');
  await page.fill('#passInput', 'another-wrong');
  await expect(page.locator('#authError')).toBeHidden();
  await page.click('#togglePass');
  await expect(page.locator('#passInput')).toHaveAttribute('type', 'text');
  await expect(page.locator('#togglePass')).toHaveAttribute('aria-pressed', 'true');
  await page.click('#togglePass');
  await expect(page.locator('#passInput')).toHaveAttribute('type', 'password');

  // Top Unlock button focuses the passphrase field when locked.
  await page.click('#lockBtn');
  await expect(page.locator('#passInput')).toBeFocused();

  // Unlock again; entries are decrypted and searchable.
  await page.fill('#passInput', PASSWORD);
  await page.click('#authSubmit');
  await expect.poll(() => page.evaluate(() => window.__SILENT__.state().status)).toBe('unlocked');
  await expect(page.locator('#toastMsg')).toHaveText('Vault unlocked.');
  await expect(page.locator('#statEntries')).toHaveText('2');
  await page.click('#tabArchive');
  await expect(page.locator('.sj-entry')).toHaveCount(2);
  await expect(page.locator('.sj-entry', { hasText: 'Second entry' })).toContainText('edited');
  await page.evaluate(() => window.__SILENT__.tick(0.02, true));
  expect((await page.evaluate(() => window.__SILENT__.sceneDebug().scene)).pulse).toBeGreaterThan(0.4);

  // Security tab content, lock-now button and privacy notice reopening.
  await page.click('#tabSecurity');
  await expect(page.locator('#panel-security')).toBeVisible();
  await expect(page.locator('#securityState')).toHaveText('Unlocked');
  await expect(page.locator('#securityEntries')).toHaveText('2');
  await expect(page.locator('.sj-sec-card')).toHaveCount(3);
  await expect(page.locator('#panel-security')).toContainText('AES-256-GCM');
  await expect(page.locator('#panel-security')).toContainText('PBKDF2-SHA256 with 100,000 iterations');
  await expect(page.locator('#panel-security')).toContainText('16-byte random salt');
  await expect(page.locator('#panel-security')).toContainText('Fresh random 12-byte IV');
  await expect(page.locator('#panel-security')).toContainText('lives only in memory');
  await expect(page.locator('#securityLockBtn')).toBeVisible();
  await expect(page.locator('#securityUnlockBtn')).toBeHidden();
  await page.click('#showPrivacyBtn');
  await expect(page.locator('#privacyGate')).toBeVisible();
  await expect(page.locator('#privacyOkBtn')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.locator('#privacyGate')).toBeHidden();
  await expect(page.locator('#showPrivacyBtn')).toBeFocused();
  await page.click('#securityLockBtn');
  await expect.poll(() => page.evaluate(() => window.__SILENT__.state().status)).toBe('locked');
  await expect(page.locator('#securityState')).toHaveText('Locked');
  await expect(page.locator('#securityUnlockBtn')).toBeVisible();
  await expect(page.locator('#securityLockBtn')).toBeHidden();
  await page.click('#securityUnlockBtn');
  await expect(page.locator('#passInput')).toBeFocused();
  await unlock(page, PASSWORD);
  await expect(page.locator('#securityState')).toHaveText('Unlocked');

  // Tutorial modal.
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.click('#tutorialBtn');
  await expect(page.locator('#modal')).toBeVisible();
  await expect(page.locator('#modalTitle')).toHaveText('How Silent Journal works');
  await expect(page.locator('.sj-tut__step')).toHaveCount(3);
  await expect(page.locator('.sj-keys li')).toHaveCount(4);
  await page.keyboard.press('Escape');
  await expect(page.locator('#modal')).toBeHidden();
  await expect(page.locator('#tutorialBtn')).toBeFocused();

  // Keyboard tab shortcut (1-3).
  await page.keyboard.press('2');
  await expect(page.locator('#panel-archive')).toBeVisible();
  await page.keyboard.press('1');
  await expect(page.locator('#panel-write')).toBeVisible();

  // Language via Project Shell updates static and dynamic UI.
  await shellSelect(page, '[data-lang-select]', 'it');
  await expect(page.locator('html')).toHaveAttribute('lang', 'it');
  await expect(page.locator('.sj-tagline')).toHaveText('Diario privato cifrato · caveau Blender · zero server');
  await expect(page.locator('#vaultTitle')).toHaveText('Caveau sbloccato');
  await expect(page.locator('#vaultStatusPill')).toHaveText('Sbloccato');
  await expect(page.locator('#lockBtnLabel')).toHaveText('Blocca diario');
  await expect(page.locator('#tabWrite')).toContainText('Scrivi');
  await expect(page.locator('#tabArchive')).toContainText('Archivio');
  await expect(page.locator('#tabSecurity')).toContainText('Sicurezza');
  await expect(page.locator('#tutorialBtn')).toContainText('Come funziona');
  await expect(page.locator('#stageStateText')).toHaveText('Caveau sbloccato');
  await expect(page.locator('#statStorage')).toHaveText('Locale');
  await page.click('#tabArchive');
  await expect(page.locator('#archiveCount')).toHaveText('2 voci');
  await expect(page.locator('.sj-entry').first().locator('.sj-entry__actions button')).toHaveText(['Leggi', 'Modifica', 'Elimina']);
  await expect(page.locator('#searchInput')).toHaveAttribute('placeholder', 'Cerca nel titolo o nel testo…');
  await page.click('#tutorialBtn');
  await expect(page.locator('#modalTitle')).toHaveText('Come funziona Silent Journal');
  await page.keyboard.press('Escape');
  await expect(page.locator('#modal')).toBeHidden();
  await shellSelect(page, '[data-lang-select]', 'en');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('#tabArchive')).toContainText('Archive');
  await expect(page.locator('#lockBtnLabel')).toHaveText('Lock journal');
  await expect(page.locator('.sj-entry').first().locator('.sj-entry__actions button')).toHaveText(['Read', 'Edit', 'Delete']);
  await expect(page.locator('#vaultTitle')).toHaveText('Vault unlocked');

  // Theme via Project Shell.
  await shellSelect(page, '[data-theme-select]', 'dark');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe('rgb(10, 7, 20)');
  await shellSelect(page, '[data-theme-select]', 'light');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe('rgb(241, 239, 250)');

  expect(external, external.join('\n')).toEqual([]);
  expect(errors).toEqual([]);
});

test('legacy 0.1 vault: existing sj_meta_v1 and IndexedDB entries decrypt, edit and stay compatible', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto(`${APP}manifest.webmanifest`, { waitUntil: 'domcontentloaded' });
  await page.evaluate(async () => {
    const toB64 = (bytes) => {
      let s = '';
      for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
      return btoa(s);
    };
    const pass = 'legacy-pass-77';
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass), { name: 'PBKDF2' }, false, ['deriveKey']);
    const key = await crypto.subtle.deriveKey(
      { name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' },
      base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']
    );
    const enc = async (text) => {
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const buf = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(text));
      const out = new Uint8Array(12 + buf.byteLength);
      out.set(iv, 0);
      out.set(new Uint8Array(buf), 12);
      return toB64(out);
    };
    localStorage.setItem('sj_meta_v1', JSON.stringify({ salt: toB64(salt), check: await enc('silent-journal-ok') }));
    localStorage.setItem('sj_privacy_ok', '1');
    localStorage.setItem('pf.lang', 'en');
    localStorage.setItem('pf.theme', 'light');
    const rows = [
      { encrypted: await enc(JSON.stringify({ title: 'First legacy note', text: 'Written with Silent Journal 0.1.' })), saved: '2026-12-30T09:00:00.000Z' },
      { encrypted: await enc(JSON.stringify({ title: 'Second legacy note', text: 'Another entry from the old vault.' })), saved: '2026-12-30T10:00:00.000Z' }
    ];
    await new Promise((resolve, reject) => {
      const req = indexedDB.open('SilentJournal', 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains('entries')) req.result.createObjectStore('entries', { keyPath: 'id', autoIncrement: true });
      };
      req.onsuccess = () => {
        const db = req.result;
        const tx = db.transaction('entries', 'readwrite');
        const store = tx.objectStore('entries');
        for (const row of rows) store.add(row);
        tx.oncomplete = () => { db.close(); resolve(); };
        tx.onerror = () => reject(tx.error);
      };
      req.onerror = () => reject(req.error);
    });
  });
  await lightGL(page, 20);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setDefaultTimeout(15000);
  await page.goto(`${APP}index.html`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!window.__SILENT__, null, { timeout: 15000 });
  await waitScene(page);

  await expect(page.locator('#vaultTitle')).toHaveText('Your journal is locked');
  await expect(page.locator('#authSubmitLabel')).toHaveText('Unlock journal');
  await expect(page.locator('#statEntries')).toHaveText('2');
  let state = await page.evaluate(() => window.__SILENT__.state());
  expect(state.status).toBe('locked');
  expect(state.hasMeta).toBe(true);
  expect(state.entryCount).toBe(2);
  expect(state.entries).toEqual([]);
  let scene = await page.evaluate(() => window.__SILENT__.sceneDebug().scene);
  expect(scene).toMatchObject({ status: 'locked', unlocked: false, entryCount: 2, crystalsVisible: 2 });

  await page.fill('#passInput', 'wrong-legacy-pass');
  await page.click('#authSubmit');
  await expect(page.locator('#authError')).toHaveText('Incorrect passphrase. Try again.');
  await page.click('#tabArchive');
  await expect(page.locator('#archiveLocked')).toBeVisible();
  await expect(page.locator('.sj-entry')).toHaveCount(0);

  await page.fill('#passInput', 'legacy-pass-77');
  await page.click('#authSubmit');
  await expect.poll(() => page.evaluate(() => window.__SILENT__.state().status)).toBe('unlocked');
  await expect(page.locator('#toastMsg')).toHaveText('Vault unlocked.');
  state = await page.evaluate(() => window.__SILENT__.state());
  expect(state.failedCount).toBe(0);
  expect(state.entries.map((e) => e.title)).toEqual(['Second legacy note', 'First legacy note']);
  expect(state.entries[0].text).toBe('Another entry from the old vault.');
  await expect(page.locator('#tabArchive')).toBeVisible();
  await page.click('#tabArchive');
  await expect(page.locator('.sj-entry')).toHaveCount(2);
  expect(await page.locator('.sj-entry__title').allTextContents()).toEqual(['Second legacy note', 'First legacy note']);
  await expect(page.locator('.sj-entry', { hasText: 'First legacy note' })).toContainText('Written with Silent Journal 0.1.');

  // Edit a legacy entry; the stored record keeps the legacy shape and remains readable with the old key.
  await page.locator('.sj-entry', { hasText: 'First legacy note' }).locator('.sj-entry__actions button', { hasText: 'Edit' }).click();
  await expect(page.locator('#entryTitle')).toHaveValue('First legacy note');
  await page.fill('#entryText', 'Edited with Silent Journal 0.2.');
  await page.click('#saveBtn');
  await expect.poll(() => page.evaluate(() => window.__SILENT__.state().entries.find((e) => e.title === 'First legacy note')?.text)).toBe('Edited with Silent Journal 0.2.');
  await expect(page.locator('#toastMsg')).toHaveText('Entry updated.');
  await expect.poll(() => page.evaluate(() => window.__SILENT__.state().entryCount)).toBe(2);
  const verified = await page.evaluate(async () => {
    const meta = JSON.parse(localStorage.getItem('sj_meta_v1'));
    const bin = atob(meta.salt);
    const salt = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) salt[i] = bin.charCodeAt(i);
    const base = await crypto.subtle.importKey('raw', new TextEncoder().encode('legacy-pass-77'), { name: 'PBKDF2' }, false, ['deriveKey']);
    const key = await crypto.subtle.deriveKey(
      { name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' },
      base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']
    );
    const db = await new Promise((resolve, reject) => {
      const req = indexedDB.open('SilentJournal');
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    const rows = await new Promise((resolve, reject) => {
      const tx = db.transaction('entries', 'readonly');
      const req = tx.objectStore('entries').getAll();
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    db.close();
    const row = rows.find((r) => r.id === 1);
    const raw = atob(row.encrypted);
    const bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i += 1) bytes[i] = raw.charCodeAt(i);
    const plain = new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes.slice(0, 12) }, key, bytes.slice(12)));
    return { count: rows.length, keys: Object.keys(row).sort(), plain: JSON.parse(plain) };
  });
  expect(verified.count).toBe(2);
  expect(verified.keys).toEqual(['encrypted', 'id', 'saved']);
  expect(verified.plain).toEqual({ title: 'First legacy note', text: 'Edited with Silent Journal 0.2.' });
  expect(errors).toEqual([]);
});

test('fallback: no WebGL shows the Blender preview and Canvas 2D vault with full functionality', async ({ page }) => {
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
    const d = window.__SILENT__ && window.__SILENT__.sceneDebug();
    return Boolean(d && d.fallback && d.fallback.loaded);
  }, null, { timeout: 20000 });
  const dbg = await page.evaluate(() => window.__SILENT__.sceneDebug());
  expect(dbg.webgl).toBe(false);
  expect(dbg.sceneMode).toBe('2d');
  expect(dbg.scene).toBe(null);
  expect(dbg.fallback).toMatchObject({ kind: 'journal2d', loaded: true, status: 'setup', unlocked: false, entryCount: 0, crystalsVisible: 0, reducedMotion: true });
  expect(dbg.fallback.width).toBeGreaterThan(200);
  expect(dbg.fallback.height).toBeGreaterThan(200);
  await expect(page.locator('#app')).toHaveAttribute('data-scene', '2d');
  await expect(page.locator('#stageFallback')).toBeVisible();
  await expect(page.locator('#journalCanvas')).toBeHidden();
  await expect(page.locator('#stageBadge')).toHaveText('2D vault');
  await expect(page.locator('#visual2d')).toBeVisible();
  await expect(page.locator('#fallbackPreview')).toHaveAttribute('src', 'assets/hero.webp');
  await expect.poll(() => page.locator('#fallbackPreview').evaluate((img) => img.naturalWidth)).toBeGreaterThan(300);
  await expect(page.locator('.sj-fallback-note')).toContainText('WebGL is not available');
  await expect(page.locator('.sj-stage__zoom')).toBeHidden();
  await expect(page.locator('.sj-stage__hint')).toBeHidden();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe('rgb(10, 7, 20)');

  await page.evaluate(() => window.__SILENT__.setManual(true));
  await page.fill('#passInput', PASSWORD);
  await page.fill('#confirmPass', PASSWORD);
  await page.click('#authSubmit');
  await expect.poll(() => page.evaluate(() => window.__SILENT__.state().status)).toBe('unlocked');
  await page.fill('#entryTitle', 'Fallback entry');
  await page.fill('#entryText', 'Saved without WebGL.');
  await page.click('#saveBtn');
  await expect.poll(() => page.evaluate(() => window.__SILENT__.state().entryCount)).toBe(1);
  await page.evaluate(() => window.__SILENT__.tick(0.02, true));
  const fb = await page.evaluate(() => window.__SILENT__.sceneDebug().fallback);
  expect(fb).toMatchObject({ status: 'unlocked', unlocked: true, entryCount: 1, crystalsVisible: 1 });
  expect(fb.pulse).toBeGreaterThan(0);
  await expect(page.locator('#app')).toHaveAttribute('data-scene', '2d');
  await page.click('#tabArchive');
  await expect(page.locator('.sj-entry')).toHaveCount(1);
  await expect(page.locator('.sj-entry__title')).toHaveText('Fallback entry');
  await page.click('#lockBtn');
  await expect.poll(() => page.evaluate(() => window.__SILENT__.state().status)).toBe('locked');
  const fbLocked = await page.evaluate(() => window.__SILENT__.sceneDebug().fallback);
  expect(fbLocked).toMatchObject({ status: 'locked', unlocked: false, entryCount: 1, crystalsVisible: 1 });
  await page.click('#tutorialBtn');
  await expect(page.locator('#modalTitle')).toHaveText('How Silent Journal works');
  await page.keyboard.press('Escape');
  await expect(page.locator('#modal')).toBeHidden();
  expect(errors).toEqual([]);
});

test.describe('mobile', () => {
  test.use({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });

  test('mobile: Italian dark theme, single-row tabs, touch flow and responsive layout', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'mobile project only');
    const errors = collectErrors(page);
    await openApp(page, { lang: 'it', theme: 'dark' });
    await waitScene(page);
    await expect(page.locator('html')).toHaveAttribute('lang', 'it');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(page.locator('#passLabel')).toHaveText('Nuova passphrase');
    const layout = await page.evaluate(() => {
      const tabs = [...document.querySelectorAll('.sj-tab')].map((t) => {
        const r = t.getBoundingClientRect();
        return { tab: t.dataset.tab, x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) };
      });
      const badge = document.getElementById('stageBadge').getBoundingClientRect();
      const zoom = document.querySelector('.sj-stage__zoom').getBoundingClientRect();
      const pass = document.getElementById('passInput').getBoundingClientRect();
      const confirm = document.getElementById('confirmPass').getBoundingClientRect();
      const stage = document.querySelector('.sj-stage').getBoundingClientRect();
      return {
        tabs,
        overflow: document.documentElement.scrollWidth - innerWidth,
        badgeRight: Math.round(badge.right),
        zoomLeft: Math.round(zoom.left),
        passTop: Math.round(pass.top),
        confirmTop: Math.round(confirm.top),
        stageHeight: Math.round(stage.height),
        buttonHeight: Math.round(document.getElementById('authSubmit').getBoundingClientRect().height),
        tabHeight: Math.round(document.querySelector('.sj-tab').getBoundingClientRect().height)
      };
    });
    expect(layout.overflow).toBeLessThanOrEqual(1);
    expect(layout.tabs).toHaveLength(3);
    expect(new Set(layout.tabs.map((t) => t.y)).size).toBe(1);
    expect(new Set(layout.tabs.map((t) => t.x)).size).toBe(3);
    for (const tab of layout.tabs) {
      expect(tab.w).toBeGreaterThan(100);
      expect(tab.h).toBeGreaterThanOrEqual(42);
    }
    expect(layout.badgeRight).toBeLessThan(layout.zoomLeft - 4);
    expect(layout.passTop).toBeLessThan(layout.confirmTop);
    expect(layout.stageHeight).toBeGreaterThan(280);
    expect(layout.buttonHeight).toBeGreaterThanOrEqual(42);
    expect(layout.tabHeight).toBeGreaterThanOrEqual(42);

    // Mobile validation + create + save via taps.
    await page.locator('#passInput').tap();
    await page.fill('#passInput', 'corto');
    await page.fill('#confirmPass', 'corto');
    await page.locator('#authSubmit').tap();
    await expect(page.locator('#authError')).toHaveText('Usa almeno 8 caratteri.');
    await page.fill('#passInput', PASSWORD);
    await page.fill('#confirmPass', PASSWORD);
    await page.locator('#authSubmit').tap();
    await expect.poll(() => page.evaluate(() => window.__SILENT__.state().status)).toBe('unlocked');
    await expect(page.locator('#toastMsg')).toHaveText('Caveau creato — ricorda la passphrase.');
    await page.fill('#entryTitle', 'Notte');
    await page.fill('#entryText', 'Una riga silenziosa.');
    await page.locator('#saveBtn').tap();
    await expect.poll(() => page.evaluate(() => window.__SILENT__.state().entryCount)).toBe(1);
    await expect(page.locator('#toastMsg')).toHaveText('Voce cifrata e salvata.');
    await page.locator('#tabArchive').tap();
    await expect(page.locator('.sj-entry')).toHaveCount(1);
    await expect(page.locator('.sj-entry__title')).toHaveText('Notte');
    await expect(page.locator('.sj-entry__actions button')).toHaveText(['Leggi', 'Modifica', 'Elimina']);

    // Reader modal fits the viewport.
    await page.locator('.sj-entry__actions button', { hasText: 'Leggi' }).tap();
    await expect(page.locator('#modal')).toBeVisible();
    const modalBox = await page.locator('.sj-modal__box').boundingBox();
    expect(modalBox.x).toBeGreaterThanOrEqual(0);
    expect(modalBox.x + modalBox.width).toBeLessThanOrEqual(390);
    const modalButtons = await page.locator('#modalActions .sj-btn').evaluateAll((nodes) => nodes.map((n) => Math.round(n.getBoundingClientRect().height)));
    expect(modalButtons.every((h) => h >= 42)).toBe(true);
    await page.locator('#modalActions .sj-btn', { hasText: 'Chiudi' }).tap();
    await expect(page.locator('#modal')).toBeHidden();

    // Lock and unlock on mobile.
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.locator('#lockBtn').tap();
    await expect.poll(() => page.evaluate(() => window.__SILENT__.state().status)).toBe('locked');
    await expect(page.locator('#stageStateText')).toHaveText('Caveau bloccato');
    await expect(page.locator('#vaultTitle')).toHaveText('Il tuo diario è bloccato');
    await expect(page.locator('#statEntries')).toHaveText('1');
    await expect(page.locator('#toast')).toHaveClass(/is-on/);
    const toastBox = await page.locator('#toast').boundingBox();
    expect(toastBox.x).toBeGreaterThanOrEqual(0);
    expect(toastBox.x + toastBox.width).toBeLessThanOrEqual(390);
    await page.fill('#passInput', PASSWORD);
    await page.locator('#authSubmit').tap();
    await expect.poll(() => page.evaluate(() => window.__SILENT__.state().status)).toBe('unlocked');

    // Language and theme via the mobile shell menu.
    await shellSelect(page, '[data-lang-select]', 'en');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.locator('#tabWrite')).toContainText('Write');
    await expect(page.locator('#tabArchive')).toContainText('Archive');
    await expect(page.locator('#lockBtnLabel')).toHaveText('Lock journal');
    await shellSelect(page, '[data-theme-select]', 'light');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await expect.poll(() => page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe('rgb(241, 239, 250)');
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
    expect(errors).toEqual([]);
  });
});

test.describe('offline', () => {
  test.use({ serviceWorkers: 'allow' });

  test('service worker precaches shell, crypto modules, Three.js, GLB, assets and icons for offline use', async ({ page, context }) => {
    const errors = collectErrors(page);
    await page.goto(`${APP}manifest.webmanifest`, { waitUntil: 'domcontentloaded' });
    await page.evaluate(async () => {
      for (const name of ['silent-journal-v1', 'silent-journal--0.1.0--oldbuild', 'unrelated-other-app--cache']) {
        const cache = await caches.open(name);
        await cache.put('/stale.txt', new Response('stale'));
      }
      localStorage.setItem('pf.lang', 'en');
      localStorage.setItem('pf.theme', 'light');
      localStorage.setItem('sj_privacy_ok', '1');
    });
    await lightGL(page, 20);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setDefaultTimeout(15000);
    await page.goto(`${APP}index.html`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => !!window.__SILENT__, null, { timeout: 15000 });
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 20000 });
    await waitScene(page);

    const cached = await page.evaluate(async () => {
      const keys = await caches.keys();
      const name = keys.find((key) => key.startsWith('silent-journal--'));
      if (!name) return { name: null, keys, urls: [] };
      const cache = await caches.open(name);
      const requests = await cache.keys();
      return { name, keys, urls: requests.map((req) => new URL(req.url).pathname) };
    });
    expect(cached.name).toMatch(/^silent-journal--0\.2\.0--/);
    expect(cached.keys).toContain('unrelated-other-app--cache');
    expect(cached.keys).not.toContain('silent-journal-v1');
    expect(cached.keys).not.toContain('silent-journal--0.1.0--oldbuild');
    expect(cached.urls.length).toBeGreaterThanOrEqual(30);
    for (const needle of [
      '/projects/silent-journal/index.html',
      '/projects/silent-journal/css/app.css',
      '/projects/silent-journal/js/main.js',
      '/projects/silent-journal/js/ui.js',
      '/projects/silent-journal/js/renderer3d.js',
      '/projects/silent-journal/js/visual2d.js',
      '/projects/silent-journal/js/crypto.js',
      '/projects/silent-journal/js/store.js',
      '/projects/silent-journal/js/model.js',
      '/projects/silent-journal/js/i18n.js',
      '/projects/silent-journal/js/config.js',
      '/projects/silent-journal/js/icons.js',
      '/projects/silent-journal/js/glass.js',
      '/projects/silent-journal/vendor/three.module.js',
      '/projects/silent-journal/vendor/three-addons/GLTFLoader.js',
      '/projects/silent-journal/models/journal.glb',
      '/projects/silent-journal/assets/hero.webp',
      '/projects/silent-journal/icons/icon-192.png',
      '/projects/silent-journal/icons/og-image.png',
      '/projects/silent-journal/manifest.webmanifest',
      '/projects/silent-journal/icon.svg',
      '/projects/_shared/shell.js',
      '/projects/_shared/tokens.css'
    ]) {
      expect(cached.urls, needle).toContain(needle);
    }

    // Create a vault and one entry while online, then go fully offline.
    await page.fill('#passInput', 'offline-pass-99');
    await page.fill('#confirmPass', 'offline-pass-99');
    await page.click('#authSubmit');
    await expect.poll(() => page.evaluate(() => window.__SILENT__.state().status)).toBe('unlocked');
    await page.fill('#entryTitle', 'Online seed');
    await page.fill('#entryText', 'Written before going offline.');
    await page.click('#saveBtn');
    await expect.poll(() => page.evaluate(() => window.__SILENT__.state().entryCount)).toBe(1);
    await page.evaluate(() => window.__SILENT__.setManual(true));

    await context.setOffline(true);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => !!window.__SILENT__, null, { timeout: 15000 });
    await waitScene(page);
    await expect(page.locator('h1')).toHaveText('Silent Journal 3D');
    await expect(page.locator('#app')).toHaveAttribute('data-scene', '3d');
    await expect(page.locator('#vaultTitle')).toHaveText('Your journal is locked');
    await expect(page.locator('#statEntries')).toHaveText('1');
    let scene = await page.evaluate(() => window.__SILENT__.sceneDebug().scene);
    expect(scene).toMatchObject({ loaded: true, status: 'locked', entryCount: 1, crystalsVisible: 1 });
    expect(scene.nodes).toBe(78);
    expect(scene.triangles).toBeGreaterThan(8000);
    const stateOffline = await page.evaluate(() => window.__SILENT__.state());
    expect(stateOffline.status).toBe('locked');
    expect(stateOffline.entryCount).toBe(1);
    expect(stateOffline.entries).toEqual([]);

    // Unlock, read, edit and lock offline; data stays in IndexedDB.
    await page.fill('#passInput', 'offline-pass-99');
    await page.click('#authSubmit');
    await expect.poll(() => page.evaluate(() => window.__SILENT__.state().status)).toBe('unlocked');
    await expect(page.locator('#toastMsg')).toHaveText('Vault unlocked.');
    await page.click('#tabArchive');
    await expect(page.locator('.sj-entry__title')).toHaveText('Online seed');
    await page.locator('.sj-entry__actions button', { hasText: 'Edit' }).click();
    await expect(page.locator('#entryTitle')).toHaveValue('Online seed');
    await page.fill('#entryText', 'Edited fully offline.');
    await page.click('#saveBtn');
    await expect.poll(() => page.evaluate(() => window.__SILENT__.state().entries[0]?.text)).toBe('Edited fully offline.');
    await expect(page.locator('.sj-entry')).toContainText('Edited fully offline.');
    await page.evaluate(() => window.__SILENT__.tick(0.02, true));
    scene = await page.evaluate(() => window.__SILENT__.sceneDebug().scene);
    expect(scene).toMatchObject({ status: 'unlocked', unlocked: true, crystalsVisible: 1 });
    await shellSelect(page, '[data-lang-select]', 'it');
    await expect(page.locator('html')).toHaveAttribute('lang', 'it');
    await expect(page.locator('#tabArchive')).toContainText('Archivio');
    await expect(page.locator('#vaultTitle')).toHaveText('Caveau sbloccato');
    await shellSelect(page, '[data-lang-select]', 'en');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await page.click('#tutorialBtn');
    await expect(page.locator('#modalTitle')).toHaveText('How Silent Journal works');
    await page.keyboard.press('Escape');
    await expect(page.locator('#modal')).toBeHidden();
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.click('#lockBtn');
    await expect.poll(() => page.evaluate(() => window.__SILENT__.state().status)).toBe('locked');
    await context.setOffline(false);
    expect(errors).toEqual([]);
  });
});
