/**
 * The lagoon: one height field, three water levels.
 * Axes: x east, z south, y up, metres. Everything that depends on water
 * (walking, boating, gathering, routes) is a function of (cell, level).
 */
import { noise2 } from './rng.js';

export const HALF = 48;                 // the playable square is 96 x 96 m
export const N = HALF * 2;              // navigation cells, 1 m
export const LEVEL_Y = [-1.4, 0, 0.9];  // low, half, high
export const WADE = 0.45;               // deeper than this you are in your boat
export const STEP = 0.95;               // tallest step between two cells

/** Land masses: ellipse, top height, width of the slope around it. */
export const LANDS = [
  { id: 'paese', x: 0, z: -4, rx: 15, rz: 10.5, h: 1.5, slope: 5 },
  { id: 'chiusa', x: -17, z: -25, rx: 9.5, rz: 7, h: 1.6, slope: 4.5 },
  { id: 'forno', x: 31, z: 22, rx: 7, rz: 6, h: 1.5, slope: 4.5 },
  { id: 'nives', x: -33, z: 33, rx: 5.5, rz: 5, h: 1.6, slope: 3.5 },
  { id: 'saline', x: 28, z: -9, rx: 12, rz: 9.5, h: -0.22, slope: 3 },
  { id: 'canneto', x: -29, z: 1, rx: 10, rz: 13, h: 0.02, slope: 4 },
  { id: 'barena', x: 1, z: 29, rx: 17, rz: 10, h: 0.24, slope: 4 }
];
/** Channels that keep water at every level. */
const CANALS = [
  [[-48, -13], [-30, -15], [-18, -13.5], [-19, -2], [-16, 10], [-19, 24], [-17, 48]],
  [[-16, 13], [0, 14.5], [16, 11], [21, 2], [20, -16], [14, -26], [16, -48]],
  [[16, 11], [21, 22], [20, 34], [28, 48]]
];
/** Boardwalks on posts: always dry. [x0, z0, x1, z1, half width] */
export const DECKS = [
  { id: 'nord', a: [-9, -11], b: [-14, -19.5], w: 1.05 },
  { id: 'molo', a: [4, 4], b: [4, 11.5], w: 1.3 },
  { id: 'est', a: [13, -5], b: [19.6, -6.6], w: 1.05 },
  { id: 'forno', a: [24.5, 21], b: [27, 21.4], w: 1.1 }
];
export const DECK_Y = 1.32;

/** Places people and the story refer to. */
export const PLACES = {
  piazza: [0, -3], lavagna: [-2.6, -5.2], pozzo: [2, -0.6], molo: [4, 10.2], moloAlto: [4, 5],
  casa: [-21, -24.2], ruota: [-13.6, -26.6], giardino: [-17, -21.5],
  ide: [7.2, 2.2], posta: [9.2, -6.2], mirta: [-7.4, -2.4], olmo: [5.6, 0.6], bruna: [18.4, -6.4],
  saline: [27, -8], salineNord: [30, -13], canneto: [-24, 2], cannetoSud: [-27, 10],
  barena: [-3, 26], barenaEst: [9, 28], forno: [30, 23.4], fornoRiva: [27.5, 24.5], nives: [-32.4, 34.6],
  relitto: [11, 18.5], gradini: [-9, 13.4], orto: [-10.6, 1], tavolo: [-5, -0.4]
};
/** Buildings and big fixed props: circle or box blockers. */
export const BUILDINGS = [
  { id: 'casa', x: -21, z: -27.6, w: 5.2, d: 4.2, r: 0 },
  { id: 'chiusa', x: -13.4, z: -29.6, w: 6.4, d: 2.6, r: 0 },
  { id: 'ide', x: 9.6, z: 0.6, w: 4, d: 3.6, r: -0.35 },
  { id: 'posta', x: 8.6, z: -9.6, w: 4.4, d: 3.8, r: 0 },
  { id: 'mirta', x: -10.6, z: -3, w: 3.6, d: 4.2, r: 0.3 },
  { id: 'bruna', x: 1.2, z: -10.6, w: 4.2, d: 3.6, r: 0 },
  { id: 'forno', x: 32.4, z: 20, w: 4.6, d: 4.4, r: 0 },
  { id: 'nives', x: -33.8, z: 31.4, w: 3.8, d: 3.4, r: 0.2 },
  { id: 'relitto', x: 12.6, z: 20.8, w: 7, d: 2.4, r: 0.5 },
  { id: 'pozzo', x: 3.6, z: -2.4, w: 1.6, d: 1.6, r: 0 },
  { id: 'lavagna', x: -2.6, z: -6.4, w: 2, d: 0.6, r: 0 }
];
/** Mooring posts, some with old nets hanging where only a high boat reaches. */
export const BRICOLE = [
  [16, 13], [21, 4], [-16, 8], [-19, 20], [-17.5, 33], [22, 27], [-1, 15.4], [20, -18], [-19, -8], [24, 36], [-24, 25], [6, 40]
];
/** Ring of soft mud: a boat passes over it only when the water is high. */
export const MUD = { x: -33, z: 33, r0: 8.4, r1: 12.4, h: -0.12 };

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const segDist = (x, z, a, b) => {
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz), 0, 1);
  return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t);
};

