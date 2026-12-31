import { expect, test } from '@playwright/test';
import fs from 'node:fs';

const PATH = '/projects/payamazadi/';

test.describe.configure({ mode: 'serial', timeout: 60000 });

function hookErrors(page, bucket) {
  page.on('pageerror', error => bucket.push(error.message));
}

function isMobileProject(testInfo) {
  return testInfo.project.name.includes('mobile');
}

async function openApp(page) {
  await page.goto(`${PATH}index.html`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!window.__payamazadi, null, { timeout: 12000 });
  await page.waitForFunction(() => window.__payamazadi.getState().identity, null, { timeout: 8000 });
}

async function createRoomOn(page) {
  await page.locator('#openRoomBtn').click();
  await page.locator('#createRoomBtn').click();
  await page.waitForFunction(() => !!window.__payamazadi.getState().activeConv);
  return (await page.evaluate(() => window.__payamazadi.getState().activeConv.id)).replace(/^room:/, '');
}

async function joinRoomOn(page, code) {
  await page.locator('#openRoomBtn').click();
  await page.locator('#roomCodeInput').fill(code);
  await page.locator('#joinRoomBtn').click();
  await page.waitForFunction(() => !!window.__payamazadi.getState().activeConv, null, { timeout: 8000 });
}

async function waitPeerOnline(page) {
  await page.waitForFunction(() => window.__payamazadi.getState().peers.some(peer => peer.online), null, { timeout: 8000 });
}

async function sendMessage(page, text) {
  await page.locator('#messageInput').fill(text);
  await page.locator('#sendBtn').click();
}

async function enablePassphrase(page, passphrase) {
  await page.locator('#chatE2eeBtn').click();
  await page.locator('#e2eePassInput').fill(passphrase);
  await page.locator('#e2eeConfirmInput').fill(passphrase);
  await page.locator('#e2eeApplyBtn').click();
  await expect(page.locator('#e2eeModal')).toBeHidden();
}

test('empty state: shell, Blender stage, asset, modalità iraniana, temi e FA/RTL', async ({ page }, testInfo) => {
  const errors = [];
  hookErrors(page, errors);
  await openApp(page);

  await expect(page.locator('h1')).toContainText('Payamazadi');
  await expect(page.locator('.pf-shell__title')).toHaveText('Payamazadi');
  await expect(page.locator('#onboarding')).toBeVisible();
  await expect(page.locator('#workspace')).toBeHidden();
  await page.waitForFunction(() => {
    const img = document.querySelector('#stageModel');
    return img && img.complete && img.naturalWidth > 0;
  });

  if (isMobileProject(testInfo)) {
    await expect(page.locator('#stageRoot')).toHaveAttribute('data-turntable', 'off');
    await expect(page.locator('#stageHint')).toBeHidden();
  } else {
    await expect.poll(() => page.locator('#stageRoot').getAttribute('data-turntable'), { timeout: 8000 }).toBe('on');
    await expect(page.locator('#stageHint')).toBeVisible();
    const before = await page.evaluate(() => window.__payamazadi.stage().getFrame());
    await page.locator('#stageFrame').focus();
    await page.keyboard.press('ArrowRight');
    const after = await page.evaluate(() => window.__payamazadi.stage().getFrame());
    expect(after).not.toBe(before);
  }

  for (const asset of [
    'models3d/payamazadi.glb',
    'assets/payam/state-idle.webp',
    'assets/payam/state-seeking.webp',
    'assets/payam/state-connected.webp',
    'assets/payam/state-error.webp',
    'assets/payam/og.webp',
    'assets/payam/girih.svg',
    'assets/payam/turntable/payam-00.webp',
    'assets/payam/turntable/payam-23.webp'
  ]) {
    const res = await page.request.get(`${PATH}${asset}`);
    expect(res.ok(), asset).toBeTruthy();
    expect((await res.body()).length, asset).toBeGreaterThan(500);
  }

  await expect(page.locator('#app')).toHaveAttribute('data-mode', 'iranian');
  await expect(page.locator('#iranianToggle')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#iranianToggle').click();
  await expect(page.locator('#app')).toHaveAttribute('data-mode', 'classic');
  await expect(page.locator('#iranianToggle')).toHaveAttribute('aria-pressed', 'false');
  await page.locator('#iranianToggle').click();
  await expect(page.locator('#app')).toHaveAttribute('data-mode', 'iranian');

  // Tema e lingua tramite Project Shell
  await page.locator('.pf-shell__menu-btn').click();
  await page.locator('[data-theme-select]').selectOption('light');
  await expect.poll(() => page.evaluate(() => document.documentElement.dataset.theme)).toBe('light');
  await page.locator('[data-theme-select]').selectOption('dark');
  await expect.poll(() => page.evaluate(() => document.documentElement.dataset.theme)).toBe('dark');
  await page.locator('[data-lang-select]').selectOption('fa');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.locator('html')).toHaveAttribute('lang', 'fa');
  await expect(page.locator('#heroTitle')).toHaveText('پیام‌هایی که راه خود را پیدا می‌کنند');
  await expect(page.locator('#heroTitle')).toBeVisible();
  await expect(page.locator('#openRoomBtn')).toContainText('کد اتاق');
  const h1Text = await page.locator('h1').innerText();
  expect(h1Text).toContain('پیام‌آزادی');
  expect(h1Text.split('پیام‌آزادی').length - 1).toBe(1);
  await page.locator('[data-lang-select]').selectOption('en');
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  await expect(page.locator('#heroTitle')).toHaveText('Messages that find a way');
  await page.keyboard.press('Escape');

  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);
  expect(errors).toEqual([]);
});

