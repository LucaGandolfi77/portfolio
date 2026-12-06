import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { check } from '../scripts/budgets.mjs';

const catalog = JSON.parse(fs.readFileSync(new URL('../data/sneakers.json', import.meta.url)));

test('every listed .glb exists, is a binary glTF, uses its SKU as the file name and fits the phone budget', () => {
  assert.deepEqual(check(new URL('../assets/', import.meta.url), catalog), []);
});

test('the first Blender set is in the manifest', () => {
  const m = JSON.parse(fs.readFileSync(new URL('../assets/manifest.json', import.meta.url)));
  assert.ok(Object.keys(m.shoes).length >= 8);
  assert.deepEqual(Object.keys(m.crates).sort(), ['acrylic', 'cardboard', 'flight', 'vault']);
});
