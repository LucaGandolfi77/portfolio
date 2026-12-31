import { test, eq, ok, summary } from '../../../games/_kit/test-harness.js';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
  clear: () => store.clear()
};
globalThis.window = { addEventListener() {}, dispatchEvent() {} };
globalThis.document = { documentElement: { lang: '' }, querySelectorAll: () => [], body: { dataset: {} } };

const api = await import(join(ROOT, 'js/api.js'));
const storage = await import(join(ROOT, 'js/storage.js'));
const { STR, CATEGORIES, SORTS, SPEEDS, MAX_CACHE_ENTRIES } = await import(join(ROOT, 'js/config.js'));
const i18n = await import(join(ROOT, 'js/i18n.js'));
const glass = await import(join(ROOT, 'js/glass.js'));
const cinema = await import(join(ROOT, 'js/cinema.js'));

let passed = 0, total = 0;
const cases = [];
const run = (n, fn) => cases.push([n, fn]);

/* ------------------------------------------------------------------ api */

run('buildQuery composes lucene clauses', () => {
  const q = api.buildQuery('duck and cover', { category: 'prelinger', publicDomain: true, yearFrom: 1930, yearTo: 1950 });
  ok(q.includes('(duck) AND (and) AND (cover)'));
  ok(q.includes('collection:prelinger'));
  ok(q.includes('licenseurl:*publicdomain*'));
  ok(q.includes('year:[1930 TO 1950]'));
});
run('buildQuery defaults to movies', () => {
  ok(api.buildQuery('science').includes('mediatype:movies'));
  ok(api.buildQuery('').includes('mediatype:movies'));
});
run('buildQuery supports open year ranges and ignores junk', () => {
  ok(api.buildQuery('', { yearFrom: 1930 }).includes('year:[1930 TO *]'));
  ok(api.buildQuery('', { yearTo: 1960 }).includes('year:[* TO 1960]'));
  ok(!api.buildQuery('', { yearFrom: 'abc', yearTo: '19' }).includes('year:'));
  ok(api.buildQuery('"quoted" film').includes('(quoted) AND (film)'));
});
run('searchUrl sets sort, fields and pagination', () => {
  const u = new URL(api.searchUrl('test', { sort: 'week desc', page: 3, rows: 12 }));
  eq(u.hostname, 'archive.org');
  eq(u.searchParams.get('q'), 'test');
  eq(u.searchParams.get('sort[]'), 'week desc');
  eq(u.searchParams.get('page'), '3');
  eq(u.searchParams.get('rows'), '12');
  ok((u.toString().match(/fl%5B%5D/g) || []).length >= 6);
  eq(new URL(api.searchUrl('x', { rows: 9999, page: -4 })).searchParams.get('page'), '1');
});
run('normalizeDoc extracts and cleans metadata', () => {
  const d = api.normalizeDoc({
    identifier: 'abc', title: 'Film <b>Night</b>', creator: ['Me &amp; You'], date: '1942-01-01',
    downloads: '1500', licenseurl: 'http://creativecommons.org/licenses/publicdomain/', subject: ['a', 'b', 'c', 'd', 'e']
  });
  eq(d.id, 'abc'); eq(d.title, 'Film Night'); eq(d.creator, 'Me & You'); eq(d.year, '1942');
  eq(d.downloads, 1500); eq(d.publicDomain, true); eq(d.subjects.length, 4);
  ok(d.thumb.includes('abc'));
  eq(api.normalizeDoc({ identifier: '', title: 'No id' }).id, '');
});
run('archive URLs are canonical and encoded', () => {
  const u = api.fileUrl('my id', 'folder/my video.mp4');
  ok(u.startsWith('https://archive.org/download/'));
  ok(u.includes('my%20id'));
  ok(u.includes('folder/my%20video.mp4'));
  ok(api.detailsUrl('x').startsWith('https://archive.org/details/'));
  ok(api.metadataUrl('x').startsWith('https://archive.org/metadata/'));
});
run('selectVideo prefers a small playable derivative', () => {
  const files = [
    { name: 'original.mov', format: 'Original', size: 900e6 },
    { name: '512kb.mp4', format: '512Kb MPEG4', size: 40e6 },
    { name: 'meta.xml', format: 'Metadata', size: 100 }
  ];
  eq(api.selectVideo(files).name, '512kb.mp4');
  eq(api.selectVideo([files[2], files[0]]).name, 'original.mov');
  eq(api.selectVideo([{ name: 'cover.jpg', format: 'JPEG' }]), null);
  eq(api.selectVideo([]), null);
  eq(api.selectVideo(null), null);
});
run('selectVideos returns up to four ranked playable sources', () => {
  const files = [
    { name: 'original.mov', format: 'Original', size: 900e6 },
    { name: '512kb.mp4', format: '512Kb MPEG4', size: 40e6, length: '10:30' },
    { name: '256kb.mp4', format: '256Kb MPEG4', size: 12e6, length: '10:30' },
    { name: 'film.webm', format: 'WebM', size: 30e6, length: '10:30' },
    { name: 'film.ogv', format: 'Ogg Video', size: 20e6, length: '10:30' },
    { name: 'extra.mp4', format: 'MPEG4', size: 50e6 },
    { name: 'meta.xml', format: 'Metadata', size: 100 },
    { name: 'cover.jpg', format: 'JPEG', size: 4000 }
  ];
  const list = api.selectVideos('Demo', files);
  eq(list.length, 4);
  eq(list[0].name, '256kb.mp4');
  ok(list.every((s) => s.url.startsWith('https://archive.org/download/Demo/')));
  ok(list.every((s) => s.name !== 'meta.xml' && s.name !== 'cover.jpg' && s.name !== 'original.mov'));
  eq(list.find((s) => s.name === '512kb.mp4').duration, '10:30');
  eq(api.selectVideos('Demo', []).length, 0);
  eq(api.selectVideos('Demo', [{ name: 'x.mp4' }, { name: 'x.mp4' }]).length, 1);
});
run('parseDuration handles seconds, colon strings and junk', () => {
  eq(api.parseDuration('09:15'), 555);
  eq(api.parseDuration('1:02:03'), 3723);
  eq(api.parseDuration('75'), 75);
  eq(api.parseDuration(90), 90);
  eq(api.parseDuration('bad'), 0);
  eq(api.parseDuration(''), 0);
});
run('youtube detection, id extraction and privacy embed', () => {
  eq(api.ytIdOf('https://www.youtube.com/watch?v=abc123XYZ'), 'abc123XYZ');
  eq(api.ytIdOf('https://youtu.be/abc123XYZ'), 'abc123XYZ');
  eq(api.ytIdOf('https://www.youtube.com/shorts/abc123XYZ'), 'abc123XYZ');
  eq(api.ytIdOf('https://www.youtube.com/live/abc123XYZ?si=x'), 'abc123XYZ');
  eq(api.ytIdOf('https://example.com/watch?v=abc123XYZ'), null);
  ok(api.isYoutube('https://youtube.com/shorts/abc123XYZ'));
  ok(api.isYoutube('https://music.youtube.com/watch?v=abc123XYZ'));
  ok(!api.isYoutube('https://example.com/page'));
  ok(api.isDirectVideo('https://x.com/video.mp4?token=1'));
  ok(api.isDirectVideo('https://x.com/a/clip.webm#t=2'));
  ok(!api.isDirectVideo('https://x.com/page'));
  ok(api.youtubeEmbedUrl('abc123XYZ').startsWith('https://www.youtube-nocookie.com/embed/abc123XYZ'));
  ok(api.youtubeEmbedUrl('bad id').includes('/embed/?rel=0'));
});
run('formatTime and formatCount', () => {
  eq(api.formatTime(0), '0:00');
  eq(api.formatTime(65), '1:05');
  eq(api.formatTime(3661), '1:01:01');
  eq(api.formatTime('bad'), '0:00');
  ok(api.formatCount(999, 'en').includes('999'));
  ok(api.formatCount(120000, 'en').length > 0);
});
run('search parses docs, filters empty ids and total', async () => {
  const fake = async () => ({ ok: true, json: async () => ({ response: { numFound: 3, docs: [
    { identifier: 'a', title: 'A' }, { identifier: '', title: 'skip' }, { identifier: 'b', title: 'B' }
  ] } }) });
  const r = await api.search('test', { fetchImpl: fake });
  eq(r.items.length, 2); eq(r.total, 3); eq(r.items[0].title, 'A');
});
run('search rejects HTTP errors', async () => {
  let threw = false;
  try { await api.search('x', { fetchImpl: async () => ({ ok: false, status: 503 }) }); } catch (e) { threw = /503/.test(e.message); }
  ok(threw);
});
run('getVideo returns ranked playable sources with metadata', async () => {
  const fake = async () => ({ ok: true, json: async () => ({
    metadata: { title: 'Duck &amp; Cover', creator: 'US Gov', date: '1951-01-01', licenseurl: 'http://creativecommons.org/licenses/publicdomain/' },
    files: [
      { name: 'original.mov', format: 'Original', size: 900e6 },
      { name: 'duck.mp4', format: 'MPEG4', size: 32000000, length: '09:15' },
      { name: 'duck.webm', format: 'WebM', size: 12000000, length: '09:15' }
    ]
  }) });
  const v = await api.getVideo('DuckAndC1951', { fetchImpl: fake });
  eq(v.id, 'DuckAndC1951');
  eq(v.url, 'https://archive.org/download/DuckAndC1951/duck.webm');
  eq(v.name, 'duck.webm');
  eq(v.title, 'Duck & Cover');
  eq(v.creator, 'US Gov');
  eq(v.year, '1951');
  eq(v.duration, '09:15');
  eq(v.sources.length, 3);
  eq(v.sources[0].name, 'duck.webm');
  eq(v.sources[1].name, 'duck.mp4');
  eq(v.sources[2].name, 'original.mov');
  ok(v.thumb.includes('DuckAndC1951'));
});
run('getVideo returns null when no video file exists', async () => {
  const fake = async () => ({ ok: true, json: async () => ({ metadata: {}, files: [{ name: 'meta.xml', format: 'Metadata' }] }) });
  eq(await api.getVideo('x', { fetchImpl: fake }), null);
});

