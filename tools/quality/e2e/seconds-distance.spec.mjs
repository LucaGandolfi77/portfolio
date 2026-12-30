import { expect, test } from '@playwright/test';

const APP = '/projects/seconds-distance/';
const START = new Date(2026, 11, 29, 9, 30, 0);

test.describe.configure({ mode: 'serial' });

async function openApp(page, options = {}) {
  const time = options.time || START;
  await page.addInitScript(() => {
    try { localStorage.setItem('pf.lang', 'en'); } catch (err) { /* ignore */ }
  });
  if (!options.realClock) {
    await page.clock.install({ time: new Date(time.getTime() - 10000) });
    await page.clock.pauseAt(time);
  }
  await page.goto(`${APP}index.html`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!window.__secondsDistance);
}

function isMobile(testInfo) {
  return testInfo.project.name.includes('mobile');
}

test('shell, liquid glass hero, default live countdown, theme and language sync', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await openApp(page);

  await expect(page.locator('.pf-shell__title')).toHaveText('Seconds Distance');
  await expect(page.locator('h1')).toHaveText('Seconds Distance');
  await expect(page.locator('#signTxt')).toHaveText('Countdown');
  await expect(page.locator('#bigVal')).toHaveText('259,200');
  await expect(page.locator('#unitTxt')).toHaveText('seconds');
  await expect(page.locator('#equivTxt')).toHaveText('3 days');
  await expect(page.locator('#app')).toHaveAttribute('data-state', 'live');
  await expect(page.locator('#liveBtn')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#startDt')).toHaveValue('2026-12-29T09:30');
  await expect(page.locator('#endDt')).toHaveValue('2027-01-01T09:30');
  expect(await page.locator('#startDt').evaluate((node) => node.readOnly)).toBe(true);
  await expect(page.locator('#whenTxt')).toContainText('Now');
  await expect(page.locator('#whenTxt')).toContainText('2027');
  await expect(page.locator('#whenTxt')).toContainText('09:30');

  const units = page.locator('#unitSeg button[data-unit]');
  await expect(units).toHaveCount(5);
  await expect(page.locator('#unitSeg button[data-unit="seconds"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#unitSeg button[data-unit="weeks"]')).toHaveAttribute('aria-pressed', 'false');

  await expect(page.locator('#brkRows .sd-row')).toHaveCount(6);
  await expect(page.locator('#brkRows .sd-row').nth(2).locator('.sd-row__num')).toHaveText('3');
  await expect(page.locator('#planetRows .sd-row')).toHaveCount(9);
  await expect(page.locator('#funRows .sd-row')).toHaveCount(5);
  await expect(page.locator('#funRows .sd-row').nth(0).locator('.sd-row__num')).toHaveText('3');
  await expect(page.locator('#planetNote')).toContainText('Mars');
  await expect(page.locator('#planetNote')).toContainText('686.98');
  await expect(page.locator('#planetNote')).toContainText('90,560');
  await expect(page.locator('.sd-panel.glass')).toHaveCount(4);
  const backdrop = await page.locator('#hero').evaluate((node) => {
    const style = getComputedStyle(node);
    return style.backdropFilter || style.webkitBackdropFilter || '';
  });
  expect(backdrop).toContain('blur');

  // Theme via Project Shell.
  await page.locator('.pf-shell__menu-btn').click();
  await page.locator('[data-theme-select]').selectOption('dark');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.body).backgroundColor))
    .toBe('rgb(6, 8, 24)');
  await page.locator('[data-theme-select]').selectOption('light');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.body).backgroundColor))
    .toBe('rgb(232, 237, 255)');

  // Language via Project Shell updates static and dynamic content (IT formatting).
  await page.locator('[data-lang-select]').selectOption('it');
  await expect(page.locator('html')).toHaveAttribute('lang', 'it');
  await expect(page.locator('#bigVal')).toHaveText('259.200');
  await expect(page.locator('#unitTxt')).toHaveText('secondi');
  await expect(page.locator('#equivTxt')).toHaveText('3 giorni');
  await expect(page.locator('#liveBtn')).toContainText('Live da adesso');
  await expect(page.locator('#brkRows .sd-row').nth(2).locator('.sd-row__label')).toContainText('Giorni');
  await expect(page.locator('#planetRows .sd-row').nth(0).locator('.sd-row__label')).toContainText('Mercurio');
  await expect(page.locator('#funRows .sd-row').nth(0).locator('.sd-row__label')).toContainText('Albe e tramonti');
  await expect(page.locator('#planetNote')).toContainText('Marte');
  await expect(page.locator('#planetNote')).toContainText('686,98');
  await expect(page.locator('#planetNote')).toContainText('90.560');
  await expect(page.locator('button[data-end="ny"]')).toHaveText('Capodanno');
  await expect(page.locator('#unitSeg button[data-unit="weeks"] small')).toHaveText('sett');
  await expect(page.locator('#whenTxt')).toContainText('Ora');
  await page.keyboard.press('Escape');

  expect(errors).toEqual([]);
});

