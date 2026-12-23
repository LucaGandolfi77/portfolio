import { describe, expect, it } from 'vitest';
import { SnowSim } from '../src/render/snow';

describe('simulazione neve', () => {
  it('parte dentro la sfera e sopra il fondo', () => {
    const sim = new SnowSim(240, 7);
    const s = sim.stats();
    expect(s.count).toBe(240);
    expect(s.maxRadius).toBeLessThanOrEqual(sim.radius);
    expect(s.minY).toBeGreaterThanOrEqual(sim.floorY);
    expect(s.meanSpeed).toBeGreaterThanOrEqual(0);
  });

  it('resta confinata nella sfera e sopra il pavimento dopo molti passi', () => {
    const sim = new SnowSim(260, 11);
    for (let i = 0; i < 600; i++) sim.step(1 / 60, i / 60);
    const s = sim.stats();
    expect(s.maxRadius).toBeLessThanOrEqual(sim.radius * 0.941);
    expect(s.minY).toBeGreaterThanOrEqual(sim.floorY - 0.01);
    expect(Number.isFinite(s.meanSpeed)).toBe(true);
    for (const v of sim.positions) expect(Number.isFinite(v)).toBe(true);
    for (const v of sim.velocities) expect(Number.isFinite(v)).toBe(true);
  });

  it('è deterministica con lo stesso seme', () => {
    const a = new SnowSim(150, 99);
    const b = new SnowSim(150, 99);
    const c = new SnowSim(150, 100);
    for (let i = 0; i < 120; i++) {
      a.step(1 / 60, i / 60);
      b.step(1 / 60, i / 60);
      c.step(1 / 60, i / 60);
    }
    expect(Array.from(a.positions)).toEqual(Array.from(b.positions));
    expect(Array.from(a.positions)).not.toEqual(Array.from(c.positions));
  });

  it('lo shake dà un impulso, aumenta la velocità media e poi si spegne', () => {
    const sim = new SnowSim(300, 5);
    for (let i = 0; i < 90; i++) sim.step(1 / 60, i / 60);
    const before = sim.stats();
    sim.impulse(1);
    const justAfter = sim.stats();
    expect(sim.energy).toBeGreaterThan(0.9);
    expect(justAfter.meanSpeed).toBeGreaterThan(before.meanSpeed * 1.5);
    for (let i = 0; i < 120; i++) sim.step(1 / 60, 2 + i / 60);
    const later = sim.stats();
    expect(sim.energy).toBeLessThan(0.05);
    expect(later.maxRadius).toBeLessThanOrEqual(sim.radius * 0.941);
    expect(later.meanSpeed).toBeLessThan(justAfter.meanSpeed);
  });

  it('con energia alta fa ripartire la neve dal fondo invece di teletrasportarla', () => {
    const sim = new SnowSim(120, 3);
    for (let i = 0; i < 60; i++) sim.step(1 / 60, i / 60);
    sim.impulse(1.2);
    let relaunched = 0;
    for (let i = 0; i < 40; i++) {
      const before = Float32Array.from(sim.positions);
      sim.step(1 / 60, 1 + i / 60);
      // Qualche particella vicina al fondo guadagna velocità positiva (rilancio).
      for (let p = 0; p < sim.count; p++) {
        const y0 = before[p * 3 + 1]!;
        if (y0 < sim.floorY + 0.1 && sim.velocities[p * 3 + 1]! > 0.5) relaunched++;
      }
    }
    expect(relaunched).toBeGreaterThan(0);
    expect(sim.stats().minY).toBeGreaterThanOrEqual(sim.floorY - 0.01);
  });

  it('dt nullo o negativo non muove nulla', () => {
    const sim = new SnowSim(40, 1);
    const copy = Float32Array.from(sim.positions);
    sim.step(0, 0.2);
    sim.step(-1, 0.3);
    expect(Array.from(sim.positions)).toEqual(Array.from(copy));
  });
});
