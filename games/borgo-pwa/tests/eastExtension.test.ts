import { describe, expect, it } from 'vitest';
import { MobilityGraph } from '../src/simulation/MobilityGraph';
import { SQUARE_BARS, squareBarDoor } from '../src/data/squareBars';
import { OBELISK } from '../src/data/town';
import { FIDENZA } from '../src/data/fidenza';

// The streets of the east and south extension join the old map: no gap at the former edge.
describe('east and south extension', () => {
  const graph = new MobilityGraph();
  const length = (route: { x: number; z: number }[]) =>
    route.reduce((sum, p, i) => (i ? sum + Math.hypot(p.x - route[i - 1].x, p.z - route[i - 1].z) : 0), 0);

  it('reaches the Dolce Vita in Via Galileo Ferraris by car and on foot from Piazza Garibaldi', () => {
    const door = squareBarDoor(SQUARE_BARS.find(b => b.id === 'dolcevita')!);
    for (const mode of ['car', 'foot'] as const) {
      const route = graph.route(OBELISK, door, mode);
      expect(route.length, mode).toBeGreaterThan(1);
      const end = route[route.length - 1];
      expect(Math.hypot(end.x - door.x, end.z - door.z), mode).toBeLessThan(40);
      expect(length(route), mode).toBeLessThan(4000);
    }
  });

  it('reaches Via Coduro towards Casella Vecchia by car', () => {
    const coduro = FIDENZA.roads.filter(r => r.name === 'Via Coduro').flatMap(r => {
      const pts = [];
      for (let i = 0; i < r.pts.length; i += 2) pts.push({ x: r.pts[i], z: r.pts[i + 1] });
      return pts;
    });
    const far = coduro.reduce((a, b) => (b.z > a.z ? b : a));
    const route = graph.route(OBELISK, far, 'car');
    expect(route.length).toBeGreaterThan(1);
    const end = route[route.length - 1];
    expect(Math.hypot(end.x - far.x, end.z - far.z)).toBeLessThan(40);
  });
});

describe('Coduro and Casella', () => {
  it('name the hamlet on the Via Emilia and the farms at the end of Via Coduro', async () => {
    const { districtAt } = await import('../src/world/DistrictManager');
    const { DISCOVERIES } = await import('../src/data/town');
    const { buildCityColliders, CollisionWorld } = await import('../src/data/colliders');
    const world = new CollisionWorld(buildCityColliders());
    const graph = new MobilityGraph();
    for (const id of ['coduro', 'casella']) {
      const place = DISCOVERIES.find(d => d.id === id)!;
      expect(districtAt(place)?.id, id).toBe(id);
      const route = graph.route(OBELISK, place, 'foot');
      const end = route[route.length - 1];
      expect(Math.hypot(end.x - place.x, end.z - place.z), id).toBeLessThan(place.radius);
      expect(world.isFree(end.x, end.z, 0.4), id).toBe(true);
    }
    // The «FIDENZA Coduro via Emilia» bus stops (OpenStreetMap) are in the hamlet.
    expect(districtAt({ x: 1752, z: 721 })?.id).toBe('coduro');
  });
});