test('live countdown ticks, live off snapshot, range editing and unit switching', async ({ page }) => {
  await openApp(page);

  // Jump two seconds ahead: hero and live breakdown both update.
  await page.clock.fastForward(2000);
  await expect(page.locator('#bigVal')).toHaveText('259,198');
  await expect(page.locator('#brkRows .sd-row').nth(2).locator('.sd-row__num')).toHaveText('2');
  await expect(page.locator('#brkRows .sd-row').nth(3).locator('.sd-row__num')).toHaveText('23');
  await expect(page.locator('#brkRows .sd-row').nth(4).locator('.sd-row__num')).toHaveText('59');
  await expect(page.locator('#brkRows .sd-row').nth(5).locator('.sd-row__num')).toHaveText('58');

  // Turning live off snapshots the current minute as start (consistent input value).
  await page.locator('#liveBtn').click();
  await expect(page.locator('#toastMsg')).toHaveText('Live off — editing the start moment');
  await expect(page.locator('#liveBtn')).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('#startDt')).toHaveValue('2026-12-29T09:30');
  expect(await page.locator('#startDt').evaluate((node) => node.readOnly)).toBe(false);
  await expect(page.locator('#signTxt')).toHaveText('Time between');
  await expect(page.locator('#bigVal')).toHaveText('259,200');
  await expect(page.locator('#brkRows .sd-row').nth(2).locator('.sd-row__num')).toHaveText('3');
  await expect(page.locator('#brkRows .sd-row').nth(5).locator('.sd-row__num')).toHaveText('0');
  await expect(page.locator('#whenTxt')).toContainText('→');

  // Editing the start field recalculates the range.
  await page.locator('#startDt').fill('2026-12-29T09:00');
  await expect(page.locator('#bigVal')).toHaveText('261,000');
  await expect(page.locator('#brkRows .sd-row').nth(4).locator('.sd-row__num')).toHaveText('30');
  await page.locator('#endDt').fill('2026-12-29T10:00');
  await expect(page.locator('#bigVal')).toHaveText('3,600');
  await expect(page.locator('#equivTxt')).toHaveText('3,600 seconds');

  // End before start shows the past state with an absolute distance.
  await page.locator('#startDt').fill('2026-12-29T10:00');
  await page.locator('#endDt').fill('2026-12-29T09:00');
  await expect(page.locator('#signTxt')).toHaveText('In the past');
  await expect(page.locator('#app')).toHaveAttribute('data-state', 'past');
  await expect(page.locator('#bigVal')).toHaveText('3,600');

  // Unit segmented control: conversions and singular/plural labels.
  await page.locator('#unitSeg button[data-unit="minutes"]').click();
  await expect(page.locator('#bigVal')).toHaveText('60');
  await expect(page.locator('#unitTxt')).toHaveText('minutes');
  await page.locator('#unitSeg button[data-unit="hours"]').click();
  await expect(page.locator('#bigVal')).toHaveText('1');
  await expect(page.locator('#unitTxt')).toHaveText('hour');
  await page.locator('#unitSeg button[data-unit="days"]').click();
  await expect(page.locator('#bigVal')).toHaveText('0.042');
  await expect(page.locator('#unitTxt')).toHaveText('days');
  await page.locator('#unitSeg button[data-unit="weeks"]').click();
  await expect(page.locator('#bigVal')).toHaveText('0.006');
  await expect(page.locator('#unitTxt')).toHaveText('weeks');
  await expect(page.locator('#bigVal')).not.toContainText('e');
  await page.locator('#unitSeg button[data-unit="seconds"]').click();
  await expect(page.locator('#bigVal')).toHaveText('3,600');
  await expect(page.locator('#unitTxt')).toHaveText('seconds');
});

