import test from 'node:test';
import assert from 'node:assert/strict';

import {
  LEGACY_V1_KEY,
  LEGACY_V2_KEY,
  STATE_KEY,
  defaultPrefs,
  defaultState,
  foodLabelKey,
  hasCompleteProfile,
  loadState,
  normalizeCustomDrinks,
  normalizeFavs,
  normalizeItem,
  normalizeItems,
  normalizePrefs,
  normalizeProfileState,
  normalizeState,
  parseBackup,
  parseStoredState,
  saveState,
  serializeBackup,
  sanitizeEmoji,
  sanitizeText
} from '../js/storage.js';
import { DRINKS, FOODS, resolveFavourite } from '../js/drinks.js';
import { grams, toMs } from '../js/model.js';

function memoryStorage() {
  const map = new Map();
  return {
    map,
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: (key) => map.delete(key)
  };
}

test('storage: default state and prefs are complete and stable', () => {
  assert.equal(STATE_KEY, 'pf.alcohol-tracker.state');
  assert.equal(LEGACY_V2_KEY, 'alcotracker_v2');
  assert.equal(LEGACY_V1_KEY, 'alcotracker_v1');
  assert.deepEqual(defaultPrefs(), { limit: 0.5, quality: 'high', reducedMotion: false });
  const s = defaultState();
  assert.equal(s.version, 2);
  assert.deepEqual(s.profile, { sex: 'male', weight: '', height: '', age: '', metab: 'medium' });
  assert.deepEqual(s.items, []);
  assert.deepEqual(s.favs, []);
  assert.deepEqual(s.customDrinks, []);
  assert.deepEqual(s.prefs, defaultPrefs());
  assert.equal(hasCompleteProfile(s.profile), false);
  assert.equal(hasCompleteProfile({ sex: 'male', weight: 70, height: 175, age: 30, metab: 'medium' }), true);
});

test('storage: prefs and profile normalization clamp invalid values', () => {
  assert.deepEqual(normalizePrefs({ limit: 0, quality: 'low', reducedMotion: 1 }), { limit: 0, quality: 'low', reducedMotion: true });
  assert.deepEqual(normalizePrefs({ limit: 0.8, quality: 'ultra', reducedMotion: 'yes' }), { limit: 0.5, quality: 'high', reducedMotion: true });
  assert.deepEqual(normalizePrefs(null), defaultPrefs());
  assert.deepEqual(normalizeProfileState({ sex: 'female', weight: '62.5', height: 168, age: 29.9, metab: 'slow' }), {
    sex: 'female', weight: 62.5, height: 168, age: 29, metab: 'slow'
  });
  assert.deepEqual(normalizeProfileState({ sex: 'robot', weight: 5, height: 500, age: 999, metab: 'x' }), {
    sex: 'male', weight: '', height: '', age: '', metab: 'medium'
  });
  assert.deepEqual(normalizeProfileState({ sex: 'female', weight: 60, height: 165, age: 16, metab: 'medium' }).age, 16, 'minor age is preserved so the block works');
});

test('storage: sanitizes text and emoji', () => {
  assert.equal(sanitizeText('  <b>Ciao</b>   mondo  '), 'bCiao/b mondo');
  assert.equal(sanitizeText(null), '');
  assert.equal(sanitizeEmoji('🍺'), '🍺');
  assert.equal(sanitizeEmoji('<script>'), '🍺');
  assert.equal(sanitizeEmoji('', '🍹'), '🍹');
});

test('storage: item normalization recomputes ethanol and rejects invalid rows', () => {
  const when = '2026-01-15T20:00:00.000Z';
  const beer = normalizeItem({ food: false, drinkId: 'beer-small', vol: 330, abv: 4.7, grams: 999, em: '🍺', nm: 'Birra piccola', t: when }, 0);
  assert.equal(beer.food, false);
  assert.equal(beer.drinkId, 'beer-small');
  assert.ok(Math.abs(beer.grams - grams(330, 4.7)) < 1e-9, 'grams recomputed from volume and ABV');
  assert.equal(beer.vol, 330);
  assert.equal(beer.abv, 4.7);
  assert.equal(beer.t, when);
  assert.ok(beer.id.startsWith('drink_'));

  const food = normalizeItem({ food: true, foodFactor: 0.2, t: when }, 1);
  assert.equal(food.food, true);
  assert.equal(food.foodFactor, 0.6);
  assert.equal(food.grams, 0);

  assert.equal(normalizeItem({ food: false, vol: 330, abv: 4.7, t: 'not-a-date' }), null);
  assert.equal(normalizeItem(null), null);
  assert.equal(normalizeItem({ food: false, vol: -1, abv: 4, t: when }), null);
  assert.equal(normalizeItem({ food: false, vol: 330, abv: -2, t: when }), null);

  const legacy = normalizeItem({ food: false, em: '🍷', nm: 'Vino <rosso>', grams: 12, t: when }, 2);
  assert.ok(legacy.vol > 0 && legacy.abv > 0);
  assert.equal(legacy.nm, 'Vino rosso');
  assert.ok(Math.abs(legacy.grams - 12) < 1e-9);

  const custom = normalizeCustomDrinks([{ id: 'gin-lemon', nm: 'Gin lemon', vol: 220, abv: 12, em: '🍹' }]);
  assert.equal(custom.length, 1);
  assert.equal(custom[0].id, 'custom_gin-lemon');
  const customItem = normalizeItem({ food: false, drinkId: custom[0].id, customId: custom[0].id, nm: 'Gin lemon', vol: 220, abv: 12, t: when, em: '🍹' }, 3, custom);
  assert.equal(customItem.drinkId, custom[0].id);
  assert.equal(customItem.customId, custom[0].id);
});

