/* Every operation must be completable at every sea state, by careful and by
   average hands; careless hands must pay; nobody wins by doing nothing. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { Operation, snapshot, DT } from '../js/sim/op.js';
import { Duo } from '../js/sim/duo.js';
import { Bot, autoplay, autoplayDuo } from '../js/sim/bot.js';
import { OPS } from '../js/data/ops/index.js';
import { shift, windy, WINDS } from '../js/watch.js';

const LV = ['calmo', 'mosso', 'burrasca'];
function run(def, { level = 'mosso', skill = 1, pick = 0, seed = 3, useHold = true } = {}) {
  if (def.duo) { const d = new Duo(def.duo, { level, seed }); autoplayDuo(d, { skill, pick, useHold }); return { over: d.over, t: Math.max(...d.ops.map((o) => o.t)), d }; }
  const op = new Operation(def, { level, seed }); autoplay(op, { skill, pick, useHold }); return { over: op.over, t: op.t, op };
}
for (const def of OPS) {
  test(`${def.id}: finishes at every level, with every choice`, () => {
    for (const level of LV) for (const pick of [0, 1]) for (const skill of [1, .6]) {
      const r = run(def, { level, skill, pick }), tag = `${def.id} ${level} pick${pick} skill${skill}`;
      assert.ok(r.over, `${tag} never ends`); assert.ok(r.over.ok, `${tag} is lost`); const q = r.over.report;
      for (const k of ['total', 'precision', 'calm', 'order', 'pace', 'life']) assert.ok(q[k] >= 0 && q[k] <= 100 && Number.isFinite(q[k]), `${tag} ${k}=${q[k]}`);
      assert.ok(q.scar.st.length >= 4, `${tag} leaves no scar`); assert.ok(q.choices.length >= 1, `${tag} asks nothing`); if (skill === 1) assert.ok(q.total >= 88, `${tag} careful hands get ${q.total}`);
    }
  });
  test(`${def.id}: careful beats average beats clumsy`, () => {
    const mean = (skill) => { let a = 0; for (const seed of [2, 7, 11]) a += run(def, { skill, seed, level: 'burrasca' }).over?.report?.total || 0; return a / 3; }, a = mean(1), b = mean(.6), c = mean(.25);
    assert.ok(a > b && b > c + 1, `${a.toFixed(1)} ${b.toFixed(1)} ${c.toFixed(1)}`);
  });
  test(`${def.id}: doing nothing does not win`, () => {
    const s = def.duo ? new Duo(def.duo, { level: 'mosso', seed: 3 }) : new Operation(def, { level: 'mosso', seed: 3 }); for (let i = 0; i < 60 * 90; i++) s.step(); assert.ok(!s.over?.ok);
  });
}
test('same seed, same operation', () => { const f = () => JSON.stringify(run(OPS[1], { skill: .6 }).over.report); assert.equal(f(), f()); });
test('the breath: a hold is paid in oxygen and ends in a gasp', () => {
  const op = new Operation(OPS[0], { level: 'mosso', seed: 1 }); for (let i = 0; i < 60; i++) op.step(); assert.ok(op.hold(true)); let gasp = false, t = 0; while (!gasp && t < 60) { op.step(); t += DT; gasp = op.events.some((e) => e.k === 'gasp'); } assert.ok(gasp && t > 4 && t < 14, `gasp after ${t}`); assert.equal(op.hold(true), false);
});
test('the singer cannot be held', () => { const op = new Operation(OPS.find((o) => o.id === 'cantante'), { seed: 1 }); assert.equal(op.hold(true), false); });
test('an untreated bleeding leads to a crisis, and a crisis can be won', () => {
  const op = new Operation(OPS.find((o) => o.id === 'nodo'), { level: 'mosso', seed: 1 }); op.addBleeder({ x: 0, y: 0, rate: 6 }); let n = 0; while (!op.crisis && n++ < 60 * 60) op.step(); assert.ok(op.crisis); const c = op.crisis; let last = -1; while (op.crisis === c && !op.over) { const beat = Math.floor(c.t / c.beat); if (beat > last && (c.t / c.beat) % 1 < .1) { last = beat; op.pointer('down', 0, 0); } op.step(); } assert.ok(!op.over && op.st >= 40);
});
test('a snapshot resumes the same operation and leaves the original alone', () => {
  const op = new Operation(OPS[1], { seed: 4 }); autoplay(op, { skill: 1 }, 12); const s = snapshot(op), pi = s.pi, t = s.t; assert.equal(s.goal.s ? s.slits[s.goal.s.id] : 1, s.goal.s ?? 1); autoplay(op, { skill: 1 }); assert.ok(op.over.ok); assert.equal(s.pi, pi); assert.equal(s.t, t); autoplay(s, { skill: 1 }); assert.ok(s.over.ok);
});
test('the two-bed operation really needs both beds', () => { const d = new Duo(OPS.find((o) => o.duo).duo, { level: 'mosso', seed: 3 }), before = d.other.st; for (let i = 0; i < 60 * 20; i++) d.step(); assert.ok(d.other.st < before - 6); });
test('night watch: same day same shift, every operation survives every wind', () => {
  const ids = OPS.filter((o) => !o.duo && o.id !== 'nives').map((o) => o.id), a = shift('2026-12-23', ids); assert.deepEqual(a, shift('2026-12-23', ids)); assert.equal(new Set(a.map((q) => q.id)).size, 3); assert.equal(new Set(a.map((q) => q.wind)).size, 3); assert.notDeepEqual(a, shift('2026-12-24', ids));
  for (const id of ids) for (const w of Object.keys(WINDS)) { const r = run(windy(OPS.find((o) => o.id === id), w, .25), { skill: 1 }); assert.ok(r.over?.ok, `${id} ${w}`); }
});
test('the hands can be asked for a gesture at any instant, on any operation', () => {
  for (const top of OPS) for (const d of top.duo || [top]) {
    const op = new Operation(d, { seed: 2 }), hand = new Bot(op, { skill: 1 }); let was = false, n = 0;
    while (!op.over && n++ < 60 * 200) { const c = hand.step(DT); if (c.choose != null) op.choose(c.choose); if (c.tool !== op.tool) op.setTool(c.tool); if (c.hold != null) op.hold(c.hold); if (c.down) op.pointer(was ? 'move' : 'down', c.x, c.y); else if (was) op.pointer('up', c.x, c.y); was = c.down; op.step(); if (op.mode === 'work' && op.goal) new Bot(op, { skill: 1 }).plan(); }
    assert.ok(op.over, d.id);
  }
});
