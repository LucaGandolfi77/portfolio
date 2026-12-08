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
  ba_player: ['body', 'head', 'armR', 'armL', 'hand', 'handL', 'legR', 'legL'],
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

/* height above the origin, walking node translations (scale is always applied; a few posed nodes keep a small rotation) */
function height(file) {
  const data = fs.readFileSync(file);
  const g = JSON.parse(data.subarray(20, 20 + data.readUInt32LE(12)).toString('utf8'));
  let lo = Infinity, hi = -Infinity;
  const walk = (i, y) => {
    const n = g.nodes[i];
    assert.ok(!n.scale && !n.matrix, `${file.pathname}: node ${n.name} keeps a scale`);
    const ny = y + (n.translation?.[1] ?? 0);
    if (n.mesh !== undefined) for (const p of g.meshes[n.mesh].primitives) {
      const a = g.accessors[p.attributes.POSITION];
      lo = Math.min(lo, ny + a.min[1]); hi = Math.max(hi, ny + a.max[1]);
    }
    for (const c of n.children ?? []) walk(c, ny);
  };
  for (const i of g.scenes[0].nodes) walk(i, 0);
  return { lo, hi };
}

test('models stand on their origin at real-world heights, scale applied', () => {
  const H = { jackal_sentinel: [1.8, 2.2], anubis_guardian: [2.1, 2.4], behemoth_cat: [0.6, 1.0], ba_player: [1.65, 1.85], column_lotus: [6, 10], ushabti_warden: [1.8, 2.5] };
  for (const [id, m] of Object.entries(manifest.models)) {
    const { lo, hi } = height(new URL(m.path, root));
    if (m.category !== 'weapons' && id !== 'kharon_skiff' && id !== 'heart_scarab') assert.ok(Math.abs(lo) < 0.12, `${id} floats or sinks: ${lo}`);
    if (H[id]) assert.ok(hi >= H[id][0] && hi <= H[id][1], `${id} is ${hi.toFixed(2)} m tall`);
  }
});
