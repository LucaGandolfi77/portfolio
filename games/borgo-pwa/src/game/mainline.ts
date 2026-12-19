/**
 * The main line through Fidenza station: two running tracks taken from the OpenStreetMap
 * railway ways, a repeating timetable of regional and high-speed trains, and the pure
 * kinematics that place every train on its track at any moment (cruise, brake, dwell at the
 * platform, accelerate away). Everything is a pure function of the elapsed play time, so
 * the 3D trains, the map, the departure board and the ride all agree.
 */
import type { Language } from '../data/types';

export interface RailPoint { x: number; z: number }
export type TrackId = 'A' | 'B' | 'C';
export type TrainKind = 'regional' | 'highspeed' | 'railcar';
export type ServicePhase = 'away' | 'arriving' | 'dwell' | 'departing';

/**
 * Running track beside the station building (platform 2; platform 1 is the old shuttle's). West → east.
 * In OpenStreetMap its way (1045531428) leads on to the Fornovo line, but its trains go to Parma and
 * Bologna: a long crossover (not an OSM way) takes it onto the main line towards Parma (323269012),
 * which it follows up to the east edge of the map.
 */
const TRACK_A_PTS: RailPoint[][] = [
  [
    { x: -872.6, z: -520.4 }, { x: -800.9, z: -494.2 }, { x: -448.1, z: -365.3 }, { x: -20.2, z: -214.6 },
    { x: 47.4, z: -189.4 }, { x: 80.2, z: -172.8 }, { x: 174.2, z: -138.3 }, { x: 484.9, z: -25.1 },
    { x: 947.5, z: 153.7 }, { x: 1173.2, z: 237.6 }, { x: 1479.3, z: 346.5 }, { x: 1750, z: 448.9 }
  ],
  [
    { x: 1902.1, z: 497.4 }, { x: 2050, z: 551.2 }, { x: 2219.3, z: 613.9 }, { x: 2415.4, z: 691.3 },
    { x: 2520, z: 738.3 }
  ]
];
/**
 * Outer running track, beside the island platform 3. West → east. East of the station it follows
 * OSM ways 981034677, 981034678 and the main line on to Parma (377805315) up to the east edge.
 */
const TRACK_B_PTS: RailPoint[] = [
  { x: -870.9, z: -523.7 }, { x: -797.2, z: -496.8 }, { x: -259.8, z: -301.8 }, { x: -5.8, z: -217.1 },
  { x: 71.1, z: -189.5 }, { x: 88.2, z: -183.4 }, { x: 178.7, z: -151.4 }, { x: 489.6, z: -37.5 },
  { x: 645.9, z: 22.4 }, { x: 724, z: 55.1 }, { x: 769.1, z: 74 }, { x: 840.9, z: 102.7 },
  { x: 956.5, z: 145.3 }, { x: 1001.8, z: 161.9 }, { x: 1680.9, z: 409.8 }, { x: 1822.2, z: 462.1 },
  { x: 1846, z: 471 }, { x: 2335.8, z: 652.3 }, { x: 2520, z: 734.8 }
];

/** The Salsomaggiore branch: a bay track at the west end of platform 2, then south-west over the OSM way. */
const TRACK_C_PTS: RailPoint[] = [
  { x: 130.8, z: -149.6 }, { x: -151.8, z: -252.8 }, { x: -182.8, z: -267.5 }, { x: -241.8, z: -288.4 },
  { x: -309.5, z: -312.8 }, { x: -365.8, z: -330.7 }, { x: -438.9, z: -350.5 }, { x: -482.8, z: -357.2 },
  { x: -547.1, z: -360.1 }, { x: -621.2, z: -350.5 }, { x: -679.9, z: -335.9 }, { x: -736.2, z: -314.6 },
  { x: -766.9, z: -298 }, { x: -787.1, z: -286.5 }, { x: -820.9, z: -264.7 }, { x: -859.4, z: -234.2 },
  { x: -922.6, z: -165.5 }, { x: -951.3, z: -123.4 }, { x: -980.5, z: -68.5 }, { x: -1044.9, z: 96.5 },
  { x: -1048.8, z: 107.5 }, { x: -1118.8, z: 305.5 }, { x: -1255, z: 645.6 }, { x: -1415.5, z: 1071 },
  { x: -1425.8, z: 1096.7 }, { x: -1488.6, z: 1271.7 }
];