function rawHeight(x, z) {
  const wob = (noise2(x * 0.16 + 7, z * 0.16 + 3) - 0.5);
  let h = -0.95 + wob * 0.34 + (noise2(x * 0.5, z * 0.5) - 0.5) * 0.12;
  // open sea beyond the sluice and at the rim
  const rim = Math.max(Math.abs(x), Math.abs(z)) - 43;
  if (rim > 0) h -= rim * 0.35;
  h -= smooth(-30, -36, z) * 1.5;
  let canal = 99;
  for (const c of CANALS) for (let i = 1; i < c.length; i++) canal = Math.min(canal, segDist(x, z, c[i - 1], c[i]));
  canal += wob * 1.4;
  h -= smooth(4.4, 1.6, canal) * 1.55;
  for (const l of LANDS) {
    const k = Math.hypot((x - l.x) / l.rx, (z - l.z) / l.rz);
    const d = (k - 1) * Math.min(l.rx, l.rz) + wob * 3.2;
    const m = smooth(l.slope, 0, d);
    if (m <= 0) continue;
    let top = l.h;
    if (l.id === 'paese' || l.id === 'chiusa' || l.id === 'forno' || l.id === 'nives') top += (noise2(x * 0.3, z * 0.3) - 0.5) * 0.12;
    if (l.id === 'barena') { // winding creeks
      const cr = Math.abs(noise2(x * 0.13 + 40, z * 0.13 + 9) - 0.5);
      top -= smooth(0.075, 0.02, cr) * 0.62;
      top += (noise2(x * 0.6, z * 0.6) - 0.5) * 0.1;
    }
    if (l.id === 'canneto') top += (noise2(x * 0.4 + 5, z * 0.4) - 0.5) * 0.24;
    if (top > h) h += (top - h) * m;
  }
  // salt pans: flat basins between low banks
  if (Math.abs(x - 28) < 10 && Math.abs(z + 9) < 8) {
    const gx = Math.abs(((x - 18) / 5) % 1 - 0.5), gz = Math.abs(((z + 17) / 5.333) % 1 - 0.5);
    const bank = Math.max(smooth(0.4, 0.46, gx), smooth(0.4, 0.46, gz));
    h = -0.22 + bank * 0.34;
  }
  const md = Math.hypot(x - MUD.x, z - MUD.z);
  const ring = smooth(MUD.r0 - 1.2, MUD.r0, md) * smooth(MUD.r1 + 1.6, MUD.r1, md);
  if (ring > 0) h += (MUD.h - h) * ring;
  return h;
}

const G = N * 2 + 1; // height samples every half metre
export const heights = new Float32Array(G * G);
for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) heights[j * G + i] = rawHeight(i / 2 - HALF, j / 2 - HALF);
export const GRID = G;

export function ground(x, z) {
  const u = clamp((x + HALF) * 2, 0, G - 1.001), v = clamp((z + HALF) * 2, 0, G - 1.001);
  const i = u | 0, j = v | 0, fx = u - i, fz = v - j, k = j * G + i;
  return (heights[k] * (1 - fx) + heights[k + 1] * fx) * (1 - fz) + (heights[k + G] * (1 - fx) + heights[k + G + 1] * fx) * fz;
}
export const inBox = (b, x, z, pad = 0) => {
  const c = Math.cos(b.r), s = Math.sin(b.r), dx = x - b.x, dz = z - b.z;
  return Math.abs(dx * c - dz * s) < b.w / 2 + pad && Math.abs(dx * s + dz * c) < b.d / 2 + pad;
};
export const onDeck = (x, z) => DECKS.some((d) => segDist(x, z, d.a, d.b) < d.w);

/* ---------- cells ---------- */
export const OPEN = 0, SOLID = 1, BOAT_ONLY = 2;
export const cellOf = (x, z) => clamp(Math.floor(z + HALF), 0, N - 1) * N + clamp(Math.floor(x + HALF), 0, N - 1);
export const cellX = (c) => (c % N) - HALF + 0.5;
export const cellZ = (c) => ((c / N) | 0) - HALF + 0.5;
export const kind = new Uint8Array(N * N);
export const deck = new Uint8Array(N * N);
export const cellH = new Float32Array(N * N);
for (let c = 0; c < N * N; c++) {
  const x = cellX(c), z = cellZ(c);
  cellH[c] = ground(x, z);
  deck[c] = onDeck(x, z) ? 1 : 0;
  if (!deck[c] && BUILDINGS.some((b) => inBox(b, x, z, 0.35))) kind[c] = SOLID;
  if (BRICOLE.some(([bx, bz]) => Math.hypot(bx - x, bz - z) < 0.6)) kind[c] = SOLID;
  const md = Math.hypot(x - MUD.x, z - MUD.z);
  if (md > MUD.r0 && md < MUD.r1) kind[c] = BOAT_ONLY;
  if (Math.abs(x) > HALF - 2.5 || z > HALF - 2.5 || z < -31) kind[c] = SOLID;
}
export const depth = (c, level) => LEVEL_Y[level] - cellH[c];
export const afloat = (c, level) => !deck[c] && depth(c, level) > WADE;
export const passable = (c, level) => kind[c] === OPEN || deck[c] === 1 || (kind[c] === BOAT_ONLY && afloat(c, level));
/** Height of the feet (or of the boat). */
export const footing = (c, level) => deck[c] ? DECK_Y : Math.max(cellH[c], depth(c, level) > WADE ? LEVEL_Y[level] : -99);
export const canStep = (a, b, level, blocked) => passable(b, level) && !(blocked && blocked.has(b)) && Math.abs(footing(a, level) - footing(b, level)) < STEP;