/* ------------------------------------------------------------------ storage */

run('v3 profile defaults and settings validation', () => {
  store.clear();
  eq(storage.KEY, 'pf.streaming.save.v3');
  eq(storage.LEGACY_V2_KEY, 'pf.streaming.save.v2');
  const d = storage.defaults();
  eq(d.v, 3); eq(d.settings.sort, 'week desc'); eq(d.settings.volume, 0.8); eq(d.settings.speed, 1); eq(d.settings.autoplay, true);
  ok(Array.isArray(d.recent) && d.recent.length === 0);
  const s = storage.setSettings({ sort: 'downloads desc', publicDomain: true, volume: 5, speed: 3, lastCategory: 'nasa', autoplay: false });
  eq(s.sort, 'downloads desc'); eq(s.publicDomain, true); eq(s.volume, 1); eq(s.speed, 1); eq(s.lastCategory, 'nasa'); eq(s.autoplay, false);
  storage.setSettings({ sort: 'evil; drop', speed: 1.5, lastCategory: 'nope', autoplay: 'yes' });
  eq(storage.profile.settings.sort, 'downloads desc');
  eq(storage.profile.settings.speed, 1.5);
  eq(storage.profile.settings.lastCategory, 'nasa');
  eq(storage.profile.settings.autoplay, false);
});
run('recent searches dedupe, cap at six and clear', () => {
  store.clear();
  storage.clearRecent();
  for (const term of ['one', 'two', 'three', 'four', 'five', 'six', 'seven']) storage.addRecent(term);
  eq(storage.profile.recent.length, 6);
  eq(storage.profile.recent[0], 'seven');
  eq(storage.profile.recent.includes('one'), false);
  storage.addRecent('THREE');
  eq(storage.profile.recent[0], 'THREE');
  eq(storage.profile.recent.length, 6);
  eq(storage.addRecent('   '), false);
  storage.clearRecent();
  eq(storage.profile.recent.length, 0);
});
run('multi-source items survive sanitization', () => {
  store.clear();
  storage.toggleFavorite({
    id: 'multi', title: 'Multi', sources: [
      { name: 'a.mp4', url: 'https://archive.org/download/multi/a.mp4', size: 1000, format: 'MPEG4', duration: '01:00' },
      { name: 'b.webm', url: 'https://archive.org/download/multi/b.webm', size: 2000, format: 'WebM' },
      { name: '', url: 'bad' }
    ]
  });
  const fav = storage.profile.favorites[0];
  eq(fav.sources.length, 2);
  eq(fav.sources[0].name, 'a.mp4');
  eq(fav.sources[1].size, 2000);
});
run('favorites, history and queue persist with limits', () => {
  store.clear();
  ok(storage.toggleFavorite({ id: 'x', title: 'X' }));
  ok(storage.isFavorite('x'));
  ok(!storage.toggleFavorite({ id: 'x', title: 'X' }));
  ok(!storage.isFavorite('x'));
  storage.addHistory({ id: 'h1', title: 'H1' });
  storage.addHistory({ id: 'h2', title: 'H2' });
  storage.addHistory({ id: 'h1', title: 'H1' });
  eq(storage.profile.history.length, 2);
  eq(storage.profile.history[0].id, 'h1');
  ok(storage.queueAdd({ id: 'q1', title: 'Q1' }));
  ok(!storage.queueAdd({ id: 'q1', title: 'Q1' }));
  storage.queueAdd({ id: 'q2', title: 'Q2' });
  eq(storage.profile.queue.length, 2);
  storage.queueRemove('q1');
  eq(storage.profile.queue.length, 1);
  eq(storage.queueRemove('nope'), undefined);
  storage.queueClear();
  eq(storage.profile.queue.length, 0);
  storage.clearHistory();
  storage.clearFavorites();
  eq(storage.profile.history.length + storage.profile.favorites.length, 0);
});
run('positions persist and ignore invalid values', () => {
  store.clear();
  storage.setPosition('x', 42.25);
  eq(storage.getPosition('x'), 42.3);
  storage.setPosition('y', -5);
  eq(storage.getPosition('y'), 0);
  eq(storage.getPosition('missing'), 0);
});
run('cache TTL expires and supports offline stale reads', () => {
  store.clear();
  const data = { items: [{ id: 'a', title: 'A' }], total: 1 };
  storage.cachePut('k', data, 1000);
  ok(storage.cacheGet('k', 5000, 2000));
  eq(storage.cacheGet('k', 500, 2000), null);
  storage.cachePut('k2', data, 1000);
  ok(storage.cacheGet('k2', Infinity, 999999));
});
run('pruneCache enforces entry and byte limits', () => {
  store.clear();
  for (let i = 0; i < MAX_CACHE_ENTRIES + 5; i++) {
    storage.cachePut('key-' + i, { items: [{ id: 'a' + i, title: 'T'.repeat(40) }], total: 1 }, 1000 + i);
  }
  ok(Object.keys(storage.profile.cache).length <= MAX_CACHE_ENTRIES);
  const removed = storage.pruneCache(99999, 100);
  ok(removed > 0);
  eq(Object.keys(storage.profile.cache).length, 0);
});
run('save recovers from a quota error by dropping the cache', () => {
  store.clear();
  storage.cachePut('k', { items: [{ id: 'a', title: 'A' }], total: 1 });
  const originalSet = globalThis.localStorage.setItem;
  let failedOnce = false;
  globalThis.localStorage.setItem = (k, v) => {
    if (!failedOnce) { failedOnce = true; throw new Error('QuotaExceededError'); }
    originalSet(k, v);
  };
  const okSave = storage.save();
  globalThis.localStorage.setItem = originalSet;
  ok(okSave);
  eq(Object.keys(storage.profile.cache).length, 0);
});
run('cachePut falls back to memory cache when storage fails', () => {
  store.clear();
  const originalSet = globalThis.localStorage.setItem;
  globalThis.localStorage.setItem = () => { throw new Error('QuotaExceededError'); };
  const data = { items: [{ id: 'mem1', title: 'Memory' }], total: 1 };
  const persisted = storage.cachePut('mem-key', data);
  globalThis.localStorage.setItem = originalSet;
  eq(persisted, false);
  const hit = storage.cacheGet('mem-key');
  ok(hit && hit.items[0].id === 'mem1');
});

