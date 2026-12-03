import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { readGLB, triangles, nodesByName, nodesWith, pngSize } from './glb.mjs';
import { readCourt, checkCourt, courtEnv, COURT_DEFAULTS } from '../js/court-meta.js';
import { M } from '../js/match.js';
import { COURT } from '../js/marathon.js';

const dir = (p) => fileURLToPath(new URL(p, import.meta.url));
const MODELS = { bean: dir('../models/bean.glb'), hard: dir('../models/court-hard.glb'), clay: dir('../models/court-clay.glb'), beach: dir('../models/court-beach.glb'), neon: dir('../models/court-neon.glb'), chalet: dir('../models/court-chalet.glb'), moon: dir('../models/court-moon.glb') };

test('the Blender models exist and respect the budgets (courts < 25k triangles, Bean < 3k, every GLB < 2 MB, textures <= 1024 px)', () => {
  for (const [k, p] of Object.entries(MODELS)) {
    assert.ok(existsSync(p), `${k}: ${p} missing (run blender/build_all.sh)`);
    const g = readGLB(p);
    assert.ok(g.size < 2 * 1024 * 1024, `${k} is ${g.size} bytes`);
    assert.ok(triangles(g.json) < (k === 'bean' ? 3000 : 25000), `${k}: ${triangles(g.json)} triangles`);
    for (let i = 0; i < (g.json.images || []).length; i++) { const { w, h } = pngSize(g, i); assert.ok(w <= 1024 && h <= 1024, `${k} image ${i}: ${w}x${h}`); }
  }
});
test('Bean: named parts, extras and the squash / stretch shape keys the code animates', () => {
  const { json } = readGLB(MODELS.bean), by = nodesByName(json);
  for (const n of ['Bean', 'Bean_Body', 'ArmPivot', 'Racket', 'Eye_L', 'Eye_R', 'Foot_L', 'Foot_R']) assert.ok(by[n], n);
  assert.equal(by.ArmPivot.extras.role, 'racket-arm'); assert.equal(by.Racket.extras.role, 'racket');
  const body = json.meshes.find((m) => m.name === 'Bean_Body');
  assert.deepEqual(body.extras.targetNames, ['squash', 'stretch']);
  assert.equal(body.primitives[0].targets.length, 2);
  assert.ok(json.materials.some((m) => m.name === 'BeanSkin'), 'the game recolours BeanSkin per Bean');
  assert.ok(Math.abs(by.ArmPivot.translation[0] - 0.38) < 1e-3 && Math.abs(by.ArmPivot.translation[1] - 0.95) < 1e-3, 'shoulder where the code expects it');
});
for (const id of ['hard', 'clay', 'beach', 'neon', 'chalet', 'moon']) {
  test(`court ${id}: the data in the model matches the rules and physics in the code`, () => {
    const { json } = readGLB(MODELS[id]);
    const info = nodesWith(json, 'role', 'info')[0].extras;
    assert.equal(info.id, id); assert.ok(['hard', 'clay', 'grass', 'sand', 'snow'].includes(info.surface));
    assert.deepEqual(checkCourt(info, { base: M.base, half: M.half, service: M.svc, net_height: 0.914, wall_z: COURT.wallZ }), []);
    const sp = Object.fromEntries(json.nodes.filter((n) => n.extras && n.extras.spawn).map((n) => [n.extras.spawn, n.translation]));
    assert.ok(Math.abs(sp.player[2] - M.stand) < 1e-3 && Math.abs(sp.opponent[2] + M.stand) < 1e-3, 'spawns at the baselines');
    assert.ok(Math.abs(sp['marathon-player'][2] - COURT.playerZ) < 1e-3);
  });
  test(`court ${id}: net, wall, lines, sky and crowd markers exist, and the baked light is exported as vertex colours`, () => {
    const { json } = readGLB(MODELS[id]);
    assert.ok(nodesWith(json, 'role', 'net').length >= 4, 'net, band and two posts');
    assert.ok(nodesWith(json, 'role', 'wall').length >= 4);
    assert.ok(nodesWith(json, 'role', 'line').length >= 9);
    assert.equal(nodesWith(json, 'role', 'sky').length, 1);
    assert.ok(json.nodes.filter((n) => n.extras && n.extras.crowd).length >= 6);
    for (const name of ['Apron', 'CourtInner', 'Sky', 'Scenery', 'Wall_Panel']) {
      const m = json.meshes.find((x) => x.name === name); assert.ok(m, name); assert.ok('COLOR_0' in m.primitives[0].attributes, `${name} lost its baked colours`);
    }
  });
}
test('the six courts differ (name, sky), and beach / chalet / moon carry their physics (surface, wind, gravity)', () => {
  const info = Object.fromEntries(['hard', 'clay', 'beach', 'neon', 'chalet', 'moon'].map((k) => [k, nodesWith(readGLB(MODELS[k]).json, 'role', 'info')[0].extras]));
  assert.equal(new Set(Object.values(info).map((i) => i.name)).size, 6);
  assert.equal(new Set(Object.values(info).map((i) => i.sky_top)).size, 6);
  assert.equal(info.beach.surface, 'sand'); assert.ok(Math.abs(info.beach.wind_x) > 0.5);
  assert.equal(info.chalet.surface, 'snow'); assert.ok(info.moon.gravity < 6);
  assert.deepEqual(courtEnv(info.moon).wind, { x: 0, z: 0 }); assert.equal(courtEnv(info.beach).surface, 'sand');
});

