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

test('defaults and settings are sanitized', async () => {
  const ls = installStorage();
  const storage = await freshStorage();
  assert.equal(storage.KEY, 'pf.fashionDetect.save.v1');
  const d = storage.defaults();
  assert.equal(d.v, 1);
  assert.equal(d.settings.preset, 'all');
  assert.ok(d.settings.labels.includes('dress'));
  assert.deepEqual(d.history, []);
  assert.equal(d.stats.scans, 0);

  const s = storage.setSettings({ labels: '  sneakers, boots  ', preset: ' shoes ' });
  assert.equal(s.labels, 'sneakers, boots');
  assert.equal(s.preset, 'shoes');
  const reset = storage.setSettings({ labels: '   ' });
  assert.ok(reset.labels.includes('dress'));
  assert.equal(reset.preset, 'shoes');
  assert.ok(ls._map.has('pf.fashionDetect.save.v1'));
  assert.equal(JSON.parse(ls._map.get('pf.fashionDetect.save.v1')).v, 1);
});

test('addScan sanitizes fields, caps history at 12 and replaces duplicate ids', async () => {
  const storage = await freshStorage();
  assert.equal(storage.addScan({ topLabel: '' }), null);
  assert.equal(storage.addScan(null), null);
  const scan = storage.addScan({
    id: 'a', t: 1000, topLabel: 'Dress', topScore: 1.4, topPct: 62, confidence: 'high',
    labels: Array.from({ length: 9 }, (_, i) => ({ label: 'l' + i, score: 2, pct: 150 })),
    palette: ['#ff0000', 'bad', '#00FF00', '#1234567'],
    product: 'p-dress', productPct: 55,
    thumb: 'data:image/jpeg;base64,abc'
  });
  assert.equal(scan.topLabel, 'dress');
  assert.equal(scan.topScore, 1);
  assert.equal(scan.confidence, 'high');
  assert.equal(scan.labels.length, 6);
  assert.equal(scan.labels[0].score, 1);
  assert.equal(scan.labels[0].pct, 100);
  assert.deepEqual(scan.palette, ['#ff0000', '#00ff00']);
  assert.equal(scan.product, 'p-dress');
  assert.equal(scan.thumb, 'data:image/jpeg;base64,abc');
  assert.equal(storage.profile.stats.scans, 1);

  const invalid = storage.addScan({ id: 'b', topLabel: 'hat', confidence: 'nope', product: 'p-missing', thumb: 'https://evil' });
  assert.equal(invalid.confidence, 'low');
  assert.equal(invalid.product, '');
  assert.equal(invalid.thumb, '');

  for (let i = 0; i < 15; i++) storage.addScan({ id: 's' + i, t: i, topLabel: 'dress' });
  assert.equal(storage.profile.history.length, 12);
  assert.equal(storage.profile.history[0].id, 's14');
  assert.equal(storage.profile.stats.scans, 17);

  storage.addScan({ id: 's14', t: 5000, topLabel: 'jacket' });
  assert.equal(storage.profile.history.length, 12);
  assert.equal(storage.profile.history.filter((h) => h.id === 's14').length, 1);
  assert.equal(storage.profile.history[0].topLabel, 'jacket');
  assert.equal(storage.profile.stats.scans, 18);
});

test('removeScan and clearHistory update profile', async () => {
  installStorage();
  const storage = await freshStorage();
  storage.addScan({ id: 'one', topLabel: 'dress' });
  storage.addScan({ id: 'two', topLabel: 'jacket' });
  assert.equal(storage.removeScan('missing'), false);
  assert.equal(storage.removeScan('one'), true);
  assert.deepEqual(storage.profile.history.map((h) => h.id), ['two']);
  storage.clearHistory();
  assert.equal(storage.profile.history.length, 0);
});

test('quota failure drops thumbnails first, then fails safely and restores history', async () => {
  const ls = installStorage();
  const storage = await freshStorage();
  storage.addScan({ id: 'a', topLabel: 'dress', thumb: 'data:image/jpeg;base64,one' });
  storage.addScan({ id: 'b', topLabel: 'hat', thumb: 'data:image/jpeg;base64,two' });
  ls._fail(true);
  assert.equal(storage.save(), false);
  assert.equal(storage.profile.history.length, 2);
  assert.equal(storage.profile.history[0].thumb, 'data:image/jpeg;base64,two');

  // allow one more write: save retries without thumbnails and succeeds
  ls._fail(false);
  const original = ls.setItem;
  let calls = 0;
  ls.setItem = (key, value) => {
    calls++;
    if (calls === 1) throw new Error('QuotaExceededError');
    original(key, value);
  };
  assert.equal(storage.save(), true);
  assert.equal(storage.profile.history.length, 2);
  assert.equal(storage.profile.history[0].thumb, '');
  assert.equal(storage.profile.history[1].thumb, '');
  ls.setItem = original;
});

test('corrupted or malformed saves fall back to defaults', async () => {
  const ls = installStorage({ 'pf.fashionDetect.save.v1': '{broken' });
  const storage = await freshStorage();
  assert.equal(storage.profile.v, 1);
  assert.equal(storage.profile.settings.preset, 'all');
  assert.deepEqual(storage.profile.history, []);

  ls._map.set('pf.fashionDetect.save.v1', JSON.stringify({
    v: 9,
    settings: { labels: 42, preset: 7 },
    stats: { scans: -10 },
    history: [{ id: 'h', topLabel: 'dress', palette: 'nope', labels: 'nope' }, null, { id: 'h', topLabel: 'dup' }]
  }));
  const storage2 = await freshStorage();
  assert.equal(storage2.profile.stats.scans, 0);
  assert.equal(storage2.profile.history.length, 1);
  assert.equal(storage2.profile.history[0].id, 'h');
  assert.deepEqual(storage2.profile.history[0].labels, []);
  assert.deepEqual(storage2.profile.history[0].palette, []);
  assert.ok(storage2.profile.settings.labels.includes('dress'));
});
