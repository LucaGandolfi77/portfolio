import test from 'node:test';
import assert from 'node:assert/strict';
import { Glow, LIGHTS } from '../js/render/glow.js';
import { SPEC } from '../js/sim/drive.js';
import { U } from '../js/render/shade.js';
const cam = { position: { x: 0, y: 1.6, z: 0 } }, lamp = (x, z) => ({ x, y: 0, z, yaw: 0, s: 1 }), set = { things: { lamp: [lamp(10, 0), lamp(900, 0)], lantern: [lamp(0, 12)] } }, me = { x: 0, z: 0, k: {} }, life = (a = []) => ({ a, patrol: [] });
const make = (things = set) => new Glow({ tier: 1, cam, scene: { add() {} } }, things, [{ x: 5, z: 5, nx: 0, nz: 1 }]), at = (v, f) => { const was = U.uNight.value; U.uNight.value = v; try { f(); } finally { U.uNight.value = was; } };
test('lamps close by glow at night, from the very first moment, and never by day', () => {
  const g = make(); at(0.2, () => { g.update(life(), me); assert.equal(g.mesh.visible, false); }); at(1, () => { g.update(life(), me); assert.equal(g.g.instanceCount, 3); assert.equal(g.mesh.visible, true); g.update(life(), { ...me, x: 900 }); assert.equal(g.g.instanceCount, 1); });
});
test('headlights are white from the front, red from behind', () => {
  const g = make({ things: {} }), car = (h) => ({ kind: 'car', m: 'saloon', x: 0, z: -20, h }); at(1, () => { for (const [h, blue] of [[Math.PI, 0.5], [0, 0]]) { g.update(life([car(h)]), me); assert.equal(g.n, 3); assert.ok(blue ? g.c.array[6] > blue : g.c.array[6] < 0.1); } });
});
test('a town full of lamps leaves room for the cars', () => {
  const g = make({ things: { lamp: Array.from({ length: 900 }, (_, i) => lamp(i % 30, 5 + i / 30)) } }); at(1, () => { g.update(life(Array.from({ length: 40 }, () => ({ kind: 'car', m: 'van', x: 3, z: 9, h: 0 }))), me); assert.ok(g.base <= 200 && g.n <= 260); });
});
test('every car knows where its lamps are', () => { assert.deepEqual(Object.keys(LIGHTS).sort(), Object.keys(SPEC).sort()); });