test('presets (calendar arithmetic, seconds precision), New Year, swap and live target', async ({ page }) => {
  await openApp(page);

  await page.locator('button[data-start="-1d"]').click();
  await expect(page.locator('#liveBtn')).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('#startDt')).toHaveValue('2026-12-28T09:30');
  await expect(page.locator('#bigVal')).toHaveText('345,600');
  await expect(page.locator('#brkRows .sd-row').nth(2).locator('.sd-row__num')).toHaveText('4');
  await expect(page.locator('#signTxt')).toHaveText('Time between');

  await page.locator('button[data-start="-1w"]').click();
  await expect(page.locator('#startDt')).toHaveValue('2026-12-22T09:30');
  await expect(page.locator('#bigVal')).toHaveText('864,000');

  await page.locator('button[data-start="-1y"]').click();
  await expect(page.locator('#startDt')).toHaveValue('2025-12-29T09:30');

  await page.locator('button[data-start="-10y"]').click();
  await expect(page.locator('#startDt')).toHaveValue('2016-12-29T09:30');
  await expect(page.locator('#brkRows .sd-row').nth(0).locator('.sd-row__num')).toHaveText('10');

  await page.locator('button[data-start="-1h"]').click();
  await expect(page.locator('#startDt')).toHaveValue('2026-12-29T08:30');
  await expect(page.locator('#bigVal')).toHaveText('262,800');

  // End presets keep second precision even though the input shows minutes.
  await page.locator('button[data-end="10"]').click();
  await expect(page.locator('#bigVal')).toHaveText('10');
  await expect(page.locator('#unitTxt')).toHaveText('seconds');
  await expect(page.locator('#endDt')).toHaveValue('2026-12-29T08:30');
  await expect(page.locator('#whenTxt')).toContainText('08:30:10');

  await page.locator('button[data-end="60"]').click();
  await expect(page.locator('#bigVal')).toHaveText('60');
  await expect(page.locator('#endDt')).toHaveValue('2026-12-29T08:31');
  await page.locator('#unitSeg button[data-unit="minutes"]').click();
  await expect(page.locator('#bigVal')).toHaveText('1');
  await expect(page.locator('#unitTxt')).toHaveText('minute');
  await page.locator('#unitSeg button[data-unit="hours"]').click();
  await expect(page.locator('#bigVal')).toHaveText('0.017');
  await page.locator('#unitSeg button[data-unit="weeks"]').click();
  await expect(page.locator('#bigVal')).toHaveText('0.000099');
  await expect(page.locator('#unitTxt')).toHaveText('weeks');
  await page.locator('#unitSeg button[data-unit="seconds"]').click();
  await expect(page.locator('#bigVal')).toHaveText('60');

  await page.locator('button[data-end="604800"]').click();
  await expect(page.locator('#endDt')).toHaveValue('2027-01-05T08:30');
  await page.locator('button[data-end="ny"]').click();
  await expect(page.locator('#endDt')).toHaveValue('2027-01-01T00:00');
  await expect(page.locator('#toastMsg')).toHaveText('Countdown to 2027');

  // Swap flips the moments and marks the result as in the past.
  await page.locator('#swapBtn').click();
  await expect(page.locator('#toastMsg')).toHaveText('Moments swapped');
  await expect(page.locator('#startDt')).toHaveValue('2027-01-01T00:00');
  await expect(page.locator('#endDt')).toHaveValue('2026-12-29T08:30');
  await expect(page.locator('#signTxt')).toHaveText('In the past');

  // Live on keeps the past target (Target passed), then a preset rebases from now.
  await page.locator('#liveBtn').click();
  await expect(page.locator('#toastMsg')).toHaveText('Live countdown from now');
  await expect(page.locator('#liveBtn')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#signTxt')).toHaveText('Target passed');
  await expect(page.locator('#startDt')).toHaveValue('2026-12-29T09:30');
  await page.locator('button[data-end="86400"]').click();
  await expect(page.locator('#endDt')).toHaveValue('2026-12-30T09:30');
  await expect(page.locator('#signTxt')).toHaveText('Countdown');
  await expect(page.locator('#bigVal')).toHaveText('86,400');
});

