// The island: heights, regions, water, resource nodes, collisions. No rendering here.
import { fbm, noise, hash2, clamp, lerp, smoothstep } from './rng.js';
import { REGIONS, PLACES, LUMI, ROADS, ISLETS } from '../data/regions.js';
import { NODES } from '../data/items.js';

export const HALF = 360, STEP = 2, N = (HALF * 2) / STEP + 1;
export const HOME = { x: PLACES.casa.x, z: PLACES.casa.z };

const SCATTER = {
  pastello: { d: 0.3, t: [['albero1', 5], ['albero2', 2.4], ['albero3', 2], ['cespuglio', 3.6], ['sasso1', 2.4], ['sasso2', 1], ['ciuffo', 3]] },
  carta: { d: 0.52, t: [['pino', 7], ['pino2', 3.5], ['betulla', 3.5], ['fungo', 2], ['origami', 1.6], ['cespuglio', 1], ['sasso2', 1]] },
  acquerello: { d: 0.26, t: [['palma', 5], ['salice', 3], ['canne', 4], ['conchiglia', 2.4], ['cespuglio', 1.6], ['sasso1', 1]] },
  terracotta: { d: 0.24, t: [['cactus', 4], ['argilla', 4], ['rame', 3], ['ciuffo', 1.4], ['sasso2', 1.2]] },
  carboncino: { d: 0.3, t: [['tizzone', 5], ['carbone', 3], ['rame', 1.4], ['cristallo', 2.2], ['sasso2', 1]] },
  bianco: { d: 0.26, t: [['abetebianco', 5], ['ghiaccio', 2.4], ['cristallo', 1.4], ['sasso1', 0.8]] }
};

function pickNode(table, r) {
  const tot = table.reduce((a, t) => a + t[1], 0);
  let k = r * tot;
  for (const t of table) { k -= t[1]; if (k <= 0) return t[0]; }
  return table[0][0];
}

export class World {
  constructor(seed = 7) {
    this.seed = seed;
    this.h = new Float32Array(N * N);
    this.reg = new Uint8Array(N * N);
    this.road = new Uint8Array(N * N);
    this.build();
    this.scatter();
    this.landmarks();
  }

  weights(x, z) {
    const s = this.seed;
    const wx = x + fbm(x * 0.014, z * 0.014, s + 40, 3) * 34, wz = z + fbm(x * 0.014, z * 0.014, s + 60, 3) * 34;
    let tot = 0, best = 0, bi = 0;
    const w = REGIONS.map((r, i) => {
      const d = Math.hypot(wx - r.c[0], wz - r.c[1]) / (100 * r.size);
      const v = Math.exp(-d * d * 3.2) + 1e-6;
      if (v > best) { best = v; bi = i; }
      tot += v;
      return v;
    });
    return { w: w.map((v) => v / tot), i: bi };
  }

  rawHeight(x, z, w) {
    const s = this.seed;
    let h = 0;
    if (w[0] > 0.01) h += w[0] * (6 + 5 * fbm(x * 0.013, z * 0.013, s, 3) + 1.2 * noise(x * 0.05, z * 0.05, s + 3));
    if (w[1] > 0.01) { // folded terraces
      const b = 13 + 15 * fbm(x * 0.011, z * 0.011, s + 5, 3), q = 3.4, k = b / q, f = k - Math.floor(k);
      h += w[1] * ((Math.floor(k) + smoothstep(0.35, 0.65, f)) * q + 0.5 * noise(x * 0.08, z * 0.08, s + 8));
    }
    if (w[2] > 0.01) h += w[2] * (-0.1 + 6.6 * fbm(x * 0.017, z * 0.017, s + 9, 3));
    if (w[3] > 0.01) { // canyon floor and mesas
      const m = fbm(x * 0.016, z * 0.016, s + 14, 3);
      h += w[3] * (9 + 2 * noise(x * 0.03, z * 0.03, s + 15) + 13 * smoothstep(0.14, 0.24, m) + 9 * smoothstep(0.42, 0.5, m));
    }
    if (w[4] > 0.01) { // the volcano
      const c = REGIONS[4].c, d = Math.hypot(x - c[0] + 6, z - c[1] + 4);
      const cone = 44 * Math.pow(clamp(1 - d / 84, 0, 1), 1.25) - 20 * smoothstep(20, 8, d);
      h += w[4] * (12 + cone + 4.5 * fbm(x * 0.03, z * 0.03, s + 20, 3));
    }
    if (w[5] > 0.01) h += w[5] * (30 + 13 * Math.abs(fbm(x * 0.014, z * 0.014, s + 25, 4)) * 2 + 3 * noise(x * 0.04, z * 0.04, s + 27));
    return h;
  }

