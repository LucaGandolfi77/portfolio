/** Colombe, the people and the Scordate on screen: which clip, how clips are layered, scarf, wheels, broken parts. */
import { Skinned, PARTS } from './skinned.js';
import { Pose, Skeleton, samplePose, qmul, qrot, qaxis, qconj, qnlerp, qfrom } from './rig.js';
import { clamp, damp, angDiff, dist2, lerp, smooth } from '../core/math.js';
import { PLAYER as P } from '../data/rules.js';
import { MELEE } from '../data/tools.js';

const Q = new Float32Array(4), Q2 = new Float32Array(4), Q3 = new Float32Array(4), V = new Float32Array(3), T0 = new Float32Array(3);
const setYaw = (u, yaw) => u.uRQ.value.set(0, Math.sin(yaw / 2), 0, Math.cos(yaw / 2));

/** The human pack stores pelvis and tools as absolute positions: turn them into offsets once. */
export function preparePeople(pack) {
  if (pack.ready) return pack; pack.ready = true; const at = (n) => pack.bones.indexOf(n), mv = [at('pelvis'), at('toolR'), at('toolL')], r = pack.rest, par = pack.parent;
  for (const c of Object.values(pack.clips)) { c.mv = mv; for (let f = 0; f < c.f; f++) mv.forEach((b, i) => { for (let k = 0; k < 3; k++) c.t[f * 9 + i * 3 + k] -= r[b * 3 + k] - (par[b] < 0 ? 0 : r[par[b] * 3 + k]); }); }
  return pack;
}
const UPPER = { pelvis: 0, spine: 0.55, chest: 1, head: 1, uarmL: 1, farmL: 1, handL: 1, uarmR: 1, farmR: 1, handR: 1, scarf1: 1, scarf2: 1, pack: 1, toolR: 1, toolL: 1 };

export class Person {
  constructor(engine, rigPack, lods) {
    this.pk = preparePeople(rigPack); this.sk = new Skeleton(this.pk); this.pose = new Pose(this.sk.n); this.a = new Pose(this.sk.n); this.b = new Pose(this.sk.n); this.snap = new Pose(this.sk.n); this.fade = 1; this.fadeT = 0.15; this.key = ''; this.phase = 0;
    this.skin = new Skinned(lods, this.sk.n, this.sk.data); engine.scene.add(this.skin.mesh); engine.casters.add(this.skin.shadow); this.engine = engine;
    this.mask = Float32Array.from(this.pk.bones, (b) => UPPER[b] ?? 0); this.tail = [0, 1].map(() => ({ x: 0, y: 0, z: 0, ox: 0, oy: 0, oz: 0 })); this.fresh = true; this.over = null; this.overW = 0;
  }
  clip(n) { return this.pk.clips[n]; }
  sample(out, n, u) { return samplePose(out, this.pk.clips[n], u); }
  /** Starts a cross-fade when the base action changes. */
  base(key, fade = 0.15) { if (key !== this.key) { this.key = key; this.snap.copy(this.pose); this.fade = 0; this.fadeT = fade; return true; } return false; }
  settle(dt) { if (this.fade < 1) { this.fade = Math.min(1, this.fade + dt / this.fadeT); this.b.copy(this.snap); this.pose.copy(this.b.mix(this.pose, smooth(this.fade))); } }
  tool(n) { for (let i = 1; i <= 6; i++) this.skin.parts[i].x = i === n ? 1 : 0; }

