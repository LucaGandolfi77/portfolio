import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const HERE = dirname(fileURLToPath(import.meta.url));
const APP = resolve(HERE, '..');
const require = createRequire(import.meta.url);
const LumiI18n = require('../js/i18n.js');
const read = (file) => readFileSync(join(APP, file), 'utf8');

function loadWorld() {
  const noop = () => {};
  const gradient = { addColorStop: noop };
  const ctx2d = {
    fillStyle: '',
    fillRect: noop,
    clearRect: noop,
    createLinearGradient: () => gradient
  };
  const sandbox = {
    console,
    document: {
      createElement: () => ({ width: 0, height: 0, getContext: () => ctx2d })
    }
  };
  sandbox.window = sandbox;
  sandbox.self = sandbox;
  sandbox.t = (key) => key;
  vm.createContext(sandbox);
  const source = [
    read('js/palette.js'),
    read('js/world.js'),
    read('js/items.js'),
    read('js/dialogue.js'),
    read('js/story.js')
  ].join('\n;\n');
  vm.runInContext(source, sandbox);
  return {
    rooms: vm.runInContext('ROOMS', sandbox),
    zones: vm.runInContext('ZONES', sandbox),
    legend: vm.runInContext('MAPLEGEND', sandbox),
    tiles: vm.runInContext('TILES', sandbox),
    zoneName: vm.runInContext('zoneName', sandbox),
    zoneChapter: vm.runInContext('zoneChapter', sandbox),
    resetRooms: vm.runInContext('resetRooms', sandbox),
    tileSolid: vm.runInContext('tileSolid', sandbox),
    DLG: vm.runInContext('DLG', sandbox),
    ITEMS: vm.runInContext('ITEMS', sandbox),
    storyBeats: vm.runInContext('storyBeats', sandbox)
  };
}

const world = loadWorld();
const t = (key, vars) => LumiI18n.t(key, vars);

test('mondo: 10 stanze, tile e zone coerenti', () => {
  assert.deepEqual(
    Object.keys(world.rooms).sort(),
    ['coast1', 'coast2', 'crisis', 'finale', 'forest1', 'forest2', 'hubA', 'meadow1', 'meadow2', 'wind1']
  );
  assert.ok(world.tiles.grass);
  assert.ok(world.tiles.tree);
  assert.equal(world.tileSolid('#'), 1);
  assert.equal(world.tileSolid('.'), 0);
  assert.equal(world.tileSolid('?'), 1);
  assert.deepEqual(Object.keys(world.zones).sort(), ['coast', 'crisis', 'finale', 'forest', 'hub', 'meadow', 'wind']);
  for (const [id, zone] of Object.entries(world.zones)) {
    assert.ok(Number.isInteger(zone.chapter) && zone.chapter >= 1, `capitolo ${id}`);
    assert.ok(zone.nameKey, `nameKey ${id}`);
    assert.ok(LumiI18n.keys().it.includes(zone.nameKey), `i18n ${zone.nameKey}`);
    assert.ok(zone.song, `song ${id}`);
  }
  assert.equal(world.zoneChapter('hub'), 1);
  assert.equal(world.zoneChapter('finale'), 7);
  assert.equal(world.zoneName('hub'), 'zone_hub');
});

test('mondo: mappe, spawn, uscite, porte e interruttori validi', () => {
  for (const [id, room] of Object.entries(world.rooms)) {
    assert.equal(room.zone in world.zones, true, `zona ${id}`);
    assert.equal(Array.isArray(room.map), true);
    assert.equal(room.map.length, 12, `righe ${id}`);
    for (const row of room.map) assert.equal(row.length, 30, `colonne ${id}`);
    assert.equal(room.w, 480);
    assert.equal(room.h, 192);
    assert.ok(room.spawn.x > 0 && room.spawn.x < room.w, `spawn x ${id}`);
    assert.ok(room.spawn.y > 0 && room.spawn.y < room.h, `spawn y ${id}`);
    const flags = new Set((room.switches || []).map((s) => s.flag));
    for (const [dir, exit] of Object.entries(room.exits || {})) {
      assert.ok(world.rooms[exit.to], `exit ${id}.${dir} -> ${exit.to}`);
      const target = world.rooms[exit.to];
      assert.ok(exit.x >= 0 && exit.x <= target.w, `exit x ${id}.${dir}`);
      assert.ok(exit.y >= 0 && exit.y <= target.h, `exit y ${id}.${dir}`);
    }
    for (const door of room.doors || []) {
      assert.ok(world.rooms[door.to], `door ${id} -> ${door.to}`);
      assert.ok(flags.has(door.switch), `door switch ${id}: ${door.switch}`);
      const target = world.rooms[door.to];
      assert.ok(door.spawn.x > 0 && door.spawn.x < target.w, `door spawn x ${id}`);
      assert.ok(door.spawn.y > 0 && door.spawn.y < target.h, `door spawn y ${id}`);
    }
  }
});

