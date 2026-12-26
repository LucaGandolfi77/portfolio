/* The new look must not move a single step: what the game reads from each level (solids, spawns, checkpoints, triggers, jobs, things to
   knock over ...) is compared with samegame.json, taken from the levels of 1.9.0. Only the colours of the lamps may differ. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildLevel } from '../js/level-data.js';
import { nodesFromGLB } from '../js/level-data.js';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..'), WAS = JSON.parse(readFileSync(resolve(root, 'test/samegame.json'), 'utf8'));
const json = (f) => { const b = readFileSync(f); return JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12))); };
const near = (a, b) => (typeof a === 'number' && typeof b === 'number' ? Math.abs(a - b) < 0.0101 : a && b && typeof a === 'object' && typeof b === 'object' ? [...new Set([...Object.keys(a), ...Object.keys(b)])].every((k) => near(a[k], b[k])) : a === b);
for (const id of Object.keys(WAS)) test(`${id}: the level plays exactly as it did before the new look`, () => {
  const now = JSON.parse(JSON.stringify(buildLevel(nodesFromGLB(json(resolve(root, `models/level-${id}.glb`)))))); now.lights.forEach((l) => delete l.color);
  assert.deepEqual(Object.keys(now).sort(), Object.keys(WAS[id]).sort());
  for (const [k, was] of Object.entries(WAS[id])) {
    if (!Array.isArray(was)) { assert.ok(near(was, now[k]), `${id} ${k}`); continue; }
    const rest = [...now[k]]; for (const a of was) { const i = rest.findIndex((b) => near(a, b)); assert.ok(i >= 0, `${id} ${k}: missing or moved ${JSON.stringify(a)}`); rest.splice(i, 1); }
    assert.equal(rest.length, 0, `${id} ${k}: extra ${JSON.stringify(rest[0])}`);
  }
});
test('all ten levels are covered', () => assert.equal(Object.keys(WAS).length, 10));
