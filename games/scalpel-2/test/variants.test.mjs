/* Playing again: every case must be completable, different from the last, and written in both languages. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Operation } from '../js/sim/op.js';
import { Duo } from '../js/sim/duo.js';
import { Bot, autoplay, autoplayDuo } from '../js/sim/bot.js';
import { OPS } from '../js/data/ops/index.js';
import { VARIANTS, caseOf, nextCase } from '../js/data/variants.js';

const run = (d, o) => { if (d.duo) { const q = new Duo(d.duo, o); autoplayDuo(q, o); return q.over; } const q = new Operation(d, o); autoplay(q, o); return q.over; };
for (const def of OPS) test(`${def.id}: every case ends well at every level, with every choice`, () => {
  assert.equal(VARIANTS[def.id].length, 2); const lines = (d) => JSON.stringify((d.duo || [d]).map((q) => q.phases.map((p) => [p.say, p.goal]))); const before = JSON.stringify(def);
  for (const k of [1, 2]) for (const turn of [-1, 1]) for (const level of ['calmo', 'mosso', 'burrasca']) for (const pick of [0, 1]) {
    const d = caseOf(def, k, turn), r = run(d, { level, pick, seed: 3 + k, skill: turn > 0 ? 1 : .6 }); assert.ok(r?.ok, `${def.id} ${d.vid} ${level} pick${pick} turn${turn}`); assert.notEqual(lines(d), lines(def), `${d.vid} is never announced`);
    for (const q of d.duo || [d]) { assert.equal(new Set(q.phases.map((p) => p.id)).size, q.phases.length, 'phase ids'); for (const p of q.phases) { for (const t of [p.goal, p.say?.slice(1)]) if (t) assert.ok(t.length === 2 && t[0] && t[1], `${d.vid} ${p.id}`); if (p.tool) assert.ok(q.tools.includes(p.tool)); if (p.say) assert.ok(fs.existsSync(new URL(`../assets/art/face_${p.say[0]}.webp`, import.meta.url))); } }
  }
  assert.equal(JSON.stringify(def), before, 'the original data was changed');
});
test('the same case never comes twice in a row, and all three come up', () => { let last = 0; const seen = new Set(); for (let i = 0; i < 60; i++) { const { k } = nextCase(OPS[0], last); assert.notEqual(k, last); seen.add(k); last = k; } assert.equal(seen.size, 3); });
test('the dark: flashes come and go, and all is lit again at the end', () => {
  const op = new Operation(OPS.find((o) => o.id === 'buio'), { level: 'mosso', seed: 2 }); let blind = 0, lit = 0; const step = op.step.bind(op); op.step = () => { step(); if (op.flicker) op.blind ? blind++ : lit++; }; autoplay(op, { skill: .6, slow: 1 }); assert.ok(op.over.ok); assert.ok(lit > 30 && blind > 60, `${lit} ${blind}`); assert.ok(!op.dark && !op.flicker);
});
test('the dark can be played by someone who only acts while there is light', () => {
  const def = OPS.find((o) => o.id === 'buio');
  for (const k of [0, 1, 2]) for (const level of ['calmo', 'mosso', 'burrasca']) for (const pick of [0, 1]) for (const seed of [2, 5, 9]) {
    const op = new Operation(caseOf(def, k, 0), { level, seed }), bot = new Bot(op, { skill: .6, pick, slow: 1 }); let was = false, t0 = 0, t1 = 0;
    while (!op.over && op.t < 420) {
      if (op.flicker) { t0 ||= op.t; t1 = op.t; }
      if (op.blind) { if (was) op.pointer('up', op.tip.x, op.tip.y); was = false; op.step(); continue; }
      const c = bot.step(1 / 60); if (c.choose != null) op.choose(c.choose); if (c.tool !== op.tool) op.setTool(c.tool); if (c.hold != null) op.hold(c.hold);
      if (c.down && !was) op.pointer('down', c.x, c.y); else if (c.down) op.pointer('move', c.x, c.y); else if (was) op.pointer('up', c.x, c.y); was = c.down; op.step();
    }
    if (process.env.SHOW) console.log(k, level, pick, seed, op.over?.ok, 'memory', (t1 - t0).toFixed(0), 's, life', op.over?.report?.life);
    assert.ok(op.over?.ok, `case ${k} ${level} pick${pick} seed${seed}`);
  }
});
test('a needle left alone reaches the lung in every case', () => {
  const def = OPS.find((o) => o.id === 'ago');
  for (const k of [0, 1, 2]) { const o = caseOf(def, k).objects[0]; let x = o.x, y = o.y, n = 0; while (Math.hypot(x - o.edge.x, y - o.edge.y) >= o.edge.r && n < 60) { x += o.drift.x; y += o.drift.y; n++; } assert.ok(n > 10 && n < 26, `case ${k}: ${n} breaths`); }
});