  /** Scarf ends: two small weights on strings, in the world, blown by speed and wind. */
  scarf(x, y, z, yaw, dt, wind = 0.6) {
    const sk = this.sk, a = sk.at.scarf1, b = sk.at.scarf2, s = Math.sin(yaw), c = Math.cos(yaw), w = (o, m) => { o[0] = m[0] * c + m[2] * s + x; o[1] = m[1] + y; o[2] = -m[0] * s + m[2] * c + z; return o; };
    sk.one(this.pose, a); const root = w([], sk.P[a]), L = [0.21, 0.26], t = this.time = (this.time || 0) + dt; let px = root[0], py = root[1], pz = root[2];
    const steps = this.fresh ? 1 : 2, h = Math.min(dt, 0.05) / steps;
    for (let i = 0; i < 2; i++) { const q = this.tail[i]; if (this.fresh || Math.hypot(q.x - px, q.y - py, q.z - pz) > 3) { q.x = q.ox = px; q.y = q.oy = py - L[i]; q.z = q.oz = pz; }
      for (let k = 0; k < steps; k++) { const vx = (q.x - q.ox) * 0.93, vy = (q.y - q.oy) * 0.93, vz = (q.z - q.oz) * 0.93; q.ox = q.x; q.oy = q.y; q.oz = q.z; q.x += vx + (Math.sin(t * 2.1 + i) * 1.6 + 0.8) * wind * h * h * 4; q.y += vy - 11 * h * h + Math.sin(t * 5.3 + i * 2) * wind * h * h * 6; q.z += vz + Math.cos(t * 1.7 + i) * wind * h * h * 6;
        // not through the back or the organ
        const lx = (q.x - x) * c - (q.z - z) * s, lz = (q.x - x) * s + (q.z - z) * c; if (lz > -0.16 && Math.abs(lx) < 0.3) { const f = -0.16 - lz; q.x += f * s; q.z += f * c; } if (lx < 0.17 && lz < -0.1) { const f = 0.17 - lx; q.x += f * c * 0.5; q.z -= f * s * 0.5; }
        const dx = q.x - px, dy = q.y - py, dz = q.z - pz, l = Math.hypot(dx, dy, dz) || 1, m = L[i] / l; q.x = px + dx * m; q.y = py + dy * m; q.z = pz + dz * m; }
      const wx = q.x - px, wz = q.z - pz, l = Math.hypot(wx, q.y - py, wz); V[0] = (wx * c - wz * s) / l; V[1] = (q.y - py) / l; V[2] = (wx * s + wz * c) / l; qfrom(sk.W[i ? b : a], DOWN, V);
      if (!i) { const r = sk.rest; T0[0] = r[b * 3] - r[a * 3]; T0[1] = r[b * 3 + 1] - r[a * 3 + 1]; T0[2] = r[b * 3 + 2] - r[a * 3 + 2]; qrot(T0, sk.W[a], T0); for (let k = 0; k < 3; k++) sk.P[b][k] = sk.P[a][k] + T0[k]; }
      px = q.x; py = q.y; pz = q.z; }
    this.fresh = false;
  }
  put(x, y, z, yaw) { const u = this.skin.u; setYaw(u, yaw); u.uRP.value.set(x, y, z); this.sk.write(this.pose); }
  dispose() { this.engine.scene.remove(this.skin.mesh); this.engine.casters.remove(this.skin.shadow); this.skin.dispose(); }
}
const DOWN = [0, -1, 0], BUSY = { tune: 'tune', dismantle: 'dismantle', silent: 'dismantle', work: 'dismantle' };
const TOOLS = { cannetta: 1, mantice: 2, argano: 3, carillon: 0 }, AIMS = { cannetta: 'aim_cannetta', mantice: 'aim_mantice', argano: 'aim_argano', carillon: 'aim_carillon' }, FIRES = { cannetta: ['fire_cannetta', 0.32], argano: ['fire_argano', 0.4], carillon: ['throw', 0.45] };

export class HeroView extends Person {
  constructor(engine, pack) { super(engine, pack, pack.who.colombe); this.ov = null; this.aimW = 0; this.legs = 0; this.vyaw = null; this.crouchK = 0; this.walkK = 0; this.runK = 0; this.lean = 0; this.lower = new Pose(this.sk.n); }
  event(e) {
    if (e.t === 'shoot' && FIRES[e.tool]) this.ov = { n: FIRES[e.tool][0], t: 0, d: FIRES[e.tool][1], aim: true };
    else if (e.t === 'listen') this.ov = { n: 'listen', t: 0, d: 1.35, tool: 5 };
    else if (e.t === 'healed') this.ov = { n: 'heal', t: 0, d: 1, tool: 6 };
    else if (e.t === 'hurt') this.ov = { n: 'hurt', t: 0, d: 0.4 };
    else if (e.t === 'land' && e.drop > 0.8) this.landT = e.drop > 3 ? 0.36 : 0.22;
  }
  /** Mixes a whole-body clip into the pose being built. */
  add(n, u, k) { if (k <= 0.001) return; this.sample(this.b, n, u); if (k >= 0.999) this.pose.copy(this.b); else this.pose.mix(this.b, k); }