export interface Stop {
  /** Platform number at Fidenza; a halt has none. */
  number: number;
  name: { it: string; en: string };
  centre: RailPoint;
  half: number;
}

export interface Track {
  id: TrackId;
  pts: RailPoint[];
  /** Cumulative length at each point. */
  cum: number[];
  length: number;
  /** The platform at Fidenza. */
  platform: Stop;
  /** A wayside halt further down the line (Salsomaggiore branch only). */
  halt?: Stop;
  /** The stretches [from, to] that follow the OpenStreetMap ways; the rest is drawn by the game. */
  osm: [number, number][];
  /** Pieces of the track that are not OSM ways (they need their own bed and rails). */
  extra: RailPoint[][];
}

/** How far each line runs on past the mapped town, so trains appear and vanish out of sight. */
export const BEYOND = 700;

function stretch(a: RailPoint, b: RailPoint, by: number): RailPoint {
  const l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
  return { x: b.x + (b.x - a.x) / l * by, z: b.z + (b.z - a.z) / l * by };
}

function lengthOf(pts: RailPoint[]): number {
  let l = 0;
  for (let i = 1; i < pts.length; i++) l += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
  return l;
}

/**
 * Build a track from its OSM polylines: consecutive pieces are joined by a straight link (not on
 * OSM), and straight runs are added past both ends. `west`/`east`: metres added before the first
 * and after the last point.
 */
function makeTrack(id: TrackId, osm: RailPoint[] | RailPoint[][], platform: Stop, opts: { west: number; east: number; halt?: Stop }): Track {
  const pieces = (Array.isArray(osm[0]) ? osm : [osm]) as RailPoint[][];
  const body = pieces.flat();
  const pts = [...body];
  const extra: RailPoint[][] = [];
  if (opts.west > 0) { const w = stretch(body[1], body[0], opts.west); pts.unshift(w); extra.push([w, body[0]]); }
  for (let i = 1; i < pieces.length; i++) extra.push([pieces[i - 1][pieces[i - 1].length - 1], pieces[i][0]]);
  if (opts.east > 0) { const e = stretch(body[body.length - 2], body[body.length - 1], opts.east); pts.push(e); extra.push([body[body.length - 1], e]); }
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z));
  const ranges: [number, number][] = [];
  let at = opts.west;
  pieces.forEach((piece, i) => {
    if (i > 0) { const a = pieces[i - 1][pieces[i - 1].length - 1], b = piece[0]; at += Math.hypot(b.x - a.x, b.z - a.z); }
    ranges.push([at, at + lengthOf(piece)]);
    at += lengthOf(piece);
  });
  return { id, pts, cum, length: cum[cum.length - 1], platform, halt: opts.halt, osm: ranges, extra };
}

const stop = (number: number, it: string, en: string, centre: RailPoint, half: number): Stop => ({ number, name: { it, en }, centre, half });

export const TRACKS: Record<TrackId, Track> = {
  A: makeTrack('A', TRACK_A_PTS, stop(2, 'Fidenza', 'Fidenza', { x: 208, z: -122.5 }, 80), { west: BEYOND, east: BEYOND }),
  B: makeTrack('B', TRACK_B_PTS, stop(3, 'Fidenza', 'Fidenza', { x: 188, z: -143.5 }, 80),
    { west: BEYOND, east: BEYOND }),
  // A short bay platform on the north side of the buffer stop, and a halt near Via Luigi Illica.
  C: makeTrack('C', TRACK_C_PTS, stop(4, 'Fidenza', 'Fidenza', { x: 118.2, z: -150.6 }, 15), {
    west: 0, east: BEYOND,
    halt: stop(0, 'Fidenza Ovest', 'Fidenza West', { x: -951.2, z: -129.8 }, 18)
  })
};