const DIRS = [1, -1, N, -N, N + 1, N - 1, -N + 1, -N - 1];
/** Breadth-first set of cells reachable from one cell. */
export function flood(start, level, blocked) {
  const seen = new Uint8Array(N * N), q = [start]; seen[start] = 1;
  for (let h = 0; h < q.length; h++) for (let k = 0; k < 4; k++) {
    const b = q[h] + DIRS[k];
    if (b < 0 || b >= N * N || seen[b] || !canStep(q[h], b, level, blocked)) continue;
    seen[b] = 1; q.push(b);
  }
  return seen;
}
export function nearestOpen(x, z, level, blocked) {
  let best = -1, bd = 1e9;
  const c0 = cellOf(x, z);
  if (passable(c0, level) && !(blocked && blocked.has(c0))) return c0;
  for (let r = 1; r < 14 && best < 0; r++) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
    const c = cellOf(x + dx, z + dz), d = Math.hypot(cellX(c) - x, cellZ(c) - z);
    if (d < bd && passable(c, level) && !(blocked && blocked.has(c))) { bd = d; best = c; }
  }
  return best;
}

/** A* with a binary heap; returns waypoints [[x, z], ...] or null. */
export function route(x0, z0, x1, z1, level, blocked, near = 0) {
  const a = nearestOpen(x0, z0, level, blocked), g = nearestOpen(x1, z1, level, blocked);
  if (a < 0 || g < 0) return null;
  if (a === g) return [[x1, z1]];
  const cost = new Float32Array(N * N).fill(1e9), from = new Int32Array(N * N).fill(-1);
  const heap = [], push = (f, c) => { let i = heap.push([f, c]) - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => {
    const top = heap[0], last = heap.pop();
    if (heap.length) { heap[0] = last; let i = 0; for (;;) { let m = i, l = 2 * i + 1; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (l + 1 < heap.length && heap[l + 1][0] < heap[m][0]) m = l + 1; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } }
    return top;
  };
  const gx = cellX(g), gz = cellZ(g), est = (c) => Math.hypot(cellX(c) - gx, cellZ(c) - gz);
  cost[a] = 0; push(est(a), a);
  let end = -1;
  while (heap.length) {
    const [f, c] = pop();
    if (c === g || Math.hypot(cellX(c) - x1, cellZ(c) - z1) <= near) { end = c; break; }
    if (f - est(c) > cost[c] + 1e-3) continue;
    for (let k = 0; k < 8; k++) {
      const b = c + DIRS[k];
      if (b < 0 || b >= N * N || !canStep(c, b, level, blocked)) continue;
      if (k > 3) { // no cutting corners
        const s = DIRS[k] > 0 ? N : -N, e = DIRS[k] - s;
        if (!canStep(c, c + s, level, blocked) || !canStep(c, c + e, level, blocked) || !canStep(c + s, b, level, blocked) || !canStep(c + e, b, level, blocked)) continue;
      }
      const n = cost[c] + (k > 3 ? 1.414 : 1) * (deck[b] ? 0.9 : afloat(b, level) ? 1.15 : 1);
      if (n < cost[b]) { cost[b] = n; from[b] = c; push(n + est(b), b); }
    }
  }
  if (end < 0) return null;
  const cells = []; for (let c = end; c !== a; c = from[c]) cells.push(c);
  cells.reverse();
  const out = []; // drop the points in the middle of straight runs
  for (let i = 0; i < cells.length; i++) if (i === cells.length - 1 || cells[i + 1] - cells[i] !== cells[i] - (i ? cells[i - 1] : a)) out.push([cellX(cells[i]), cellZ(cells[i])]);
  if (end === g && passable(cellOf(x1, z1), level) && out.length) out[out.length - 1] = [x1, z1];
  return out;
}

/** Which part of the lagoon a point belongs to. */
export function zoneAt(x, z) {
  for (const l of LANDS) if (Math.hypot((x - l.x) / l.rx, (z - l.z) / l.rz) < 1.12) return l.id;
  return 'fondale';
}
