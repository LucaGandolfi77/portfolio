import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { checkPet, ROOT } from '../scripts/check-models.mjs';
for (const s of ['dog', 'cat']) {
  test(`model ${s}.glb meets the contract and budget (skipped if not built)`, { skip: !existsSync(join(ROOT, 'models', s + '.glb')) }, () => {
    const r = checkPet(s); assert.deepEqual(r.errs, []);
  });
}

// the tail is one continuous skinned tube over six bones (js/procpet.js, mirrored by blender/pets.py)
globalThis.document ??= { createElement: () => ({ getContext: () => ({}) }) };
const { J, SPEC, PARENT, TAIL_BONES, tailCurve, tailWeights, tailGeometry } = await import('../js/procpet.js');
for (const sp of ['dog', 'cat']) {
  test(`${sp} tail: six chained bones with matching pivots`, () => {
    assert.equal(TAIL_BONES.length, 6);
    TAIL_BONES.forEach((n, i) => { assert.ok(J.includes(n)); assert.equal(PARENT[n], i ? TAIL_BONES[i - 1] : 'hips'); assert.deepEqual(SPEC[sp].pivot[n], SPEC[sp].tail.pts[i]); });
  });
  test(`${sp} tail: smooth weights along the whole length, no gaps`, () => {
    const t = SPEC[sp].tail; let prev = 0;
    for (let a = 0; a <= 1.0001; a += 0.01) {
      const w = tailWeights(t, Math.min(1, a)), sum = w.reduce((s, [, f]) => s + f, 0); assert.ok(Math.abs(sum - 1) < 1e-9);
      const center = w.reduce((s, [b, f]) => s + b * f, 0); assert.ok(center >= prev - 1e-9, 'bone index grows towards the tip'); prev = center;   // never jumps back
    }
    const c = tailCurve(t); assert.ok(c.every((o) => o.r > 0.01) && c[c.length - 1].a === 1);
  });
  test(`${sp} tail: one closed tube (finite positions, indices in range, weights sum to 1)`, () => {
    const g = tailGeometry(SPEC[sp].tail), n = g.attributes.position.count;
    assert.ok(n > 100 && g.index.count % 3 === 0 && Math.max(...g.index.array) < n);
    for (const v of g.attributes.position.array) assert.ok(Number.isFinite(v));
    const w = g.attributes.skinWeight.array; for (let i = 0; i < n; i++) assert.ok(Math.abs(w[i * 4] + w[i * 4 + 1] + w[i * 4 + 2] + w[i * 4 + 3] - 1) < 1e-6);
  });
}
