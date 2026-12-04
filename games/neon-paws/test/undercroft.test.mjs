import test from 'node:test';
import assert from 'node:assert/strict';
import { readGLB, triangles } from './glb.mjs';
import { nodesFromGLB, buildLevel } from '../js/level-data.js';
import { createStory } from '../js/story.js';
import { createJournal, MEMORIES } from '../js/memories.js';
import { createSave } from '../js/save.js';
import { pushOut } from '../js/move.js';
import { findInteraction } from '../js/interact.js';
import { STRINGS } from '../js/strings.js';

const M = new URL('../models/', import.meta.url).pathname;
const under = () => buildLevel(nodesFromGLB(readGLB(M + 'level-undercroft.glb').json));
const types = (ev) => ev.map((e) => e.type);

test('rustmite.glb: four rigid parts, an emissive eye, no armature, tiny', () => {
  const g = readGLB(M + 'rustmite.glb'), j = g.json, names = j.nodes.map((n) => n.name);
  for (const n of ['Body', 'Head', 'LegsA', 'LegsB', 'Eyes']) assert.ok(names.includes(n), n);
  assert.equal((j.skins || []).length, 0); assert.ok(triangles(j) < 600); assert.ok(g.size < 100 * 1024);
  assert.ok(j.materials.some((m) => m.name === 'MiteEye' && m.emissiveFactor));
});

test('level-undercroft.glb: budgets, solids are unrotated, the kit materials carry baked colours', () => {
  const g = readGLB(M + 'level-undercroft.glb'), j = g.json; assert.ok(triangles(j) < 60000); assert.ok(g.size < 2 * 1024 * 1024);
  const kinds = new Set(j.nodes.map((n) => n.extras?.kind).filter(Boolean)); for (const k of ['solid', 'spawn', 'checkpoint', 'interact', 'memory', 'mites', 'uvlamp', 'lane', 'trigger', 'light', 'fog', 'music', 'bounds']) assert.ok(kinds.has(k), k);
  for (const n of j.nodes) { if (n.extras?.kind === 'solid') assert.ok(!n.rotation && !n.scale, n.name); if (n.mesh !== undefined) { const p = j.meshes[n.mesh].primitives[0]; if (j.materials[p.material].name === 'Base') assert.ok('COLOR_0' in p.attributes, n.name); } }
  const names = j.nodes.map((n) => n.name); assert.equal(new Set(names).size, names.length);
  const L = under(); assert.ok(L.checkpoints.some((c) => c.id === 'retry_chase1') && L.checkpoints.some((c) => c.id === 'retry_chase2'));
});

test('chapter 4 story: chase 1 starts once, the valve closes the gate and ends it, chase 2 and the exit follow', () => {
  const s = createStory({ chapter: 'undercroft' });
  assert.equal(s.hint(), 'hint.undercroft');
  assert.deepEqual(s.trigger('chase2'), [], 'the pit does nothing before the valve');
  assert.deepEqual(types(s.trigger('chase1')), ['chaseStart', 'say']); assert.equal(s.chase, 'chase1'); assert.equal(s.hint(), 'hint.undercroft.valve');
  assert.deepEqual(s.trigger('chase1'), [], 'a trigger inside a chase does not restart it');
  const ev = s.act('valve', 'valve1'); assert.deepEqual(types(ev), ['closeGate', 'chaseEnd', 'say']); assert.equal(s.flags.valve1, true); assert.equal(s.chase, null);
  assert.deepEqual(types(s.act('valve', 'valve1')), ['say']); assert.equal(s.hint(), 'hint.undercroft.pit');
  assert.deepEqual(s.trigger('chase1'), [], 'chase 1 never returns once the gate is shut');
  assert.deepEqual(types(s.trigger('chase2')), ['chaseStart', 'say']); assert.equal(s.hint(), 'hint.undercroft.exit');
  const end = s.trigger('exit'); assert.deepEqual(types(end), ['chaseEnd', 'chapter']); assert.equal(end[1].to, 'tower'); assert.equal(s.chapter, 'tower');
});

test('a retry calls the chase off and lets the trigger start it again', () => {
  const s = createStory({ chapter: 'undercroft', flags: { valve1: true } });
  s.trigger('chase2'); assert.equal(s.chase, 'chase2'); const ev = s.retry(); assert.equal(s.chase, null); assert.equal(ev[0].key, 'dot.retry');
  assert.deepEqual(types(s.trigger('chase2')), ['chaseStart', 'say']);
  assert.deepEqual(createStory({ chapter: 'market' }).trigger('chase1'), [], 'chase triggers only count in the undercroft');
});

test('the valve is an interaction at the end of the pipe run, and a saved valve survives a reload', () => {
  const L = under(), v = L.interacts.find((i) => i.what === 'valve');
  const hit = findInteraction({ x: v.x, y: 0, z: v.z + 0.2, heading: Math.atan2(0, 1) + Math.PI, grounded: true, jump: null }, L, {}, () => true);
  assert.ok(hit && hit.kind === 'valve', JSON.stringify(hit));
  const s = createStory({ chapter: 'undercroft' }); s.act('valve', 'valve1');
  const save = createSave(); save.write(s.snapshot(), null); const again = createStory(save.data); assert.equal(again.flags.valve1, true);
});

test('four more memories live in the undercroft and the journal keeps all twelve', () => {
  for (const id of ['mem5', 'mem6', 'mem7', 'mem8']) { assert.equal(MEMORIES[id].chapter, 'undercroft'); assert.ok(STRINGS.en[`mem.${id}.title`] && STRINGS.it[`mem.${id}.text`], id); }
  const j = createJournal(['mem1', 'mem5', 'nope']); assert.deepEqual(j.found, ['mem1', 'mem5']); assert.equal(j.total(), 12);
  const s = createStory({ chapter: 'undercroft' }); for (const id of ['mem5', 'mem6', 'mem7', 'mem8']) s.act('memory', id); assert.equal(s.journal.count, 4); assert.ok(s.wardrobe.has('star'));
});

test('the camera is pushed out of walls but not out of low things it is above', () => {
  const wall = { minx: -1, maxx: 1, minz: -1, maxz: 1, top: 5 };
  const p = pushOut({ x: 0.8, y: 2, z: 0 }, [wall], 0.3); assert.ok(p.x >= 1.3 - 1e-9 && p.z === 0);
  const q = pushOut({ x: 0, y: 6, z: 0 }, [wall]); assert.deepEqual([q.x, q.z], [0, 0]);
});

test('all the new strings exist in both languages', () => {
  for (const k of ['hud.uv', 'ctx.valve', 'hint.undercroft.valve', 'hint.undercroft.pit', 'hint.undercroft.exit', 'dot.uvTip', 'dot.pit', 'valve.closed', 'valve.done', 'dot.retry', 'ch.tower', 'ch.tower.sub', 'end.text3']) { assert.ok(STRINGS.en[k], k); assert.ok(STRINGS.it[k], k); }
});
