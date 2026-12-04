export const AUDITORIUM_ROWS = 8;
export const AUDITORIUM_COLS = 12;

export interface SeatCoord {
  row: number; // 0 (front, Row A) .. 7 (back, Row H)
  col: number; // 0 .. 11
}

export interface SeatMetrics {
  seatId: string; // e.g., "D7"
  row: number;
  col: number;
  eyePos: [number, number, number];
  lookTarget: [number, number, number];
  horizontalAngleDeg: number;
  fovFillPercent: number;
  acousticScore: number; // 0..100
  isSweetSpot: boolean;
}

const ROW_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];

export function formatSeatId(row: number, col: number): string {
  const r = Math.max(0, Math.min(AUDITORIUM_ROWS - 1, Math.round(row)));
  const c = Math.max(0, Math.min(AUDITORIUM_COLS - 1, Math.round(col)));
  return `${ROW_LETTERS[r]}${c + 1}`;
}

/**
 * Computes exact 3D eye position, viewing angle, horizontal screen FOV fill %,
 * and acoustic sweet-spot score for any seat in the curved Grand-Dome auditorium.
 * Screen center sits at (0, 2.8, -6.5) with width 11.4m (2.39:1 aspect).
 */
export function computeSeatMetrics(row: number, col: number): SeatMetrics {
  const r = Math.max(0, Math.min(AUDITORIUM_ROWS - 1, row));
  const c = Math.max(0, Math.min(AUDITORIUM_COLS - 1, col));

  const centerCol = (AUDITORIUM_COLS - 1) / 2; // 5.5
  const colOffset = c - centerCol;

  // Curved amphitheater arc: seats wrap gently toward screen center
  const zDistFromScreen = 4.2 + r * 1.15; // 4.2m (Row A) to 12.25m (Row H)
  const screenZ = -6.5;
  const arcCurveZ = (colOffset * colOffset) * 0.028;
  const x = colOffset * 0.88;
  const y = 0.75 + r * 0.42; // stadium tiered elevation
  const z = screenZ + zDistFromScreen - arcCurveZ;

  const screenWidth = 11.4;
  const screenCenterY = 2.8;
  const dx = -x;
  const dz = Math.max(1.0, z - screenZ);

  const horizontalAngleRad = Math.atan2(Math.abs(dx), dz);
  const horizontalAngleDeg = Number(((horizontalAngleRad * 180) / Math.PI).toFixed(1));

  // Perceived angular width of the 2.39:1 screen from seat
  const halfW = screenWidth * 0.5;
  const leftAngle = Math.atan2(x + halfW, dz);
  const rightAngle = Math.atan2(x - halfW, dz);
  const angularWidthDeg = (Math.abs(leftAngle - rightAngle) * 180) / Math.PI;

  // Reference human cinema comfort FOV ~ 90 deg = 100%
  const fovFillPercent = Math.round(Math.max(25, Math.min(100, (angularWidthDeg / 92) * 100)));

  // Acoustic sweet spot peaks around Rows D-F (r=3..5), center columns (c=4..7)
  const idealRow = 4.2;
  const rowPenalty = Math.abs(r - idealRow) * 7.5;
  const colPenalty = Math.abs(colOffset) * 4.8;
  const acousticScore = Math.round(Math.max(42, Math.min(100, 100 - rowPenalty - colPenalty)));

  return {
    seatId: formatSeatId(r, c),
    row: r,
    col: c,
    eyePos: [Number(x.toFixed(3)), Number(y.toFixed(3)), Number(z.toFixed(3))],
    lookTarget: [0, screenCenterY, screenZ],
    horizontalAngleDeg,
    fovFillPercent,
    acousticScore,
    isSweetSpot: acousticScore >= 85,
  };
}
