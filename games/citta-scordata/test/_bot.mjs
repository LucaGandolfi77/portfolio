/** A pretend human: late reactions, shaky aim, imperfect timing. Used to measure hunts, not to win them. */
import { Sim } from '../src/sim/sim.js';
import { aimCamera } from '../src/sim/player.js';
import { angDiff, dist2, yawTo, Rng } from '../src/core/math.js';
import { Builder } from '../src/data/city.js';
import { NOTE_FROM, NOTE_LEN } from '../src/data/tools.js';

const gauss = (r) => Math.sqrt(-2 * Math.log(r.next() + 1e-9)) * Math.cos(6.283 * r.next());

export function hunt(layout, world, { kind, seed = 1, reads = true, plan = 'cold', difficulty = 'caccia', reaction = 0.25, aimErr = 0.022, timing = 0.09, dodges = 0.8, limit = 300, stealth = false, setup, at, herd = false, keep = 9 }) {
  const start = at || { x: 34, y: 0, z: 20, yaw: 0 };
  const sim = new Sim(layout, { seed, world, difficulty, spawns: false, at: start });
  const rng = new Rng(seed * 7919 + 13); setup?.(sim);
  if (!sim.machines.length) sim.spawn({ kind, id: 't', x: start.x + 6, z: start.z + 9, yaw: 2, herd: null, points: [[start.x + 6, start.z + 9]] });
  const p = sim.player; const S = { shots: 0, tuned: 0, breaks: 0, hits: 0, t: 0, result: 'timeout', dmg: 0, attacks: {}, heals: 0 };
  for (const m of sim.machines) for (const id in m.parts) m.parts[id].heard = reads;
  let hold = 0, want = 0, errY = 0, errP = 0, dodgeAt = -1, strafe = 1, strafeT = 0, target = null, tid = null, think = 0; const inp = {};
  const steps = limit * 60;
  for (let i = 0; i < steps; i++) {
    for (const k in inp) delete inp[k]; inp.yaw = p.aimYaw; inp.pitch = p.aimPitch; inp.mx = inp.mz = 0;
    const alive = sim.machines.filter((m) => !m.gone && !m.tuned && !(m.def.boss && sim.boss?.over));
    if (!alive.length) { S.result = S.last || 'won'; break; }
    if (p.state === 'down') { S.result = 'down'; break; }
    if (p.hp < 45 && sim.ammo.tisana > 0) { inp.heal = true; S.heals++; }
    think -= 1 / 60;
    if (think <= 0 || !target || target.gone) { think = 0.4; target = alive.sort((a, b) => dist2(a, p) - dist2(b, p))[0]; tid = reads ? choose(target, plan) : null; }
    const m = target, d = dist2(m, p), a = yawTo(p, m);
    if (m.state === 'stall') { inp.mx = Math.sin(a); inp.mz = Math.cos(a); if (d < m.def.radius + 1.6) { inp.mx = inp.mz = 0; if (p.state === 'ground') inp.act = true; } inp.fire = false; hold = 0; inp.cancel = true; sim.step(inp); collect(sim, S); continue; }
    if (m.state === 'burst') { inp.mx = -Math.sin(a); inp.mz = -Math.cos(a); inp.cancel = true; hold = 0; sim.step(inp); collect(sim, S); continue; }
    // move: circle at a comfortable distance
    strafeT -= 1 / 60; if (strafeT <= 0) { strafeT = rng.range(1, 2.6); strafe = rng.chance(0.5) ? 1 : -1; }
    const Pt = tid && m.parts[tid], behind = Pt && m.def.size > 1 && ((Pt.x - m.x) * (p.x - m.x) + (Pt.z - m.z) * (p.z - m.z)) / d < -0.25; if (behind) { const cr = (Pt.x - m.x) * (p.z - m.z) - (Pt.z - m.z) * (p.x - m.x); strafe = cr < 0 ? 1 : -1; strafeT = 1; }
    const away = d < keep - 2 ? Math.PI : d > keep + 4 ? 0 : strafe * 1.45, ma = a + away; inp.mx = Math.sin(ma) * 0.95; inp.mz = Math.cos(ma) * 0.95;
    // dodge what is announced
    if (m.atk && m.atk.phase === 'wind' && !m.atk.seen) { m.atk.seen = true; dodgeAt = rng.chance(dodges) ? sim.time + Math.max(reaction, m.atk.wind - 0.06 + (m.atk.def.shape === 'wave' ? (d - 0.6) / m.atk.def.speed : 0) + gauss(rng) * 0.09) : -1; }
    if (dodgeAt > 0 && sim.time >= dodgeAt && dodgeAt + 0.2 > sim.time) { inp.dodge = true; dodgeAt = -1; const s = a + strafe * 1.6; inp.mx = Math.sin(s); inp.mz = Math.cos(s); }
    // aim
    const useHeat = plan === 'hot' && (!tid || !m.off.vent === false) && sim.ammo.brace > 0 && m.off.vent;
    if (useHeat) { inp.tool = 'mantice'; inp.essence = 'brace'; if (d > 5.5) { inp.mx = Math.sin(a); inp.mz = Math.cos(a); } } else inp.tool = 'cannetta';
    const P = tid && m.parts[tid] ? m.parts[tid] : { x: m.x, y: m.y + m.def.height * 0.45, z: m.z };
    const c = aimCamera(p, p.aimYaw, p.aimPitch, {}); const ty = Math.atan2(P.x - c.x, P.z - c.z), tp = Math.atan2(P.y - c.y, Math.hypot(P.x - c.x, P.z - c.z));
    if (i % 12 === 0) { errY = gauss(rng) * aimErr; errP = gauss(rng) * aimErr; }
    const k = 1 - Math.exp(-(1 / 60) / (reaction * 0.55)); inp.yaw = p.aimYaw + angDiff(ty + errY, p.aimYaw) * k; inp.pitch = p.aimPitch + (tp + errP - p.aimPitch) * k;
    if (sim.ammo.spilli < 4) sim.craft('spilli'); if (sim.ammo.spilli < 1) sim.ammo.spilli = 1; // the bot does not loot between shots
    if (useHeat) inp.fire = d < 8;
    else if (behind) hold = 0; else if (p.cool <= 0 && d < 24 && sim.world.sees({ x: p.x, y: p.y + 1.4, z: p.z }, { x: P.x, y: P.y, z: P.z })) {
      if (!hold) { const v = reads && tid && m.parts[tid] ? m.parts[tid].voice : reads ? 0 : -1; want = v < 0 ? 0.13 : NOTE_FROM + NOTE_LEN * (v + 0.5) + gauss(rng) * timing; hold = 1e-6; }
      hold += 1 / 60; inp.fire = hold < want; if (!inp.fire) { hold = 0; S.shots++; }
    } else hold = 0;
    sim.step(inp); collect(sim, S);
  }
  S.t = +sim.time.toFixed(1); S.hp = Math.round(p.hp); S.sim = sim; return S;
}

