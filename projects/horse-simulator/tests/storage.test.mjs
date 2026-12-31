import test from 'node:test';
import assert from 'node:assert/strict';
import {
  defaultProfile, sanitizeProfile, loadSave, loadProfile, saveProfile,
  migrateLegacy, hasProgress, careerOf, HORSE_IDS
} from '../js/storage.js';
import { LS_KEY, LEGACY_KEY, DEFAULT_WALLET } from '../js/config.js';

function fakeStorage() {
  const map = new Map();
  return {
    getItem(k) { return map.has(k) ? map.get(k) : null; },
    setItem(k, v) { map.set(k, String(v)); },
    removeItem(k) { map.delete(k); },
    clear() { map.clear(); },
    _map: map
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

test('profilo di default e hasProgress', () => {
  const base = defaultProfile();
  assert.equal(base.v, 2);
  assert.equal(base.wallet, DEFAULT_WALLET);
  assert.equal(base.sound, true);
  assert.deepEqual(base.career, {});
  assert.equal(hasProgress(base), false);
  assert.equal(hasProgress({ ...base, wallet: 450 }), true);
  assert.equal(hasProgress({ ...base, career: { h0: { races: 1 } } }), true);
  assert.deepEqual(HORSE_IDS, ['h0', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'h7']);
});

test('sanitizeProfile corregge valori sporchi e ignora chiavi sconosciute', () => {
  const clean = sanitizeProfile({
    wallet: 'not-a-number',
    names: { h0: '  Thunder Bolt  ', h1: 'x'.repeat(100), h9: 'Ghost', h2: 42 },
    colors: { h0: '#a1b2c3', h1: 'red', h2: '#12345', h3: '#ABCDEF' },
    jockeys: { h0: 'R. Mullen', unknown: 'No' },
    career: {
      h0: { races: -3, wins: 2.7, places: '4', best: '52.12', earned: 120 },
      h1: null,
      bad: { races: 10 }
    },
    standings: {
      h0: { name: 'Thunder Bolt', points: '12', wins: 1, podiums: 1, races: 1, earnings: 100 },
      h7: 'nope'
    },
    sound: false,
    extra: 'ignored'
  });
  assert.equal(clean.wallet, DEFAULT_WALLET);
  assert.equal(clean.names.h0, 'Thunder Bolt');
  assert.equal(clean.names.h1.length, 22);
  assert.equal(clean.names.h9, undefined);
  assert.equal(clean.names.h2, undefined);
  assert.equal(clean.colors.h0, '#a1b2c3');
  assert.equal(clean.colors.h1, undefined);
  assert.equal(clean.colors.h2, undefined);
  assert.equal(clean.colors.h3, '#ABCDEF');
  assert.deepEqual(clean.jockeys, { h0: 'R. Mullen' });
  assert.equal(clean.career.h0.races, 0);
  assert.equal(clean.career.h0.wins, 3);
  assert.equal(clean.career.h0.places, 4);
  assert.equal(clean.career.h0.best, 52.12);
  assert.equal(clean.career.h1, undefined);
  assert.equal(clean.career.bad, undefined);
  assert.equal(clean.standings.h0.points, 12);
  assert.equal(clean.standings.h0.name, 'Thunder Bolt');
  assert.equal(clean.standings.h7, undefined);
  assert.equal(clean.sound, false);
  assert.equal(clean.extra, undefined);
  assert.equal(clean.v, 2);
});

test('migrazione automatica da royalderby_v1 a pf.derby.save.v2', () => withStorage((ls) => {
  ls.setItem(LEGACY_KEY, JSON.stringify({
    wallet: 777,
    names: { h0: 'Midnight Arrow' },
    colors: { h0: '#d4af37' },
    jockeys: { h1: 'J. Doe' },
    career: { h0: { races: 3, wins: 1, places: 2, best: 51.2, earned: 200 } },
    standings: { h0: { id: 'h0', name: 'Midnight Arrow', points: 12, wins: 1, podiums: 1, races: 1, earnings: 100 } },
    sound: false
  }));
  const migrated = migrateLegacy();
  assert.equal(migrated.wallet, 777);
  assert.equal(migrated.names.h0, 'Midnight Arrow');
  const loaded = loadSave();
  assert.equal(loaded.migrated, true);
  assert.equal(loaded.data.wallet, 777);
  assert.equal(loaded.data.sound, false);
  assert.equal(loaded.data.standings.h0.points, 12);
  assert.equal(ls.getItem(LEGACY_KEY), null);
  assert.ok(ls.getItem(LS_KEY));
  assert.equal(JSON.parse(ls.getItem(LS_KEY)).v, 2);
  const again = loadSave();
  assert.equal(again.migrated, false);
  assert.equal(again.data.wallet, 777);
}));

test('loadProfile gestisce JSON corrotto e saveProfile sanitizza e fonde', () => withStorage((ls) => {
  ls.setItem(LS_KEY, '{broken');
  assert.equal(loadProfile().wallet, DEFAULT_WALLET);
  const next = saveProfile({ wallet: 640, names: { h3: 'Golden Wind' }, sound: false });
  assert.equal(next.wallet, 640);
  assert.equal(next.names.h3, 'Golden Wind');
  assert.equal(next.sound, false);
  const stored = JSON.parse(ls.getItem(LS_KEY));
  assert.equal(stored.wallet, 640);
  assert.equal(stored.names.h3, 'Golden Wind');
  assert.equal(loadProfile().wallet, 640);
}));

test('careerOf crea e riusa la carriera del cavallo', () => {
  const profile = defaultProfile();
  const career = careerOf(profile, 'h2');
  assert.deepEqual(career, { races: 0, wins: 0, places: 0, best: null, earned: 0 });
  career.races = 2;
  assert.equal(careerOf(profile, 'h2').races, 2);
});
