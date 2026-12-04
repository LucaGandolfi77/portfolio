import { describe, expect, it } from 'vitest';
import {
  AUDITORIUM_COLS,
  AUDITORIUM_ROWS,
  computeSeatMetrics,
  formatSeatId,
} from '../src/core/seat-sightline';

describe('Grand-Dome Auditorium Seat Sightline Math', () => {
  it('formats seat IDs across 8 rows (A-H) and 12 columns (1-12)', () => {
    expect(formatSeatId(0, 0)).toBe('A1');
    expect(formatSeatId(4, 5)).toBe('E6');
    expect(formatSeatId(7, 11)).toBe('H12');
    expect(formatSeatId(99, -4)).toBe('H1');
  });

  it('computes higher acoustic sweet-spot score for center mid-rows than front corners', () => {
    const center = computeSeatMetrics(4, 5);
    const corner = computeSeatMetrics(0, 0);
    expect(center.isSweetSpot).toBe(true);
    expect(center.acousticScore).toBeGreaterThan(corner.acousticScore);
    expect(center.horizontalAngleDeg).toBeLessThan(corner.horizontalAngleDeg);
  });

  it('computes larger screen FOV fill % for closer rows than back rows', () => {
    const front = computeSeatMetrics(0, 5);
    const back = computeSeatMetrics(7, 5);
    expect(front.fovFillPercent).toBeGreaterThan(back.fovFillPercent);
    expect(front.fovFillPercent).toBeLessThanOrEqual(100);
    expect(back.fovFillPercent).toBeGreaterThanOrEqual(25);
  });

  it('validates all 96 seats produce finite 3D eye coordinates', () => {
    let count = 0;
    for (let r = 0; r < AUDITORIUM_ROWS; r++) {
      for (let c = 0; c < AUDITORIUM_COLS; c++) {
        const m = computeSeatMetrics(r, c);
        expect(m.eyePos.every((v) => Number.isFinite(v))).toBe(true);
        expect(m.acousticScore).toBeGreaterThanOrEqual(42);
        expect(m.acousticScore).toBeLessThanOrEqual(100);
        count++;
      }
    }
    expect(count).toBe(96);
  });
});