/** What a player who has listened goes for: plating over the heart, then the parts that push the right way, then the open pipes. */
function choose(m, plan) {
  const sgn = plan === 'hot' ? 1 : -1, all = Object.keys(m.parts), D = m.def.parts, open = all.filter((q) => !m.parts[q].sealed), sealed = all.some((q) => m.parts[q].sealed);
  if (sealed && plan === 'cold') { const s = open.find((q) => m.parts[q].on && D[q].kind === 'shell'); if (s) return s; }
  const on = open.filter((q) => m.parts[q].on && D[q].kind !== 'shell').sort((a, b) => sgn * (D[b].push - D[a].push));
  if (on.length && (Math.sign(D[on[0]].push) === sgn || m.def.boss)) return on[0];
  const pipe = open.filter((q) => !m.parts[q].on && D[q].kind !== 'shell' && Math.sign(D[q].push) === sgn); return pipe[0] || on[0] || open.find((q) => m.parts[q].on) || open[0];
}
/** A bare yard with a few pillars, for the great ones. */
export function yard(half = 24) { const b = new Builder(); b.bounds = { x0: -half - 4, x1: half + 4, z0: -half - 4, z1: half + 4 }; for (const s of [-1, 1]) { b.solid(s * (half + 1), 0, 2, half * 2 + 4, 0, 8, { kind: 'stone' }); b.solid(0, s * (half + 1), half * 2 + 4, 2, 0, 8, { kind: 'stone' }); for (const q of [-1, 1]) b.solid(s * half * 0.5, q * half * 0.5, 2, 2, 0, 7, { kind: 'stone' }); } return b.layout(); }

function collect(sim, S) { for (const e of sim.drain()) { if (e.t === 'break') S.breaks++; if (e.t === 'hit') { S.hits++; if (e.tuned) S.tuned++; } if (e.t === 'hurt') { S.dmg += e.dmg; } if (e.t === 'finish') S.last = e.how; if (e.t === 'windup') S.attacks[e.id] = (S.attacks[e.id] || 0) + 1; } }
