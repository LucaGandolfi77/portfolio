import { expect, test } from '@playwright/test';
import fs from 'node:fs';

const APP = '/projects/horse-simulator/index.html';
const LS_KEY = 'pf.derby.save.v2';

test.use({ locale: 'en-US', video: 'off' });
test.describe.configure({ timeout: 120_000 });

async function boot(page, { theme = 'dark', lang = 'en', clear = true, url = APP } = {}) {
  await page.addInitScript(({ theme, lang, clear }) => {
    localStorage.setItem('pf.theme', theme);
    localStorage.setItem('pf.lang', lang);
    localStorage.setItem('site_lang', lang);
    if (clear && !sessionStorage.getItem('__rd_cleared')) {
      localStorage.removeItem('pf.derby.save.v2');
      localStorage.removeItem('royalderby_v1');
      sessionStorage.setItem('__rd_cleared', '1');
    }
  }, { theme, lang, clear });
  await page.goto(url);
  await page.waitForFunction(() => !!window.__DERBY__, null, { timeout: 20000 });
}

async function start(page) {
  await page.locator('#heroStartBtn').click();
  await page.waitForFunction(() => window.__DERBY__.snapshot().heroOpen === false, null, { timeout: 10000 });
  await expect(page.locator('#hud')).toBeVisible();
}

async function snap(page) {
  return page.evaluate(() => window.__DERBY__.snapshot());
}

function trackErrors(page) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  return errors;
}

function trackExternal(page) {
  const external = [];
  page.on('request', (req) => {
    const url = req.url();
    if (url.startsWith('http://127.0.0.1:4173') || url.startsWith('data:') || url.startsWith('blob:')) return;
    external.push(url);
  });
  return external;
}

