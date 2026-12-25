/** The three great ones. The gauge still decides, but three times over: each time it empties or boils over, they change. */
import { fight, singing } from './machine.js';
import { angDiff, dist2, turnTo, yawTo } from '../core/math.js';
import { GAUGE } from '../data/rules.js';

export class Boss {
  constructor(sim, m, o = {}) { this.sim = sim; this.m = m; this.on = false; m.phase = 0; this.ways = []; this.kneel = 0; this.tilt = 0; this.tired = 0; this.voiceT = 0; this.adds = o.adds || []; this.arena = o.arena || null; this.onEnd = o.onEnd; this.stuckT = 0; this.mercy = false; }
  start() { if (this.on) return; this.on = true; this.m.state = 'fight'; this.m.aware = 1.2; this.m.cds = { any: 2 }; this.sim.emit('bossStart', { m: this.m.uid, kind: this.m.kind }); }
  /** After a defeat: the phase already won stays won. */
  reset() { const m = this.m; if (m.gone) return; this.on = false; this.kneel = 0; this.tilt = 0; m.gauge = GAUGE.rest; m.atk = null; m.x = m.home.x; m.z = m.home.z; m.yaw = m.job.yaw || 0; m.state = 'work'; m.stun = 0; m.alt = undefined; for (const a of this.sim.machines) if (a.add) a.gone = true; }

  empty(m) { this.turn(m, 'fiacco'); }
  full(m) { this.sim.emit('vent', { m: m.uid, x: m.x, y: m.y + 2, z: m.z }); this.sim.blast(m.x, m.y, m.z, m.def.radius + 5, 20, 9, m); this.sim.cloud(m.x, m.z, m.def.radius + 4, 5, m.y); this.turn(m, 'scoppio'); }
  turn(m, way) {
    if (this.over || this.kneel > 0) { m.gauge = way === 'fiacco' ? 2 : 98; return; }
    this.ways.push(way); m.atk = null; m.speed = 0; this.kneel = 4.2; m.clip = m.def.rooted ? 'shake' : 'collapse'; m.clipT = 0; m.clipDur = m.def.rooted ? 0.7 : 1; this.sim.shots = [];
    this.sim.emit('bossPhase', { m: m.uid, kind: m.kind, phase: m.phase + 1, way, x: m.x, y: m.y + 2, z: m.z });
    if (!m.def.rooted && m.phase + 1 >= m.def.phases) this.end();
  }
  end() { this.over = true; this.m.state = 'stall'; this.m.t = 0; this.m.held = true; for (const a of this.sim.machines) if (a.add && !a.tuned) a.gone = true; this.sim.emit('bossDown', { m: this.m.uid, kind: this.m.kind, x: this.m.x, y: this.m.y + 2, z: this.m.z, burst: this.ways.filter((w) => w === 'scoppio').length }); this.sim.finish(this.m, this.ways.at(-1) === 'scoppio' ? 'burst' : 'clean'); this.onEnd?.(this); }
  /** In the gentle mode, whoever cannot find the notes gets them after a while. */
  help(dt) { this.stuckT += dt; if (this.stuckT > 40 && !this.mercy) { this.mercy = true; if (!this.helped) { this.helped = true; this.sim.emit('tip', { k: 'mercy' }); } } }
  /** The part a loose shot is lent to: what is still whole, then the pipes that empty it. */
  guide(at) { const m = this.m, D = m.def.parts, L = Object.keys(m.parts).filter((q) => singing(m, q)), on = L.filter((q) => m.parts[q].on), P = on.length ? on : L.filter((q) => D[q].push < 0); return P.sort((a, b) => Math.hypot(m.parts[a].x - at.x, m.parts[a].y - at.y, m.parts[a].z - at.z) - Math.hypot(m.parts[b].x - at.x, m.parts[b].y - at.y, m.parts[b].z - at.z))[0] || null; }
  next(m) {
    this.stuckT = 25; this.mercy = false;
    m.phase++; m.gauge = GAUGE.rest; m.clip = 'rise'; m.clipT = 0; m.clipDur = 0.9; m.stun = 0.9; m.cds = { any: 1.2 };
    for (const [kind, x, z] of this.adds[m.phase - 1] || []) { const a = this.sim.spawn({ kind, id: `add${this.sim.time}`, x, z, y: m.y, yaw: 0 }); a.add = true; a.aware = 1.2; a.state = 'fight'; this.sim.cloud(x, z, 2, 1.5, m.y); }
  }

