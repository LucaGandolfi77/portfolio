import { describe, expect, it } from 'vitest';
import { announcement, bikesAtRack, buyTicket, crowdSize, inspect, readRail, rushLevel, TICKET_MACHINE } from '../src/game/station';
import { boardDepartures, projectOnTrack, SERVICES, TRACKS, type Departure } from '../src/game/mainline';
import { buildCityColliders, CollisionWorld } from '../src/data/colliders';
import { readLife } from '../src/game/life';
import { bikeRackSpots } from '../src/world/StationLife';

describe('stazione all’ora dei pendolari', () => {
  it('fills the platforms around 7:00 and 18:00', () => {
    expect(rushLevel(7.4)).toBe(1);
    expect(rushLevel(18.1)).toBe(1);
    expect(rushLevel(12)).toBeLessThan(0.3);
    expect(rushLevel(2)).toBe(0);
    expect(crowdSize(1, false)).toBeGreaterThan(crowdSize(rushLevel(12), false));
    expect(crowdSize(1, true)).toBeLessThan(crowdSize(1, false));
    expect(bikesAtRack(12, 12)).toBe(12);
    expect(bikesAtRack(23, 12)).toBeLessThanOrEqual(2);
  });

  it('sells a stamped ticket that the inspector punches; without one, a symbolic fine', () => {
    const rail = readRail(null);
    expect(rail).toEqual({ ticket: false, fines: 0, rides: 0 });
    const fine = inspect(rail, 'it');
    expect(fine.fined).toBe(true);
    expect(fine.lines[0]).toMatch(/Controllore/);
    expect(buyTicket(rail, 'it')).toMatch(/convalidato/);
    expect(buyTicket(rail, 'it')).toMatch(/già/);
    const ok = inspect(rail, 'it');
    expect(ok.fined).toBe(false);
    expect(rail).toEqual({ ticket: false, fines: 1, rides: 2 });
    // Saved with the game.
    expect(readLife({ rail: { ticket: true, fines: 3, rides: 'x' } } as never).rail).toEqual({ ticket: true, fines: 3, rides: 0 });
  });

  it('reads the real board aloud, Salsomaggiore from platform 4 and the fog delay included', () => {
    const salso: Departure = { service: SERVICES.find(s => s.id === 'salso')!, arrivesIn: -20, departsIn: 40, status: 'boarding' };
    expect(announcement(salso, 'it')).toBe('Regionale R 6031 per Salsomaggiore Terme, in partenza dal binario 4.');
    const av: Departure = { service: SERVICES.find(s => s.id === 'av-east')!, arrivesIn: 60, departsIn: 120, status: 'arriving' };
    expect(announcement(av, 'it', true)).toMatch(/binario 2, con un ritardo previsto di 10 minuti per nebbia/);
    expect(announcement(av, 'en')).toMatch(/platform 2/);
    for (const d of boardDepartures(100, 3)) expect(announcement(d, 'it').length).toBeGreaterThan(20);
  });

  it('puts the ticket machine on platform 2, on free ground off the track', () => {
    const world = new CollisionWorld(buildCityColliders());
    expect(world.isFree(TICKET_MACHINE.x, TICKET_MACHINE.z, 0.45)).toBe(true);
    const at = projectOnTrack(TRACKS.A, TICKET_MACHINE);
    expect(at.distance).toBeGreaterThan(5);
    expect(Math.abs(at.s - projectOnTrack(TRACKS.A, TRACKS.A.platform.centre).s)).toBeLessThan(TRACKS.A.platform.half);
  });

  it('parks the bikes on free ground in front of the station', () => {
    const spots = bikeRackSpots(new CollisionWorld(buildCityColliders()));
    expect(spots.length).toBeGreaterThanOrEqual(8);
    for (const p of spots) expect(Math.hypot(p.x - 175, p.z + 96)).toBeLessThan(60);
  });
});

import { it as itAlso } from 'vitest';
itAlso('keeps the station scenes clear of the ticket machine', async () => {
  const { districtSites } = await import('../src/world/DistrictScenes');
  const sites = districtSites(new CollisionWorld(buildCityColliders()));
  for (const s of sites) expect(Math.hypot(s.x - TICKET_MACHINE.x, s.z - TICKET_MACHINE.z)).toBeGreaterThan(2.7);
});
