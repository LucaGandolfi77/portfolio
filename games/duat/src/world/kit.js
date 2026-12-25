/* Building kit for the hours of the night. A zone is plain data: floors, walls, set pieces, souls,
   enemies, mechanics. The simulation (buildWorld) and the renderer read the same object, so what
   you see is what you bump into. Pure logic. Yaw 0 faces +Z. Lengths in metres. */
import { createWorld, addCircle, addBox, addFloor } from '../sim/world.js';

export const PI = Math.PI, N = 0, S = PI, E = PI / 2, O = -PI / 2; // facing: N = +Z, E = +X, O = -X

/* footprint of each set piece: r = circle, box = [x, z], low = arrows and sight pass over it */
export const SOLID = {
  column_lotus: { r: 0.8 }, column_papyrus: { r: 0.8 }, column_broken: { r: 0.8 }, column_hathor: { r: 0.8 }, obelisk: { box: [1.5, 1.5] }, palm: { r: 0.3 },
  sphinx: { box: [2.2, 4.8] }, colossus: { box: [2.6, 3] }, anubis_shrine: { box: [1.4, 2.8] }, brazier: { r: 0.75, low: true },
  altar: { box: [1.1, 0.8], low: true }, sarcophagus: { box: [1.5, 2.9], low: true }, sarcophagus_up: { box: [1.3, 1] },
  jars: { r: 0.6, low: true }, crates: { box: [1.6, 1.4], low: true }, shelf: { box: [3.2, 0.8] }, throne: { box: [3, 2.6] },
  scales: { r: 0.9 }, sun_pillar: { r: 1.6 }, furnace: { box: [2.6, 2.4] }, mould: { box: [1.5, 1.2] }, mirror: { r: 0.6, low: true }, statue_king: { box: [1.3, 1.3] },
  sluice: { r: 0.7, low: true }, crystal: { r: 0.6, low: true }, lamp: { r: 0.3, low: true }, star_lamp: { r: 0.45, low: true }, desk: { box: [1.8, 0.9], low: true },
  rock: { r: 1.1 }, rock_big: { r: 2.2 }, tomb: { r: 1.5 }, skiff: null, reeds: null, lotus_pads: null, rubble: null, vase: null, bones: null, sundisk: null, winged_sun: null,
  plinth: { r: 0.8 }, serpent_gate: { box: [1.8, 1.4] }, block: null, stele: { box: [1.2, 0.5] }, scaffold: { box: [3, 1.2], low: true }, sledge: { box: [1.8, 3.4], low: true }, boat_wreck: { box: [2.4, 6] },
};