/* ---- court-meta.js on plain objects ---- */
const node = (name, userData = {}, position, children = []) => ({ name, userData, position, children });
test('readCourt collects info, spawns, roles and crowd from a node tree', () => {
  const tree = node('root', {}, null, [
    node('CourtInfo', { role: 'info', id: 'x', surface: 'clay', gravity: 3.7 }),
    node('Spawn_Player', { spawn: 'player' }, { x: 0, y: 0, z: 12.6 }),
    node('Net', { role: 'net' }, null, [node('Post', { role: 'net' })]),
    node('Wall', { role: 'wall' }), node('Sky', { role: 'sky' }),
    node('Crowd_0', { crowd: true }, { x: 8, y: 0, z: 1 }), node('Other', { whatever: 1 })
  ]);
  const c = readCourt(tree);
  assert.equal(c.info.surface, 'clay'); assert.equal(c.info.gravity, 3.7); assert.equal(c.info.base, COURT_DEFAULTS.base, 'missing keys use the defaults');
  assert.deepEqual(c.spawns.player, { x: 0, y: 0, z: 12.6 });
  assert.equal(c.roles.net.length, 2); assert.equal(c.roles.wall.length, 1); assert.equal(c.roles.sky.length, 1);
  assert.deepEqual(c.crowd, [{ x: 8, y: 0, z: 1 }]);
});
test('readCourt: an unknown surface falls back to hard, and a model without info gets the defaults', () => {
  assert.equal(readCourt(node('r', {}, null, [node('i', { role: 'info', surface: 'lava' })])).info.surface, 'hard');
  assert.deepEqual(readCourt(node('r')).info, COURT_DEFAULTS);
});
test('checkCourt reports geometry that disagrees with the rules', () => {
  const w = checkCourt({ ...COURT_DEFAULTS, half: 5 }, { half: 4.115, base: 11.885 });
  assert.equal(w.length, 1); assert.match(w[0], /half/);
  assert.deepEqual(checkCourt(COURT_DEFAULTS, { half: 4.115, base: 11.885 }), []);
});

/* ---- first load budget ---- */
test('first load transfer stays under 15 MB (gzip, as GitHub Pages serves it): tracker runtime + pose model + 3D engine + the game + one court + the Bean', () => {
  const read = (p) => (existsSync(p) ? readFileSync(p) : Buffer.alloc(0));
  const gz = (p) => gzipSync(read(p), { level: 6 }).length;            // text, wasm and glTF compress
  const raw = (p) => read(p).length;                                    // the .task model is already compressed
  const walk = (d) => (existsSync(d) ? readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(d + '/' + e.name) : [d + '/' + e.name])) : []);
  const mp = dir('../../../projects/vision-lab/js/vendor/mediapipe');
  const parts = {
    wasm: gz(mp + '/wasm/vision_wasm_internal.wasm') + gz(mp + '/wasm/vision_wasm_internal.js') + gz(mp + '/vision_bundle.js'),   // the SIMD build; the other one is only for old browsers
    model: raw(dir('../../../projects/tracker/model/pose_landmarker_lite.task')),
    engine: ['three.module.js', 'three-addons/GLTFLoader.js', 'three-addons/BufferGeometryUtils.js'].reduce((a, f) => a + gz(dir('../../_vendor/' + f)), 0),
    game: walk(dir('../js')).concat([dir('../index.html'), dir('../styles.css')]).reduce((a, f) => a + gz(f), 0),
    models: gz(MODELS.hard) + gz(MODELS.bean)
  };
  const total = Object.values(parts).reduce((a, b) => a + b, 0);
  console.log('first load (gzip):', Object.entries(parts).map(([k, v]) => `${k} ${(v / 1e6).toFixed(2)}`).join(', '), `= ${(total / 1e6).toFixed(1)} MB`);
  assert.ok(total < 15e6, `${(total / 1e6).toFixed(1)} MB`);
});