test('desktop: Liquid Glass hero, Blender turntable, guide, shell layout and offline precache', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name.includes('mobile'), 'desktop layout checks');
  await page.setViewportSize({ width: 1280, height: 860 });
  const errors = trackErrors(page);
  const external = trackExternal(page);
  await boot(page);

  await expect(page.locator('h1')).toHaveText('THE ROYAL DERBY');
  await expect(page.locator('h1')).toHaveCount(1);
  await expect(page.locator('.pf-shell__title')).toHaveText('The Royal Derby');
  await expect(page.locator('.pf-shell__back')).toHaveAttribute('href', '../../projects.html');
  await expect(page.locator('#heroOverlay')).toBeVisible();
  await expect(page.locator('#hud')).toBeHidden();
  await expect(page.locator('#heroStartLabel')).toHaveText('Enter the meeting');
  await expect(page.locator('#heroResume')).toContainText('fresh meeting');
  await expect(page.locator('#derbyFrame')).toHaveAttribute('src', /assets\/derby\/turntable\/derby-\d{2}\.webp/);
  await expect(page.locator('#heroHelpBtn')).toBeVisible();

  const basics = await page.evaluate(() => ({
    font: document.fonts.check('600 28px "Cormorant Garamond"'),
    overflow: document.documentElement.scrollWidth - window.innerWidth,
    serif: getComputedStyle(document.querySelector('h1')).fontFamily
  }));
  expect(basics.font).toBe(true);
  expect(basics.serif).toContain('Cormorant Garamond');
  expect(basics.overflow).toBeLessThanOrEqual(1);

  // Blender turntable: keyboard rotation with wrap-around (auto-rotate starts from the current frame).
  await page.locator('#derbyStage').focus();
  const frameSrc = await page.locator('#derbyFrame').getAttribute('src');
  const frameIndex = Number(frameSrc.match(/derby-(\d{2})\.webp/)[1]);
  const frameCode = (n) => `derby-${String(((n % 24) + 24) % 24).padStart(2, '0')}.webp`;
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('#derbyFrame')).toHaveAttribute('src', new RegExp(frameCode(frameIndex + 1)));
  await page.keyboard.press('ArrowLeft');
  await expect(page.locator('#derbyFrame')).toHaveAttribute('src', new RegExp(frameCode(frameIndex)));
  await page.keyboard.press('ArrowLeft');
  await expect(page.locator('#derbyFrame')).toHaveAttribute('src', new RegExp(frameCode(frameIndex - 1)));

  // Guide dialog from the hero.
  await page.locator('#heroHelpBtn').click();
  await expect(page.locator('#helpDialog')).toBeVisible();
  await expect(page.locator('#helpTitle')).toHaveText('Meeting guide');
  await expect(page.locator('#helpDialog')).toContainText('Forecast');
  await expect(page.locator('#helpDialog')).toContainText('3D photo finish');
  await page.locator('#helpClose').click();
  await expect(page.locator('#helpDialog')).toBeHidden();

  // Enter the meeting.
  await start(page);
  await expect(page.locator('#heroOverlay')).toBeHidden();
  await expect(page.locator('#trackCanvas')).toBeVisible();
  await expect(page.locator('#topBar')).toBeVisible();
  await expect(page.locator('#startBtn')).toBeEnabled();
  await expect(page.locator('#meetingName')).not.toBeEmpty();
  await expect(page.locator('#walletAmt')).toHaveText('€500');
  await expect(page.locator('#lbList .row')).toHaveCount(8);
  await expect(page.locator('.bet-type')).toHaveCount(4);
  await expect(page.locator('.stake')).toHaveCount(5);
  await expect(page.locator('#betHint')).toContainText('tap “+”');
  await expect(page.locator('#heroOverlay')).toBeHidden();
  const hudOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(hudOverflow).toBeLessThanOrEqual(1);

  const targets = await page.evaluate(() => Array.from(document.querySelectorAll('.tab, .stake, .bet-type, #startBtn, #clearBetsBtn, #soundToggle, #helpBtn, #resetBtn, .back-btn'))
    .filter((el) => el.getBoundingClientRect().width > 0 && el.getBoundingClientRect().height > 0)
    .map((el) => ({ id: el.id || el.textContent.trim().slice(0, 20), h: Math.round(el.getBoundingClientRect().height) })));
  for (const target of targets) expect(target.h, `${target.id} height`).toBeGreaterThanOrEqual(38);

  // Paddock: eight Blender portraits, coat tags and silks swatches.
  await page.locator('.tab[data-tab="paddock"]').click();
  await expect(page.locator('#tab-paddock')).toHaveClass(/on/);
  await expect(page.locator('.horse-portrait')).toHaveCount(8);
  await expect.poll(async () => page.evaluate(() => Array.from(document.querySelectorAll('.horse-portrait'))
    .every((img) => img.complete && img.naturalWidth > 0))).toBe(true);
  const coats = await page.locator('.coat-tag').allTextContents();
  expect(coats.slice(0, 4)).toEqual(['Bay', 'Chestnut', 'Black', 'Grey']);
  await expect(page.locator('.hcard').first().locator('.sw')).toHaveCount(8);
  await page.locator('.tab[data-tab="racing"]').click();

  // Service worker precaches Blender assets, Three.js and every module.
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await expect.poll(async () => page.evaluate(async () => {
    if (!('caches' in window)) return false;
    const urls = [
      './models/royal-horse.glb',
      './assets/derby/hero.webp',
      './assets/derby/turntable/derby-00.webp',
      './assets/derby/turntable/derby-23.webp',
      './img/horses/portrait-bay.webp',
      './assets/derby/bets/win.webp',
      './assets/derby/weather/sun.webp',
      './vendor/three/three.module.js',
      './vendor/three/addons/loaders/GLTFLoader.js'
    ];
    const hits = await Promise.all(urls.map((url) => caches.match(url)));
    return hits.every(Boolean);
  }), { timeout: 20000 }).toBe(true);

  // Offline boot from the service worker cache.
  await page.context().setOffline(true);
  await page.reload();
  await page.waitForFunction(() => !!window.__DERBY__, null, { timeout: 20000 });
  await expect(page.locator('#heroOverlay')).toBeVisible();
  await expect.poll(async () => page.evaluate(() => {
    const img = document.getElementById('derbyFrame');
    return img.complete && img.naturalWidth > 0;
  }), { timeout: 10000 }).toBe(true);
  await page.context().setOffline(false);

  expect(external, external.join('\n')).toEqual([]);
  expect(errors, errors.join('\n')).toEqual([]);
});

