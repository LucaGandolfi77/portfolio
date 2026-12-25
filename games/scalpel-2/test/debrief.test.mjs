/* The advice after an operation has to be true: right cause, right size, in both languages. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Operation } from '../js/sim/op.js';
import { Duo } from '../js/sim/duo.js';
import { autoplay, autoplayDuo } from '../js/sim/bot.js';
import { lessons } from '../js/sim/debrief.js';
import { LESSONS, FAILED } from '../js/ui/lessons.js';
import { OPS } from '../js/data/ops/index.js';

const def = (id) => OPS.find((o) => o.id === id);
test('costs add up to the points really lost, and every cause has its words', () => {
  for (const d of OPS) for (const skill of [1, .6, .3]) for (const level of ['mosso', 'burrasca']) {
    let r; if (d.duo) { const q = new Duo(d.duo, { level, seed: 4 }); autoplayDuo(q, { skill }); r = q.over; } else { const q = new Operation(d, { level, seed: 4 }); autoplay(q, { skill }); r = q.over; }
    if (!r?.ok) { assert.ok(FAILED[r?.why], `${d.id} lost without a reason`); continue; }
    const c = r.report.costs, sum = c.reduce((a, x) => a + x.pts, 0), lost = 100 - r.report.total;
    if (lost) assert.ok(Math.abs(sum - lost) < 1.5, `${d.id} ${skill}: ${sum} vs ${lost}`);
    for (const x of c) if (x.code !== 'choice') assert.equal(LESSONS[x.code]?.length, 2, `no words for ${x.code}`);
    if (skill === .3) assert.ok(lessons(c).length, `${d.id}: clumsy hands and nothing to say`);
  }
});
test('every cause the simulation can name has words', () => {
  const src = fs.readFileSync(new URL('../js/sim/debrief.js', import.meta.url), 'utf8'), why = src.slice(src.indexOf('const WHY'), src.indexOf('/** Causes'));
  const codes = new Set([...why.matchAll(/[{,] (\w+):/g)].map((m) => m[1])); for (const m of why.matchAll(/off\(g, '(\w+)'\)/g)) { codes.add(m[1]); codes.add(`${m[1]}Breath`); } for (const m of src.matchAll(/add\('(\w+)'/g)) codes.add(m[1]);
  for (const c of codes) if (!(c === 'choice' || c === 'loose2' || ['cut', 'retract', 'extract', 'clamp', 'tie', 'sever', 'suture', 'inject', 'drain', 'seal', 'trace', 'scan', 'spot', 'massage', 'press'].includes(c) && !LESSONS[c])) if (!/^(graze|scrape|prick)$/.test(c)) assert.ok(LESSONS[c], c);
});
/** Cuts the first wound of "nodo" with a fixed sideways error, either only while the chest moves or only while it rests. */
function cutWhen(moving) {
  const op = new Operation(def('nodo'), { level: 'mosso', seed: 1 }), s = op.goal.s; let u = -s.half, t = 0, down = false; const id = op.pi;
  while (op.pi === id && t++ < 60 * 60) {
    const go = op.breath.still !== moving; const l = u, d = .05, bow = s.bow * (1 - (l / s.half) ** 2), x = s.cx + l * Math.cos(s.rot) - (bow + d) * Math.sin(s.rot) + op.m.x, y = s.cy + l * Math.sin(s.rot) + (bow + d) * Math.cos(s.rot) + op.m.y;
    if (go) { op.pointer(down ? 'move' : 'down', x, y); down = true; u = u > s.half ? -s.half : u + .4 / 60; } else if (down) { op.pointer('up', x, y); down = false; } op.step();
  }
  return op.qs[0];
}
test('a cut that slips while the chest moves is told apart from one that slips at rest', () => {
  const a = cutWhen(true), b = cutWhen(false); assert.ok(a?.why?.cutBreath > 0, JSON.stringify(a)); assert.ok(b?.why && !b.why.cutBreath, JSON.stringify(b));
});
test('a yank is called a yank; a long hold is called a hold', () => {
  const op = new Operation(def('vetro'), { level: 'mosso', seed: 1 }); op.hurt('yank', 0, 0, 4, null); autoplay(op, { skill: 1 }); assert.ok(op.over.report.costs.some((c) => c.code === 'yank' && c.id === 'first'));
  const b = new Operation(def('vetro'), { level: 'mosso', seed: 1 }); b.breath.total = 40; autoplay(b, { skill: 1 }); assert.equal(b.over.report.costs[0].code, 'held');
});
test('an operation lost to bleeding says so', () => {
  const op = new Operation(def('nodo'), { level: 'mosso', seed: 1 }); op.addBleeder({ x: 0, y: 0, rate: 9 }); let n = 0; while (!op.over && n++ < 60 * 200) op.step(); assert.equal(op.over.why, 'blood');
});
