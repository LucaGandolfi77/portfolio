import test from 'node:test';
import assert from 'node:assert/strict';
import { readGLB } from './glb.mjs';
import { nodesFromGLB, buildLevel } from '../js/level-data.js';
import { findInteraction, RANGE, FACING } from '../js/interact.js';
import { createCat, step, groundAt, headingOf, CFG } from '../js/move.js';
const M = new URL('../models/', import.meta.url).pathname;
const lvl = (n) => buildLevel(nodesFromGLB(readGLB(M + `level-${n}.glb`).json));
const inside = (L, x, z, y) => L.boxes.some((b) => b.top > y + CFG.step + 1e-6 && x > b.minx - CFG.radius && x < b.maxx + CFG.radius && z > b.minz - CFG.radius && z < b.maxz + CFG.radius);

/** Every pickup, pot, switch, memory, Tinker and bed of every chapter can be used from plenty of places around it (not walled in, not too high). */
for (const name of ['rooftop', 'alley', 'market', 'undercroft', 'tower', 'garden', 'cafe']) {
  test(`${name}: everything the button can use is reachable from several standing spots`, () => {
    const L = lvl(name);
    const things = [...L.pickups.map((o) => ['pick', o]), ...L.knocks.map((o) => ['knock', o]), ...L.interacts.map((o) => ['use ' + o.what, o]), ...L.memories.map((o) => ['memory', o]), ...L.npcs.map((o) => ['talk', o]), ...L.checkpoints.filter((c) => c.what === 'nap').map((o) => ['nap', o])];
    assert.ok(things.length >= 2, 'there is something to do');
    for (const [kind, o] of things) {
      let ok = 0;
      for (let r = 0.35; r <= 0.95; r += 0.15) for (let a = 0; a < 24; a++) {
        const x = o.x + Math.cos((a / 24) * 6.283) * r, z = o.z + Math.sin((a / 24) * 6.283) * r, y = groundAt(L.boxes, x, z, CFG.radius, o.y + 0.3);
        if (inside(L, x, z, y)) continue;
        const h = findInteraction(createCat(x, z, y, headingOf(o.x - x, o.z - z)), L, {}, () => true);
        if (h && h.id === o.id) ok++;
      }
      assert.ok(ok >= 6, `${name} ${kind} ${o.id}: only ${ok} usable spots`);
    }
  });
}

test('the action cone is generous: the thing is found even when it is almost beside the cat', () => {
  const L = { knocks: [], pickups: [{ id: 'p', x: 0.9, y: 0, z: -0.2 }], interacts: [], checkpoints: [] };
  assert.ok(RANGE >= 1.1 && FACING >= 1.4);
  assert.equal(findInteraction(createCat(0, 0, 0, 0), L)?.id, 'p', 'almost to the side of the cat (about 78 degrees off its nose)');
  assert.equal(findInteraction(createCat(0, 0, 0, Math.PI), L), null, 'but not behind it');
});
test('the chosen target does not flicker between two things at nearly the same distance', () => {
  const L = { knocks: [], pickups: [{ id: 'a', x: 0.05, y: 0, z: -0.8 }, { id: 'b', x: -0.05, y: 0, z: -0.78 }], interacts: [], checkpoints: [] }, cat = createCat(0, 0, 0, 0);
  const first = findInteraction(cat, L)?.id, other = first === 'a' ? 'b' : 'a';
  assert.equal(findInteraction(cat, L, {}, () => true, other)?.id, other, 'sticks with the previous target');
  assert.equal(findInteraction(cat, L, {}, () => true, 'zzz')?.id, first, 'an unknown previous target changes nothing');
});
test('the jump button always answers: with nothing to climb it is a little hop on the spot', () => {
  const cat = createCat(0, 0, 0, 0), world = { boxes: [] }; const ev = step(cat, { mx: 0, mz: 0, jump: true }, 1 / 60, world);
  assert.ok(ev.includes('hop') && cat.jump && cat.jump.kind === 'hop'); const h0 = cat.heading, x0 = cat.x, z0 = cat.z;
  let peak = 0; for (let i = 0; i < 90 && cat.jump; i++) { step(cat, { mx: 0, mz: 0 }, 1 / 60, world); peak = Math.max(peak, cat.y); }
  assert.ok(peak > 0.08 && peak < 0.3, 'a small hop: ' + peak); assert.equal(cat.y, 0); assert.ok(cat.grounded); assert.equal(cat.heading, h0); assert.equal(cat.x, x0); assert.equal(cat.z, z0);
  const again = step(cat, { mx: 0, mz: 0, jump: true }, 1 / 60, world); assert.ok(!again.includes('hop'), 'not again while landing');
});
test('a real jump still wins over the hop', () => {
  const cat = createCat(0, 0.2, 0, 0), world = { boxes: [{ minx: -1, maxx: 1, minz: -2, maxz: -0.5, top: 0.8 }] };
  assert.ok(step(cat, { mx: 0, mz: 0, jump: true }, 1 / 60, world).includes('jump'));
});