test('desktop: betting, race, verdict, PNG export, 3D replay, persistence and live countdown', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name.includes('mobile'), 'desktop flows');
  await page.setViewportSize({ width: 1280, height: 860 });
  const errors = trackErrors(page);
  await boot(page);
  await start(page);

  // Win bet on Thunder Bolt with a €25 stake.
  await page.locator('.stake[data-v="25"]').click();
  await page.locator('#lbList .row[data-id="h0"] .back-btn').click();
  await expect(page.locator('#toasts')).toContainText('Bet: Thunder Bolt');
  await expect(page.locator('#walletAmt')).toHaveText('€475');
  await expect(page.locator('#slipList .slip-row')).toHaveCount(1);
  await expect(page.locator('#lbList .row[data-id="h0"]')).toHaveClass(/bet/);

  // Each-way bet on Shadowfax.
  await page.locator('.bet-type[data-type="eachway"]').click();
  await page.locator('#lbList .row[data-id="h1"] .back-btn').click();
  await expect(page.locator('#slipList .slip-row')).toHaveCount(2);
  await expect(page.locator('#walletAmt')).toHaveText('€450');

  // Forecast: pick the first then the second horse.
  await page.locator('.bet-type[data-type="forecast"]').click();
  await page.locator('#lbList .row[data-id="h2"] .back-btn').click();
  await expect(page.locator('#lbList .row[data-id="h2"]')).toHaveClass(/forecast-first/);
  await expect(page.locator('#betHint')).toContainText('Black Pearl');
  await expect(page.locator('#slipList .slip-row')).toHaveCount(2);
  await page.locator('#lbList .row[data-id="h3"] .back-btn').click();
  await expect(page.locator('#slipList .slip-row')).toHaveCount(3);
  await expect(page.locator('#walletAmt')).toHaveText('€425');

  // Remove the each-way bet.
  await page.locator('#slipList .remove[data-id="h1"]').click();
  await expect(page.locator('#slipList .slip-row')).toHaveCount(2);
  await expect(page.locator('#walletAmt')).toHaveText('€450');
  let s = await snap(page);
  expect(s.bets).toBe(2);
  expect(s.betIds.sort()).toEqual(['h0', 'h3']);
  expect(s.wallet).toBe(450);
  expect(s.betType).toBe('forecast');

  // Simulate the race deterministically; the settled payouts must match the wallet.
  const walletBeforeRace = s.wallet;
  await page.evaluate(() => window.__DERBY__.simulateRace());
  await expect(page.locator('#resultModal')).toBeVisible();
  s = await snap(page);
  expect(s.result).toBeTruthy();
  expect(s.result.settlements.length).toBe(2);
  const payoutTotal = s.result.settlements.reduce((sum, row) => sum + row.payout, 0);
  expect(s.wallet).toBe(walletBeforeRace + payoutTotal);
  expect(s.result.net).toBe(s.result.settlements.reduce((sum, row) => sum + row.gain, 0));
  expect(s.phase).toBe('finish');
  await expect(page.locator('#resWinner')).toContainText(`${s.result.winnerName} wins the race!`);
  await expect(page.locator('#resPortrait')).toBeVisible();
  await expect.poll(async () => page.evaluate(() => {
    const img = document.getElementById('resPortrait');
    return img.complete && img.naturalWidth > 0;
  })).toBe(true);
  await expect(page.locator('.seal')).toBeVisible();
  await expect(page.locator('#resVerdict')).toContainText('Stewards');
  await expect(page.locator('#resList .result-row')).toHaveCount(2);
  await expect(page.locator('#resNet')).toHaveText(/^[+−]€\d+$/);
  await expect(page.locator('#toasts')).toContainText('Race over');

  // Open the Blender 3D replay.
  await page.locator('#replayBtn').click();
  await expect(page.locator('#resultModal')).toBeHidden();
  await expect(page.locator('#finishPanel')).toHaveClass(/on/);
  await page.waitForFunction(() => {
    const info = window.__DERBY__.finishInfo();
    return info.modelReady && info.modelKind === 'glb' && info.horseCount === 4 && info.webgl === 'webgl';
  }, null, { timeout: 30000 });
  await expect(page.locator('#replayLoading')).toBeHidden();
  await expect(page.locator('#replayModelBadge')).toContainText('Blender GLB');
  const canvas = page.locator('#finishCanvas');
  await expect(canvas).toBeVisible();
  const box = await canvas.boundingBox();
  expect(box.width).toBeGreaterThan(400);
  expect(box.height).toBeGreaterThan(200);
  expect((await page.evaluate(() => window.__DERBY__.finishInfo())).bloom).toBe(true);

  // Playback advances, pauses and resumes.
  const p0 = (await page.evaluate(() => window.__DERBY__.finishInfo())).progress;
  await page.waitForTimeout(450);
  const p1 = (await page.evaluate(() => window.__DERBY__.finishInfo())).progress;
  expect(p1).toBeGreaterThan(p0);
  await page.locator('#replayPlay').click();
  await expect(page.locator('#replayPlay')).toHaveAttribute('aria-label', 'Play');
  const paused = (await page.evaluate(() => window.__DERBY__.finishInfo())).progress;
  await page.waitForTimeout(350);
  expect((await page.evaluate(() => window.__DERBY__.finishInfo())).progress).toBeCloseTo(paused, 3);
  await page.locator('#replayPlay').click();
  await expect(page.locator('#replayPlay')).toHaveAttribute('aria-label', 'Pause');

  // Speeds, four cameras, scrub and free orbit.
  await page.locator('#replaySpeed').selectOption('1');
  for (const angle of ['low', 'trackside', 'aerial', 'front']) {
    await page.locator('#replayAngle').selectOption(angle);
    await expect.poll(async () => (await page.evaluate(() => window.__DERBY__.finishInfo())).angle).toBe(angle);
    await page.waitForTimeout(250);
  }
  await page.locator('#replayPlay').click(); // pause before scrubbing
  await page.locator('#replayProgress').fill('65');
  await page.waitForTimeout(200);
  const scrubbed = await page.evaluate(() => window.__DERBY__.finishInfo());
  expect(scrubbed.progress).toBeGreaterThan(0.6);
  expect(scrubbed.progress).toBeLessThan(0.7);
  await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.5);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.5 + 60, box.y + box.height * 0.5 + 10, { steps: 5 });
  await page.mouse.up();
  await page.waitForTimeout(200);
  await expect(page.locator('#finishPanel')).toHaveClass(/on/);
  await expect(page.locator('#replayTime')).not.toHaveText('0.00s');

  // Close the replay -> verdict reopens.
  await page.locator('#replayClose').click();
  await expect(page.locator('#finishPanel')).toBeHidden();
  await expect(page.locator('#resultModal')).toBeVisible();

  // Export the verdict as PNG.
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.locator('#exportBtn').click()
  ]);
  expect(download.suggestedFilename()).toMatch(/^royal-derby-\d+\.png$/);
  const pngPath = await download.path();
  const png = fs.readFileSync(pngPath);
  expect(png.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
  expect(png.length).toBeGreaterThan(20000);
  await expect(page.locator('#toasts')).toContainText('Verdict exported as PNG');

  // Another race resets bets and keeps career/standings.
  const winnerName = s.result.winnerName;
  const walletAfter = s.wallet;
  await page.locator('#againBtn').click();
  await expect(page.locator('#resultModal')).toBeHidden();
  s = await snap(page);
  expect(s.phase).toBe('idle');
  expect(s.bets).toBe(0);
  expect(s.result).toBeNull();
  expect(s.wallet).toBe(walletAfter);
  expect(s.standings.length).toBe(8);
  expect(s.standings.find((row) => row.name === winnerName).points).toBeGreaterThanOrEqual(12);
  await expect(page.locator('#lbList .row.bet')).toHaveCount(0);
  await page.locator('.tab[data-tab="season"]').click();
  await expect(page.locator('#seasonList .season-row')).toHaveCount(8);
  await expect(page.locator('#seasonList .season-row').first()).toContainText(winnerName);
  await expect(page.locator('#seasonList .season-row').first()).toContainText('12');
  await page.locator('.tab[data-tab="racing"]').click();

  // Reload: hero offers to continue, profile and settings persist.
  const beforeReload = await snap(page);
  await page.reload();
  await page.waitForFunction(() => !!window.__DERBY__, null, { timeout: 20000 });
  await expect(page.locator('#heroStartLabel')).toHaveText('Continue career');
  await expect(page.locator('#heroResume')).toContainText('Saved career');
  await expect(page.locator('#heroResume')).toContainText(`€${Math.round(beforeReload.wallet)}`);
  await start(page);
  const afterReload = await snap(page);
  expect(afterReload.wallet).toBe(beforeReload.wallet);
  expect(afterReload.standings.length).toBe(8);
  expect(afterReload.career).toBe(beforeReload.career);

  // Real countdown starts the live race loop.
  await page.locator('#startBtn').click();
  await expect(page.locator('#startBtn')).toBeDisabled();
  await expect(page.locator('#countdown')).toHaveClass(/on/);
  await expect(page.locator('#countdown')).toHaveText(/[32]/);
  await page.waitForFunction(() => window.__DERBY__.snapshot().phase === 'racing', null, { timeout: 7000 });
  await page.waitForFunction(() => window.__DERBY__.snapshot().timer > 0.1, null, { timeout: 5000 });
  await expect(page.locator('#raceClock')).not.toHaveText('⏱ 0.00s');
  await page.evaluate(() => window.__DERBY__.newMeeting());
  s = await snap(page);
  expect(s.phase).toBe('idle');
  expect(s.timer).toBe(0);
  await expect(page.locator('#startBtn')).toBeEnabled();

  expect(errors, errors.join('\n')).toEqual([]);
});

