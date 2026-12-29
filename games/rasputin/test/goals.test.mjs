/** The five rooms with a task: each can be finished by doing what it asks, and none can be spoiled. */
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { Sim, NO_INPUT, DT } from '../src/sim/sim.js'; import { GOAL, goalNext, goalState } from '../src/sim/goals.js'; import { PLACES } from '../src/data/places.js'; import { ENEMIES } from '../src/data/enemies.js'; import { newRun } from '../src/app/run.js'; import { TEXT } from '../src/data/text.js';
const where = (kind) => { for (const p of PLACES) for (const [zone, z] of p.zones.entries()) if (z.goal?.kind === kind) return { place: p.id, zone }; };
/** the room without enemies, so that only the task is measured */
const quiet = (kind, run = {}) => { const S = new Sim({ ...where(kind), run: { ...newRun('normale'), ...run }, seed: 4 }); S.send = () => {}; S.drain(); return S; };
const run = (S, sec, input = NO_INPUT) => { const out = []; for (let i = 0; i < sec / DT && !S.over; i++) { S.step(typeof input === 'function' ? input(S) : input); out.push(...S.drain()); } return out; };
const purse = (S) => S.zone.waves.flat().reduce((n, [k, m]) => n + ENEMIES[k].gold * m, 0);
test('one room with a task in every place, never the first and never the boss, all explained in both languages', () => {
  const kinds = PLACES.map((p) => { const L = p.zones.filter((z) => z.goal); assert.equal(L.length, 1, p.id); assert.ok(!L[0].boss && p.zones[0] !== L[0]); return L[0].goal.kind; });
  assert.deepEqual([...kinds].sort(), Object.keys(GOAL).sort()); for (const k of kinds) for (const w of ['goal', 'goaln', 'goald']) { const t = TEXT[`${w}.${k}`]; assert.ok(t?.[0] && t[1] && t[0] !== t[1], `${w}.${k}`); }
});
test('every piece stands on free ground, can be walked up to, and does not block the door', () => { for (const k of Object.keys(GOAL)) { const S = quiet(k), z = S.zone; for (const q of S.goal.things) { assert.ok(S.walkable(q.x, q.z, q.r) && !S.solid(q.x, q.z, q.r), `${k} ${q.x},${q.z}`); assert.ok(q.x + q.r < z.door[0] - 0.4 || q.x - q.r > z.door[2] + 0.4 || q.z > z.z0 + 2.4, `${k} in the doorway`); for (const o of S.goal.things) if (o !== q) assert.ok(Math.hypot(o.x - q.x, o.z - q.z) > 3); } } });
test('music boxes and winches break under fire, found by the aim without a direction, and the room ends with enemies still standing', () => {
  for (const kind of ['carillon', 'argani']) { const S = new Sim({ ...where(kind), run: newRun('normale'), seed: 4 }); run(S, 3); assert.ok(S.foes.length); S.send = () => {}; for (const q of [...S.goal.things]) S.strike(q, 1e4); const ev = run(S, 0.1); assert.ok(S.done && S.open && !S.foes.length); assert.equal(ev.filter((e) => e.type === 'goaldone').length, 1); assert.equal(S.gold, purse(S)); }
  const S = quiet('carillon'), q = S.goal.things[0]; S.p.x = q.x; S.p.z = q.z + 4; assert.equal(S.target(null), q); run(S, 4, { ...NO_INPUT, fire: true }); assert.ok(q.hp < q.full);
});
test('the ice goes behind you, wets those who stay, and always leaves room to fight and to reach the winches', () => {
  const S = quiet('argani'); S.p.hp = S.p.cap = S.p.max = 999; const ev = run(S, 60); assert.ok(ev.filter((e) => e.type === 'floe').length >= 3); assert.ok(ev.some((e) => e.type === 'ouch' && e.by === 'ghiaccio')); assert.ok(S.p.z < S.ice.z && S.walkable(S.p.x, S.p.z, S.p.r)); assert.ok(S.ice.z - S.zone.z0 >= GOAL.argani.left - 0.01); for (const q of S.goal.things) assert.ok(q.z < S.ice.z - 2); assert.ok(!S.done);
  const x = S.p.x, z = S.p.z; run(S, 0.5, { ...NO_INPUT, mz: 1 }); assert.ok(S.p.z <= S.ice.z); run(S, 0.5, { ...NO_INPUT, mz: -1 }); assert.ok(S.p.z < z || S.p.x !== x);
});
test('the gantry hits whoever stands, enemies too, and lets a roll through; the tunnel comes by itself', () => {
  const S = quiet('portali'); S.p.hp = S.p.cap = S.p.max = 999; const ev = run(S, GOAL.portali.time + 1), n = ev.filter((e) => e.type === 'beam').length; assert.ok(n >= 4, `${n}`); assert.equal(ev.filter((e) => e.type === 'ouch' && e.by === 'portale').length, n); assert.ok(S.done); assert.equal(S.gold, purse(S));
  const R = quiet('portali'); let rolled = 0; const roll = run(R, GOAL.portali.time + 1, (s) => { const b = s.goal.beam, d = !!b && b.z < s.p.z && (s.p.z - b.z) / b.v < 0.12 && s.p.dodgeCd <= 0; if (d) rolled++; return { ...NO_INPUT, mx: rolled % 2 ? 1 : -1, dodge: d }; }); assert.equal(R.stats.hurt, 0); assert.ok(roll.some((e) => e.type === 'under') && R.stats.visions > 0);
});
test('levers answer in the order of their numbers; the wrong one only blows steam', () => {
  const S = quiet('leve'), stand = (q) => { S.p.x = q.x; S.p.z = q.z + 1; }; assert.deepEqual(S.goal.things.map((q) => q.n).sort(), [1, 2, 3, 4]); const last = S.goal.things.find((q) => q.n === 4); stand(last); const ev = run(S, 3); assert.ok(ev.some((e) => e.type === 'goalwrong')); assert.equal(last.p, 0); S.p.hp = S.p.cap;
  for (let n = 1; n <= 4; n++) { const q = goalNext(S); assert.equal(q.n, n); stand(q); run(S, GOAL.leve.time + 0.2); assert.ok(q.done); } assert.ok(S.done); assert.equal(goalState(S.goal).k, 1);
  const orders = new Set(Array.from({ length: 12 }, (_, i) => new Sim({ ...where('leve'), run: newRun(), seed: i * 31 + 1 }).goal.things.map((q) => q.n).join(''))); assert.ok(orders.size > 3);
});
test('a Prodigy closes a valve at once, an ordinary spell halfway, and far away nothing happens', () => {
  const S = quiet('valvole'), cast = (press) => { S.p.press = press; S.p.castGap = 0; run(S, 0.05, { ...NO_INPUT, cast: 0 }); run(S, 0.6); }; const [a, b, c] = S.goal.things; S.p.x = 0; S.p.z = -37; cast(90); assert.ok(S.goal.things.every((q) => !q.p));
  S.p.x = a.x + 1; S.p.z = a.z; cast(90); assert.ok(a.done); S.p.x = b.x - 1; S.p.z = b.z; cast(40); assert.equal(b.p, 0.5); cast(40); assert.ok(b.done); S.p.x = c.x + 1; S.p.z = c.z; cast(90); assert.ok(S.done);
});
test('staying longer never pays, and the task starts again when the room does', () => {
  const S = new Sim({ ...where('leve'), run: newRun('facile'), seed: 9 }); S.p.x = 0; for (let i = 0; i < 90 / DT; i++) { S.p.hp = S.p.cap; S.step(NO_INPUT); for (const f of S.foes) if (f.state !== 'spawn' && i % 60 === 0) S.kill(f); S.drain(); } assert.ok(S.kills > 13); assert.ok(S.gold <= purse(S)); const again = new Sim({ ...where('leve'), run: newRun('facile'), seed: 9 }); assert.ok(again.goal.things.every((q) => !q.done && q.p === 0));
});
test('while the room waits (story, lesson) the task waits too', () => { for (const k of Object.keys(GOAL)) { const S = quiet(k); S.hold = true; run(S, 20); assert.equal(S.goal.t, 0); assert.ok(!S.done && !S.goal.beam); } });
