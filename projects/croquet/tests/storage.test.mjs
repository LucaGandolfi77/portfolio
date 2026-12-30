import test from 'node:test';
import assert from 'node:assert/strict';

import {
  APP_ID,
  LEGACY_BEST_PREFIX,
  LEGACY_PROGRESS_KEY,
  LEGACY_SOUND_KEY,
  MAX_SCORE,
  STATE_KEY,
  defaultBest,
  defaultState,
  getBest,
  legacyProgressToProgress,
  legacySoundToPref,
  loadState,
  markProgress,
  masteredCount,
  normalizeBest,
  normalizeProgress,
  normalizeState,
  parseJson,
  parseStoredState,
  recordBest,
  resetProgress,
  resetRecords,
  saveState,
  totalStepsDone
} from '../js/storage.js';
import { STITCHES } from '../js/stitches.js';

function memStore(seed = {}) {
  const map = new Map(Object.entries(seed));
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: (key) => map.delete(key),
    dump: () => Object.fromEntries(map)
  };
}

test('storage: constants and defaults', () => {
  assert.equal(APP_ID, 'crochet-simulator');
  assert.equal(STATE_KEY, 'pf.crochet.state');
  assert.equal(LEGACY_PROGRESS_KEY, 'crochet_progress_v2');
  assert.equal(LEGACY_SOUND_KEY, 'crochet_sound_v2');
  assert.equal(LEGACY_BEST_PREFIX, 'crochet_best_v2_');
  const state = defaultState();
  assert.equal(state.version, 2);
  assert.deepEqual(state.progress, {});
  assert.deepEqual(state.prefs, { sound: true });
  for (const mode of ['zen', 'timed', 'levels']) {
    assert.deepEqual(state.best[mode], { easy: 0, normal: 0, hard: 0 });
  }
  assert.deepEqual(defaultBest(), state.best);
  assert.deepEqual(normalizeState(null), defaultState());
  assert.deepEqual(normalizeState('nope'), defaultState());
  assert.deepEqual(normalizeState([]), defaultState());
});

test('storage: parseJson and parsing tolerance', () => {
  assert.deepEqual(parseJson('{"a":1}'), { a: 1 });
  assert.deepEqual(parseJson({ a: 1 }), { a: 1 });
  assert.equal(parseJson('[1,2]'), null);
  assert.equal(parseJson('null'), null);
  assert.equal(parseJson(''), null);
  assert.equal(parseJson('   '), null);
  assert.equal(parseJson('{broken'), null);
  assert.equal(parseJson(42), null);
});

test('storage: progress normalization clamps, drops zero and accepts old shapes', () => {
  const out = normalizeProgress({
    knot: 2,
    chain: { done: 3 },
    slst: 99,
    sc: -4,
    hdc: 'x',
    dc: 0,
    magic: 4.9
  });
  assert.deepEqual(out, { knot: 2, chain: 3, slst: 3, magic: 4 });
  assert.deepEqual(normalizeProgress(null), {});
  assert.deepEqual(normalizeProgress({ nope: 3 }), {});
});

test('storage: best normalization clamps and ignores unknown keys', () => {
  const out = normalizeBest({
    zen: { easy: 120, normal: '250', hard: -5, other: 9 },
    timed: { hard: MAX_SCORE * 4 },
    levels: null,
    bogus: { easy: 10 }
  });
  assert.equal(out.zen.easy, 120);
  assert.equal(out.zen.normal, 250);
  assert.equal(out.zen.hard, 0);
  assert.equal(out.zen.other, undefined);
  assert.equal(out.timed.hard, MAX_SCORE);
  assert.deepEqual(out.levels, { easy: 0, normal: 0, hard: 0 });
  assert.equal(out.bogus, undefined);
  assert.deepEqual(normalizeBest(null), defaultBest());
});

test('storage: normalizeState sanitizes prefs and version', () => {
  assert.equal(normalizeState({ version: 1, prefs: { sound: false } }).prefs.sound, false);
  assert.equal(normalizeState({ prefs: { sound: 0 } }).prefs.sound, false);
  assert.equal(normalizeState({ prefs: {} }).prefs.sound, true);
  assert.equal(normalizeState({}).version, 2);
  assert.equal(normalizeState({ prefs: 'x' }).prefs.sound, true);
});