test('desktop: paddock, i18n/theme via shell, confirm reset and legacy migration', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name.includes('mobile'), 'desktop flows');
  await page.setViewportSize({ width: 1280, height: 860 });
  const errors = trackErrors(page);
  await boot(page);
  await start(page);

  // Paddock rename + silks recolour.
  await page.locator('.tab[data-tab="paddock"]').click();
  const firstName = page.locator('.hcard').first().locator('.rename');
  await firstName.fill('Midnight Arrow');
  await firstName.press('Enter');
  await page.locator('.hcard').first().locator('.sw[data-color="#d4af37"]').click();
  await expect(page.locator('.hcard').first().locator('.sw[data-color="#d4af37"]')).toHaveClass(/on/);
  let s = await snap(page);
  expect(s.names.h0).toBe('Midnight Arrow');
  expect(s.colors.h0).toBe('#d4af37');
  await page.locator('.tab[data-tab="racing"]').click();
  await expect(page.locator('#lbList .row[data-id="h0"] .nm')).toContainText('Midnight Arrow');

  // Sound toggle updates the stored profile.
  await page.locator('#soundToggle').click();
  await expect(page.locator('#soundToggle')).toHaveAttribute('aria-pressed', 'false');
  s = await snap(page);
  expect(s.sound).toBe(false);

  // Language via the Project Shell menu.
  await page.locator('.pf-shell__menu-btn').click();
  await page.locator('[data-lang-select]').selectOption('it');
  await expect(page.locator('.tab[data-tab="racing"]')).toHaveText('CORSA');
  await expect(page.locator('#startBtn')).toContainText('AVVIA LA CORSA');
  await expect(page.locator('#helpBtn')).toHaveAttribute('aria-label', 'Guida');
  await page.keyboard.press('Escape');
  await page.locator('#helpBtn').click();
  await expect(page.locator('#helpDialog')).toBeVisible();
  await expect(page.locator('#helpTitle')).toHaveText('Guida al meeting');
  await expect(page.locator('#helpClose')).toContainText('Torna al meeting');
  await page.locator('#helpClose').click();
  await expect(page.locator('#helpDialog')).toBeHidden();
  await page.locator('.pf-shell__menu-btn').click();
  await page.locator('[data-lang-select]').selectOption('en');
  await expect(page.locator('.tab[data-tab="racing"]')).toHaveText('RACING');
  await expect(page.locator('#startBtn')).toContainText('START RACE');
  await page.keyboard.press('Escape');

  // Theme via the Project Shell menu.
  await page.locator('.pf-shell__menu-btn').click();
  await page.locator('[data-theme-select]').selectOption('light');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  const btnStyle = await page.evaluate(() => getComputedStyle(document.getElementById('startBtn')).backgroundImage);
  expect(btnStyle).toContain('linear-gradient');
  await page.locator('[data-theme-select]').selectOption('dark');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.keyboard.press('Escape');

  // New meeting confirmation dialog.
  await page.locator('#resetBtn').click();
  await expect(page.locator('#confirmDialog')).toBeVisible();
  await expect(page.locator('#confirmTitle')).toContainText('Start a new meeting');
  await page.locator('#confirmCancel').click();
  await expect(page.locator('#confirmDialog')).toBeHidden();
  expect((await snap(page)).phase).toBe('idle');
  await page.locator('#resetBtn').click();
  await page.locator('#confirmOk').click();
  await expect(page.locator('#confirmDialog')).toBeHidden();
  await expect(page.locator('#toasts')).toContainText('New meeting');
  s = await snap(page);
  expect(s.bets).toBe(0);
  expect(s.names.h0).toBe('Midnight Arrow');
  expect(s.wallet).toBe(500);

  // Legacy royalderby_v1 migration in a fresh page.
  const legacyErrors = [];
  const legacyPage = await page.context().newPage();
  legacyPage.on('pageerror', (e) => legacyErrors.push(e.message));
  await legacyPage.addInitScript(() => {
    localStorage.setItem('pf.theme', 'dark');
    localStorage.setItem('pf.lang', 'en');
    if (!sessionStorage.getItem('__legacy_seeded')) {
      localStorage.removeItem('pf.derby.save.v2');
      localStorage.setItem('royalderby_v1', JSON.stringify({
        wallet: 777,
        names: { h0: 'Midnight Legacy' },
        colors: { h0: '#2b6ea8' },
        jockeys: { h0: 'R. Mullen' },
        career: { h0: { races: 3, wins: 1, places: 2, best: 51.2, earned: 200 } },
        standings: { h0: { id: 'h0', name: 'Midnight Legacy', points: 12, wins: 1, podiums: 1, races: 1, earnings: 100 } },
        sound: false
      }));
      sessionStorage.setItem('__legacy_seeded', '1');
    }
  });
  await legacyPage.goto(APP);
  await legacyPage.waitForFunction(() => !!window.__DERBY__, null, { timeout: 20000 });
  await expect(legacyPage.locator('#heroStartLabel')).toHaveText('Continue career');
  await expect(legacyPage.locator('#heroResume')).toContainText('€777');
  await expect(legacyPage.locator('#heroResume')).toContainText('Midnight Legacy');
  await legacyPage.locator('#heroStartBtn').click();
  await legacyPage.waitForFunction(() => window.__DERBY__.snapshot().heroOpen === false);
  const migrated = await legacyPage.evaluate(() => window.__DERBY__.snapshot());
  expect(migrated.wallet).toBe(777);
  expect(migrated.sound).toBe(false);
  expect(migrated.names.h0).toBe('Midnight Legacy');
  expect(migrated.colors.h0).toBe('#2b6ea8');
  expect(migrated.standings[0].points).toBe(12);
  await expect(legacyPage.locator('#soundToggle')).toHaveAttribute('aria-pressed', 'false');
  const storage = await legacyPage.evaluate(() => ({
    v2: JSON.parse(localStorage.getItem('pf.derby.save.v2')),
    legacy: localStorage.getItem('royalderby_v1')
  }));
  expect(storage.v2.v).toBe(2);
  expect(storage.v2.wallet).toBe(777);
  expect(storage.legacy).toBeNull();
  await legacyPage.close();

  expect(errors, errors.join('\n')).toEqual([]);
  expect(legacyErrors, legacyErrors.join('\n')).toEqual([]);
});

