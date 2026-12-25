import { test } from 'node:test'; import assert from 'node:assert/strict';
import { buildCity } from '../src/data/city.js'; import { World } from '../src/sim/world.js'; import { hit } from '../src/sim/machine.js'; import { migrate } from '../src/sim/quests.js'; import { newGame, run, finish, solve, press } from './_play.mjs';
const L = buildCity(), W = new World(L); W.buildNav();
const game = () => newGame(L, W);
let told; const city = (which) => { if (!told) { const s = game(); s.quests.begin(); for (let i = 1; i < 10; i++) finish(s, 'm' + i); while (s.quests.stepOf('m10').k !== 'ending') solve(s, 'm10'); told = JSON.stringify(s.quests.pack()); } const a = game(); a.quests.load(JSON.parse(told)); a.quests.finale(which); const s = game(); s.quests.load(JSON.parse(JSON.stringify(a.quests.pack()))); s.quests.warp('organo_exit'); run(s, 120); return s; };
const wild = (s) => s.machines.filter((m) => !m.tuned && !m.def.boss), lit = (s) => s.lamps.filter((l) => l.z < 236 && l.lit).length, open = (s) => s.lamps.filter((l) => l.z < 236).length;

test('the first lesson: one voice at a time, wrong notes only teach, and nobody gets hurt', () => {
  const s = game(); s.quests.begin(); solve(s, 'm1'); while (s.quests.stepOf('m1').k !== 'lesson') solve(s, 'm1'); const hp = s.player.hp; run(s, 5); const m = s.machines.find((q) => q.pupil); assert.ok(m); s.drain();
  Object.assign(s.player, { x: m.x + 6, z: m.z, y: m.y }); run(s, 240); const B = m.parts.bombola, d = (q) => Math.hypot(q.x - s.player.x, q.z - s.player.z); assert.ok(d(B) < d(m), 'the tank at its back is turned towards her');
  hit(s, m, 'lente', 50, { tuned: true, note: 2 }); assert.equal(m.parts.lente.hp, m.parts.lente.max); hit(s, m, 'bombola', 50, { tuned: false, note: 2, from: s.player }); assert.equal(m.parts.bombola.hp, m.parts.bombola.max); assert.equal(s.drain().find((e) => e.t === 'lessonMiss').k, 'high');
  s.god = false; s.player.x = m.x + 3; s.player.z = m.z; run(s, 900); assert.equal(m.state, 'work'); for (const id of ['bombola', 'sfiato', 'lente']) { assert.equal(m.pupil, id); for (let i = 0; i < 2; i++) hit(s, m, id, 1, { tuned: true, from: s.player }); } assert.equal(m.state, 'stall'); assert.ok(s.player.hp >= hp); run(s, 1500); assert.equal(m.state, 'stall', 'it waits for her');
});
test('a save made half way through the lesson, and one from before there was a lesson', () => {
  const s = game(); s.quests.begin(); solve(s, 'm1'); while (s.quests.stepOf('m1').k !== 'lesson') solve(s, 'm1'); run(s, 5); const m = s.machines.find((q) => q.pupil); hit(s, m, 'bombola', 1, { tuned: true }); const b = game(); b.quests.load(JSON.parse(JSON.stringify(s.quests.pack()))); finish(b, 'm1');
  const old = { v: 1, state: { m1: { i: 3 } } }; assert.equal(migrate(old).state.m1.i, 4); assert.equal(old.state.m1.i, 3); assert.equal(migrate({ v: 1, state: { m1: { i: 2 } } }).state.m1.i, 2);
});
test('silence: dark streets, still machines; what somebody needs still has breath, and tuning wakes one', () => {
  const s = city('silenzio'); assert.ok(lit(s) > 0 && lit(s) < open(s) * 0.35, `${lit(s)} of ${open(s)}`); assert.ok(wild(s).every((m) => m.asleep)); run(s, 1800); assert.ok(wild(s).every((m) => m.asleep));
  const m = wild(s).find((q) => q.kind === 'lampionaia' && q.y < 1 && q.z < 100); for (const o of s.machines) if (o.tuned) o.gone = true; s.know.lampionaia = Object.keys(m.parts); let n = 0; for (let a = 0; a < 6 && !n; a++) { Object.assign(s.player, { x: m.x + Math.sin(a) * 1.6, z: m.z + Math.cos(a) * 1.6, y: m.y, state: 'ground' }); s.step({}); n = s.prompts.filter((q) => q.k === 'tune').length; assert.ok(!s.prompts.some((q) => q.k === 'dismantle')); } assert.equal(n, 1); press(s, 'tune'); for (let i = 0; i < 1500 && s.tune; i++) { const T = s.tune; s.step({ act: T.voice === T.seq[T.i] && T.phase > 0.3 && T.phase < 0.7 && T.wait <= 0 }); } assert.ok(m.tuned && !m.asleep && !m.held);
  s.quests.take('c3'); run(s, 600); assert.ok(wild(s).filter((q) => q.kind === 'strillona').some((q) => !q.asleep && q.state !== 'stall')); assert.ok(wild(s).filter((q) => q.kind === 'serra').every((q) => q.asleep));
});
test('the La: every lamp burns, nobody minds her, and all stop together', () => {
  const s = city('la'); s.lamps[3].broken = true; s.lamps[3].lit = false; run(s, 90); assert.equal(lit(s), open(s)); const m = wild(s).find((q) => q.kind === 'lampionaia' && q.y < 1 && q.z < 100); s.player.hp = s.player.hpMax; for (let i = 0; i < 20; i++) { Object.assign(s.player, { x: m.x + Math.sin(m.yaw) * 3, z: m.z + Math.cos(m.yaw) * 3, y: m.y, state: 'ground' }); run(s, 30); } assert.equal(m.state, 'work'); assert.equal(s.player.hp, s.player.hpMax);
  s.drain(); run(s, 60 * 46); assert.ok(s.drain().some((e) => e.t === 'unison'));
});
test('the open chord: machines answer the fork, and one that is struck still defends itself', () => {
  const s = city('accordo'); const m = wild(s).find((q) => q.kind === 'lampionaia' && q.y < 1 && q.z < 100); Object.assign(s.player, { x: m.x + 4, z: m.z, y: m.y, state: 'ground' }); run(s, 200); assert.equal(m.state, 'work'); s.drain(); s.step({ listen: true }); run(s, 3); assert.ok(s.drain().find((e) => e.t === 'answers')?.list.length); hit(s, m, 'lente', 5, { from: s.player }); run(s, 30); assert.equal(m.state, 'fight');
});
