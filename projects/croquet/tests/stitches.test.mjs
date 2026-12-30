import test from 'node:test';
import assert from 'node:assert/strict';

import { STITCHES, TOTAL_STEPS, allStepNodes, getStitch, hookPositions } from '../js/stitches.js';

const EXPECTED = {
  knot: 3,
  chain: 4,
  slst: 3,
  sc: 4,
  hdc: 3,
  dc: 4,
  magic: 4
};

test('stitches: 7 stitches and 25 steps with unique ids and nodes', () => {
  assert.equal(STITCHES.length, 7);
  assert.deepEqual(STITCHES.map((s) => s.id), Object.keys(EXPECTED));
  assert.equal(TOTAL_STEPS, 25);
  let total = 0;
  for (const stitch of STITCHES) {
    assert.ok(stitch.steps.length > 0);
    assert.equal(stitch.steps.length, EXPECTED[stitch.id], `${stitch.id} step count`);
    total += stitch.steps.length;
    assert.match(stitch.color, /^#[0-9a-f]{6}$/i);
    assert.ok(stitch.lvl >= 1 && stitch.lvl <= 4);
    assert.ok(stitch.key && stitch.usKey && stitch.ukKey);
    assert.ok(stitch.tipKey && stitch.mistakeKey);
    assert.equal(stitch.preview, `assets/stitches/${stitch.id}.webp`);
    for (const step of stitch.steps) {
      assert.ok(step.titleKey && step.descKey);
      assert.equal(step.node, `${stitch.id}_s${stitch.steps.indexOf(step)}`);
      assert.ok(Array.isArray(step.hook) && step.hook.length >= 1);
      for (const point of step.hook) {
        for (const axis of ['x', 'y', 'z', 'ry']) {
          assert.ok(Number.isFinite(point[axis]), `${stitch.id} ${step.node} ${axis} finite`);
        }
      }
    }
  }
  assert.equal(total, 25);
  const nodes = allStepNodes();
  assert.equal(nodes.length, 25);
  assert.equal(new Set(nodes).size, 25);
});

test('stitches: getStitch resolves by id, index and falls back safely', () => {
  assert.equal(getStitch('dc').id, 'dc');
  assert.equal(getStitch(0).id, 'knot');
  assert.equal(getStitch(6).id, 'magic');
  assert.equal(getStitch('nope').id, 'knot');
  assert.equal(getStitch(99).id, 'knot');
  assert.equal(getStitch(-1).id, 'knot');
});

test('stitches: hookPositions interpolates smoothly, clamps and handles malformed input', () => {
  const step = {
    hook: [
      { x: 0, y: 0, z: 0, ry: 0 },
      { x: 1, y: 2, z: 0.5, ry: -0.4 }
    ]
  };
  assert.deepEqual(hookPositions(step, 0), { x: 0, y: 0, z: 0, ry: 0 });
  assert.deepEqual(hookPositions(step, 1), { x: 1, y: 2, z: 0.5, ry: -0.4 });
  const mid = hookPositions(step, 0.5);
  assert.ok(Math.abs(mid.x - 0.5) < 1e-9);
  assert.ok(Math.abs(mid.y - 1) < 1e-9);
  assert.ok(Math.abs(mid.ry - -0.2) < 1e-9);
  assert.deepEqual(hookPositions(step, -3), { x: 0, y: 0, z: 0, ry: 0 });
  assert.deepEqual(hookPositions(step, 9), { x: 1, y: 2, z: 0.5, ry: -0.4 });
  const fallback = hookPositions(null, 0.4);
  assert.ok(Number.isFinite(fallback.x) && Number.isFinite(fallback.y) && Number.isFinite(fallback.z));
  const single = hookPositions({ hook: [{ x: 0.2, y: 0.3, z: 0.4, ry: 0.1 }] }, 0.9);
  assert.deepEqual(single, { x: 0.2, y: 0.3, z: 0.4, ry: 0.1 });
  // Multi-segment path stays finite at segment boundaries.
  const path = STITCHES[1].steps[1];
  for (let i = 0; i <= 20; i += 1) {
    const pos = hookPositions(path, i / 20);
    for (const axis of ['x', 'y', 'z', 'ry']) assert.ok(Number.isFinite(pos[axis]));
  }
});
