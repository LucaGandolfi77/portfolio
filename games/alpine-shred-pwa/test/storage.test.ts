import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MEDAL_THRESHOLDS,
  computeMedal,
  defaultSaveData,
  loadSaveData,
  persistSaveData,
  recordDailyResult,
  recordRunResults,
  resetSaveData
} from '../src/engine/storage.ts';

const KEY = 'alpine_shred_pwa_save_v1';
const TODAY = '2026-12-19';
const store = new Map<string, string>();
(globalThis as unknown as { window: unknown }).window = {
  localStorage: {
    getItem: (key: string) => (store.has(key) ? store.get(key)! : null),
    setItem: (key: string, value: string) => { store.set(key, String(value)); },
    removeItem: (key: string) => { store.delete(key); },
    clear: () => { store.clear(); }
  }
};

function clearStorage(): void {
  store.clear();
}

function load(browserLanguage = 'en-US') {
  return loadSaveData(TODAY, browserLanguage);
}

test('computeMedal applies bronze, silver and gold thresholds', () => {
  assert.equal(computeMedal(0), 'NONE');
  assert.equal(computeMedal(MEDAL_THRESHOLDS.BRONZE - 1), 'NONE');
  assert.equal(computeMedal(MEDAL_THRESHOLDS.BRONZE), 'BRONZE');
  assert.equal(computeMedal(MEDAL_THRESHOLDS.SILVER), 'SILVER');
  assert.equal(computeMedal(MEDAL_THRESHOLDS.GOLD), 'GOLD');
  assert.equal(computeMedal(999_999), 'GOLD');
});

test('defaultSaveData starts clean with the tutorial unseen and daily empty', () => {
  const fresh = defaultSaveData();
  assert.equal(fresh.bestScoreSlopestyle, 0);
  assert.equal(fresh.bestScoreEndless, 0);
  assert.equal(fresh.bestCombo, 0);
  assert.equal(fresh.bestMedal, 'NONE');
  assert.deepEqual(fresh.unlockedSkins, ['alpine-pro']);
  assert.equal(fresh.selectedSkin, 'alpine-pro');
  assert.equal(fresh.selectedGear, 'snowboard');
  assert.equal(fresh.selectedMode, 'slopestyle');
  assert.equal(fresh.lighting, 'noon');
  assert.equal(fresh.graphics, 'medium');
  assert.equal(fresh.muted, false);
  assert.equal(fresh.tutorialSeen, false);
  assert.equal(fresh.language, 'en');
  assert.equal(fresh.dailyDate, '');
  assert.equal(fresh.dailyBestScore, 0);
  assert.equal(fresh.dailyBestCombo, 0);
  assert.equal(fresh.dailyStreak, 0);
});

test('loadSaveData falls back to defaults for empty or broken storage', () => {
  clearStorage();
  assert.deepEqual(load(), defaultSaveData('en'));
  assert.equal(load('it-IT').language, 'it');
  assert.equal(load('fr-FR').language, 'en');
  store.set(KEY, '{not valid json');
  assert.deepEqual(load(), defaultSaveData('en'));
  store.set(KEY, '[]');
  assert.deepEqual(load(), defaultSaveData('en'));
});

test('loadSaveData sanitises corrupt and partial fields', () => {
  clearStorage();
  store.set(KEY, JSON.stringify({
    bestScoreSlopestyle: 'oops',
    bestScoreEndless: -50,
    bestCombo: 1234.9,
    bestMedal: 'PLATINUM',
    unlockedSkins: ['glacier-mint', 'bogus-skin', 42],
    selectedSkin: 'summit-gold',
    selectedGear: 'warp',
    selectedMode: 'endless',
    lighting: 'night',
    graphics: 'ultra',
    muted: 'yes',
    tutorialSeen: true,
    language: 'de',
    dailyDate: 'not-a-date',
    dailyBestScore: -10,
    dailyBestCombo: 'many',
    dailyStreak: -3
  }));
  const loaded = load('it-IT');
  assert.equal(loaded.bestScoreSlopestyle, 0);
  assert.equal(loaded.bestScoreEndless, 0);
  assert.equal(loaded.bestCombo, 1234);
  assert.equal(loaded.bestMedal, 'NONE');
  assert.deepEqual(loaded.unlockedSkins, ['alpine-pro', 'glacier-mint']);
  assert.equal(loaded.selectedSkin, 'alpine-pro');
  assert.equal(loaded.selectedGear, 'snowboard');
  assert.equal(loaded.selectedMode, 'endless');
  assert.equal(loaded.lighting, 'night');
  assert.equal(loaded.graphics, 'medium');
  assert.equal(loaded.muted, false);
  assert.equal(loaded.tutorialSeen, true);
  // Invalid stored language falls back to the browser language
  assert.equal(loaded.language, 'it');
  assert.equal(loaded.dailyDate, '');
  assert.equal(loaded.dailyBestScore, 0);
  assert.equal(loaded.dailyBestCombo, 0);
  assert.equal(loaded.dailyStreak, 0);
});

