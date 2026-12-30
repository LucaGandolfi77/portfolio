import test from 'node:test';
import assert from 'node:assert/strict';

function installStorage(data = {}) {
  const map = new Map(Object.entries(data));
  let failWrites = false;
  globalThis.localStorage = {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => {
      if (failWrites) throw new Error('QuotaExceededError');
      map.set(key, String(value));
    },
    removeItem: (key) => { map.delete(key); },
    clear: () => map.clear(),
    _map: map,
    _fail(state = true) { failWrites = state; }
  };
  return globalThis.localStorage;
}

let seq = 0;
async function freshStorage() {
  seq++;
  return import(`../js/storage.js?case=${seq}`);
}

test('legacy v1 save migrates into v3 (language/theme owned by the shell)', async () => {
  const legacy = {
    settings: { lang: 'it', theme: 'dark', sort: 'downloads desc', publicDomain: true, volume: 0.45, speed: 1.5 },
    favorites: [{ id: 'f1', title: 'Fav', t: 10 }, { id: 'f1', title: 'Dup' }, { title: 'no id' }],
    history: [{ id: 'h1', title: 'Hist', creator: 'NASA', t: 5 }, null],
    queue: [{ id: 'q1', title: 'Queue 1' }, { id: 'q2', title: 'Queue 2' }],
    positions: { h1: { seconds: 125.44, t: 99 }, bad: { seconds: -4 } },
    cache: { old: { at: 1000, data: { items: [{ id: 'c1', title: 'Cached' }], total: 1 } } }
  };
  const ls = installStorage({ 'pf.streaming.save.v1': JSON.stringify(legacy) });
  const storage = await freshStorage();
  assert.equal(storage.KEY, 'pf.streaming.save.v3');
  assert.equal(storage.profile.v, 3);
  assert.equal(storage.profile.settings.sort, 'downloads desc');
  assert.equal(storage.profile.settings.publicDomain, true);
  assert.equal(storage.profile.settings.volume, 0.45);
  assert.equal(storage.profile.settings.speed, 1.5);
  assert.equal(storage.profile.settings.autoplay, true);
  assert.equal(storage.profile.settings.lastCategory, 'popular');
  assert.equal(storage.profile.settings.lang, undefined);
  assert.equal(storage.profile.settings.theme, undefined);
  assert.equal(storage.profile.favorites.length, 1);
  assert.equal(storage.profile.favorites[0].title, 'Fav');
  assert.equal(storage.profile.history.length, 1);
  assert.equal(storage.profile.history[0].creator, 'NASA');
  assert.equal(storage.profile.queue.length, 2);
  assert.equal(storage.profile.positions.h1, 125.4);
  assert.equal(storage.profile.positions.bad, undefined);
  assert.equal(storage.profile.cache.old.data.items[0].id, 'c1');
  assert.deepEqual(storage.profile.recent, []);
  // Saving writes the new v3 key and keeps legacy keys untouched.
  storage.save();
  assert.ok(ls._map.has('pf.streaming.save.v3'));
  assert.equal(JSON.parse(ls._map.get('pf.streaming.save.v3')).v, 3);
  assert.ok(ls._map.has('pf.streaming.save.v1'));
});

test('v2 save migrates into v3 preserving sources, recent and autoplay', async () => {
  const v2 = {
    v: 2,
    settings: { sort: 'titleSorter asc', publicDomain: false, volume: 0.6, speed: 2, lastCategory: 'nasa', autoplay: false },
    recent: ['moon', 'apollo', 'moon'],
    favorites: [{
      id: 'multi', title: 'Multi', source: 'archive',
      sources: [
        { name: 'a.mp4', url: 'https://archive.org/download/multi/a.mp4', size: 1000, format: 'MPEG4', duration: '01:00' },
        { name: 'b.webm', url: 'https://archive.org/download/multi/b.webm', size: 2000, format: 'WebM' },
        { name: 'no-url' }
      ]
    }],
    positions: { multi: 33.33 }
  };
  const ls = installStorage({ 'pf.streaming.save.v2': JSON.stringify(v2), 'pf.streaming.save.v1': JSON.stringify({ favorites: [{ id: 'legacy', title: 'Legacy' }] }) });
  const storage = await freshStorage();
  assert.equal(storage.profile.v, 3);
  assert.equal(storage.profile.settings.sort, 'titleSorter asc');
  assert.equal(storage.profile.settings.lastCategory, 'nasa');
  assert.equal(storage.profile.settings.autoplay, false);
  assert.deepEqual(storage.profile.recent, ['moon', 'apollo']);
  assert.equal(storage.profile.favorites.length, 1);
  assert.equal(storage.profile.favorites[0].sources.length, 2);
  assert.equal(storage.profile.favorites[0].sources[1].name, 'b.webm');
  assert.equal(storage.profile.positions.multi, 33.3);
  storage.addRecent('apollo 11');
  assert.equal(storage.profile.recent[0], 'apollo 11');
  storage.save();
  assert.ok(ls._map.has('pf.streaming.save.v3'));
  assert.ok(ls._map.has('pf.streaming.save.v2'));
});

