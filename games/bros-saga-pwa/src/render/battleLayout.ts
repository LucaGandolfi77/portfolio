/**
 * Battle stage layout on the 480x270 canvas.
 * The protagonists hold the left side, enemies are staged on the right.
 */
export interface StageSlot {
  x: number;
  y: number;
  scale: number;
}

const HERO_SLOTS: StageSlot[] = [
  { x: 64, y: 186, scale: 1 },   // Nib
  { x: 126, y: 176, scale: 1 }   // Tock
];

const ENEMY_LAYOUTS: Record<number, StageSlot[]> = {
  1: [
    { x: 384, y: 68, scale: 1.7 }
  ],
  2: [
    { x: 336, y: 72, scale: 1.45 },
    { x: 408, y: 64, scale: 1.45 }
  ],
  3: [
    { x: 296, y: 74, scale: 1.3 },
    { x: 358, y: 64, scale: 1.3 },
    { x: 420, y: 74, scale: 1.3 }
  ]
};

/** Returns the stage slots for Nib and Tock (left side). */
export function heroPositions(): StageSlot[] {
  return HERO_SLOTS.map((slot) => ({ ...slot }));
}

/** Returns 1-3 enemy stage slots (right side), smaller when more enemies share the stage. */
export function enemyPositions(count: number): StageSlot[] {
  const n = Math.max(1, Math.min(3, Math.round(count) || 1));
  return ENEMY_LAYOUTS[n].map((slot) => ({ ...slot }));
}
