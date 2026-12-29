import { expect, test } from '@playwright/test';

const APP = '/projects/hourly-wellness-widget/';

test.describe('Hourly Wellness liquid glass', () => {
  test.describe.configure({ mode: 'serial' });

  test('first load is usable, non-blocking and free of microphone prompts', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(APP);
    await expect(page.locator('h1')).toHaveText('One minute to reset.');
    await expect(page.locator('#start-break')).toBeEnabled();
    await expect(page.locator('#start-break')).toContainText('Start 60s break');
    await expect(page.locator('#perm-screen')).toHaveCount(0);
    await expect(page.locator('#hero-countdown')).toContainText('Next break in');
    await expect(page.locator('#hero-streak')).toHaveText('0');
    await expect(page.locator('#tabs [role="tab"]')).toHaveCount(3);
    await expect(page.locator('#tab-home')).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('#focusOverlay')).toBeHidden();
    await expect(page.locator('#home-orb')).toBeVisible();
    await expect(page.locator('#reminder-card')).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('reminder prompt can be dismissed and stays dismissed after reload', async ({ page }) => {
    await page.goto(APP);
    await expect(page.locator('#reminder-card')).toBeVisible();
    await page.click('#dismiss-reminders');
    await expect(page.locator('#reminder-card')).toBeHidden();
    await page.reload();
    await expect(page.locator('#reminder-card')).toBeHidden();
    await expect(page.locator('#start-break')).toBeEnabled();
  });

  test('60s session: inhale 4s, exhale 6s, pause, completion, streak and weekly stats', async ({ page }) => {
    await page.clock.install({ time: new Date('2026-12-28T10:25:30') });
    await page.clock.pauseAt(new Date('2026-12-28T10:25:30'));
    await page.goto(APP);
    await expect(page.locator('#hero-countdown')).toHaveText('Next break in 34m 30s');
    await expect(page.locator('#home-countdown-chip')).toHaveText('Next 34m 30s');

    await page.click('#start-break');
    await expect(page.locator('#focusOverlay')).toHaveClass(/on/);
    await expect(page.locator('#focus-phase')).toHaveText('Inhale');
    await expect(page.locator('#focus-phase-time')).toHaveText('4s');
    await expect(page.locator('#focus-remaining')).toHaveText('01:00 left');
    await expect(page.locator('#focus-cycle')).toHaveText('Cycle 1/6');
    await expect(page.locator('#focus-orb')).toHaveAttribute('aria-valuenow', '60');

    await page.clock.fastForward(4100);
    await expect(page.locator('#focus-phase')).toHaveText('Exhale');
    await expect(page.locator('#focus-phase-time')).toHaveText('6s');
    await expect(page.locator('#focus-remaining')).toHaveText('00:56 left');

    // Pause: the timer and the orb freeze until Resume.
    await page.click('#focus-pause');
    await expect(page.locator('#focus-pause-label')).toHaveText('Resume');
    await expect(page.locator('#focus-cycle')).toHaveText('Paused — take your time');
    const frozen = await page.locator('#focus-remaining').textContent();
    await page.clock.fastForward(5000);
    await expect(page.locator('#focus-remaining')).toHaveText(frozen);
    await page.click('#focus-pause');
    await expect(page.locator('#focus-pause-label')).toHaveText('Pause');

    await page.clock.fastForward(56000);
    await expect(page.locator('#completeModal')).toHaveClass(/on/);
    await expect(page.locator('#complete-title')).toHaveText('Beautiful breath');
    await expect(page.locator('#complete-text')).toContainText('day streak is now 1');
    await expect(page.locator('#complete-total')).toHaveText('Total breaks: 1');
    await expect(page.locator('#focusOverlay')).toBeHidden();

    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('hww_stats')));
    expect(stored.totalBreaks).toBe(1);
    expect(stored.log['2026-12-28']).toBe(1);

    await page.click('#complete-done');
    await expect(page.locator('#completeModal')).toBeHidden();
    await expect(page.locator('#today-breaks')).toHaveText('1');
    await expect(page.locator('#home-streak')).toHaveText('1');
    await expect(page.locator('#hero-streak')).toHaveText('1');

    await page.click('#tab-stats');
    await expect(page.locator('#stat-streak')).toHaveText('1');
    await expect(page.locator('#stat-total-breaks')).toHaveText('1');
    await expect(page.locator('#stat-minutes')).toHaveText('1 min');
    await expect(page.locator('#week-grid .hw-day')).toHaveCount(7);
    await expect(page.locator('#week-grid .hw-day.has-breaks')).toHaveCount(1);
    await expect(page.locator('#week-grid .hw-day.is-today .hw-day__dot')).toHaveText('1');
    await expect(page.locator('#week-summary')).toHaveText('1 active days · 1 breaks');
    await expect(page.locator('#week-empty')).toBeHidden();

    // Reload keeps the data and the countdown recalculates from the clock.
    await page.reload();
    await expect(page.locator('#today-breaks')).toHaveText('1');
    await expect(page.locator('#home-streak')).toHaveText('1');
    await page.click('#tab-stats');
    await expect(page.locator('#stat-total-breaks')).toHaveText('1');
  });

  test('ending early does not change stats; frequency updates the countdown', async ({ page }) => {
    await page.clock.install({ time: new Date('2026-12-28T10:25:30') });
    await page.clock.pauseAt(new Date('2026-12-28T10:25:30'));
    await page.goto(APP);
    await page.click('#start-break');
    await page.clock.fastForward(3000);
    await page.click('#focus-end');
    await expect(page.locator('#focusOverlay')).toBeHidden();
    await expect(page.locator('#toasts')).toContainText('Session ended early — streak unchanged');
    await expect(page.locator('#today-breaks')).toHaveText('0');
    await expect(page.locator('#home-streak')).toHaveText('0');

    await page.click('#tab-settings');
    await expect(page.locator('#notification-status')).toHaveText('Not enabled');
    const frequency = (label) => page.locator('#frequency-control label').filter({ hasText: label });
    await frequency('Every 2 hours').click();
    await expect(page.locator('#hero-countdown')).toContainText('1h 34m');
    await frequency('Every 3 hours').click();
    await expect(page.locator('#hero-countdown')).toContainText('1h 34m');
    await frequency('Off').click();
    await expect(page.locator('#hero-countdown')).toHaveText('Reminders off');
    await frequency('Every hour').click();
    await expect(page.locator('#hero-countdown')).toContainText('Next break in 34m');

    await page.locator('.hw-switch-row').click();
    await expect(page.locator('#sound-toggle')).not.toBeChecked();
    await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('hww_settings')).sound)).toBe(false);
    await page.reload();
    await page.click('#tab-settings');
    await expect(page.locator('#sound-toggle')).not.toBeChecked();
    await expect(page.locator('input[name="frequency"][value="1h"]')).toBeChecked();
  });

  test('reminders can be enabled, tested and reset stats asks for confirmation', async ({ page, context }) => {
    await context.grantPermissions(['notifications'], { origin: 'http://127.0.0.1:4173' });
    await page.addInitScript(() => {
      try {
        const proto = window.ServiceWorkerRegistration && window.ServiceWorkerRegistration.prototype;
        if (proto) proto.showNotification = function (title, options) {
          (window.__shownNotifications ||= []).push({ title, options });
          return Promise.resolve();
        };
      } catch (e) {}
    });
    await page.goto(APP);
    await expect(page.locator('#reminder-card')).toBeHidden();
    await expect.poll(() => page.evaluate(() => typeof Notification !== 'undefined' && Notification.permission)).toBe('granted');

    await page.click('#tab-settings');
    await expect(page.locator('#notification-status')).toHaveText('Enabled');
    await expect(page.locator('#notifications-enable')).toBeHidden();
    await expect(page.locator('#notifications-test')).toBeVisible();
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.click('#notifications-test');
    await expect(page.locator('#toasts')).toContainText('Test notification sent');
    const shown = await page.evaluate(() => window.__shownNotifications || []);
    expect(shown.length).toBeGreaterThanOrEqual(1);
    expect(shown[0].options.tag).toBe('hourly-wellness-test');

    // Seed real history, then reset it from the stats panel.
    await page.evaluate(() => {
      localStorage.setItem('hww_stats', JSON.stringify({
        log: { '2026-12-27': 1, '2026-12-28': 2 },
        totalBreaks: 3,
        lastBreak: new Date().toISOString()
      }));
    });
    await page.reload();
    await page.click('#tab-stats');
    await expect(page.locator('#stat-total-breaks')).toHaveText('3');
    await expect(page.locator('#week-grid .hw-day.has-breaks')).toHaveCount(2);
    await page.click('#reset-stats');
    await expect(page.locator('#resetModal')).toHaveClass(/on/);
    await page.click('#reset-cancel');
    await expect(page.locator('#stat-total-breaks')).toHaveText('3');
    await page.click('#reset-stats');
    await page.click('#reset-confirm');
    await expect(page.locator('#resetModal')).toBeHidden();
    await expect(page.locator('#stat-total-breaks')).toHaveText('0');
    await expect(page.locator('#stat-streak')).toHaveText('0');
    await expect(page.locator('#week-summary')).toHaveText('0 active days · 0 breaks');
    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('hww_stats')));
    expect(stored.totalBreaks).toBe(0);
    expect(stored.log).toEqual({});
  });

  test('theme and language follow the Project Shell; Italian copy is complete', async ({ page }) => {
    await page.goto(APP);
    await page.click('.pf-shell__menu-btn');
    await page.selectOption('[data-theme-select]', 'light');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await page.selectOption('[data-lang-select]', 'it');
    await expect(page.locator('h1')).toHaveText('Un minuto per ricominciare.');
    await expect(page.locator('#start-break')).toContainText('Inizia pausa 60s');
    await expect(page.locator('#tab-stats')).toContainText('Statistiche');
    await expect(page.locator('#hero-countdown')).toContainText('Prossima pausa tra');
    await expect(page.locator('#reminder-card')).toContainText('Promemoria gentili ogni ora');
    await page.click('#tab-settings');
    await expect(page.locator('#frequency-control')).toContainText('Ogni 2 ore');
    await expect(page.locator('#sound-toggle')).toBeChecked();
    await page.click('.pf-shell__menu-btn');
    await page.selectOption('[data-lang-select]', 'en');
    await expect(page.locator('h1')).toHaveText('One minute to reset.');
  });

  test('tabs, keyboard navigation, focus trap and Escape work', async ({ page }) => {
    await page.goto(APP);
    await page.locator('#tab-home').focus();
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('#tab-stats')).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('#panel-stats')).toBeVisible();
    await page.keyboard.press('End');
    await expect(page.locator('#tab-settings')).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('Home');
    await expect(page.locator('#tab-home')).toHaveAttribute('aria-selected', 'true');

    await page.click('#start-break');
    await expect(page.locator('#focusOverlay')).toHaveClass(/on/);
    await expect.poll(() => page.evaluate(() => !!document.activeElement?.closest('#focusOverlay'))).toBe(true);
    for (let i = 0; i < 6; i += 1) {
      await page.keyboard.press('Tab');
      expect(await page.evaluate(() => !!document.activeElement?.closest('#focusOverlay'))).toBe(true);
    }
    await page.keyboard.press('Escape');
    await expect(page.locator('#focusOverlay')).toBeHidden();
    expect(await page.evaluate(() => document.activeElement?.id)).toBe('start-break');
  });

  test('install banner can be dismissed and stays hidden', async ({ page }) => {
    await page.goto(APP);
    await page.evaluate(() => {
      const event = new Event('beforeinstallprompt');
      event.prompt = () => {};
      event.userChoice = Promise.resolve({ outcome: 'dismissed' });
      window.dispatchEvent(event);
    });
    await expect(page.locator('#install-banner')).toBeVisible();
    await page.click('#install-dismiss');
    await expect(page.locator('#install-banner')).toBeHidden();
    await page.reload();
    await page.evaluate(() => {
      const event = new Event('beforeinstallprompt');
      event.prompt = () => {};
      event.userChoice = Promise.resolve({ outcome: 'dismissed' });
      window.dispatchEvent(event);
    });
    await expect(page.locator('#install-banner')).toBeHidden();
  });

  test('mobile layout: no overflow, thumb targets, widget first and readable orb', async ({ browser }) => {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'en-US'
    });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(APP);
    await expect(page.locator('#start-break')).toBeVisible();
    const metrics = await page.evaluate(() => {
      const rect = (sel) => { const r = document.querySelector(sel).getBoundingClientRect(); return { top: r.top + scrollY, h: r.height, w: r.width, left: r.left, right: r.right }; };
      return {
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
        widgetTop: rect('.hw-widget').top,
        sideTop: rect('.hw-side').top,
        start: rect('#start-break'),
        tab: rect('.hw-tab'),
        orb: rect('#home-orb'),
        blobAnim: getComputedStyle(document.querySelector('.hw-ambient__blob')).animationName
      };
    });
    expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.innerWidth + 1);
    expect(metrics.widgetTop).toBeLessThan(metrics.sideTop);
    expect(metrics.start.h).toBeGreaterThanOrEqual(44);
    expect(metrics.tab.h).toBeGreaterThanOrEqual(44);
    expect(metrics.start.left).toBeGreaterThanOrEqual(0);
    expect(metrics.start.right).toBeLessThanOrEqual(metrics.innerWidth + 1);
    expect(metrics.orb.w).toBeGreaterThan(160);
    expect(metrics.blobAnim).toBe('none');

    await page.click('#start-break');
    await expect(page.locator('#focusOverlay')).toHaveClass(/on/);
    const overlay = await page.evaluate(() => {
      const card = document.querySelector('#focusOverlay .hw-focus__card').getBoundingClientRect();
      const pause = document.querySelector('#focus-pause').getBoundingClientRect();
      return { left: card.left, right: card.right, top: card.top, bottom: card.bottom, innerWidth, innerHeight, pauseH: pause.height };
    });
    expect(overlay.left).toBeGreaterThanOrEqual(0);
    expect(overlay.right).toBeLessThanOrEqual(overlay.innerWidth + 1);
    expect(overlay.top).toBeGreaterThanOrEqual(0);
    expect(overlay.bottom).toBeLessThanOrEqual(overlay.innerHeight + 1);
    expect(overlay.pauseH).toBeGreaterThanOrEqual(44);
    await page.keyboard.press('Escape');

    for (const tab of ['stats', 'settings']) {
      await page.click(`#tab-${tab}`);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
    }
    expect(errors).toEqual([]);
    await context.close();
  });

  test('PWA shell, modules and icons are cached for offline use', async ({ page, context }) => {
    await page.goto(APP);
    const state = await page.evaluate(async () => {
      const registration = await navigator.serviceWorker.ready;
      return { scope: registration.scope, keys: await caches.keys() };
    });
    expect(state.scope).toContain('/projects/hourly-wellness-widget/');
    expect(state.keys.some((key) => key.startsWith('hourly-wellness-widget--'))).toBe(true);
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await context.setOffline(true);
    try {
      await page.reload({ waitUntil: 'domcontentloaded' });
      await expect(page.locator('h1')).toHaveText('One minute to reset.');
      await expect(page.locator('#start-break')).toBeEnabled();
      await page.click('#start-break');
      await expect(page.locator('#focusOverlay')).toHaveClass(/on/);
      await page.keyboard.press('Escape');
      await expect(page.locator('#focusOverlay')).toBeHidden();
    } finally {
      await context.setOffline(false);
    }
  });
});