test('stanza tra due tab: messaggi, ack, coda offline, sync e riapertura', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const errors = [];
  const A = await context.newPage();
  const B = await context.newPage();
  hookErrors(A, errors);
  hookErrors(B, errors);
  await openApp(A);
  await openApp(B);

  const ids = await Promise.all([A.evaluate(() => window.__payamazadi.getState().identity), B.evaluate(() => window.__payamazadi.getState().identity)]);
  expect(ids[0].id).not.toBe(ids[1].id);
  expect(ids[0].guest).toBe(false);
  expect(ids[1].guest).toBe(true);

  const code = await createRoomOn(A);
  await expect(A.locator('#workspace')).toBeVisible();
  await joinRoomOn(B, code);
  await expect(B.locator('#workspace')).toBeVisible();
  await waitPeerOnline(A);
  await waitPeerOnline(B);
  await expect(A.locator('#peerList .pa-peer')).toHaveCount(1);
  await expect(A.locator('#netStateChip')).toHaveAttribute('data-state', 'connected');
  await expect(A.locator('#netStateChip')).toContainText('Connected');
  const topo = await A.locator('#topologyCanvas').evaluate(canvas => ({ w: canvas.width, h: canvas.height }));
  expect(topo.w).toBeGreaterThan(50);

  await sendMessage(A, 'Salam from A');
  await B.waitForFunction(() => window.__payamazadi.getState().messages.some(m => m.text === 'Salam from A'), null, { timeout: 8000 });
  await A.waitForFunction(() => window.__payamazadi.getState().messages.some(m => m.text === 'Salam from A' && m.status === 'delivered'), null, { timeout: 8000 });
  await expect(B.locator('.pa-msg__bubble')).toContainText('Salam from A');

  await sendMessage(B, 'Reply from B');
  await A.waitForFunction(() => window.__payamazadi.getState().messages.some(m => m.text === 'Reply from B'), null, { timeout: 8000 });
  await B.waitForFunction(() => window.__payamazadi.getState().messages.some(m => m.text === 'Reply from B' && m.status === 'delivered'), null, { timeout: 8000 });

  // B si chiude: A mostra offline e mette in coda
  await B.close();
  await A.waitForFunction(() => window.__payamazadi.getState().peers.every(p => !p.online), null, { timeout: 8000 });
  await expect(A.locator('#offlineBanner')).toBeVisible();
  await sendMessage(A, 'Queued while away');
  await expect.poll(() => A.evaluate(() => window.__payamazadi.getState().messages.find(m => m.text === 'Queued while away')?.status)).toBe('queued');
  await expect(A.locator('#offlineQueueText')).toContainText('1 queued');

  // Nuova scheda B2: apre la conversazione recente e riceve la coda
  const B2 = await context.newPage();
  hookErrors(B2, errors);
  await openApp(B2);
  await expect(B2.locator('#recentSection')).toBeVisible();
  await B2.locator('#recentList .pa-recent-item__open').first().click();
  await B2.waitForFunction(() => !!window.__payamazadi.getState().activeConv, null, { timeout: 8000 });
  await waitPeerOnline(A);
  await A.waitForFunction(() => window.__payamazadi.getState().messages.some(m => m.text === 'Queued while away' && m.status === 'delivered'), null, { timeout: 10000 });
  await B2.waitForFunction(() => window.__payamazadi.getState().messages.some(m => m.text === 'Queued while away'), null, { timeout: 8000 });
  await expect(B2.locator('.pa-msg__bubble').filter({ hasText: 'Queued while away' })).toBeVisible();

  // Persistenza dopo reload
  await B2.reload({ waitUntil: 'domcontentloaded' });
  await B2.waitForFunction(() => !!window.__payamazadi);
  await expect(B2.locator('#recentSection')).toBeVisible();
  await B2.locator('#recentList .pa-recent-item__open').first().click();
  await B2.waitForFunction(() => window.__payamazadi.getState().messages.length >= 3);
  expect(await B2.evaluate(() => window.__payamazadi.getState().messages.some(m => m.text === 'Salam from A'))).toBe(true);

  await context.close();
  expect(errors).toEqual([]);
});

