import test from 'node:test';
import assert from 'node:assert/strict';
import { Contact } from '../js/render/contact.js';
import { SPEC } from '../js/sim/drive.js';
const make = (tier) => new Contact({ tier, scene: { add() {} } }), me = { x: 0, y: 0, z: 0, h: 0, k: {}, mode: 'foot', alt: 0 }, life = { a: [], patrol: [] }, set = { things: { table: [{ x: 1, y: 0, z: 1, yaw: 0 }, { x: 300, y: 0, z: 1, yaw: 0 }], saloon: [{ x: 4, z: 0, yaw: 1 }] }, trees: { lime: [{ x: -3, z: 2, s: 1 }] } };
test('whatever stands close by has its patch of shade, and only that', () => {
  const c = make(1); c.still(set, 0, 0); assert.equal(c.n, 3); c.live({ ...life, a: [{ kind: 'car', m: 'van', x: 1, z: 1, h: 0 }, { kind: 'bike', x: 2, y: 0, z: 1, h: 0 }, { kind: 'walk', x: 2, y: 0, z: 3, h: 0 }] }, me); assert.equal(c.g.instanceCount, 7); c.live(life, me); assert.equal(c.g.instanceCount, 4);
  for (const k in SPEC) { c.n = 0; c.car(k, 0, 0, 0, 0); assert.ok([...c.s.array.slice(0, 4)].every((v) => v > 0), k); }
});
test('the patch fades as the jetpack lifts you, and low graphics have none', () => {
  const c = make(1); c.still({ things: {}, trees: {} }, 0, 0); c.live(life, { ...me, mode: 'jet', alt: 1, y: 1 }); const half = c.s.array[2]; assert.ok(half > 0 && half < 0.4); c.live(life, { ...me, mode: 'jet', alt: 9, y: 9 }); assert.equal(c.n, 0);
  const low = make(0); low.still(set, 0, 0); low.live(life, me); assert.equal(low.mesh.visible, false);
});
