import test from 'node:test';
import assert from 'node:assert/strict';
import {
  defaultProfile, sanitizeProfile, hasProgress, loadSave, loadProfile,
  saveProfile, recordSession, migrateLegacy
} from '../js/storage.js';
import { LS_KEY, LEGACY_KEY, DEFAULTS } from '../js/config.js';

function fakeStorage() {
  const map = new Map();
  return {
    getItem(k) { return map.has(k) ? map.get(k) : null; },
    setItem(k, v) { map.set(k, String(v)); },
    removeItem(k) { map.delete(k); },
    clear() { map.clear(); }
  };
}

function withStorage(fn) {
  const prev = globalThis.localStorage;
  globalThis.localStorage = fakeStorage();
  try { return fn(globalThis.localStorage); }
  finally {
    if (prev === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = prev;
  }
}

test('profilo default e hasProgress', () => {
  const base = defaultProfile();
  assert.equal(base.v, 2);
  assert.equal(base.work, DEFAULTS.work);
  assert.equal(base.rest, DEFAULTS.rest);
  assert.equal(base.rounds, DEFAULTS.rounds);
  assert.equal(base.sound, true);
  assert.equal(base.voice, false);
  assert.deepEqual(base.history, { sessions: 0, totalSec: 0, lastAt: null, lastExercises: 0, lastRounds: 1, lastSec: 0 });
  assert.equal(hasProgress(base), false);
  assert.equal(hasProgress({ ...base, work: 60 }), true);
  assert.equal(hasProgress({ ...base, history: { ...base.history, sessions: 2 } }), true);
  assert.equal(hasProgress({ ...base, voice: true }), true);
});

test('sanitizeProfile limita impostazioni e cronologia', () => {
  const clean = sanitizeProfile({
    work: '9999', rest: '-5', rounds: '99', sound: false, voice: 'yes',
    history: { sessions: '3', totalSec: 420, lastAt: '2026-12-30T10:00:00.000Z', lastExercises: 5, lastRounds: 2, lastSec: 180 },
    extra: 'ignored'
  });
  assert.equal(clean.work, 999);
  assert.equal(clean.rest, 0);
  assert.equal(clean.rounds, 20);
  assert.equal(clean.sound, false);
  assert.equal(clean.voice, false);
  assert.equal(clean.history.sessions, 3);
  assert.equal(clean.history.totalSec, 420);
  assert.equal(clean.history.lastExercises, 5);
  assert.equal(clean.history.lastRounds, 2);
  assert.equal(clean.history.lastSec, 180);
  assert.equal(clean.extra, undefined);
  const bad = sanitizeProfile({ work: 'nope', rest: null, rounds: {}, history: 'x' });
  assert.equal(bad.work, DEFAULTS.work);
  assert.equal(bad.rest, DEFAULTS.rest);
  assert.equal(bad.rounds, DEFAULTS.rounds);
  assert.equal(bad.history.sessions, 0);
});

test('migrazione automatica da workout.settings.v1', () => withStorage((ls) => {
  ls.setItem(LEGACY_KEY, JSON.stringify({ work: 60, rest: 20, rounds: 3, sound: false, voice: true }));
  assert.equal(migrateLegacy().work, 60);
  const loaded = loadSave();
  assert.equal(loaded.migrated, true);
  assert.equal(loaded.data.work, 60);
  assert.equal(loaded.data.rest, 20);
  assert.equal(loaded.data.rounds, 3);
  assert.equal(loaded.data.sound, false);
  assert.equal(loaded.data.voice, true);
  assert.equal(ls.getItem(LEGACY_KEY), null);
  assert.ok(ls.getItem(LS_KEY));
  assert.equal(JSON.parse(ls.getItem(LS_KEY)).v, 2);
  const again = loadSave();
  assert.equal(again.migrated, false);
  assert.equal(again.data.work, 60);
}));

test('loadSave gestisce JSON corrotto e saveProfile fonde e sanitizza', () => withStorage((ls) => {
  ls.setItem(LS_KEY, '{broken');
  assert.equal(loadProfile().work, DEFAULTS.work);
  const next = saveProfile({ work: 75, rest: 10, rounds: 2, sound: false });
  assert.equal(next.work, 75);
  assert.equal(next.rest, 10);
  assert.equal(next.rounds, 2);
  assert.equal(next.sound, false);
  const stored = JSON.parse(ls.getItem(LS_KEY));
  assert.equal(stored.work, 75);
  assert.equal(loadProfile().rounds, 2);
}));

test('recordSession aggiorna la cronologia e salva', () => withStorage((ls) => {
  const base = defaultProfile();
  const next = recordSession(base, { exercises: 3, work: 30, rest: 10, rounds: 2, at: '2026-12-30T10:00:00.000Z' });
  assert.equal(next.history.sessions, 1);
  assert.equal(next.history.totalSec, 230);
  assert.equal(next.history.lastExercises, 3);
  assert.equal(next.history.lastRounds, 2);
  assert.equal(next.history.lastSec, 230);
  const stored = JSON.parse(ls.getItem(LS_KEY));
  assert.equal(stored.history.sessions, 1);
  assert.equal(stored.history.totalSec, 230);
  assert.equal(hasProgress(next), true);
}));
