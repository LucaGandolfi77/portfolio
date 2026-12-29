/*
 * Fruit Eater — 2D emoji renderer.
 * The 2D fruits are always drawn with exactly 10% transparency (alpha 0.90).
 * Never lower the opacity of these sprites: "10% trasparenza, non di più".
 */

import { TWO_D_ALPHA } from './fruit-sprites.js';

export { TWO_D_ALPHA };

/**
 * Draw one 2D fruit emoji centred at (x, y).
 * Saves/restores the context so no other drawing inherits the 0.90 alpha.
 */
export function drawEmoji2D(ctx, sprite, x, y, size, rotation = 0) {
  if (!ctx || !sprite) return false;
  ctx.save();
  ctx.globalAlpha = TWO_D_ALPHA;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.translate(x, y);
  if (rotation) ctx.rotate(rotation);
  ctx.drawImage(sprite, -size / 2, -size / 2, size, size);
  ctx.restore();
  return true;
}
