import test from 'node:test';
import assert from 'node:assert/strict';
import { readGLB, triangles, nodesByName, nodesWith } from './glb.mjs';

const M = new URL('../models/', import.meta.url).pathname;
const CLIPS = ['idle_ready', 'run', 'shuffle_l', 'shuffle_r', 'dig', 'dive', 'set', 'jump_set', 'spike_approach', 'spike', 'shot', 'block', 'serve_float', 'serve_jump', 'celebrate', 'dejected', 'wave'];

test('players.glb: one 18-bone rig, six athletes with skin + kit materials, 17 clips, colours, budget', () => {
  const g = readGLB(M + 'players.glb'), j = g.json, n = nodesByName(j);
  assert.equal(j.skins.length, 1); assert.equal(j.skins[0].joints.length, 18);
  for (const a of ['Kai', 'Noa', 'Rina', 'Teo', 'Lulu', 'Marlo']) {
    const node = n['Athlete_' + a]; assert.ok(node, a); const mesh = j.meshes[node.mesh];
    assert.equal(mesh.primitives.length, 2, a + ' has skin and kit');
    const mats = mesh.primitives.map((p) => j.materials[p.material].name).sort(); assert.deepEqual(mats, ['Kit', 'Skin']);
    for (const p of mesh.primitives) { assert.ok(p.attributes.COLOR_0 !== undefined && p.attributes.JOINTS_0 !== undefined, a); }
    assert.equal(node.skin, 0);
  }
  assert.deepEqual(j.animations.map((a) => a.name).sort(), [...CLIPS].sort());
  const t = triangles(j); assert.ok(t < 52000, `triangles ${t}`); assert.ok(g.size < 2.6e6, `size ${g.size}`);
});
test('players.glb: contact points measured in Blender are where volleyball touches happen', () => {
  const j = readGLB(M + 'players.glb').json, rig = j.nodes.find((x) => x.extras?.role === 'athletes'); assert.ok(rig);
  const c = JSON.parse(rig.extras.contacts);
  for (const k of ['dig', 'dive', 'set', 'jump_set', 'spike', 'shot', 'block', 'serve_float', 'serve_jump']) assert.ok(c[k] && c[k].t > 0, k);
  assert.ok(c.dig.y > 0.45 && c.dig.y < 0.9 && c.dig.f > 0.2, 'a dig is low and in front');
  assert.ok(c.dive.f > c.dig.f + 0.5, 'a dive reaches further');
  assert.ok(c.set.y > 1.7 && c.set.y < 2.2, 'a set is above the forehead');
  assert.ok(c.spike.y > 2.6, 'a spike is hit above the net (2.43 m)'); assert.ok(c.block.y > 2.5, 'block hands above the tape');
  assert.ok(c.jump_set.y > c.set.y && c.serve_jump.y > c.serve_float.y);
});
test('ball.glb: radius 0.105 m, coloured panels, small', () => {
  const j = readGLB(M + 'ball.glb').json, b = nodesWith(j, 'role', 'ball')[0]; assert.ok(b); assert.equal(b.extras.radius, 0.105);
  const t = triangles(j); assert.ok(t < 1400 && t > 200, String(t)); assert.ok(j.meshes[0].primitives[0].attributes.COLOR_0 !== undefined);
});
for (const id of ['day', 'sunset', 'night']) test(`court-${id}.glb: 8 x 16 court, net 2.43, serve points, cameras, budget`, () => {
  const g = readGLB(M + `court-${id}.glb`), j = g.json, info = nodesWith(j, 'role', 'info')[0];
  assert.equal(info.extras.id, id); assert.equal(info.extras.w, 8); assert.equal(info.extras.l, 16); assert.equal(info.extras.net, 2.43);
  const n = nodesByName(j); assert.ok(n.Net_Mesh && n.Net_Band && n.Serve_Home && n.Serve_Away && n.Cam_Wide);
  assert.equal(nodesWith(j, 'role', 'antenna').length, 18);
  assert.ok(Math.abs(n.Net_Band.translation[1] - (2.43 - 0.035)) < 1e-3, 'top of the tape at 2.43 m');
  const t = triangles(j); assert.ok(t < 40000, `triangles ${t}`); assert.ok(g.size < 1.5e6, `size ${g.size}`);
});
