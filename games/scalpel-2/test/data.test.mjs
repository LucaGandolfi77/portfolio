/* Data, texts, save format and shipped files. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { OPS } from '../js/data/ops/index.js';
import { STORY, PROLOGUE, ending } from '../js/data/story.js';
import { migrate, fresh, record, mean } from '../js/store.js';
import { goals } from '../js/sim/goals.js';

const root = new URL('../', import.meta.url), has = (p) => fs.existsSync(new URL(p, root));
const pair = (p, w) => { assert.ok(Array.isArray(p) && p.length === 2 && p.every((s) => typeof s === 'string' && s.trim()), `missing text: ${w}`); };
test('every phase has a goal in two languages, a known tool and valid references', () => {
  for (const top of OPS) for (const d of top.duo || [top]) {
    pair(d.title, d.id); pair(d.patient.job, d.id); assert.ok(d.tools.length <= 8, `${d.id} tray`); const flags = new Set(d.phases.flatMap((p) => (p.options || []).flatMap((o) => [`${p.id}_${o.id}`, ...[].concat(o.fx?.flag || [])])));
    for (const p of d.phases) { const w = `${d.id}/${p.id}`; if (p.type === 'choice') { pair(p.ask, w); assert.equal(p.options.length, 2); p.options.forEach((o) => { pair(o.label, w); pair(o.detail, w); }); continue; }
      assert.ok(goals[p.type], w); pair(p.goal, w); if (p.say) pair(p.say.slice(1), w); if (p.tool) { assert.ok(d.tools.includes(p.tool), `${w} tool ${p.tool}`); assert.ok(goals[p.type].tools.includes(p.tool), `${w} wrong tool`); } if (p.if) assert.ok(flags.has(p.if), `${w} flag ${p.if}`); if (p.slit) assert.ok(d.sheets.find((s) => s.id === p.slit)?.slit, w); }
  }
});
test('story: both languages, faces and backgrounds exist', () => {
  const scenes = [PROLOGUE, ...Object.values(STORY).flatMap((s) => [s.before, s.after]).filter(Boolean), ending([], 90), ending(['heart_stop', 'rest_leave', 'how_patch', 'thread_cut', 'who_frisia'], 60)];
  for (const s of scenes) { assert.ok(has(`assets/art/bg_${s.bg}.webp`), s.bg); for (const [who, it, en] of s.lines) { pair([it, en], who); if (who) assert.ok(has(`assets/art/face_${who}.webp`), who); } }
  for (const o of OPS) { pair(STORY[o.id].chart, o.id); pair(STORY[o.id].idea, o.id); }
});
test('art used by the operations is shipped', () => { for (const top of OPS) for (const d of top.duo || [top]) { for (const s of d.sheets) for (const e of ['c.webp', 'n.webp', 'h.bin']) assert.ok(has(`assets/tex/${s.tex}_${e}`), s.tex); for (const m of d.models || []) assert.ok(has(`assets/models/${m}.glb`), m); for (const t of d.tools) assert.ok(has(`assets/art/tool_${t}.webp`), t); } });
test('save: the old game is recognised and never misread as progress', () => { const old = JSON.stringify({ chapter: 3, completed: ['a'], scores: { a: 900 }, settings: { lang: 'en' } }), r = migrate(old); assert.ok(r.old && r.save.legacy); assert.equal(r.save.open, 1); assert.equal(r.save.set.lang, 'en'); assert.deepEqual(r.save.done, {}); });
test('save: rubbish in, playable save out', () => { for (const raw of [null, '', 'null', '{', '[]', '42', '"x"', JSON.stringify({ v: 2, open: 'x', set: { level: 'boh', sfx: 'a' }, done: { vetro: null, nodo: { total: 'no' } }, choices: 5 })]) { const { save } = migrate(raw); assert.equal(save.v, 2); assert.ok(save.open >= 1 && save.open <= 9); assert.ok(['calmo', 'mosso', 'burrasca'].includes(save.set.level)); assert.deepEqual(save.done, {}); assert.ok(Array.isArray(save.choices)); } });
test('save: round trip, best score kept, latest choice kept', () => {
  const s = fresh(), r = (total, pick) => ({ total, rank: 1, scar: { st: [] }, choices: [{ id: 'cork', pick }] }); record(s, 'vetro', r(80, 'pull'), 'mosso', 9, 1); record(s, 'vetro', r(70, 'clamp'), 'mosso', 9, 1); assert.equal(s.done.vetro.total, 80); assert.equal(s.done.vetro.plays, 2); assert.deepEqual(s.choices, ['cork_clamp']); assert.equal(s.open, 2); assert.equal(mean(s), 80); const t = migrate(JSON.stringify(s)); assert.ok(!t.old); assert.deepEqual(t.save, s);
});
