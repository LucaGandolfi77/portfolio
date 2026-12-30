import { expect, test } from '@playwright/test';
import fs from 'node:fs';

const APP = '/projects/iqos-timer/';
const START = new Date(2026, 11, 29, 9, 30, 0);

test.describe.configure({ mode: 'serial' });

async function openApp(page, options = {}) {
  const time = options.time || START;
  await page.addInitScript(() => {
    try { localStorage.setItem('pf.lang', 'en'); } catch (err) { /* ignore */ }
  });
  if (options.notificationStub) {
    await page.addInitScript(() => {
      window.__notifications = [];
      window.__notifRequests = 0;
      class FakeNotification {
        constructor(title, opts) {
          window.__notifications.push({ title, options: opts });
        }
        static get permission() {
          return localStorage.getItem('__fakeNotifPerm') || 'default';
        }
        static requestPermission() {
          window.__notifRequests += 1;
          const result = window.__notifRequests >= 2 ? 'granted' : 'denied';
          try { localStorage.setItem('__fakeNotifPerm', result); } catch (err) { /* ignore */ }
          return Promise.resolve(result);
        }
      }
      Object.defineProperty(window, 'Notification', {
        configurable: true,
        writable: true,
        value: FakeNotification
      });
    });
  }
  if (!options.realClock) {
    // Install slightly before the target time so loading timers run naturally,
    // then jump to the exact test time and pause (Playwright best practice).
    await page.clock.install({ time: new Date(time.getTime() - 10000) });
  }
  await page.goto(`${APP}index.html`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!window.__iqos);
  if (!options.realClock) {
    await page.clock.pauseAt(time);
  }
}

function isMobile(testInfo) {
  return testInfo.project.name.includes('mobile');
}

test('shell, liquid glass ring, slots, theme and language sync', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await openApp(page);

  await expect(page.locator('.pf-shell__title')).toHaveText('IQOS Timer');
  await expect(page.locator('h1')).toHaveText('IQOS Timer');
  await expect(page.locator('#app')).toHaveAttribute('data-state', 'urgent');
  await expect(page.locator('#nextTime')).toHaveText('09:36');
  await expect(page.locator('#countdown')).toHaveText('06:00');
  await expect(page.locator('#ringState')).toHaveText('almost time');
  await expect(page.locator('#ringMeta')).toHaveText('Slot 3 · ±10 min');
  await expect(page.locator('#statToday')).toHaveText('0');
  await expect(page.locator('#statLeft')).toHaveText('20');
  await expect(page.locator('#statSlot')).toHaveText('3');

  const slots = page.locator('#slots .iq-slot');
  await expect(slots).toHaveCount(20);
  await expect(slots.nth(0)).toHaveAttribute('data-state', 'missed');
  await expect(slots.nth(1)).toHaveAttribute('data-state', 'missed');
  await expect(slots.nth(2)).toHaveAttribute('data-state', 'now');
  await expect(slots.nth(2)).toHaveAttribute('aria-label', 'Slot 3 · 09:36 · current');
  await expect(slots.nth(3)).toHaveAttribute('data-state', 'upcoming');
  await expect(page.locator('#ringProgress')).toHaveAttribute('stroke-dasharray', '100');
  const offset = await page.locator('#ringProgress').evaluate((node) => node.style.strokeDashoffset);
  expect(Number.parseFloat(offset)).toBeGreaterThan(0);
  expect(Number.parseFloat(offset)).toBeLessThan(100);

  await expect(page.locator('#history .iq-empty')).toContainText('No session recorded today');
  await expect(page.locator('#undoBtn')).toBeDisabled();
  await expect(page.locator('#clearBtn')).toBeHidden();
  await expect(page.locator('#chart .iq-barcol')).toHaveCount(7);
  await expect(page.locator('#weekAvg')).toHaveText('average 0.0');
  await expect(page.locator('.iq-panel.glass')).toHaveCount(3);
  const hasBackdrop = await page.locator('#hero').evaluate((node) => {
    const style = getComputedStyle(node);
    return style.backdropFilter || style.webkitBackdropFilter || '';
  });
  expect(hasBackdrop).toContain('blur');

  // Theme via Project Shell: dark/light change the resolved theme and CSS colors.
  await page.locator('.pf-shell__menu-btn').click();
  await page.locator('[data-theme-select]').selectOption('dark');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.body).backgroundColor))
    .toBe('rgb(6, 8, 24)');
  await page.locator('[data-theme-select]').selectOption('light');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.body).backgroundColor))
    .toBe('rgb(232, 237, 255)');

  // Language via Project Shell updates all static and dynamic strings.
  await page.locator('[data-lang-select]').selectOption('it');
  await expect(page.locator('html')).toHaveAttribute('lang', 'it');
  await expect(page.locator('#markBtn')).toContainText('Ho fumato ora');
  await expect(page.locator('#ringState')).toHaveText('ci siamo quasi');
  await expect(page.locator('#ringMeta')).toHaveText('Slot 3 · ±10 min');
  await expect(slots.nth(2)).toHaveAttribute('aria-label', 'Slot 3 · 09:36 · attuale');
  await expect(page.locator('#history .iq-empty')).toContainText('Nessun IQOS registrato oggi');
  await expect(page.locator('#weekAvg')).toHaveText('media 0.0');
  await page.keyboard.press('Escape');

  expect(errors).toEqual([]);
});

