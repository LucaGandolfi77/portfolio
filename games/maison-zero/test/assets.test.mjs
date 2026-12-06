import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { check, inspect, MANIFEST, REQUIRED_NODES } from '../scripts/budgets.mjs';
import { precacheList, render } from '../scripts/precache.mjs';
import { GARMENT } from '../src/logic/data.js';

const dir = fileURLToPath(new URL('../', import.meta.url));
const assets = fileURLToPath(new URL('../assets/', import.meta.url));

test('assets/manifest.json matches the Blender build and every file is within the phone budgets', () => {
  const onDisk = JSON.parse(fs.readFileSync(new URL('../assets/manifest.json', import.meta.url), 'utf8'));
  assert.deepEqual(onDisk, MANIFEST);
  const { problems } = check(assets);
  assert.deepEqual(problems, []);
});

test('the Blender mannequin carries the full anchor contract', () => {
  const info = inspect(`${assets}${MANIFEST.mannequins.classic.src}`);
  for (const n of [...REQUIRED_NODES, 'anchor_legs_L', 'anchor_legs_R', 'anchor_footwear_L', 'anchor_footwear_R', 'anchor_arm_L', 'anchor_arm_R']) assert.ok(info.names.includes(n), n);
  assert.ok(info.materials.includes('skin'));
});

test('drop-in garments are known ids, use replaceable materials and have UVs', () => {
  for (const [id, e] of Object.entries(MANIFEST.garments)) {
    assert.ok(GARMENT[id]?.shape, `${id} is a garment`);
    const info = inspect(`${assets}${e.src}`);
    assert.ok(info.hasUV, `${id} has UVs`);
    if (GARMENT[id].slot === 'footwear') assert.ok(info.names.includes('shoe_L') && info.names.includes('shoe_R'));
    if (id === 'opera') assert.ok(info.names.includes('sleeve_L') && info.materials.includes('fabric'));
  }
});

test('the service worker precaches every shipped file', () => {
  const sw = fs.readFileSync(`${dir}sw.js`, 'utf8');
  assert.equal(render(sw), sw, 'run node games/maison-zero/scripts/precache.mjs');
  const list = precacheList();
  for (const f of ['./index.html', './src/main.js', './vendor/three.js', './assets/manifest.json', './icons/icon-192.png']) assert.ok(list.includes(f), f);
});