test('v3 profile takes precedence over legacy saves and gets sanitized', async () => {
  const ls = installStorage({
    'pf.streaming.save.v3': JSON.stringify({
      v: 99,
      settings: { sort: 'evil', publicDomain: 'yes', volume: 9, speed: 3, lastCategory: 'nope', autoplay: 'yes' },
      favorites: Array.from({ length: 80 }, (_, i) => ({ id: 'f' + i, title: 'T' + i })),
      history: [{ id: 'h', title: 'H', t: 123 }],
      queue: Array.from({ length: 40 }, (_, i) => ({ id: 'q' + i, title: 'Q' + i })),
      positions: { a: 50, b: 'oops', c: -2 },
      recent: ['x', 'X', '', 'a', 'b', 'c', 'd', 'e', 'f'],
      cache: { bad: { at: 1, data: { nope: true } }, good: { at: 1, data: { items: [{ id: 'x', title: 'X' }], total: 5 } } }
    }),
    'pf.streaming.save.v2': JSON.stringify({ favorites: [{ id: 'legacy-v2', title: 'Legacy v2' }] }),
    'pf.streaming.save.v1': JSON.stringify({ favorites: [{ id: 'legacy', title: 'Legacy' }] })
  });
  const storage = await freshStorage();
  assert.equal(storage.profile.v, 3);
  assert.equal(storage.profile.settings.sort, 'week desc');
  assert.equal(storage.profile.settings.publicDomain, false);
  assert.equal(storage.profile.settings.volume, 1);
  assert.equal(storage.profile.settings.speed, 1);
  assert.equal(storage.profile.settings.lastCategory, 'popular');
  assert.equal(storage.profile.settings.autoplay, true);
  assert.equal(storage.profile.favorites.length, 60);
  assert.equal(storage.profile.favorites[0].id, 'f0');
  assert.equal(storage.profile.queue.length, 30);
  assert.equal(storage.profile.positions.a, 50);
  assert.equal(storage.profile.positions.b, undefined);
  assert.equal(storage.profile.positions.c, undefined);
  assert.deepEqual(storage.profile.recent, ['x', 'a', 'b', 'c', 'd', 'e']);
  assert.ok(storage.profile.cache.good);
  assert.equal(storage.profile.cache.bad, undefined);
  assert.equal(storage.profile.history[0].t, 123);
  storage.addHistory({ id: 'new', title: 'New' });
  assert.equal(JSON.parse(ls._map.get('pf.streaming.save.v3')).history[0].id, 'new');
  storage.addRecent('query');
  assert.equal(JSON.parse(ls._map.get('pf.streaming.save.v3')).recent[0], 'query');
  storage.clearRecent();
  assert.deepEqual(storage.profile.recent, []);
});

test('corrupted JSON falls back to defaults without throwing', async () => {
  installStorage({ 'pf.streaming.save.v3': '{broken', 'pf.streaming.save.v2': 'also{', 'pf.streaming.save.v1': 'nope' });
  const storage = await freshStorage();
  assert.equal(storage.profile.v, 3);
  assert.equal(storage.profile.settings.sort, 'week desc');
  assert.equal(storage.profile.settings.autoplay, true);
  assert.deepEqual(storage.profile.favorites, []);
  assert.deepEqual(storage.profile.queue, []);
  assert.deepEqual(storage.profile.recent, []);
});

test('storage failures degrade to memory cache and save returns false only when nothing helps', async () => {
  const ls = installStorage();
  const storage = await freshStorage();
  ls._fail(true);
  const data = { items: [{ id: 'm1', title: 'Memory' }], total: 1 };
  assert.equal(storage.cachePut('mem', data), false);
  assert.equal(storage.save(), false);
  const hit = storage.cacheGet('mem');
  assert.ok(hit && hit.items[0].id === 'm1');
  ls._fail(false);
  assert.equal(storage.save(), true);
  storage.clearCache();
  assert.equal(storage.cacheGet('mem'), null);
});

test('quota failure while saving drops the cache and preserves library data', async () => {
  const ls = installStorage();
  const storage = await freshStorage();
  storage.toggleFavorite({ id: 'fav', title: 'Fav' });
  storage.queueAdd({ id: 'q', title: 'Q' });
  storage.cachePut('k', { items: [{ id: 'c', title: 'C' }], total: 1 });
  const original = ls.setItem;
  let calls = 0;
  ls.setItem = (key, value) => {
    calls++;
    if (calls === 1) throw new Error('QuotaExceededError');
    original(key, value);
  };
  assert.equal(storage.save(), true);
  assert.equal(Object.keys(storage.profile.cache).length, 0);
  assert.equal(storage.profile.favorites.length, 1);
  assert.equal(storage.profile.queue.length, 1);
  ls.setItem = original;
});