test('mark, undo, edit, delete, persistence, clear and all-slots-done guard', async ({ page }) => {
  await openApp(page);

  // Mark the nearest open slot (09:36) six minutes early: inside the 10 min
  // tolerance so it counts as ok (not early).
  await page.locator('#markBtn').click();
  await expect(page.locator('#toastMsg')).toHaveText('Recorded!');
  await expect(page.locator('#toastBtn')).toBeVisible();
  await expect(page.locator('#statToday')).toHaveText('1');
  await expect(page.locator('#statLeft')).toHaveText('19');
  await expect(page.locator('#history .iq-hrow')).toHaveCount(1);
  await expect(page.locator('#history .iq-hrow__time')).toHaveText('09:30');
  await expect(page.locator('#history .iq-hrow__tag')).toHaveText('ok');
  await expect(page.locator('#slots .iq-slot').nth(2)).toHaveAttribute('data-state', 'done');
  await expect(page.locator('#undoBtn')).toBeEnabled();

  let stored = await page.evaluate(() => JSON.parse(localStorage.getItem('pf.iqos.state')));
  expect(stored.entries).toHaveLength(1);
  expect(stored.entries[0].status).toBe('ok');
  expect(stored.entries[0].time).toBe('09:30');

  // Undo from the panel button restores the previous snapshot.
  await page.locator('#undoBtn').click();
  await expect(page.locator('#toastMsg')).toHaveText('Undo done');
  await expect(page.locator('#statToday')).toHaveText('0');
  await expect(page.locator('#history .iq-empty')).toBeVisible();
  await expect(page.locator('#undoBtn')).toBeDisabled();

  // Mark again, then edit its time beyond tolerance so status becomes late.
  await page.locator('#markBtn').click();
  await expect(page.locator('#history .iq-hrow')).toHaveCount(1);
  await page.locator('#history button[data-action="edit"]').click();
  await expect(page.locator('#modalBack')).toBeVisible();
  await expect(page.locator('#modal')).toHaveAttribute('role', 'dialog');
  await expect(page.locator('#modalTitle')).toHaveText('Edit entry');
  await expect(page.locator('#modal .iq-modal__lead')).toContainText('Slot 09:36 · recorded at 09:30');
  await expect(page.locator('#editTime')).toBeFocused();
  await page.locator('#editTime').fill('09:48');
  await page.locator('#modal button[type="submit"]').click();
  await expect(page.locator('#modalBack')).toBeHidden();
  await expect(page.locator('#toastMsg')).toHaveText('Entry updated');
  await expect(page.locator('#history .iq-hrow__time')).toHaveText('09:48');
  await expect(page.locator('#history .iq-hrow__tag')).toHaveText('late');
  stored = await page.evaluate(() => JSON.parse(localStorage.getItem('pf.iqos.state')));
  expect(stored.entries[0].time).toBe('09:48');
  expect(stored.entries[0].status).toBe('late');

  // Reload keeps the entry and the countdown state.
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!window.__iqos);
  await expect(page.locator('#history .iq-hrow__time')).toHaveText('09:48');
  await expect(page.locator('#statToday')).toHaveText('1');
  await expect(page.locator('#history .iq-hrow__tag')).toHaveText('late');

  // Delete from the edit dialog, then undo from the toast.
  await page.locator('#history button[data-action="edit"]').click();
  await page.locator('#modal .iq-btn--danger').click();
  await expect(page.locator('#modalBack')).toBeHidden();
  await expect(page.locator('#toastMsg')).toHaveText('Entry removed');
  await expect(page.locator('#history .iq-empty')).toBeVisible();
  await page.locator('#toastBtn').click();
  await expect(page.locator('#toastMsg')).toHaveText('Undo done');
  await expect(page.locator('#history .iq-hrow')).toHaveCount(1);

  // Clear today with confirmation modal (cancel first, then confirm + undo).
  await page.locator('#clearBtn').click();
  await expect(page.locator('#modalTitle')).toHaveText('Clear history?');
  await page.locator('#modal button', { hasText: 'Cancel' }).click();
  await expect(page.locator('#modalBack')).toBeHidden();
  await expect(page.locator('#history .iq-hrow')).toHaveCount(1);
  await page.locator('#clearBtn').click();
  await page.locator('#modal button', { hasText: 'Clear' }).click();
  await expect(page.locator('#toastMsg')).toHaveText('History cleared');
  await expect(page.locator('#history .iq-empty')).toBeVisible();
  await page.locator('#toastBtn').click();
  await expect(page.locator('#history .iq-hrow')).toHaveCount(1);

  // Configure a single slot that is already in the past; first mark is late, second is blocked.
  await page.locator('#settingsBtn').click();
  await page.locator('#setStart').fill('08:00');
  await page.locator('#setEnd').fill('09:00');
  await page.locator('#setSlots').fill('1');
  await page.locator('#setTol').fill('10');
  await page.locator('#modal button[type="submit"]').click();
  await expect(page.locator('#toastMsg')).toHaveText('Settings saved');
  await expect(page.locator('#slots .iq-slot')).toHaveCount(1);
  await page.locator('#markBtn').click();
  await expect(page.locator('#toastMsg')).toHaveText('Recorded late');
  await expect(page.locator('#history .iq-hrow')).toHaveCount(2);
  await expect(page.locator('#slots .iq-slot').nth(0)).toHaveAttribute('data-state', 'done');
  await page.locator('#markBtn').click();
  await expect(page.locator('#toastMsg')).toHaveText('All today’s slots are already recorded.');
  await expect(page.locator('#history .iq-hrow')).toHaveCount(2);
});

