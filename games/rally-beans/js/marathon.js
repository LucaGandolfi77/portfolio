/* Wall Marathon: how many shots in a row can you return against a wall that plays the ball back?
   PURE and deterministic (injected rng, injected clock = the same performance.now() ms clock the swing
   detector uses). The renderer only reads `view`; input is `swing(ev, now)`; time is `update(now)`.

   Timing: every incoming ball has a contact time Tc (when it crosses the player's plane after one bounce).
   A swing's peak time (ev.tPeak) is compared with Tc:  |e| <= 60 ms perfect, <= 120 ms good, <= 200 ms ok.
   Early contact pulls the ball one way, late contact the other (like real tennis); the swing direction nudges it too. */
import { makeBall, copyBall, step, predictPlane, solveShot, envOf, R } from './physics.js';

export const COURT = { playerZ: 7, wallZ: -6, wallH: 4.5, wallHalf: 6.5, tin: 0.92, reach: 4 };
export const WINDOWS = { perfect: 60, good: 120, ok: 200, earlyIgnore: 420 };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const SPEED_MIN = 13.5;

/** Where on the wall and how fast: from the swing's kind/spin/power. */
export function shotParams(ev) {
  let y = 2.3, top = 150, speed = SPEED_MIN + 9 * clamp(ev.power, 0.3, 1.4) / 1.4 * 1.2;
  if (ev.spin === 'slice') { y = 1.7; top = -110; }
  else if (ev.spin === 'flat') { y = 2.0; top = 25; }
  if (ev.kind === 'smash') { y = 1.3; top = 80; speed = Math.max(speed, 21); }
  else if (ev.kind === 'lob') { y = 3.9; top = 120; speed = 16.5; }
  else if (ev.kind === 'drop') { y = 1.1; top = -160; speed = SPEED_MIN; }
  return { y, top, speed: clamp(speed, SPEED_MIN, 24) };
}

/** Sideways target on the wall from timing error e (ms; negative = early) and the swing direction. */
export function aimX(ev, e, hand = 'right') {
  const hs = hand === 'left' ? -1 : 1, ss = ev.side === 'backhand' ? -1 : 1;
  const timing = clamp(-e / WINDOWS.ok, -1, 1) * hs * ss * 3.2;       // early forehand (right hand) goes right
  const dir = clamp((ev.dir ? ev.dir.x : 0), -1, 1) * 1.6;
  return clamp(timing + dir, -COURT.wallHalf + 0.8, COURT.wallHalf - 0.8);
}

/** Plans the wall's return: finds a landing distance so that the ball arrives after ONE bounce at ~1 m height. */
export function planReturn(wallPt, vin, rng, tempo = 1, surface = 'hard') {
  const speed = clamp(vin * 0.7, 11.5, 17) * tempo;
  const cx = clamp((rng() - 0.5) * 2 * 3.2, -3.4, 3.4);          // where we want the ball to arrive at the player
  let best = null;
  for (const d of [2.4, 3, 3.6, 4.2, 4.8, 5.4, 6]) {
    const from = { x: wallPt.x, y: Math.max(wallPt.y, 0.6), z: COURT.wallZ + 0.1 };
    const f = (COURT.playerZ - d - COURT.wallZ) / (COURT.playerZ - COURT.wallZ);   // sideways travel is ~constant
    const x = from.x + (cx - from.x) * f;
    const s = solveShot(from, { x, z: COURT.playerZ - d }, { speed, top: 90, goal: 'floor', env: envOf(surface) });
    if (!s.ok) continue;
    const ball = makeBall(from, s.v, 90);
    const c = predictPlane(ball, COURT.playerZ, envOf(surface), 6);
    if (!c || c.bounces !== 1 || c.y < 0.45 || c.y > 1.7 || Math.abs(c.x) > COURT.reach) continue;
    const score = Math.abs(c.y - 1.05) + Math.abs(c.x - cx) * 0.15;
    if (!best || score < best.score) best = { score, ball, contact: c };
  }
  if (!best) { // very unlikely: serve a plain lob-ish ball straight at the player
    const from = { x: wallPt.x, y: 1.6, z: COURT.wallZ + 0.1 };
    const s = solveShot(from, { x: 0, z: COURT.playerZ - 4 }, { speed: 13, top: 60, goal: 'floor', env: envOf(surface) });
    const ball = makeBall(from, s.v, 60);
    best = { ball, contact: predictPlane(ball, COURT.playerZ, envOf(surface), 6) };
  }
  return best;
}