test('E2EE: passphrase, plaintext non salvato, messaggi bloccati e sblocco', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const errors = [];
  const A = await context.newPage();
  const B = await context.newPage();
  hookErrors(A, errors);
  hookErrors(B, errors);
  await openApp(A);
  await openApp(B);
  const code = await createRoomOn(A);
  await joinRoomOn(B, code);
  await waitPeerOnline(A);
  await waitPeerOnline(B);

  await enablePassphrase(A, 'saffron42');
  await enablePassphrase(B, 'saffron42');
  expect(await A.evaluate(() => window.__payamazadi.getState().e2ee)).toEqual({ protected: true, unlocked: true });
  await sendMessage(A, 'Secret message');
  await B.waitForFunction(() => window.__payamazadi.getState().messages.some(m => m.text === 'Secret message'), null, { timeout: 8000 });
  await A.waitForFunction(() => window.__payamazadi.getState().messages.some(m => m.text === 'Secret message' && m.status === 'delivered'), null, { timeout: 8000 });

  // Su disco restano solo ciphertext + envelope, mai il plaintext
  const stored = await A.evaluate(async () => {
    const db = await new Promise((resolve, reject) => {
      const req = indexedDB.open('payamazadi');
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    const tx = db.transaction('messages', 'readonly');
    const all = await new Promise((resolve, reject) => {
      const req = tx.objectStore('messages').getAll();
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return all.map(m => ({ id: m.id, text: m.text, encrypted: m.encrypted, locked: m.locked }));
  });
  const encryptedStored = stored.find(m => m.encrypted);
  expect(encryptedStored).toBeTruthy();
  expect(encryptedStored.text).toBe('');
  expect(encryptedStored.locked).toBe(true);
  expect(stored.some(m => m.text === 'Secret message')).toBe(false);

  await B.close();
  await A.waitForFunction(() => window.__payamazadi.getState().peers.every(p => !p.online), null, { timeout: 8000 });
  await sendMessage(A, 'Queued secret');
  await expect.poll(() => A.evaluate(() => window.__payamazadi.getState().messages.find(m => m.text === 'Queued secret')?.status)).toBe('queued');

  const B2 = await context.newPage();
  hookErrors(B2, errors);
  await openApp(B2);
  await B2.locator('#recentList .pa-recent-item__open').first().click();
  await B2.waitForFunction(() => !!window.__payamazadi.getState().activeConv, null, { timeout: 8000 });
  await waitPeerOnline(A);
  await A.waitForFunction(() => window.__payamazadi.getState().messages.some(m => m.text === 'Queued secret' && m.status === 'delivered'), null, { timeout: 10000 });

  const lockedState = await B2.evaluate(() => window.__payamazadi.getState());
  expect(lockedState.e2ee).toEqual({ protected: true, unlocked: false });
  expect(lockedState.messages.length).toBeGreaterThanOrEqual(2);
  expect(lockedState.messages.every(m => m.encrypted && m.locked && !m.text)).toBe(true);
  await expect(B2.locator('.pa-msg__bubble.is-locked').first()).toContainText('Encrypted message');
  await expect(B2.locator('#messageInput')).toBeDisabled();

  await B2.locator('#chatE2eeBtn').click();
  await expect(B2.locator('#e2eeStatus')).toContainText('Locked');
  await B2.locator('#e2eePassInput').fill('wrongpass');
  await B2.locator('#e2eeApplyBtn').click();
  await expect(B2.locator('#e2eeError')).toBeVisible();
  await expect(B2.locator('#e2eeError')).toContainText('Wrong passphrase');
  await expect(B2.locator('#e2eeModal')).toBeVisible();

  await B2.locator('#e2eePassInput').fill('saffron42');
  await B2.locator('#e2eeApplyBtn').click();
  await expect(B2.locator('#e2eeModal')).toBeHidden();
  await B2.waitForFunction(() => window.__payamazadi.getState().messages.every(m => !m.locked), null, { timeout: 5000 });
  const unlockedTexts = await B2.evaluate(() => window.__payamazadi.getState().messages.map(m => m.text));
  expect(unlockedTexts).toContain('Secret message');
  expect(unlockedTexts).toContain('Queued secret');
  expect(unlockedTexts.some(text => text.includes('Queued secret'))).toBe(true);
  await expect(B2.locator('#messageInput')).toBeEnabled();

  await context.close();
  expect(errors).toEqual([]);
});

test('WebRTC manuale offline: invito/risposta, errore token e messaggi diretti', async ({ browser }) => {
  const contextA = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const contextB = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const errors = [];
  const A = await contextA.newPage();
  const B = await contextB.newPage();
  hookErrors(A, errors);
  hookErrors(B, errors);
  await openApp(A);
  await openApp(B);

  await A.locator('#openRtcBtn').click();
  await A.locator('#rtcCreateBtn').click();
  await A.waitForFunction(() => window.__payamazadi.getState().offerReady, null, { timeout: 12000 });
  const offer = await A.locator('#offerText').inputValue();
  expect(offer.startsWith('PAYAM1:')).toBeTruthy();
  await expect(A.locator('#offerQr')).toBeVisible();
  expect(await A.locator('#offerQr').evaluate(canvas => canvas.width)).toBeGreaterThan(100);

  await B.locator('#openRtcBtn').click();
  await B.locator('#rtcJoinTabBtn').click();
  await B.locator('#rtcInviteInput').fill('bad-token');
  await B.locator('#rtcAcceptBtn').click();
  await expect(B.locator('#connectError')).toBeVisible();
  await expect(B.locator('#connectErrorText')).toContainText('Invalid invite or answer token');

  await B.locator('#rtcInviteInput').fill(offer);
  await B.locator('#rtcAcceptBtn').click();
  await B.waitForFunction(() => document.querySelector('#answerText').value.length > 50, null, { timeout: 12000 });
  const answer = await B.locator('#answerText').inputValue();
  expect(answer.startsWith('PAYAM1:')).toBeTruthy();
  await expect(B.locator('#answerQr')).toBeVisible();

  await A.locator('#rtcAnswerInput').fill(answer);
  await A.locator('#rtcCompleteBtn').click();
  await A.waitForFunction(() => !!window.__payamazadi.getState().activeConv, null, { timeout: 15000 });
  await B.waitForFunction(() => !!window.__payamazadi.getState().activeConv, null, { timeout: 15000 });
  await waitPeerOnline(A);
  await waitPeerOnline(B);
  await expect(A.locator('#workspace')).toBeVisible();
  await expect(B.locator('#workspace')).toBeVisible();
  const stateA = await A.evaluate(() => window.__payamazadi.getState());
  const stateB = await B.evaluate(() => window.__payamazadi.getState());
  expect(stateA.activeConv.id).toBe(stateB.activeConv.id);
  expect(stateA.activeConv.kind).toBe('direct');
  expect(stateA.peers[0].transport).toBe('webrtc');
  expect(stateA.netState).toBe('connected');

  await sendMessage(B, 'Salam via WebRTC');
  await A.waitForFunction(() => window.__payamazadi.getState().messages.some(m => m.text === 'Salam via WebRTC'), null, { timeout: 8000 });
  await B.waitForFunction(() => window.__payamazadi.getState().messages.some(m => m.text === 'Salam via WebRTC' && m.status === 'delivered'), null, { timeout: 8000 });
  await sendMessage(A, 'Reply over DataChannel');
  await B.waitForFunction(() => window.__payamazadi.getState().messages.some(m => m.text === 'Reply over DataChannel'), null, { timeout: 8000 });
  await expect(A.locator('#peerList .pa-peer__kind')).toContainText('direct WebRTC');

  await contextA.close();
  await contextB.close();
  expect(errors).toEqual([]);
});

test('impostazioni, nickname, backup, wipe e import', async ({ page }) => {
  const errors = [];
  hookErrors(page, errors);
  await openApp(page);

  await page.locator('#nicknameInput').fill('Parisa');
  await page.locator('#saveNicknameBtn').click();
  await expect.poll(() => page.evaluate(() => window.__payamazadi.getState().identity.name)).toBe('Parisa');
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!window.__payamazadi?.getState().identity);
  await expect(page.locator('#nicknameInput')).toHaveValue('Parisa');

  await page.locator('#settingsBtn').click();
  await expect(page.locator('#settingsModal')).toBeVisible();
  await expect(page.locator('#settingsClose')).toBeFocused();
  for (let i = 0; i < 14; i += 1) {
    await page.keyboard.press('Tab');
    const inside = await page.evaluate(() => document.querySelector('#settingsModal [role="dialog"]').contains(document.activeElement));
    expect(inside).toBe(true);
  }
  await page.locator('label:has(#settingIranian) .pa-switch').click();
  await page.locator('#settingSignalingHost').fill('signal.local');
  await page.locator('#settingSignalingPort').fill('9000');
  await page.locator('#settingSignalingPath').fill('/peerjs');
  await page.locator('#settingIce').fill('turn:turn.example.org:3478 | alice | secret');
  await page.locator('#saveSettingsBtn').click();
  await expect(page.locator('#settingsModal')).toBeHidden();
  await expect(page.locator('#app')).toHaveAttribute('data-mode', 'classic');
  const savedSettings = await page.evaluate(() => window.__payamazadi.getState().settings);
  expect(savedSettings.signaling.host).toBe('signal.local');
  expect(savedSettings.signaling.port).toBe(9000);
  expect(savedSettings.signaling.path).toBe('/peerjs');
  expect(savedSettings.iceText).toContain('turn:turn.example.org:3478 | alice | secret');
  await page.locator('#iranianToggle').click();
  await expect(page.locator('#app')).toHaveAttribute('data-mode', 'iranian');

  // Crea dati e esporta backup
  const code = await createRoomOn(page);
  expect(code.length).toBeGreaterThanOrEqual(4);
  await sendMessage(page, 'Backup me');
  await page.keyboard.press('Escape');
  await page.locator('#settingsBtn').click();
  const downloadPromise = page.waitForEvent('download', { timeout: 10000 });
  await page.locator('#exportBackupBtn').click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/^payamazadi-backup-\d{4}-\d{2}-\d{2}\.json$/);
  const backupText = fs.readFileSync(await download.path(), 'utf8');
  const backup = JSON.parse(backupText);
  expect(backup.app).toBe('payamazadi');
  expect(backup.identity.name).toBe('Parisa');
  expect(backup.conversations.length).toBe(1);
  expect(backup.messages.some(m => m.text === 'Backup me')).toBe(true);
  const oldIdentity = backup.identity.id;

  // Wipe con conferma
  await page.locator('#wipeDataBtn').click();
  await page.locator('[data-dialog-confirm]').click();
  await page.waitForFunction(() => window.__payamazadi.getState().conversations.length === 0);
  await expect(page.locator('#onboarding')).toBeVisible();
  const wipedIdentity = await page.evaluate(() => window.__payamazadi.getState().identity.id);
  expect(wipedIdentity).not.toBe(oldIdentity);

  // Import backup
  await page.locator('#settingsBtn').click();
  await page.locator('#importBackupInput').setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(backupText) });
  await page.waitForFunction(() => window.__payamazadi.getState().conversations.length === 1, null, { timeout: 8000 });
  const imported = await page.evaluate(() => window.__payamazadi.getState());
  expect(imported.identity.id).toBe(oldIdentity);
  expect(imported.identity.name).toBe('Parisa');
  expect(imported.settings.mode).toBe('iranian');
  await expect(page.locator('#recentSection')).toBeVisible();

  expect(errors).toEqual([]);
});