test('settings form, backup export/import validation and XSS safety', async ({ page, context }) => {
  await context.grantPermissions(['notifications']);
  await openApp(page);

  await page.locator('#settingsBtn').click();
  await expect(page.locator('#modalTitle')).toHaveText('Settings');
  await expect(page.locator('#setStart')).toBeFocused();
  await expect(page.locator('#setStart')).toHaveValue('08:00');
  await expect(page.locator('#setEnd')).toHaveValue('00:00');
  await expect(page.locator('#setSlots')).toHaveValue('20');
  await expect(page.locator('#setTol')).toHaveValue('10');
  await expect(page.locator('#setSound')).toBeChecked();
  await expect(page.locator('#setNotify')).not.toBeChecked();
  await expect(page.locator('#modal .iq-modal__hint')).toHaveText(/Permission is requested when you save\.|Notifications are blocked by the browser/);

  await page.locator('#setStart').fill('09:00');
  await page.locator('#setEnd').fill('17:00');
  await page.locator('#setSlots').fill('8');
  await page.locator('#setTol').fill('5');
  await page.locator('label.iq-switch', { hasText: 'Sound' }).click();
  await page.locator('#modal button[type="submit"]').click();
  await expect(page.locator('#modalBack')).toBeHidden();
  await expect(page.locator('#toastMsg')).toHaveText('Settings saved');
  await expect(page.locator('#slotRange')).toHaveText('09:00 – 17:00 · 8 slots');
  await expect(page.locator('#slots .iq-slot')).toHaveCount(8);
  const state = await page.evaluate(() => window.__iqos.getState());
  expect(state.settings).toMatchObject({ start: '09:00', end: '17:00', slots: 8, tolerance: 5, sound: false });

  // Reset defaults only touches the form until saved.
  await page.locator('#settingsBtn').click();
  await page.locator('#modal button', { hasText: 'Reset defaults' }).click();
  await expect(page.locator('#setStart')).toHaveValue('08:00');
  await expect(page.locator('#setSlots')).toHaveValue('20');
  await page.locator('#modal button', { hasText: 'Cancel' }).click();
  await expect(page.locator('#slotRange')).toHaveText('09:00 – 17:00 · 8 slots');

  // Export JSON with a clean filename.
  await page.locator('#settingsBtn').click();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.locator('#modal button', { hasText: 'Export JSON' }).click()
  ]);
  expect(download.suggestedFilename()).toBe('iqos-timer-backup-2026-12-29.json');
  const exported = JSON.parse(fs.readFileSync(await download.path(), 'utf8'));
  expect(exported.app).toBe('iqos-timer');
  expect(exported.settings).toMatchObject({ start: '09:00', end: '17:00', slots: 8, tolerance: 5, sound: false });
  expect(Array.isArray(exported.entries)).toBe(true);
  await expect(page.locator('#toastMsg')).toHaveText('Backup exported');

  // Import a backup with a hostile id: must render as text, never execute markup.
  const times = await page.evaluate(() => ({
    ts: new Date(2026, 11, 29, 9, 5, 0).toISOString(),
    slotTs: new Date(2026, 11, 29, 9, 0, 0).toISOString()
  }));
  const backup = {
    app: 'iqos-timer',
    version: 1,
    settings: { start: '08:00', end: '12:00', slots: 4, tolerance: 10, sound: true, notify: false },
    entries: [{
      id: '<img src=x onerror="window.__xss=1">',
      ts: times.ts,
      slotTs: times.slotTs,
      time: '09:05',
      status: 'ok'
    }]
  };
  await page.setInputFiles('#importInput', {
    name: 'backup.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(backup))
  });
  await expect(page.locator('#modalBack')).toBeHidden();
  await expect(page.locator('#toastMsg')).toHaveText('Backup imported');
  await expect(page.locator('#slotRange')).toHaveText('08:00 – 12:00 · 4 slots');
  await expect(page.locator('#history .iq-hrow')).toHaveCount(1);
  await expect(page.locator('#history .iq-hrow__time')).toHaveText('09:05');
  await expect(page.locator('#history .iq-hrow__tag')).toHaveText('ok');
  await expect(page.locator('#history img')).toHaveCount(0);
  expect(await page.evaluate(() => window.__xss)).toBeUndefined();
  await expect(page.locator('#statToday')).toHaveText('1');

  // Undo the import restores settings and entries.
  await page.locator('#toastBtn').click();
  await expect(page.locator('#toastMsg')).toHaveText('Undo done');
  await expect(page.locator('#slotRange')).toHaveText('09:00 – 17:00 · 8 slots');
  await expect(page.locator('#history .iq-empty')).toBeVisible();

  // Invalid JSON and empty backups are rejected without touching state.
  await page.setInputFiles('#importInput', {
    name: 'broken.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{nope')
  });
  await expect(page.locator('#toastMsg')).toHaveText('Invalid backup file.');
  await expect(page.locator('#slotRange')).toHaveText('09:00 – 17:00 · 8 slots');
  await page.setInputFiles('#importInput', {
    name: 'empty.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ app: 'iqos-timer', settings: { start: '08:00' }, entries: [] }))
  });
  await expect(page.locator('#toastMsg')).toHaveText('No valid entries in this backup.');
  await expect(page.locator('#history .iq-empty')).toBeVisible();
});

