import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const LumiSave = require('../js/save.js');

function mockStorage() {
  const map = new Map();
  return {
    map,
    getItem(key) { return map.has(key) ? map.get(key) : null; },
    setItem(key, value) { map.set(key, String(value)); },
    removeItem(key) { map.delete(key); }
  };
}

function sample(overrides = {}) {
  return {
    version: 1,
    savedAt: 1700000000000,
    room: 'hubA',
    flags: { mem1: true, dlg_nonna: true },
    inventory: ['miele'],
    memories: [1],
    player: { x: 48, y: 96, char: 'milo', life: 20, maxLife: 20, noxia: 0, maxNoxia: 20 },
    ...overrides
  };
}

test('save: normalizza un salvataggio valido e fa clamp dei valori', () => {
  const clean = LumiSave.normalize({
    version: 1,
    savedAt: '100',
    room: ' forest1 ',
    flags: { ok: 1, dlg_nonna: 1, label: 'north', toobig: 999999, 'bad key': true, 'x!': false },
    inventory: ['miele', 'miele', 'BAD!', 42, 'runa', 'x'.repeat(40)],
    memories: [12, 3, 3, 0, 13, '5', 1.5],
    player: { x: '250', y: -5, char: 'tito', life: 99, maxLife: 20, noxia: -3, maxNoxia: 18 }
  });
  assert.ok(clean);
  assert.equal(clean.version, 1);
  assert.equal(clean.savedAt, 100);
  assert.equal(clean.room, 'forest1');
  assert.deepEqual(clean.flags, { ok: 1, dlg_nonna: 1, label: 'north', toobig: 9999 });
  assert.deepEqual(clean.inventory, ['miele', 'miele', 'runa']);
  assert.deepEqual(clean.memories, [1, 3, 5, 12]);
  assert.equal(clean.player.x, 250);
  assert.equal(clean.player.y, 0);
  assert.equal(clean.player.char, 'tito');
  assert.equal(clean.player.life, 20);
  assert.equal(clean.player.maxLife, 20);
  assert.equal(clean.player.noxia, 0);
  assert.equal(clean.player.maxNoxia, 18);
});

test('save: valori mancanti o corrotti ricadono sui default sicuri', () => {
  const clean = LumiSave.normalize({
    version: 1,
    room: '',
    flags: null,
    inventory: 'miele',
    memories: null,
    player: { x: NaN, y: undefined, char: 'boh', life: 'x', maxLife: 0, noxia: 999, maxNoxia: 'nope' }
  });
  assert.ok(clean);
  assert.equal(clean.room, 'hubA');
  assert.deepEqual(clean.flags, {});
  assert.deepEqual(clean.inventory, []);
  assert.deepEqual(clean.memories, []);
  assert.equal(clean.player.x, 48);
  assert.equal(clean.player.y, 96);
  assert.equal(clean.player.char, 'milo');
  assert.equal(clean.player.maxLife, 1);
  assert.equal(clean.player.life, 1);
  assert.equal(clean.player.maxNoxia, 20);
  assert.equal(clean.player.noxia, 20);
  assert.ok(Number.isFinite(clean.savedAt));
});

test('save: rifiuta versioni, formati e JSON non validi', () => {
  assert.equal(LumiSave.normalize(null), null);
  assert.equal(LumiSave.normalize('string'), null);
  assert.equal(LumiSave.normalize([]), null);
  assert.equal(LumiSave.normalize({ version: 2, room: 'hubA' }), null);
  assert.equal(LumiSave.normalize({ room: 'hubA' }), null);
  assert.equal(LumiSave.parse(''), null);
  assert.equal(LumiSave.parse('{oops'), null);
  assert.equal(LumiSave.parse(JSON.stringify({ version: 99 })), null);
  assert.equal(LumiSave.serialize({ room: 'hubA' }).includes('"version":1'), true);
});

test('save: round-trip su storage, chiave versionata e pulizia', () => {
  const storage = mockStorage();
  assert.equal(LumiSave.KEY, 'pf.dueLumi.save.v1');
  assert.equal(LumiSave.save(sample(), storage), true);
  assert.ok(storage.map.has(LumiSave.KEY));
  const loaded = LumiSave.load(storage);
  assert.equal(loaded.room, 'hubA');
  assert.equal(loaded.player.x, 48);
  assert.deepEqual(loaded.memories, [1]);
  assert.equal(typeof loaded.savedAt, 'number');
  LumiSave.clear(storage);
  assert.equal(LumiSave.load(storage), null);
  assert.equal(LumiSave.load(null), null);
  assert.equal(LumiSave.save(sample(), { setItem() { throw new Error('quota'); }, getItem() { return null; } }), false);
});

test('save: salva anche senza storage esplicito (localStorage assente in Node)', () => {
  assert.equal(LumiSave.save(sample()), false);
  assert.equal(LumiSave.load(), null);
});