/** Fidenza's platform and the halt (if any), as stops along the track. */
export function stopsOf(track: Track): Stop[] {
  return track.halt ? [track.platform, track.halt] : [track.platform];
}

/** The stop nearest to `s` along a track, and which side of the rail it lies on. */
export function stopNear(track: Track, s: number): { stop: Stop; s: number; side: number } {
  let best = { stop: track.platform, s: 0, side: 1, d: Infinity };
  for (const st of stopsOf(track)) {
    const at = projectOnTrack(track, st.centre);
    if (Math.abs(at.s - s) < best.d) best = { stop: st, s: at.s, side: at.side, d: Math.abs(at.s - s) };
  }
  return best;
}

/** A spot `off` metres from the rail, beside track distance `s`, on the side of the nearest stop. */
export function spotBeside(track: Track, s: number, off = 3.6): RailPoint {
  const side = stopNear(track, s).side, p = trackPoint(track, s);
  return { x: p.x + Math.cos(p.heading) * side * off, z: p.z - Math.sin(p.heading) * side * off };
}

/** Point and heading on a track at distance `s` from its western end (clamped). */
export function trackPoint(track: Track, s: number): { x: number; z: number; heading: number } {
  const d = Math.max(0, Math.min(track.length, s));
  let i = 1;
  while (i < track.cum.length - 1 && track.cum[i] < d) i++;
  const a = track.pts[i - 1], b = track.pts[i];
  const seg = track.cum[i] - track.cum[i - 1] || 1;
  const t = (d - track.cum[i - 1]) / seg;
  return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, heading: Math.atan2(b.x - a.x, b.z - a.z) };
}

/** Distance along the track of the point nearest to `p`, and how far `p` is from the rail. */
export function projectOnTrack(track: Track, p: RailPoint): { s: number; distance: number; side: number } {
  let best = { s: 0, distance: Infinity, side: 0 };
  for (let i = 1; i < track.pts.length; i++) {
    const a = track.pts[i - 1], b = track.pts[i];
    const dx = b.x - a.x, dz = b.z - a.z, len2 = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / len2));
    const x = a.x + dx * t, z = a.z + dz * t, distance = Math.hypot(p.x - x, p.z - z);
    if (distance < best.distance) {
      // side > 0: to the right of the west→east direction.
      const cross = dx * (p.z - a.z) - dz * (p.x - a.x);
      best = { s: track.cum[i - 1] + t * Math.sqrt(len2), distance, side: cross > 0 ? -1 : 1 };
    }
  }
  return best;
}

/** A spot on a track's platform, `along` metres from its centre and `off` metres from the rail. */
export function platformSpot(track: Track, along = 0, off = 3.6): RailPoint {
  // side > 0 is to the right of the direction of increasing s: (cos h, -sin h).
  return spotBeside(track, projectOnTrack(track, track.platform.centre).s + along, off);
}

export interface Consist { cars: number; carLength: number; gap: number; width: number; cruise: number; accel: number; decel: number; dwell: number }

export const CONSISTS: Record<TrainKind, Consist> = {
  // A four-car electric regional: 22 m/s ≈ 80 km/h through the station area.
  regional: { cars: 4, carLength: 17.2, gap: 0.8, width: 2.9, cruise: 25, accel: 0.7, decel: 0.8, dwell: 30 },
  // A six-car high-speed set: 42 m/s ≈ 150 km/h, quicker to brake and to pick up speed.
  highspeed: { cars: 6, carLength: 25, gap: 0.6, width: 2.95, cruise: 42, accel: 0.8, decel: 1, dwell: 24 },
  // A two-car branch-line railcar: short enough for the bay platform, 25 m/s ≈ 90 km/h.
  railcar: { cars: 2, carLength: 13.2, gap: 0.6, width: 2.85, cruise: 25, accel: 0.8, decel: 0.9, dwell: 60 }
};