test('notifications: denied flow, permission request, due notification and persisted dedupe', async ({ page }) => {
  await openApp(page, { notificationStub: true });

  // First attempt: permission denied, settings stay off and the UI explains why.
  await page.locator('#settingsBtn').click();
  await page.locator('label.iq-switch', { hasText: 'Notifications' }).click();
  await expect(page.locator('#setNotify')).toBeChecked();
  await page.locator('#modal button[type="submit"]').click();
  await expect(page.locator('#toastMsg')).toHaveText('Notifications are blocked by the browser. Enable them in site settings.');
  let state = await page.evaluate(() => window.__iqos.getState());
  expect(state.settings.notify).toBe(false);
  await expect(page.locator('#toastBtn')).toBeHidden();

  // Simulate unblocking the site, then grant permission on the second attempt.
  await page.evaluate(() => localStorage.setItem('__fakeNotifPerm', 'default'));
  await page.locator('#settingsBtn').click();
  await expect(page.locator('#setNotify')).not.toBeChecked();
  await page.locator('label.iq-switch', { hasText: 'Notifications' }).click();
  await expect(page.locator('#setNotify')).toBeChecked();
  await page.locator('#modal button[type="submit"]').click();
  await expect(page.locator('#modalBack')).toBeHidden();
  await expect(page.locator('#toastMsg')).toHaveText('Settings saved');
  state = await page.evaluate(() => window.__iqos.getState());
  expect(state.settings.notify).toBe(true);

  // Nothing fires before the slot time; at 09:36 the notification is created once.
  expect(await page.evaluate(() => window.__notifications.length)).toBe(0);
  await page.clock.fastForward(6 * 60 * 1000 + 1500);
  await expect.poll(() => page.evaluate(() => window.__notifications.length)).toBe(1);
  const notification = await page.evaluate(() => window.__notifications[0]);
  expect(notification.title).toBe('IQOS Timer');
  expect(notification.options.body).toBe('It’s time for your slot!');
  expect(notification.options.icon).toBe('./icons/icon-192.png');
  expect(notification.options.tag).toBe('iqos-slot');
  state = await page.evaluate(() => window.__iqos.getState());
  expect(state.lastNotifiedSlot).not.toBe('');
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('pf.iqos.state')));
  expect(stored.lastNotifiedSlot).toBe(state.lastNotifiedSlot);

  // Same slot after reload: dedupe is persistent, so no duplicate notification.
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!window.__iqos);
  await page.clock.fastForward(2500);
  await expect.poll(() => page.evaluate(() => window.__notifications.length)).toBe(0);
});