test('loadSaveData accepts daily mode and a stored language', () => {
  clearStorage();
  store.set(KEY, JSON.stringify({
    ...defaultSaveData('en'),
    selectedMode: 'daily',
    language: 'it'
  }));
  const loaded = load('en-US');
  assert.equal(loaded.selectedMode, 'daily');
  assert.equal(loaded.language, 'it');
});

test('loadSaveData normalises daily records across calendar days', () => {
  clearStorage();
  const base = defaultSaveData('en');

  // Same day: score and streak survive
  store.set(KEY, JSON.stringify({ ...base, dailyDate: TODAY, dailyBestScore: 5000, dailyBestCombo: 900, dailyStreak: 0 }));
  let loaded = load();
  assert.equal(loaded.dailyBestScore, 5000);
  assert.equal(loaded.dailyBestCombo, 900);
  assert.equal(loaded.dailyStreak, 1);

  // Yesterday: score resets, streak stays alive
  store.set(KEY, JSON.stringify({ ...base, dailyDate: '2026-12-18', dailyBestScore: 5000, dailyBestCombo: 900, dailyStreak: 2 }));
  loaded = load();
  assert.equal(loaded.dailyDate, '2026-12-18');
  assert.equal(loaded.dailyBestScore, 0);
  assert.equal(loaded.dailyBestCombo, 0);
  assert.equal(loaded.dailyStreak, 2);

  // Older than yesterday: streak is dead
  store.set(KEY, JSON.stringify({ ...base, dailyDate: '2026-12-15', dailyBestScore: 5000, dailyBestCombo: 900, dailyStreak: 2 }));
  loaded = load();
  assert.equal(loaded.dailyBestScore, 0);
  assert.equal(loaded.dailyStreak, 0);
});

test('recordRunResults keeps slopestyle and endless records separate', () => {
  clearStorage();
  const save = defaultSaveData();

  const style = recordRunResults(save, 9000, 2400, 'slopestyle');
  assert.equal(style.medal, 'BRONZE');
  assert.equal(save.bestScoreSlopestyle, 9000);
  assert.equal(save.bestScoreEndless, 0);
  assert.equal(save.bestMedal, 'BRONZE');
  assert.equal(save.bestCombo, 2400);
  assert.deepEqual(style.newlyUnlocked, ['Glacier Mint']);

  const endless = recordRunResults(save, 21000, 5200, 'endless');
  assert.equal(endless.medal, 'NONE');
  assert.equal(save.bestScoreSlopestyle, 9000);
  assert.equal(save.bestScoreEndless, 21000);
  assert.equal(save.bestMedal, 'BRONZE');
  assert.equal(save.bestCombo, 5200);
  assert.deepEqual(endless.newlyUnlocked, ['Neon Park']);

  const worse = recordRunResults(save, 1000, 100, 'slopestyle');
  assert.equal(worse.medal, 'NONE');
  assert.equal(save.bestScoreSlopestyle, 9000);
  assert.equal(save.bestCombo, 5200);

  const gold = recordRunResults(save, 33000, 100, 'slopestyle');
  assert.equal(gold.medal, 'GOLD');
  assert.equal(save.bestMedal, 'GOLD');
  assert.deepEqual(gold.newlyUnlocked, ['Summit Gold']);
  assert.equal(save.unlockedSkins.length, 4);

  const raw = JSON.parse(store.get(KEY)!);
  assert.equal(raw.bestScoreSlopestyle, 33000);
  assert.equal(raw.bestScoreEndless, 21000);
  assert.equal(raw.bestMedal, 'GOLD');
});

test('recordRunResults clamps invalid scores and never deducts records', () => {
  clearStorage();
  const save = defaultSaveData();
  const invalid = recordRunResults(save, Number.NaN, -10, 'slopestyle');
  assert.equal(invalid.medal, 'NONE');
  assert.equal(save.bestScoreSlopestyle, 0);
  assert.equal(save.bestCombo, 0);
  recordRunResults(save, 8500, 900, 'slopestyle');
  recordRunResults(save, -200, -50, 'slopestyle');
  assert.equal(save.bestScoreSlopestyle, 8500);
  assert.equal(save.bestCombo, 900);
});

