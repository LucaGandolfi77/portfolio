/* The Blender-built .glb files: present, within budget, using only the five shared materials,
   and carrying the named nodes the game animates. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { inspect, check, KNOWN_MATERIALS } from '../scripts/budgets.mjs';

const root = new URL('../assets/models/', import.meta.url);
const manifest = JSON.parse(fs.readFileSync(new URL('manifest.json', root), 'utf8'));

const REQUIRED = {
  jackal_sentinel: ['body', 'head', 'armR', 'armL', 'hand', 'weapon', 'blade'],
  anubis_guardian: ['body', 'head', 'armR', 'armL', 'hand', 'weapon', 'blade'],
  ushabti_warden: ['body', 'head', 'armR', 'armL', 'hand', 'weapon'],
  wandering_shade: ['body', 'head', 'armR', 'armL', 'tail'],
  ammit_herald: ['body', 'head', 'armR', 'jaw', 'tail'],
  ulyses_pillar: ['figure', 'armR', 'armL', 'flame'],
  behemoth_cat: ['body', 'head', 'armR', 'armL', 'tail', 'flame'],
  kharon_skiff: ['body', 'head', 'armR'],
  minos_judge: ['body', 'head', 'armR', 'armL', 'tail'],
  osiris_throne: ['body', 'head', 'armR', 'armL'],
  solar_brazier: ['flame'],
  confession_altar: ['flame'],
  gate_pylon: ['door'],
  golden_scales: ['beam', 'panL', 'panR'],
};

test('every manifest model has a glb within the triangle and size budgets', () => {
  const { problems } = check(root);
  assert.deepEqual(problems, []);
});

test('glbs use only the shared material names', () => {
  for (const [id, m] of Object.entries(manifest.models)) {
    const { materials } = inspect(new URL(m.path, root));
    assert.ok(materials.length > 0, `${id} has no materials`);
    for (const mat of materials) assert.ok(KNOWN_MATERIALS.includes(mat), `${id}: ${mat}`);
  }
});

test('animated models carry the nodes the game drives', () => {
  for (const [id, nodes] of Object.entries(REQUIRED)) {
    const { names } = inspect(new URL(manifest.models[id].path, root));
    for (const n of nodes) assert.ok(names.includes(n), `${id} lacks node ${n}`);
  }
});
