/* What the context button would do right now: the nearest thing in front of the cat that the story allows. Pure. */
import { dirOf } from './move.js';

export const RANGE = 1.0, NPC_RANGE = 1.35, FACING = 1.25; // metres, radians (about 70 degrees each side)

/** level: from buildLevel. state: {knocked:Set, picked:Set, memories:Set}. allowed(kind, id): story gate (default: everything). */
export function findInteraction(cat, level, state = {}, allowed = () => true) {
  if (!cat.grounded || cat.jump) return null;
  const [dx, dz] = dirOf(cat.heading), knocked = state.knocked || new Set(), picked = state.picked || new Set();
  const cands = [], mems = state.memories || new Set();
  for (const k of level.knocks) if (!knocked.has(k.id)) cands.push({ kind: 'knock', id: k.id, x: k.x, y: k.y, z: k.z });
  for (const p of level.pickups) if (!picked.has(p.id)) cands.push({ kind: 'pick', id: p.id, x: p.x, y: p.y, z: p.z });
  for (const n of level.npcs || []) cands.push({ kind: 'talk', id: n.id, x: n.x, y: n.y, z: n.z, range: NPC_RANGE });
  for (const m of level.memories || []) if (!mems.has(m.id)) cands.push({ kind: 'memory', id: m.id, x: m.x, y: m.y, z: m.z });
  for (const i of level.interacts) cands.push({ kind: i.what, id: i.id, x: i.x, y: i.y, z: i.z });
  for (const c of level.checkpoints) if (c.what === 'nap') cands.push({ kind: 'nap', id: c.id, x: c.x, y: c.y, z: c.z });
  let best = null, bestD = Infinity;
  for (const c of cands) {
    const vx = c.x - cat.x, vz = c.z - cat.z, d = Math.hypot(vx, vz);
    if (d > (c.range || RANGE) || Math.abs(c.y - cat.y) > 0.95 || !allowed(c.kind, c.id)) continue;
    if (d > 0.35) { const ang = Math.acos(Math.max(-1, Math.min(1, (vx * dx + vz * dz) / d))); if (ang > FACING) continue; }
    if (d < bestD) { best = c; bestD = d; }
  }
  return best;
}
