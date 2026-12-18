/**
 * The main line through Fidenza station: two running tracks taken from the OpenStreetMap
 * railway ways, a repeating timetable of regional and high-speed trains, and the pure
 * kinematics that place every train on its track at any moment (cruise, brake, dwell at the
 * platform, accelerate away). Everything is a pure function of the elapsed play time, so
 * the 3D trains, the map, the departure board and the ride all agree.
 */
import type { Language } from '../data/types';

export interface RailPoint { x: number; z: number }
export type TrackId = 'A' | 'B';
export type TrainKind = 'regional' | 'highspeed';
export type ServicePhase = 'away' | 'arriving' | 'dwell' | 'departing';

/** Running track beside the station building (platform 2; platform 1 is the old shuttle's). West → east. */
const TRACK_A_PTS: RailPoint[] = [
  { x: -872.6, z: -520.4 }, { x: -800.9, z: -494.2 }, { x: -448.1, z: -365.3 }, { x: -20.2, z: -214.6 },
  { x: 47.4, z: -189.4 }, { x: 80.2, z: -172.8 }, { x: 174.2, z: -138.3 }, { x: 484.9, z: -25.1 },
  { x: 947.5, z: 153.7 }, { x: 1173.2, z: 237.4 }
];
/** Outer running track, beside the island platform 3. West → east. */
const TRACK_B_PTS: RailPoint[] = [
  { x: -870.9, z: -523.7 }, { x: -797.2, z: -496.8 }, { x: -259.8, z: -301.8 }, { x: -5.8, z: -217.1 },
  { x: 71.1, z: -189.5 }, { x: 88.2, z: -183.4 }, { x: 178.7, z: -151.4 }, { x: 489.6, z: -37.5 },
  { x: 645.9, z: 22.4 }, { x: 840.9, z: 102.5 }
];

export interface Track {
  id: TrackId;
  pts: RailPoint[];
  /** Cumulative length at each point. */
  cum: number[];
  length: number;
  platform: { number: number; centre: RailPoint; half: number };
}

function makeTrack(id: TrackId, pts: RailPoint[], platform: Track['platform']): Track {
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z));
  return { id, pts, cum, length: cum[cum.length - 1], platform };
}

export const TRACKS: Record<TrackId, Track> = {
  A: makeTrack('A', TRACK_A_PTS, { number: 2, centre: { x: 208, z: -122.5 }, half: 80 }),
  B: makeTrack('B', TRACK_B_PTS, { number: 3, centre: { x: 188, z: -143.5 }, half: 80 })
};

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
  const centre = projectOnTrack(track, track.platform.centre);
  const p = trackPoint(track, centre.s + along);
  // side > 0 is to the right of the west→east direction: (cos h, -sin h).
  return { x: p.x + Math.cos(p.heading) * centre.side * off, z: p.z - Math.sin(p.heading) * centre.side * off };
}

export interface Consist { cars: number; carLength: number; gap: number; width: number; cruise: number; accel: number; decel: number; dwell: number }

export const CONSISTS: Record<TrainKind, Consist> = {
  // A four-car electric regional: 22 m/s ≈ 80 km/h through the station area.
  regional: { cars: 4, carLength: 17.2, gap: 0.8, width: 2.9, cruise: 22, accel: 0.7, decel: 0.8, dwell: 30 },
  // A six-car high-speed set: 42 m/s ≈ 150 km/h, quicker to brake and to pick up speed.
  highspeed: { cars: 6, carLength: 25, gap: 0.6, width: 2.95, cruise: 42, accel: 0.8, decel: 1, dwell: 24 }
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
    from: { it: 'Milano Centrale', en: 'Milano Centrale' }, to: { it: 'Bologna · Roma', en: 'Bologna · Rome' } }
];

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
}

/** Where a service is at play time `t`. */
export function serviceAt(svc: Service, t: number): ServiceState {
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
  return { service: svc, phase, u, s, speed, nextIn, local, runTime: p.end };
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
  const dir = svc.westbound ? -1 : 1;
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

/** The next trains calling at Fidenza, soonest first (including the one at the platform). */
export function departures(t: number, count = 4): Departure[] {
  const out: Departure[] = [];
  for (const svc of SERVICES) {
    const p = profile(svc);
    for (let k = 0; k < 3; k++) {
      const base = Math.floor((t - svc.start) / MAINLINE_CYCLE + k) * MAINLINE_CYCLE + svc.start;
      const arrivesIn = base + p.arrive - t, departsIn = base + p.depart - t;
      if (departsIn < 0) continue;
      out.push({ service: svc, arrivesIn, departsIn, status: arrivesIn <= 0 ? 'boarding' : arrivesIn < 60 ? 'arriving' : 'later' });
    }
  }
  return out.sort((a, b) => a.departsIn - b.departsIn).slice(0, count);
}

export function kindName(kind: TrainKind, lang: Language): string {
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
  const platformSide = projectOnTrack(track, track.platform.centre).side;
  const c = CONSISTS[svc.kind];
  return at.side === platformSide && at.distance > c.width / 2 - 0.3 && at.distance < c.width / 2 + 3.2 &&
    Math.abs(at.s - state.s) < trainLength(svc.kind) / 2 - 2;
}

/** Level crossing of Via Marconi over both running tracks. */
export const LEVEL_CROSSING: RailPoint = { x: 100, z: -172 };

/** True while a train is close enough for the barriers to be down. */
export function crossingClosed(t: number): boolean {
  for (const state of mainlineStates(t)) {
    if (!onLine(state)) continue;
    const track = TRACKS[state.service.track];
    const at = projectOnTrack(track, LEVEL_CROSSING).s;
    const half = trainLength(state.service.kind) / 2;
    // Down from ~12 s before the nose reaches the road until the tail has cleared it.
    const ahead = (state.service.westbound ? state.s - at : at - state.s) - half;
    // A train waiting at the platform only closes the road just before it leaves.
    const lead = state.phase === 'dwell' ? (state.nextIn < 10 ? 30 : -Infinity) : Math.max(60, state.speed * 12);
    if (ahead < lead && ahead > -trainLength(state.service.kind) - 8) return true;
  }
  return false;
}
