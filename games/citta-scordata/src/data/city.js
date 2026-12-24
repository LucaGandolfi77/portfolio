/**
 * The one description of the city: collision, climbing, paths, the renderer's kit and the map all read this.
 * yaw 0 = the front looks at +Z. Sizes in metres.
 */
import { Rng } from '../core/math.js';
import { canal } from './districts/canal.js';
import { mercati } from './districts/mercati.js';
import { butte } from './districts/butte.js';
import { opera } from './districts/opera.js';
import { under } from './districts/under.js';

export const GROUND_FLOOR = 4, FLOOR = 3.2, ROOF_IN = 1.1, ROOF_H = 2.8;

export class Builder {
  constructor(seed = 1889) {
    this.rng = new Rng(seed);
    this.solids = []; this.pits = []; this.floors = []; this.levels = [];
    this.buildings = []; this.props = []; this.lamps = []; this.hydrants = []; this.pipes = []; this.zips = []; this.grates = [];
    this.anchors = []; this.spots = {}; this.routes = {}; this.herbs = []; this.chests = []; this.spawns = []; this.areas = []; this.ropes = []; this.stops = []; this.doors = []; this.ears = []; this.camps = []; this.npcs = []; this.valves = []; this.patches = [];
    this.district = '';
  }

  solid(x, z, w, d, y0, y1, o = {}) { const s = { x, z, hx: w / 2, hz: d / 2, y0, y1, yaw: 0, ...o }; this.solids.push(s); return s; }

  prop(k, x, z, o = {}) { const p = { k, x, y: 0, z, yaw: 0, s: 1, d: this.district, ...o }; this.props.push(p); return p; }

  /** A town house. Collision: the body up to the cornice, then the inset zinc roof. */
  building(x, z, w, d, floors, o = {}) {
    const y0 = o.y ?? 0, h = GROUND_FLOOR + FLOOR * (floors - 1), yaw = o.yaw ?? 0, roof = o.roof ?? 'mansard';
    const b = { x, z, w, d, floors, yaw, y: y0, h, roof, style: o.style ?? 'stone', seed: this.rng.int(1e6), top: y0 + h, district: this.district, shop: o.shop ?? null, plain: o.plain ?? null };
    this.solid(x, z, w, d, y0 - 1, y0 + h, { yaw, kind: 'house', b: this.buildings.length });
    if (roof === 'mansard') {
      this.solid(x, z, w - ROOF_IN * 2, d - ROOF_IN * 2, y0 + h, y0 + h + ROOF_H, { yaw, kind: 'zinc' });
      b.top = y0 + h + ROOF_H;
      const c = Math.cos(yaw), s = Math.sin(yaw);
      b.chimneys = [];
      for (const side of [-1, 1]) if (w > 9 && !o.bare) {
        const lx = side * (w / 2 - ROOF_IN - 0.55), lz = (this.rng.next() - 0.5) * 2.5, cx = x + lx * c + lz * s, cz = z - lx * s + lz * c;
        this.solid(cx, cz, 0.9, 3.2, b.top, b.top + 1.9, { yaw, kind: 'chimney' });
        b.chimneys.push({ x: cx, y: b.top, z: cz });
      }
    }
    this.buildings.push(b);
    return b;
  }

  /** Houses side by side starting at x,z and running along the local +x of `yaw`; their backs lie `depth` behind the front line. */
  row(x, z, yaw, depth, list, o = {}) {
    const c = Math.cos(yaw), s = Math.sin(yaw); let at = 0; const made = [];
    for (const [w, floors, extra] of list) {
      if (floors) { const lx = at + w / 2, lz = -depth / 2; made.push(this.building(x + lx * c + lz * s, z - lx * s + lz * c, w, depth, floors, { yaw, ...o, ...extra })); }
      at += w;
    }
    return made;
  }

  lamp(x, z, o = {}) { const y = o.y ?? 0, h = o.h ?? 4.3, l = { x, z, y, h, lit: true, r: o.r ?? 9, wall: !!o.wall, yaw: o.yaw ?? 0, warm: o.warm ?? 1, d: this.district }; this.lamps.push(l); if (!o.wall) this.solid(x, z, 0.3, 0.3, y, y + h, { r: 0.16, kind: 'post' }); return l; }

  hydrant(x, z, o = {}) { const h = { x, z, y: o.y ?? 0, yaw: o.yaw ?? 0, broken: 0, d: this.district }; this.hydrants.push(h); this.solid(x, z, 0.5, 0.5, h.y, h.y + 1.3, { r: 0.3, kind: 'iron' }); return h; }

  /** Climbable down-pipe. yaw = the way the wall faces. */
  pipe(x, z, yaw, y0, y1) { this.pipes.push({ x, z, yaw, y0, y1, d: this.district }); }

