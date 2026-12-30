import test from 'node:test';
import assert from 'node:assert/strict';

const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k)
};
const storage = await import('../js/storage.js');
const { LAYER_IDS, MAX_SAVED_MIXES, PRESETS } = await import('../js/config.js');
const { activeLayerIds, matchPresetId, snapshotMix } = await import('../js/model.js');

test('storage: state key and defaults start from the glass-garden mix', () => {
  assert.equal(storage.STATE_KEY, 'pf.soundscape.state');
  const d = storage.defaults();
  assert.equal(d.version, 1);
  assert.deepEqual(d.mixes, []);
  assert.equal(d.settings.master, 0.8);
  assert.equal(d.settings.timerMinutes, 25);
  assert.deepEqual(activeLayerIds(d.settings.layers), LAYER_IDS);
  assert.equal(matchPresetId(d.settings), 'glass-garden');
  assert.deepEqual(storage.parseState(null).mixes, []);
  assert.deepEqual(storage.parseState('{broken').settings.layers, d.settings.layers);
  assert.deepEqual(storage.parseState('[]').settings.layers, d.settings.layers);
  assert.deepEqual(storage.parseState('{"version":1}').mixes, []);
  assert.deepEqual(storage.parseState('{"version":1}').settings.layers, d.settings.layers);
  assert.deepEqual(storage.normalizeState(null).mixes, []);
});

test('storage: normalizeState sanitizes settings and saved mixes', () => {
  const raw = {
    version: 1,
    settings: { master: 5, bass: 99, treble: -99, pan: 4, timerMinutes: 50, layers: { rain: { on: true, volume: 2 }, ocean: 0.4 } },
    mixes: [
      { id: 'm1', name: '  Evening  ', master: 9, bass: 'x', treble: 2, pan: -0.2, layers: { rain: { on: true, volume: 0.6 }, fire: { on: false, volume: 0.5 } }, createdAt: 111 },
      { id: 'm1', name: 'Duplicate id skipped' },
      'not-an-object',
      { id: 'm2', name: '', layers: {} },
      { id: 'm3', name: 'Third' }
    ]
  };
  const s = storage.normalizeState(raw);
  assert.equal(s.version, 1);
  assert.equal(s.settings.master, 1);
  assert.equal(s.settings.bass, 12);
  assert.equal(s.settings.treble, -12);
  assert.equal(s.settings.pan, 1);
  assert.equal(s.settings.timerMinutes, 50);
  assert.equal(s.settings.layers.rain.on, true);
  assert.equal(s.settings.layers.rain.volume, 1);
  assert.equal(s.settings.layers.ocean.on, true);
  assert.equal(s.settings.layers.ocean.volume, 0.4);
  assert.equal(s.settings.layers.forest.on, false);
  assert.equal(s.mixes.length, 3);
  assert.equal(s.mixes[0].id, 'm1');
  assert.equal(s.mixes[0].name, 'Evening');
  assert.equal(s.mixes[0].master, 1);
  assert.equal(s.mixes[0].bass, 0);
  assert.equal(s.mixes[0].treble, 2);
  assert.equal(s.mixes[0].pan, -0.2);
  assert.equal(s.mixes[0].createdAt, 111);
  assert.equal(s.mixes[0].layers.rain.on, true);
  assert.equal(s.mixes[0].layers.fire.on, false);
  assert.equal(s.mixes[1].id, 'm2');
  assert.equal(s.mixes[1].name, 'Mix 4');
  assert.equal(s.mixes[2].id, 'm3');
});