test('keyboard, modal focus trap, safe targets and no overflow', async ({ page }, testInfo) => {
  await openApp(page);

  // Space records a session when focus is not in a form control.
  await page.evaluate(() => { if (document.activeElement) document.activeElement.blur(); });
  await page.keyboard.press('Space');
  await expect(page.locator('#statToday')).toHaveText('1');

  await page.locator('#settingsBtn').click();
  await expect(page.locator('#modalBack')).toBeVisible();
  await expect(page.locator('#setStart')).toBeFocused();

  // Space inside a form field must not record another entry.
  await page.locator('#setSlots').focus();
  await page.keyboard.press('Space');
  await expect(page.locator('#statToday')).toHaveText('1');

  // Focus trap wraps from the last focusable element to the first.
  await page.locator('#modal button[type="submit"]').focus();
  await page.keyboard.press('Tab');
  await expect(page.locator('.iq-modal__close')).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(page.locator('#modal button[type="submit"]')).toBeFocused();

  // Escape closes and returns focus to the trigger.
  await page.keyboard.press('Escape');
  await expect(page.locator('#modalBack')).toBeHidden();
  await expect(page.locator('#settingsBtn')).toBeFocused();

  // Backdrop click closes too.
  await page.locator('#settingsBtn').click();
  await expect(page.locator('#modalBack')).toBeVisible();
  await page.locator('#modalBack').click({ position: { x: 2, y: 2 } });
  await expect(page.locator('#modalBack')).toBeHidden();

  // Touch targets and layout bounds, including the settings dialog on mobile.
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(1);

  await page.locator('#settingsBtn').click();
  if (isMobile(testInfo)) {
    const fontSizes = await page.evaluate(() => ['setStart', 'setEnd', 'setSlots', 'setTol'].map((id) => {
      return Number.parseFloat(getComputedStyle(document.getElementById(id)).fontSize);
    }));
    for (const size of fontSizes) expect(size).toBeGreaterThanOrEqual(16);
  }
  await page.keyboard.press('Escape');

  const sizes = await page.evaluate(() => {
    const ids = ['settingsBtn', 'markBtn', 'undoBtn', 'clearBtn'];
    const out = {};
    for (const id of ids) {
      const rect = document.getElementById(id).getBoundingClientRect();
      out[id] = { width: rect.width, height: rect.height };
    }
    const rowButtons = [...document.querySelectorAll('#history .iq-rowbtn')].map((node) => {
      const rect = node.getBoundingClientRect();
      return { width: rect.width, height: rect.height };
    });
    return { ...out, rowButtons };
  });
  for (const id of ['settingsBtn', 'markBtn', 'undoBtn', 'clearBtn']) {
    expect(sizes[id].height, id).toBeGreaterThanOrEqual(44);
    if (id === 'settingsBtn') expect(sizes[id].width, id).toBeGreaterThanOrEqual(44);
  }
  expect(sizes.rowButtons.length).toBeGreaterThan(0);
  for (const rect of sizes.rowButtons) {
    expect(rect.width).toBeGreaterThanOrEqual(44);
    expect(rect.height).toBeGreaterThanOrEqual(44);
  }
});

test('offline: service worker precaches shell, modules and shared assets', async ({ page, context }) => {
  await page.goto(`${APP}index.html`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!window.__iqos);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 15000 });

  const cached = await page.evaluate(async () => {
    const keys = await caches.keys();
    let count = 0;
    for (const key of keys) {
      if (!key.startsWith('iqos-timer--')) continue;
      const cache = await caches.open(key);
      count = Math.max(count, (await cache.keys()).length);
    }
    return count;
  });
  expect(cached).toBeGreaterThanOrEqual(17);

  await context.setOffline(true);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!window.__iqos, null, { timeout: 15000 });
  await expect(page.locator('h1')).toHaveText('IQOS Timer');
  await expect(page.locator('#markBtn')).toBeVisible();
  await page.locator('#markBtn').click();
  await expect(page.locator('#history .iq-hrow')).toHaveCount(1);
  const cssResponse = await page.evaluate(async () => {
    const res = await fetch('./css/app.css');
    return { ok: res.ok, size: (await res.text()).length };
  });
  expect(cssResponse.ok).toBe(true);
  expect(cssResponse.size).toBeGreaterThan(1000);
  await context.setOffline(false);
});