test('layout responsive, tab mobile e target primari', async ({ page }, testInfo) => {
  const errors = [];
  hookErrors(page, errors);
  await openApp(page);
  const mobile = isMobileProject(testInfo);
  if (mobile) {
    const box = await page.locator('#openRoomBtn').boundingBox();
    expect(box.height).toBeGreaterThanOrEqual(44);
    const method = await page.locator('#openRtcBtn').boundingBox();
    expect(method.height).toBeGreaterThanOrEqual(44);
  }
  const code = await createRoomOn(page);
  expect(code).toBeTruthy();
  await expect(page.locator('#workspace')).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);

  for (const selector of ['#messageInput', '#sendBtn', '#e2eeBtn', '#leaveBtn']) {
    const box = await page.locator(selector).boundingBox();
    if (box) expect(box.height, selector).toBeGreaterThanOrEqual(mobile ? 38 : 36);
  }

  if (mobile) {
    await expect(page.locator('#mobileNav')).toBeVisible();
    await expect(page.locator('#workspace')).toHaveAttribute('data-mobile-view', 'chat');
    await expect(page.locator('.pa-chat')).toBeVisible();
    await expect(page.locator('.pa-side__network')).toBeHidden();
    await page.locator('[data-mobile-view-btn="peers"]').click();
    await expect(page.locator('#workspace')).toHaveAttribute('data-mobile-view', 'peers');
    await expect(page.locator('.pa-side__network')).toBeVisible();
    await expect(page.locator('.pa-chat')).toBeHidden();
    await page.locator('[data-mobile-view-btn="connect"]').click();
    await expect(page.locator('#workspace')).toHaveAttribute('data-mobile-view', 'connect');
    await expect(page.locator('.pa-side__info')).toBeVisible();
    await expect(page.locator('.pa-chat')).toBeHidden();
    await page.locator('[data-mobile-view-btn="chat"]').click();
    await expect(page.locator('.pa-chat')).toBeVisible();
    await expect(page.locator('.pa-side__info')).toBeHidden();
    await sendMessage(page, 'Mobile queued');
    await expect(page.locator('#offlineBanner')).toBeVisible();
    const inputFont = await page.locator('#messageInput').evaluate(el => getComputedStyle(el).fontSize);
    expect(parseFloat(inputFont)).toBeGreaterThanOrEqual(16);
  } else {
    await expect(page.locator('#mobileNav')).toBeHidden();
    await expect(page.locator('.pa-side')).toBeVisible();
    await expect(page.locator('.pa-chat')).toBeVisible();
  }
  expect(errors).toEqual([]);
});

test('offline: shell, moduli e asset Blender dalla cache del service worker', async ({ page, context }) => {
  await page.goto(`${PATH}index.html`, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => !!window.__payamazadi);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 15000 });
  const cached = await page.evaluate(async () => {
    const keys = await caches.keys();
    if (!keys.length) return 0;
    const cache = await caches.open(keys[0]);
    return (await cache.keys()).length;
  });
  expect(cached).toBeGreaterThan(25);
  await context.setOffline(true);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!window.__payamazadi, null, { timeout: 15000 });
  await expect(page.locator('#onboarding')).toBeVisible();
  await page.waitForFunction(() => {
    const img = document.querySelector('#stageModel');
    return img && img.complete && img.naturalWidth > 0;
  });
  const glb = await page.evaluate(async () => {
    const res = await fetch('./models3d/payamazadi.glb');
    const buf = await res.arrayBuffer();
    return { ok: res.ok, size: buf.byteLength };
  });
  expect(glb.ok).toBe(true);
  expect(glb.size).toBeGreaterThan(100000);
  await context.setOffline(false);
});
