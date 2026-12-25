/** A place: colliders, doors, lamps, sight, sound and paths. No rendering. */
import type { LightDef, ZoneDef, ZoneId } from './types';
import house from '../zones/house.json'; import street from '../zones/street.json'; import orsi from '../zones/orsi.json'; import woods from '../zones/woods.json'; import exchange from '../zones/exchange.json';

export const ZONES = { house, street, orsi, woods, exchange } as unknown as Record<ZoneId, ZoneDef>;
export interface Door { id: string; x: number; z: number; axis: 'x' | 'z'; w: number; model: string; swing: number; open: boolean; angle: number; locked: boolean; box: number[] }
export interface Lamp { def: LightDef; on: boolean; level: number; flicker: number; broken: boolean }
const CELL = .25;

export class Place {
  readonly def: ZoneDef; readonly doors: Door[]; readonly lamps = new Map<string, Lamp>();
  /** extra walls the story puts up or takes away */
  readonly blocks = new Map<string, number[]>();
  readonly closed = new Set<string>();
  private gw = 0; private gh = 0; private ox = 0; private oz = 0; private base!: Uint8Array;
  private flow = new Map<string, { d: Float32Array; at: number }>(); private stamp = 0;

  constructor(readonly id: ZoneId) {
    this.def = ZONES[id];
    this.doors = this.def.doors.map((d) => ({ id: d.id, x: d.p[0], z: d.p[1], axis: d.axis, w: d.w, model: d.model, swing: d.swing, open: false, angle: 0, locked: false,
      box: d.axis === 'x' ? [d.p[0], d.p[1] - .06, d.p[0] + d.w, d.p[1] + .06, 2.1] : [d.p[0] - .06, d.p[1], d.p[0] + .06, d.p[1] + d.w, 2.1] }));
    for (const l of this.def.lights) this.lamps.set(l.id, { def: l, on: true, level: 1, flicker: 0, broken: false });
    this.grid();
  }

  private grid(): void {
    let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9;
    for (const r of this.def.rooms) { x0 = Math.min(x0, r.b[0]); z0 = Math.min(z0, r.b[1]); x1 = Math.max(x1, r.b[2]); z1 = Math.max(z1, r.b[3]); }
    this.ox = x0 - .5; this.oz = z0 - .5; this.gw = Math.ceil((x1 - x0 + 1) / CELL); this.gh = Math.ceil((z1 - z0 + 1) / CELL); this.base = new Uint8Array(this.gw * this.gh);
    for (let j = 0; j < this.gh; j++) for (let i = 0; i < this.gw; i++) {
      const x = this.ox + (i + .5) * CELL, z = this.oz + (j + .5) * CELL; if (!this.inRooms(x, z) || this.hit(x, z, .24, false)) this.base[j * this.gw + i] = 1;
    }
  }
  private inRooms(x: number, z: number): boolean { for (const r of this.def.rooms) if (x >= r.b[0] - .2 && x <= r.b[2] + .2 && z >= r.b[1] - .2 && z <= r.b[3] + .2) return true; return false; }
  roomAt(x: number, z: number) { for (const r of this.def.rooms) if (x >= r.b[0] - .08 && x <= r.b[2] + .08 && z >= r.b[1] - .08 && z <= r.b[3] + .08) return r; return this.def.rooms[0]; }
  door(id: string): Door { const d = this.doors.find((q) => q.id === id); if (!d) throw new Error(`no door ${id}`); return d; }
  lamp(id: string): Lamp { const l = this.lamps.get(id); if (!l) throw new Error(`no lamp ${id}`); return l; }

