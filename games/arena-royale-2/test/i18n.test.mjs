import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const APP = resolve(dirname(fileURLToPath(import.meta.url)), '..');

// i18n imports store.js which reads localStorage at load time.
const map = new Map([['ar2.lang.v1', JSON.stringify('it')]]);
globalThis.localStorage = {
  getItem: (k) => (map.has(k) ? map.get(k) : null),
  setItem: (k, v) => map.set(k, String(v)),
  removeItem: (k) => map.delete(k)
};

const { DICT, t, hasKey } = await import('../js/i18n.js');

test('EN and IT dictionaries expose the same non-empty keys', () => {
  const en = Object.keys(DICT.en).sort();
  const it = Object.keys(DICT.it).sort();
  assert.deepEqual(en, it);
  assert.ok(en.length >= 90, `dictionary size ${en.length}`);
  for (const key of en) {
    assert.equal(typeof DICT.en[key], 'string', `en.${key}`);
    assert.equal(typeof DICT.it[key], 'string', `it.${key}`);
    assert.ok(DICT.en[key].trim().length > 0, `en.${key} not empty`);
    assert.ok(DICT.it[key].trim().length > 0, `it.${key} not empty`);
  }
});

test('t() follows the selected language and falls back to the key', () => {
  assert.equal(t('diffEasy'), 'Facile');
  assert.equal(t('tabPlay'), 'Gioca');
  assert.equal(t('nonexistent_key'), 'nonexistent_key');
  assert.equal(hasKey('diffEasy'), true);
  assert.equal(hasKey('nonexistent_key'), false);
});

test('every data-i18n key in index.html exists in the dictionary', () => {
  const html = readFileSync(join(APP, 'index.html'), 'utf8');
  const keys = new Set();
  for (const match of html.matchAll(/data-i18n(?:-html|-title|-aria)?="([^"]+)"/g)) keys.add(match[1]);
  assert.ok(keys.size >= 30, `found ${keys.size} translated nodes`);
  for (const key of keys) {
    assert.ok(DICT.en[key], `missing en translation for ${key}`);
    assert.ok(DICT.it[key], `missing it translation for ${key}`);
  }
});

test('localized domain strings are covered', () => {
  const required = [
    'diffEasy', 'diffNormal', 'diffHard', 'diffLegend',
    'diffEasyDesc', 'diffNormalDesc', 'diffHardDesc', 'diffLegendDesc',
    'skinStandard', 'skinCrimson', 'skinShadow', 'skinGold',
    'enemyRunner', 'enemyBruiser', 'enemySniper', 'enemyBomber', 'enemyWarden', 'enemyCaptain',
    'secretKonami', 'hintKonami', 'secretGG', 'hintGG', 'secretChaos', 'hintChaos',
    'secretDuck', 'hintDuck', 'secretMonolith', 'hintMonolith', 'secretCaptain', 'hintCaptain',
    'pickupAmmo', 'pickupMedkit', 'pickupShield', 'pickupAdrenaline', 'pickupOverclock', 'pickupGrenade',
    'tabPlay', 'tabMissions', 'tabSecrets', 'chooseDifficulty', 'chooseSkin', 'chooseMission',
    'dailyChallenge', 'missionsDesc', 'secretsDesc', 'loadingModels', 'startGame',
    'missionComplete', 'dailyComplete', 'secretFound', 'bossIncoming', 'bossEnraged',
    'guideDash', 'guideGrenade', 'guideMedkit', 'guideSlots', 'chaosOn', 'chaosOff',
    'endMenu', 'playAgain', 'xpEarned', 'missionDone', 'dailyDone'
  ];
  for (const key of required) {
    assert.ok(DICT.en[key], `en.${key}`);
    assert.ok(DICT.it[key], `it.${key}`);
  }
});
