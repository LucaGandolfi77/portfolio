/** The town as the ride feels it: walls to touch, ground to roll on, streets to follow. No graphics here. */
import { REGION as R, SURF, FEEL, DIGS, RIVER, PORTA } from '../data/region.js';

export async function inflate(buf) {
  const s = new Blob([buf]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(s).arrayBuffer());
}
export const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const near2 = (x, z, ax, az, bx, bz) => {
  const dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz, t = l ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l)) : 0;
  return [ax + dx * t, az + dz * t, t];
};
const insidePoly = (p, x, z) => { let c = false; for (let i = 0, n = p.length, j = n - 2; i < n; j = i, i += 2) if ((p[i + 1] > z) !== (p[j + 1] > z) && x < (p[j] - p[i]) * (z - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) c = !c; return c; };
const CELL = 8;
export const CAR_KINDS = new Set(['tertiary', 'unclassified', 'residential', 'secondary', 'primary', 'living_street', 'service', 'primary_link', 'secondary_link', 'tertiary_link']);

export class World {
  constructor(town, surface, sky) {
    this.town = town; this.surface = surface;
    this.gw = R.x1 - R.x0; this.gh = R.z1 - R.z0;
    this.kw = this.gw / 2; this.kh = this.gh / 2; this.sky = sky;       // plane 0: roof height ×5, plane 1: visible sky
    this.cells = new Map(); this.circles = new Map(); this.obstacles = [];
    this.roads = town.r.map(([k, w, n, f, p]) => ({ k, w: w / 10, n: n < 0 ? '' : town.names[n], bridge: !!(f & 1), pass: !!(f & 2), centre: !!(f & 4), p: p.map((v) => v / 10) }));
    for (const b of town.b) {
      if (b[9] === 'porta') continue;
      const p = b[6], n = p.length;
      for (let i = 0; i < n; i += 2) if ((b[7][i / 2] & 3) !== 2) this.addSeg(p[i] / 10, p[i + 1] / 10, p[(i + 2) % n] / 10, p[(i + 3) % n] / 10, 0);
    }
    for (const f of town.f) for (let i = 0; i + 3 < f.length; i += 2) this.addSeg(f[i] / 10, f[i + 1] / 10, f[i + 2] / 10, f[i + 3] / 10, 1);
    for (const [x, z, , row] of town.t) this.addCircle(x, z, row ? 0.24 : 0.2);
    this.addCircle(-13.5, 32.7, 3.1);   // the obelisk on its steps
    this.river = town.w.filter((w) => w[0]).map((w) => ({ w: w[1] / 10, p: w[2].map((v) => v / 10) }));
    this.riverCells = new Map();
    for (const r of this.river) for (let i = 0; i + 3 < r.p.length; i += 2) this.hashSeg(this.riverCells, [r.p[i], r.p[i + 1], r.p[i + 2], r.p[i + 3], r.w], RIVER.bank + r.w / 2 + 2);
    this.#porta(); this.#digs(); this.#graph();
  }
  hashSeg(map, s, pad = 0) {
    const x0 = Math.floor((Math.min(s[0], s[2]) - pad) / CELL), x1 = Math.floor((Math.max(s[0], s[2]) + pad) / CELL), z0 = Math.floor((Math.min(s[1], s[3]) - pad) / CELL), z1 = Math.floor((Math.max(s[1], s[3]) + pad) / CELL);
    for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) { const k = x * 100003 + z; let a = map.get(k); if (!a) map.set(k, a = []); a.push(s); }
  }
  addSeg(ax, az, bx, bz, kind) { this.hashSeg(this.cells, [ax, az, bx, bz, kind], 0.6); }
  addCircle(x, z, r) { const k = Math.floor(x / CELL) * 100003 + Math.floor(z / CELL); let a = this.circles.get(k); if (!a) this.circles.set(k, a = []); const c = [x, z, r]; a.push(c); return c; }
  dropCircle(c) { const a = this.circles.get(Math.floor(c[0] / CELL) * 100003 + Math.floor(c[1] / CELL)), i = a ? a.indexOf(c) : -1; if (i >= 0) a.splice(i, 1); }
  #porta() { // two solid piers and an open passage between them
    const p = PORTA.p, along = [p[2] - p[0], p[3] - p[1]], L = Math.hypot(...along), u = along.map((v) => v / L), s = (L - PORTA.gap) / 2;
    const q = (i, d) => [p[i] + u[0] * d, p[i + 1] + u[1] * d];
    for (const [a, b] of [[0, s], [L - s, L]]) { const A = q(0, a), B = q(0, b), C = q(6, b), D = q(6, a); for (const [m, n] of [[A, B], [B, C], [C, D], [D, A]]) this.addSeg(m[0], m[1], n[0], n[1], 0); }
  }
  #digs() {
    for (const d of DIGS) for (const b of d.bridges) {
      for (let i = 0; i + 3 < b.p.length; i += 2) {
        const dx = b.p[i + 2] - b.p[i], dz = b.p[i + 3] - b.p[i + 1], l = Math.hypot(dx, dz), nx = dz / l * b.w / 2, nz = -dx / l * b.w / 2;
        for (const s of [1, -1]) this.addSeg(b.p[i] + nx * s, b.p[i + 1] + nz * s, b.p[i + 2] + nx * s, b.p[i + 3] + nz * s, 2);
      }
    }
  }
  /* ---------------------------------------------------------- ground */
  surfaceAt(x, z) { const ix = Math.floor(x - R.x0), iz = Math.floor(z - R.z0); return ix < 0 || iz < 0 || ix >= this.gw || iz >= this.gh ? SURF.field : this.surface[iz * this.gw + ix]; }
  riverDist(x, z) { let d = 99; for (const s of this.riverCells.get(Math.floor(x / CELL) * 100003 + Math.floor(z / CELL)) || []) { const [qx, qz] = near2(x, z, s[0], s[1], s[2], s[3]); d = Math.min(d, Math.hypot(x - qx, z - qz) - s[4] / 2); } return d; }
  /** Natural ground height, bridges ignored. The town is flat in our data; the river bed and the dig are estimates. */
  terrain(x, z) {
    let y = 0; const d = this.riverDist(x, z);
    if (d < RIVER.bank) y = -RIVER.depth * (1 - smooth(0, RIVER.bank, d));
    for (const g of DIGS) if (insidePoly(g.poly, x, z)) { let e = 99; for (let i = 0, n = g.poly.length; i < n; i += 2) { const [qx, qz] = near2(x, z, g.poly[i], g.poly[i + 1], g.poly[(i + 2) % n], g.poly[(i + 3) % n]); e = Math.min(e, Math.hypot(x - qx, z - qz)); } y = -g.depth * smooth(0, 0.8, e); }
    return y;
  }
  /** Height under the wheel, bridges included. */
  groundY(x, z) { const s = this.surfaceAt(x, z); if (s === SURF.wood || s === SURF.asphalt) return 0; return this.terrain(x, z) + (s === SURF.walk ? 0.1 : 0); }
  skyAt(x, z) { const ix = Math.max(0, Math.min(this.kw - 1, Math.floor((x - R.x0) / 2))), iz = Math.max(0, Math.min(this.kh - 1, Math.floor((z - R.z0) / 2))); return this.sky ? this.sky[this.kw * this.kh + iz * this.kw + ix] / 248 : 1; }
  roofAt(x, z) { const ix = Math.floor((x - R.x0) / 2), iz = Math.floor((z - R.z0) / 2); return !this.sky || ix < 0 || iz < 0 || ix >= this.kw || iz >= this.kh ? 0 : this.sky[iz * this.kw + ix] / 5; }
  /** Highest thing standing here, landmarks included once they are loaded (for flying). */
  topAt(x, z) { return Math.max(this.roofAt(x, z), this.tallAt(x, z)); }
  tallAt(x, z) { return this.tall?.get(Math.floor(x / 2) * 100003 + Math.floor(z / 2)) || 0; }
  addTall(pos, idx) { const m = this.tall ||= new Map(), put = (x, y, z) => { if (y < 4) return; const k = Math.floor(x / 2) * 100003 + Math.floor(z / 2); if (y > (m.get(k) || 0)) m.set(k, y); }; for (let i = 0; i < idx.length; i += 3) { const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3, n = Math.min(12, Math.ceil(Math.max(Math.hypot(pos[a] - pos[b], pos[a + 2] - pos[b + 2]), Math.hypot(pos[a] - pos[c], pos[a + 2] - pos[c + 2]), Math.hypot(pos[c] - pos[b], pos[c + 2] - pos[b + 2])) / 1.5)); for (let u = 0; u <= n; u++) for (let v = 0; v <= n - u; v++) { const p = n ? u / n : 0, q = n ? v / n : 0, w = 1 - p - q; put(pos[a] * w + pos[b] * p + pos[c] * q, pos[a + 1] * w + pos[b + 1] * p + pos[c + 1] * q, pos[a + 2] * w + pos[b + 2] * p + pos[c + 2] * q); } } }
  /** Only the walls of buildings, at any height. */
  pushWalls(o, r) { let hit = null; for (let k = 0; k < 2; k++) for (const s of this.cells.get(Math.floor(o.x / CELL) * 100003 + Math.floor(o.z / CELL)) || []) { if (s[4] !== 0) continue; const [qx, qz] = near2(o.x, o.z, s[0], s[1], s[2], s[3]), dx = o.x - qx, dz = o.z - qz, d = Math.hypot(dx, dz); if (d < r) { const m = (r - d) / (d || 1e-6); o.x += dx * m; o.z += dz * m; hit = { x: dx / (d || 1), z: dz / (d || 1), kind: 0 }; } } return hit; }
  keepIn(o) { o.x = Math.max(R.x0 + 4, Math.min(R.x1 - 4, o.x)); o.z = Math.max(R.z0 + 4, Math.min(R.z1 - 4, o.z)); }
  /** Like push, ignoring everything that moves. */
  pushStatic(o, r) { const m = this.obstacles; this.obstacles = []; const h = this.push(o, r); this.obstacles = m; return h; }
  /** Pushes a circle out of whatever it touches. Returns the summed normal, or null. */
  push(o, r) {
    let hit = null;
    for (let pass = 0; pass < 2; pass++) {
      const cx = Math.floor(o.x / CELL), cz = Math.floor(o.z / CELL), touch = (dx, dz, d, rr, kind) => { const k = (rr - d) / (d || 1e-6); o.x += dx * k; o.z += dz * k; hit ||= { x: 0, z: 0, kind }; hit.x += dx / (d || 1); hit.z += dz / (d || 1); };
      for (const s of this.cells.get(cx * 100003 + cz) || []) { const [qx, qz] = near2(o.x, o.z, s[0], s[1], s[2], s[3]), dx = o.x - qx, dz = o.z - qz, d = Math.hypot(dx, dz); if (d < r) touch(dx, dz, d, r, s[4]); }
      for (let z = cz - 1; z <= cz + 1; z++) for (let x = cx - 1; x <= cx + 1; x++) for (const c of this.circles.get(x * 100003 + z) || []) { const dx = o.x - c[0], dz = o.z - c[1], d = Math.hypot(dx, dz); if (d < r + c[2]) touch(dx, dz, d, r + c[2], 3); }
      for (const m of this.obstacles) { const dx = o.x - m.x, dz = o.z - m.z, d = Math.hypot(dx, dz); if (d < r + m.r) touch(dx, dz, d, r + m.r, 4); }
    }
    const e = 3; // the edge of the map turns you back softly
    for (const [v, a, b, k] of [[o.x, R.x0 + e, R.x1 - e, 'x'], [o.z, R.z0 + e, R.z1 - e, 'z']]) if (v < a || v > b) { o[k] = v < a ? a : b; hit ||= { x: 0, z: 0, kind: 5 }; hit[k] += v < a ? 1 : -1; }
    const d = this.riverDist(o.x, o.z); if (d < 1.2 && this.groundY(o.x, o.z) < -1.2) { const g = 0.5, gx = this.riverDist(o.x + g, o.z) - this.riverDist(o.x - g, o.z), gz = this.riverDist(o.x, o.z + g) - this.riverDist(o.x, o.z - g), l = Math.hypot(gx, gz) || 1; o.x += gx / l * 0.1; o.z += gz / l * 0.1; hit ||= { x: 0, z: 0, kind: 6 }; hit.x += gx / l; hit.z += gz / l; }
    if (hit) { const l = Math.hypot(hit.x, hit.z) || 1; hit.x /= l; hit.z /= l; }
    return hit;
  }
  /* ---------------------------------------------------------- streets as a graph */
  #graph() {
    const key = (x, z) => Math.round(x * 5) * 100003 + Math.round(z * 5);
    const deg = new Map(), I = (x, z) => x > R.x0 + 6 && x < R.x1 - 6 && z > R.z0 + 6 && z < R.z1 - 6;
    const use = this.roads.filter((r) => !/motorway|trunk/.test(r.k));
    for (const r of use) for (let i = 0; i < r.p.length; i += 2) { const k = key(r.p[i], r.p[i + 1]); deg.set(k, (deg.get(k) || 0) + (i === 0 || i === r.p.length - 2 ? 1 : 2)); }
    this.nodes = []; this.edges = []; const ids = new Map();
    const node = (x, z) => { const k = key(x, z); if (!ids.has(k)) { ids.set(k, this.nodes.length); this.nodes.push({ x, z, e: [] }); } return ids.get(k); };
    for (const r of use) {
      let run = []; const ring = r.p.length > 12 && r.p[0] === r.p.at(-2) && r.p[1] === r.p.at(-1) && CAR_KINDS.has(r.k); // roundabout: one way
      const close = () => { if (run.length >= 4) { let len = 0; for (let i = 0; i + 3 < run.length; i += 2) len += Math.hypot(run[i + 2] - run[i], run[i + 3] - run[i + 1]); const a = node(run[0], run[1]), b = node(run.at(-2), run.at(-1)), e = { i: this.edges.length, a, b, p: run, len, r, ring }; this.edges.push(e); this.nodes[a].e.push(e.i); this.nodes[b].e.push(e.i); } };
      for (let i = 0; i < r.p.length; i += 2) {
        const x = r.p[i], z = r.p[i + 1]; if (!I(x, z)) { close(); run = []; continue; }
        run.push(x, z); if (run.length >= 4 && deg.get(key(x, z)) > 2) { close(); run = [x, z]; }
      }
      close();
    }
    this.edgeCells = new Map(); for (const e of this.edges) for (let i = 0; i + 3 < e.p.length; i += 2) this.hashSeg(this.edgeCells, [e.p[i], e.p[i + 1], e.p[i + 2], e.p[i + 3], e, i], 24);
  }
  /** Nearest street to a point, preferring one that can be reached: { e, d, x, z, i } */
  nearestEdge(x, z, ok = null, see = false) {
    let best = null;
    for (const s of this.edgeCells.get(Math.floor(x / CELL) * 100003 + Math.floor(z / CELL)) || []) { if (ok && !ok(s[4])) continue; const [qx, qz, t] = near2(x, z, s[0], s[1], s[2], s[3]), d = Math.hypot(x - qx, z - qz) + (see && !this.clear(x, z, qx, qz) ? 40 : 0); if (!best || d < best.d) best = { e: s[4], d, x: qx, z: qz, i: s[5], t }; }
    return best;
  }
  /** True on a carriageway laid over the ground, or on the pavement beside it (the strips of render/ground.js). */
  paved(x, z) {
    for (const s of this.edgeCells.get(Math.floor(x / CELL) * 100003 + Math.floor(z / CELL)) || []) { const r = s[4].r; if (r.centre || r.k === 'footway' || r.k === 'path' || r.k === 'track') continue; const [qx, qz] = near2(x, z, s[0], s[1], s[2], s[3]), dx = x - qx, dz = z - qz, d = Math.hypot(dx, dz), h = r.w / 2; if (d < h + 0.12) return true; if (d < h + 1.75 && r.k !== 'service' && CAR_KINDS.has(r.k) && this.surfaceAt(qx + dx / d * (h + 0.9), qz + dz / d * (h + 0.9)) === SURF.walk) return true; } return false;
  }
  /** True if nothing solid stands between two points. */
  clear(ax, az, bx, bz) {
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / (CELL / 2)));
    for (let i = 0; i <= n; i++) for (const s of this.cells.get(Math.floor((ax + (bx - ax) * i / n) / CELL) * 100003 + Math.floor((az + (bz - az) * i / n) / CELL)) || []) {
      const d = (bx - ax) * (s[3] - s[1]) - (bz - az) * (s[2] - s[0]); if (!d) continue;
      const t = ((s[0] - ax) * (s[3] - s[1]) - (s[1] - az) * (s[2] - s[0])) / d, u = ((s[0] - ax) * (bz - az) - (s[1] - az) * (bx - ax)) / d; if (t > 0 && t < 1 && u >= 0 && u <= 1) return false;
    }
    return true;
  }
  /** First wall met going from a to b: { x, z, d, nx, nz } with the normal towards a, or null. */
  hit(ax, az, bx, bz, kind = 0) {
    const L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(L / (CELL / 2))); let best = null;
    for (let i = 0; i <= n; i++) for (const s of this.cells.get(Math.floor((ax + (bx - ax) * i / n) / CELL) * 100003 + Math.floor((az + (bz - az) * i / n) / CELL)) || []) {
      if (s[4] !== kind) continue; const d = (bx - ax) * (s[3] - s[1]) - (bz - az) * (s[2] - s[0]); if (!d) continue;
      const t = ((s[0] - ax) * (s[3] - s[1]) - (s[1] - az) * (s[2] - s[0])) / d, u = ((s[0] - ax) * (bz - az) - (s[1] - az) * (bx - ax)) / d; if (t <= 0 || t >= 1 || u < 0 || u > 1 || (best && t * L >= best.d)) continue;
      let nx = s[3] - s[1], nz = s[0] - s[2]; const l = Math.hypot(nx, nz), g = (nx * (ax - bx) + nz * (az - bz)) < 0 ? -1 / l : 1 / l; best = { x: ax + (bx - ax) * t, z: az + (bz - az) * t, d: t * L, nx: nx * g, nz: nz * g };
    }
    return best;
  }
  streetName(x, z) { let best = '', bd = 14; for (const s of this.edgeCells.get(Math.floor(x / CELL) * 100003 + Math.floor(z / CELL)) || []) { if (!s[4].r.n) continue; const [qx, qz] = near2(x, z, s[0], s[1], s[2], s[3]), d = Math.hypot(x - qx, z - qz) - s[4].r.w / 2; if (d < bd) { bd = d; best = s[4].r.n; } } return best; }
  /** Shortest way between two nodes; pleasant streets cost less, or with car: streets open to cars. */
  route(from, to, car = false) {
    const cost = { path: 1, cycleway: 0.8, pedestrian: 0.8, residential: 1, track: 1, footway: 1.5, tertiary: 1.4, secondary: 1.8, primary: 2.4, service: 1.5 }, D = new Map([[from, 0]]), P = new Map(), Q = [[0, from]];
    while (Q.length) {
      let m = 0; for (let i = 1; i < Q.length; i++) if (Q[i][0] < Q[m][0]) m = i; const [d, n] = Q.splice(m, 1)[0]; if (n === to) break; if (d > D.get(n)) continue;
      for (const ei of this.nodes[n].e) { const e = this.edges[ei]; if (e.ring && e.a !== n) continue; const o = e.a === n ? e.b : e.a, c = d + e.len * (car ? CAR_KINDS.has(e.r.k) ? e.r.k === 'service' ? 1.8 : 1 : 6 : cost[e.r.k] || 1.2); if (c < (D.get(o) ?? Infinity)) { D.set(o, c); P.set(o, [n, ei]); Q.push([c, o]); } }
    }
    if (!P.has(to) && from !== to) return null;
    const out = []; for (let n = to; n !== from;) { const [q, ei] = P.get(n); out.unshift({ e: this.edges[ei], from: q, to: n }); n = q; } return out;
  }
  nearestNode(x, z) { let b = 0, bd = Infinity; this.nodes.forEach((n, i) => { const d = Math.hypot(n.x - x, n.z - z); if (d < bd && n.e.length) { bd = d; b = i; } }); return b; }
}
export { SURF, FEEL };
