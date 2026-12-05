import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { CITY, BUILDINGS } from '../src/sim/city.js';

const root = new URL('../', import.meta.url);
const inspect = (name) => {
  const data = fs.readFileSync(new URL(`models/${name}.glb`, root));
  const gltf = JSON.parse(data.subarray(20, 20 + data.readUInt32LE(12)).toString('utf8'));
  return { bytes: data.length, names: gltf.scenes[0].nodes.map((i) => gltf.nodes[i].name) };
};
const files = ['ground', 'buildings', 'props', 'vehicles', 'people'].map(inspect);

test('every placed scenery model exists', () => {
  const names = new Set(files.flatMap((f) => f.names));
  for (const model of [...new Set(CITY.items.map((i) => i.model)), ...Object.keys(BUILDINGS), 'nina', 'plane', 'warden']) {
    assert.ok(names.has(model), model);
  }
});

test('the download stays small', () => {
  const total = files.reduce((n, f) => n + f.bytes, 0);
  assert.ok(total < 1.9e6, `${total} bytes of models`);
});

test('the service worker precaches every file the game loads', () => {
  const sw = fs.readFileSync(new URL('sw.js', root), 'utf8');
  for (const dir of ['models', 'img', 'src', 'src/sim', 'src/data', 'src/render', 'src/ui']) {
    for (const f of fs.readdirSync(new URL(`${dir}/`, root))) {
      if (!/\.(js|glb|webp)$/.test(f) || f === 'bot.js') continue;
      assert.ok(sw.includes(`'./${dir}/${f}'`), `${dir}/${f}`);
    }
  }
});