  private *solids(doors: boolean): Generator<number[]> { yield* this.def.boxes; yield* this.blocks.values(); if (doors) for (const d of this.doors) if (!d.open) yield d.box; }
  hit(x: number, z: number, r: number, doors = true): boolean {
    for (const b of this.solids(doors)) { const dx = x - Math.max(b[0], Math.min(b[2], x)), dz = z - Math.max(b[1], Math.min(b[3], z)); if (dx * dx + dz * dz < r * r) return true; }
    for (const c of this.def.circles) if ((x - c[0]) ** 2 + (z - c[1]) ** 2 < (r + c[2]) ** 2) return true;
    return false;
  }
  /** slide a circle out of everything it touches */
  push(p: { x: number; z: number }, r: number): void {
    for (let n = 0; n < 3; n++) {
      let moved = false;
      for (const b of this.solids(true)) {
        const cx = Math.max(b[0], Math.min(b[2], p.x)), cz = Math.max(b[1], Math.min(b[3], p.z)); let dx = p.x - cx, dz = p.z - cz; const q = dx * dx + dz * dz; if (q >= r * r) continue; moved = true;
        if (q > 1e-9) { const d = Math.sqrt(q); p.x = cx + dx / d * r; p.z = cz + dz / d * r; }
        else { const l = p.x - b[0], rr = b[2] - p.x, u = p.z - b[1], w = b[3] - p.z, m = Math.min(l, rr, u, w); if (m === l) p.x = b[0] - r; else if (m === rr) p.x = b[2] + r; else if (m === u) p.z = b[1] - r; else p.z = b[3] + r; }
        dx = dz = 0;
      }
      for (const c of this.def.circles) { const dx = p.x - c[0], dz = p.z - c[1], d = Math.hypot(dx, dz), m = r + c[2]; if (d < m && d > 1e-6) { p.x = c[0] + dx / d * m; p.z = c[1] + dz / d * m; moved = true; } }
      if (!moved) return;
    }
  }
  /** true when nothing taller than a person's chest stands between */
  sees(ax: number, az: number, bx: number, bz: number, into = false): boolean {
    const dx = bx - ax, dz = bz - az;
    for (const b of this.solids(true)) {
      if (b[4] < 1.35 || (into && bx > b[0] - .12 && bx < b[2] + .12 && bz > b[1] - .12 && bz < b[3] + .12)) continue; let t0 = 0, t1 = 1;
      for (let k = 0; k < 2; k++) { const o = k ? az : ax, d = k ? dz : dx, lo = b[k], hi = b[k + 2]; if (Math.abs(d) < 1e-9) { if (o < lo || o > hi) { t0 = 2; break; } } else { let u = (lo - o) / d, v = (hi - o) / d; if (u > v) [u, v] = [v, u]; t0 = Math.max(t0, u); t1 = Math.min(t1, v); } }
      if (t0 < t1 && t0 < .999 && t1 > .001) return false;
    }
    return true;
  }
  /** 0..1 how much lamp light falls here */
  light(x: number, z: number): number {
    let s = 0;
    for (const l of this.lamps.values()) { if (!l.on || l.broken || l.level < .05) continue; const d = Math.hypot(x - l.def.p[0], z - l.def.p[2]); if (d > l.def.r * 1.25) continue; const v = Math.max(0, Math.min(1, (1.25 - d / l.def.r) * 1.6)) * l.level; if (v > s && (this.def.env.outdoor || d < .6 || this.sees(l.def.p[0], l.def.p[2], x, z))) s = v; }
    return s;
  }
  /** nearest pool of light that is on */
  pool(x: number, z: number): Lamp | null { let b: Lamp | null = null, bd = 1e9; for (const l of this.lamps.values()) if (l.on && !l.broken && l.def.r > 2.4) { const d = Math.hypot(x - l.def.p[0], z - l.def.p[2]); if (d < bd) { bd = d; b = l; } } return b; }
  signalAt(x: number, z: number): number { let s = this.def.env.signal; for (const [sx, sz, r, v] of this.def.signal) { const w = Math.max(0, 1 - Math.hypot(x - sx, z - sz) / r); const k = Math.min(1, w * 2); s = s * (1 - k) + Math.max(v, w > .5 ? v : 0) * k; } return s; }

