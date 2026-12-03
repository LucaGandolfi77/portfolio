/* Custom tracks as missions, plus the weekly contest and the Daily Anomaly, both made from
 * the date alone so everyone gets the same one without a server. */
import { LEVELS } from '../worlds/index.js';
import { buildColliders } from '../sim/collide.js';
import { trackId } from './codes.js';

export function seeded(text) {
  let a = 2166136261;
  for (const c of text) a = Math.imul(a ^ c.charCodeAt(0), 16777619);
  return () => {
    a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

/* "2026-W49" (ISO week) */
export function weekKey(date) {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7));
  const week = Math.ceil(((d - Date.UTC(d.getUTCFullYear(), 0, 1)) / 864e5 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(week).padStart(2, '0')}`;
}
export const dayKey = date => date.toISOString().slice(0, 10);

/* is the straight line between two points clear of the scenery? */
export function clear(boxes, a, b, room = 1.5) {
  for (let i = 0; i <= 40; i++) {
    const k = i / 40;
    const p = { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k };
    if (boxes.some(box => ['x', 'y', 'z'].every(axis => p[axis] > box.min[axis] - room && p[axis] < box.max[axis] + room))) return false;
  }
  return true;
}

const OPEN = ['hangar', 'giza', 'colosseum', 'jade', 'dino'];

const distanceTo = (a, b, p) => {
  const d = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z };
  const k = Math.max(0, Math.min(1, ((p.x - a.x) * d.x + (p.y - a.y) * d.y + (p.z - a.z) * d.z) / (d.x * d.x + d.y * d.y + d.z * d.z || 1)));
  return Math.hypot(a.x + d.x * k - p.x, a.y + d.y * k - p.y, a.z + d.z * k - p.z);
};

/* Walks two laps the natural way (up to each gate's near side, straight across) and checks
 * that nothing, another gate included, is in the way. */
export function flows(boxes, start, gates) {
  let at = start;
  for (let n = 0; n < gates.length * 2; n++) {
    const gate = gates[n % gates.length];
    const nx = Math.sin(gate.yaw), nz = Math.cos(gate.yaw);
    const along = (at.x - gate.x) * nx + (at.z - gate.z) * nz;
    if (Math.abs(along) < 2) return false;      // edge on: which side to enter from is a coin toss
    const side = Math.sign(along);
    const before = { x: gate.x + nx * 3.5 * side, y: gate.y, z: gate.z + nz * 3.5 * side };
    const after = { x: gate.x - nx * 3 * side, y: gate.y, z: gate.z - nz * 3 * side };
    for (const [from, to] of [[at, before], [before, after]]) {
      // flying round to the near side must not cross this gate's own frame either
      if (from === at && distanceTo(from, to, gate) < 2.4) return false;
      if (!clear(boxes, from, to, 1)) return false;
      if (gates.some(other => other !== gate && distanceTo(from, to, other) < 2.4)) return false;
    }
    at = after;
  }
  return true;
}

/* gates go round a loop, one in each slice, so the lap flows */
function loop(rng, count) {
  const turn = rng() < 0.5 ? 1 : -1;
  const round = v => Math.round(v * 10) / 10;
  const points = Array.from({ length: count }, (_, i) => {
    const angle = turn * (i / count) * Math.PI * 2 + (rng() - 0.5) * 0.4;
    const radius = 10 + rng() * 4;
    return { x: round(Math.sin(angle) * radius + 2), y: round(3 + rng() * 2.5), z: round(Math.cos(angle) * radius - 3) };
  });
  // each gate faces along the loop: from the one before to the one after
  return points.map((p, i) => {
    const from = points[(i + count - 1) % count], to = points[(i + 1) % count];
    return { ...p, yaw: Math.round(Math.atan2(to.x - from.x, to.z - from.z) * 100) / 100 };
  });
}

function course(rng, world, count) {
  const level = LEVELS[world];
  const { boxes } = buildColliders(level);
  const start = { x: level.spawn.x, y: 4, z: level.spawn.z - 4 };
  let gates = loop(rng, count);
  for (let attempt = 0; attempt < 400 && !flows(boxes, start, gates); attempt++) gates = loop(rng, count);
  return gates;
}

export function weeklyTrack(date) {
  const key = weekKey(date);
  const rng = seeded(`weekly ${key}`);
  const world = OPEN[Math.floor(rng() * OPEN.length)];
  return { name: key, world, laps: 2, gates: course(rng, world, 5) };
}

export function trackMission(track, extra = {}) {
  const par = Math.round(track.gates.length * track.laps * 9);
  return {
    id: `track-${trackId(track)}`, arcade: 'race', custom: true, world: track.world,
    title: { en: track.name || 'Custom track', it: track.name || 'Pista personale' },
    brief: { en: `${track.laps} laps, ${track.gates.length} gates.`, it: `${track.laps} giri, ${track.gates.length} cancelli.` },
    mode: 'angle', free: true, gates: track.gates, track,
    objectives: [{ type: 'race', course: track.gates.map((_, i) => i), laps: track.laps }],
    par, timeLimit: par * 5, fp: 100, requires: [], ...extra
  };
}

const ANOMALIES = [
  { id: 'light', en: 'Light gravity', it: 'Gravità leggera', rules: { gravity: 4.5 } },
  { id: 'thick', en: 'Thick air', it: 'Aria densa', rules: { drag: 2.8 } },
  { id: 'gale', en: 'Crosswind', it: 'Vento laterale', rules: { wind: [{ x: 0, z: 0, r: 200, ax: 2, ay: 0, az: 0, gust: 6 }] } }
];

export function dailyAnomaly(date) {
  const key = dayKey(date);
  const rng = seeded(`daily ${key}`);
  const world = OPEN[Math.floor(rng() * OPEN.length)];
  const anomaly = ANOMALIES[Math.floor(rng() * ANOMALIES.length)];
  const gates = course(rng, world, 5);
  return {
    id: `daily-${key}`, world, rules: anomaly.rules, mode: 'angle', free: true,
    title: { en: `Daily Anomaly · ${anomaly.en}`, it: `Anomalia del giorno · ${anomaly.it}` },
    brief: { en: 'All five gates under today’s rules. A new one tomorrow.', it: 'Tutti i cinque cancelli con le regole di oggi. Domani ce n’è un’altra.' },
    gates, objectives: [{ type: 'gates', list: gates.map((_, i) => i) }], par: 60, timeLimit: 240, fp: 120, requires: []
  };
}