  update(sim, dt, o = {}) {
    const p = sim.player, s = p.state, C = this.pk.clips; dt = Math.min(dt, 0.1) * sim.timeScale; this.landT = Math.max(0, (this.landT || 0) - dt);
    const moving = p.speed > 0.25 && (s === 'ground' || s === 'melee'), yawNow = s === 'dodge' && !o.still ? p.dodgeYaw : p.yaw; this.vyaw = this.vyaw === null ? yawNow : this.vyaw + clamp(angDiff(yawNow, this.vyaw), -20 * dt, 20 * dt); const yaw = this.vyaw;
    this.crouchK = damp(this.crouchK, p.crouch ? 1 : 0, 12, dt); let tool = TOOLS[p.tool], twist = 0;
    // legs turn towards where she goes; the chest stays on the target
    if (moving && p.aiming) { const d = angDiff(Math.atan2(p.vx, p.vz), yaw); const back = Math.abs(d) > 1.75; twist = back ? angDiff(d, Math.PI) : d; this.dir = back ? -1 : 1; } else this.dir = 1;
    this.legs = damp(this.legs, clamp(twist, -1.3, 1.3), 10, dt);
    if (s === 'ground' || s === 'melee' && p.speed > 1.2 && false) {
      this.base('foot', this.key === 'melee' ? 0.18 : 0.12); this.walkK = damp(this.walkK, clamp(p.speed / 1.4), 14, dt); this.runK = damp(this.runK, clamp((p.speed - 2.6) / 2.6), 12, dt);
      const stride = lerp(lerp(C.walk.stride, C.run.stride, this.runK), C.cwalk.stride, this.crouchK); this.phase = (this.phase + this.dir * p.speed * dt / stride + 1) % 1; this.idle = (this.idle || 0) + dt;
      this.sample(this.pose, 'idle', this.idle / C.idle.dur); this.add('cidle', this.idle / C.cidle.dur, this.crouchK);
      if (this.walkK > 0.01) { this.sample(this.a, 'walk', this.phase); if (this.runK > 0.01) { this.sample(this.b, 'run', this.phase); this.a.mix(this.b, this.runK); } if (this.crouchK > 0.01) { this.sample(this.b, 'cwalk', this.phase); this.a.mix(this.b, this.crouchK); } this.pose.mix(this.a, this.walkK); }
      if (this.landT > 0) this.add('land', 0.3 + 0.7 * (1 - this.landT / 0.36), 0.8 * (1 - this.walkK * 0.6));
    } else if (s === 'melee') { this.base('melee' + p.combo, 0.07); const w = MELEE.wind, tot = w + MELEE.rec, u = p.t < w ? p.t / w * 0.44 : 0.44 + (p.t - w) / (tot - w) * 0.56; this.sample(this.pose, p.combo ? 'melee1' : 'melee2', u); tool = 4; } else if (s === 'dodge') { this.base('dodge', 0.06); this.sample(this.pose, 'dodge', p.t / P.dodgeT); } else if (s === 'air') { this.base(p.vy > 0.5 || p.t < 0.4 && this.key === 'jump' ? 'jump' : 'fall', 0.16); if (this.key === 'jump') this.sample(this.pose, 'jump', p.t / 0.5); else this.sample(this.pose, 'fall', p.t / 0.8); } else if (s === 'climb') { this.base('climb', 0.18); this.sample(this.pose, 'climb', p.y / C.climb.stride); tool = 0; } else if (s === 'vault') { this.base(p.move.high ? 'mantle' : 'vault', 0.09); this.sample(this.pose, p.move.high ? 'mantle' : 'vault', p.move.t); tool = 0; } else if (s === 'zip') { this.base('zip', 0.12); this.sample(this.pose, 'zip', p.t / 1.6); tool = 4; } else if (s === 'busy') { const n = p.busy?.clip || BUSY[p.busy?.kind] || 'pick'; this.base(n, 0.2); this.sample(this.pose, C[n] ? n : 'pick', C[n].loop ? p.t / C[n].dur : clamp(p.t / (p.busy?.dur || C[n].dur))); tool = n === 'tune' ? 5 : n === 'dismantle' ? 4 : 0; } else if (s === 'ride') { this.base('ride', 0.2); this.sample(this.pose, 'ride', p.t / 0.9); tool = 0; } else if (s === 'down') { this.base('down', 0.1); this.sample(this.pose, 'down', p.t / 1.5); tool = 0; }
    this.settle(dt);
    // upper body: aiming, shooting, listening, drinking
    const can = s === 'ground' || s === 'air' || s === 'ride'; let up = null, u = 0, aim = p.aiming && can;
    if (this.ov) { this.ov.t += dt; if (this.ov.t >= this.ov.d || !can && this.ov.n !== 'hurt') this.ov = null; else { up = this.ov.n; u = this.ov.t / this.ov.d; if (this.ov.tool) tool = this.ov.tool; aim ||= this.ov.aim; } }
    if (!up && aim) { up = AIMS[p.tool]; if (p.tool === 'mantice' && !p.held) up = 'hold_mantice'; u = p.t / C[up].dur; }
    this.overW = damp(this.overW, up ? 1 : 0, up ? 20 : 10, dt); this.aimK = damp(this.aimK || 0, aim ? 1 : 0, 18, dt);
    if (up) { this.sample(this.a, up, u); if (up !== this.lastUp) { this.uSnap ??= new Pose(this.sk.n); this.uSnap.copy(this.upPose ?? this.a); this.uF = this.lastUp && this.overW > 0.4 ? 0 : 1; this.lastUp = up; } this.uF = Math.min(1, this.uF + dt / 0.1); this.upPose ??= new Pose(this.sk.n); this.upPose.copy(this.uSnap).mix(this.a, smooth(this.uF)); } else if (this.overW < 0.02) this.lastUp = null;
    const sk = this.sk, at = sk.at;
    if (Math.abs(this.legs) > 0.01) { qaxis(Q, 0, 1, 0, this.legs); qmul(this.pose.q[0], Q, this.pose.q[0]); qaxis(Q, 0, 1, 0, -this.legs); qmul(this.pose.q[at.spine], Q, this.pose.q[at.spine]); }
    if (this.overW > 0.01 && this.upPose) {
      const U = this.upPose, w = this.overW; qmul(Q, U.q[0], U.q[at.spine]); qmul(Q, Q, U.q[at.chest]); // the chest as the clip wants it, in the model
      qaxis(Q2, 1, 0, 0, -(p.aimPitch || 0) * this.aimK * 0.95); qmul(Q, Q2, Q); if (this.crouchK > 0.02) { qaxis(Q2, 1, 0, 0, 0.12 * this.crouchK); qmul(Q, Q2, Q); }
      sk.one(this.pose, 0); sk.one(this.pose, at.spine); qconj(Q3, sk.W[at.spine]); qmul(Q3, Q3, Q); const c0 = this.pose.q[at.chest]; qnlerp(c0, c0, Q3, w); const keep = new Float32Array(c0); this.pose.mix(U, w, this.maskU ??= this.mask.map((m, i) => (i === at.spine || i === at.chest ? 0 : m))); c0.set(keep);
    }
    this.tool(tool); sk.solve(this.pose); this.scarf(p.x, p.y, p.z, yaw, dt, 0.4 + sim.rain * 0.8); this.put(p.x, p.y, p.z, yaw); this.skin.show(!o.hide);
    // muzzle, for smoke and light
    sk.point(V, at.toolR, 0, 0.7, -0.05); const sn = Math.sin(yaw), cs = Math.cos(yaw); this.tip = { x: p.x + V[0] * cs + V[2] * sn, y: p.y + V[1], z: p.z - V[0] * sn + V[2] * cs };
  }
}