export class MarathonGame {
  /** @param {{hand?:'left'|'right', rng?:()=>number, wide?:number, latency?:number, surface?:string}} o */
  constructor({ hand = 'right', rng = Math.random, wide = 1, latency = 0, surface = 'hard' } = {}) {
    this.hand = hand; this.rng = rng; this.wide = wide; this.latency = latency; this.env = envOf(surface); this.surface = this.env.surface || "hard";
    this.win = Object.fromEntries(Object.entries(WINDOWS).map(([k, v]) => [k, v * (k === 'earlyIgnore' ? 1 : wide)]));
    this.phase = 'idle'; this.shots = 0; this.best = 0; this.tempo = 1; this.perfects = 0;
    this.ball = null; this.contact = null; this.tc = 0; this.last = 0; this.over = null; this.playerX = 0;
    this.events = [];
  }
  get view() { return { phase: this.phase, ball: this.ball, contact: this.contact, tc: this.tc, shots: this.shots, best: this.best, tempo: this.tempo, over: this.over }; }
  /** Starts (or restarts) a rally: the wall serves. */
  start(now) {
    this.shots = 0; this.tempo = 1; this.perfects = 0; this.over = null; this.last = now;
    this._serveFrom({ x: 0, y: 1.4 }, 14, now);
    return this._flush();
  }
  _serveFrom(pt, vin, now) {
    const p = planReturn(pt, vin, this.rng, this.tempo, this.env);
    this.ball = p.ball; this.contact = p.contact; this.tc = now + p.contact.t * 1000; this.phase = 'incoming';
    this.events.push({ type: 'incoming', tc: this.tc, x: p.contact.x, y: p.contact.y });
  }
  _flush() { const e = this.events; this.events = []; return e; }
  _end(why, now) {
    this.phase = 'over'; this.over = { why, shots: this.shots, at: now };
    if (this.shots > this.best) this.best = this.shots;
    this.events.push({ type: 'miss', why, shots: this.shots });
  }

  update(now) {
    if (this.phase === 'idle') return [];
    let dt = (now - this.last) / 1000; this.last = now;
    if (dt > 0.25) { const lost = (dt - 0.016) * 1000; this.tc += lost; dt = 0.016; } // tab was hidden: don't punish
    if (this.phase === 'over' && this.over && now - this.over.at > 2500) return this._flush();
    const env = { ...this.env, wallZ: COURT.wallZ };
    this._acc = (this._acc || 0) + dt;
    for (let n = 0; this._acc >= 1 / 120 && n < 40; n++, this._acc -= 1 / 120) {
      if (!this.ball) break;
      const ev = step(this.ball, env);
      for (const e of ev) {
        if (e.type === 'bounce') this.events.push({ type: 'bounce', x: e.x, z: e.z });
        if (e.type === 'wall' && this.phase === 'outgoing') this._onWall(e, now);
      }
      if (this.phase === 'over' && this.ball.y <= R + 0.01 && Math.abs(this.ball.vy) < 0.3) { this.ball.vx *= 0.99; this.ball.vz *= 0.99; }
    }
    if (this.phase === 'incoming' && now > this.tc + this.win.ok + 90) this._end('late', now);
    if (this.phase === 'outgoing' && Math.abs(this.ball.x) > 14) this._end('out', now);
    return this._flush();
  }
  _onWall(e, now) {
    if (e.y < COURT.tin) return this._end('low', now);
    if (e.y > COURT.wallH || Math.abs(e.x) > COURT.wallHalf) return this._end('out', now);
    this.shots++; if (this.shots > this.best) this.best = this.shots;
    this.tempo = Math.min(1.35, this.tempo * 1.02);
    this.events.push({ type: 'wall', x: e.x, y: e.y, shots: this.shots, tempo: this.tempo });
    this._serveFrom({ x: e.x, y: e.y }, e.speed, now);
  }

  /** A swing event from the detector (ev.tPeak on the shared clock). `now` = when it was detected. */
  swing(ev, now) {
    if (this.phase !== 'incoming') return { type: 'ignored' };
    const e = (ev.tPeak - this.latency) - this.tc;
    if (e < -this.win.earlyIgnore) return { type: 'ignored', e };
    if (e < -this.win.ok) { const r = { type: 'early', e }; this.events.push(r); return r; }
    if (e > this.win.ok) { this._end('late', now); return { type: 'late', e }; }
    const grade = Math.abs(e) <= this.win.perfect ? 'perfect' : Math.abs(e) <= this.win.good ? 'good' : 'ok';
    const sp = shotParams(ev);
    const sloppy = grade === 'ok' ? 0.9 : 1;
    const from = { x: this.contact.x, y: this.contact.y, z: COURT.playerZ };
    const to = { x: aimX(ev, e, this.hand), y: sp.y, z: COURT.wallZ + R };
    let s = solveShot(from, to, { speed: sp.speed * sloppy, top: sp.top, goal: 'plane', env: this.env });
    if (!s.ok) s = solveShot(from, { ...to, y: 2.6 }, { speed: Math.max(sp.speed, 16), top: sp.top, goal: 'plane', env: this.env });
    // the ball is where it was at Tc; catch up to "now" so nothing jumps
    const b = makeBall(from, s.v, sp.top); b.t = 0; b.bounces = 0;
    const ahead = Math.max(0, (now - this.tc) / 1000);
    for (let t = 0; t < ahead; t += 1 / 120) step(b, this.env);
    this.ball = b; this.phase = 'outgoing'; this.playerX = this.contact.x;
    if (grade === 'perfect') this.perfects++;
    const r = { type: 'hit', grade, e, speed: sp.speed, kmh: Math.round(sp.speed * 3.6), top: sp.top, solved: s.ok };
    this.events.push(r);
    return r;
  }
}