test('mondo: 12 memorie uniche, 8 NPC e 7 nemici con dialoghi e nomi localizzati', () => {
  const memories = [];
  const npcs = new Set();
  const enemies = new Set();
  for (const room of Object.values(world.rooms)) {
    for (const m of room.mem || []) memories.push(m.id);
    for (const n of room.npcs || []) npcs.add(n.id);
    for (const e of room.enemies || []) enemies.add(e.id);
  }
  memories.sort((a, b) => a - b);
  assert.deepEqual(memories, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  assert.deepEqual([...npcs].sort(), ['bambina', 'contadina', 'custode', 'custodeeco', 'falco', 'focascena', 'nonna', 'signora']);
  assert.deepEqual([...enemies].sort(), ['custode', 'foca', 'lucciola', 'ombra', 'ramenta', 'specchio', 'vento']);
  for (const id of npcs) {
    assert.ok(world.DLG[id], `dialogo mancante: ${id}`);
    assert.ok(t(`npc_${id}`) !== `npc_${id}`, `nome NPC non tradotto: ${id}`);
  }
  for (const id of enemies) {
    assert.ok(t(`enemy_${id}`) !== `enemy_${id}`, `nome nemico non tradotto: ${id}`);
  }
  for (const [npc, entries] of Object.entries(world.DLG)) {
    assert.ok(entries.length >= 1, `voci ${npc}`);
    for (const entry of entries) {
      assert.ok(entry.lines.length >= 1);
      for (const key of entry.lines) {
        assert.ok(LumiI18n.keys().it.includes(key), `riga dialogo ${npc}: ${key}`);
        assert.ok(t(key).trim().length > 0);
      }
      if (entry.item) assert.ok(world.ITEMS[entry.item], `oggetto dialogo ${npc}: ${entry.item}`);
    }
  }
  for (const [id, item] of Object.entries(world.ITEMS)) {
    assert.ok(['heal', 'noxia'].includes(item.effect), `effetto ${id}`);
    assert.ok(item.power > 0, `potere ${id}`);
    assert.ok(t(`item_${id}`) !== `item_${id}`, `nome oggetto ${id}`);
    assert.ok(t(`item_${id}_desc`) !== `item_${id}_desc`, `descrizione oggetto ${id}`);
  }
});

test('storia: intro e finale usano chiavi localizzate esistenti', () => {
  const intro = world.storyBeats('intro');
  const finale = world.storyBeats('finale');
  assert.ok(intro.length >= 4);
  assert.ok(finale.length >= 2);
  for (const beat of [...intro, ...finale]) {
    assert.ok(beat.dur > 0);
    for (const key of beat.lines) {
      assert.ok(key.startsWith('story_'), key);
      assert.ok(LumiI18n.keys().it.includes(key), `chiave storia: ${key}`);
    }
  }
  assert.ok(LumiI18n.keys().it.includes('story_finale_4'));
  assert.ok(LumiI18n.keys().it.includes('story_finale_5'));
  assert.equal(world.storyBeats('altro').length, 0);
});

test('mondo: resetRooms riattiva NPC e nemici', () => {
  world.rooms.meadow1.enemies[0].active = false;
  world.rooms.hubA.npcs[0].active = false;
  world.resetRooms();
  assert.equal(world.rooms.meadow1.enemies[0].active, true);
  assert.equal(world.rooms.hubA.npcs[0].active, true);
});
