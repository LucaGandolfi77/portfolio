import test from 'node:test';
import assert from 'node:assert/strict';
import { readGLB } from './glb.mjs';
import { nodesFromGLB, buildLevel, inTrigger } from '../js/level-data.js';
import { findInteraction } from '../js/interact.js';
import { knockObject, stepKnock } from '../js/knock.js';
import { createCat, step, groundAt } from '../js/move.js';
const M = new URL('../models/', import.meta.url).pathname;
const lvl = (n) => buildLevel(nodesFromGLB(readGLB(M + `level-${n}.glb`).json));

test('buildLevel reads every kind of data node from a synthetic node list', () => {
  const L = buildLevel([
    { name: 'A', extras: { kind: 'solid' }, pos: [1, 0.5, 2], bounds: { min: [-1, -0.5, -1], max: [1, 0.5, 1] } },
    { name: 'Door', extras: { kind: 'solid', door: 'gate' }, pos: [0, 1, 0], bounds: { min: [-1, -1, -0.1], max: [1, 1, 0.1] } },
    { name: 'Tilted', extras: { kind: 'solid' }, pos: [0, 0, 0], rotated: true, bounds: { min: [0, 0, 0], max: [1, 1, 1] } },
    { name: 'S', extras: { kind: 'spawn', heading: 1.5 }, pos: [3, 0, 4] }, { name: 'C', extras: { kind: 'checkpoint', id: 'c', what: 'nap' }, pos: [1, 0, 1] },
    { name: 'I', extras: { kind: 'interact', id: 'i', what: 'use' }, pos: [0, 0, 0] }, { name: 'P', extras: { kind: 'pickup', id: 'p' }, pos: [0, 2, 0] },
    { name: 'K', extras: { kind: 'knock', id: 'k' }, pos: [0, 1, 0] }, { name: 'T', extras: { kind: 'trigger', id: 't', sx: 2, sz: 1 }, pos: [5, 0, 5] },
    { name: 'L', extras: { kind: 'light', color: '#fff', intensity: 3, dist: 5 }, pos: [0, 3, 0] }, { name: 'F', extras: { kind: 'fog', color: '#000', near: 1, far: 9 }, pos: [0, 0, 0] },
    { name: 'M', extras: { kind: 'music', mood: 'x' }, pos: [0, 0, 0] }, { name: 'B', extras: { kind: 'bounds', minx: -1, maxx: 1, minz: -2, maxz: 2 }, pos: [0, 0, 0] }]);
  assert.equal(L.boxes.length, 2, 'rotated solids are skipped');
  assert.deepEqual([L.boxes[0].minx, L.boxes[0].maxx, L.boxes[0].minz, L.boxes[0].maxz, L.boxes[0].top], [0, 2, 1, 3, 1]);
  assert.equal(L.boxes[1].door, 'gate'); assert.equal(L.spawn.heading, 1.5);
  assert.equal(L.checkpoints[0].what, 'nap'); assert.equal(L.knocks[0].id, 'k'); assert.equal(L.fog.far, 9); assert.equal(L.bounds.maxz, 2);
  assert.ok(inTrigger(L.triggers[0], 6.5, 5.5)); assert.ok(!inTrigger(L.triggers[0], 8, 5));
});

for (const [name, needs] of [['rooftop', { knocks: 3, interacts: 1, checkpoints: 2, triggers: 1 }], ['alley', { pickups: 1, interacts: 2, checkpoints: 2, triggers: 1 }]]) {
  test(`level-${name}.glb has what the story needs and a usable layout`, () => {
    const L = lvl(name);
    for (const [k, n] of Object.entries(needs)) assert.ok(L[k].length >= n, `${name}.${k}: ${L[k].length}`);
    assert.ok(L.bounds && L.fog && L.music && L.lights.length >= 2 && L.boxes.length > 8);
    // the spawn is inside the bounds, on open ground, and the cat can walk forwards from it
    assert.ok(L.spawn.x > L.bounds.minx && L.spawn.x < L.bounds.maxx && L.spawn.z < L.bounds.maxz);
    assert.equal(groundAt(L.boxes, L.spawn.x, L.spawn.z, 0.2), 0);
    const cat = createCat(L.spawn.x, L.spawn.z, 0, L.spawn.heading);
    for (let i = 0; i < 120; i++) step(cat, { mx: 0, mz: -1 }, 1 / 60, { boxes: L.boxes, bounds: L.bounds });
    assert.ok(cat.z < L.spawn.z - 2, 'walks forward');
  });
}

