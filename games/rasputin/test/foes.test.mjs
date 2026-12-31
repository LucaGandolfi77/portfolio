/** The enemies that ask for something other than aim and dodge. */
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { Sim, NO_INPUT } from '../src/sim/sim.js'; import { spawnFoe } from '../src/sim/foes.js'; import { ENEMIES } from '../src/data/enemies.js'; import { newRun } from '../src/app/run.js'; import { inside } from '../src/sim/math.js';
const room = (place = 'palazzo', zone = 0) => { const S = new Sim({ place, zone, run: newRun('normale'), seed: 5 }); S.hold = true; S.drain(); return S; };
const go = (S, n, i = {}) => { const all = []; for (let k = 0; k < n; k++) { S.step({ ...NO_INPUT, ...i }); all.push(...S.drain()); } return all; };
const put = (S, kind, dx = 0, dz = -4) => { const f = spawnFoe(S, kind, S.p.x + dx, S.p.z + dz); f.state = 'hunt'; f.cd = 99; return f; };
test('a doll breaks into two smaller ones, once, and the blow that broke it does not touch them', () => {
  const S = room(), f = put(S, 'matrioska'); S.shots.push({ id: 9999, arm: 'uova', x: f.x, z: f.z + 0.2, a: Math.PI, v: 10, left: 0.1, r: 0.1, dmg: 900, blast: 4, pierce: 0, hit: new Set() });
  const ev = go(S, 2); assert.equal(ev.filter((e) => e.type === 'die').length, 1); assert.equal(S.foes.length, 2); for (const q of S.foes) { assert.ok(q.small && q.hp === q.max && q.max < f.max / 2 && q.r < f.r); assert.ok(S.walkable(q.x, q.z, 0.3, true)); }
  const gold = S.gold; assert.equal(gold, ENEMIES.matrioska.gold); for (const q of [...S.foes]) S.kill(q); go(S, 3); assert.equal(S.foes.length, 0); assert.equal(S.gold, gold, 'small ones are not worth twice');
});
test('no doll comes out of the water', () => { const S = room('canali', 1), f = put(S, 'matrioska', 0, -3); S.ice = { zi: S.zi, z: f.z - 1 }; S.kill(f); go(S, 2); assert.equal(S.foes.length, 0); });
test('the walking samovar goes off by itself near you, and among its own when you hit it first', () => {
  { const S = room(), f = put(S, 'ambulante', 0, -1.6), hp = S.p.hp; f.cd = 0; const ev = go(S, 90); assert.ok(ev.some((e) => e.type === 'boom')); assert.ok(S.p.hp < hp); assert.equal(S.foes.length, 0); assert.equal(S.gold, 0); }
  { const S = room(), f = put(S, 'ambulante', 0, -7), g = put(S, 'guardia', 1.2, -7), hp = g.hp, mine = S.p.hp; S.kill(f); go(S, 40); assert.ok(g.dead || g.hp < hp - 40); assert.equal(S.p.hp, mine); assert.equal(S.gold >= 3, true); }
});
test('the bell spares whoever stands close, then strikes exactly there', () => {
  const S = room(), f = put(S, 'campanaro', 0, -4); f.cd = 0; go(S, 2); const a = S.tells[0]; assert.equal(a.shape, 'ring'); assert.ok(inside(a, f.x, f.z + 4, .3)); assert.ok(!inside(a, f.x, f.z + 1.6, .3)); S.p.safe = 99; go(S, 80); const b = S.tells[0]; assert.equal(b?.shape, 'circle'); assert.ok(inside(b, f.x, f.z + 1.6, .3)); assert.ok(!inside(b, f.x, f.z + 4, .3)); go(S, 70); assert.equal(f.state, 'rest');
});
test('the lamplighter is weak from behind, slow to turn, and a stagger stops the whole sweep', () => {
  const S = room(), f = put(S, 'lampionaio', 0, -4); f.a = 0; const h = f.hp; S.strike(f, 10, { from: Math.PI }); const front = h - f.hp; S.strike(f, 10, { from: 0 }); assert.ok(h - front - f.hp > front * 2);
  f.a = Math.PI; f.cd = 99; go(S, 20); assert.ok(Math.abs(f.a) > 1.5, 'still turning'); f.a = 0; f.cd = 0; go(S, 2); assert.equal(S.tells.length, 3); S.stagger(f, 1); go(S, 2); assert.equal(S.tells.length, 0);
});