export function trainLength(kind: TrainKind): number {
  const c = CONSISTS[kind];
  return c.cars * c.carLength + (c.cars - 1) * c.gap;
}

export interface Service {
  id: string;
  kind: TrainKind;
  track: TrackId;
  /** true: runs east → west (from the end of the track towards its start). */
  westbound: boolean;
  /** Seconds into the timetable cycle when the train appears at the far end of the line. */
  start: number;
  /** Seconds before the timetable repeats (default MAINLINE_CYCLE). */
  cycle?: number;
  number: string;
  from: { it: string; en: string };
  to: { it: string; en: string };
}

/** The whole timetable repeats every five minutes of play. */
export const MAINLINE_CYCLE = 300;

export const SERVICES: Service[] = [
  { id: 'r-east', kind: 'regional', track: 'A', westbound: false, start: 0, number: 'R 2271',
    from: { it: 'Piacenza', en: 'Piacenza' }, to: { it: 'Parma', en: 'Parma' } },
  { id: 'av-west', kind: 'highspeed', track: 'B', westbound: true, start: 40, number: 'AV 9518',
    from: { it: 'Bologna', en: 'Bologna' }, to: { it: 'Milano Centrale', en: 'Milano Centrale' } },
  { id: 'r-west', kind: 'regional', track: 'B', westbound: true, start: 150, number: 'R 2274',
    from: { it: 'Parma', en: 'Parma' }, to: { it: 'Piacenza', en: 'Piacenza' } },
  { id: 'av-east', kind: 'highspeed', track: 'A', westbound: false, start: 185, number: 'AV 9523',
    from: { it: 'Milano Centrale', en: 'Milano Centrale' }, to: { it: 'Bologna · Roma', en: 'Bologna · Rome' } },
  // One railcar shuttles on the single-track branch: in from Salsomaggiore, a rest in the bay, back out.
  { id: 'salso', kind: 'railcar', track: 'C', westbound: false, start: 20, cycle: 600, number: 'R 6031',
    from: { it: 'Salsomaggiore Terme', en: 'Salsomaggiore Terme' }, to: { it: 'Salsomaggiore Terme', en: 'Salsomaggiore Terme' } }
];

export const cycleOf = (svc: Service): number => svc.cycle ?? MAINLINE_CYCLE;

export function service(id: string): Service | undefined {
  return SERVICES.find(s => s.id === id);
}

/** Travel distance (from the entry end) where the centre of the train stops at the platform. */
export function stopDistance(svc: Service): number {
  const track = TRACKS[svc.track];
  const s = projectOnTrack(track, track.platform.centre).s;
  return svc.westbound ? track.length - s : s;
}

interface Profile {
  /** Seconds: arrival at the platform, departure, end of the run. */
  arrive: number; depart: number; end: number;
  stop: number; length: number; entrySpeed: number; cruiseAt: number;
  accelEnd: number; accelDistance: number;
}

const profiles = new Map<string, Profile>();

function profile(svc: Service): Profile {
  const cached = profiles.get(svc.id);
  if (cached) return cached;
  const c = CONSISTS[svc.kind], length = TRACKS[svc.track].length, stop = stopDistance(svc);
  const brake = c.cruise * c.cruise / (2 * c.decel);
  // A train that enters closer to the platform than its braking distance is already slowing.
  const entrySpeed = stop >= brake ? c.cruise : Math.sqrt(2 * c.decel * stop);
  const cruiseAt = stop >= brake ? (stop - brake) / c.cruise : 0;
  const arrive = cruiseAt + entrySpeed / c.decel;
  const depart = arrive + c.dwell;
  const rest = length - stop, accelDistance = Math.min(rest, c.cruise * c.cruise / (2 * c.accel));
  const accelTime = Math.sqrt(2 * accelDistance / c.accel);
  const end = depart + accelTime + (rest - accelDistance) / c.cruise;
  const p = { arrive, depart, end, stop, length, entrySpeed, cruiseAt, accelEnd: depart + accelTime, accelDistance };
  profiles.set(svc.id, p);
  return p;
}

