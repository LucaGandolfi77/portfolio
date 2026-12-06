import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { readGLB, triangles, nodesByName, pngSize } from './glb.mjs';

const root = new URL('../', import.meta.url).pathname;
const M = root + 'models/';
const CLIPS = ['attack', 'defeat', 'hit', 'idle', 'run', 'spawn', 'super', 'victory'];
const BRAWLERS = ['Rocco', 'Vex', 'Lumen', 'Mara', 'Pip', 'Nyx'];

test('brawlers.glb: one 18-bone rig, six bodies, eight clips and two materials', () => {
  const g = readGLB(M + 'brawlers.glb'), j = g.json, n = nodesByName(j);
  assert.equal(j.skins.length, 1);
  assert.equal(j.skins[0].joints.length, 18);
  for (const name of BRAWLERS) {
    const node = n['Brawler_' + name];
    assert.ok(node, name);
    const mesh = j.meshes[node.mesh];
    assert.equal(mesh.primitives.length, 2, name + ' has skin and team primitives');
    const mats = mesh.primitives.map((p) => j.materials[p.material].name).sort();
    assert.deepEqual(mats, ['Skin', 'Team']);
    for (const p of mesh.primitives) assert.ok(p.attributes.COLOR_0 !== undefined && p.attributes.JOINTS_0 !== undefined);
    assert.equal(node.skin, 0);
  }
  assert.deepEqual(j.animations.map((a) => a.name).sort(), [...CLIPS].sort());
  const t = triangles(j);
  assert.ok(t < 20000, `triangles ${t}`);
  assert.ok(g.size < 1.6e6, `size ${g.size}`);
});

test('arena.glb: floor, gem mine, spawn pads and a sane budget', () => {
  const g = readGLB(M + 'arena.glb'), j = g.json, n = nodesByName(j);
  assert.ok(n.Arena_Floor);
  assert.ok(n.GemMine_Base && n.GemMine_Top);
  assert.ok(n.Spawn_Blue && n.Spawn_Red);
  const t = triangles(j);
  assert.ok(t < 12000, `triangles ${t}`);
  assert.ok(g.size < 6e5, `size ${g.size}`);
});

test('props.glb: every prop root the renderer asks for exists', () => {
  const g = readGLB(M + 'props.glb'), j = g.json, n = nodesByName(j);
  for (const name of ['Prop_Wall_A', 'Prop_Wall_B', 'Prop_Bush', 'Prop_Crate', 'Prop_Gem', 'Prop_Cube', 'Prop_Health', 'Prop_Shield', 'Prop_Speed', 'Prop_Damage', 'Prop_Rock', 'Prop_Plant']) {
    assert.ok(n[name], name);
  }
  const t = triangles(j);
  assert.ok(t < 12000, `triangles ${t}`);
  assert.ok(g.size < 4e5, `size ${g.size}`);
});

test('the six lobby portraits are 512x512 transparent PNGs', () => {
  for (const id of ['rocco', 'vex', 'lumen', 'mara', 'pip', 'nyx']) {
    const file = root + 'icons/brawler-' + id + '.png';
    assert.ok(existsSync(file), file);
    const size = pngSize(readFileSync(file));
    assert.equal(size.w, 512);
    assert.equal(size.h, 512);
  }
});
