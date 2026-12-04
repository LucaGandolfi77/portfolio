/**
 * hands.js — pure geometry and Air Draw state for MIRA's hand lenses.
 *
 * No DOM, no MediaPipe: the renderer passes normalized landmarks in, the
 * module returns screen points, pinch state and stroke data. This keeps the
 * hand pipeline testable before the model is loaded.
 */

export const HAND_CONNECTIONS = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20],
  [0, 17]
];

export const HAND_TIPS = [4, 8, 12, 16, 20];
export const INDEX_TIP = 8;
export const THUMB_TIP = 4;

export function clamp01(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(1, n));
}

export function distance(a, b) {
  if (!a || !b) return Infinity;
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** Palm span: wrist → middle-finger MCP. Stable across hand sizes and depth. */
export function handSpan(landmarks) {
  if (!landmarks || !landmarks[0] || !landmarks[9]) return 0;
  return distance(landmarks[0], landmarks[9]);
}

/** Pinch gesture used as "pen up": thumb tip close to index tip. */
export function isPinching(landmarks, ratio = 0.42) {
  if (!landmarks || !landmarks[THUMB_TIP] || !landmarks[INDEX_TIP]) return false;
  const span = handSpan(landmarks);
  if (!span) return false;
  return distance(landmarks[THUMB_TIP], landmarks[INDEX_TIP]) < span * ratio;
}

/** Normalized hand landmark → normalized visible-frame point, with mirroring. */
export function handPoint(landmarks, index, mirror = true) {
  if (!landmarks || !landmarks[index]) return null;
  const p = landmarks[index];
  return { x: mirror ? 1 - p.x : p.x, y: p.y, z: p.z || 0 };
}

/** Normalized point → CSS pixels using the same cover layout as the face overlay. */
export function pointToScreen(point, layout) {
  if (!point || !layout) return null;
  return {
    x: layout.offX + point.x * layout.drawW,
    y: layout.offY + point.y * layout.drawH
  };
}

export function handLandmarkToScreen(landmarks, index, layout, mirror = true) {
  return pointToScreen(handPoint(landmarks, index, mirror), layout);
}

/** True when the index fingertip is above the index PIP joint (hand upright). */
export function isIndexUp(landmarks) {
  if (!landmarks || !landmarks[6] || !landmarks[INDEX_TIP]) return false;
  return landmarks[INDEX_TIP].y < landmarks[6].y;
}

/** A small, capped stroke store. Points are normalized to the viewport. */
export class AirDraw {
  constructor(options = {}) {
    this.maxStrokes = Number(options.maxStrokes) || 40;
    this.maxPoints = Number(options.maxPoints) || 600;
    this.minStep = Number(options.minStep) || 0.0018;
    this.strokes = [];
    this.current = null;
  }

  begin(point, color, size) {
    if (!point) return null;
    this.end();
    const stroke = {
      color: color || '#3ee6ff',
      size: Math.max(1, Number(size) || 6),
      points: [{ x: clamp01(point.x), y: clamp01(point.y) }]
    };
    this.current = stroke;
    return stroke;
  }

  extend(point) {
    if (!point || !this.current) return false;
    const last = this.current.points[this.current.points.length - 1];
    if (last && Math.hypot(point.x - last.x, point.y - last.y) < this.minStep) return false;
    this.current.points.push({ x: clamp01(point.x), y: clamp01(point.y) });
    if (this.current.points.length > this.maxPoints) {
      this.current.points.splice(0, this.current.points.length - this.maxPoints);
    }
    return true;
  }

  end() {
    if (!this.current) return false;
    if (this.current.points.length >= 1) {
      this.strokes.push(this.current);
      if (this.strokes.length > this.maxStrokes) this.strokes.shift();
    }
    this.current = null;
    return true;
  }

  undo() {
    if (this.current) {
      this.current = null;
      return true;
    }
    return this.strokes.pop() ? true : false;
  }

  clear() {
    const had = this.strokes.length > 0 || !!this.current;
    this.strokes = [];
    this.current = null;
    return had;
  }

  isEmpty() {
    return this.strokes.length === 0 && !this.current;
  }

  /** Draw in CSS pixels. The context may already have a DPR transform. */
  draw(ctx, width, height) {
    if (!ctx || !width || !height) return;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const drawStroke = (stroke) => {
      if (!stroke || !stroke.points.length) return;
      ctx.strokeStyle = stroke.color;
      ctx.fillStyle = stroke.color;
      ctx.lineWidth = stroke.size;
      ctx.shadowColor = stroke.color;
      ctx.shadowBlur = Math.max(6, stroke.size * 1.8);
      if (stroke.points.length === 1) {
        const p = stroke.points[0];
        ctx.beginPath();
        ctx.arc(p.x * width, p.y * height, stroke.size * 0.48, 0, Math.PI * 2);
        ctx.fill();
        return;
      }
      ctx.beginPath();
      stroke.points.forEach((point, index) => {
        const x = point.x * width;
        const y = point.y * height;
        if (index === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
    };
    this.strokes.forEach(drawStroke);
    drawStroke(this.current);
    ctx.restore();
  }
}

/** Pick the largest hand (same rule as the face primary). */
export function primaryHand(hands) {
  if (!Array.isArray(hands) || !hands.length) return { hand: null, index: -1 };
  let index = 0;
  let best = 0;
  for (let i = 0; i < hands.length; i += 1) {
    const span = handSpan(hands[i]);
    if (span > best) { best = span; index = i; }
  }
  return { hand: hands[index], index };
}