export interface ServiceState {
  service: Service;
  phase: ServicePhase;
  /** Travel distance of the train centre from the entry end. */
  u: number;
  /** Distance of the train centre from the western end of its track. */
  s: number;
  speed: number;
  /** Seconds to the next arrival (away/arriving) or departure (dwell); time since departure otherwise. */
  nextIn: number;
  /** Seconds into this run (0 when the train appears). */
  local: number;
  runTime: number;
  /** +1 while moving towards larger s, -1 towards smaller s. */
  dir: number;
  /** Distance left before the train runs off the line (Infinity when it will stop first). */
  toExit: number;
  /** The stop it is standing at, while in the dwell phase. */
  at?: Stop;
}

/** Where a service is at play time `t`. */
export function serviceAt(svc: Service, t: number): ServiceState {
  if (svc.track === 'C') return branchAt(svc, t);
  const p = profile(svc), c = CONSISTS[svc.kind];
  const local = ((t - svc.start) % MAINLINE_CYCLE + MAINLINE_CYCLE) % MAINLINE_CYCLE;
  let u: number, speed: number, phase: ServicePhase, nextIn: number;
  if (local >= p.end) {
    phase = 'away'; u = p.length; speed = 0; nextIn = MAINLINE_CYCLE - local + p.arrive;
  } else if (local < p.cruiseAt) {
    phase = 'arriving'; u = c.cruise * local; speed = c.cruise; nextIn = p.arrive - local;
  } else if (local < p.arrive) {
    const b = local - p.cruiseAt, brakeFrom = c.cruise * p.cruiseAt;
    speed = Math.max(0, p.entrySpeed - c.decel * b);
    u = brakeFrom + p.entrySpeed * b - c.decel * b * b / 2;
    phase = 'arriving'; nextIn = p.arrive - local;
  } else if (local < p.depart) {
    phase = 'dwell'; u = p.stop; speed = 0; nextIn = p.depart - local;
  } else if (local < p.accelEnd) {
    const a = local - p.depart;
    speed = c.accel * a; u = p.stop + c.accel * a * a / 2;
    phase = 'departing'; nextIn = -(local - p.depart);
  } else {
    speed = c.cruise; u = p.stop + p.accelDistance + c.cruise * (local - p.accelEnd);
    phase = 'departing'; nextIn = -(local - p.depart);
  }
  u = Math.min(u, p.length);
  const s = svc.westbound ? p.length - u : u;
  return { service: svc, phase, u, s, speed, nextIn, local, runTime: p.end, dir: svc.westbound ? -1 : 1,
    toExit: phase === 'departing' ? p.length - u : Infinity, at: phase === 'dwell' ? TRACKS[svc.track].platform : undefined };
}

/* ---- The Salsomaggiore branch: several stops and a reversal on one track. ---- */

interface Move { t0: number; dur: number; s0: number; dir: number; v0: number; a: number[]; until: number[]; dwell?: Stop; exit?: boolean; enter?: boolean }

/** Seconds and distances of a run from speed v0 to v1 over `dist`, cruising in between. */
function run(dist: number, v0: number, v1: number, c: Consist): { pieces: { dur: number; a: number }[] } {
  const up = (c.cruise * c.cruise - v0 * v0) / (2 * c.accel), down = (c.cruise * c.cruise - v1 * v1) / (2 * c.decel);
  if (up + down <= dist) {
    return { pieces: [{ dur: (c.cruise - v0) / c.accel, a: c.accel }, { dur: (dist - up - down) / c.cruise, a: 0 }, { dur: (c.cruise - v1) / c.decel, a: -c.decel }] };
  }
  // Too short to reach cruising speed: a triangle.
  const peak = Math.sqrt((2 * c.accel * c.decel * dist + c.decel * v0 * v0 + c.accel * v1 * v1) / (c.accel + c.decel));
  return { pieces: [{ dur: (peak - v0) / c.accel, a: c.accel }, { dur: (peak - v1) / c.decel, a: -c.decel }] };
}