  /** Pipe on the front (or side) of a building, up to its cornice. */
  pipeOn(b, lx, side = 'front') {
    const yaw = b.yaw + { front: 0, back: Math.PI, left: -Math.PI / 2, right: Math.PI / 2 }[side], c = Math.cos(yaw), s = Math.sin(yaw), dz = (side === 'front' || side === 'back' ? b.d : b.w) / 2 + 0.18;
    this.pipe(b.x + lx * c + dz * s, b.z - lx * s + dz * c, yaw, b.y, b.y + b.h);
  }

  zip(a, b) { this.zips.push({ a, b, d: this.district }); }

  grate(x, z, o = {}) { this.grates.push({ x, z, y: o.y ?? 0, r: o.r ?? 2.6, period: o.period ?? 0, phase: this.rng.next() * 10, d: this.district }); this.prop('grate', x, z, { y: o.y ?? 0 }); }

  tree(x, z, o = {}) { this.prop('tree', x, z, { s: 0.85 + this.rng.next() * 0.35, yaw: this.rng.next() * 6.28, ...o }); this.solid(x, z, 0.4, 0.4, o.y ?? 0, (o.y ?? 0) + 5, { r: 0.24, kind: 'wood' }); }

  crate(x, z, o = {}) { const s = o.s ?? 1.1, y = o.y ?? 0; this.prop('crate', x, z, { yaw: o.yaw ?? this.rng.next() * 0.6, s, y }); this.solid(x, z, s, s, y, y + s, { yaw: this.props.at(-1).yaw, kind: 'wood' }); }

  bench(x, z, yaw, o = {}) { this.prop('bench', x, z, { yaw, ...o }); this.solid(x, z, 1.8, 0.5, o.y ?? 0, (o.y ?? 0) + 0.46, { yaw, kind: 'wood' }); }

  column(x, z, o = {}) { this.prop('column', x, z, { y: o.y ?? 0, v: this.rng.int(4) }); this.solid(x, z, 1.4, 1.4, o.y ?? 0, (o.y ?? 0) + 3.6, { r: 0.72, kind: 'iron' }); }

  /** Sloped walk: rises from y1 (local -z end) to y2 (local +z end). */
  ramp(x, z, w, d, y1, y2, yaw, o = {}) { return this.solid(x, z, w, d, Math.min(y1, y2) - 1, y1, { y2, yaw, kind: 'stone', walk: true, ...o }); }

  herb(k, x, z, y = 0) { this.herbs.push({ k, x, y, z, d: this.district }); }

  chest(id, x, z, o = {}) { this.chests.push({ id, x, z, y: o.y ?? 0, yaw: o.yaw ?? 0, tier: o.tier ?? 1, d: this.district }); }

  spawn(kind, id, o) { this.spawns.push({ kind, id, d: this.district, ...o }); }

  spot(name, x, y, z, yaw = 0) { this.spots[name] = { x, y, z, yaw }; }

