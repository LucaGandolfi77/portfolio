import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkBudgets, EXPECTED, inspectGlb } from '../scripts/build-models.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('all Blender GLBs exist and respect their budgets', () => {
  const { problems, report } = checkBudgets();
  assert.deepEqual(problems, [], report.join('\n'));
  assert.ok(report.length >= 20, 'expected gatta, garden, flowers, props and 17 cats');
});

test('the garden roots and the Gatta acting set are complete', () => {
  const garden = inspectGlb(path.join(ROOT, 'models/garden.glb'));
  assert.deepEqual(garden.roots.sort(), EXPECTED['garden.glb'].roots.slice().sort());
  const gatta = inspectGlb(path.join(ROOT, 'models/gatta.glb'));
  for (const clip of EXPECTED['gatta.glb'].clips) assert.ok(gatta.animations.includes(clip), clip);
  assert.equal(gatta.skins, 1);
});

test('every flower has a bud and a bloom; every cat has the core clips', () => {
  const flowers = inspectGlb(path.join(ROOT, 'models/flowers.glb'));
  assert.equal(flowers.roots.length, 36);
  for (const id of ['fibonacci', 'leopardi', 'lorenz']) {
    assert.ok(flowers.roots.includes(`flower_${id}_bud`));
    assert.ok(flowers.roots.includes(`flower_${id}_bloom`));
  }
  const cats = fs.readdirSync(path.join(ROOT, 'models/cats')).filter(f => f.endsWith('.glb'));
  assert.equal(cats.length, 17);
  for (const file of cats) {
    const info = inspectGlb(path.join(ROOT, 'models/cats', file));
    for (const clip of ['idle', 'purr', 'blink', 'happy', 'curious', 'sleep', 'sit']) {
      assert.ok(info.animations.includes(clip), `${file}: ${clip}`);
    }
  }
});