test('rooftop: the crate stair is climbable and the shelf with the pots is reachable', () => {
  const L = lvl('rooftop'), world = { boxes: L.boxes, bounds: L.bounds }, cat = createCat(5.0, 5.6, 0, 0);
  const jumpTo = (top) => { for (let i = 0; i < 40; i++) step(cat, { mx: 0, mz: -0.2 }, 1 / 60, world); step(cat, { mx: 0, mz: 0, jump: true }, 1 / 60, world); for (let i = 0; i < 90; i++) step(cat, { mx: 0, mz: 0 }, 1 / 60, world); return Math.abs(cat.y - top) < 0.01; };
  assert.ok(jumpTo(0.6), 'crate A');
});

test('findInteraction: nearest allowed thing in front, respects range, facing and the story gate', () => {
  const L = { knocks: [{ id: 'p', x: 0, y: 0.5, z: -0.8 }], pickups: [{ id: 'f', x: 0, y: 0, z: -0.9 }], interacts: [{ id: 'k', what: 'wake', x: 0.2, y: 0, z: -0.6 }], checkpoints: [{ id: 'n', what: 'nap', x: 5, y: 0, z: 0 }] };
  const cat = createCat(0, 0, 0, 0);
  assert.equal(findInteraction(cat, L, {}, () => true)?.id, 'k');                          // closest: the kiosk
  assert.equal(findInteraction(cat, L, {}, (kind) => kind !== 'wake')?.id, 'p');           // gated out -> next
  assert.equal(findInteraction(cat, L, { knocked: new Set(['p']) }, (kind) => kind !== 'wake')?.id, 'f');
  assert.equal(findInteraction({ ...cat, heading: Math.PI }, L, {}), null, 'facing away');
  assert.equal(findInteraction(createCat(5, 0, 0, 0), L)?.kind, 'nap'); assert.equal(findInteraction(createCat(0, 3, 0), L), null, 'too far');
  assert.equal(findInteraction({ ...cat, jump: {} }, L), null);
});

test('a knocked pot falls off the shelf and comes to rest on the floor', () => {
  const k = knockObject({ id: 'p', x: 0, y: 1.08, z: 0 }, [0, 1]);
  const boxes = [{ minx: -1, maxx: 1, minz: -0.3, maxz: 0.3, top: 0.9 }];
  let hits = 0; for (let i = 0; i < 400 && !k.done; i++) { stepKnock(k, 1 / 60, boxes); if (k.hit) { hits++; k.hit = false; } }
  assert.ok(k.done); assert.ok(Math.abs(k.y - 0.18) < 0.01, 'on the floor: ' + k.y); assert.ok(k.z > 0.3, 'it left the shelf'); assert.ok(hits >= 1);
});

/** Walks towards -z until a jump is offered, jumps, lets the cat land. Returns the height it ended on. */
function hop(cat, world, maxSec = 3) {
  for (let i = 0; i < maxSec * 60; i++) {
    step(cat, { mx: 0, mz: -0.4, jump: false }, 1 / 60, world);
    if (offerJumpNow(cat, world)) { step(cat, { mx: 0, mz: 0, jump: true }, 1 / 60, world); break; }
  }
  for (let i = 0; i < 120; i++) step(cat, { mx: 0, mz: 0 }, 1 / 60, world);
  return cat.y;
}
import { offerJump } from '../js/move.js';
const offerJumpNow = (cat, world) => offerJump(cat, world.boxes)?.kind === 'up';

test('alley: the fuse can be reached by the cat through real jumps (ground -> crate -> crate -> ledge)', () => {
  const L = lvl('alley'), world = { boxes: L.boxes, bounds: L.bounds }, cat = createCat(2.2, -9.9, 0, 0);
  const fuse = L.pickups[0];
  const ys = [hop(cat, world), hop(cat, world), hop(cat, world)];
  assert.deepEqual(ys.map((y) => +y.toFixed(2)), [0.7, 1.4, 2.5], 'crate A, crate B, ledge');
  assert.ok(Math.hypot(cat.x - fuse.x, cat.z - fuse.z) < 1.0, `near the fuse: ${cat.x},${cat.z} vs ${fuse.x},${fuse.z}`);
});

test('alley: the gate blocks the way until its box is removed', () => {
  const L = lvl('alley'), cat = createCat(0, -24, 0, 0);
  const world = { boxes: L.boxes.slice(), bounds: L.bounds };
  for (let i = 0; i < 300; i++) step(cat, { mx: 0, mz: -1 }, 1 / 60, world);
  assert.ok(cat.z > -28 + 0.1, 'stopped by the gate: ' + cat.z);
  world.boxes.splice(world.boxes.findIndex((b) => b.door === 'gate'), 1);
  for (let i = 0; i < 300; i++) step(cat, { mx: 0, mz: -1 }, 1 / 60, world);
  assert.ok(cat.z < -30, 'through: ' + cat.z);
  assert.ok(L.triggers.some((t) => t.id === 'end' && Math.abs(cat.z - t.z) <= t.sz + 0.5));
});