/** Somebody standing, sitting, working, talking. */
export class NpcView extends Person {
  constructor(engine, rigPack, lods) { super(engine, rigPack, lods); this.t = Math.random() * 4; }
  update(n, dt, cam) { this.t += dt; const want = n.face ? Math.atan2(n.face.x - n.x, n.face.z - n.z) : n.yaw; this.yw = (this.yw ?? n.yaw) + clamp(angDiff(want, this.yw ?? n.yaw), -5 * dt, 5 * dt); n.yaw = this.yw; const c = n.clip || 'stand'; this.base(c, 0.3); const C = this.pk.clips[c]; this.sample(this.pose, c, this.t / C.dur); this.settle(dt); if (n.look) { const a = clamp(angDiff(Math.atan2(n.look.x - n.x, n.look.z - n.z), n.yaw), -1, 1) * 0.8; this.lk = damp(this.lk || 0, Math.abs(a) < 0.79 ? a : 0, 4, dt); qaxis(Q, 0, 1, 0, this.lk); qmul(this.pose.q[this.sk.at.head], Q, this.pose.q[this.sk.at.head]); } this.tool(n.tool || 0); this.sk.solve(this.pose); this.put(n.x, n.y, n.z, n.yaw); this.skin.lod(cam && Math.hypot(cam.x - n.x, cam.z - n.z) > 12 ? 1 : 0); }
}