test('storage: addMix snapshots current settings, validates and caps at 12', () => {
  store.clear();
  storage.resetState();
  storage.updateSettings({ master: 0.55, bass: 4, layers: { rain: { on: true, volume: 0.7 }, forest: { on: false, volume: 0.2 }, ocean: { on: false, volume: 0.3 }, fire: { on: false, volume: 0.3 }, night: { on: false, volume: 0.3 }, stream: { on: false, volume: 0.3 } } });
  assert.equal(storage.addMix('   ').ok, false);
  assert.equal(storage.addMix('   ').reason, 'name');
  const first = storage.addMix('  Rainy   night ');
  assert.equal(first.ok, true);
  assert.equal(first.mix.name, 'Rainy night');
  assert.equal(first.mix.master, 0.55);
  assert.equal(first.mix.bass, 4);
  assert.equal(first.mix.layers.rain.on, true);
  assert.equal(first.mix.layers.rain.volume, 0.7);
  assert.equal(first.mix.layers.forest.on, false);
  assert.deepEqual(storage.state.mixes[0], first.mix);
  assert.deepEqual(storage.exportSnapshot().settings.master, 0.55);
  // snapshot is independent from later settings changes
  storage.updateSettings({ master: 0.1 });
  assert.equal(storage.state.mixes[0].master, 0.55);

  for (let i = 0; i < 20; i += 1) {
    const res = storage.addMix(`Mix ${i}`);
    if (i < MAX_SAVED_MIXES - 1) assert.equal(res.ok, true, `mix ${i}`);
    else {
      assert.equal(res.ok, false);
      assert.equal(res.reason, 'limit');
    }
  }
  assert.equal(storage.state.mixes.length, MAX_SAVED_MIXES);
  assert.equal(new Set(storage.state.mixes.map((m) => m.id)).size, MAX_SAVED_MIXES);
  assert.ok(storage.state.mixes[0].name === `Mix ${MAX_SAVED_MIXES - 2}`);
});

test('storage: applyMix, getMix, removeMix persist and restore settings', () => {
  store.clear();
  storage.resetState();
  storage.updateSettings({ master: 0.3, pan: -0.4, layers: { ...storage.state.settings.layers, rain: { on: true, volume: 0.8 }, forest: { on: false, volume: 0.5 }, ocean: { on: false, volume: 0.5 }, fire: { on: false, volume: 0.5 }, night: { on: false, volume: 0.5 }, stream: { on: false, volume: 0.5 } } });
  const saved = storage.addMix('Rain only').mix;
  assert.ok(storage.getMix(saved.id));
  assert.equal(storage.getMix('nope'), null);
  storage.setSettings(storage.defaults().settings);
  assert.equal(storage.state.settings.master, 0.8);
  const applied = storage.applyMix(saved.id);
  assert.equal(applied.master, 0.3);
  assert.equal(applied.pan, -0.4);
  assert.equal(applied.layers.rain.on, true);
  assert.equal(applied.layers.rain.volume, 0.8);
  assert.equal(applied.layers.forest.on, false);
  assert.equal(storage.applyMix('nope'), null);
  assert.equal(storage.removeMix('nope'), false);
  assert.equal(storage.removeMix(saved.id), true);
  assert.equal(storage.state.mixes.length, 0);
  const raw = JSON.parse(store.get(storage.STATE_KEY));
  assert.equal(raw.version, 1);
  assert.equal(raw.settings.master, 0.3);
  assert.deepEqual(raw.mixes, []);
  // presets still work after applying saved mixes
  assert.ok(PRESETS.length >= 8);
  assert.deepEqual(snapshotMix(applied).layers.rain, { on: true, volume: 0.8 });
});

test('storage: save handles denied storage and resetState restores defaults', () => {
  const prev = globalThis.localStorage;
  try {
    globalThis.localStorage = {
      getItem: () => { throw new Error('denied'); },
      setItem: () => { throw new Error('denied'); },
      removeItem: () => { throw new Error('denied'); }
    };
    assert.equal(storage.save(), false);
    assert.deepEqual(storage.parseState('{"settings":{"master":0.5}}').settings.master, 0.5);
  } finally {
    globalThis.localStorage = prev;
  }
  const reset = storage.resetState();
  assert.equal(reset.mixes.length, 0);
  assert.equal(reset.settings.master, 0.8);
  const raw = JSON.parse(store.get(storage.STATE_KEY));
  assert.equal(raw.settings.master, 0.8);
  assert.equal(storage.updateSettings({ bass: 5 }).bass, 5);
  assert.equal(storage.setSettings({ treble: -5 }).treble, -5);
});
