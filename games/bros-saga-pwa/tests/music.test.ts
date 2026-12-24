import { describe, expect, it } from 'vitest';
import { compose, LOOP, BAR, degreeMidi } from '../src/audio/composer';
import { THEMES, THEME_DEFS } from '../src/data/music';

describe('score composer', () => {
  it('builds clean 8-bar loops for every theme', () => {
    for (const [name, sc] of Object.entries(THEMES)) {
      expect(sc.steps, name).toBe(LOOP);
      for (const layer of [sc.lead, sc.bass, sc.arp]) {
        expect(layer.length).toBe(LOOP);
        // Nothing rings past the loop end, so the seam is clean.
        layer.forEach((n, i) => { if (n) expect(i + n.len, name).toBeLessThanOrEqual(LOOP); });
      }
      // Downbeat of bar 1 has bass on the tonic chord.
      expect(sc.bass[0]?.deg).toBe(THEME_DEFS[name].prog[0]);
      // The last bar ends with a drum fill leading back to the top.
      expect(sc.drums.slice(LOOP - 4)).toBe('sss.');
    }
  });

  it('has a distinct A and B section and a cadence at bar 4 and 8', () => {
    for (const [name, sc] of Object.entries(THEMES)) {
      const a = sc.lead.slice(0, 4 * BAR).map((n) => n?.deg ?? null);
      const b = sc.lead.slice(4 * BAR).map((n) => n?.deg ?? null);
      expect(a, name).not.toEqual(b);
      for (const bar of [3, 7]) {
        const held = sc.lead[bar * BAR + 8];
        expect(held?.deg, name).toBe(sc.chord[bar * BAR]);
        expect(held!.len).toBeGreaterThanOrEqual(6);
      }
    }
  });

  it('keeps every note inside its scale and within a playable range', () => {
    for (const [name, sc] of Object.entries(THEMES)) {
      const oct = [sc.def.leadOctave ?? 0, -12, 0];
      for (const [li, layer] of [sc.lead, sc.bass, sc.arp].entries()) {
        for (const n of layer) {
          if (!n) continue;
          const m = degreeMidi(sc.root, sc.scale, n.deg) + oct[li];
          expect(sc.scale).toContain(((m - sc.root) % 12 + 12) % 12);
          expect(m, name).toBeGreaterThan(30);
          expect(m, name).toBeLessThan(100);
        }
      }
    }
  });

  it('every theme is its own tune', () => {
    const tunes = new Set(Object.values(THEME_DEFS).map((d) => d.motif + d.answer + d.prog.join()));
    expect(tunes.size).toBe(Object.keys(THEME_DEFS).length);
  });

  it('rejects malformed phrases', () => {
    expect(() => compose({ ...THEME_DEFS.menu, motif: '0 1 2' })).toThrow();
    expect(() => compose({ ...THEME_DEFS.menu, prog: [0, 1] })).toThrow();
  });
});