const LOOK = { lampionaia: ['neck', 1], lavandaia: ['neck1', 1], strillona: ['dome', 1], staffetta: ['fork', 0.6], serra: ['neck1', 0.8], imperiale: ['lamp', 0.8] };
export class MachineView {
  constructor(engine, pack, m) {
    this.engine = engine; this.pk = pack; this.sk = new Skeleton(pack); this.pose = new Pose(this.sk.n); this.snap = new Pose(this.sk.n); this.b = new Pose(this.sk.n); this.fade = 1; this.key = ''; this.roll = {}; this.skin = new Skinned(pack.lod, this.sk.n, this.sk.data); engine.scene.add(this.skin.mesh); engine.casters.add(this.skin.shadow); this.uid = m.uid; this.kind = m.kind; this.jit = 0; this.pitch = 0;
  }
  update(sim, m, dt, cam, frustum) {
    const S = this.skin, u = S.u, d = Math.hypot(cam.x - m.x, cam.z - m.z); this.d = d; if (d > 120) { S.show(false); return; } S.show(true); S.lod(d > 24 ? 1 : 0);
    // far machines move at half or a quarter of the frames
    this.skip = (this.skip || 0) + 1; this.acc = (this.acc || 0) + dt; const every = d > 55 ? 4 : d > 28 ? 2 : 1; let fresh = this.skip % every === 0 || m.clip !== this.key; if (fresh) { dt = this.acc; this.acc = 0; }
    if (fresh) {
      const c = this.pk.clips[m.clip] || this.pk.clips.idle; if (m.clip !== this.key) { this.snap.copy(this.pose); this.fade = this.key ? 0 : 1; this.key = m.clip; }
      samplePose(this.pose, c, c.loop ? m.clipT / c.dur : m.clipT / (m.clipDur || c.dur)); if (this.fade < 1) { this.fade = Math.min(1, this.fade + dt / 0.16); this.b.copy(this.snap); this.pose.copy(this.b.mix(this.pose, smooth(this.fade))); }
      const L = LOOK[m.kind]; if (L && m.look && !m.atk && this.sk.at[L[0]] !== undefined) { const q = this.pose.q[this.sk.at[L[0]]]; qaxis(Q, 0, 1, 0, m.look * L[1]); qmul(q, Q, q); }
      for (const b in this.pk.spin) { const i = this.sk.at[b]; this.roll[b] = ((this.roll[b] || 0) + (m.speed * dt * (m.clip === 'charge' ? 1.6 : 1) + (m.clip === 'work' ? dt * 1.5 : 0)) / this.pk.spin[b]) % (Math.PI * 2); qaxis(Q, 1, 0, 0, this.roll[b]); qmul(this.pose.q[i], this.pose.q[i], Q); }
      this.sk.solve(this.pose); this.sk.write(this.pose);
    }
    const hot = clamp((m.gauge - 68) / 30), shake = (m.state === 'burst' ? 0.06 : hot * 0.018) * (sim.calm ? 0.3 : 1), t = sim.time * 47 + m.uid; setYaw(u, m.yaw + Math.sin(t * 1.3) * shake * 0.5); u.uRP.value.set(m.x + Math.sin(t) * shake, m.y + (m.lift || 0), m.z + Math.cos(t * 1.7) * shake);
    u.uState.value.set(clamp(m.frost), m.oil > 0 ? clamp(m.oil / 4, 0, 0.9) : 0, m.state === 'burst' ? 1 : hot * 0.75 + (m.burn > 0 ? 0.35 : 0), 0); u.uGlow.value = m.state === 'stall' ? -1.25 : m.state === 'fight' ? 1.1 : 0;
    const p = sim.player, near = dist2(m, p) < sim.stat.listenR, ear = clamp(p.listen / 0.6) * (near ? 1 : 0); let seen = false;
    for (const id in m.parts) { const q = m.parts[id], v = S.parts[this.pk.parts[id]]; if (!v) continue; v.x = q.on ? 1 : 0; v.y = q.flash / 0.18 * (sim.calm ? 0.35 : 1); v.w = q.voice; v.z = q.on && !q.sealed && !m.tuned ? Math.max(ear, q.heard && p.aiming ? 0.55 : 0) : 0; if (v.z > 0.05) seen = true; }
    const g = S.xray(ear > 0.02 && !m.tuned && seen); if (g && !g.parent) this.engine.fx.add(g); u.uXray.value = ear * 0.5; void frustum;
  }
  /** Where a bone is now, in the world. */
  at(bone, o = {}) { const i = this.sk.at[bone], P0 = this.sk.P[i], u = this.skin.u, y = 2 * Math.atan2(u.uRQ.value.y, u.uRQ.value.w), s = Math.sin(y), c = Math.cos(y), r = u.uRP.value; o.x = r.x + P0[0] * c + P0[2] * s; o.y = r.y + P0[1]; o.z = r.z - P0[0] * s + P0[2] * c; return o; }
  dispose() { this.engine.scene.remove(this.skin.mesh); this.engine.casters.remove(this.skin.shadow); if (this.skin.ghost) this.engine.fx.remove(this.skin.ghost); this.skin.dispose(); }
}