/* ------------------------------------------------------------------ config / i18n / pure helpers */

run('collections, sorts and dictionaries are coherent', () => {
  eq(Object.keys(STR.en).sort().join(','), Object.keys(STR.it).sort().join(','));
  ok(CATEGORIES.length === 11);
  ok(SORTS.some((s) => s.id === 'week desc'));
  ok(SPEEDS.includes(1) && SPEEDS.includes(2));
  CATEGORIES.forEach((c) => ok(c.id && c.en && c.it && c.icon && c.color && c.query !== undefined));
  Object.entries(STR.en).forEach(([k, v]) => {
    ok(typeof v === 'string' && v.trim().length > 0, 'empty en.' + k);
    ok(typeof STR.it[k] === 'string' && STR.it[k].trim().length > 0, 'empty it.' + k);
  });
});
run('i18n switches language and falls back to keys', () => {
  i18n.initLang('en');
  eq(i18n.getLang(), 'en');
  eq(i18n.t('play'), 'Play');
  eq(i18n.t('missing_key'), 'missing_key');
  i18n.initLang('it');
  eq(i18n.t('play'), 'Riproduci');
  eq(i18n.t('tagline', { x: 1 }).length > 0, true);
});
run('glass helpers expose safe feature detection', () => {
  eq(typeof glass.supportsRefraction(), 'boolean');
  eq(typeof glass.isChromium(), 'boolean');
  eq(glass.enable(null), false);
  ok(typeof glass.displacementMap === 'function');
});
run('cinema frameUrl wraps around 36 Blender frames', () => {
  eq(cinema.frameUrl(0), 'assets/cinema/turntable/cinema-00.webp');
  eq(cinema.frameUrl(35), 'assets/cinema/turntable/cinema-35.webp');
  eq(cinema.frameUrl(36), 'assets/cinema/turntable/cinema-00.webp');
  eq(cinema.frameUrl(-1), 'assets/cinema/turntable/cinema-35.webp');
  eq(cinema.frameUrl(3, 12), 'assets/cinema/turntable/cinema-03.webp');
});

for (const [name, fn] of cases) {
  total++;
  if (await test(name, fn)) passed++;
}
summary(passed, total);