export function zone(id, o) {
  const z = {
    id, hour: o.hour, region: o.region, look: o.look, music: o.music || o.look,
    spawn: { x: 0, z: 0, yaw: 0, ...o.spawn }, below: o.below || { kind: 'sand', y: -1.2 },
    floors: [], walls: [], pieces: [], lights: [], braziers: [], npcs: [], enemies: [], ngEnemies: [], pickups: [], gates: [],
    exits: [], reads: [], mech: [], waters: [], waterY: o.waterY, rays: [], decals: [], tips: [], boss: null,
  };
  const mat = o.mat || 'stone', wallMat = o.wall || mat;
  Object.assign(z, {});
  const b = {
    z,
    floor(x0, x1, z0, z1, y = 0, k = {}) { z.floors.push({ minX: x0, maxX: x1, minZ: z0, maxZ: z1, y0: y, y1: y, mat, ...k }); return b; },
    ramp(x0, x1, z0, z1, y0, y1, k = {}) { z.floors.push({ minX: x0, maxX: x1, minZ: z0, maxZ: z1, y0, y1, axis: 'z', mat, stairs: true, ...k }); return b; },
    wall(x0, x1, z0, z1, k = {}) { z.walls.push({ minX: Math.min(x0, x1), maxX: Math.max(x0, x1), minZ: Math.min(z0, z1), maxZ: Math.max(z0, z1), h: 5, y: 0, mat: wallMat, ...k }); return b; },
    /* walls round a rectangle; doors: [side, centre, width] with side n (+Z), s, e (+X), w */
    room(x0, x1, z0, z1, k = {}) {
      const t = k.t ?? 1, doors = k.doors || [], skip = k.skip || '';
      const { doors: _d, skip: _s, t: _t, ...rest } = k;
      const run = (side, a0, a1, put) => {
        if (skip.includes(side)) return;
        const gaps = doors.filter(d => d[0] === side).map(d => [d[1] - d[2] / 2, d[1] + d[2] / 2]).sort((p, q) => p[0] - q[0]);
        let a = a0;
        for (const [g0, g1] of gaps) { if (g0 > a) put(a, g0); a = g1; }
        if (a1 > a) put(a, a1);
      };
      run('n', x0 - t, x1 + t, (p, q) => b.wall(p, q, z1, z1 + t, rest));
      run('s', x0 - t, x1 + t, (p, q) => b.wall(p, q, z0 - t, z0, rest));
      run('e', z0, z1, (p, q) => b.wall(x1, x1 + t, p, q, rest));
      run('w', z0, z1, (p, q) => b.wall(x0 - t, x0, p, q, rest));
      return b;
    },
    put(model, x, zz, k = {}) { z.pieces.push({ model, x, z: zz, rot: 0, y: 0, s: 1, ...k }); return b; },
    row(model, xs, zs, k = {}) { for (const x of xs) for (const q of zs) b.put(model, x, q, typeof k === 'function' ? k(x, q) : k); return b; },
    /* a pylon gateway across x at z: two towers and a door between */
    pylon(x, zz, k = {}) { z.pieces.push({ model: 'pylon', x, z: zz, rot: k.rot || 0, y: k.y || 0, s: 1 }); const r = Math.abs(Math.sin(k.rot || 0)) > 0.7;
      for (const s of [-1, 1]) { const c = s * 4.4, hw = 2.2, hd = 1.4; const [ax, az, wx, wz] = r ? [0, c, hd, hw] : [c, 0, hw, hd]; z.walls.push({ minX: x + ax - wx, maxX: x + ax + wx, minZ: zz + az - wz, maxZ: zz + az + wz, h: 0, y: k.y || 0, mat: wallMat, hidden: true }); }
      if (k.gate) z.gates.push({ x, z: zz, y: k.y || 0, w: 4.4, rot: k.rot || 0, ...k.gate });
      return b; },
    gate(gid, x, zz, k = {}) { z.gates.push({ id: gid, x, z: zz, y: 0, w: 4.4, rot: 0, ...k }); return b; },
    foe(type, x, zz, k = {}) { z.enemies.push({ type, x, z: zz, yaw: S, ...k }); return b; },
    ng(type, x, zz, k = {}) { z.ngEnemies.push({ type, x, z: zz, yaw: S, ...k }); return b; },
    npc(nid, x, zz, k = {}) { z.npcs.push({ id: nid, x, z: zz, y: 0, yaw: S, range: 3, r: 0.6, ...k }); return b; },
    brazier(bid, x, zz, k = {}) { z.braziers.push({ id: bid, x, z: zz, y: 0, ...k }); return b; },
    item(pid, x, zz, k = {}) { z.pickups.push({ id: pid, x, z: zz, y: 0, ...k }); return b; },
    read(key, x, zz, k = {}) { z.reads.push({ key, x, z: zz, y: 0, yaw: S, ...k }); return b; },
    exit(to, x0, x1, z0, z1, k = {}) { z.exits.push({ to, minX: x0, maxX: x1, minZ: z0, maxZ: z1, ...k }); return b; },
    light(x, y, zz, k = {}) { z.lights.push({ x, y, z: zz, c: 0xffa040, i: 14, r: 13, ...k }); return b; },
    ray(x, zz, k = 1) { z.rays.push([x, zz, k]); return b; },
    mech(kind, k = {}) { z.mech.push({ kind, id: k.id || kind, ...k }); return b; },
    water(x0, x1, z0, z1) { z.waters.push({ minX: x0, maxX: x1, minZ: z0, maxZ: z1 }); return b; },
    tip(key, x0, x1, z0, z1) { z.tips.push({ key, minX: x0, maxX: x1, minZ: z0, maxZ: z1 }); return b; },
    boss(type, x, zz, k = {}) { z.boss = { type, x, z: zz, yaw: S, ...k }; return b; },
    done() {
      const B = { minX: 1e9, maxX: -1e9, minZ: 1e9, maxZ: -1e9 };
      for (const f of z.floors) { B.minX = Math.min(B.minX, f.minX); B.maxX = Math.max(B.maxX, f.maxX); B.minZ = Math.min(B.minZ, f.minZ); B.maxZ = Math.max(B.maxZ, f.maxZ); }
      z.bounds = B;
      return z;
    },
  };
  return b;
}

/* The collision world. `open` tells which gates are open. */
export function buildWorld(z, open = {}) {
  const w = createWorld();
  w.bounds = { ...z.bounds };
  w.baseY = null;
  if (z.waterY !== undefined) w.waterY = z.waterY;
  for (const f of z.floors) addFloor(w, { minX: f.minX, maxX: f.maxX, minZ: f.minZ, maxZ: f.maxZ, y0: f.y0, y1: f.y1, axis: f.axis || 'z', id: f.id, off: !!f.off });
  for (const r of z.waters) w.waters.push(r);
  for (const q of z.walls) w.boxes.push({ minX: q.minX, maxX: q.maxX, minZ: q.minZ, maxZ: q.maxZ, id: q.id || 'wall', off: !!q.off, low: !!q.low || (!q.hidden && q.h < 1.3) });
  for (const p of z.pieces) {
    const s = SOLID[p.model];
    if (!s) continue;
    if (s.r) addCircle(w, p.x, p.z, s.r * p.s, p.id || p.model);
    else {
      const t = Math.abs(Math.sin(p.rot)) > 0.7;
      addBox(w, p.x, p.z, (t ? s.box[1] : s.box[0]) * p.s, (t ? s.box[0] : s.box[1]) * p.s, p.id || p.model, !!s.low);
    }
  }
  for (const b of z.braziers) addCircle(w, b.x, b.z, 0.75, 'brazier');
  for (const n of z.npcs) if (n.r) addCircle(w, n.x, n.z, n.r, `npc:${n.id}`);
  w.gates = {};
  for (const g of z.gates) {
    const r = Math.abs(Math.sin(g.rot)) > 0.7;
    const b = addBox(w, g.x, g.z, r ? 0.9 : g.w, r ? g.w : 0.9, g.id);
    b.off = !!open[g.id];
    w.gates[g.id] = b;
  }
  return w;
}
