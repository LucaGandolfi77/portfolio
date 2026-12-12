import { test } from 'node:test';
import assert from 'node:assert/strict';
import { freeSpots, createBird, stepBird, createFrog, stepFrog, createKitten, stepKitten, KITTEN, BIRD } from '../js/critters.js';

const L = { bounds: { minx: -9, maxx: 9, minz: -18, maxz: 10 }, boxes: [{ minx: -2, maxx: 2, minz: -2, maxz: 2, top: 3 }, { minx: -9, maxx: 9, minz: 9.9, maxz: 10, top: 0.1 }] };

test('free spots are inside the level, away from tall boxes and each other, and repeat for a seed', () => {
  const a = freeSpots(L, 6, 7, [{ x: 0, z: 8 }]); assert.equal(a.length, 6); assert.deepEqual(a, freeSpots(L, 6, 7, [{ x: 0, z: 8 }]));
  for (const p of a) { assert.ok(p.x >= -9 && p.x <= 9 && p.z >= -18 && p.z <= 10); assert.ok(!(p.x > -3.2 && p.x < 3.2 && p.z > -3.2 && p.z < 3.2)); assert.ok(Math.hypot(p.x, p.z - 8) >= 1.9); }
  for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) assert.ok(Math.hypot(a[i].x - a[j].x, a[i].z - a[j].z) >= 1.9);
  assert.deepEqual(freeSpots({ bounds: { minx: 0, maxx: 1, minz: 0, maxz: 1 }, boxes: [{ minx: -5, maxx: 5, minz: -5, maxz: 5, top: 4 }] }, 3, 1), []);
});
test('a sparrow hops about, scatters when the cat comes close, circles away and then comes home', () => {
  const b = createBird({ x: 3, y: 0, z: 3 }, 5), far = { x: 20, z: 20 }; let hops = 0;
  for (let i = 0; i < 400; i++) { const t = b.t; stepBird(b, far, 0.05); if (b.hop === 1) hops++; assert.ok(Math.hypot(b.x - 3, b.z - 3) < 0.6); } assert.ok(hops >= 3); assert.equal(b.state, 'perch');
  stepBird(b, { x: 3.5, z: 3 }, 0.05); assert.equal(b.state, 'fly');
  for (let i = 0; i < 60; i++) stepBird(b, { x: 3.5, z: 3 }, 0.05); assert.equal(b.state, 'away'); assert.ok(b.y > 1.5 && Math.hypot(b.x - 3, b.z - 3) > 3);
  for (let i = 0; i < 40; i++) stepBird(b, { x: 3.5, z: 3 }, 0.05); assert.equal(b.state, 'away');         // stays up while the cat is near
  for (let i = 0; i < 400 && b.state !== 'perch'; i++) stepBird(b, far, 0.05); assert.equal(b.state, 'perch'); assert.ok(Math.abs(b.y) < 0.01 && Math.hypot(b.x - 3, b.z - 3) < 0.6);
  assert.ok(BIRD.scare < BIRD.calm);
});
test('a frog hops in short arcs, stays near home and hops away from the cat', () => {
  const f = createFrog({ x: 0, y: 0, z: 0 }, 3); let maxY = 0, hopped = 0;
  for (let i = 0; i < 1200; i++) { const h = f.hop; stepFrog(f, { x: 50, z: 50 }, 0.05); if (h === 0 && f.hop > 0) hopped++; maxY = Math.max(maxY, f.y); assert.ok(Math.hypot(f.x, f.z) <= 2.3); } assert.ok(hopped > 5 && maxY > 0.1 && maxY < 0.5);
  const g = createFrog({ x: 0, y: 0, z: 0 }, 4); stepFrog(g, { x: 0.5, z: 0 }, 0.05); assert.ok(g.hop > 0 && g.to.x < 0);
});
test('the kitten waits, makes friends after four seconds of purring beside it, then follows and keeps up', () => {
  const k = createKitten({ x: 0, y: 0, z: 0 }), cat = { x: 1.5, y: 0, z: 0, heading: 0, speed: 0 };
  assert.equal(stepKitten(k, cat, 0.05, false), 'near'); assert.equal(stepKitten(k, cat, 0.05, false), null); assert.equal(k.anim, 'sit');
  for (let i = 0; i < 50; i++) stepKitten(k, cat, 0.05, true); assert.ok(!k.joined && k.bond > 2); for (let i = 0; i < 40; i++) stepKitten(k, cat, 0.05, false); assert.ok(k.bond < 2);      // wandering off loses the bond slowly
  let joined = 0; for (let i = 0; i < 120; i++) if (stepKitten(k, cat, 0.05, true) === 'joined') joined++; assert.equal(joined, 1); assert.ok(k.joined);
  const far = { x: 12, y: 1, z: 0, heading: 1, speed: 3 }; for (let i = 0; i < 200; i++) { stepKitten(k, far, 0.05); } assert.ok(Math.hypot(k.x - far.x, k.z - far.z) < KITTEN.follow + 0.3); assert.ok(Math.abs(k.y - 1) < 0.05);
  const gone = { x: 100, y: 0, z: 0, heading: 0, speed: 0 }; stepKitten(k, gone, 0.05); assert.ok(Math.hypot(k.x - gone.x, k.z - gone.z) < 2);                  // never left behind
  const out = createKitten({ x: 0, y: 0, z: 0 }, true); stepKitten(out, { x: 5, y: 0, z: 0, heading: 0, speed: 2 }, 0.05); assert.ok(['walk', 'trot'].includes(out.anim) && out.speed > 0.7);
  const near = createKitten({ x: 0, y: 0, z: 0 }, true); stepKitten(near, { x: 0.5, y: 0, z: 0, heading: 0, speed: 0 }, 0.05); assert.equal(near.anim, 'sit');
});
