import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MEDAL_THRESHOLDS,
  computeMedal,
  defaultSaveData,
  loadSaveData,
  persistSaveData,
  recordRunResults,
  resetSaveData
} from '../src/engine/storage.ts';

const KEY = 'alpine_shred_pwa_save_v1';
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

test('computeMedal applies bronze, silver and gold thresholds', () => {
  assert.equal(computeMedal(0), 'NONE');
  assert.equal(computeMedal(MEDAL_THRESHOLDS.BRONZE - 1), 'NONE');
  assert.equal(computeMedal(MEDAL_THRESHOLDS.BRONZE), 'BRONZE');
  assert.equal(computeMedal(MEDAL_THRESHOLDS.SILVER), 'SILVER');
  assert.equal(computeMedal(MEDAL_THRESHOLDS.GOLD), 'GOLD');
  assert.equal(computeMedal(999_999), 'GOLD');
});

test('defaultSaveData starts clean with the tutorial unseen', () => {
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
});

test('loadSaveData falls back to defaults for empty or broken storage', () => {
  clearStorage();
  assert.deepEqual(loadSaveData(), defaultSaveData());
  store.set(KEY, '{not valid json');
  assert.deepEqual(loadSaveData(), defaultSaveData());
  store.set(KEY, '[]');
  assert.deepEqual(loadSaveData(), defaultSaveData());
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
    tutorialSeen: true
  }));
  const loaded = loadSaveData();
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

test('resetSaveData clears progress but keeps user preferences', () => {
  clearStorage();
  const save = defaultSaveData();
  save.selectedGear = 'skis';
  save.selectedMode = 'endless';
  save.lighting = 'sunset';
  save.graphics = 'high';
  save.muted = true;
  save.tutorialSeen = true;
  recordRunResults(save, 40000, 6000, 'slopestyle');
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
  assert.equal(save.selectedMode, 'endless');
  assert.equal(save.lighting, 'sunset');
  assert.equal(save.graphics, 'high');
  assert.equal(save.muted, true);
  assert.equal(save.tutorialSeen, true);
  const raw = JSON.parse(store.get(KEY)!);
  assert.equal(raw.bestScoreSlopestyle, 0);
  assert.equal(raw.selectedGear, 'skis');
});
