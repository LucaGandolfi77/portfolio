import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createWorld, step, act, rebuildNetwork, canPlace, endlessWave } from '../js/sim.js';
import { RULES, NIGHTS, ENEMIES, GLYPHS } from '../js/data.js';
import { classify, DRAG_PX, HOLD_MS } from '../js/input.js';
import { makeRng } from '../js/rng.js';
import { playNight } from './_play.mjs';

function placeTriangle(w, cx = 0, cz = 5, s = 2.2) {
  const pts = [[cx - s, cz - s * 0.6], [cx + s, cz - s * 0.6], [cx, cz + s]];
  pts.forEach(([x, z], i) => assert.ok(act(w, { type: 'move', id: i, x, z }), `move ${i}`));
  for (let i = 0; i < 40; i++) step(w);
}

test('rng is deterministic per seed', () => {
  const a = makeRng(42), b = makeRng(42), c = makeRng(43);
  const sa = Array.from({ length: 5 }, a.next), sb = Array.from({ length: 5 }, b.next);
  assert.deepEqual(sa, sb);
  assert.notDeepEqual(sa, Array.from({ length: 5 }, c.next));
});

test('same seed and inputs give the same night', () => {
  const run = () => playNight({ seed: 7, night: 3, pylons: 4, glyphTier: 1 });
  const a = run(), b = run();
  assert.equal(a.hp, b.hp);
  assert.equal(a.t, b.t);
  assert.equal(a.w.stats.kills, b.w.stats.kills);
});

test('pylons start docked and unlinked; three placed pylons make a cage', () => {
  const w = createWorld({ seed: 1 });
  rebuildNetwork(w);
  assert.equal(w.links.length, 0);
  placeTriangle(w);
  assert.equal(w.links.filter((l) => !l.blocked).length, 3);
  assert.equal(w.cages.length, 1);
});

test('the calm forbids placement near the beacon and grounds wires through it', () => {
  const w = createWorld({ seed: 1 });
  assert.equal(canPlace(w, 0, 1, 1), false);
  assert.equal(act(w, { type: 'move', id: 0, x: 1, z: 1 }), false);
  act(w, { type: 'move', id: 0, x: -2.8, z: 0.3 });
  act(w, { type: 'move', id: 1, x: 2.8, z: 0.3 });
  for (let i = 0; i < 30; i++) step(w);
  assert.equal(w.links.length, 1);
  assert.equal(w.links[0].blocked, true);
  assert.equal(w.links[0].calm, true);
});

test('moving a pylon lands with thunder and a cooldown', () => {
  const w = createWorld({ seed: 1 });
  act(w, { type: 'move', id: 0, x: 0, z: 5 });
  let thunder = false;
  for (let i = 0; i < 30; i++) { step(w); if (w.events.some((e) => e.k === 'thunder')) thunder = true; }
  assert.ok(thunder);
  assert.equal(w.pylons[0].flying, false);
  act(w, { type: 'move', id: 0, x: 3, z: 5 });
  for (let i = 0; i < 30; i++) step(w);
  assert.equal(act(w, { type: 'move', id: 0, x: 3, z: 6 }), false, 'still cooling down');
});

test('wires damage veils but not insulated; cages amplify', () => {
  const w = createWorld({ seed: 1 });
  placeTriangle(w);
  w.phase = 'wave'; w.queue = [];
  const A = w.pylons[0], B = w.pylons[1];
  const mx = (A.x + B.x) / 2, mz = (A.z + B.z) / 2;
  w.enemies.push({ id: 900, type: 'veil', x: mx, z: mz, hp: 100, max: 100, speed: 0, r: 0.35, air: 0, hop: 0, phase: 0, attached: -1, leader: 0, caged: false, slow: 1, pulse: 0, stage: 0, hitBy: '', hurt: 0, alive: true });
  w.enemies.push({ id: 901, type: 'insulated', x: mx + 0.05, z: mz, hp: 100, max: 100, speed: 0, r: 0.45, air: 0, hop: 0, phase: 0, attached: -1, leader: 0, caged: false, slow: 1, pulse: 0, stage: 0, hitBy: '', hurt: 0, alive: true });
  for (let i = 0; i < 10; i++) step(w);
  const veil = w.enemies.find((e) => e.id === 900), ins = w.enemies.find((e) => e.id === 901);
  assert.ok(veil.hp < 100);
  assert.ok(ins.hp >= 100 - RULES.cageDps * RULES.cageAmp * 0.5, 'insulated only takes cage burn');
});

