/* The twelve hours as places: every thing can be reached on foot, every door has a key, every room of
   light has an answer. No fighting here, only walking and arithmetic. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildZones } from '../src/world/index.js';
import { buildWorld, SOLID } from '../src/world/kit.js';
import { findPath, addBox } from '../src/sim/world.js';
import { traceLight, TURN } from '../src/sim/mechanics.js';
import { loadWorld } from './load.mjs';
import { NPC, FOE } from '../src/game/cast.js';
import { LOOKS } from '../src/gfx/looks.js';
import { inspect } from '../scripts/budgets.mjs';

const { zones, order, brazierZone } = buildZones(), W = loadWorld('en');
const props = new Set(Object.keys(inspect(new URL('../assets/models/props.glb', import.meta.url).pathname).meshes).map(n => n.replace(/^p_/, '')));
const models = new Set(fs.readdirSync(new URL('../assets/models/', import.meta.url)).filter(f => f.startsWith('c_')).map(f => f.slice(2, -4)));

/* the world with every door open, every bridge up, every raft and boat joined to its shores */
function openWorld(z, { wet = false } = {}) {
  const open = {}; for (const g of z.gates) open[g.id] = true;
  const w = buildWorld(z, open);
  w.floors.forEach((f, i) => { if (z.floors[i]?.when) f.off = false; });
  for (const m of z.mech) {
    if (m.kind === 'deck') { const [ww, d] = m.deck; w.floors.push({ minX: Math.min(m.from.x, m.to.x) - ww / 2, maxX: Math.max(m.from.x, m.to.x) + ww / 2, minZ: Math.min(m.from.z, m.to.z) - d / 2, maxZ: Math.max(m.from.z, m.to.z) + d / 2, y0: 0, y1: 0, axis: 'z' }); }
    if (m.kind === 'sluice' && wet) { w.waterY = m.levels[1]; for (const r of m.rafts) for (const f of w.floors) if (f.id === r.id) f.y0 = f.y1 = r.hi; }
    if (m.kind === 'blocks') for (const b of m.blocks) addBox(w, b.x, b.z, 1.8, 1.8, 'block');
  }
  return w;
}
const things = z => [
  ...z.pickups.map(q => [q.id, q, 1.6]), ...z.npcs.filter(n => n.id !== 'behemoth').map(n => [n.id, n, n.range - 0.4]), ...z.reads.map(q => [q.key, q, 1.9]),
  ...z.braziers.map(q => [q.id, q, 2.3]), ...z.enemies.map((q, i) => [`${q.type} ${i}`, q, 2.2]), ...z.ngEnemies.map((q, i) => [`ng ${q.type} ${i}`, q, 2.2]), ...z.exits.map(q => [`exit ${q.to}`, { x: (q.minX + q.maxX) / 2, z: (q.minZ + q.maxZ) / 2 }, 1.5]),
  ...z.mech.flatMap(m => [...(m.spots || []).map((s, i) => [`${m.id} ${i}`, s, 2]), ...(m.wheels || []).map((s, i) => [`wheel ${i}`, s, 2]), ...(m.mirrors || []).map((s, i) => [`mirror ${i}`, s, 1.9]), ...(m.reset ? [['lever', m.reset, 2]] : [])]),
];

test('twelve hours, in order, each opening on the next', () => {
  assert.equal(order.length, 12);
  order.forEach((id, i) => { const z = zones[id]; assert.equal(z.hour, i + 1); if (i < 11 && id !== 'apep') assert.ok(z.exits.some(x => x.to === order[i + 1]), `${id} leads on`); assert.ok(z.braziers.length, `${id} has a brazier`); });
  assert.equal(brazierZone.b4, 'scales');
});

