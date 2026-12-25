/** Builds the city on screen from the same layout the simulation walks on: façades in chunks, furniture in batches. */
import { Merge, PropBatch, boxModule } from './static.js';
import { GROUND_FLOOR, FLOOR } from '../data/city.js';
import { Rng } from '../core/math.js';
import { doorBay } from '../data/doors.js';

const CELL = 25, WATER = 18, KEY = (a, b) => a * 4096 + b;
const M = { zinc: boxModule(0x76828c, 9), stone: boxModule(0xb4a78c, 1), coping: boxModule(0xc4b79c, 1), brick: boxModule(0x8a4f3c, 11), wood: boxModule(0x7a5a3a, 8), iron: boxModule(0x2e3c3a, 3), dark: boxModule(0x4a443c, 1), slab: boxModule(0x958c7c, 1, 4), cobble: boxModule(0x6f6b66, 10, 4), water: boxModule(0x1d3a3a, WATER, 4), roof: boxModule(0x76828c, 9, 4), glass: boxModule(0x9fc4c0, 15), copper: boxModule(0x5d8d7e, 14), earth: boxModule(0x5a4d3a, 0, 4), grass: boxModule(0x56683a, 12, 4), flag: boxModule(0x5f574c, 1, 4) };
export const UNDER = 236; // beyond this z there are only cellars, and they are drawn alone
/** What a solid without a model of its own looks like. */
const SKIN = { stone: M.stone, brick: M.brick, wood: M.wood, iron: M.iron, dark: M.dark, zinc: M.zinc, glass: M.glass, copper: M.copper, coping: M.coping };
const STONES = [[1, 1, 1], [1.03, 0.98, 0.92], [0.92, 0.93, 0.95], [1.0, 0.95, 0.84], [0.86, 0.84, 0.82], [1.06, 1.03, 0.98]], BRICKS = [[1, 1, 1], [0.86, 0.9, 0.95], [1.12, 1.02, 0.9], [0.95, 0.8, 0.74]], WOODS = [[1, 1, 1], [0.75, 0.9, 1.1], [1.2, 0.95, 0.8], [0.8, 1.05, 0.85], [1.15, 1.15, 1.1]];

export class CityView {
  constructor(engine, layout, pack, world) { this.engine = engine; this.layout = layout; this.pack = pack; this.world = world; this.cells = new Map(); this.batches = []; this.plan(); this.furnish(); this.tris = 0; this.t = 0; }
  cell(x, z) { const under = z > UNDER, i = Math.floor(x / CELL) + 64, j = Math.floor(z / CELL) + 64, k = KEY(i, j + (under ? 1024 : 0)); let c = this.cells.get(k); if (!c) this.cells.set(k, c = { x: (i - 64 + 0.5) * CELL, z: (j - 64 + 0.5) * CELL, ox: (i - 64) * CELL, oz: (j - 64) * CELL, bays: [], raw: [], far: [], under, lod: [null, null, null] }); return c; }

