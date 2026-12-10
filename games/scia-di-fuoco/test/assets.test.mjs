// The Blender models keep their budgets and node names, and the built site is complete.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const GAME = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (file) => fs.readFileSync(path.join(GAME, file), 'utf8');

/** Parses a .glb header without any library. */
function glb(name) {
  const data = fs.readFileSync(path.join(GAME, 'public/models', `${name}.glb`));
  assert.equal(data.readUInt32LE(0), 0x46546c67, `${name} is a glb`);
  const gltf = JSON.parse(data.subarray(20, 20 + data.readUInt32LE(12)).toString('utf8'));
  const triangles = gltf.meshes.flatMap((m) => m.primitives)
    .reduce((sum, p) => sum + gltf.accessors[p.indices ?? p.attributes.POSITION].count / 3, 0);
  return { gltf, triangles, bytes: data.length };
}

for (const name of ['destroyer_kaldra', 'frigate_venturo']) {
  test(`${name}: 10-15k triangles, named parts, one atlas, Draco + WebP`, () => {
    const { gltf, triangles, bytes } = glb(name);
    assert.ok(triangles >= 10000 && triangles <= 15000, `${triangles} triangles`);
    assert.ok(bytes < 400_000, `${bytes} bytes`);
    const index = (n) => gltf.nodes.findIndex((node) => node.name === n);
    const childOf = (child, parent) => (gltf.nodes[index(parent)].children ?? []).includes(index(child));
    for (const n of ['Hull_Main', 'Turret_Main', 'Barrel_Main', 'VLS_Launchers', 'Radar_Top', 'Helipad_Point']) {
      assert.ok(index(n) >= 0, `missing ${n}`);
    }
    assert.ok(childOf('Turret_Main', 'Hull_Main') && childOf('Barrel_Main', 'Turret_Main'), 'turret hierarchy');
    for (let i = 1; i <= 8; i++) assert.ok(childOf(`Missile_Spawn_0${i}`, 'VLS_Launchers'), `Missile_Spawn_0${i}`);
    const hull = gltf.nodes[index('Hull_Main')].translation ?? [0, 0, 0];
    assert.deepEqual(hull, [0, 0, 0], 'hull origin at the centre of flotation');
    assert.equal(gltf.materials.length, 1, 'one material');
    assert.equal(gltf.images.length, 2, 'atlas + packed ORM');
    assert.ok(gltf.images.every((i) => i.mimeType === 'image/webp'));
    const material = gltf.materials[0];
    assert.equal(material.occlusionTexture.index, material.pbrMetallicRoughness.metallicRoughnessTexture.index, 'ORM packed');
    assert.ok(gltf.extensionsRequired.includes('KHR_draco_mesh_compression'));
  });
}

for (const name of ['island_a', 'island_b', 'island_c', 'island_d']) {
  test(`${name}: at most 2,000 triangles with vertex colours`, () => {
    const { gltf, triangles, bytes } = glb(name);
    assert.ok(triangles <= 2000, `${triangles} triangles`);
    assert.ok(bytes < 100_000);
    assert.ok(gltf.meshes[0].primitives[0].attributes.COLOR_0 !== undefined);
  });
}

test('service worker, manifest and version agree', () => {
  const version = JSON.parse(read('version.json')).version;
  assert.equal(JSON.parse(read('package.json')).version, version);
  for (const file of ['src/sw.js', 'site/sw.js']) {
    assert.ok(read(file).includes(`const __VERSIONED_APP_VERSION = "${version}";`), file);
    assert.ok(read(file).includes('__BUILD_ID__'), file);
  }
  const manifest = JSON.parse(read('site/manifest.json'));
  assert.equal(manifest.orientation, 'landscape');
  for (const icon of manifest.icons) assert.ok(fs.existsSync(path.join(GAME, 'site', icon.src)));
});

test('the built site precaches every model and uses only relative paths', () => {
  const sw = read('site/sw.js');
  const listed = [...sw.matchAll(/"url":"([^"]+)"/g)].map((m) => m[1]);
  for (const file of listed) assert.ok(fs.existsSync(path.join(GAME, 'site', file)), `precached but missing: ${file}`);
  for (const model of fs.readdirSync(path.join(GAME, 'public/models'))) {
    assert.ok(listed.includes(`models/${model}`), `${model} not available offline`);
  }
  assert.ok(listed.includes('draco/draco_decoder.wasm'));
  const html = read('site/index.html');
  assert.ok(!/(src|href)="\//.test(html), 'no root-absolute paths: the game lives in a sub-folder');
  assert.ok(!/user-scalable\s*=\s*no/.test(html));
});