  /** Raised ground with a paved top; machines and people walk on it. */
  terrace(x0, x1, z0, z1, y0, y1) { return this.solid((x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0, y0, y1, { kind: 'stone', walk: true, terr: 1 }); }
  wall(x0, z0, x1, z1, h, o = {}) { const w = Math.max(Math.abs(x1 - x0), 0.6), d = Math.max(Math.abs(z1 - z0), 0.6); return this.solid((x0 + x1) / 2, (z0 + z1) / 2, w, d, o.y ?? 0, (o.y ?? 0) + h, { kind: 'brick', wall: 1, ...o }); }
  /** One bay of the iron market: a roof to run on, four columns to turn a line round. */
  halle(x, z) { this.prop('halle', x, z); this.solid(x, z, 16.1, 12.1, 6.35, 6.6, { kind: 'iron', roofed: 1 }); this.solid(x, z, 4, 7.4, 6.6, 7.4, { kind: 'glass' }); for (const i of [-7.6, 7.6]) for (const j of [-5.6, 5.6]) this.solid(x + i, z + j, 0.6, 0.6, 0, 6.4, { r: 0.32, kind: 'post' }); }
  stall(x, z, yaw = 0) { this.prop('stall', x, z, { yaw }); this.solid(x, z, 2.4, 1, 0, 0.9, { yaw, kind: 'wood' }); }
  ear(id, x, y, z, yaw = 0) { this.ears.push({ id, x, y, z, yaw, d: this.district }); this.prop('ear', x, z, { y, yaw }); this.solid(x, z, 0.6, 0.6, y, y + 1.6, { r: 0.35, kind: 'iron' }); }
  camp(id, x, y, z, yaw = 0) { this.camps.push({ id, x, y, z, yaw, d: this.district }); this.prop('camp', x, z, { y, yaw }); const c = Math.cos(yaw), s = Math.sin(yaw); for (const [a, b, r, h] of [[1.3, -1, 0.35, 1], [-1.2, -1, 0.6, 0.45], [-1.3, 0.9, 0.4, 0.6]]) this.solid(x + a * c + b * s, z - a * s + b * c, r * 2, r * 2, y, y + h, { r, kind: 'wood' }); this.prop('board', x + 3.4 * c, z - 3.4 * s, { y, yaw }); this.lamp(x - 3 * c + 1.4 * s, z + 3 * s + 1.4 * c, { y, h: 3 }); }
  /** A way in: leads to a spot elsewhere; `need` is something the story has to give first. */
  door(id, x, y, z, yaw, to, need) { this.doors.push({ id, x, y, z, yaw, to, need, d: this.district }); this.prop('gate', x, z, { y, yaw }); this.solid(x, z, 4, 0.5, y, y + 4, { yaw, kind: 'iron' }); }
  /** A hall underground: walls, a lid, pillars. */
  hall(x0, x1, z0, z1, h, id) { this.areas.push({ id, x0, x1, z0, z1, under: 1 }); this.wall(x0 - 0.5, z0, x0 - 0.5, z1, h, { wall: 0, show: 1 }); this.wall(x1 + 0.5, z0, x1 + 0.5, z1, h, { wall: 0, show: 1 }); this.wall(x0, z0 - 0.5, x1, z0 - 0.5, h, { wall: 0, show: 1 }); this.wall(x0, z1 + 0.5, x1, z1 + 0.5, h, { wall: 0, show: 1 }); this.solid((x0 + x1) / 2, (z0 + z1) / 2, x1 - x0 + 2, z1 - z0 + 2, h, h + 0.6, { kind: 'dark', show: 1 }); }
  /** Lines a hall with arches (or organ pipes) and hangs girders from its lid. */
  dress(x0, x1, z0, z1, h, k, gaps = []) { const E = Math.PI / 2, skip = (x, z) => gaps.some((g) => Math.hypot(g[0] - x, g[1] - z) < 6), nx = Math.round((x1 - x0) / 8), nz = Math.round((z1 - z0) / 8);
    for (let i = 0; i < nx; i++) { const x = x0 + (i + 0.5) * (x1 - x0) / nx; for (const [z, yaw] of [[z0, 0], [z1, Math.PI]]) if (!skip(x, z)) { this.prop(k, x, z, { yaw }); this.solid(x, z + (yaw ? -0.45 : 0.45), 8, 0.9, 0, 5, { kind: 'pillar' }); } }
    for (let i = 0; i < nz; i++) { const z = z0 + (i + 0.5) * (z1 - z0) / nz; for (const [x, yaw] of [[x0, E], [x1, -E]]) if (!skip(x, z)) { this.prop(k, x, z, { yaw }); this.solid(x + (yaw > 0 ? 0.45 : -0.45), z, 0.9, 8, 0, 5, { kind: 'pillar' }); } }
    for (let z = z0 + 6; z < z1; z += 9) for (let i = 0; i < (x1 - x0) / 16; i++) this.prop('truss', x0 + 8 + i * 16 - ((Math.ceil((x1 - x0) / 16) * 16 - (x1 - x0)) / 2), z, { y: h }); }
  /** A patch of earth and grass between the cobbles. */
  turf(x0, x1, z0, z1, y = 0) { this.patches.push({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: x1 - x0, d: z1 - z0, y }); }
  pillar(x, z, y = 0) { this.prop('pillar', x, z, { y }); this.solid(x, z, 1.7, 1.7, y, y + 10, { kind: 'pillar' }); }
  block(k, x, z, w, d, h, o = {}) { this.prop(k, x, z, o); this.solid(x, z, w, d, o.y ?? 0, (o.y ?? 0) + h, { yaw: o.yaw ?? 0, kind: o.kind || 'iron' }); }

  layout() {
    const b = this.bounds;
    this.levels = [...new Set([...this.pits.map((p) => p.bottom), ...this.floors.map((p) => p.y)])];
    return { solids: this.solids, pits: this.pits, floors: this.floors, levels: this.levels, bounds: b, buildings: this.buildings, props: this.props, lamps: this.lamps, hydrants: this.hydrants, pipes: this.pipes, zips: this.zips, grates: this.grates, spots: this.spots, routes: this.routes, herbs: this.herbs, chests: this.chests, spawns: this.spawns, areas: this.areas, ropes: this.ropes, doors: this.doors, ears: this.ears, camps: this.camps, valves: this.valves, patches: this.patches };
  }
}

export function buildCity() {
  const b = new Builder(), L = -75, H = 225;
  b.bounds = { x0: L, x1: H, z0: L, z1: 332 };
  canal(b); mercati(b); butte(b); opera(b); under(b);
  // the lungs of the city stand where the four quarters meet
  b.district = 'canal'; b.prop('soffieria', 75, 75); b.solid(75, 75, 23, 23, 0, 9.9, { r: 11, kind: 'soffieria' }); b.solid(75, 75, 16, 16, 9.9, 43, { r: 7.5, kind: 'soffieria' });
  // the edge of the world, behind the last houses
  for (const [x, z, w, d] of [[L - 0.5, 75, 1, 302], [H + 0.5, 75, 1, 302], [75, L - 0.5, 302, 1], [75, H + 0.5, 302, 1]]) b.solid(x, z, w, d, -4, 40, { kind: 'edge', hide: 1 });
  return b.layout();
}
