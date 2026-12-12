import test from 'node:test';
import assert from 'node:assert/strict';

import { LENSES, CATEGORIES, STICKERS, findLens, lensesFor, clampOffset, findSticker } from '../js/lenses.js';
import { lensFilter, reactionOf, isWarpLens } from '../js/effects.js';
import { normalizeOffsets, stickerPosition, hitSticker, dragSticker } from '../js/props.js';

test('registry delle lenti: ID unici e categorie valide', () => {
  const ids = LENSES.map((lens) => lens.id);
  assert.equal(new Set(ids).size, ids.length);
  const categories = new Set(CATEGORIES.map((category) => category.id));
  for (const lens of LENSES) {
    assert.ok(categories.has(lens.category), lens.id);
    assert.ok(lens.emoji && lens.name && lens.kind, lens.id);
  }
  assert.ok(findLens('unknown').id === 'none');
  assert.ok(lensesFor('animals').length >= 4);
  assert.ok(LENSES.some((lens) => lens.kind === 'reaction'));
  assert.ok(LENSES.some((lens) => lens.kind === 'warp'));
  assert.ok(LENSES.some((lens) => lens.tracking === 'hands'));
  assert.equal(lensesFor('hands').length, 3);
  assert.equal(lensesFor('scenes').length, 5);
  assert.equal(lensesFor('props3d').length, 5);
  assert.equal(lensesFor('filters').length, 24, 'every colour filter is an effect');
  assert.equal(lensesFor('stickers').length, STICKERS.length, 'every sticker is an effect');
  for (const lens of lensesFor('filters')) assert.equal(lens.kind, 'filter');
  for (const lens of lensesFor('stickers')) assert.equal(lens.kind, 'sticker');
});

test('sticker unici e offset limitati', () => {
  const ids = STICKERS.map((sticker) => sticker.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.deepEqual(clampOffset(9, -9), { dx: 0.6, dy: -0.6 });
  assert.ok(findSticker('crown'));
  assert.equal(findSticker('unknown'), null);
  const normalized = normalizeOffsets({ glasses: { dx: 4, dy: -4 }, bogus: { dx: 1, dy: 1 } });
  assert.deepEqual(normalized.glasses, { dx: 0.6, dy: -0.6 });
  assert.equal(normalized.bogus, undefined);
});

test('effetti: filtro CSS, warp e reazione', () => {
  assert.equal(lensFilter(findLens('neon')), 'invert(1) saturate(1.9) hue-rotate(180deg) contrast(1.25)');
  assert.equal(lensFilter(findLens('none')), 'none');
  assert.ok(isWarpLens(findLens('kaleido')));
  assert.ok(!isWarpLens(findLens('dog')));
  assert.equal(reactionOf(findLens('confetti')), 'confetti');
  assert.equal(reactionOf(findLens('none')), null);
});

function faceLm({ cx = 0.5, cy = 0.5, w = 0.3, roll = 0 } = {}) {
  // a minimal face: eyes, cheeks, bridge, forehead, chin, mouth (image space)
  const lm = Array.from({ length: 478 }, () => ({ x: cx, y: cy, z: 0 }));
  const put = (i, a, b) => {
    const c = Math.cos(roll), s = Math.sin(roll);
    lm[i] = { x: cx + (a * c - b * s) * w, y: cy + (a * s + b * c) * w * (4 / 3), z: 0 };
  };
  put(33, -0.3, -0.1); put(263, 0.3, -0.1); put(234, -0.5, 0); put(454, 0.5, 0);
  put(168, 0, -0.1); put(10, 0, -0.55); put(152, 0, 0.6); put(13, 0, 0.32); put(14, 0, 0.36);
  put(2, 0, 0.2); put(145, -0.25, -0.05); put(291, 0.2, 0.34); put(61, -0.2, 0.34);
  return lm;
}

test('sticker: position, size, rotation, hit test and drag follow the face', () => {
  const layout = { w: 800, h: 600, offX: 0, offY: 0, drawW: 800, drawH: 600 };
  const pos = stickerPosition('glasses', faceLm(), layout, { dx: 0.1, dy: 0 });
  assert.ok(pos && pos.x > 400);
  assert.ok(pos.size >= 18);
  assert.equal(hitSticker(pos.x, pos.y, faceLm(), layout, new Set(['glasses']), { glasses: { dx: 0.1, dy: 0 } }), 'glasses');
  assert.equal(hitSticker(10, 10, faceLm(), layout, new Set(['glasses'])), null);
  const moved = dragSticker({ glasses: { dx: 0, dy: 0 } }, 'glasses', 100, 50, pos.frame);
  assert.ok(moved.dx > 0 && moved.dy > 0);
  // a smaller face gets a smaller sticker; a tilted face tilts it
  const far = stickerPosition('crown', faceLm({ w: 0.15 }), layout);
  const near = stickerPosition('crown', faceLm({ w: 0.3 }), layout);
  assert.ok(Math.abs(far.size / near.size - 0.5) < 0.05);
  const tilted = stickerPosition('crown', faceLm({ roll: 0.4 }), layout);
  assert.ok(Math.abs(Math.abs(tilted.angle) - 0.4) < 0.08, 'angle ' + tilted.angle);
});
