/*
 * Peel — manual refine strokes (erase / restore) on top of the automatic matte.
 * All coordinates are normalised 0..1 so strokes survive canvas resizing and
 * replay deterministically for undo/redo and export.
 */

import { brushDab } from './matte.js';

export function createRefineState(autoAlpha, width, height) {
  return {
    auto: new Uint8ClampedArray(autoAlpha),
    work: new Uint8ClampedArray(autoAlpha),
    strokes: [],
    redo: [],
    width,
    height
  };
}

export function radiusFor(size, width, height) {
  return Math.max(1, (size * Math.min(width, height)) / 2);
}

function dabLine(work, width, height, ax, ay, bx, by, radius, mode) {
  const x0 = ax * width;
  const y0 = ay * height;
  const x1 = bx * width;
  const y1 = by * height;
  const distance = Math.hypot(x1 - x0, y1 - y0);
  const step = Math.max(0.75, radius * 0.28);
  const count = Math.max(1, Math.ceil(distance / step));
  for (let i = 1; i <= count; i++) {
    const t = i / count;
    brushDab(work, width, height, x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, radius, mode);
  }
}

/** Apply a complete stroke (array of normalised points) to an alpha buffer. */
export function applyStroke(work, width, height, stroke) {
  if (!stroke || !stroke.points || !stroke.points.length) return;
  const radius = radiusFor(stroke.size, width, height);
  const points = stroke.points;
  if (points.length === 1) {
    brushDab(work, width, height, points[0][0] * width, points[0][1] * height, radius, stroke.mode);
    return;
  }
  for (let i = 1; i < points.length; i++) {
    dabLine(work, width, height, points[i - 1][0], points[i - 1][1], points[i][0], points[i][1], radius, stroke.mode);
  }
}

export function replayRefine(state) {
  state.work.set(state.auto);
  for (const stroke of state.strokes) applyStroke(state.work, state.width, state.height, stroke);
  return state.work;
}

/** Called after the pointer has finished a stroke that was already dabbed live. */
export function commitStroke(state, stroke) {
  if (!stroke || !stroke.points.length) return;
  state.strokes.push(stroke);
  state.redo.length = 0;
}

export function undoStroke(state) {
  const stroke = state.strokes.pop();
  if (!stroke) return false;
  state.redo.push(stroke);
  replayRefine(state);
  return true;
}

export function redoStroke(state) {
  const stroke = state.redo.pop();
  if (!stroke) return false;
  state.strokes.push(stroke);
  applyStroke(state.work, state.width, state.height, stroke);
  return true;
}

export function resetRefine(state) {
  state.strokes.length = 0;
  state.redo.length = 0;
  state.work.set(state.auto);
}

/** Live segment while the pointer is down; returns nothing, mutates `state.work`. */
export function dabLive(state, fromPoint, toPoint, size, mode) {
  const radius = radiusFor(size, state.width, state.height);
  dabLine(state.work, state.width, state.height, fromPoint[0], fromPoint[1], toPoint[0], toPoint[1], radius, mode);
}
