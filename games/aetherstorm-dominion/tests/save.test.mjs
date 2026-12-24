import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadProfile, saveProfile, SAVE_KEY, OLD_KEY, buy, perkBonuses, nightReward } from '../js/save.js';

const mem = (init = {}) => {
  const m = new Map(Object.entries(init));
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), m };
};

const OLD = {
  lang: 'it', honour: 12, unlockedWargear: ['helm'], equippedWargear: ['helm'], honorGuard: ['cov_paladin'],
  paintSchemes: {}, campaignFaction: 'covenant', campaignTurn: 4, sectors: [{ id: 'kaurava_1' }],
  wins: 5, losses: 2, totalSyncKills: 31,
};

test('fresh profile', () => {
  const s = mem();
  const p = loadProfile(s);
  assert.equal(p.unlocked, 1);
  assert.equal(p.sparks, 0);
  assert.ok(s.getItem(SAVE_KEY));
});

test('migrates an Aetherstorm: Dominion profile and keeps the old key', () => {
  const s = mem({ [OLD_KEY]: JSON.stringify(OLD) });
  const p = loadProfile(s);
  assert.equal(p.lang, 'it');
  assert.deepEqual(p.veteran, { wins: 5, losses: 2, syncKills: 31 });
  assert.equal(p.sparks, 13);
  assert.ok(s.getItem(SAVE_KEY), 'new key written');
  assert.ok(s.getItem(OLD_KEY), 'old key untouched');
  // second load reads the new key, no double bonus
  p.sparks = 1; saveProfile(s, p);
  assert.equal(loadProfile(s).sparks, 1);
});

test('corrupt saves fall back safely', () => {
  const s = mem({ [OLD_KEY]: '{not json', [SAVE_KEY]: 'garbage' });
  const p = loadProfile(s);
  assert.equal(p.unlocked, 1);
  const s2 = mem({ [SAVE_KEY]: JSON.stringify({ unlocked: 99, stars: [5, -1, 'x'], perks: ['bogus', 'pylon4'], difficulty: 'nope', sparks: -4 }) });
  const q = loadProfile(s2);
  assert.equal(q.unlocked, 12);
  assert.equal(q.stars[0], 3);
  assert.equal(q.stars[1], 0);
  assert.deepEqual(q.perks, ['pylon4']);
  assert.equal(q.difficulty, 'wind');
  assert.equal(q.sparks, 0);
});

test('storage that throws does not crash', () => {
  const bad = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); } };
  const p = loadProfile(bad);
  assert.equal(p.unlocked, 1);
});

test('shop respects cost and prerequisites', () => {
  const p = loadProfile(mem());
  p.sparks = 100;
  assert.equal(buy(p, 'pylon5'), false, 'needs pylon4');
  assert.ok(buy(p, 'pylon4'));
  assert.ok(buy(p, 'pylon5'));
  assert.equal(buy(p, 'pylon5'), false, 'already owned');
  assert.ok(buy(p, 'heart1'));
  assert.equal(perkBonuses(p.perks).beaconBonus, 4);
  assert.ok(nightReward(11, 3, 1) > nightReward(0, 1, 1));
});