test('persistence across reload, keyboard swap, accessibility and layout bounds', async ({ page }, testInfo) => {
  await openApp(page);

  // Live state + unit persist across reload.
  await page.locator('#endDt').fill('2027-01-01T10:00');
  await expect(page.locator('#bigVal')).toHaveText('261,000');
  await page.locator('#unitSeg button[data-unit="hours"]').click();
  await expect(page.locator('#bigVal')).toHaveText('72.5');
  await expect(page.locator('#unitTxt')).toHaveText('hours');
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!window.__secondsDistance);
  await expect(page.locator('#liveBtn')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#endDt')).toHaveValue('2027-01-01T10:00');
  await expect(page.locator('#startDt')).toHaveValue('2026-12-29T09:30');
  await expect(page.locator('#unitSeg button[data-unit="hours"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#bigVal')).toHaveText('72.5');
  const storedLive = await page.evaluate(() => JSON.parse(localStorage.getItem('pf.seconds-distance.state')));
  expect(storedLive.mode).toBe('live');
  expect(storedLive.unit).toBe('hours');

  // Range state + unit persist across reload.
  await page.locator('#liveBtn').click();
  await page.locator('#startDt').fill('2026-12-29T09:00');
  await page.locator('#endDt').fill('2026-12-29T10:00');
  await page.locator('#unitSeg button[data-unit="minutes"]').click();
  await expect(page.locator('#bigVal')).toHaveText('60');
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!window.__secondsDistance);
  await expect(page.locator('#liveBtn')).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('#startDt')).toHaveValue('2026-12-29T09:00');
  await expect(page.locator('#endDt')).toHaveValue('2026-12-29T10:00');
  await expect(page.locator('#bigVal')).toHaveText('60');
  await expect(page.locator('#unitTxt')).toHaveText('minutes');
  await expect(page.locator('#signTxt')).toHaveText('Time between');

  // Keyboard activation on swap.
  await page.locator('#swapBtn').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#toastMsg')).toHaveText('Moments swapped');
  await expect(page.locator('#startDt')).toHaveValue('2026-12-29T10:00');
  await expect(page.locator('#endDt')).toHaveValue('2026-12-29T09:00');
  await expect(page.locator('#signTxt')).toHaveText('In the past');
  await page.keyboard.press('Enter');
  await expect(page.locator('#startDt')).toHaveValue('2026-12-29T09:00');
  await expect(page.locator('#signTxt')).toHaveText('Time between');

  // Language + theme via shell: Italian labels and dates are rebuilt.
  await page.locator('.pf-shell__menu-btn').click();
  await page.locator('[data-lang-select]').selectOption('it');
  await expect(page.locator('html')).toHaveAttribute('lang', 'it');
  await expect(page.locator('label[for="startDt"]')).toHaveText('Inizio');
  await expect(page.locator('label[for="endDt"]')).toHaveText('Fine');
  await expect(page.locator('#unitSeg button[data-unit="minutes"] span')).toHaveText('Minuti');
  await expect(page.locator('#signTxt')).toHaveText('Intervallo');
  await expect(page.locator('#momentsTitle')).toHaveText('Due momenti');
  await expect(page.locator('#planetsTitle')).toHaveText('Intorno al Sole');
  await expect(page.locator('#swapBtn')).toHaveAttribute('aria-label', 'Inverti i due momenti');
  await page.locator('[data-theme-select]').selectOption('light');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.keyboard.press('Escape');

  // Accessibility and layout bounds.
  await expect(page.locator('h1')).toHaveCount(1);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', /projects\/seconds-distance\/$/);
  await expect(page.locator('.pf-skip')).toHaveCount(1);
  await expect(page.locator('.sd-orb')).toHaveAttribute('aria-hidden', 'true');
  expect(await page.evaluate(() => getComputedStyle(document.body).userSelect)).not.toBe('none');
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(1);

  const sizes = await page.evaluate(() => {
    const measure = (node) => {
      const rect = node.getBoundingClientRect();
      return { width: rect.width, height: rect.height };
    };
    return {
      live: measure(document.getElementById('liveBtn')),
      swap: measure(document.getElementById('swapBtn')),
      chips: [...document.querySelectorAll('.sd-chip')].map(measure),
      units: [...document.querySelectorAll('#unitSeg button[data-unit]')].map(measure),
      panels: document.querySelectorAll('.sd-panel.glass').length,
      labels: [...document.querySelectorAll('label[for]')].map((label) => label.getAttribute('for')),
      pressed: [...document.querySelectorAll('#unitSeg button[data-unit]')].map((node) => node.getAttribute('aria-pressed'))
    };
  });
  expect(sizes.panels).toBe(4);
  expect(sizes.labels).toEqual(expect.arrayContaining(['startDt', 'endDt']));
  expect(sizes.pressed).toEqual(['false', 'true', 'false', 'false', 'false']);
  expect(sizes.live.height).toBeGreaterThanOrEqual(44);
  expect(sizes.swap.height).toBeGreaterThanOrEqual(44);
  for (const rect of [...sizes.chips, ...sizes.units]) expect(rect.height).toBeGreaterThanOrEqual(44);

  if (isMobile(testInfo)) {
    const fontSizes = await page.evaluate(() => ['startDt', 'endDt'].map((id) => Number.parseFloat(
      getComputedStyle(document.getElementById(id)).fontSize
    )));
    for (const size of fontSizes) expect(size).toBeGreaterThanOrEqual(16);
  }
});

test('offline: service worker precaches shell, modules and shared assets', async ({ page, context }) => {
  await page.goto(`${APP}index.html`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!window.__secondsDistance);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 15000 });

  const cached = await page.evaluate(async () => {
    const keys = await caches.keys();
    let count = 0;
    for (const key of keys) {
      if (!key.startsWith('seconds-distance--')) continue;
      const cache = await caches.open(key);
      count = Math.max(count, (await cache.keys()).length);
    }
    return count;
  });
  expect(cached).toBeGreaterThanOrEqual(17);

  await context.setOffline(true);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!window.__secondsDistance, null, { timeout: 15000 });
  await expect(page.locator('h1')).toHaveText('Seconds Distance');
  await expect(page.locator('#bigVal')).not.toHaveText('—');
  await page.locator('button[data-start="-1d"]').click();
  await expect(page.locator('#liveBtn')).toHaveAttribute('aria-pressed', 'false');
  const cssResponse = await page.evaluate(async () => {
    const res = await fetch('./css/app.css');
    return { ok: res.ok, size: (await res.text()).length };
  });
  expect(cssResponse.ok).toBe(true);
  expect(cssResponse.size).toBeGreaterThan(1000);
  await context.setOffline(false);
});
