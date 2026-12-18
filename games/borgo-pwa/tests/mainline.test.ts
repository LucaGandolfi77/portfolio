import { describe, expect, it } from 'vitest';
import FIDENZA from '../src/data/fidenza.json';
import {
  besideDoors, carPose, platformSpot, CONSISTS, crossingClosed, departures, LEVEL_CROSSING, MAINLINE_CYCLE, mainlineStates,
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
      for (let s = 0; s <= track.length; s += 10) {
        const p = trackPoint(track, s);
        expect(nearestRail(p.x, p.z)).toBeLessThan(0.6);
      }
      const platform = projectOnTrack(track, track.platform.centre);
      expect(platform.distance).toBeGreaterThan(2);
      expect(platform.distance).toBeLessThan(15);
    }
  });

  it('stops every train at Fidenza and keeps the timetable inside one cycle', () => {
    for (const svc of SERVICES) {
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
      const other = TRACKS[id === 'A' ? 'B' : 'A'];
      for (const along of [-6, 0, 6]) {
        const spot = platformSpot(track, along);
        const own = projectOnTrack(track, spot);
        expect(own.distance).toBeGreaterThan(2.5);
        expect(own.distance).toBeLessThan(4.6);
        expect(own.side).toBe(projectOnTrack(track, track.platform.centre).side);
        expect(projectOnTrack(other, spot).distance).toBeGreaterThan(3);
      }
    }
  });

  it('closes the level crossing only around passing trains', () => {
    let closed = 0;
    for (let t = 0; t < MAINLINE_CYCLE; t += 1) if (crossingClosed(t)) closed++;
    expect(closed).toBeGreaterThan(20);
    expect(closed).toBeLessThan(MAINLINE_CYCLE * 0.6);
    expect(nearestRail(LEVEL_CROSSING.x, LEVEL_CROSSING.z)).toBeLessThan(8);
  });
});
