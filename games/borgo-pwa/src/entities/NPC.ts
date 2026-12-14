import paths from '../data/walks.json';
import { NPCS } from '../data/town';
import type { NpcId, NpcSpec } from '../data/types';
import { schedule } from '../game/life';

type Point = { x: number; z: number };
type Route = ReturnType<typeof route>;
const routes = new Map<string, Route>();
function route(points: number[][]) {
  let length = 0;
  const stops = points.map(([x, z], i) => {
    if (i) length += Math.hypot(x - points[i - 1][0], z - points[i - 1][1]);
    return { x, z, distance: length };
  });
  return { stops, length };
}
for (const [key, points] of Object.entries(paths)) {
  routes.set(key, route(points));
  routes.set(key.split('-').reverse().join('-'), route([...points].reverse()));
}
function between(a: NpcSpec, b: NpcSpec) {
  const way = routes.get(a.id + '-' + b.id);
  if (!way) throw new Error('Missing pedestrian route ' + a.id + '/' + b.id);
  return way;
}
function facing(a: Point, b: Point) {
  return Math.atan2(b.x - a.x, b.z - a.z);
}
function along(way: Route, distance: number, reverse = false) {
  const i = way.stops.findIndex((s, j) => j > 0 && s.distance >= distance);
  const a = way.stops[i - 1],
    b = way.stops[i];
  const t = (distance - a.distance) / (b.distance - a.distance);
  return {
    x: a.x + t * (b.x - a.x),
    z: a.z + t * (b.z - a.z),
    facing: reverse ? facing(b, a) : facing(a, b),
    walking: true
  };
}

// Plan once. World, map and journal sample the same clock, including after sleep.
const changes = NPCS.flatMap((npc) =>
  [7, 12, 16, 20].flatMap((hour) => {
    const from = schedule(npc, hour - 1),
      to = schedule(npc, hour);
    if (from === to) return [];
    const way = between(from, to);
    const duration = Math.min(174, way.length / 1.8);
    const end = hour * 60 + Math.min(55, duration / 2);
    return [{ id: npc.id, way, start: end - duration, end, duration }];
  })
);

export const meetings = [9, 13, 17, 22].flatMap((hour) => {
  const at = (index: number) => NPCS.find((n) => schedule(n, hour) === NPCS[index])!;
  // At lunch, the longer walks would overlap the afternoon change of shift.
  const pairs =
    hour === 13
      ? [[1, 4]]
      : [
          [3, 0],
          [1, 4],
          [5, 2]
        ];
  return pairs.map(([a, b]) => {
    const way = between(NPCS[a], NPCS[b]);
    const length = way.length - 1.8;
    const duration = length / 1.9;
    const start = hour * 60 + (hour === 13 ? 16 : 38);
    return {
      guest: at(a).id,
      host: at(b).id,
      place: b,
      way,
      length,
      duration,
      start,
      end: start + 18,
      seat: along(way, length)
    };
  });
});

export function dayMinute(elapsed: number, offset: number) {
  return (17 * 60 + elapsed + offset) % 1440;
}

export function routine(npc: NpcSpec, minute: number) {
  const change = changes.find((c) => c.id === npc.id && minute >= c.start && minute < c.end);
  if (change) return along(change.way, change.way.length * ((minute - change.start) / change.duration));
  const home = schedule(npc, minute / 60);
  for (const m of meetings) {
    if (m.guest === npc.id && minute >= m.start - m.duration && minute < m.end + m.duration) {
      if (minute < m.start) return along(m.way, Math.max(0, m.length - (m.start - minute) * 1.9));
      if (minute >= m.end) return along(m.way, Math.max(0, m.length - (minute - m.end) * 1.9), true);
      return { ...m.seat, walking: false };
    }
    if (m.host === npc.id && minute >= m.start && minute < m.end)
      return { ...home, facing: facing(home, m.seat), walking: false };
  }
  return { ...home, walking: false };
}

export function appointment(id: NpcId, minute: number) {
  return meetings.find((m) => (m.guest === id || m.host === id) && minute >= m.start && minute < m.end);
}
