import { describe, expect, it } from 'vitest';
import FIDENZA from '../src/data/fidenza.json';
import {
  BEYOND, boardDepartures, besideDoors, carPose, platformSpot, spotBeside, stopsOf, CROSSINGS, CONSISTS, crossingClosed, departures, LEVEL_CROSSING, MAINLINE_CYCLE, mainlineStates,
  onLine, projectOnTrack, serviceAt, SERVICES, trackPoint, trainLength, TRACKS
} from '../src/game/mainline';

const railways = (FIDENZA as { railways: { pts: number[] }[] }).railways;
function nearestRail(x: number, z: number) {
  let best = Infinity;
  for (const r of railways) for (let i = 0; i + 3 < r.pts.length; i += 2) {
    const ax = r.pts[i], az = r.pts[i + 1], bx = r.pts[i + 2], bz = r.pts[i + 3];
    const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2));
    best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
  }
  return best;
}

describe('the main line', () => {
  it('runs on the real railway ways, with both platforms beside their track', () => {
    for (const track of Object.values(TRACKS)) {
      for (const [from, to] of track.osm) {
        for (let s = from; s <= to; s += 10) {
          const p = trackPoint(track, s);
          expect(nearestRail(p.x, p.z)).toBeLessThan(0.6);
        }
      }
      for (const stop of stopsOf(track)) {
        const platform = projectOnTrack(track, stop.centre);
        expect(platform.distance).toBeGreaterThan(2);
        expect(platform.distance).toBeLessThan(15);
      }
    }
  });

  it('runs every line on past the mapped town, so trains come and go out of sight', () => {
    const b = (FIDENZA as unknown as { meta: { bounds: { minX: number; maxX: number; minZ: number; maxZ: number } } }).meta.bounds;
    for (const track of Object.values(TRACKS)) {
      const ends = track.id === 'C' ? [track.pts[track.pts.length - 1]] : [track.pts[0], track.pts[track.pts.length - 1]];
      for (const e of ends) {
        const outside = e.x < b.minX - 60 || e.x > b.maxX + 60 || e.z < b.minZ - 60 || e.z > b.maxZ + 60;
        expect(outside, `${track.id} end ${e.x},${e.z}`).toBe(true);
      }
    }
    // Both running tracks follow the OSM ways all the way to the east edge of the map.
    for (const track of [TRACKS.A, TRACKS.B]) expect(trackPoint(track, track.osm[track.osm.length - 1][1]).x).toBeGreaterThan(b.maxX);
    // Track A leaves its own way for the line to Parma, never the branch to Fornovo (OSM way 981034680).
    const fornovo = (FIDENZA as unknown as { railways: { id: string; pts: number[] }[] }).railways.filter(r => r.id === '981034680');
    const offFornovo = (x: number, z: number) => Math.min(...fornovo.flatMap(r => {
      const d: number[] = [];
      for (let i = 2; i < r.pts.length; i += 2) {
        const ax = r.pts[i - 2], az = r.pts[i - 1], dx = r.pts[i] - ax, dz = r.pts[i + 1] - az;
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
        d.push(Math.hypot(x - ax - t * dx, z - az - t * dz));
      }
      return d;
    }));
    for (const track of [TRACKS.A, TRACKS.B]) {
      for (let s = 0; s < track.length; s += 20) {
        const p = trackPoint(track, s);
        if (p.x > 2200 && p.x < b.maxX) expect(offFornovo(p.x, p.z), `${track.id} at ${Math.round(p.x)}`).toBeGreaterThan(15);
      }
    }
  });

  it('stops every train at Fidenza and keeps the timetable inside one cycle', () => {
    for (const svc of SERVICES.filter(s => s.track !== 'C')) {
      const states = Array.from({ length: MAINLINE_CYCLE * 2 }, (_, i) => serviceAt(svc, svc.start + i / 2));
      const dwell = states.filter(s => s.phase === 'dwell');
      expect(dwell.length).toBeGreaterThan(CONSISTS[svc.kind].dwell * 2 - 2);
      expect(states[0].runTime).toBeLessThan(MAINLINE_CYCLE - 20);
      // Never moves backwards, never faster than its cruise speed.
      for (let i = 1; i < states.length; i++) {
        if (!onLine(states[i]) || !onLine(states[i - 1])) continue;
        expect(states[i].u).toBeGreaterThanOrEqual(states[i - 1].u - 1e-6);
        expect(states[i].u - states[i - 1].u).toBeLessThanOrEqual(CONSISTS[svc.kind].cruise / 2 + 0.01);
      }
      // At the platform the whole train is alongside it.
      const at = dwell[0], track = TRACKS[svc.track];
      const centre = projectOnTrack(track, track.platform.centre).s;
      expect(Math.abs(at.s - centre)).toBeLessThan(1);
      expect(trainLength(svc.kind) / 2).toBeLessThanOrEqual(track.platform.half);
    }
  });

  it('never puts two trains on the same track at once', () => {
    for (let t = 0; t < MAINLINE_CYCLE * 2; t += 0.5) {
      const states = mainlineStates(t).filter(onLine);
      for (const a of states) for (const b of states) {
        if (a === b || a.service.track !== b.service.track) continue;
        const gap = Math.abs(a.s - b.s) - (trainLength(a.service.kind) + trainLength(b.service.kind)) / 2;
        expect(gap).toBeGreaterThan(150);
      }
    }
  });

  it('lays the cars one behind the other along the track', () => {
    const svc = SERVICES.find(s => s.kind === 'highspeed')!;
    const state = mainlineStates(svc.start + 60).find(s => s.service === svc)!;
    const c = CONSISTS.highspeed;
    for (let i = 1; i < c.cars; i++) {
      const a = carPose(state, i - 1), b = carPose(state, i);
      expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(c.carLength - 0.5);
      expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeLessThan(c.carLength + c.gap + 0.5);
    }
  });

  it('lists the next departures and lets a walker board only from the platform side', () => {
    const list = departures(0, 4);
    expect(list).toHaveLength(4);
    for (let i = 1; i < list.length; i++) expect(list[i].departsIn).toBeGreaterThanOrEqual(list[i - 1].departsIn);
    const svc = SERVICES[0];
    let t = svc.start;
    while (serviceAt(svc, t).phase !== 'dwell') t += 0.5;
    const state = serviceAt(svc, t + 1);
    const track = TRACKS[svc.track];
    const side = projectOnTrack(track, track.platform.centre).side;
    const p = trackPoint(track, state.s);
    let nx = -Math.cos(p.heading), nz = Math.sin(p.heading);
    if (projectOnTrack(track, { x: p.x + nx * 3, z: p.z + nz * 3 }).side !== side) { nx = -nx; nz = -nz; }
    const near = { x: p.x + nx * 2.8, z: p.z + nz * 2.8 };
    const wrong = { x: p.x - nx * 2.8, z: p.z - nz * 2.8 };
    expect(projectOnTrack(track, near).side).toBe(side);
    expect(besideDoors(state, near)).toBe(true);
    expect(besideDoors(state, wrong)).toBe(false);
    expect(besideDoors(serviceAt(svc, svc.start + 5), near)).toBe(false);
  });

  it('puts the platform spot (arrival and fast travel) on the platform, clear of both tracks', () => {
    for (const [id, track] of Object.entries(TRACKS)) {
      const other = TRACKS[id === 'B' ? 'A' : 'B'];
      for (const along of [-45, -6, 0, 6]) {
        const spot = platformSpot(track, along);
        const own = projectOnTrack(track, spot);
        expect(own.distance).toBeGreaterThan(2.5);
        expect(own.distance).toBeLessThan(4.6);
        expect(own.side).toBe(projectOnTrack(track, track.platform.centre).side);
        expect(projectOnTrack(other, spot).distance).toBeGreaterThan(3);
      }
    }
  });

  it('runs the Salsomaggiore railcar in, to the bay, and back out, calling at the halt both ways', () => {
    const svc = SERVICES.find(s => s.track === 'C')!, track = TRACKS.C, cycle = svc.cycle!;
    const states = Array.from({ length: cycle * 2 }, (_, i) => serviceAt(svc, svc.start + i / 2));
    expect(states[0].runTime).toBeLessThan(cycle - 30);
    const stops: string[] = [];
    for (const st of states) {
      if (st.phase === 'dwell' && st.at && stops[stops.length - 1] !== st.at.name.it + st.at.number) stops.push(st.at.name.it + st.at.number);
      if (!onLine(st)) continue;
      expect(st.s).toBeGreaterThan(trainLength('railcar') / 2);
      expect(st.s).toBeLessThanOrEqual(track.length);
      expect(st.speed).toBeLessThanOrEqual(CONSISTS.railcar.cruise + 1e-6);
    }
    expect(stops).toEqual(['Fidenza Ovest0', 'Fidenza4', 'Fidenza Ovest0']);
    // Moves smoothly: never jumps more than its cruise speed allows in half a second.
    for (let i = 1; i < states.length; i++) {
      if (!onLine(states[i]) || !onLine(states[i - 1])) continue;
      expect(Math.abs(states[i].s - states[i - 1].s)).toBeLessThanOrEqual(CONSISTS.railcar.cruise / 2 + 0.01);
    }
    // In the bay the whole railcar stays clear of Via Marconi, and the doors open on the bay platform.
    const bay = states.find(s => s.phase === 'dwell' && s.at === track.platform)!;
    const marconi = projectOnTrack(track, LEVEL_CROSSING).s;
    expect(bay.s + trainLength('railcar') / 2).toBeLessThan(marconi - 6);
    const spot = spotBeside(track, bay.s, 2.8);
    expect(besideDoors({ ...bay, nextIn: 20 }, spot)).toBe(true);
    // At the halt too.
    const halt = states.find(s => s.phase === 'dwell' && s.at === track.halt)!;
    expect(besideDoors({ ...halt, nextIn: 10 }, spotBeside(track, halt.s, 2.8))).toBe(true);
    // The departure board lists it, from platform 4.
    const board = departures(svc.start, 8).filter(d => d.service === svc);
    expect(board.length).toBeGreaterThan(0);
  });

  it('fades a ride out where the mapped town ends, and always lists the Salsomaggiore railcar', () => {
    const b = (FIDENZA as unknown as { meta: { bounds: { minX: number; maxX: number; minZ: number; maxZ: number } } }).meta.bounds;
    for (const svc of SERVICES) {
      let found = false;
      for (let t = svc.start; t < svc.start + (svc.cycle ?? MAINLINE_CYCLE); t += 0.25) {
        const st = serviceAt(svc, t);
        if (!onLine(st) || st.toExit > BEYOND + 170) continue;
        const p = trackPoint(TRACKS[svc.track], st.s);
        expect(p.x > b.minX - 80 && p.x < b.maxX + 80 && p.z > b.minZ - 80 && p.z < b.maxZ + 80, svc.id).toBe(true);
        found = true;
        break;
      }
      expect(found, svc.id).toBe(true);
    }
    for (let t = 0; t < 600; t += 7) expect(boardDepartures(t, 5).some(d => d.service.track === 'C')).toBe(true);
  });

  it('closes the crossings on the branch when the railcar passes, and only then', () => {
    for (const c of CROSSINGS.filter(c => c.id !== 'marconi' && c.id !== 'tangenziale')) {
      let closed = 0;
      for (let t = 0; t < 600; t += 1) if (crossingClosed(t, c.at)) closed++;
      expect(closed, c.id).toBeGreaterThan(8);
      expect(closed, c.id).toBeLessThan(120);
      expect(projectOnTrack(TRACKS.C, c.at).distance, c.id).toBeLessThan(8);
    }
  });

  it('closes the Tangenziale crossing east of the station while a main-line train passes', () => {
    const bridge = CROSSINGS.find(c => c.id === 'tangenziale')!;
    expect(Math.min(projectOnTrack(TRACKS.A, bridge.at).distance, projectOnTrack(TRACKS.B, bridge.at).distance)).toBeLessThan(12);
    let closed = 0;
    for (let t = 0; t < MAINLINE_CYCLE; t += 1) if (crossingClosed(t, bridge.at)) closed++;
    expect(closed).toBeGreaterThan(10);
    expect(closed).toBeLessThan(MAINLINE_CYCLE * 0.5);
  });

  it('closes the level crossing only around passing trains', () => {
    let closed = 0;
    for (let t = 0; t < MAINLINE_CYCLE; t += 1) if (crossingClosed(t)) closed++;
    expect(closed).toBeGreaterThan(20);
    expect(closed).toBeLessThan(MAINLINE_CYCLE * 0.6);
    expect(nearestRail(LEVEL_CROSSING.x, LEVEL_CROSSING.z)).toBeLessThan(8);
  });
});
