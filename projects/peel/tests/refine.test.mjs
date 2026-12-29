import test from 'node:test';
import assert from 'node:assert/strict';

import {
  applyStroke,
  commitStroke,
  createRefineState,
  dabLive,
  radiusFor,
  redoStroke,
  replayRefine,
  resetRefine,
  undoStroke
} from '../js/refine.js';

function opaque(width, height) {
  return new Uint8ClampedArray(width * height).fill(255);
}

test('refine state starts as an independent copy of the automatic alpha', () => {
  const auto = opaque(16, 16);
  const state = createRefineState(auto, 16, 16);
  auto[0] = 0;
  assert.equal(state.auto[0], 255);
  assert.equal(state.work[0], 255);
  assert.equal(state.width, 16);
  assert.equal(radiusFor(0.5, 16, 16), 4);
});

test('erase and restore strokes change only the painted area', () => {
  const state = createRefineState(opaque(32, 32), 32, 32);
  const erase = { mode: 'erase', size: 0.25, points: [[0.5, 0.5]] };
  applyStroke(state.work, 32, 32, erase);
  const at = (x, y) => state.work[y * 32 + x];
  assert.equal(at(16, 16), 0);
  assert.equal(at(0, 0), 255);
  assert.ok(at(16, 12) < 255);

  const restore = { mode: 'restore', size: 0.25, points: [[0.5, 0.5]] };
  applyStroke(state.work, 32, 32, restore);
  assert.equal(at(16, 16), 255);
});

test('commit, undo, redo and reset replay strokes deterministically', () => {
  const auto = opaque(40, 40);
  // Simulate an automatic hole that a restore stroke must fill.
  for (let y = 0; y < 40; y++) for (let x = 0; x < 10; x++) auto[y * 40 + x] = 0;
  const state = createRefineState(auto, 40, 40);

  const restore = { mode: 'restore', size: 0.5, points: [[0.15, 0.5], [0.15, 0.52]] };
  dabLive(state, restore.points[0], restore.points[1], restore.size, restore.mode);
  commitStroke(state, restore);
  assert.ok(state.work[20 * 40 + 6] > 200);
  assert.equal(state.strokes.length, 1);
  assert.equal(state.redo.length, 0);

  const erase = { mode: 'erase', size: 0.3, points: [[0.7, 0.5], [0.72, 0.5]] };
  applyStroke(state.work, 40, 40, erase);
  commitStroke(state, erase);
  assert.equal(state.work[20 * 40 + 28], 0);

  assert.equal(undoStroke(state), true);
  assert.equal(state.work[20 * 40 + 28], 255, 'erase undone');
  assert.ok(state.work[20 * 40 + 6] > 200, 'restore remains');
  assert.equal(state.strokes.length, 1);
  assert.equal(state.redo.length, 1);

  assert.equal(redoStroke(state), true);
  assert.equal(state.work[20 * 40 + 28], 0);
  assert.equal(state.redo.length, 0);

  // A new stroke after undo makes redo unavailable.
  undoStroke(state);
  const extra = { mode: 'erase', size: 0.2, points: [[0.85, 0.85]] };
  applyStroke(state.work, 40, 40, extra);
  commitStroke(state, extra);
  assert.equal(state.redo.length, 0);
  assert.equal(redoStroke(state), false);

  // Replaying from scratch matches the incremental result.
  const snapshot = new Uint8ClampedArray(state.work);
  replayRefine(state);
  assert.deepEqual(Array.from(state.work), Array.from(snapshot));

  resetRefine(state);
  assert.equal(state.strokes.length, 0);
  assert.deepEqual(Array.from(state.work), Array.from(state.auto));
  assert.equal(undoStroke(state), false);
});

test('strokes are stored in normalised coordinates and survive different resolutions', () => {
  const make = (size) => {
    const state = createRefineState(opaque(size, size), size, size);
    const stroke = { mode: 'erase', size: 0.25, points: [[0.5, 0.5], [0.75, 0.5]] };
    applyStroke(state.work, size, size, stroke);
    return state;
  };
  const small = make(40);
  const large = make(120);
  for (const state of [small, large]) {
    const n = state.width;
    assert.equal(state.work[Math.floor(n * 0.5) * n + Math.floor(n * 0.5)], 0, 'stroke start cleared');
    assert.equal(state.work[Math.floor(n * 0.5) * n + Math.floor(n * 0.75)], 0, 'stroke end cleared');
    assert.equal(state.work[2 * n + 2], 255, 'corner untouched');
  }
});

test('applyStroke ignores empty input', () => {
  const state = createRefineState(opaque(8, 8), 8, 8);
  applyStroke(state.work, 8, 8, null);
  applyStroke(state.work, 8, 8, { mode: 'erase', size: 0.2, points: [] });
  commitStroke(state, { mode: 'erase', size: 0.2, points: [] });
  assert.equal(state.strokes.length, 0);
  assert.ok(Array.from(state.work).every((v) => v === 255));
});
