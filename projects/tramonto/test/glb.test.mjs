import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '..');
const GLB_PATH = resolve(ROOT, 'models/tramonto.glb');

function parseGlb(buffer) {
  assert.equal(buffer.toString('ascii', 0, 4), 'glTF');
  assert.equal(buffer.readUInt32LE(4), 2);
  assert.equal(buffer.readUInt32LE(8), buffer.length);
  let offset = 12;
  let json = null;
  let binLength = 0;
  while (offset < buffer.length) {
    const length = buffer.readUInt32LE(offset);
    const type = buffer.toString('ascii', offset + 4, offset + 8);
    const data = buffer.subarray(offset + 8, offset + 8 + length);
    if (type === 'JSON') json = JSON.parse(data.toString('utf8').replace(/\u0000+$/g, ''));
    if (type.startsWith('BIN')) binLength = length;
    offset += 8 + length;
  }
  return { json, binLength };
}

test('Blender scene exports a valid compact GLB with the expected nodes', () => {
  const buffer = readFileSync(GLB_PATH);
  const { json, binLength } = parseGlb(buffer);
  assert.ok(json, 'JSON chunk present');
  assert.ok(binLength > 1000, 'binary geometry chunk present');
  assert.ok(statSync(GLB_PATH).size < 600 * 1024, 'GLB stays mobile friendly (< 600 KB)');

  const names = new Set((json.nodes || []).map((node) => node.name));
  for (const name of [
    'TramontoRoot', 'Base', 'HorizonRing', 'Ridge_Far', 'Ridge_Near',
    'CompassDial', 'Dial_Bezel', 'Dial_Ticks', 'Dial_N', 'Dial_E', 'Dial_S', 'Dial_W',
    'HeadingMarker', 'Sun', 'Sun_Core', 'Sun_Halo', 'Clouds', 'Cloud_0',
    'SkyDome', 'Stars', 'MilkyWay', 'Moon', 'Moon_Core', 'Moon_Crater_0'
  ]) {
    assert.ok(names.has(name), `missing node ${name}`);
  }

  const materials = new Set((json.materials || []).map((material) => material.name));
  for (const name of [
    'BaseDark', 'Water', 'RidgeFar', 'DialBrass', 'SunCore', 'SunHalo', 'Cloud',
    'Star', 'MilkyWay', 'MoonCore', 'MoonCrater'
  ]) {
    assert.ok(materials.has(name), `missing material ${name}`);
  }

  let triangles = 0;
  for (const mesh of json.meshes || []) {
    for (const primitive of mesh.primitives || []) {
      if (primitive.indices !== undefined) {
        triangles += (json.accessors[primitive.indices].count || 0) / 3;
      } else if (primitive.attributes && primitive.attributes.POSITION !== undefined) {
        triangles += (json.accessors[primitive.attributes.POSITION].count || 0) / 3;
      }
    }
  }
  assert.ok(triangles > 500, 'scene contains real geometry');
  assert.ok(triangles < 15000, `triangle budget exceeded: ${triangles}`);
});

test('Blender sources and preview are kept with the project', () => {
  const script = readFileSync(resolve(ROOT, 'blender/make_tramonto.py'), 'utf8');
  assert.match(script, /export_scene\.gltf/);
  assert.match(script, /tramonto\.glb/);
  assert.ok(statSync(resolve(ROOT, 'blender/preview.png')).size > 10000);
  const icons = readFileSync(resolve(ROOT, 'blender/make_icons.py'), 'utf8');
  assert.match(icons, /icon-512\.png/);
});
