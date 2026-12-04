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

test('level GLBs: budgets, no textures, solids unrotated, every gameplay extra present', () => {
  for (const name of ['rooftop', 'alley']) {
    const g = readGLB(here + `level-${name}.glb`), j = g.json;
    assert.ok(triangles(j) < 60000, `${name} tris ${triangles(j)}`); assert.ok(g.size < 2 * 1024 * 1024, `${name} size ${g.size}`);
    assert.ok(!j.images || j.images.length === 0, 'vertex colours only, no textures');
    const kinds = new Set(j.nodes.map((n) => n.extras?.kind).filter(Boolean));
    for (const k of ['solid', 'spawn', 'checkpoint', 'interact', 'trigger', 'light', 'fog', 'music', 'bounds']) assert.ok(kinds.has(k), `${name} has ${k}`);
    for (const n of j.nodes) if (n.extras?.kind === 'solid') assert.ok(!n.rotation && !n.scale, `${n.name} is axis aligned`);
    for (const n of j.nodes) if (n.mesh !== undefined) { const p = j.meshes[n.mesh].primitives[0]; if (j.materials[p.material].name === 'Base') assert.ok('COLOR_0' in p.attributes, `${n.name} has baked colours`); }
    const names = j.nodes.map((n) => n.name); assert.equal(new Set(names).size, names.length, 'unique node names');
  }
});
test('dot.glb has the parts the game animates', () => {
  const g = readGLB(here + 'dot.glb'), names = new Set(g.json.nodes.map((n) => n.name));
  for (const n of ['Dot', 'Eye', 'RotorL', 'RotorR', 'Torch', 'Led']) assert.ok(names.has(n), n);
  assert.ok(triangles(g.json) < 2000); assert.ok(g.size < 100 * 1024);
});