interface Branch { moves: Move[]; end: number; arrive: number; depart: number }
const branches = new Map<string, Branch>();

function branch(svc: Service): Branch {
  const cached = branches.get(svc.id);
  if (cached) return cached;
  const track = TRACKS[svc.track], c = CONSISTS[svc.kind];
  const half = trainLength(svc.kind) / 2;
  const home = half + 1.5;
  const halt = projectOnTrack(track, track.halt!.centre).s;
  const far = track.length;
  const moves: Move[] = [];
  let t = 0;
  const go = (from: number, to: number, v0: number, v1: number, extra: Partial<Move> = {}) => {
    const r = run(Math.abs(to - from), v0, v1, c);
    const dur = r.pieces.reduce((n, p) => n + p.dur, 0);
    moves.push({ t0: t, dur, s0: from, dir: Math.sign(to - from), v0, a: r.pieces.map(p => p.a), until: r.pieces.map(p => p.dur), ...extra });
    t += dur;
  };
  const wait = (at: number, dur: number, where: Stop) => { moves.push({ t0: t, dur, s0: at, dir: 0, v0: 0, a: [], until: [], dwell: where }); t += dur; };
  // In from beyond the map at cruising speed, the halt, the bay at Fidenza, the halt again, out.
  go(far, halt, c.cruise, 0, { enter: true });
  wait(halt, 20, track.halt!);
  go(halt, home, 0, 0);
  const arrive = t;
  wait(home, c.dwell, track.platform);
  const depart = t;
  go(home, halt, 0, 0);
  wait(halt, 20, track.halt!);
  go(halt, far, 0, c.cruise, { exit: true });
  const b = { moves, end: t, arrive, depart };
  branches.set(svc.id, b);
  return b;
}

function branchAt(svc: Service, time: number): ServiceState {
  const b = branch(svc), cycle = cycleOf(svc), track = TRACKS[svc.track];
  const local = ((time - svc.start) % cycle + cycle) % cycle;
  const base = { service: svc, local, runTime: b.end };
  if (local >= b.end) {
    return { ...base, phase: 'away', u: 0, s: track.length, speed: 0, nextIn: cycle - local, dir: 1, toExit: Infinity };
  }
  let u = 0;
  for (const m of b.moves) {
    if (local >= m.t0 + m.dur) {
      if (m.dir) u += distanceIn(m, m.dur);
      continue;
    }
    const k = local - m.t0;
    if (!m.dir) {
      return { ...base, phase: 'dwell', u, s: m.s0, speed: 0, nextIn: m.dur - k, dir: 0, toExit: Infinity, at: m.dwell };
    }
    const d = distanceIn(m, k);
    let speed = m.v0, left = k;
    m.until.forEach((dur, i) => { const step = Math.min(left, dur); speed += m.a[i] * step; left -= step; });
    const total = distanceIn(m, m.dur);
    return {
      ...base, phase: m.enter ? 'arriving' : 'departing', u: u + d, s: m.s0 + m.dir * d, speed: Math.max(0, speed),
      nextIn: m.enter ? m.dur - k : -k, dir: m.dir, toExit: m.exit ? total - d : Infinity
    };
  }
  return { ...base, phase: 'away', u, s: track.length, speed: 0, nextIn: cycle - local, dir: 1, toExit: Infinity };
}

function distanceIn(m: Move, k: number): number {
  let d = 0, v = m.v0, left = k;
  m.until.forEach((dur, i) => {
    const step = Math.max(0, Math.min(left, dur));
    d += v * step + m.a[i] * step * step / 2;
    v += m.a[i] * step;
    left -= step;
  });
  return d;
}

/** Where the train goes next: the branch railcar runs to Fidenza first, then back out. */
export function destination(state: ServiceState): { it: string; en: string } {
  const svc = state.service;
  if (svc.track !== 'C') return svc.to;
  return state.phase !== 'away' && state.local < branch(svc).arrive ? { it: 'Fidenza', en: 'Fidenza' } : svc.to;
}

