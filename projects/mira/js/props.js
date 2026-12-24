/**
 * props.js — emoji stickers anchored to face landmarks, movable with a finger.
 *
 * Since 0.7.0 a sticker is drawn in the face frame: it scales with the face,
 * turns with the head and mirrors with the view. A drag offset is stored in
 * face widths along the face's own axes, so a moved sticker keeps its place
 * on the face when the head moves.
 */

import { faceFrame } from './metrics.js';
import { findSticker, clampOffset } from './lenses.js';

/** Anchor (face-local, in face widths from the nose bridge) and size of each sticker. */
const ANCHORS = {
  glasses: { at: 'eyes', size: 0.62 },
  shades3d: { at: 'eyes', size: 0.62 },
  tears: { at: 'under-eye', size: 0.2 },
  crown: { at: 'top', size: 0.62 },
  hat: { at: 'top', size: 0.7 },
  halo: { at: 'halo', size: 0.6 },
  bow: { at: 'top-side', size: 0.32 },
  flowers: { at: 'top-side', size: 0.32 },
  moustache: { at: 'lip', size: 0.42 },
  beard: { at: 'chin', size: 0.6 },
  bone: { at: 'mouth', size: 0.46 },
  cherries: { at: 'mouth-side', size: 0.26 },
  blush: { at: 'cheek-l', size: 0.26 },
  paws: { at: 'cheek-r', size: 0.26 },
  bolt: { at: 'cheek-l', size: 0.26 }
};

function spec(id) { return ANCHORS[id] || { at: 'eyes', size: 0.4 }; }

/** Face-local point (a along the eye line, b down the face) of an anchor. */
function anchorLocal(kind, F) {
  const local = (i) => {
    const p = F.P(i);
    const dx = p.x - F.x, dy = p.y - F.y;
    return { a: (dx * F.ux + dy * F.uy) / F.W, b: (dx * F.vx + dy * F.vy) / F.W };
  };
  switch (kind) {
    case 'top': { const t = local(10); return { a: t.a, b: t.b - 0.2 }; }
    case 'halo': { const t = local(10); return { a: t.a, b: t.b - 0.42 }; }
    case 'top-side': { const t = local(10); return { a: t.a + 0.34, b: t.b - 0.02 }; }
    case 'lip': { const n = local(2), m = local(13); return { a: (n.a + m.a) / 2, b: (n.b + m.b) / 2 + 0.01 }; }
    case 'mouth': { const m = local(13), n = local(14); return { a: (m.a + n.a) / 2, b: (m.b + n.b) / 2 }; }
    case 'mouth-side': { const r = local(291); return { a: r.a + 0.08, b: r.b + 0.02 }; }
    case 'chin': { const c = local(152); return { a: c.a, b: c.b - 0.08 }; }
    case 'cheek-l': { const c = local(50); return { a: c.a, b: c.b }; }
    case 'cheek-r': { const c = local(280); return { a: c.a, b: c.b }; }
    case 'under-eye': { const e = local(145); return { a: e.a, b: e.b + 0.08 }; }
    case 'eyes':
    default: { const a = local(33), b = local(263); return { a: (a.a + b.a) / 2, b: (a.b + b.b) / 2 }; }
  }
}

/** Screen position, size and angle of a sticker, with its custom offset. */
export function stickerPosition(id, lm, layout, offset = { dx: 0, dy: 0 }) {
  if (!lm || !layout) return null;
  const F = faceFrame(lm, layout);
  if (!F) return null;
  const s = spec(id);
  const anchor = anchorLocal(s.at, F);
  const pos = clampOffset(offset.dx, offset.dy);
  const p = F.at(anchor.a + pos.dx, anchor.b + pos.dy);
  return { x: p.x, y: p.y, size: Math.max(18, F.W * s.size), angle: F.angle, frame: F };
}

export function drawStickers(ctx, lm, layout, active, offsets = {}) {
  if (!lm || !active || !active.size) return;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const id of active) {
    const def = findSticker(id);
    if (!def) continue;
    const pos = stickerPosition(id, lm, layout, offsets[id]);
    if (!pos) continue;
    ctx.save();
    ctx.translate(pos.x, pos.y);
    ctx.rotate(pos.angle);
    ctx.shadowColor = 'rgba(0,0,0,.35)';
    ctx.shadowBlur = pos.size * 0.08;
    ctx.shadowOffsetY = pos.size * 0.03;
    ctx.font = Math.round(pos.size) + 'px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",serif';
    ctx.fillText(def.emoji, 0, 0);
    ctx.restore();
  }
  ctx.restore();
}

/** The sticker under a point (CSS pixels), if any. */
export function hitSticker(x, y, lm, layout, active, offsets = {}) {
  let best = null, bestDistance = Infinity;
  for (const id of active) {
    const pos = stickerPosition(id, lm, layout, offsets[id]);
    if (!pos) continue;
    const distance = Math.hypot(x - pos.x, y - pos.y);
    if (distance < Math.max(28, pos.size * 0.7) && distance < bestDistance) { best = id; bestDistance = distance; }
  }
  return best;
}

/**
 * Update a sticker offset from a finger move (dx, dy in CSS pixels). `frame`
 * is the face frame (faceFrame) or, for old callers, a box { w, h }.
 */
export function dragSticker(offsets, id, dx, dy, frame) {
  const current = offsets[id] || { dx: 0, dy: 0 };
  let da, db;
  if (frame && frame.W) {
    da = (dx * frame.ux + dy * frame.uy) / frame.W;
    db = (dx * frame.vx + dy * frame.vy) / frame.W;
  } else {
    da = dx / Math.max(1, frame ? frame.w : 1);
    db = dy / Math.max(1, frame ? frame.h : 1);
  }
  const next = clampOffset(current.dx + da, current.dy + db);
  offsets[id] = next;
  return next;
}

export function defaultOffsets() {
  const offsets = {};
  for (const id of Object.keys(ANCHORS)) offsets[id] = { dx: 0, dy: 0 };
  return offsets;
}

export function normalizeOffsets(saved) {
  const out = defaultOffsets();
  if (!saved || typeof saved !== 'object') return out;
  for (const id of Object.keys(out)) {
    if (saved[id]) out[id] = clampOffset(saved[id].dx, saved[id].dy);
  }
  return out;
}
