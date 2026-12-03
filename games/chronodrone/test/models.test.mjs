import test from 'node:test';
import assert from 'node:assert/strict';
import level from '../src/worlds/hangar.js';
import { DRONES } from '../src/worlds/drones.js';
import { buildColliders } from '../src/sim/collide.js';
import { check, inspect } from '../scripts/budgets.mjs';

const dir = new URL('../models/', import.meta.url);

test('the models stay inside their budgets', () => {
  assert.deepEqual(check(dir).problems, []);
});

test('every class has a drone, four props, a camera, a led and a LOD', () => {
  const { names } = inspect(new URL('drones.glb', dir));
  for (const { id } of DRONES) {
    for (const name of [`drone_${id}`, `drone_${id}_lod1`, ...['prop_fl', 'prop_fr', 'prop_bl', 'prop_br', 'cam', 'led'].map(p => `${id}.${p}`)]) {
      assert.ok(names.includes(name), name);
    }
  }
});

test('the props and hangar pieces the game asks for are there', () => {
  const props = inspect(new URL('props.glb', dir)).roots;
  for (const name of ['gate_race', 'gate_light', 'crate', 'pad', 'ball', 'package', 'skydiver', 'canopy']) assert.ok(props[name], name);
  assert.ok(inspect(new URL('hangar.glb', dir)).roots.hero_timegate);
});

test('furniture and plinths are solid and leave the spawn free', () => {
  const { boxes } = buildColliders(level);
  assert.equal(boxes.length, level.crates.length + level.solids.length + DRONES.length);
  const { x, z } = level.spawn;
  for (const b of boxes) assert.ok(x < b.min.x - 1 || x > b.max.x + 1 || z < b.min.z - 1 || z > b.max.z + 1);
});