test('mobile: hero touch turntable, bottom sheet, bets, verdict, 3D replay and paddock', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'mobile project only');
  await page.setViewportSize({ width: 390, height: 844 });
  const errors = trackErrors(page);
  await boot(page);
  await expect(page.locator('#heroOverlay')).toBeVisible();
  await expect(page.locator('h1')).toHaveText('THE ROYAL DERBY');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);

  // Touch drag on the Blender turntable changes the frame.
  const stageBox = await page.locator('#derbyStage').boundingBox();
  const cdp = await page.context().newCDPSession(page);
  const touch = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
  const startFrame = await page.locator('#derbyFrame').getAttribute('src');
  const cx = stageBox.x + stageBox.width / 2, cy = stageBox.y + stageBox.height / 2;
  await touch('touchStart', [{ x: cx, y: cy, id: 1 }]);
  await touch('touchMove', [{ x: cx + 60, y: cy, id: 1 }]);
  await touch('touchMove', [{ x: cx + 120, y: cy, id: 1 }]);
  await touch('touchEnd', []);
  await expect(page.locator('#derbyFrame')).not.toHaveAttribute('src', startFrame);

  await page.locator('#heroStartBtn').tap();
  await page.waitForFunction(() => window.__DERBY__.snapshot().heroOpen === false, null, { timeout: 10000 });
  await expect(page.locator('#topBar')).toBeVisible();
  await expect(page.locator('#trackCanvas')).toBeVisible();
  await expect(page.locator('.tabs')).toBeVisible();
  await expect(page.locator('.action-dock')).toBeVisible();
  await expect(page.locator('#meetingName')).toBeVisible();
  await expect(page.locator('#walletAmt')).toHaveText('€500');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);

  // Place an each-way bet with touch.
  await page.locator('.bet-type[data-type="eachway"]').tap();
  await page.locator('.stake[data-v="10"]').tap();
  await page.locator('#lbList .row[data-id="h0"] .back-btn').scrollIntoViewIfNeeded();
  await page.locator('#lbList .row[data-id="h0"] .back-btn').tap();
  await expect(page.locator('#walletAmt')).toHaveText('€490');
  await expect(page.locator('#slipList .slip-row')).toHaveCount(1);

  // Deterministic race -> verdict fits the viewport.
  await page.evaluate(() => window.__DERBY__.simulateRace());
  await expect(page.locator('#resultModal')).toBeVisible();
  const verdictBox = await page.locator('#resultModal .verdict-card').boundingBox();
  expect(verdictBox.x).toBeGreaterThanOrEqual(0);
  expect(verdictBox.x + verdictBox.width).toBeLessThanOrEqual(391);
  await expect(page.locator('#resWinner')).toContainText('wins the race!');
  await expect.poll(async () => page.evaluate(() => {
    const img = document.getElementById('resPortrait');
    return img.complete && img.naturalWidth > 0;
  })).toBe(true);

  // 3D replay on mobile: GLB ready, canvas visible, touch orbit works.
  await page.locator('#replayBtn').tap();
  await expect(page.locator('#resultModal')).toBeHidden();
  await expect(page.locator('#finishPanel')).toHaveClass(/on/);
  await page.waitForFunction(() => {
    const info = window.__DERBY__.finishInfo();
    return info.modelReady && info.modelKind === 'glb' && info.horseCount === 4;
  }, null, { timeout: 30000 });
  await expect(page.locator('#replayLoading')).toBeHidden();
  const cardBox = await page.locator('#finishPanel .finish-card').boundingBox();
  expect(cardBox.x).toBeGreaterThanOrEqual(0);
  expect(cardBox.x + cardBox.width).toBeLessThanOrEqual(391);
  const canvas = page.locator('#finishCanvas');
  const canvasBox = await canvas.boundingBox();
  expect(canvasBox.width).toBeGreaterThan(280);
  expect(canvasBox.height).toBeGreaterThan(180);
  const fx = canvasBox.x + canvasBox.width * 0.5, fy = canvasBox.y + canvasBox.height * 0.5;
  await touch('touchStart', [{ x: fx, y: fy, id: 2 }]);
  await touch('touchMove', [{ x: fx + 40, y: fy + 8, id: 2 }]);
  await touch('touchEnd', []);
  await page.waitForTimeout(250);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
  await page.locator('#replayClose').tap();
  await expect(page.locator('#finishPanel')).toBeHidden();
  await expect(page.locator('#resultModal')).toBeVisible();
  await page.locator('#resultClose').tap();
  await expect(page.locator('#resultModal')).toBeHidden();

  // Paddock sheet on mobile.
  await page.locator('.tab[data-tab="paddock"]').tap();
  await expect(page.locator('#tab-paddock')).toHaveClass(/on/);
  await expect(page.locator('.horse-portrait')).toHaveCount(8);
  await expect.poll(async () => page.evaluate(() => Array.from(document.querySelectorAll('.horse-portrait'))
    .every((img) => img.complete && img.naturalWidth > 0))).toBe(true);
  const paddockBox = await page.locator('.hcard').first().boundingBox();
  expect(paddockBox.x).toBeGreaterThanOrEqual(0);
  expect(paddockBox.x + paddockBox.width).toBeLessThanOrEqual(391);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);

  expect(errors, errors.join('\n')).toEqual([]);
});