/** Parts that came off: they fly, bounce, roll and stay a while. */
class Debris {
  constructor(view, m, id, sim, o = {}) {
    const pk = view.pk, n = pk.parts[id], bone = view.sk.at[pk.sockets[id]], d = new Float32Array(view.sk.data); this.skin = new Skinned(view.skin.lods, view.sk.n, d); this.engine = view.engine; const u = this.skin.u, P0 = view.sk.P[bone], r = view.skin.u; u.uOnly.value = n; u.uRC.value.set(P0[0], P0[1], P0[2]);
    const q = view.at(pk.sockets[id]); this.x = q.x; this.y = q.y; this.z = q.z; this.q = new Float32Array([0, r.uRQ.value.y, 0, r.uRQ.value.w]); const a = Math.atan2(q.x - m.x, q.z - m.z) + (Math.random() - 0.5) * 1.2, k = o.force ?? 3; this.vx = Math.sin(a) * k * (0.6 + Math.random() * 0.7); this.vz = Math.cos(a) * k * (0.6 + Math.random() * 0.7); this.vy = 3 + Math.random() * 2.6; this.ax = [Math.random() - 0.5, (Math.random() - 0.5) * 0.6, Math.random() - 0.5]; const l = Math.hypot(...this.ax) || 1; this.ax = this.ax.map((v) => v / l); this.w = 5 + Math.random() * 6; this.t = 0; this.r = (m.def.parts[id]?.r ?? 0.3) * 0.62; this.engine.scene.add(this.skin.mesh); this.engine.casters.add(this.skin.shadow); this.world = sim.world;
  }
  step(dt) { this.t += dt; this.vy -= 15 * dt; this.x += this.vx * dt; this.y += this.vy * dt; this.z += this.vz * dt; const g = this.world.ground(this.x, this.z, this.y + 0.6, 0) + this.r; if (this.y < g) { this.y = g; if (this.vy < -1.6) { this.vy *= -0.34; this.bounce = (this.bounce || 0) + 1; } else this.vy = 0; this.vx *= 0.72; this.vz *= 0.72; this.w *= 0.72; if (this.w < 0.4) this.w = 0; } if (this.w) { qaxis(Q, ...this.ax, this.w * dt); qmul(this.q, Q, this.q); } const u = this.skin.u; u.uRQ.value.set(...this.q); u.uRP.value.set(this.x, this.y, this.z); u.uSize.value = this.t > 14 ? Math.max(0.01, 1 - (this.t - 14)) : 1; return this.t < 15; }
  dispose() { this.engine.scene.remove(this.skin.mesh); this.engine.casters.remove(this.skin.shadow); this.skin.dispose(); }
}