for (const id of order) {
  const z = zones[id];
  test(`${id}: everything can be reached on foot`, () => {
    const dry = openWorld(z), wet = z.mech.some(m => m.kind === 'sluice') ? openWorld(z, { wet: true }) : null, bad = [];
    for (const [name, q, r] of things(z)) {
      const ok = w => findPath(w, z.spawn.x, z.spawn.z, q.x, q.z, { cell: 0.7, reach: r, limit: 60000 }).complete;
      if (!ok(dry) && !(wet && ok(wet))) bad.push(`${name} at ${q.x}, ${q.z}`);
    }
    assert.deepEqual(bad, []);
  });
  test(`${id}: every creature, prop, word and light it names exists`, () => {
    assert.ok(LOOKS[z.look], z.look); assert.ok(W.zones[id].name && W.zones[id].card);
    const bad = [];
    for (const p of z.pieces) if (!props.has({ column_hathor: 'column_papyrus' }[p.model] || p.model)) bad.push(`prop ${p.model}`);
    for (const e of [...z.enemies, ...z.ngEnemies, ...(z.boss ? [z.boss] : []), ...z.mech.flatMap(m => (m.waves || []).flatMap(w => w.foes))]) { const d = W.enemies[e.type]; if (!d) bad.push(`enemy ${e.type}`); else if (!d.object && !(FOE[d.model] && models.has(FOE[d.model].model))) bad.push(`model ${d.model}`); }
    for (const n of z.npcs) { if (!W.npcs[n.id]) bad.push(`soul ${n.id}`); const k = NPC[n.look || n.id]; if (!k) bad.push(`look ${n.look || n.id}`); else for (const q of k.pair || [k]) if (!models.has(q.model)) bad.push(`model ${q.model}`); }
    for (const q of z.reads) if (!W.inscriptions[q.key]) bad.push(`inscription ${q.key}`);
    for (const q of z.tips) if (!W.ui.tip[q.key]) bad.push(`tip ${q.key}`);
    for (const g of z.gates) if (!g.arena && !g.boss && g.id !== 'gate_minos' && !W.closed[g.closed]) bad.push(`gate ${g.id}`);
    for (const q of z.pickups) if (!/^(shard|name)_/.test(q.id) && !W.pickups[q.id]) bad.push(`pickup ${q.id}`); else if (/^name_/.test(q.id) && !W.names[q.id]) bad.push(q.id);
    assert.deepEqual(bad, []);
  });
}

test('eight names, ten shards, no two things with the same id', () => {
  const ids = order.flatMap(i => zones[i].pickups.map(p => p.id));
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(ids.filter(i => i.startsWith('name_')).length, 8);
  assert.equal(ids.filter(i => i.startsWith('shard_')).length, 10);
  assert.equal(Object.keys(W.names).length, 8);
  const altars = zones.truths.mech.find(m => m.kind === 'altars').spots;
  assert.deepEqual(altars.map(a => a.i), [...Array(42).keys()]);
});

/* every combination of mirror turns; blocks tried on every square they could be pushed to */
export function solveLight(z, m) {
  const w = openWorld(z), lines = [];
  w.boxes = w.boxes.filter(b => b.id !== 'block');
  const blocks = z.mech.filter(q => q.kind === 'blocks').flatMap(q => q.blocks), free = m.mirrors.map((q, i) => i).filter(i => !m.mirrors[i].fixed);
  const spots = []; const ri = m.mirrors.findIndex(q => q.block);
  if (ri < 0) spots.push(null); else { const b = blocks.find(q => q.id === m.mirrors[ri].block); for (let dx = -8; dx <= 8; dx += 2) for (let dz = -10; dz <= 10; dz += 2) spots.push({ x: b.x + dx, z: b.z + dz }); }
  for (const s of spots) for (let k = 0; k < 16 ** free.length; k++) {
    const mir = m.mirrors.map((q, i) => ({ ...q, ...(i === ri ? s : {}), turns: 0 }));
    let n = k; for (const i of free) { mir[i].turns = n % 16; mir[i].a += (n % 16) * TURN; n = Math.floor(n / 16); }
    const cry = m.crystals.map(c => ({ ...c, crystal: true })), r = traceLight(w, m.source, mir, cry);
    if (r.hits.length === cry.length) lines.push({ block: s, turns: free.map(i => mir[i].turns) });
  }
  return lines;
}
test('every room of light has an answer, and is not already solved', () => {
  for (const m of zones.pyramid.mech.filter(q => q.kind === 'light')) {
    const s = solveLight(zones.pyramid, m);
    assert.ok(s.length, `${m.id} can be solved`);
    assert.ok(!s.some(q => q.turns.every(t => t === 0) && (!q.block || (q.block.x === 0 && q.block.z === 52))), `${m.id} starts unsolved`);
  }
});
void SOLID;
