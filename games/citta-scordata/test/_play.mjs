/** Walks a whole campaign through the same buttons a person has: teleports instead of walking, wins fights by decree. */
import { hit } from '../src/sim/machine.js';
import { Sim } from '../src/sim/sim.js';
import { Quests } from '../src/sim/quests.js';
import { QUESTS } from '../src/data/quests.js';
import { MACHINES } from '../src/data/machines.js';

export function newGame(layout, world, o = {}) { const sim = new Sim(layout, { world, seed: 3, ...o }); new Quests(sim); return sim; }
const put = (sim, q, r = 0.9) => { const p = sim.player; for (let a = 0; a < 24; a++) { const t = { x: q.x + Math.sin(a * 0.8 + (q.yaw || 0)) * r * (1 + a / 16), y: q.y || 0, z: q.z + Math.cos(a * 0.8 + (q.yaw || 0)) * r * (1 + a / 16) }; const w = { ...t }; sim.world.resolve(w, 0.34, 1.75); if (Math.hypot(w.x - t.x, w.z - t.z) < 0.05 && Math.abs(sim.world.ground(t.x, t.z, t.y + 0.3) - t.y) < 0.6) { Object.assign(p, w, { state: 'ground', vx: 0, vz: 0, vy: 0, speed: 0, crouch: false, busy: null }); p.fallY = p.y; return true; } } return false; };
export const run = (sim, n, inp = {}) => { for (let i = 0; i < n; i++) { sim.step(inp); inp = {}; } };
const read = (sim) => { let n = 0; while (sim.dialog && n++ < 60) { const l = sim.dialog.lines[sim.dialog.i]; sim.quests.next(l[0] === 'choice' ? 1 : undefined); } };
export function press(sim, k, id) { sim.step({}); const i = sim.prompts.findIndex((q) => q.k === k && (!id || (q.who || q.door?.id || q.ear?.id) === id)); if (i < 0) throw new Error(`no prompt ${k} ${id || ''}: ${sim.prompts.map((q) => q.k)} at ${sim.player.x.toFixed(1)},${sim.player.y.toFixed(1)},${sim.player.z.toFixed(1)}`); sim.step(i ? { act2: true } : { act: true }); }