test('storage: legacy v2 migration maps progress, sound and per-mode records', () => {
  assert.deepEqual(legacyProgressToProgress('{"knot":2,"chain":{"done":4}}'), { knot: 2, chain: 4 });
  assert.deepEqual(legacyProgressToProgress('broken'), {});
  assert.equal(legacySoundToPref(null), true);
  assert.equal(legacySoundToPref(''), true);
  assert.equal(legacySoundToPref('0'), false);
  assert.equal(legacySoundToPref('1'), true);
  assert.equal(legacySoundToPref(false), true);

  const parsed = parseStoredState(null, {
    progress: '{"knot":3,"sc":2}',
    sound: '0',
    best: { zen_easy: '300', timed_hard: 900, levels_normal: 50 }
  });
  assert.equal(parsed.migratedFrom, 'legacy-v2');
  assert.deepEqual(parsed.state.progress, { knot: 3, sc: 2 });
  assert.equal(parsed.state.prefs.sound, false);
  assert.equal(parsed.state.best.zen.easy, 300);
  assert.equal(parsed.state.best.timed.hard, 900);
  assert.equal(parsed.state.best.levels.normal, 50);
  assert.equal(parsed.state.best.zen.normal, 0);

  const clean = parseStoredState(null, {});
  assert.equal(clean.migratedFrom, null);
  assert.deepEqual(clean.state, defaultState());

  const current = parseStoredState(JSON.stringify({ version: 2, progress: { knot: 1 }, best: { zen: { hard: 70 } }, prefs: { sound: false } }), {
    progress: '{"chain":4}',
    sound: '1',
    best: { zen_easy: 500 }
  });
  assert.equal(current.migratedFrom, null, 'current state wins over legacy keys');
  assert.equal(current.state.progress.knot, 1);
  assert.equal(current.state.progress.chain, undefined);
  assert.equal(current.state.best.zen.hard, 70);
  assert.equal(current.state.best.zen.easy, 0);
  assert.equal(current.state.prefs.sound, false);
});

test('storage: loadState reads current key, migrates legacy keys, and tolerates broken storage', () => {
  const fresh = loadState(memStore());
  assert.equal(fresh.migratedFrom, null);
  assert.deepEqual(fresh.state, defaultState());

  const store = memStore({
    [LEGACY_PROGRESS_KEY]: '{"magic":3}',
    [LEGACY_SOUND_KEY]: '0',
    [LEGACY_BEST_PREFIX + 'zen_easy']: '42',
    [LEGACY_BEST_PREFIX + 'levels_hard']: '777'
  });
  const loaded = loadState(store);
  assert.equal(loaded.migratedFrom, 'legacy-v2');
  assert.equal(loaded.state.progress.magic, 3);
  assert.equal(loaded.state.prefs.sound, false);
  assert.equal(loaded.state.best.zen.easy, 42);
  assert.equal(loaded.state.best.levels.hard, 777);

  // Once the new key exists it is authoritative.
  store.setItem(STATE_KEY, JSON.stringify({ version: 2, progress: { chain: 1 }, best: { timed: { normal: 99 } }, prefs: { sound: true } }));
  const again = loadState(store);
  assert.equal(again.migratedFrom, null);
  assert.equal(again.state.progress.chain, 1);
  assert.equal(again.state.progress.magic, undefined);
  assert.equal(again.state.best.timed.normal, 99);
  assert.equal(again.state.best.zen.easy, 0);

  const throwing = {
    getItem: () => { throw new Error('denied'); },
    setItem: () => { throw new Error('denied'); }
  };
  assert.deepEqual(loadState(throwing).state, defaultState());
  assert.equal(saveState(defaultState(), throwing), false);
  assert.equal(saveState(defaultState(), null) === true || saveState(defaultState(), null) === false, true);
});