test('recordDailyResult records today best, streak and unlocks without touching medals', () => {
  clearStorage();
  const save = defaultSaveData();

  const first = recordDailyResult(save, '2026-12-19', 7000, 1500);
  assert.equal(first.isNewBest, true);
  assert.equal(first.dailyBest, 7000);
  assert.equal(first.streak, 1);
  assert.equal(save.dailyDate, '2026-12-19');
  assert.equal(save.dailyBestScore, 7000);
  assert.equal(save.dailyBestCombo, 1500);
  assert.equal(save.bestCombo, 1500);
  assert.equal(save.bestMedal, 'NONE');
  assert.equal(save.bestScoreSlopestyle, 0);
  assert.equal(save.bestScoreEndless, 0);
  assert.deepEqual(first.newlyUnlocked, ['Glacier Mint']);
  assert.equal(JSON.parse(store.get(KEY)!).dailyBestScore, 7000);

  // Same day, worse run: no new best, streak unchanged
  const worse = recordDailyResult(save, '2026-12-19', 5000, 400);
  assert.equal(worse.isNewBest, false);
  assert.equal(worse.dailyBest, 7000);
  assert.equal(worse.streak, 1);
  assert.equal(save.bestCombo, 1500);

  // Same day, better run: new best + newer combo
  const better = recordDailyResult(save, '2026-12-19', 9500, 2600);
  assert.equal(better.isNewBest, true);
  assert.equal(better.dailyBest, 9500);
  assert.equal(better.dailyBestCombo, 2600);
  assert.equal(save.bestCombo, 2600);

  // Next day: streak continues, daily best restarts from the new run
  const nextDay = recordDailyResult(save, '2026-12-20', 4000, 800);
  assert.equal(nextDay.isNewBest, true);
  assert.equal(nextDay.dailyBest, 4000);
  assert.equal(nextDay.dailyBestCombo, 800);
  assert.equal(nextDay.streak, 2);
  assert.equal(save.dailyDate, '2026-12-20');
  assert.equal(save.bestCombo, 2600);

  // Gap resets the streak but keeps a fresh daily best
  const afterGap = recordDailyResult(save, '2026-12-23', 3000, 500);
  assert.equal(afterGap.streak, 1);
  assert.equal(afterGap.dailyBest, 3000);
  assert.equal(save.bestMedal, 'NONE');

  // Zero score still counts as a played day but is not a "new best"
  const zero = recordDailyResult(save, '2026-12-24', 0, 0);
  assert.equal(zero.isNewBest, false);
  assert.equal(zero.streak, 2);
  assert.equal(save.dailyBestScore, 0);
});

test('resetSaveData clears progress and daily records but keeps preferences', () => {
  clearStorage();
  const save = defaultSaveData();
  save.selectedGear = 'skis';
  save.selectedMode = 'daily';
  save.lighting = 'sunset';
  save.graphics = 'high';
  save.muted = true;
  save.tutorialSeen = true;
  save.language = 'it';
  recordRunResults(save, 40000, 6000, 'slopestyle');
  recordDailyResult(save, '2026-12-19', 12000, 3000);
  save.selectedSkin = 'summit-gold';
  persistSaveData(save);

  resetSaveData(save);
  assert.equal(save.bestScoreSlopestyle, 0);
  assert.equal(save.bestScoreEndless, 0);
  assert.equal(save.bestCombo, 0);
  assert.equal(save.bestMedal, 'NONE');
  assert.deepEqual(save.unlockedSkins, ['alpine-pro']);
  assert.equal(save.selectedSkin, 'alpine-pro');
  assert.equal(save.selectedGear, 'skis');
  assert.equal(save.selectedMode, 'daily');
  assert.equal(save.lighting, 'sunset');
  assert.equal(save.graphics, 'high');
  assert.equal(save.muted, true);
  assert.equal(save.tutorialSeen, true);
  assert.equal(save.language, 'it');
  assert.equal(save.dailyDate, '');
  assert.equal(save.dailyBestScore, 0);
  assert.equal(save.dailyBestCombo, 0);
  assert.equal(save.dailyStreak, 0);
  const raw = JSON.parse(store.get(KEY)!);
  assert.equal(raw.bestScoreSlopestyle, 0);
  assert.equal(raw.selectedGear, 'skis');
  assert.equal(raw.language, 'it');
});
