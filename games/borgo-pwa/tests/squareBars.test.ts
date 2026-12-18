import { describe, expect, it } from 'vitest';
import { FIDENZA } from '../src/data/fidenza';
import { INTERIORS } from '../src/data/interiors';
import { OBELISK, DISCOVERIES } from '../src/data/town';
import { SQUARE_BARS, squareBarDoor } from '../src/data/squareBars';
import { STAMPS } from '../src/data/stamps';
import { places, profiles } from '../src/simulation/Residents';
import { barStaff } from '../src/game/townMemory';
import { BAR_DEHORS } from '../src/world/models';

type Pt = { x: number; z: number };
const polygons = FIDENZA.buildings.map(b => {
  const pts: Pt[] = [];
  for (let i = 0; i < b.poly.length; i += 2) pts.push({ x: b.poly[i], z: b.poly[i + 1] });
  return pts;
});
const inside = (p: Pt, poly: Pt[]) => {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++)
    if ((poly[i].z > p.z) !== (poly[j].z > p.z) &&
      p.x < ((poly[j].x - poly[i].x) * (p.z - poly[i].z)) / (poly[j].z - poly[i].z) + poly[i].x) c = !c;
  return c;
};
const edgeDistance = (p: Pt, poly: Pt[]) => Math.min(...poly.map((a, i) => {
  const b = poly[(i + 1) % poly.length];
  const dx = b.x - a.x, dz = b.z - a.z;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(p.x - a.x - t * dx, p.z - a.z - t * dz);
}));

describe('bars around Piazza Garibaldi', () => {
  it('includes La Strega and Dolce Vita with unique rooms', () => {
    const names = SQUARE_BARS.map(b => b.name.it);
    expect(names).toEqual(expect.arrayContaining(['La Strega', 'Dolce Vita']));
    expect(new Set(SQUARE_BARS.map(b => b.roomX)).size).toBe(SQUARE_BARS.length);
    for (const bar of SQUARE_BARS) {
      const room = INTERIORS.find(i => i.id === bar.id)!;
      expect(room.isBar, bar.id).toBe(true);
      expect(room.exterior).toEqual(squareBarDoor(bar));
      expect(DISCOVERIES.some(d => d.id === bar.id + '-interno' && d.interior === bar.id), bar.id).toBe(true);
      expect(barStaff[bar.id], bar.id).toBeDefined();
      expect(places[bar.id]?.cafe, bar.id).toBe(true);
      // The residents walk around the centre: only the bars on the square are on their way.
      if (bar.square) expect(profiles.some(p => p.favoriteCafe === bar.id || p.routine.some(r => r.place === bar.id)), bar.id).toBe(true);
    }
  });

  it('puts every door on the square, in front of a façade and not inside a building', () => {
    for (const bar of SQUARE_BARS.filter(b => b.square)) {
      const door = squareBarDoor(bar);
      expect(Math.hypot(door.x - OBELISK.x, door.z - OBELISK.z), bar.id).toBeLessThan(45);
      expect(polygons.some(poly => inside(door, poly)), bar.id + ' inside a building').toBe(false);
      expect(Math.min(...polygons.map(poly => edgeDistance(bar.facade, poly))), bar.id + ' façade on outline').toBeLessThan(0.6);
      // The shop front looks toward the obelisk, not into a wall.
      const toSquare = { x: OBELISK.x - door.x, z: OBELISK.z - door.z };
      expect(bar.front.x * toSquare.x + bar.front.z * toSquare.z, bar.id).toBeGreaterThan(0);
      expect(places[bar.id]).toMatchObject(door);
      expect(BAR_DEHORS.some(spot => spot.id === bar.id), bar.id).toBe(true);
    }
  });

  it('awards a stamp for each bar and one for the whole square', () => {
    for (const bar of SQUARE_BARS) expect(STAMPS.some(s => s.id === 'stamp-' + bar.id), bar.id).toBe(true);
    const lap = STAMPS.find(s => s.id === 'stamp-giro-piazza')!;
    expect(lap.placeIds).toHaveLength(SQUARE_BARS.filter(b => b.square).length + 1);
    expect(lap.placeIds).not.toContain('dolcevita-interno');
  });

  it('puts the Dolce Vita at its real place in Via Galileo Ferraris', () => {
    const bar = SQUARE_BARS.find(b => b.id === 'dolcevita')!;
    const door = squareBarDoor(bar);
    // The OpenStreetMap node of the bar (amenity=bar, "Dolce Vita") is at about (2023, 762).
    expect(Math.hypot(bar.facade.x - 2023, bar.facade.z - 762)).toBeLessThan(8);
    expect(bar.address.it).toContain('Via Galileo Ferraris');
    expect(polygons.some(poly => inside(door, poly)), 'door inside a building').toBe(false);
    expect(Math.min(...polygons.map(poly => edgeDistance(bar.facade, poly))), 'façade on outline').toBeLessThan(0.6);
    expect(places.dolcevita).toMatchObject(door);
    expect(BAR_DEHORS.some(spot => spot.id === bar.id)).toBe(true);
  });
});