/** Does whatever the current step of a mission asks for. */
export function solve(sim, id) {
  const Q = sim.quests, s = Q.stepOf(id), S = Q.state[id], i = S.i; read(sim); if (Q.done(id) || S.i !== i) return; sim.god = true; sim.combat = 0;
  const target = (kind, f = () => true) => { Q.ensure(kind); let m = sim.machines.find((q) => q.kind === kind && !q.gone && !q.tuned && q.src && f(q)); if (!m) { Object.assign(sim.player, { x: 0, y: 0, z: 100 }); run(sim, 70); m = sim.machines.find((q) => q.kind === kind && !q.gone && !q.tuned && q.src); } if (!m) throw new Error('no ' + kind); return m; };
  const stall = (m) => { m.gauge = 0; m.state = 'stall'; m.t = 0; if (!put(sim, m, m.def.radius + 0.8)) throw new Error('cannot stand near ' + m.kind); m.x = m.x; };
  if (s.k === 'goto') { const q = Q.at(s.at); if (s.ride) { const m = target2(sim); m.x = q.x; m.z = q.z; m.y = q.y; sim.mount(m); } else put(sim, q, 0.2); run(sim, 3); }
  else if (s.k === 'ride') { const m = target('staffetta'); tune(sim, m, stall); put(sim, m, 1.2); press(sim, 'ride'); run(sim, 2); }
  else if (s.k === 'talk') { const n = Q.npc(s.who); if (!n) throw new Error('nobody: ' + s.who); if (!put(sim, n, 1.6)) throw new Error('cannot reach ' + s.who); press(sim, 'talk', s.who); read(sim); }
  else if (s.k === 'hear') { const m = target(s.kind); if (!put(sim, m, 7)) throw new Error('hear'); sim.step({ listen: true }); run(sim, 3); }
  else if (s.k === 'hunt') { const m = target(s.kind); if (s.how === 'tuned') tune(sim, m, stall); else { stall(m); press(sim, 'dismantle'); run(sim, 110); } }
  else if (s.k === 'lesson') { const m = target(s.kind); put(sim, m, 7); run(sim, 2); const u = sim.machines.find((q) => q.pupil); if (!u) throw new Error('no pupil'); for (let k = 0; k < 9 && u.pupil; k++) hit(sim, u, u.pupil, 1, { tuned: true, note: 0, from: sim.player }); if (!put(sim, u, u.def.radius + 0.8)) throw new Error('pupil out of reach'); press(sim, 'dismantle'); run(sim, 110); }
  else if (s.k === 'break') { const m = target(s.kind); sim.onBreak(m, s.part, 'x'); }
  else if (s.k === 'craft') { sim.bag.ferro = 5; sim.bag.ottone = 5; sim.ammo.spilli = 4; if (!sim.craft('spilli')) throw new Error('craft'); run(sim, 2); }
  else if (s.k === 'gather') { sim.gain(s.item, s.n); run(sim, 2); }
  else if (s.k === 'ear') { const e = sim.layout.ears.find((q) => q.id === s.id); if (!put(sim, e, 1.1)) throw new Error('ear'); press(sim, 'ear', s.id); run(sim, 90); }
  else if (s.k === 'door') { const d = sim.layout.doors.find((q) => q.id === s.id); if (!put(sim, { ...d, x: d.x + Math.sin(d.yaw) * 1.4, z: d.z + Math.cos(d.yaw) * 1.4 }, 0.1)) throw new Error('door ' + s.id); press(sim, 'door', s.id); run(sim, 40); if (d.id.endsWith('_out') === sim.player.z > 236) throw new Error('door leads nowhere'); }
  else if (s.k === 'use') { const pts = Q.marks(s); pts.forEach((q, j) => { if (S.got.includes(j)) return; if (!put(sim, q, s.at === 'boss' ? 3.4 : 1.1)) throw new Error('use ' + id + i + ':' + j); press(sim, 'use'); run(sim, 140); read(sim); }); }
  else if (s.k === 'boss') { put(sim, { x: s.at.x, y: s.at.y || 0, z: s.at.z - 12 }, 0.5); run(sim, 5); if (!sim.boss.on) throw new Error('boss asleep'); sim.boss.end(); run(sim, 2); }
  else if (s.k === 'ending') Q.finale(sim.wish || 'la');
  else if (s.k !== 'say') throw new Error('step ' + s.k);
  read(sim); if (!Q.done(id) && Q.state[id].i === i) throw new Error(`${id} step ${i} (${s.k}) did not advance; prompts ${sim.prompts.map((q) => q.k)}`);
}
const target2 = (sim) => sim.machines.find((m) => m.kind === 'staffetta' && m.tuned && !m.gone);
export function tune(sim, m, stall) { for (const k of Object.keys(MACHINES[m.kind].parts)) (sim.know[m.kind] ??= []).push(k); for (const o of sim.machines) if (o.tuned && o !== m && !o.ridden) o.gone = true; stall(m); press(sim, 'tune'); for (let i = 0; i < 1500 && sim.tune; i++) { const T = sim.tune; sim.step({ act: T.voice === T.seq[T.i] && T.phase > 0.3 && T.phase < 0.7 && T.wait <= 0 }); } if (!m.tuned) throw new Error('tuning failed'); run(sim, 5); }
export function finish(sim, id, log) { let n = 0; while (!sim.quests.done(id)) { if (n++ > 20) throw new Error('stuck in ' + id); solve(sim, id); log?.(id, sim.quests.state[id].i); } }
export { QUESTS };