  step(m, dt) {
    const sim = this.sim, p = sim.player;
    if (this.over) return;
    if (!this.on) { m.clip = m.def.rooted || m.clip !== 'look' ? 'idle' : m.clip; const A = this.arena; if (p.state !== 'down' && (A ? p.x > A.x0 && p.x < A.x1 && p.z > A.z0 && p.z < A.z1 && Math.abs(p.y - m.y) < 6 : dist2(m, p) < 20)) this.start(); return; }
    if (this.kneel > 0) { this.kneel -= dt; if (this.kneel <= 0) this.next(m); return; }
    if (m.stun > 0) { m.stun -= dt; return; }
    if (sim.difficulty === 'storia') this.help(dt);
    m.lost = 0; m.see = 1; m.last = { x: p.x, y: p.y, z: p.z };
    if (m.kind === 'bordone') this.bell(m, dt); else if (m.kind === 'organo') this.organ(m, dt); else if (m.kind === 'melma') this.mud(m);
    if (this.tilt > 0) return;
    if (m.def.rooted) { if (!m.atk) { m.yaw = turnTo(m.yaw, m.job.yaw || 0, dt); } const x = m.x, z = m.z, y = m.y, yaw = m.yaw; fight(sim, m, dt, 0); m.x = x; m.z = z; m.y = y; m.yaw = yaw + Math.max(-0.02, Math.min(0.02, angDiff(yawTo(m, p), yaw))) * dt; if (!m.atk) m.clip = m.parts.cuore.sealed ? (m.phase ? 'ready' : 'idle') : 'open'; return; }
    fight(sim, m, dt, (m.gauge < GAUGE.slow ? 0.65 : 1) * (m.frost >= 1 ? 0.45 : 1 - m.frost * 0.4) * (1 + m.phase * 0.12));
  }

  /** Bordone: a line on one of its yokes and the bell tips, showing the clapper. A crash or two broken yokes do it too. */
  bell(m, dt) {
    const sim = this.sim, C = m.parts.battaglio; this.tired -= dt;
    if (this.tilt > 0) { this.tilt -= dt; m.clip = 'tilt'; m.clipDur = 0; m.clipT += 0; C.sealed = false; C.heard = true; if (this.tilt <= 0) { if (C.on) C.sealed = true; this.tired = 7; m.clip = 'ready'; for (const l of sim.lines) if (l.a.m === m || l.b?.m === m) l.gone = true; } return; }
    const pulled = sim.lines.some((l) => !l.gone && l.b && (l.a.m === m && l.a.part?.startsWith('giogo') || l.b.m === m && l.b.part?.startsWith('giogo')) && (l.a.m !== l.b.m) && l.pull > 0.3);
    if (this.tired <= 0 && !m.atk && (pulled || this.crashed || (this.mercy || !m.parts.giogoS.on && !m.parts.giogoD.on) && (this.auto = (this.auto || 0) + dt) > 9)) { this.crashed = false; this.auto = 0; this.tilt = pulled ? 8 : 6; m.atk = null; m.speed = 0; m.clipT = 0; sim.emit('open', { m: m.uid, part: 'battaglio', x: C.x, y: C.y, z: C.z }); sim.emit('bossOpen', { kind: 'bordone' }); }
  }
  crash(m) { if (m.kind === 'bordone') this.crashed = true; }
  /** Madre Melma: her own mud slows her when the pumps are gone. */
  mud(m) { if (m.phase > 0 && !this.told) { this.told = true; this.sim.emit('bossOpen', { kind: 'melma' }); } }
  /** The organ loses its registers one by one; the heart that is left keeps changing voice. */
  organ(m, dt) {
    const T = ['grave', 'media', 'acuta'], left = T.filter((k) => m.parts[k].on).length, C = m.parts.cuore, sim = this.sim; const want = Math.min(2, 3 - left);
    if (want > m.phase) { this.kneel = 2.6; m.atk = null; m.clip = 'shake'; m.clipT = 0; m.clipDur = 0.7; sim.shots = []; sim.emit('bossPhase', { m: m.uid, kind: m.kind, phase: m.phase + 1, x: m.x, y: m.y + 4, z: m.z }); return; }
    if (!left && C.on) { C.heard = true; this.voiceT -= dt; if (this.voiceT <= 0) { this.voiceT = 5 - m.phase * 0.5; C.voice = (C.voice + 1 + sim.rng.int(2)) % 3; sim.emit('heartVoice', { v: C.voice, x: C.x, y: C.y, z: C.z }); } m.gauge = GAUGE.rest; }
    if (!C.on) this.end();
  }
}
