/**
 * Battle stage layout on the 480x270 canvas.
 * Protagonists hold the left side and enemies the right side, both standing on
 * the same ground line (STAGE_FEET_Y) so every attack crosses horizontally:
 * enemies from right to left, protagonists from left to right.
 */
export interface StageSlot {
  x: number;
  y: number;
  scale: number;
}

/** Shared ground line (canvas y of the characters' feet). */
export const STAGE_FEET_Y = 164;

/** Hero sprite is drawn from y-13 to y+15, so y = feet - 15. */
const HERO_Y = STAGE_FEET_Y - 15;

const HERO_SLOTS: StageSlot[] = [
  { x: 70, y: HERO_Y, scale: 1.55 },   // Nib (drawn 1.55x, anchored at the feet)
  { x: 132, y: HERO_Y, scale: 1.55 }   // Tock
];

/** Enemy sprite is drawn from y-14*scale to y+14*scale, so its feet sit on HERO_Y + 15. */
const enemySlot = (x: number, scale: number): StageSlot => ({ x, y: STAGE_FEET_Y - 14 * scale, scale });

const ENEMY_LAYOUTS: Record<number, StageSlot[]> = {
  1: [enemySlot(384, 1.7)],
  2: [enemySlot(338, 1.45), enemySlot(406, 1.45)],
  3: [enemySlot(294, 1.3), enemySlot(360, 1.3), enemySlot(426, 1.3)]
};

/** Returns the stage slots for Nib and Tock (left side, same ground line). */
export function heroPositions(): StageSlot[] {
  return HERO_SLOTS.map((slot) => ({ ...slot }));
}

/** Returns 1-3 enemy stage slots (right side, same ground line as the heroes), smaller when more enemies share the stage. */
export function enemyPositions(count: number): StageSlot[] {
  const n = Math.max(1, Math.min(3, Math.round(count) || 1));
  return ENEMY_LAYOUTS[n].map((slot) => ({ ...slot }));
}
