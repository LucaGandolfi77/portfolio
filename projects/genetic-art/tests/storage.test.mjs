import test from 'node:test';
import assert from 'node:assert/strict';
import { randomGenome, featuresOf, fitnessOf, nameOf, domHueOf } from '../js/genome.js';
import { mulberry32 } from '../js/rng.js';
import { MAX_SEG, GENES, MAX_LINEAGE, LS_KEY, LEGACY_KEYS, DEFAULT_SETTINGS, SPEEDS } from '../js/config.js';

function installStorage(initial = {}, opts = {}) {
  const map = new Map(Object.entries(initial));
  globalThis.localStorage = {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => {
      if (opts.maxChars && String(v).length > opts.maxChars) throw new Error('QuotaExceededError');
      map.set(k, String(v));
    },
    removeItem: (k) => { map.delete(k); },
    clear: () => map.clear(),
    _map: map
  };
  return map;
}

let seq = 0;
async function fresh() {
  seq++;
  return import(`../js/storage.js?case=${seq}`);
}

function makeInd(id, gen = 0, parents = [], seed = id * 7919) {
  const g = randomGenome(mulberry32(seed));
  const fe = featuresOf(g);
  return { id, g: Array.from(g), p: parents, n: nameOf(g), gen, f: fitnessOf(fe, [1, 1, 1, 1, 1, 1]), fe, domHue: domHueOf(g) };
}

test('defaults and sanitisers', async () => {
  installStorage();
  const st = await fresh();
  const d = st.makeDefaultSave();
  assert.equal(d.v, 2);
  assert.deepEqual(d.settings, DEFAULT_SETTINGS);
  assert.deepEqual(d.taste, [1, 1, 1, 1, 1, 1]);
  assert.deepEqual(d.favs, []);
  assert.equal(d.lineage.nextId, 1);

  assert.deepEqual(st.sanitizeTaste(null), [1, 1, 1, 1, 1, 1]);
  assert.deepEqual(st.sanitizeTaste([5, -2, 'x', 1.5, 0.1, 2]), [3, 0.15, 1, 1.5, 0.15, 2]);
  const set = st.sanitizeSettings({ mutRate: 5, pop: 99, sound: 'yes', speed: 9999 });
  assert.equal(set.mutRate, 0.8);
  assert.equal(set.pop, 12);
  assert.equal(set.sound, true);
  assert.equal(set.speed, SPEEDS[SPEEDS.length - 1]);
  const set2 = st.sanitizeSettings({ mutRate: 0.0001, pop: 0, sound: false, speed: 2300 });
  assert.equal(set2.mutRate, 0.05);
  assert.equal(set2.pop, 4);
  assert.equal(set2.sound, false);
  assert.equal(set2.speed, 2200);

  assert.equal(st.sanitizeIndividual(null), null);
  assert.equal(st.sanitizeIndividual({ id: 1, g: new Array(MAX_SEG * GENES).fill(-1) }), null);
  const raw = makeInd(3, 2, [1], 11);
  raw.p = [2, 'x', 9]; // only 2 is < 3 but does not exist in this isolated individual — kept as numeric parents
  const ind = st.sanitizeIndividual(raw);
  assert.equal(ind.id, 3);
  assert.equal(ind.n, raw.n);
  assert.equal(ind.p.length, 2);
  assert.equal(ind.g.length, MAX_SEG * GENES);
  assert.equal(ind.fe.length, 6);
});

test('sanitizeSave removes duplicates, dangling library ids and caps the lineage', async () => {
  installStorage();
  const st = await fresh();
  const inds = [];
  for (let i = 1; i <= MAX_LINEAGE + 20; i++) inds.push(makeInd(i, Math.floor(i / 8)));
  const favs = [1, 2, 2, 9999, 20];
  const diorama = [3, 5000, 3, MAX_LINEAGE + 10];
  const save = st.sanitizeSave({
    lineage: { individuals: [...inds, inds[0]], nextId: 5, gen: 99 },
    taste: [1, 2, 3, 4, 5, 6], favs, diorama, settings: { pop: 7, mutRate: 0.4 }
  });
  assert.equal(save.v, 2);
  assert.equal(save.lineage.individuals.length, MAX_LINEAGE);
  const ids = new Set(save.lineage.individuals.map((i) => i.id));
  assert.ok(ids.has(1), 'favorite kept');
  assert.ok(ids.has(20), 'favorite kept');
  assert.ok(ids.has(3), 'diorama kept');
  assert.ok(ids.has(MAX_LINEAGE + 20), 'newest kept');
  assert.ok(!ids.has(15), 'old non-favorite trimmed');
  assert.deepEqual(save.favs.sort((a, b) => a - b), [1, 2, 20]);
  assert.deepEqual(save.diorama.sort((a, b) => a - b), [3, MAX_LINEAGE + 10]);
  assert.equal(save.lineage.nextId, MAX_LINEAGE + 21);
  assert.equal(save.lineage.gen, 99);
  assert.equal(save.settings.pop, 7);
  assert.deepEqual(save.taste, [1, 2, 3, 3, 3, 3]);
});

