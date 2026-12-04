import test from 'node:test';
import assert from 'node:assert/strict';
import { readGLB, triangles } from './glb.mjs';
const here = new URL('../models/', import.meta.url).pathname;

test('pip.glb: rig, the 14 animations, vertex colours and budgets', () => {
  const g = readGLB(here + 'pip.glb'), j = g.json;
  assert.equal(j.skins?.length, 1); assert.equal(j.skins[0].joints.length, 22);
  const names = (j.animations || []).map((a) => a.name).sort();
  assert.deepEqual(names, ['idle', 'idle_look', 'jump_down', 'jump_up', 'knock', 'land', 'meow', 'rub', 'scratch', 'sit', 'sleep', 'squeeze', 'trot', 'walk']);
  for (const a of j.animations) assert.ok(a.channels.length >= 20, `${a.name} animates the rig`);
  const body = j.meshes.find((m) => m.name === 'Pip_Body'); assert.ok(body);
  for (const k of ['POSITION', 'NORMAL', 'COLOR_0', 'JOINTS_0', 'WEIGHTS_0']) assert.ok(k in body.primitives[0].attributes, k);
  assert.ok(triangles(j) < 4000, 'low poly: ' + triangles(j));
  assert.ok(g.size < 2 * 1024 * 1024, 'under 2 MB: ' + g.size);
});
test('every bone name the game relies on exists', () => {
  const j = readGLB(here + 'pip.glb').json, nodeNames = new Set(j.nodes.map((n) => n.name));
  for (const b of ['root', 'hips', 'spine1', 'spine2', 'neck', 'head', 'tail1', 'tail4', 'fl_paw_L', 'fl_paw_R', 'hl_paw_L', 'hl_paw_R']) assert.ok(nodeNames.has(b), b);
});