/** The two heads of the pedestrian underpass: platform 2 and the island platform 3. */
export function underpassHeads(): [RailPoint, RailPoint] {
  return [platformSpot(TRACKS.A, -45, 3.3), platformSpot(TRACKS.B, -45, 3.3)];
}

/** Seconds into the cycle when a service arrives at and leaves Fidenza. */
function callAtFidenza(svc: Service): { arrive: number; depart: number } {
  if (svc.track === 'C') { const b = branch(svc); return { arrive: b.arrive, depart: b.depart }; }
  const p = profile(svc);
  return { arrive: p.arrive, depart: p.depart };
}

export function mainlineStates(t: number): ServiceState[] {
  return SERVICES.map(svc => serviceAt(svc, t));
}

/** Pose of one car (index 0 = leading car) — heading points the way the train travels. */
export function carPose(state: ServiceState, index: number): { x: number; z: number; heading: number } {
  const svc = state.service, c = CONSISTS[svc.kind], track = TRACKS[svc.track];
  const half = trainLength(svc.kind) / 2;
  // Distance of this car's centre behind the front of the train, in travel direction.
  const back = c.carLength / 2 + index * (c.carLength + c.gap);
  // Standing still, a train keeps the way it was facing when it came in (the branch railcar
  // reverses at Fidenza: from then on its other cab leads).
  const dir = state.dir || (svc.track === 'C' ? (state.at === track.platform ? 1 : -1) : svc.westbound ? -1 : 1);
  const centre = state.s + dir * (half - back);
  // Heading from the two bogies smooths the turn at every polyline corner.
  const front = trackPoint(track, centre + dir * c.carLength * 0.35);
  const rear = trackPoint(track, centre - dir * c.carLength * 0.35);
  return { x: (front.x + rear.x) / 2, z: (front.z + rear.z) / 2, heading: Math.atan2(front.x - rear.x, front.z - rear.z) };
}

/** Whether a train is drawn at all: on the line and not past either end. */
export function onLine(state: ServiceState): boolean {
  return state.phase !== 'away' && state.local < state.runTime;
}

export interface Departure {
  service: Service;
  /** Seconds until it arrives at Fidenza (≤ 0 while it is at the platform). */
  arrivesIn: number;
  departsIn: number;
  status: 'arriving' | 'boarding' | 'later';
}

/** The board: the next main-line trains, plus the next Salsomaggiore railcar (it runs half as often). */
export function boardDepartures(t: number, count = 5): Departure[] {
  const list = departures(t, 64);
  const branchRow = list.find(d => d.service.track === 'C');
  const main = list.filter(d => d.service.track !== 'C').slice(0, branchRow ? count - 1 : count);
  return (branchRow ? [...main, branchRow] : main).sort((a, b) => a.departsIn - b.departsIn);
}

/** The next trains calling at Fidenza, soonest first (including the one at the platform). */
export function departures(t: number, count = 4): Departure[] {
  const out: Departure[] = [];
  for (const svc of SERVICES) {
    const p = callAtFidenza(svc), cycle = cycleOf(svc);
    for (let k = 0; k < 3; k++) {
      const base = Math.floor((t - svc.start) / cycle + k) * cycle + svc.start;
      const arrivesIn = base + p.arrive - t, departsIn = base + p.depart - t;
      if (departsIn < 0) continue;
      out.push({ service: svc, arrivesIn, departsIn, status: arrivesIn <= 0 ? 'boarding' : arrivesIn < 60 ? 'arriving' : 'later' });
    }
  }
  return out.sort((a, b) => a.departsIn - b.departsIn).slice(0, count);
}

export function kindName(kind: TrainKind, lang: Language): string {
  if (kind === 'railcar') return lang === 'it' ? 'Regionale' : 'Regional';
  return kind === 'regional' ? (lang === 'it' ? 'Regionale' : 'Regional') : (lang === 'it' ? 'Alta Velocità' : 'High speed');
}

