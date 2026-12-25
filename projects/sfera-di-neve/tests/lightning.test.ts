import { describe, expect, it } from 'vitest';
import { boltEnergy, generateBolt } from '../src/render/lightning';

const center: [number, number, number] = [0, 2.28, 0];
const radius = 1.35;

describe('fulmini procedurali', () => {
  it('il canale parte dal punto iniziale, arriva a destinazione e resta nella sfera', () => {
    const start: [number, number, number] = [0.1, 3.2, -0.1];
    const end: [number, number, number] = [-0.3, 2.1, -0.3];
    const bolt = generateBolt(42, start, end, { center, radius, branchCount: 3, detail: 4 });
    expect(bolt.main[0]).toEqual(start);
    expect(bolt.main[bolt.main.length - 1]).toEqual(end);
    // 2^4 segmenti → 17 punti lungo il canale principale.
    expect(bolt.main.length).toBe(17);
    expect(bolt.branches.length).toBe(3);
    const all = [...bolt.main, ...bolt.branches.flat()];
    for (const p of all) {
      const d = Math.hypot(p[0] - center[0], p[1] - center[1], p[2] - center[2]);
      expect(d).toBeLessThanOrEqual(radius + 1e-5);
    }
    // Ogni ramo nasce da un punto del canale principale.
    for (const br of bolt.branches) {
      expect(bolt.main.some((p) => Math.hypot(p[0] - br[0]![0], p[1] - br[0]![1], p[2] - br[0]![2]) < 1e-6)).toBe(true);
    }
  });

  it('è deterministico rispetto al seme e varia tra semi diversi', () => {
    const a = generateBolt(7, [0, 3.2, 0], [0.2, 1.8, 0.1], { center, radius });
    const b = generateBolt(7, [0, 3.2, 0], [0.2, 1.8, 0.1], { center, radius });
    const c = generateBolt(8, [0, 3.2, 0], [0.2, 1.8, 0.1], { center, radius });
    expect(JSON.stringify(a)).toEqual(JSON.stringify(b));
    expect(JSON.stringify(a)).not.toEqual(JSON.stringify(c));
    expect(a.branches.length).toBeGreaterThanOrEqual(2);
    expect(a.branches.length).toBeLessThanOrEqual(3);
  });

  it('la luminosità del lampo sale, lampeggia e si spegne entro la durata', () => {
    const dur = 0.45;
    expect(boltEnergy(0, dur)).toBe(0);
    expect(boltEnergy(dur, dur)).toBe(0);
    expect(boltEnergy(-0.1, dur)).toBe(0);
    let peak = 0;
    let peakAt = 0;
    let finite = true;
    for (let t = 0; t <= dur; t += 0.01) {
      const e = boltEnergy(t, dur);
      if (!Number.isFinite(e) || e < 0 || e > 1) finite = false;
      if (e > peak) {
        peak = e;
        peakAt = t;
      }
    }
    expect(finite).toBe(true);
    expect(peak).toBeGreaterThan(0.9);
    expect(peakAt / dur).toBeGreaterThan(0.2);
    expect(peakAt / dur).toBeLessThan(0.45);
    expect(boltEnergy(dur * 0.95, dur)).toBeLessThan(0.1);
  });
});
