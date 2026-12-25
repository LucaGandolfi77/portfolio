import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';

/* ALPINE SHRED — Alpenglow Edition is a Vite app: tests run on its build
   (games/alpine-shred-pwa/dist, produced by `npm run build` or CI). */
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const DIST = join(ROOT, 'games', 'alpine-shred-pwa', 'dist', 'index.html');
const APP = '/games/alpine-shred-pwa/dist/';
const SAVE_KEY = 'alpine_shred_pwa_save_v1';

test.skip(!existsSync(DIST), 'build the game first: cd games/alpine-shred-pwa && npm run build');
test.use({
  video: 'off',
  viewport: { width: 640, height: 360 },
  deviceScaleFactor: 1,
  launchOptions: {
    args: ['--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required']
  }
});
test.setTimeout(240_000);

function collectErrors(page) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(`JS: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    /* Headless/CI machines have no audio device: Chromium logs this benign
       error when the WebAudio engine opens, even though every node works. */
    if (/AudioContext encountered an error from the audio device or the WebAudio renderer/.test(m.text())) return;
    errors.push(`console: ${m.text()}`);
  });
  page.on('response', (r) => {
    if (r.url().includes('/games/alpine-shred-pwa/') && r.status() >= 400) {
      errors.push(`${r.status()} ${r.url()}`);
    }
  });
  return errors;
}

async function openMenu(page, save = null) {
  if (save) {
    await page.addInitScript(([key, data]) => {
      window.localStorage.setItem(key, JSON.stringify(data));
    }, [SAVE_KEY, save]);
  }
  await page.goto(APP);
  await expect(page.locator('#menu-overlay')).toBeVisible({ timeout: 45_000 });
  await expect(page.locator('.brand-header h1')).toHaveText('ALPINE SHRED');
}

function readSave(page) {
  return page.evaluate((key) => JSON.parse(window.localStorage.getItem(key) || 'null'), SAVE_KEY);
}

test('first drop-in shows the three-step tutorial, then pause and resume work', async ({ page }) => {
  const errors = collectErrors(page);
  await openMenu(page);

  await expect(page.locator('.brand-edition')).toHaveText('ALPENGLOW EDITION');
  await expect(page.locator('#btn-start-run')).toBeVisible();
  await expect(page.locator('#btn-help')).toBeVisible();
  await expect(page.locator('#skin-select .skin-chip')).toHaveCount(4);
  await expect(page.locator('#stat-best-score')).toHaveText('0');

  /* Manifest now ships PNG icons and standalone display */
  const manifestRes = await page.request.get('/games/alpine-shred-pwa/dist/manifest.webmanifest');
  expect(manifestRes.ok()).toBe(true);
  const manifest = await manifestRes.json();
  expect(manifest.display).toBe('standalone');
  expect(manifest.name).toContain('Alpenglow Edition');
  expect(manifest.icons.some((i) => i.type === 'image/png' && i.sizes === '512x512')).toBe(true);
  expect(manifest.icons.some((i) => i.purpose === 'maskable')).toBe(true);

  /* First run: tutorial opens instead of dropping straight in */
  await page.locator('#btn-start-run').click();
  await expect(page.locator('#tutorial-overlay')).toBeVisible();
  await expect(page.locator('#tut-title')).toHaveText('CARVE THE MOUNTAIN');
  await expect(page.locator('#btn-tut-prev')).toBeDisabled();
  await page.locator('#btn-tut-next').click();
  await expect(page.locator('#tut-title')).toHaveText('OLLIE, SPIN & LAND CLEAN');
  await page.locator('#btn-tut-next').click();
  await expect(page.locator('#tut-title')).toHaveText('GRABS, RAILS & BOOST');
  await expect(page.locator('#btn-tut-next')).toHaveText('DROP IN');
  await page.locator('#btn-tut-next').click();

  await expect(page.locator('#tutorial-overlay')).toBeHidden();
  await expect(page.locator('#hud')).toBeVisible();
  await expect(page.locator('#menu-overlay')).toBeHidden();
  expect((await readSave(page)).tutorialSeen).toBe(true);

  /* The run is live: speed climbs while tucking */
  await page.waitForTimeout(400);
  const speedBefore = parseInt(await page.locator('#hud-speed').innerText(), 10);
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(800);
  await page.keyboard.up('KeyW');
  const speedAfter = parseInt(await page.locator('#hud-speed').innerText(), 10);
  expect(speedAfter).toBeGreaterThan(speedBefore);
  await expect(page.locator('#hud-distance')).toContainText('LEFT');

  /* Lighting and audio quick actions expose localized ARIA labels */
  await page.locator('#btn-lighting').click();
  await expect(page.locator('#btn-lighting')).toHaveAttribute('aria-label', 'Lighting preset: sunset');
  await page.locator('#btn-lighting').click();
  await expect(page.locator('#btn-lighting')).toHaveAttribute('aria-label', 'Lighting preset: night');
  await page.locator('#btn-audio').click();
  await expect(page.locator('#btn-audio')).toHaveAttribute('aria-label', 'Enable audio');
  await page.locator('#btn-audio').click();
  await expect(page.locator('#btn-audio')).toHaveAttribute('aria-label', 'Mute audio');

  /* Pause and resume */
  await page.keyboard.press('KeyP');
  await expect(page.locator('#result-overlay')).toBeVisible();
  await expect(page.locator('#result-title')).toHaveText('LODGE BREAK');
  await expect(page.locator('#btn-resume')).toBeVisible();
  await page.locator('#btn-resume').click();
  await expect(page.locator('#result-overlay')).toBeHidden();
  await expect(page.locator('#hud')).toBeVisible();

  /* Back to the lodge: second DROP IN skips the tutorial */
  await page.keyboard.press('KeyP');
  await page.locator('#btn-menu').click();
  await expect(page.locator('#menu-overlay')).toBeVisible();
  await page.locator('#btn-start-run').click();
  await expect(page.locator('#tutorial-overlay')).toBeHidden();
  await expect(page.locator('#hud')).toBeVisible();

  expect(errors).toEqual([]);
});

test('help dialog, focus return and two-step reset progress', async ({ page }) => {
  const errors = collectErrors(page);
  await openMenu(page, {
    bestScoreSlopestyle: 12345,
    bestScoreEndless: 4400,
    bestCombo: 5600,
    bestMedal: 'SILVER',
    unlockedSkins: ['alpine-pro', 'glacier-mint'],
    selectedSkin: 'glacier-mint',
    selectedGear: 'skis',
    selectedMode: 'slopestyle',
    lighting: 'sunset',
    graphics: 'high',
    muted: true,
    tutorialSeen: true
  });

  await expect(page.locator('#stat-best-score')).toHaveText('12,345');
  await expect(page.locator('#stat-best-medal')).toHaveText('SILVER');
  await expect(page.locator('#skin-select .skin-chip:not(.locked)')).toHaveCount(2);
  await expect(page.locator('[data-gear="skis"]')).toHaveClass(/active/);

  /* Help opens the tutorial in read-only mode and returns focus */
  await page.locator('#btn-help').click();
  await expect(page.locator('#tutorial-overlay')).toBeVisible();
  await expect(page.locator('#btn-tut-skip')).toHaveText('CLOSE');
  await page.locator('#btn-tut-next').click();
  await page.locator('#btn-tut-next').click();
  await expect(page.locator('#btn-tut-next')).toHaveText('GOT IT');
  await page.locator('#btn-tut-skip').click();
  await expect(page.locator('#tutorial-overlay')).toBeHidden();
  await expect(page.locator('#menu-overlay')).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.activeElement && document.activeElement.id)).toBe('btn-help');

  /* Reset needs a confirmation click, clears records but keeps preferences */
  await page.locator('#btn-reset-save').click();
  await expect(page.locator('#btn-reset-save')).toHaveText('CONFIRM RESET?');
  await page.locator('#btn-reset-save').click();
  await expect(page.locator('#stat-best-score')).toHaveText('0');
  await expect(page.locator('#stat-best-combo')).toHaveText('0');
  await expect(page.locator('#stat-best-medal')).toHaveText('NONE');
  await expect(page.locator('#skin-select .skin-chip:not(.locked)')).toHaveCount(1);
  const save = await readSave(page);
  expect(save.bestScoreSlopestyle).toBe(0);
  expect(save.bestMedal).toBe('NONE');
  expect(save.selectedSkin).toBe('alpine-pro');
  expect(save.selectedGear).toBe('skis');
  expect(save.lighting).toBe('sunset');
  expect(save.graphics).toBe('high');
  expect(save.muted).toBe(true);
  expect(save.tutorialSeen).toBe(true);

  expect(errors).toEqual([]);
});

test('mobile landscape keeps DROP IN in view and portrait shows the rotate guard', async ({ page }) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 844, height: 390 });
  await openMenu(page);

  const layout = await page.evaluate(() => {
    const card = document.querySelector('.menu-card');
    const cta = document.getElementById('btn-start-run').getBoundingClientRect();
    if (!card) return null;
    return {
      vw: window.innerWidth,
      vh: window.innerHeight,
      ctaTop: Math.round(cta.top),
      ctaBottom: Math.round(cta.bottom),
      scrollH: card.scrollHeight,
      clientH: card.clientHeight
    };
  });
  expect(layout.vw).toBe(844);
  expect(layout.vh).toBe(390);
  expect(layout.ctaTop).toBeGreaterThanOrEqual(0);
  expect(layout.ctaBottom).toBeLessThanOrEqual(layout.vh);
  expect(layout.scrollH).toBeLessThanOrEqual(layout.clientH + 2);

  /* Portrait phone: rotate overlay blocks until "Play Anyway" */
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator('#rotate-overlay')).toBeVisible();
  await page.locator('#btn-force-play').click();
  await expect(page.locator('#rotate-overlay')).toBeHidden();
  await expect(page.locator('#btn-start-run')).toBeVisible();

  /* Back to landscape: the tutorial still fits and can be skipped */
  await page.setViewportSize({ width: 844, height: 390 });
  await page.locator('#btn-start-run').click();
  await expect(page.locator('#tutorial-overlay')).toBeVisible();
  const tut = await page.evaluate(() => {
    const card = document.querySelector('.tutorial-card');
    const next = document.getElementById('btn-tut-next').getBoundingClientRect();
    if (!card) return null;
    return { nextBottom: Math.round(next.bottom), vh: window.innerHeight, scrollH: card.scrollHeight, clientH: card.clientHeight };
  });
  expect(tut.nextBottom).toBeLessThanOrEqual(tut.vh);
  expect(tut.scrollH).toBeLessThanOrEqual(tut.clientH + 2);
  await page.locator('#btn-tut-skip').click();
  await expect(page.locator('#hud')).toBeVisible();
  await expect(page.locator('#left-zone')).toBeVisible();
  await expect(page.locator('#btn-jump')).toBeVisible();

  expect(errors).toEqual([]);
});

test('slopestyle finish banks medals, endless pauses bank separately and abandoned runs do not count', async ({ page }) => {
  const errors = collectErrors(page);
  await openMenu(page, {
    bestScoreSlopestyle: 0,
    bestScoreEndless: 0,
    bestCombo: 0,
    bestMedal: 'NONE',
    unlockedSkins: ['alpine-pro'],
    selectedSkin: 'alpine-pro',
    selectedGear: 'snowboard',
    selectedMode: 'slopestyle',
    lighting: 'noon',
    graphics: 'high',
    muted: true,
    tutorialSeen: true
  });

  /* Finish a slopestyle run at 9,000 points via the finish line */
  await page.locator('#btn-start-run').click();
  await expect(page.locator('#hud')).toBeVisible();
  await page.evaluate(() => {
    const a = window.__alpineShred;
    a.tricks.bankedScore = 9000;
    a.tricks.bestCombo = 3100;
    a.physics.pos.z = -2502;
  });
  await expect(page.locator('#result-overlay')).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('#result-title')).toHaveText('BRONZE MEDAL!');
  await expect(page.locator('#res-score')).toHaveText('9,000');
  await expect(page.locator('#res-unlock-note')).toContainText('Glacier Mint');
  let save = await readSave(page);
  expect(save.bestScoreSlopestyle).toBe(9000);
  expect(save.bestScoreEndless).toBe(0);
  expect(save.bestMedal).toBe('BRONZE');
  expect(save.unlockedSkins).toContain('glacier-mint');

  /* Retry, score high, pause and leave: an unfinished slopestyle is NOT banked */
  await page.locator('#btn-retry').click();
  await expect(page.locator('#hud')).toBeVisible();
  await page.evaluate(() => { window.__alpineShred.tricks.bankedScore = 99999; });
  await page.keyboard.press('KeyP');
  await expect(page.locator('#result-overlay')).toBeVisible();
  await page.locator('#btn-menu').click();
  await expect(page.locator('#menu-overlay')).toBeVisible();
  save = await readSave(page);
  expect(save.bestScoreSlopestyle).toBe(9000);
  expect(save.bestScoreEndless).toBe(0);
  expect(save.unlockedSkins).not.toContain('summit-gold');

  /* Endless run: pausing banks the endless record without promoting the slopestyle medal */
  await page.locator('[data-mode="endless"]').click();
  await page.locator('#btn-start-run').click();
  await expect(page.locator('#hud')).toBeVisible();
  await page.evaluate(() => { window.__alpineShred.tricks.bankedScore = 19000; });
  await page.keyboard.press('KeyP');
  await expect(page.locator('#result-overlay')).toBeVisible();
  await page.locator('#btn-menu').click();
  await expect(page.locator('#menu-overlay')).toBeVisible();
  save = await readSave(page);
  expect(save.bestScoreEndless).toBe(19000);
  expect(save.bestScoreSlopestyle).toBe(9000);
  expect(save.bestMedal).toBe('BRONZE');
  expect(save.unlockedSkins).toContain('neon-park');
  await expect(page.locator('#stat-best-score')).toHaveText('19,000');
  await expect(page.locator('#stat-best-medal')).toHaveText('BRONZE');

  expect(errors).toEqual([]);
});

test('Daily Descent: seeded 1,500m course, theme lighting, pause map and daily records', async ({ page }) => {
  const errors = collectErrors(page);
  await openMenu(page, {
    bestScoreSlopestyle: 0,
    bestScoreEndless: 0,
    bestCombo: 0,
    bestMedal: 'NONE',
    unlockedSkins: ['alpine-pro'],
    selectedSkin: 'alpine-pro',
    selectedGear: 'snowboard',
    selectedMode: 'slopestyle',
    lighting: 'sunset',
    graphics: 'high',
    muted: true,
    tutorialSeen: true,
    language: 'en'
  });

  const daily = await page.evaluate(() => window.__alpineShred.dailyToday());
  const browserDay = await page.evaluate(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  });
  expect(daily.dateKey).toBe(browserDay);
  expect(daily.finishDist).toBe(1500);
  expect(['noon', 'sunset', 'night']).toContain(daily.lighting);
  expect(daily.seed).toBeGreaterThan(0);
  await expect(page.locator('#daily-mode-sub')).not.toBeEmpty();

  /* Select Daily: the button advertises the theme and the map shows the 1.5 km course */
  await page.locator('#mode-daily-btn').click();
  await expect(page.locator('#mode-daily-btn')).toHaveClass(/active/);
  await expect(page.locator('#mode-daily-btn')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-mode="slopestyle"]')).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('#mode-daily-btn')).toHaveAttribute('aria-label', /Daily Descent — .+, 1,500 m/);
  await page.locator('#btn-map').click();
  await expect(page.locator('#map-overlay')).toBeVisible();
  await expect(page.locator('.map-chip-daily')).toBeVisible();
  await expect(page.locator('#map-meta')).toContainText('1,500 m');
  await expect(page.locator('#map-rider')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(page.locator('#map-overlay')).toBeHidden();

  /* Start: daily lighting theme and layout seed are applied */
  await page.locator('#btn-start-run').click();
  await expect(page.locator('#hud')).toBeVisible();
  await expect(page.locator('#hud-mode-badge')).toHaveText('DAILY');
  await expect(page.locator('#hud-distance')).toContainText('LEFT');
  await expect(page.locator('#hud-line')).not.toBeEmpty();
  await expect.poll(() => page.evaluate(() => window.__alpineShred.sceneMgr.activePreset)).toBe(daily.lighting);
  await expect(page.locator('#btn-lighting')).toHaveAttribute('aria-label', `Lighting preset: ${daily.lighting}`);
  const world = await page.evaluate(() => ({
    seed: window.__alpineShred.chunks.layoutSeed,
    mode: window.__alpineShred.chunks.mode,
    modePhys: window.__alpineShred.physics.mode
  }));
  expect(world).toEqual({ seed: daily.seed, mode: 'daily', modePhys: 'daily' });

  /* Pause map: shows the rider marker above the pause dialog; Esc returns to pause */
  await page.keyboard.press('KeyP');
  await expect(page.locator('#result-overlay')).toBeVisible();
  await expect(page.locator('#result-title')).toHaveText('LODGE BREAK');
  await page.locator('#btn-map-result').click();
  await expect(page.locator('#map-overlay')).toBeVisible();
  await expect(page.locator('#map-rider')).toHaveCount(1);
  await page.keyboard.press('Escape');
  await expect(page.locator('#map-overlay')).toBeHidden();
  await expect(page.locator('#result-overlay')).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.activeElement && document.activeElement.id)).toBe('btn-map-result');
  await page.locator('#btn-resume').click();
  await expect(page.locator('#result-overlay')).toBeHidden();
  await expect(page.locator('#hud')).toBeVisible();

  /* Abandoned daily run: pausing and leaving does NOT record anything */
  await page.evaluate(() => { window.__alpineShred.tricks.bankedScore = 5000; });
  await page.keyboard.press('KeyP');
  await expect(page.locator('#result-overlay')).toBeVisible();
  await page.locator('#btn-menu').click();
  await expect(page.locator('#menu-overlay')).toBeVisible();
  let save = await readSave(page);
  expect(save.dailyDate || '').toBe('');
  expect(save.dailyBestScore || 0).toBe(0);
  expect(save.dailyStreak || 0).toBe(0);
  expect(save.bestScoreSlopestyle || 0).toBe(0);
  /* Menu lighting returns to the player's own preference */
  await expect(page.locator('#btn-lighting')).toHaveAttribute('aria-label', 'Lighting preset: sunset');

  /* Completed daily run at 1,500 m: new daily best + streak + skin unlock */
  await page.locator('#btn-start-run').click();
  await expect(page.locator('#hud')).toBeVisible();
  await page.evaluate(() => {
    const a = window.__alpineShred;
    a.tricks.bankedScore = 7000;
    a.tricks.bestCombo = 1500;
    a.physics.pos.z = -1502;
  });
  await expect(page.locator('#result-overlay')).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('#result-kicker')).toContainText('DAILY DESCENT');
  await expect(page.locator('#result-title')).toHaveText('NEW DAILY BEST!');
  await expect(page.locator('#res-score')).toHaveText('7,000');
  await expect(page.locator('#res-daily-note')).toContainText('1-day streak');
  await expect(page.locator('#res-unlock-note')).toContainText('Glacier Mint');
  save = await readSave(page);
  expect(save.dailyDate).toBe(daily.dateKey);
  expect(save.dailyBestScore).toBe(7000);
  expect(save.dailyBestCombo).toBe(1500);
  expect(save.dailyStreak).toBe(1);
  expect(save.bestMedal).toBe('NONE');
  expect(save.bestScoreSlopestyle).toBe(0);
  expect(save.unlockedSkins).toContain('glacier-mint');
  expect(save.lighting).toBe('sunset');

  /* Replay the same day with a lower score: daily complete, best kept, no new best */
  await page.locator('#btn-retry').click();
  await expect(page.locator('#hud')).toBeVisible();
  await page.evaluate(() => {
    const a = window.__alpineShred;
    a.tricks.bankedScore = 4000;
    a.tricks.bestCombo = 700;
    a.physics.pos.z = -1502;
  });
  await expect(page.locator('#result-overlay')).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('#result-title')).toHaveText('DAILY COMPLETE');
  await expect(page.locator('#res-daily-note')).toContainText('1-day streak');
  save = await readSave(page);
  expect(save.dailyBestScore).toBe(7000);
  expect(save.dailyBestCombo).toBe(1500);
  expect(save.dailyStreak).toBe(1);

  await page.locator('#btn-menu').click();
  await expect(page.locator('#menu-overlay')).toBeVisible();
  await expect(page.locator('#stat-daily-best')).toHaveText('7,000');
  await expect(page.locator('#daily-stat-label')).toHaveAttribute('data-streak', '1');
  await expect(page.locator('#stat-best-medal')).toHaveText('NONE');

  expect(errors).toEqual([]);
});

test('Mountain Map layout, PWA shortcuts and full IT/EN switch with persistence', async ({ page }) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 844, height: 390 });

  /* Fresh start so the reload at the end proves the language preference persists */
  await page.goto(APP);
  await expect(page.locator('#menu-overlay')).toBeVisible({ timeout: 45_000 });
  await page.evaluate(([key, data]) => localStorage.setItem(key, JSON.stringify(data)), [SAVE_KEY, {
    bestScoreSlopestyle: 12345,
    bestScoreEndless: 4400,
    bestCombo: 5600,
    bestMedal: 'SILVER',
    unlockedSkins: ['alpine-pro', 'glacier-mint'],
    selectedSkin: 'glacier-mint',
    selectedGear: 'skis',
    selectedMode: 'slopestyle',
    lighting: 'sunset',
    graphics: 'high',
    muted: true,
    tutorialSeen: true,
    language: 'en'
  }]);
  await page.reload();
  await expect(page.locator('#menu-overlay')).toBeVisible({ timeout: 45_000 });
  await expect(page.locator('#stat-best-score')).toHaveText('12,345');

  /* PWA manifest advertises the three shortcuts */
  const manifestRes = await page.request.get('/games/alpine-shred-pwa/dist/manifest.webmanifest');
  expect(manifestRes.ok()).toBe(true);
  const manifest = await manifestRes.json();
  const shortcuts = manifest.shortcuts || [];
  expect(shortcuts).toHaveLength(3);
  expect(shortcuts.map((s) => s.url)).toEqual(['./?mode=slopestyle', './?mode=daily', './?mode=endless']);
  expect(shortcuts[1].name).toBe('Daily Descent');

  /* PWA screenshots are listed in the manifest and served from the build */
  const screenshots = manifest.screenshots || [];
  expect(screenshots).toHaveLength(2);
  for (const shot of screenshots) {
    expect(shot.sizes).toBe('1280x720');
    expect(shot.type).toBe('image/png');
    expect(shot.form_factor).toBe('wide');
    const res = await page.request.get(`/games/alpine-shred-pwa/dist/${shot.src}`);
    expect(res.ok()).toBe(true);
    expect((await res.body()).length).toBeGreaterThan(50000);
  }

  /* Service worker registers an offline navigation fallback for shortcuts (?mode=...) */
  const swRes = await page.request.get('/games/alpine-shred-pwa/dist/sw.js');
  expect(swRes.ok()).toBe(true);
  const swText = await swRes.text();
  expect(swText).toContain('NavigationRoute');
  expect(swText).toContain('alpine-shred-pwa-2.0.0');

  /* Menu dialog opens focused on the primary action and segmented groups expose aria-pressed */
  await expect(page.locator('#btn-start-run')).toBeFocused();
  await expect(page.locator('#mode-select')).toHaveAttribute('aria-labelledby', 'lbl-mode');
  await expect(page.locator('[data-mode="slopestyle"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-mode="endless"]')).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('#btn-reset-save')).toHaveText('RESET PROGRESS');

  /* Mountain Map from the menu: fits 844×390 and is generated from the deterministic terrain */
  await page.locator('#btn-map').click();
  await expect(page.locator('#map-overlay')).toBeVisible();
  await expect(page.locator('#map-title')).toHaveText('MOUNTAIN MAP');
  await expect(page.locator('#map-meta')).toContainText('Slopestyle');
  await expect(page.locator('#map-meta')).toContainText('2,500 m');
  expect(await page.locator('.map-zone').count()).toBeGreaterThanOrEqual(6);
  expect(await page.locator('.map-kicker').count()).toBeGreaterThan(10);
  expect(await page.locator('.map-rail').count()).toBeGreaterThan(5);
  expect(await page.locator('.map-gate').count()).toBeGreaterThan(5);
  expect(await page.locator('.map-tree').count()).toBeGreaterThan(10);
  await expect(page.locator('#map-route')).toContainText('Curated lines');
  await expect(page.locator('#map-route')).toContainText('KICKER → RAIL');
  await expect(page.locator('#map-rider')).toHaveCount(0);
  const mapFit = await page.evaluate(() => {
    const card = document.querySelector('.map-card');
    const rect = card.getBoundingClientRect();
    const svg = document.querySelector('#map-svg-wrap svg').getBoundingClientRect();
    return {
      top: rect.top,
      bottom: rect.bottom,
      vh: window.innerHeight,
      scrollH: card.scrollHeight,
      clientH: card.clientHeight,
      svgW: svg.width,
      svgH: svg.height
    };
  });
  expect(mapFit.top).toBeGreaterThanOrEqual(0);
  expect(mapFit.bottom).toBeLessThanOrEqual(mapFit.vh + 1);
  expect(mapFit.scrollH).toBeLessThanOrEqual(mapFit.clientH + 2);
  expect(mapFit.svgW).toBeGreaterThan(300);
  expect(mapFit.svgH).toBeGreaterThan(80);
  await page.keyboard.press('Escape');
  await expect(page.locator('#map-overlay')).toBeHidden();
  await expect(page.locator('#menu-overlay')).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.activeElement && document.activeElement.id)).toBe('btn-map');

  /* Switch to Italian: every visible string reacts */
  await page.locator('.lang-btn[data-lang="it"]').click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'it');
  await expect(page.locator('#btn-start-run')).toHaveText('PARTENZA');
  await expect(page.locator('#btn-help')).toHaveText('COME SI GIOCA');
  await expect(page.locator('#btn-map')).toHaveText('CARTA DELLA MONTAGNA');
  await expect(page.locator('#btn-reset-save')).toHaveText('AZZERA PROGRESSI');
  await expect(page.locator('#stat-best-medal')).toHaveText('ARGENTO');
  await expect(page.locator('#stat-best-score')).toHaveText('12.345');
  await expect(page.locator('#mode-daily-btn')).toHaveAttribute('aria-label', /^Discesa del giorno — .+, 1[.,]?500 m$/);
  expect((await readSave(page)).language).toBe('it');

  /* Help tutorial in Italian */
  await page.locator('#btn-help').click();
  await expect(page.locator('#tutorial-overlay')).toBeVisible();
  await expect(page.locator('#tut-title')).toHaveText('SCAVA LA MONTAGNA');
  await expect(page.locator('#btn-tut-next')).toHaveText('AVANTI');
  await expect(page.locator('#btn-tut-skip')).toHaveText('CHIUDI');
  await page.locator('#btn-tut-next').click();
  await expect(page.locator('#tut-title')).toHaveText('OLLIE, SPIN E ATTERRA PULITO');
  await page.locator('#btn-tut-skip').click();
  await expect(page.locator('#tutorial-overlay')).toBeHidden();

  /* Map in Italian */
  await page.locator('#btn-map').click();
  await expect(page.locator('#map-title')).toHaveText('CARTA DELLA MONTAGNA');
  await expect(page.locator('#map-route')).toContainText('Linee curate');
  await expect(page.locator('#map-meta')).toContainText('Dislivello');
  await page.locator('#btn-map-close-2').click();
  await expect(page.locator('#map-overlay')).toBeHidden();

  /* Reload: the Italian choice persisted in localStorage */
  await page.reload();
  await expect(page.locator('#menu-overlay')).toBeVisible({ timeout: 45_000 });
  await expect(page.locator('html')).toHaveAttribute('lang', 'it');
  await expect(page.locator('#btn-start-run')).toHaveText('PARTENZA');
  await expect(page.locator('#stat-best-medal')).toHaveText('ARGENTO');
  await expect(page.locator('.lang-btn[data-lang="it"]')).toHaveAttribute('aria-pressed', 'true');

  /* And back to English */
  await page.locator('.lang-btn[data-lang="en"]').click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('#btn-start-run')).toHaveText('DROP IN');
  expect((await readSave(page)).language).toBe('en');

  expect(errors).toEqual([]);
});

test('result share card exports a 1080×1350 PNG and pause keeps it hidden', async ({ page }) => {
  const errors = collectErrors(page);
  await openMenu(page, {
    bestScoreSlopestyle: 0,
    bestScoreEndless: 0,
    bestCombo: 0,
    bestMedal: 'NONE',
    unlockedSkins: ['alpine-pro'],
    selectedSkin: 'alpine-pro',
    selectedGear: 'snowboard',
    selectedMode: 'slopestyle',
    lighting: 'sunset',
    graphics: 'high',
    muted: true,
    tutorialSeen: true,
    language: 'en'
  });

  await page.locator('#btn-start-run').click();
  await expect(page.locator('#hud')).toBeVisible();

  /* Pausing focuses Resume and never offers the share action */
  await page.keyboard.press('KeyP');
  await expect(page.locator('#result-overlay')).toBeVisible();
  await expect(page.locator('#btn-share')).toBeHidden();
  await expect(page.locator('#btn-resume')).toBeFocused();
  await page.locator('#btn-resume').click();
  await expect(page.locator('#result-overlay')).toBeHidden();

  /* Finish a slopestyle run with a silver-medal score */
  await page.evaluate(() => {
    const a = window.__alpineShred;
    a.tricks.bankedScore = 21500;
    a.tricks.bestCombo = 5400;
    a.physics.pos.z = -2502;
  });
  await expect(page.locator('#result-overlay')).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('#result-title')).toHaveText('SILVER MEDAL!');
  await expect(page.locator('#btn-share')).toBeVisible();
  await expect(page.locator('#btn-retry')).toBeFocused();

  /* Force the download path (no native share sheet in headless browsers) */
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'canShare', { value: undefined, configurable: true });
    Object.defineProperty(navigator, 'share', { value: undefined, configurable: true });
  });
  const downloadPromise = page.waitForEvent('download', { timeout: 30_000 });
  await page.locator('#btn-share').click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe('alpine-shred-slopestyle-21500.png');
  await expect(page.locator('#btn-share')).toHaveText('SAVED!');
  await expect(page.locator('#btn-share')).toHaveAttribute('data-done', '1');
  await expect(page.locator('#sr-live')).toContainText('SAVED!');
  const cardPath = await download.path();
  expect(statSync(cardPath).size).toBeGreaterThan(20_000);
  const png = readFileSync(cardPath);
  expect(png.subarray(1, 4).toString('ascii')).toBe('PNG');
  expect(png.readUInt32BE(16)).toBe(1080);
  expect(png.readUInt32BE(20)).toBe(1350);

  expect(errors).toEqual([]);
});
