import { describe, expect, it } from 'vitest';
import { terrainHeight } from '../src/render/village';
import { GLOBE_CENTER, GLASS_RADIUS, INNER_RADIUS, SHELF_Y, WORLD_RADIUS } from '../src/render/constants';

describe('villaggio procedurale e costanti della sfera', () => {
  it('la sfera di vetro contiene il mondo e il ripiano di neve', () => {
    expect(GLASS_RADIUS).toBeGreaterThan(INNER_RADIUS);
    expect(INNER_RADIUS).toBeGreaterThan(WORLD_RADIUS);
    // Il bordo del terreno resta dentro la sfera interna.
    const dx = WORLD_RADIUS;
    const dy = SHELF_Y - GLOBE_CENTER.y;
    expect(Math.hypot(dx, dy)).toBeLessThanOrEqual(INNER_RADIUS + 1e-6);
    // Le cime restano sotto il tetto del vetro.
    const peak = SHELF_Y + terrainHeight(-0.33, -0.3);
    expect(peak).toBeLessThan(GLOBE_CENTER.y + INNER_RADIUS - 0.2);
  });

  it('le montagne sono più alte del ripiano e il lago è una conca', () => {
    const peak = terrainHeight(-0.33, -0.3);
    const second = terrainHeight(0.27, -0.43);
    const flat = terrainHeight(0.14, 0.32);
    const pond = terrainHeight(-0.42, 0.33);
    expect(peak).toBeGreaterThan(0.7);
    expect(second).toBeGreaterThan(0.3);
    expect(second).toBeLessThan(peak);
    expect(flat).toBeGreaterThan(-0.05);
    expect(flat).toBeLessThan(0.08);
    expect(pond).toBeLessThan(flat);
    expect(pond).toBeGreaterThan(-0.06);
  });

  it('il binario corre su una cornice quasi piatta e tutto è finito', () => {
    let maxRing = 0;
    for (let i = 0; i < 64; i++) {
      const a = (i / 64) * Math.PI * 2;
      const h = terrainHeight(Math.cos(a) * 0.85, Math.sin(a) * 0.815);
      expect(Number.isFinite(h)).toBe(true);
      maxRing = Math.max(maxRing, Math.abs(h));
    }
    expect(maxRing).toBeLessThan(0.06);
    // Fuori dal disco il terreno continua in modo finito (bordo).
    expect(Number.isFinite(terrainHeight(1.05, 0))).toBe(true);
    expect(Number.isFinite(terrainHeight(-0.95, 0.95))).toBe(true);
  });

  it('il bordo del ripiano scende verso il vetro', () => {
    const center = terrainHeight(0.0, 0.0);
    const edge = terrainHeight(0.999, 0.0);
    expect(edge).toBeLessThan(center);
  });
});
