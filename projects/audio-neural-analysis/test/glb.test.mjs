import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '..');
const GLB_PATH = resolve(ROOT, 'models/neural-core.glb');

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

test('Blender neural core exports a valid compact GLB with all expected nodes', () => {
  const buffer = readFileSync(GLB_PATH);
  const { json, binLength } = parseGlb(buffer);
  assert.ok(json, 'JSON chunk');
  assert.ok(binLength > 1000, 'binary geometry chunk');
  assert.ok(statSync(GLB_PATH).size < 600 * 1024, 'GLB under 600 KB');

  const names = new Set((json.nodes || []).map((node) => node.name));
  for (const name of [
    'NeuralRoot', 'Core', 'Core_Glass', 'Core_Inner', 'Core_Spark',
    'Rings', 'Ring_A', 'Ring_B', 'Ring_C',
    'Features', 'Feature_00', 'Feature_11',
    'Neurons', 'Neuron_00', 'Neuron_15',
    'Genres', 'Genre_Rock', 'Genre_Classical', 'Genre_Jazz', 'Genre_Electronic',
    'Synapse_Web', 'Particles', 'Particles_Mesh'
  ]) {
    assert.ok(names.has(name), `missing node ${name}`);
  }

  const materials = new Set((json.materials || []).map((material) => material.name));
  for (const name of [
    'CoreGlass', 'CoreInner', 'CoreSpark', 'RingAccent', 'RingGlass',
    'Feature', 'Neuron', 'Synapse', 'Dust',
    'GenreRock', 'GenreClassical', 'GenreJazz', 'GenreElectronic'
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
  assert.ok(triangles > 1000, `geometry triangles ${triangles}`);
  assert.ok(triangles < 15000, `triangle budget exceeded: ${triangles}`);
});

test('Blender sources, previews, genre renders and icons are present', () => {
  for (const file of [
    'blender/common.py', 'blender/make_neural_core.py', 'blender/make_genre_art.py',
    'blender/make_icons.py', 'blender/preview.png', 'blender/src/neural-core.blend'
  ]) {
    assert.ok(existsSync(resolve(ROOT, file)), `missing ${file}`);
  }
  assert.ok(statSync(resolve(ROOT, 'blender/preview.png')).size > 10000);
  for (const genre of ['rock', 'classical', 'jazz', 'electronic']) {
    const png = resolve(ROOT, `examples/genre-${genre}.png`);
    assert.ok(existsSync(png), `missing ${png}`);
    assert.ok(statSync(png).size > 10000, `${genre} token too small`);
  }
  for (const file of [
    'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png',
    'icons/icon-maskable.png', 'icons/apple-touch-icon.png'
  ]) {
    assert.ok(existsSync(resolve(ROOT, file)), `missing ${file}`);
  }
  const script = readFileSync(resolve(ROOT, 'blender/make_neural_core.py'), 'utf8');
  assert.match(script, /export_glb/);
  assert.match(script, /neural-core\.glb/);
});
