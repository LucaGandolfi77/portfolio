import { describe, expect, it } from 'vitest';
import {
  clampTime,
  cubicBezier,
  getActiveShot,
  getActiveSubtitle,
  getNearbyDirectorPins,
  sampleCameraState,
  TimelinePlayer,
} from '../src/core/timeline-player';
import { TRAILER_DURATION } from '../src/data/trailer-script';

describe('TimelinePlayer & Cubic-Bezier Interpolation', () => {
  it('clamps out-of-range and non-finite times cleanly', () => {
    expect(clampTime(-5)).toBe(0);
    expect(clampTime(999)).toBe(TRAILER_DURATION);
    expect(clampTime(Number.NaN)).toBe(0);
    expect(clampTime(24.5)).toBe(24.5);
  });

  it('evaluates cubicBezier boundaries and monotonic progression', () => {
    expect(cubicBezier(0, 0.42, 0, 0.58, 1)).toBe(0);
    expect(cubicBezier(1, 0.42, 0, 0.58, 1)).toBe(1);
    const mid = cubicBezier(0.5, 0.42, 0, 0.58, 1);
    expect(mid).toBeGreaterThan(0.45);
    expect(mid).toBeLessThan(0.55);
  });

  it('samples deterministic camera positions at start, mid, and end', () => {
    const start = sampleCameraState(0);
    const end = sampleCameraState(60);
    const midA = sampleCameraState(25);
    const midB = sampleCameraState(25);
    expect(start.pos).toEqual([0, 2.8, 7.2]);
    expect(end.pos).toEqual([0, 2.6, 6.8]);
    expect(midA).toEqual(midB);
    expect(midA.fov).toBeGreaterThan(30);
  });

  it('advances, pauses, seeks, and stops at 60s', () => {
    const player = new TimelinePlayer();
    expect(player.playing).toBe(false);
    player.play();
    expect(player.playing).toBe(true);
    player.step(12.5);
    expect(player.time).toBeCloseTo(12.5);
    player.pause();
    player.step(5);
    expect(player.time).toBeCloseTo(12.5);
    player.seek(59);
    player.play();
    player.step(3);
    expect(player.time).toBe(60);
    expect(player.playing).toBe(false);
  });

  it('synchronizes EN/IT subtitles, shots, and director commentary pins', () => {
    const sub = getActiveSubtitle(12.0);
    expect(sub?.speaker).toBe('BRAMBLE-7');
    expect(sub?.text.en).toContain('Specimen 001');
    expect(sub?.text.it).toContain('Esemplare 001');

    const shot4 = getActiveShot(35.0);
    expect(shot4.shot).toBe(4);
    expect(shot4.mood).toBe('alert');

    const pins = getNearbyDirectorPins(4.0, undefined, 4);
    expect(pins.length).toBeGreaterThan(0);
    expect(pins[0].id).toBe('pin-1');
  });
});