export function clock(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/**
 * Is a walker at `p` beside the open doors of a train at the platform?
 * They must stand on the platform side, close to the body, within its length.
 */
export function besideDoors(state: ServiceState, p: RailPoint): boolean {
  if (state.phase !== 'dwell' || state.nextIn < 3) return false;
  const svc = state.service, track = TRACKS[svc.track];
  const at = projectOnTrack(track, p);
  const platformSide = stopNear(track, state.s).side;
  const c = CONSISTS[svc.kind];
  return at.side === platformSide && at.distance > c.width / 2 - 0.3 && at.distance < c.width / 2 + 3.2 &&
    Math.abs(at.s - state.s) < trainLength(svc.kind) / 2 - 2;
}

/** Level crossing of Via Marconi over the running tracks and the Salsomaggiore branch. */
export const LEVEL_CROSSING: RailPoint = { x: 99, z: -167 };

export interface Crossing { id: string; at: RailPoint; radius: number; name: string }

/** Every level crossing with its barriers: road closures for the traffic use `radius`. */
export const CROSSINGS: Crossing[] = [
  { id: 'marconi', at: LEVEL_CROSSING, radius: 12, name: 'Via Marconi' },
  { id: 'zani', at: { x: -778, z: -292 }, radius: 9, name: 'Via Abate Pietro Zani' },
  { id: 'illica', at: { x: -1047, z: 103 }, radius: 9, name: 'Via Luigi Illica' },
  { id: 'trieste', at: { x: -1421, z: 1084 }, radius: 9, name: 'Viale Trieste' },
  // In reality the Tangenziale passes over the line; the game draws its roads flat, so it gets barriers.
  { id: 'tangenziale', at: { x: 2087, z: 568 }, radius: 16, name: 'Tangenziale via Emilia' }
];

/** True while a train is close enough for the barriers of `crossing` (default Via Marconi) to be down. */
export function crossingClosed(t: number, crossing: RailPoint = LEVEL_CROSSING, states = mainlineStates(t)): boolean {
  for (const state of states) {
    if (!onLine(state)) continue;
    const track = TRACKS[state.service.track];
    const hit = projectOnTrack(track, crossing);
    if (hit.distance > 15) continue;
    const at = hit.s;
    const half = trainLength(state.service.kind) / 2;
    // A train waiting at a platform only closes the road just before it leaves, towards the road.
    if (state.phase === 'dwell') {
      if (state.nextIn >= 10) continue;
      const leaving = carPose(state, 0), toward = Math.sign(at - state.s);
      // It leaves in the direction it is facing: which way its leading car points along the track.
      const front = projectOnTrack(track, leaving).s - state.s;
      if (Math.abs(at - state.s) - half < 30 && Math.sign(front) === toward) return true;
      continue;
    }
    // Down from ~12 s before the nose reaches the road until the tail has cleared it.
    const ahead = (state.dir < 0 ? state.s - at : at - state.s) - half;
    const lead = Math.max(60, state.speed * 12);
    if (ahead < lead && ahead > -trainLength(state.service.kind) - 8) return true;
  }
  return false;
}

/** The crossings whose barriers are down at time `t`. */
export function closedCrossings(t: number): Crossing[] {
  const states = mainlineStates(t);
  return CROSSINGS.filter(c => crossingClosed(t, c.at, states));
}

/** Minutes of delay the board shows in the thick Bassa fog (the timetable itself is kept). */
export const FOG_DELAY = 10;
export function fogDelayNote(lang: 'it' | 'en'): string {
  return lang === 'it' ? `ritardo ${FOG_DELAY}' per nebbia` : `${FOG_DELAY}' late · fog`;
}

/** Whether a high-speed train is running past `p`, with one of its cars within `radius` metres. */
export function highspeedNear(t: number, p: RailPoint, radius: number, states = mainlineStates(t)): boolean {
  for (const state of states) {
    if (state.service.kind !== 'highspeed' || !onLine(state)) continue;
    for (let i = 0; i < CONSISTS.highspeed.cars; i++) {
      const car = carPose(state, i);
      if (Math.hypot(car.x - p.x, car.z - p.z) < radius) return true;
    }
  }
  return false;
}
