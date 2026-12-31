import type { SimEntity } from '../sim/types.ts';

export interface RenderPose {
  x: number;
  y: number;
  facing: number;
}

/**
 * Blends an entity between its last two 20 Hz simulation ticks so it glides at any display rate.
 * `alpha` is how far the frame lies between the ticks (0 = previous, 1 = current).
 */
export function interpolatePose(ent: SimEntity, alpha: number): RenderPose {
  if (ent.prevX === undefined || ent.prevY === undefined || ent.prevFacing === undefined) {
    return { x: ent.x, y: ent.y, facing: ent.facing }; // spawned during the current tick
  }
  const t = Math.max(0, Math.min(1, alpha));
  // Turn through the shorter arc instead of spinning across the ±PI seam
  const turn = Math.atan2(Math.sin(ent.facing - ent.prevFacing), Math.cos(ent.facing - ent.prevFacing));
  return {
    x: ent.prevX + (ent.x - ent.prevX) * t,
    y: ent.prevY + (ent.y - ent.prevY) * t,
    facing: ent.prevFacing + turn * t,
  };
}
