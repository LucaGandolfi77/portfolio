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
  assert.ok(triangles(j) < 9000, 'low poly: ' + triangles(j));
  assert.ok(g.size < 900 * 1024, 'under 900 KB: ' + g.size);
});
test('pip.glb: one continuous skin with the Slim, Chonk and Fluff morph targets, and a face on the head bone', () => {
  const j = readGLB(here + 'pip.glb').json, body = j.meshes.find((m) => m.name === 'Pip_Body'), p = body.primitives[0];
  assert.equal(body.primitives.length, 1, 'the whole body is ONE primitive (no glued parts)');
  assert.deepEqual([...(body.extras?.targetNames || [])].sort(), ['Chonk', 'Fluff', 'Slim']);
  assert.equal(p.targets.length, 3); for (const t of p.targets) assert.ok('POSITION' in t);
  assert.equal(j.materials[p.material].name, 'CatFur');
  const face = j.meshes.find((m) => m.name === 'Pip_Face'); assert.ok(face, 'face mesh'); for (const k of ['COLOR_0', 'JOINTS_0']) assert.ok(k in face.primitives[0].attributes, k);
  for (const n of j.nodes.filter((x) => x.name === 'Pip_Body' || x.name === 'Pip_Face')) assert.equal(n.skin, 0);
});
test('every bone name the game relies on exists', () => {
  const j = readGLB(here + 'pip.glb').json, nodeNames = new Set(j.nodes.map((n) => n.name));
  for (const b of ['root', 'hips', 'spine1', 'spine2', 'neck', 'head', 'tail1', 'tail4', 'fl_paw_L', 'fl_paw_R', 'hl_paw_L', 'hl_paw_R']) assert.ok(nodeNames.has(b), b);
});

test('level GLBs: budgets, no textures, solids unrotated, every gameplay extra present', () => {
  for (const name of ['rooftop', 'alley', 'garden', 'cafe']) {
    const g = readGLB(here + `level-${name}.glb`), j = g.json;
    assert.ok(triangles(j) < 60000, `${name} tris ${triangles(j)}`); assert.ok(g.size < 2 * 1024 * 1024, `${name} size ${g.size}`);
    assert.ok(!j.images || j.images.length === 0, 'vertex colours only, no textures');
    const kinds = new Set(j.nodes.map((n) => n.extras?.kind).filter(Boolean));
    for (const k of ['solid', 'spawn', 'checkpoint', 'interact', 'trigger', 'light', 'fog', 'music', 'bounds']) if (!(name === 'cafe' && k === 'trigger')) assert.ok(kinds.has(k), `${name} has ${k}`);   // the cafe is the last room: nothing to walk into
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

test('tinkers.glb: one shared rig, four body variants, seven clips, tintable vertex colours', () => {
  const g = readGLB(here + 'tinkers.glb'), j = g.json;
  assert.equal(j.skins.length, 1, 'a single skin shared by all variants'); assert.equal(j.skins[0].joints.length, 14);
  assert.deepEqual((j.animations || []).map((a) => a.name).sort(), ['idle', 'play_instrument', 'sit', 'startled', 'talk', 'walk', 'wave']);
  const variants = j.nodes.filter((n) => n.name?.startsWith('Tinker_') && n.mesh !== undefined).map((n) => n.name).sort(); assert.deepEqual(variants, ['Tinker_Barrel', 'Tinker_Boxy', 'Tinker_Elder', 'Tinker_Slim']);
  for (const n of j.nodes.filter((n) => variants.includes(n.name))) { assert.equal(n.skin, 0); const a = j.meshes[n.mesh].primitives[0].attributes; for (const k of ['POSITION', 'NORMAL', 'COLOR_0', 'JOINTS_0', 'WEIGHTS_0']) assert.ok(k in a, `${n.name} ${k}`); }
  assert.ok(triangles(j) < 7000, 'tris ' + triangles(j)); assert.ok(g.size < 600 * 1024, 'size ' + g.size);
});
test('pip.glb has a tintable Collar skinned to the neck', () => {
  const j = readGLB(here + 'pip.glb').json, n = j.nodes.find((x) => x.name === 'Collar'); assert.ok(n && n.skin === 0);
  assert.equal(j.animations.length, 14);
});
test('level-market.glb: budgets, no textures, all gameplay extras, baked colours', () => {
  const g = readGLB(here + 'level-market.glb'), j = g.json; assert.ok(triangles(j) < 60000); assert.ok(g.size < 2 * 1024 * 1024);
  const kinds = new Set(j.nodes.map((n) => n.extras?.kind).filter(Boolean)); for (const k of ['solid', 'spawn', 'checkpoint', 'interact', 'pickup', 'memory', 'npc', 'trigger', 'light', 'fog', 'music', 'bounds']) assert.ok(kinds.has(k), k);
  for (const n of j.nodes) { if (n.extras?.kind === 'solid') assert.ok(!n.rotation && !n.scale, n.name); if (n.mesh !== undefined) { const p = j.meshes[n.mesh].primitives[0]; if (j.materials[p.material].name === 'Base') assert.ok('COLOR_0' in p.attributes, n.name); } }
  const names = j.nodes.map((n) => n.name); assert.equal(new Set(names).size, names.length);
});