test('legacy ga_* keys migrate into v2 and are removed after writing', async () => {
  const inds = [makeInd(1, 0, [], 101), makeInd(2, 1, [1], 202), makeInd(3, 1, [1, 2], 303)];
  const lineage = { individuals: inds, nextId: 4, gen: 1 };
  const legacy = {
    [LEGACY_KEYS.lineage]: JSON.stringify(lineage),
    [LEGACY_KEYS.taste]: JSON.stringify([1.5, 1.2, 0.8, 2, 1, 0.7]),
    [LEGACY_KEYS.favs]: JSON.stringify([1, 99]),
    [LEGACY_KEYS.diorama]: JSON.stringify([2, 3]),
    [LEGACY_KEYS.settings]: JSON.stringify({ mutRate: 0.5, pop: 10, sound: false, speed: 2200, theme: 'dark', lang: 'it' })
  };
  const map = installStorage(legacy);
  const st = await fresh();
  const res = st.loadSave();
  assert.equal(res.migrated, true);
  assert.equal(res.data.lineage.individuals.length, 3);
  assert.deepEqual(res.data.favs, [1]);
  assert.deepEqual(res.data.diorama.sort((a, b) => a - b), [2, 3]);
  assert.equal(res.data.settings.pop, 10);
  assert.equal(res.data.settings.speed, 2200);
  assert.equal(res.data.settings.sound, false);
  assert.equal(res.data.settings.lang, undefined);
  assert.ok(map.has(LS_KEY), 'v2 written');
  assert.equal(JSON.parse(map.get(LS_KEY)).v, 2);
  for (const key of Object.values(LEGACY_KEYS)) assert.equal(map.has(key), false, `${key} removed`);
  // Second load reads v2 directly.
  const st2 = await fresh();
  const res2 = st2.loadSave();
  assert.equal(res2.migrated, false);
  assert.equal(res2.data.lineage.individuals.length, 3);
});

test('v2 round-trip persists everything and corrupted JSON falls back to defaults', async () => {
  const map = installStorage();
  const st = await fresh();
  const ind = makeInd(1, 0, [], 55);
  const ok = st.saveProfile({
    v: 2, lineage: { individuals: [ind], nextId: 2, gen: 0 },
    taste: [1.2, 0.9, 1.1, 1.3, 0.8, 1.5], favs: [1], diorama: [1],
    settings: { mutRate: 0.45, pop: 6, sound: false, speed: 4800 }
  });
  assert.equal(ok, true);
  const stored = JSON.parse(map.get(LS_KEY));
  assert.equal(stored.lineage.individuals.length, 1);
  assert.equal(stored.lineage.individuals[0].g.length, MAX_SEG * GENES);
  const st2 = await fresh();
  const load = st2.loadSave();
  assert.equal(load.data.lineage.individuals.length, 1);
  assert.deepEqual(load.data.favs, [1]);
  assert.equal(load.data.settings.speed, 4800);
  assert.equal(load.data.settings.sound, false);
  assert.deepEqual(load.data.taste, [1.2, 0.9, 1.1, 1.3, 0.8, 1.5]);

  installStorage({ [LS_KEY]: '{broken', [LEGACY_KEYS.lineage]: 'also broken' });
  const st3 = await fresh();
  const res = st3.loadSave();
  assert.equal(res.data.lineage.individuals.length, 0);
  assert.equal(res.data.settings.sound, true);
});

test('quota failure trims lineage to favorites + newest 60 and keeps the profile', async () => {
  const map = installStorage({}, { maxChars: 230000 });
  const st = await fresh();
  const inds = [];
  for (let i = 1; i <= 110; i++) inds.push(makeInd(i, Math.floor(i / 8)));
  const ok = st.saveProfile({
    v: 2, lineage: { individuals: inds, nextId: 111, gen: 13 },
    taste: [1, 1, 1, 1, 1, 1], favs: [2], diorama: [3],
    settings: { mutRate: 0.35, pop: 8, sound: true, speed: 3200 }
  });
  assert.equal(ok, true);
  const stored = JSON.parse(map.get(LS_KEY));
  assert.ok(stored.lineage.individuals.length <= 60, `trimmed to ${stored.lineage.individuals.length}`);
  const ids = new Set(stored.lineage.individuals.map((i) => i.id));
  assert.ok(ids.has(2) && ids.has(3), 'favorites and diorama kept');
  assert.ok(ids.has(110), 'newest kept');
  assert.deepEqual(stored.favs, [2]);
  assert.deepEqual(stored.diorama, [3]);
});

test('saveProfile returns false when storage is completely unavailable', async () => {
  const orig = globalThis.localStorage;
  globalThis.localStorage = {
    getItem: () => null,
    setItem: () => { throw new Error('QuotaExceededError'); },
    removeItem: () => {}
  };
  const st = await fresh();
  assert.equal(st.saveProfile(st.makeDefaultSave()), false);
  globalThis.localStorage = orig;
});

