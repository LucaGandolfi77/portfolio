/** Greybox view: the collision world and the part spheres, drawn with the real lighting. */
import { Merge, boxModule, PropBatch } from './static.js';
const C = { house: [0xb9ab93, 1], zinc: [0x7d8791, 9], chimney: [0x9a6248, 11], iron: [0x2e3c3a, 3], post: [0x24312f, 3], stone: [0x9d9587, 1], wood: [0x7a5a3a, 8], brick: [0x8a4f3c, 11], rail: [0x24312f, 3] };
export function greyCity(engine, layout) {
  const m = new Merge(260, 0, 0, 20000), mods = {}; const mod = (c, k) => (mods[c + '-' + k] ??= boxModule(c, k)); const b = layout.bounds;
  const g = mod(0x6f6b66, 10); for (let x = b.x0; x < b.x1; x += 10) for (let z = b.z0; z < b.z1; z += 10) if (!layout.pits.some((p) => Math.abs(x + 5 - p.x) < p.hx - 1 && Math.abs(z + 5 - p.z) < p.hz)) m.add(g, x + 5, -0.5, z + 5, 0, 10, 1, 10);
  for (const s of layout.solids) { const [c, k] = C[s.kind] || C.stone; const y1 = s.y2 === undefined ? s.y1 : (s.y1 + s.y2) / 2; m.add(mod(c, k), s.x, (s.y0 + y1) / 2, s.z, s.yaw || 0, s.hx * 2, y1 - s.y0, s.hz * 2); }
  const r = m.mesh(); engine.scene.add(r.mesh); engine.casters.add(r.shadow);
}
export class GreyActors {
  constructor(engine) { this.batches = {}; for (const [n, c, k] of [['body', 0x3d5a55, 3], ['hero', 0x1f5a5e, 6], ['v0', 0xf08a3c, 5], ['v1', 0xf2e6c4, 5], ['v2', 0x62bdf5, 5], ['bolt', 0xffe9a8, 5]]) { const b = this.batches[n] = new PropBatch(boxModule(c, k), Array.from({ length: 90 }, () => ({ x: 0, y: 0, z: 0, gone: true }))); engine.scene.add(b.mesh); engine.casters.add(b.shadow); } }
  update(sim) { const L = {}; for (const k in this.batches) { L[k] = 0; for (const q of this.batches[k].all) q.gone = true; } const put = (k, x, y, z, yaw, s) => { const q = this.batches[k].all[L[k]++]; if (q) Object.assign(q, { x, y, z, yaw, s, gone: false }); };
    const p = sim.player; for (let i = 0; i < 4; i++) put('hero', p.x, p.y + 0.25 + i * (p.crouch ? 0.25 : 0.45), p.z, p.yaw, 0.45 - (i === 3 ? 0.15 : 0));
    for (const m of sim.machines) { const c = Math.cos(m.yaw), s = Math.sin(m.yaw); for (const h of m.def.hull) put('body', m.x + (h.z || 0) * s, m.y + (m.state === 'stall' ? h.y * 0.5 : h.y), m.z + (h.z || 0) * c, m.yaw, h.r * 1.7); for (const id in m.parts) if (m.parts[id].on) { const q = m.parts[id]; put('v' + m.def.parts[id].voice, q.x, q.y, q.z, m.yaw, m.def.parts[id].r * 1.3); } }
    for (const b of sim.bolts) put('bolt', b.x, b.y, b.z, 0, 0.12); for (const b of sim.shots) put('v0', b.x, b.y, b.z, 0, 0.3); for (const b of sim.pickups) put('bolt', b.x, b.y, b.z, 0, 0.15);
    for (const k in this.batches) this.batches[k].pick(null); }
}