  changed(): void { this.stamp++; }
  private blocked(i: number, j: number): boolean { return i < 0 || j < 0 || i >= this.gw || j >= this.gh || !!this.base[j * this.gw + i]; }
  private cell(x: number, z: number): [number, number] { return [Math.floor((x - this.ox) / CELL), Math.floor((z - this.oz) / CELL)]; }
  /** distance field towards a goal; doors pass when `through` */
  field(gx: number, gz: number, through = true): Float32Array {
    let [gi, gj] = this.cell(gx, gz);
    if (this.blocked(gi, gj)) { let best = 1e9, bi = gi, bj = gj; for (let j = -6; j <= 6; j++) for (let i = -6; i <= 6; i++) if (!this.blocked(gi + i, gj + j) && i * i + j * j < best) { best = i * i + j * j; bi = gi + i; bj = gj + j; } gi = bi; gj = bj; }
    const key = `${gi},${gj},${through}`; const hit = this.flow.get(key); if (hit && hit.at === this.stamp) return hit.d;
    const w = this.gw, d = new Float32Array(w * this.gh).fill(1e9), extra = new Uint8Array(w * this.gh);
    const mark = (b: number[]) => { const [a0, b0] = this.cell(b[0] - .15, b[1] - .15), [a1, b1] = this.cell(b[2] + .15, b[3] + .15); for (let j = Math.max(0, b0); j <= Math.min(this.gh - 1, b1); j++) for (let i = Math.max(0, a0); i <= Math.min(w - 1, a1); i++) extra[j * w + i] = 1; };
    for (const b of this.blocks.values()) mark(b); for (const q of this.doors) if (!q.open && (!through || q.locked)) mark(q.box);
    extra[gj * w + gi] = 0; const q: number[] = [gj * w + gi]; d[q[0]] = 0;
    // bucketed breadth-first with diagonals is close enough at 25 cm
    for (let h = 0; h < q.length; h++) { const c = q[h], ci = c % w, cj = (c - ci) / w, cd = d[c]; for (let k = 0; k < 8; k++) { const di = [1, -1, 0, 0, 1, 1, -1, -1][k], dj = [0, 0, 1, -1, 1, -1, 1, -1][k], i = ci + di, j = cj + dj; if (this.blocked(i, j)) continue; const n = j * w + i; if (extra[n]) continue; if (k > 3 && (this.blocked(ci + di, cj) || this.blocked(ci, cj + dj) || extra[cj * w + ci + di] || extra[(cj + dj) * w + ci])) continue; const nd = cd + (k > 3 ? 1.414 : 1) * CELL; if (nd < d[n] - 1e-4) { d[n] = nd; q.push(n); } } }
    if (this.flow.size > 24) this.flow.clear(); this.flow.set(key, { d, at: this.stamp }); return d;
  }
  distance(x: number, z: number, gx: number, gz: number, through = true): number { const f = this.field(gx, gz, through), [i, j] = this.cell(x, z); let b = 1e9; for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) if (!this.blocked(i + di, j + dj)) b = Math.min(b, f[(j + dj) * this.gw + i + di] + Math.hypot(di, dj) * CELL); return b; }
  /** unit direction to walk from here towards the goal, or null when there */
  way(x: number, z: number, gx: number, gz: number, through = true): [number, number] | null {
    const f = this.field(gx, gz, through), [i, j] = this.cell(x, z); let b = 1e9, bx = 0, bz = 0; const R = 2;
    for (let dj = -R; dj <= R; dj++) for (let di = -R; di <= R; di++) { if (this.blocked(i + di, j + dj)) continue; const v = f[(j + dj) * this.gw + i + di]; if (v >= 1e8) continue; const px = this.ox + (i + di + .5) * CELL, pz = this.oz + (j + dj + .5) * CELL, w = v + Math.hypot(px - x, pz - z); if (w < b - 1e-3 && (Math.abs(di) + Math.abs(dj) < 2 || this.clear(x, z, px, pz))) { b = w; bx = px - x; bz = pz - z; } }
    const L = Math.hypot(gx - x, gz - z); if (L < .3) return null; if (L < 1.2 && this.clear(x, z, gx, gz)) return [(gx - x) / L, (gz - z) / L];
    const m = Math.hypot(bx, bz); return m < 1e-3 ? (b < 1e8 ? null : null) : [bx / m, bz / m];
  }
  private clear(ax: number, az: number, bx: number, bz: number): boolean { for (let t = .34; t <= 1; t += .33) { const [i, j] = this.cell(ax + (bx - ax) * t, az + (bz - az) * t); if (this.blocked(i, j)) return false; } return true; }
}