test('storage: items are sorted, deduplicated and capped', () => {
  const base = Date.UTC(2026, 0, 15, 20, 0, 0);
  const raw = [
    { id: 'b', food: false, vol: 330, abv: 4.7, t: new Date(base + 3600000).toISOString() },
    { id: 'a', food: false, vol: 330, abv: 4.7, t: new Date(base).toISOString() },
    { id: 'a', food: false, vol: 330, abv: 4.7, t: new Date(base + 7200000).toISOString() },
    { id: 'food', food: true, foodFactor: 0.7, t: new Date(base + 60000).toISOString() }
  ];
  const out = normalizeItems(raw);
  assert.equal(out.length, 4);
  assert.equal(out[0].id, 'a');
  assert.equal(out[1].id, 'food');
  assert.notEqual(out[2].id, out[3].id);
  assert.ok(toMs(out[0].t) <= toMs(out[1].t));
  assert.ok(toMs(out[2].t) <= toMs(out[3].t));
  const many = Array.from({ length: 520 }, (_, i) => ({
    id: `i${i}`, food: false, vol: 330, abv: 4.7, t: new Date(base + i * 60000).toISOString()
  }));
  const capped = normalizeItems(many);
  assert.equal(capped.length, 500);
  assert.equal(capped[0].id, 'i20', 'oldest rows are dropped');
});

test('storage: custom drinks and favourites are validated, including legacy indices', () => {
  const custom = normalizeCustomDrinks([
    { id: 'my-beer', nm: 'Birra <mia>', vol: 500, abv: 5.5, em: '🍺' },
    { id: 'my-beer', nm: 'Duplicate', vol: 330, abv: 4 },
    { nm: '', vol: 330, abv: 4 },
    { nm: 'Too strong', vol: 330, abv: 200 },
    { nm: 'Bad vol', vol: 0, abv: 4 },
    null
  ]);
  assert.equal(custom.length, 1);
  assert.equal(custom[0].id, 'custom_my-beer');
  assert.equal(custom[0].nm, 'Birra mia');
  const favs = normalizeFavs([
    'drink:0', 'food:1', 'drink:beer-small', 'drink:beer-small', 'custom:custom_my-beer',
    'drink:unknown', 'food:0.7', 'food:0.6', 'nonsense', null
  ], custom);
  assert.deepEqual(favs, ['drink:beer-small', 'food:0.8', 'custom:custom_my-beer', 'food:0.7', 'food:0.6']);
  assert.ok(FOODS.some((f) => f.factor === 0.8));
  assert.ok(DRINKS.some((d) => d.id === 'beer-small'));
  assert.ok(resolveFavourite('drink:beer-small').entry);
  assert.equal(resolveFavourite('drink:beer-small').entry.key, 'drinkBeerSmall');
  assert.equal(resolveFavourite('custom:custom_my-beer', custom).entry.nm, 'Birra mia');
  assert.equal(resolveFavourite('food:0.7').kind, 'food');
  assert.equal(resolveFavourite('food:0.7').entry.factor, 0.7);
  assert.equal(resolveFavourite('drink:nope'), null);
  assert.ok(normalizeFavs(new Array(80).fill('drink:beer-small')).length === 1);
  const manyFavs = normalizeFavs(DRINKS.map((d) => `drink:${d.id}`).concat(FOODS.map((f) => `food:${f.factor}`)));
  assert.equal(manyFavs.length, 19);
  assert.equal(resolveFavourite('food:0.9').entry.key, 'foodSnack');
  assert.equal(foodLabelKey(0.6), 'foodAbundant');
});