  build() {
    const { h, reg, road, seed } = this;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = i * STEP - HALF, z = j * STEP - HALF, k = j * N + i;
      const { w, i: ri } = this.weights(x, z);
      reg[k] = ri;
      const r = Math.hypot(x, z) + 46 * fbm(x * 0.010, z * 0.012, seed + 70, 3);
      const isle = smoothstep(338, 286, r);
      h[k] = lerp(-9, this.rawHeight(x, z, w), isle);
    }
    // islets offshore: only a swimmer, a flyer or a brave pair of lungs gets there
    for (const p of ISLETS) this.stamp(p.x, p.z, 26, (d, cur) => Math.max(cur, lerp(3.1, -9, smoothstep(7, 26, d))));
    // levelled places
    const flats = [...Object.values(PLACES).map((p) => ({ x: p.x, z: p.z, r: p.flat })), ...LUMI.map((l) => ({ x: l.x, z: l.z, r: 8 }))];
    this.flats = flats;
    for (const f of flats) {
      const y = Math.max(1.6, this.sample(f.x, f.z));
      f.y = y;
      this.stamp(f.x, f.z, f.r + 16, (d, cur) => lerp(y, cur, smoothstep(f.r, f.r + 16, d)));
    }
    // roads: sampled, smoothed, then blended in
    for (const line of ROADS) {
      const pts = [];
      for (let a = 0; a < line.length - 1; a++) {
        const [x0, z0] = line[a], [x1, z1] = line[a + 1], L = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(L / 3);
        for (let t = 0; t < n + (a === line.length - 2 ? 1 : 0); t++) {
          const u = t / n, wob = Math.sin(u * Math.PI) * 5 * noise((x0 + x1) * 0.1 + u * 2, z0 * 0.1, seed + 80);
          pts.push([lerp(x0, x1, u) + (z1 - z0) / L * wob, lerp(z0, z1, u) - (x1 - x0) / L * wob, 0]);
        }
      }
      for (const p of pts) p[2] = Math.max(1.1, this.sample(p[0], p[1]));
      for (let it = 0; it < 26; it++) for (let a = 1; a < pts.length - 1; a++) pts[a][2] = (pts[a - 1][2] + pts[a][2] * 2 + pts[a + 1][2]) / 4;
      const src = Float32Array.from(h), wgt = new Float32Array(N * N), acc = new Float32Array(N * N);
      for (const [x, z, y] of pts) this.each(x, z, 14, (k, d) => {
        const w = Math.exp(-d * d / 9);
        wgt[k] += w; acc[k] += y * w;
        if (d < 3.2) road[k] = Math.max(road[k], Math.round(255 * smoothstep(3.4, 1.6, d)));
        src[k] = Math.max(src[k], -99);
      });
      for (let k = 0; k < wgt.length; k++) if (wgt[k] > 1e-6) h[k] = lerp(h[k], acc[k] / wgt[k], clamp(wgt[k] * 1.4, 0, 1));
    }
    for (const f of flats) this.stamp(f.x, f.z, f.r, (d, cur) => lerp(f.y, cur, smoothstep(f.r * 0.8, f.r, d)));
  }

  each(x, z, r, fn) {
    const i0 = Math.max(0, Math.ceil((x - r + HALF) / STEP)), i1 = Math.min(N - 1, Math.floor((x + r + HALF) / STEP));
    const j0 = Math.max(0, Math.ceil((z - r + HALF) / STEP)), j1 = Math.min(N - 1, Math.floor((z + r + HALF) / STEP));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const d = Math.hypot(i * STEP - HALF - x, j * STEP - HALF - z);
      if (d <= r) fn(j * N + i, d);
    }
  }

  stamp(x, z, r, fn) { this.each(x, z, r, (k, d) => { this.h[k] = fn(d, this.h[k]); }); }

  /** Terrain height, matching the triangles of the rendered mesh. */
  sample(x, z) {
    const u = clamp((x + HALF) / STEP, 0, N - 1.001), v = clamp((z + HALF) / STEP, 0, N - 1.001);
    const i = Math.floor(u), j = Math.floor(v), fx = u - i, fz = v - j, k = j * N + i, h = this.h;
    const a = h[k], b = h[k + 1], c = h[k + N], d = h[k + N + 1];
    return fx + fz < 1 ? a + (b - a) * fx + (c - a) * fz : d + (c - d) * (1 - fx) + (b - d) * (1 - fz);
  }

  slope(x, z) {
    const e = 1.2;
    return Math.hypot(this.sample(x + e, z) - this.sample(x - e, z), this.sample(x, z + e) - this.sample(x, z - e)) / (2 * e);
  }

  regionAt(x, z) {
    const i = clamp(Math.round((x + HALF) / STEP), 0, N - 1), j = clamp(Math.round((z + HALF) / STEP), 0, N - 1);
    return this.reg[j * N + i];
  }

  roadAt(x, z) {
    const i = clamp(Math.round((x + HALF) / STEP), 0, N - 1), j = clamp(Math.round((z + HALF) / STEP), 0, N - 1);
    return this.road[j * N + i] / 255;
  }

  scatter() {
    const S = 5.5, n = Math.floor((HALF * 2) / S);
    this.nodes = [];
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const r = (k) => hash2(i, j, this.seed * 31 + k);
      const x = (i + 0.15 + 0.7 * r(1)) * S - HALF, z = (j + 0.15 + 0.7 * r(2)) * S - HALF;
      const y = this.sample(x, z);
      if (y < 0.5) continue;
      const reg = REGIONS[this.regionAt(x, z)], t = SCATTER[reg.id];
      const grove = 0.35 + 1.5 * smoothstep(-0.25, 0.45, fbm(x * 0.02, z * 0.02, this.seed + 90, 2));
      if (r(3) > t.d * grove || this.roadAt(x, z) > 0.02 || this.slope(x, z) > 0.75) continue;
      if (this.flats.some((f) => Math.hypot(f.x - x, f.z - z) < f.r + 2)) continue;
      const type = pickNode(t.t, r(4)), def = NODES[type];
      this.nodes.push({ id: j * n + i, type, x, z, y, rot: r(5) * 6.283, s: 0.82 + 0.4 * r(6), r: def.r });
    }
    // the clearing at home always offers a first tree, rocks and berries
    const home = [['albero1', -23, -9], ['albero3', -25, 1], ['albero1', -21, -17], ['sasso1', 22, -12], ['sasso1', 25, -4], ['cespuglio', 13, -23], ['cespuglio', 18, -20], ['ciuffo', 6, -25], ['ciuffo', 9, -27], ['ciuffo', -9, -25], ['albero2', -16, -24], ['cespuglio', -26, 9], ['sasso1', 27, 5]];
    home.forEach(([type, dx, dz], i) => {
      const x = HOME.x + dx, z = HOME.z + dz;
      this.nodes.push({ id: 900000 + i, type, x, z, y: this.sample(x, z), rot: i * 1.7, s: 1, r: NODES[type].r });
    });
    this.grid = new Map();
    this.byId = new Map();
    for (const nd of this.nodes) { this.byId.set(nd.id, nd); this.put(nd); }
  }

  key(x, z) { return Math.floor((x + HALF) / 12) * 100 + Math.floor((z + HALF) / 12); }
  put(o) { const k = this.key(o.x, o.z); if (!this.grid.has(k)) this.grid.set(k, []); this.grid.get(k).push(o); }

  near(x, z, r, fn) {
    const a = Math.floor((x - r + HALF) / 12), b = Math.floor((x + r + HALF) / 12), c = Math.floor((z - r + HALF) / 12), d = Math.floor((z + r + HALF) / 12);
    for (let i = a; i <= b; i++) for (let j = c; j <= d; j++) {
      const cell = this.grid.get(i * 100 + j);
      if (cell) for (const o of cell) { const q = Math.hypot(o.x - x, o.z - z); if (q <= r) fn(o, q); }
    }
  }

  /** Solid scenery that is not harvestable. */
  landmarks() {
    this.props = [];
    const add = (model, x, z, r, o = {}) => { const p = { model, x, z, y: this.sample(x, z), r, rot: 0, s: 1, solid: true, ...o }; this.props.push(p); if (r) this.put(p); };
    for (const [id, p] of Object.entries(PLACES)) if (p.model) add(p.model, p.x, p.z, { matita: 1.7, barca: 2.6, calamaio: 3.8, anfora: 3.4, arco: 0, pastelli: 1.6 }[p.model], { rot: p.rot || 0, place: id });
    const A = PLACES.arco;
    for (const s of [-1, 1]) add(null, A.x + Math.cos(A.rot) * 4 * s, A.z - Math.sin(A.rot) * 4 * s, 1.6);
    add('casa', HOME.x, HOME.z + 26, 0, { rot: Math.PI });
    for (const [dx, dz] of [[-1.6, 25], [1.6, 25], [-1.6, 27.4], [1.6, 27.4], [0, 26]]) add(null, HOME.x + dx, HOME.z + dz, 1.45);
    for (const l of LUMI) add('lume', l.x, l.z, 0.7, { lume: l.id });
    const organ = PLACES.arena_carboncino;
    add('organo', organ.x, organ.z - 8, 0, { s: 1 });
    for (let i = -5; i <= 5; i++) { const a = i * 0.25; add(null, organ.x + Math.sin(a) * 7, organ.z - 8 - Math.cos(a) * 7 + 3, 0.9); }
    const door = PLACES.arena_bianco;
    add('porta', door.x, door.z - 14, 0, { door: true });
    for (const s of [-0.6, 0, 0.6]) add(null, door.x + s, door.z - 14, 0.5);
    // arenas: a ring of giant household things, with a gap to walk in
    const SET = {
      pastello: [['forbicione', 1.0], ['rocchetto', 1.3], ['ceppo', 1.2], ['forbicione', 0.8], ['rocchetto', 1.3], ['forbicione', 1.0], ['rocchetto', 1.2], ['pastelli', 1.6]],
      carta: [['cuscini', 1.9], ['origami', 1.5], ['cuscini', 1.7], ['cuscini', 2.0], ['origami', 1.5], ['cuscini', 1.7], ['cuscini', 1.9]],
      acquerello: [['candela', 1.4], ['barca', 2.0], ['candela', 1.3], ['conchiglia', 1.2], ['candela', 1.4], ['barca', 2.0], ['candela', 1.3]],
      terracotta: [['cubi', 1.8], ['palla', 1.4], ['cubi', 1.7], ['trottola', 1.5], ['cubi', 1.8], ['palla', 1.3], ['trottola', 1.5], ['cubi', 1.7]],
      carboncino: [['candela', 1.4], ['candela', 1.3], ['basalto', 1.5], ['candela', 1.4], ['basalto', 1.4], ['candela', 1.3]],
      bianco: [['cartaccia', 1.4], ['cartaccia', 1.6], ['cartaccia', 1.3], ['cartaccia', 1.6], ['cartaccia', 1.4], ['cartaccia', 1.5]]
    };
    for (const [id, p] of Object.entries(PLACES)) {
      if (!p.arena) continue;
      const list = SET[p.arena], c = REGIONS.find((q) => q.id === p.arena).c, way = p.arena === 'bianco' ? 0 : Math.atan2(c[0] - p.x, c[1] - p.z), gap = p.arena === 'carboncino' || p.arena === 'bianco' ? 1.9 : 0.75;
      list.forEach(([model, r], i) => {
        const span = 6.283 - gap * (p.arena === 'carboncino' || p.arena === 'bianco' ? 2 : 1), n = list.length;
        let a;
        if (span < 3.5) { const half = n / 2, side = i < half ? 1 : -1, k = i % half; a = way + side * (0.62 + k * 0.62); } else a = way + gap / 2 + span * (i + 0.5) / n;
        const d = p.flat - 1.2 + hash2(i, p.x, 21) * 1.6, s = 0.9 + hash2(i, p.z, 22) * 0.3;
        add(model, p.x + Math.sin(a) * d, p.z + Math.cos(a) * d, r * s, { rot: a + 3.1416 + (hash2(i, p.x, 23) - 0.5) * 0.9, s, place: id });
      });
    }
    // region dressing: pinnacles, basalt, standing crayons
    const ring = (model, reg, count, r, k, smin = 0.8, smax = 1.3) => {
      const c = REGIONS[reg].c;
      for (let i = 0; i < count; i++) {
        const a = hash2(i, k, 5) * 6.283, d = 25 + hash2(i, k, 6) * 75, x = c[0] + Math.cos(a) * d, z = c[1] + Math.sin(a) * d, y = this.sample(x, z);
        if (y < 1 || this.regionAt(x, z) !== reg || this.roadAt(x, z) > 0 || this.flats.some((f) => Math.hypot(f.x - x, f.z - z) < f.r + r + 2) || LUMI.some((l) => Math.hypot(l.x - x, l.z - z) < 12)) continue;
        const s = lerp(smin, smax, hash2(i, k, 7));
        add(model, x, z, r * s, { rot: a * 3, s });
      }
    };
    ring('pinnacolo', 3, 26, 1.5, 11, 0.7, 1.7);
    ring('basalto', 4, 24, 1.3, 12, 0.7, 1.6);
    ring('pastelli', 0, 5, 1.6, 13, 0.5, 0.8);
    ring('origami', 1, 10, 1.6, 14, 1.4, 2.2);
    ring('ghiaccio', 5, 18, 1.2, 15, 1, 2);
    // discoveries
    this.finds = ISLETS.map((p, i) => ({ id: `isola${i}`, kind: 'forziere', lock: false, buried: false, region: p.tier, x: p.x, z: p.z, y: this.sample(p.x, p.z) }));
    REGIONS.forEach((r, ri) => {
      let made = 0;
      for (let i = 0; made < 7 && i < 200; i++) {
        const a = hash2(i, ri, 21) * 6.283, d = 18 + hash2(i, ri, 22) * 78, x = r.c[0] + Math.cos(a) * d, z = r.c[1] + Math.sin(a) * d, y = this.sample(x, z);
        if (y < 0.9 || this.regionAt(x, z) !== ri || this.slope(x, z) > 0.45 || Math.hypot(x - HOME.x, z - HOME.z) < 36) continue;
        if (this.finds.some((f) => Math.hypot(f.x - x, f.z - z) < 24)) continue;
        let clear = true;
        this.near(x, z, 3, () => { clear = false; });
        if (!clear) continue;
        this.finds.push({ id: `${r.id}${made}`, kind: made < 4 ? 'pagina' : 'forziere', lock: made === 5, buried: made === 6, region: ri, x, z, y });
        made++;
      }
    });
  }

  /** Pushes a circle out of trees, rocks and landmarks. `gone` skips felled nodes. */
  collide(p, r, gone) {
    this.near(p.x, p.z, 6, (o, d) => {
      if (!o.r || (gone && o.id !== undefined && gone.has(o.id))) return;
      const m = o.r * (o.s || 1) + r;
      if (d < m) { if (d < 1e-4) { p.x += m; return; } p.x = o.x + (p.x - o.x) / d * m; p.z = o.z + (p.z - o.z) / d * m; }
    });
  }
}