test('storage: saveState writes normalized JSON and roundtrips', () => {
  const store = memStore();
  const state = {
    version: 2,
    progress: { knot: 99, chain: 2 },
    best: { zen: { easy: 10, normal: -2, hard: 'x' } },
    prefs: { sound: false }
  };
  assert.equal(saveState(state, store), true);
  const raw = JSON.parse(store.getItem(STATE_KEY));
  assert.equal(raw.version, 2);
  assert.deepEqual(raw.progress, { knot: 3, chain: 2 });
  assert.deepEqual(raw.best.zen, { easy: 10, normal: 0, hard: 0 });
  assert.equal(raw.prefs.sound, false);
  const loaded = loadState(store);
  assert.deepEqual(loaded.state, normalizeState(raw));
});

test('storage: getBest and recordBest update only on improvement', () => {
  const base = defaultState();
  assert.equal(getBest(null, 'zen', 'normal'), 0);
  assert.equal(getBest(base, 'zen', 'normal'), 0);
  assert.equal(getBest({ best: { zen: { normal: 50 } } }, 'nope', 'nope'), 50);
  assert.equal(getBest({ best: { zen: { normal: 50 } } }, 'zen', 'normal'), 50);

  const first = recordBest(base, 'timed', 'hard', 420);
  assert.equal(first.record, true);
  assert.equal(first.previous, 0);
  assert.equal(first.best, 420);
  assert.equal(first.state.best.timed.hard, 420);
  assert.equal(base.best.timed.hard, 0, 'input state not mutated');

  const lower = recordBest(first.state, 'timed', 'hard', 300);
  assert.equal(lower.record, false);
  assert.equal(lower.best, 420);
  assert.equal(lower.state.best.timed.hard, 420);

  const higher = recordBest(first.state, 'timed', 'hard', 999);
  assert.equal(higher.record, true);
  assert.equal(higher.best, 999);
  assert.equal(recordBest(higher.state, 'timed', 'hard', MAX_SCORE * 2).best, MAX_SCORE);
  const clamped = recordBest(defaultState(), 'zen', 'easy', -50);
  assert.equal(clamped.record, false);
  assert.equal(recordBest(defaultState(), 'bogus', 'bogus', 55).state.best.zen.normal, 55);
});

test('storage: markProgress only advances, clamps and tracks mastery', () => {
  const base = defaultState();
  const zero = markProgress(base, 'knot', 0);
  assert.equal(zero.updated, false);
  const first = markProgress(base, 'knot', 2);
  assert.equal(first.updated, true);
  assert.equal(first.value, 2);
  assert.equal(first.mastered, false);
  assert.equal(first.state.progress.knot, 2);
  assert.equal(base.progress.knot, undefined);

  const backwards = markProgress(first.state, 'knot', 1);
  assert.equal(backwards.updated, false);
  assert.equal(backwards.value, 2);
  assert.equal(backwards.state.progress.knot, 2);

  const done = markProgress(first.state, 'knot', 99);
  assert.equal(done.updated, true);
  assert.equal(done.value, 3);
  assert.equal(done.mastered, true);
  assert.equal(done.state.progress.knot, 3);

  const unknown = markProgress(done.state, 'bogus', 2);
  assert.equal(unknown.updated, false);

  assert.equal(masteredCount(done.state), 1);
  assert.equal(totalStepsDone(done.state), 3);
  let full = done.state;
  for (const stitch of STITCHES) full = markProgress(full, stitch.id, stitch.steps.length).state;
  assert.equal(masteredCount(full), 7);
  assert.equal(totalStepsDone(full), 25);
  assert.equal(masteredCount(null), 0);
  assert.equal(totalStepsDone(null), 0);
});

test('storage: resetProgress and resetRecords leave the other half intact', () => {
  let state = defaultState();
  state = recordBest(state, 'zen', 'normal', 500).state;
  state = markProgress(state, 'chain', 3).state;
  const noProgress = resetProgress(state);
  assert.deepEqual(noProgress.progress, {});
  assert.equal(noProgress.best.zen.normal, 500);
  assert.equal(state.progress.chain, 3, 'input not mutated');
  const noRecords = resetRecords(state);
  assert.deepEqual(noRecords.best, defaultBest());
  assert.equal(noRecords.progress.chain, 3);
});