  /** Long walls and wide floors are cut into pieces, so that what is behind the camera costs nothing. */
  box(mod, x, y, z, yaw, w, h, d, tint = null) { const n = Math.ceil(w / 14), m = Math.ceil(d / 14), c = Math.cos(yaw), s = Math.sin(yaw); for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const lx = ((i + 0.5) / n - 0.5) * w, lz = ((j + 0.5) / m - 0.5) * d, px = x + lx * c + lz * s, pz = z - lx * s + lz * c; this.cell(px, pz).raw.push([mod, px, y, pz, yaw, w / n, h, d / m, tint]); } }

  /** Splits the layout into cells once; geometry is made later, when somebody gets near. */
  plan() {
    const L = this.layout, houses = L.solids.filter((s) => s.kind === 'house'), inside = (x, z, y) => houses.some((s) => { const c = Math.cos(s.yaw), n = Math.sin(s.yaw), dx = x - s.x, dz = z - s.z; return Math.abs(dx * c - dz * n) < s.hx - 0.05 && Math.abs(dx * n + dz * c) < s.hz - 0.05 && y < s.y1 - 0.5; });
    for (const b of L.buildings) {
      const r = new Rng(b.seed), brick = b.style === 'brick', works = b.style === 'works', tint = { 1: STONES[r.int(STONES.length)], 11: BRICKS[r.int(BRICKS.length)], 8: WOODS[r.int(WOODS.length)], 9: [0.94 + r.next() * 0.14, 0.96 + r.next() * 0.1, 1] };
      const pre = brick ? 'br' : 'st', seed = r.int(1000);
      [[0, b.w, b.d], [Math.PI, b.w, b.d], [-Math.PI / 2, b.d, b.w], [Math.PI / 2, b.d, b.w]].forEach(([a, len, dep], side) => {
        const yaw = b.yaw + a, c = Math.cos(yaw), s = Math.sin(yaw), n = Math.max(1, Math.round(len / 3)), sx = len / n / 3, door = side ? -1 : (r.next(), doorBay(b)), shops = !side && (b.shop || r.chance(brick ? 0.25 : 0.5));
        const put = (mod, lx, lz, y, kx = sx, ky = 1) => { const x = b.x + lx * c + lz * s, z = b.z - lx * s + lz * c; this.cell(x + s * 0.2, z + c * 0.2).bays.push([mod, x, y, z, yaw, kx, ky, tint, seed + this.cells.size]); };
        const roofed = b.roof === 'mansard';
        for (let i = 0; i < n; i++) {
          const lx = (i + 0.5) * len / n - len / 2, wx = b.x + lx * c + (dep / 2 + 0.7) * s, wz = b.z - lx * s + (dep / 2 + 0.7) * c;
          const open = (y) => !inside(wx, wz, y);
          if (works) { for (let f = 0; f * 2 < b.floors; f++) if (open(b.y + f * 7.2 + 3)) put('wk_bay', lx, dep / 2, b.y + f * 7.2); } else {
            if (open(b.y + 2)) put(side === 0 ? (i === door ? pre + '_door' : shops && !brick ? 'st_shop' : shops && brick && i % 2 ? 'st_shop' : pre + '_ground') : pre + '_ground', lx, dep / 2, b.y);
            for (let f = 1; f < b.floors; f++) { const y = b.y + GROUND_FLOOR + (f - 1) * FLOOR; if (!open(y + 1.5)) continue; const k = brick ? 'br_win' : side >= 2 && (i + f + seed) % 3 === 0 ? 'st_plain' : (f === 1 || f === b.floors - 1 && b.floors > 4) && !side ? 'st_balcony' : 'st_win'; put(k, lx, dep / 2, y); if (!brick) put('st_band', lx, dep / 2, y); }
            if (open(b.y + b.h - 1)) put(pre + '_cornice', lx, dep / 2, b.y + b.h);
          }
        }
        if (roofed) { const w = len - 1.98, m = Math.max(1, Math.round(w / 3)); for (let i = 0; i < m; i++) { const lx = (i + 0.5) * w / m - w / 2; put(side < 2 && i % 2 === seed % 2 && m > 1 ? 'rf_dormer' : 'rf_bay', lx, dep / 2, b.y + b.h, w / m / 3); put('rf_edge', lx, dep / 2, b.y + b.h, w / m / 3); } }
      });
      { const f = this.cell(b.x, b.z).far, wall = brick ? M.brick : works ? M.copper : M.stone; f.push([wall, b.x, b.y + b.h / 2 - 1, b.z, b.yaw, b.w, b.h + 2, b.d, tint, 0]); if (b.roof === 'mansard') f.push([M.zinc, b.x, b.y + b.h + 1.4, b.z, b.yaw, b.w - 1.6, 2.8, b.d - 1.6, tint, 0]);
        if (!works) for (const [a, len, dep] of [[0, b.w, b.d], [Math.PI, b.w, b.d], [-Math.PI / 2, b.d, b.w], [Math.PI / 2, b.d, b.w]]) { const yaw = b.yaw + a, c = Math.cos(yaw), s = Math.sin(yaw), n = Math.max(1, Math.round(len / 3)); for (let i = 0; i < n; i++) { const lx = (i + 0.5) * len / n - len / 2, lz = dep / 2 + 0.06, x = b.x + lx * c + lz * s, z = b.z - lx * s + lz * c; for (let q = 1; q < b.floors; q++) { const y = b.y + GROUND_FLOOR + (q - 1) * FLOOR + 1.7; if (!inside(x + s * 0.5, z + c * 0.5, y)) f.push([PANE, x, y, z, yaw, 1.15, 1.9, 1, null, seed + i * 7 + q * 13]); } } } }
      const c = this.cell(b.x, b.z); c.raw.push([M.roof, b.x, b.y + b.h - 0.49, b.z, b.yaw, b.w - 0.1, 1, b.d - 0.1, tint]); if (b.roof === 'mansard') c.raw.push([M.roof, b.x, b.y + b.h + 2.8 - 0.5, b.z, b.yaw, b.w - 2.2, 1, b.d - 2.2, tint]);
      if (works) for (let i = -1; i <= 1; i++) { c.raw.push([M.glass, b.x + Math.cos(b.yaw) * i * 6, b.y + b.h + 0.6, b.z - Math.sin(b.yaw) * i * 6, b.yaw, 3, 1.2, b.d * 0.8, null]); }
    }
    for (const s of L.solids) {
      if (s.model || s.r && s.kind !== 'stone' || ['house', 'chimney', 'post', 'rail'].includes(s.kind) || s.kind === 'zinc' && s.b === undefined && !s.show) continue;
      if (s.hide || s.kind === 'pillar' || s.kind === 'edge') continue; if (s.terr) { this.box(M.stone, s.x, (s.y0 + s.y1) / 2 - 0.02, s.z, 0, s.hx * 2, s.y1 - s.y0 - 0.04, s.hz * 2); this.box(M.cobble, s.x, s.y1 - 0.5, s.z, 0, s.hx * 2, 1, s.hz * 2); for (const [x, z, w, d] of [[s.x, s.z - s.hz, s.hx * 2 + 0.3, 0.36], [s.x - s.hx, s.z, 0.36, s.hz * 2], [s.x + s.hx, s.z, 0.36, s.hz * 2]]) this.box(M.coping, x, s.y1 - 0.1, z, 0, w, 0.24, d); continue; } if (s.top) { this.cell(s.x, s.z).raw.push([M.cobble, s.x, s.y1 - 0.5, s.z, s.yaw || 0, s.hx * 2, 1, s.hz * 2, null]); continue; } const mod = SKIN[s.kind] || M.stone; if (!s.show && !s.wall && s.kind !== 'stone') continue;
      if (s.y2 !== undefined) { this.ramps ??= []; this.ramps.push(s); continue; }
      const h = s.y1 - s.y0; this.box(mod, s.x, (s.y0 + s.y1) / 2, s.z, s.yaw || 0, s.hx * 2, h, s.hz * 2, s.tint || null); if (s.walk) this.box(M.coping, s.x, s.y1 - 0.08, s.z, s.yaw || 0, s.hx * 2 + 0.2, 0.2, s.hz * 2 + 0.2);
      if (s.wall) this.box(M.coping, s.x, s.y1 + 0.06, s.z, s.yaw || 0, s.hx * 2 + 0.24, 0.14, s.hz * 2 + 0.24);
    }
    // ground: cobbles, pavements along the houses, quays round the water
    const b = L.bounds, wet = (x, z) => L.pits.some((p) => Math.abs(x - p.x) < p.hx && Math.abs(z - p.z) < p.hz);
    const xs = cuts(b.x0, b.x1, L.pits.flatMap((p) => [p.x - p.hx, p.x + p.hx])), zs = cuts(b.z0, b.z1, [UNDER, ...L.pits.flatMap((p) => [p.z - p.hz, p.z + p.hz])]);
    for (let i = 0; i + 1 < xs.length; i++) for (let j = 0; j + 1 < zs.length; j++) { const x = (xs[i] + xs[i + 1]) / 2, z = (zs[j] + zs[j + 1]) / 2; if (!wet(x, z)) this.cell(x, z).raw.push([z > UNDER ? M.flag : M.cobble, x, -0.5, z, 0, xs[i + 1] - xs[i], 1, zs[j + 1] - zs[j], null]); }
    for (const q of L.buildings) { if (q.y > 0.5) continue; const n = Math.ceil(q.w / 6); for (let i = 0; i < n; i++) { const lx = (i + 0.5) * q.w / n - q.w / 2, c = Math.cos(q.yaw), s = Math.sin(q.yaw), d = q.d / 2 + 1.1, x = q.x + lx * c + d * s, z = q.z - lx * s + d * c; if (!wet(x, z)) this.cell(x, z).raw.push([M.slab, x, q.y - 0.475, z, q.yaw, q.w / n, 1, 2.2, null], [M.coping, q.x + lx * c + (d + 1.15) * s, q.y - 0.05, q.z - lx * s + (d + 1.15) * c, q.yaw, q.w / n, 0.16, 0.22, null]); } }
    for (const p of L.pits) {
      if (p.dry) continue; const D = -p.bottom;
      for (const [x, z, w, d, yaw] of [[p.x - p.hx, p.z, 0.5, p.hz * 2, 0], [p.x + p.hx, p.z, 0.5, p.hz * 2, 0], [p.x, p.z - p.hz, p.hx * 2, 0.5, 0], [p.x, p.z + p.hz, p.hx * 2, 0.5, 0]]) { const along = w > d ? w : d, n = Math.ceil(along / 8); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n - 0.5, cx = x + (w > d ? t * w : 0), cz = z + (w > d ? 0 : t * d), W = w > d ? w / n : 0.5, H = w > d ? 0.5 : d / n; const c = this.cell(cx, cz); c.raw.push([M.dark, cx, -D / 2 - 0.02, cz, 0, W, D, H, null], [M.coping, cx, 0.02, cz, 0, W + (w > d ? 0 : 0.35), 0.14, H + (w > d ? 0.35 : 0), null]); } }
      const nx = Math.ceil(p.hx * 2 / 14), nz = Math.ceil(p.hz * 2 / 14); for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const x = p.x - p.hx + (i + 0.5) * p.hx * 2 / nx, z = p.z - p.hz + (j + 0.5) * p.hz * 2 / nz; this.cell(x, z).raw.push([M.water, x, p.water - 0.5, z, 0, p.hx * 2 / nx, 1, p.hz * 2 / nz, null]); }
    }
    for (const q of L.patches) { this.box(M.grass, q.x, q.y - 0.46, q.z, 0, q.w, 1, q.d); for (const [x, z, w, d] of [[q.x, q.z - q.d / 2, q.w + 0.2, 0.2], [q.x, q.z + q.d / 2, q.w + 0.2, 0.2], [q.x - q.w / 2, q.z, 0.2, q.d], [q.x + q.w / 2, q.z, 0.2, q.d]]) this.box(M.coping, x, q.y - 0.02, z, 0, w, 0.24, d); }
    for (const q of L.pipes) { const n = Math.max(1, Math.round((q.y1 - q.y0) / 3)), h = (q.y1 - q.y0) / n; for (let i = 0; i < n; i++) this.cell(q.x, q.z).bays.push(['pipe', q.x, q.y0 + i * h, q.z, q.yaw, 1, h / 3, null, 0]); }
  }

  furnish() {
    const L = this.layout, by = {}; const add = (k, q) => (by[k] ??= []).push(q);
    L.lamps.forEach((l, i) => add(l.wall ? 'wall_lamp' : 'lamp', { x: l.x, y: l.wall ? l.y + l.h - 0.2 : l.y, z: l.z, yaw: l.yaw || i, s: l.wall ? 1 : l.h / 4.3, i, rad: 4 }));
    for (const h of L.hydrants) add('hydrant', { x: h.x, y: h.y, z: h.z, yaw: h.yaw });
    for (const p of L.props) if (this.pack.props[p.k]) add(p.k, { x: p.x, y: p.y + (p.dy || 0), z: p.z, yaw: p.yaw, s: p.k === 'gasometer' ? p.r / 10 : p.s, rad: BIG[p.k] || 3, glow: 1, p });
    for (const b of L.buildings) for (const c of b.chimneys || []) add('chimney', { ...c, yaw: b.yaw, rad: 4 });
    for (const h of L.herbs) add(h.k, { x: h.x, y: h.y, z: h.z, yaw: h.x * 7, s: 1.35, herb: h, rad: 1 });
    for (const c of L.chests) add('chest', { x: c.x, y: c.y, z: c.z, yaw: c.yaw, chest: c, rad: 1 });
    for (const z of L.zips) { add('zippost', { x: z.a.x, y: z.a.y - 2.1, z: z.a.z, yaw: Math.atan2(z.b.x - z.a.x, z.b.z - z.a.z), rad: 2 }); add('zippost', { x: z.b.x, y: z.b.y - 2.1, z: z.b.z, yaw: Math.atan2(z.a.x - z.b.x, z.a.z - z.b.z), rad: 2 }); }
    for (const [k, list] of Object.entries(by)) { const [hi, lo] = this.pack.props[k], near = NEAR[k] || 26, mk = (mod, lod) => { const b = new PropBatch(mod, list, k === 'tree' ? { SWAY: 1 } : {}); b.k = k; b.lod = lod; b.near = near; this.engine.scene.add(b.mesh); this.engine.casters.add(b.shadow); this.batches.push(b); return b; }; mk(hi, 0); mk(lo, 1); }
    this.lists = by;
  }

  build(c, lod) {
    const m = new Merge(64, c.ox, c.oz, lod === 2 ? 2000 : 9000); if (lod === 2) for (const [mod, x, y, z, yaw, sx, sy, sz, tint, seed] of c.far) m.add(mod, x, y, z, yaw, sx, sy, sz, tint, seed); if (lod < 2) for (const [k, x, y, z, yaw, sx, sy, tint, seed] of c.bays) m.add((this.pack.modules[k] || this.pack.props[k])[lod], x, y, z, yaw, sx, sy, 1, tint, seed + Math.round(x * 3 + y * 5 + z * 7));
    for (const [mod, x, y, z, yaw, sx, sy, sz, tint] of c.raw) if (lod < 2 || sx > 9 || sz > 9) m.add(mod, x, y, z, yaw, sx, sy, sz, tint);
    if (this.ramps) for (const s of this.ramps) if (Math.floor(s.x / CELL) * CELL === c.ox && Math.floor(s.z / CELL) * CELL === c.oz && !s.model) m.add(rampModule(s), s.x, 0, s.z, s.yaw || 0);
    const r = m.mesh(); if (r) { this.engine.scene.add(r.mesh); this.engine.casters.add(r.shadow); r.shadow.visible = false; } return r || { mesh: {}, shadow: {}, tris: 0, dispose() {} };
  }

  /** Called every frame: shows the right detail, builds at most one chunk. Returns how many are still missing nearby. */
  update(cam, frustum, q, budget = 1) {
    const near = q.near, mid = q.mid || 95, under = cam.z > UNDER; let todo = [], tris = 0;
    for (const c of this.cells.values()) {
      const dx = Math.max(Math.abs(c.x - cam.x) - CELL / 2, 0), dz = Math.max(Math.abs(c.z - cam.z) - CELL / 2, 0), d = Math.hypot(dx, dz), want = c.under !== under ? -1 : d < near ? 0 : d < mid ? 1 : 2;
      if (c.under !== under) { for (const l of c.lod) if (l) l.mesh.visible = l.shadow.visible = false; continue; }
      if (d < near + 12 && !c.lod[0]) todo.push([d, c, 0]); if (d < mid + 15 && !c.lod[1]) todo.push([d + 0.5, c, 1]); if (!c.lod[2]) todo.push([d * 0.3 + 30, c, 2]);
      let use = want; if (!c.lod[use]) use = c.lod[1] ? 1 : c.lod[2] ? 2 : c.lod[0] ? 0 : -1;
      for (let i = 0; i < 3; i++) if (c.lod[i]) { const on = i === use; c.lod[i].mesh.visible = on; c.lod[i].shadow.visible = i === 1 && d < 42; if (on) tris += c.lod[i].tris; }
      if (d > near + 60 && c.lod[0]) this.drop(c, 0); if (d > mid + 70 && c.lod[1]) this.drop(c, 1);
    }
    todo.sort((a, b) => a[0] - b[0]); for (let i = 0; i < Math.min(budget, todo.length); i++) { const [, c, l] = todo[i]; c.lod[l] = this.build(c, l); if (l === 2) { c.lod[2].mesh.visible = false; if (c.lod[2].shadow) c.lod[2].shadow.visible = false; budget += budget < 6 ? 1 : 0; } }
    // furniture is sorted again a few times a second, or when the view turns
    this.t++; if (this.t % 3 === 0 || budget > 2) for (const b of this.batches) { b.under = under; if (b.lod === 0) { b.pick(cam, b.near, frustum); } else { for (const e of b.all) e.min = b.near; b.pick(cam, FAR[b.k] || 85, frustum); for (const e of b.all) e.min = 0; } }
    this.tris = tris; return todo.filter((t) => t[0] < 60).length;
  }
  drop(c, l) { const r = c.lod[l]; if (r.mesh.isMesh) { this.engine.scene.remove(r.mesh); this.engine.casters.remove(r.shadow); } r.dispose(); c.lod[l] = null; }
  /** Lamps lit and put out, herbs picked, lockers emptied. */
  sync(sim) { for (const k of ['lamp', 'wall_lamp']) for (const q of this.lists[k] || []) { const l = sim.lamps[q.i]; q.glow = l.broken ? 0.02 : l.lit ? 0.25 + 1.6 * sim.night : 0.12; } for (const k in this.lists) for (const q of this.lists[k]) if (q.herb) q.gone = !!sim.picked?.has(q.herb.i ?? q.herb); }
}
const BIG = { gasometer: 13, bridge: 10, barge: 9, lockgate: 9, vault: 12, tree: 4, halle: 11, hothouse: 8, mill: 12, belfry: 14, shed: 15, loco: 6, wagon: 5, opera: 34, clocktower: 20, soffieria: 45, hedge: 9, boilerwall: 7, flywheel: 5, pillar: 9, bigpipe: 5, archwall: 9, truss: 9, pipesrack: 12 };
const NEAR = { gasometer: 70, bridge: 45, vault: 60, barge: 40, lockgate: 40, tree: 30, lamp: 24, chimney: 22, halle: 34, hothouse: 30, mill: 60, belfry: 60, shed: 40, loco: 32, opera: 80, clocktower: 60, soffieria: 100, stall: 18, camp: 24, pillar: 40 };
const FAR = { gasometer: 400, bridge: 200, vault: 200, tree: 130, lamp: 130, chimney: 150, barge: 160, lockgate: 160, halle: 260, hothouse: 160, mill: 400, belfry: 400, shed: 260, loco: 140, wagon: 140, opera: 420, clocktower: 420, soffieria: 500, hedge: 100, ear: 170, flywheel: 100, boilerwall: 100, pillar: 120, bigpipe: 100, archwall: 120, truss: 120, pipesrack: 120 };
/** A window seen from afar: one quad facing +Z. */
const PANE = { pos: new Int16Array([-16383, -16383, 0, 4, 16383, -16383, 0, 4, 16383, 16383, 0, 4, -16383, 16383, 0, 4]), nor: new Int8Array([0, 0, 127, 0, 0, 0, 127, 0, 0, 0, 127, 0, 0, 0, 127, 0]), col: new Uint8Array(Array.from({ length: 4 }, () => [30, 38, 46, 255]).flat()), idx: new Uint16Array([0, 1, 2, 0, 2, 3]), scale: 1 };
function cuts(a, b, extra) { const s = new Set(extra.filter((v) => v > a && v < b)); for (let v = Math.ceil(a / 12.5) * 12.5; v < b; v += 12.5) s.add(v); s.add(a); s.add(b); return [...s].sort((p, q) => p - q); }
function rampModule(s) { // wedge from y1 at local -z to y2 at local +z
  const P = [], N = [], C = [], I = [], k = 32767 / 64, x = s.hx, z = s.hz, lo = s.y0, a = s.y1, b = s.y2, f = (n, ...v) => { const o = P.length / 4; for (const q of v) { P.push(q[0] * k, q[1] * k, q[2] * k, 1); N.push(n[0] * 127, n[1] * 127, n[2] * 127, 0); C.push(0xa8, 0x9c, 0x84, 255); } I.push(o, o + 1, o + 2, o, o + 2, o + 3); };
  const l = Math.hypot(b - a, z * 2), ny = z * 2 / l, nz = -(b - a) / l; f([0, ny, nz], [-x, a, -z], [-x, b, z], [x, b, z], [x, a, -z]); f([1, 0, 0], [x, lo, -z], [x, a, -z], [x, b, z], [x, lo, z]); f([-1, 0, 0], [-x, lo, z], [-x, b, z], [-x, a, -z], [-x, lo, -z]); f([0, 0, 1], [x, lo, z], [x, b, z], [-x, b, z], [-x, lo, z]); f([0, 0, -1], [-x, lo, -z], [-x, a, -z], [x, a, -z], [x, lo, -z]);
  return { pos: new Int16Array(P), nor: new Int8Array(N), col: new Uint8Array(C), idx: new Uint16Array(I), scale: 64 };
}