test('gemmule killed by a wire outside a cage splits', () => {
  const w = createWorld({ seed: 2 });
  act(w, { type: 'move', id: 0, x: -2.5, z: 5 });
  act(w, { type: 'move', id: 1, x: 2.5, z: 5 });
  for (let i = 0; i < 40; i++) step(w);
  w.phase = 'wave'; w.queue = [];
  w.enemies.push({ id: 950, type: 'gemmule', x: 0, z: 5, hp: 0.1, max: 20, speed: 0, r: 0.4, air: 0, hop: 0, phase: 0, attached: -1, leader: 0, caged: false, slow: 1, pulse: 0, stage: 0, hitBy: '', hurt: 0, alive: true });
  step(w);
  assert.equal(w.enemies.filter((e) => e.type === 'spore').length, ENEMIES.gemmule.splitCount);
});

test('leech attaches, disables its pylon, and lets go after drinking', () => {
  const w = createWorld({ seed: 3 });
  placeTriangle(w);
  w.phase = 'wave'; w.queue = [];
  const p = w.pylons[2];
  w.enemies.push({ id: 960, type: 'leech', x: p.x + 0.2, z: p.z, hp: 999, max: 999, speed: 1.5, r: 0.35, air: 0, hop: 0, phase: 0, attached: -1, leader: 0, caged: false, slow: 1, pulse: 0, stage: 0, hitBy: '', hurt: 0, alive: true, drink: 0, drank: false });
  for (let i = 0; i < 10; i++) step(w);
  assert.equal(p.leech, 960);
  assert.equal(w.cages.length, 0, 'a leeched pylon breaks the cage');
  for (let i = 0; i < 30 * (ENEMIES.leech.drinkTime + 1); i++) step(w);
  assert.equal(p.leech, 0);
});

test('strike spends charge and hits after a delay', () => {
  const w = createWorld({ seed: 4, startCharge: 5 });
  w.phase = 'wave'; w.queue = [];
  w.enemies.push({ id: 970, type: 'veil', x: 0, z: 8, hp: 10, max: 10, speed: 0, r: 0.35, air: 0, hop: 0, phase: 0, attached: -1, leader: 0, caged: false, slow: 1, pulse: 0, stage: 0, hitBy: '', hurt: 0, alive: true });
  assert.ok(act(w, { type: 'strike', x: 0, z: 8 }));
  assert.equal(w.charge, 5 - RULES.strikeCost);
  step(w);
  assert.equal(w.enemies.length, 1, 'not yet');
  for (let i = 0; i < 15; i++) step(w);
  assert.equal(w.enemies.length, 0);
  w.charge = 0;
  assert.equal(act(w, { type: 'strike', x: 0, z: 8 }), false);
});

test('draft offers three unique glyphs of the unlocked tier', () => {
  const w = createWorld({ seed: 5, glyphTier: 0 });
  w.waveIndex = 0;
  w.phase = 'wave'; w.queue = []; w.enemies = [];
  step(w);
  assert.equal(w.phase, 'draft');
  assert.equal(new Set(w.offer).size, 3);
  for (const g of w.offer) assert.equal(GLYPHS[g].tier, 0);
  assert.ok(act(w, { type: 'pick', glyph: w.offer[0] }));
  assert.equal(w.phase, 'prep');
});

test('input classifier thresholds', () => {
  assert.equal(classify({ onPylon: true, movedPx: DRAG_PX + 1, heldMs: 50, released: false }), 'drag');
  assert.equal(classify({ onPylon: true, movedPx: 2, heldMs: HOLD_MS + 1, released: true }), 'hold');
  assert.equal(classify({ onPylon: false, movedPx: 3, heldMs: 120, released: true }), 'tap');
  assert.equal(classify({ onPylon: false, movedPx: 40, heldMs: 120, released: true }), 'none');
  // press, rest 500 ms, then move: still a drag, never an overcharge
  assert.equal(classify({ onPylon: true, movedPx: 40, heldMs: 500, released: false }), 'drag');
  assert.equal(classify({ onPylon: true, movedPx: 2, heldMs: 500, released: false }), 'pending');
  assert.equal(classify({ onPylon: true, movedPx: 2, heldMs: 500, released: true }), 'hold');
  assert.equal(classify({ onPylon: true, movedPx: 2, heldMs: 100, released: true }), 'tapPylon');
});

test('overcharge is refused on a docked pylon', () => {
  const w = createWorld({ seed: 1, startCharge: 10 });
  assert.equal(act(w, { type: 'overcharge', id: 0 }), false);
  assert.equal(w.charge, 10);
});

test('endless waves escalate and include bosses', () => {
  const w = createWorld({ seed: 9, endless: true });
  const count = (n) => endlessWave(w, n).reduce((s, g) => s + g.count, 0);
  assert.ok(count(10) > count(1));
  assert.ok(endlessWave(w, 4).some((g) => ENEMIES[g.type].tags.includes('boss')));
});
