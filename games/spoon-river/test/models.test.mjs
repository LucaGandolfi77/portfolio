import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkBudgets, checkTextures, inspectGlb } from '../scripts/build-models.mjs';
import { MONUMENTS } from '../src/data/anthology.js';
import { PROP_PLACEMENTS } from '../src/world/layout.js';

const modelsDir = fileURLToPath(new URL('../models/', import.meta.url));

test('all Blender GLB models exist, pass budgets, and contain expected animations', () => {
  const { problems } = checkBudgets(modelsDir);
  assert.deepEqual(problems, []);
});

test('every baked and painted texture exists, is a WebP file and passes its budget', () => {
  assert.deepEqual(checkTextures().problems, []);
});

test('every monument and prop model referenced in code exists in tombs.glb or props.glb', () => {
  const tombs = inspectGlb(path.join(modelsDir, 'tombs.glb')).roots;
  const props = inspectGlb(path.join(modelsDir, 'props.glb')).roots;
  for (const m of MONUMENTS) {
    assert.ok(tombs.includes(m.model), `missing monument mesh "${m.model}" for ${m.id}`);
  }
  for (const p of PROP_PLACEMENTS) {
    assert.ok(props.includes(p.type), `missing prop mesh "${p.type}"`);
  }
});