test('storage: normalizes legacy flat state and migrates v2/v1', () => {
  const base = Date.UTC(2026, 0, 15, 20, 0, 0);
  const legacyV2 = JSON.stringify({
    sex: 'female', weight: 61, height: 167, age: 29, metab: 'slow',
    items: [
      { food: false, em: '🍺', nm: 'Birra piccola', vol: 330, abv: 4.7, grams: 12.24, t: new Date(base).toISOString() },
      { food: true, nm: 'Pasto completo', foodFactor: 0.7, grams: 0, t: new Date(base + 60000).toISOString() }
    ],
    favs: ['drink:0', 'food:1', 'food:1']
  });
  const parsed = parseStoredState(null, legacyV2, null);
  assert.equal(parsed.migratedFrom, 'alcotracker_v2');
  assert.equal(parsed.state.profile.sex, 'female');
  assert.equal(parsed.state.profile.weight, 61);
  assert.equal(parsed.state.items.length, 2);
  assert.deepEqual(parsed.state.favs, ['drink:beer-small', 'food:0.8']);
  assert.deepEqual(parsed.state.prefs, defaultPrefs());

  const parsedV1 = parseStoredState(null, null, legacyV2);
  assert.equal(parsedV1.migratedFrom, 'alcotracker_v1');
  assert.equal(parsedV1.state.profile.age, 29);

  const current = JSON.stringify({ version: 2, profile: { sex: 'male', weight: 80, height: 180, age: 40, metab: 'fast' }, items: [], favs: [], customDrinks: [], prefs: { limit: 0, quality: 'low', reducedMotion: true } });
  const fromNew = parseStoredState(current, legacyV2, null);
  assert.equal(fromNew.migratedFrom, null);
  assert.equal(fromNew.state.profile.weight, 80);
  assert.equal(fromNew.state.prefs.limit, 0);

  const corrupt = parseStoredState('{bad', '[1,2]', null);
  assert.equal(corrupt.migratedFrom, null);
  assert.deepEqual(corrupt.state, defaultState());

  const weird = normalizeState({ profile: 'x', items: 'x', favs: {}, customDrinks: 4, prefs: [] });
  assert.deepEqual(weird, defaultState());
});

test('storage: loadState/saveState use the pf key and roundtrip', () => {
  const store = memoryStorage();
  assert.deepEqual(loadState(store).state, defaultState());
  const state = normalizeState({
    profile: { sex: 'male', weight: 70, height: 175, age: 30, metab: 'medium' },
    items: [{ food: false, drinkId: 'beer-small', vol: 330, abv: 4.7, t: new Date().toISOString() }],
    favs: ['drink:beer-small', 'food:0.7'],
    customDrinks: [{ id: 'custom_x', nm: 'X', vol: 100, abv: 10, em: '🍹' }],
    prefs: { limit: 0, quality: 'balanced', reducedMotion: true }
  });
  assert.equal(saveState(state, store), true);
  assert.ok(store.map.has(STATE_KEY));
  // Legacy keys are ignored when the new key exists.
  store.setItem(LEGACY_V2_KEY, JSON.stringify({ sex: 'female', weight: 50, height: 160, age: 22, items: [], favs: [] }));
  const loaded = loadState(store);
  assert.equal(loaded.migratedFrom, null);
  assert.deepEqual(loaded.state, state);

  const migratedStore = memoryStorage();
  migratedStore.setItem(LEGACY_V2_KEY, JSON.stringify({ sex: 'male', weight: 70, height: 175, age: 30, metab: 'medium', items: [], favs: [] }));
  const migrated = loadState(migratedStore);
  assert.equal(migrated.migratedFrom, 'alcotracker_v2');
  assert.equal(migrated.state.profile.weight, 70);

  const brokenStore = {
    getItem: () => { throw new Error('denied'); },
    setItem: () => { throw new Error('denied'); }
  };
  assert.deepEqual(loadState(brokenStore).state, defaultState());
  assert.equal(saveState(state, brokenStore), false);
});

test('storage: backup serialization and import validation', () => {
  const state = normalizeState({
    profile: { sex: 'female', weight: 60, height: 165, age: 28, metab: 'slow' },
    items: [{ food: false, drinkId: 'wine-red', vol: 125, abv: 13, t: new Date().toISOString() }],
    favs: ['drink:wine-red'],
    customDrinks: [],
    prefs: { limit: 0, quality: 'low', reducedMotion: true }
  });
  const text = serializeBackup(state, new Date('2026-12-29T10:00:00Z'));
  const parsed = JSON.parse(text);
  assert.equal(parsed.app, 'alcohol-tracker');
  assert.equal(parsed.format, 1);
  assert.equal(parsed.exportedAt, '2026-12-29T10:00:00.000Z');
  assert.deepEqual(parseBackup(text), state);
  assert.deepEqual(parseBackup(parsed), state);
  assert.deepEqual(parseBackup(state), state);
  assert.equal(parseBackup('{oops'), null);
  assert.equal(parseBackup(JSON.stringify({ app: 'other', state })), null);
  assert.equal(parseBackup(JSON.stringify({ foo: 'bar' })), null);
  assert.equal(parseBackup(null), null);
});