export class Actors {
  constructor(engine, packs) { this.engine = engine; this.packs = packs; this.hero = new HeroView(engine, packs.hero); this.machines = new Map(); this.debris = []; this.people = new Map(); }
  event(e, sim) {
    this.hero.event(e);
    if (e.t === 'break') { const v = this.machines.get(e.m), m = sim.machines.find((q) => q.uid === e.m); if (v && m) this.debris.push(new Debris(v, m, e.part, sim)); }
    if (e.t === 'explode' || e.t === 'dismantled') { const v = this.machines.get(e.m); if (v) { const m = v.last; for (const id in v.pk.parts) if (m.parts[id]?.on || e.t === 'explode' && m.parts[id]?.on) this.debris.push(new Debris(v, m, id, sim, { force: e.t === 'explode' ? 7 : 1.6 })); } }
    while (this.debris.length > 14) this.debris.shift().dispose();
  }
  /** People exist only when she is near enough to see them. */
  folk(sim, dt, cam) {
    const Q = sim.quests, p = sim.player, D = sim.dialog, who = D?.lines[D.i][0]; if (!Q || !this.packs.people) return; if ((this.ft = (this.ft || 0) - dt) <= 0 || !this.near) { this.ft = 0.5; this.near = Object.keys(this.packs.people.who).map((k) => Q.npc(k)).filter((n) => n && Math.hypot(n.x - cam.x, n.z - cam.z) < 60 && (n.z > 236) === (cam.z > 236)); for (const [k, v] of this.people) if (!this.near.some((n) => n.who === k)) { v.dispose(); this.people.delete(k); } }
    for (const n of this.near) { let v = this.people.get(n.who); if (!v) this.people.set(n.who, v = new NpcView(this.engine, this.packs.hero, this.packs.people.who[n.who])); const c = Math.hypot(n.x - p.x, n.z - p.z) < 5; v.update({ ...n, clip: who === n.who ? 'talk' : c && n.clip === 'labour' && D?.who === n.who ? 'stand' : n.clip, look: c ? p : null, face: D?.who === n.who ? p : null }, dt, cam); }
  }
  update(sim, dt, cam, o) {
    this.hero.update(sim, dt, o); this.folk(sim, dt, cam); const live = new Set();
    for (const m of sim.machines) { const pk = this.packs[m.kind]; if (!pk || m.gone) continue; live.add(m.uid); let v = this.machines.get(m.uid); if (!v) this.machines.set(m.uid, v = new MachineView(this.engine, pk, m)); v.last = m; v.update(sim, m, dt * sim.timeScale, cam); }
    for (const [k, v] of this.machines) if (!live.has(k)) { v.dispose(); this.machines.delete(k); }
    this.debris = this.debris.filter((d) => d.step(Math.min(dt * sim.timeScale, 0.05)) || (d.dispose(), false));
  }
}
export { PARTS };
