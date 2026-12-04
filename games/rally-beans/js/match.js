/* The full match: serve, rally, scoring, opponent. PURE and deterministic (injected rng and clock; the clock is the
   same performance.now() ms the swing detector uses). The renderer reads `view`; input is `swing(ev, now)`;
   time is `update(now)`; `update` and `swing` return event lists for the UI.

   Court (metres): net at z = 0, baselines at z = +-11.885, singles half-width 4.115, service lines at z = +-6.4.
   The player stands at +z and looks towards -z; the opponent at -z. Both run to the ball by themselves.
   Every shot is a LANDING TARGET (x, z) + a speed + a spin; the physics decides if it clears the net and lands in.
   Error = aiming noise (sigma, metres): small for perfect timing, bigger for sloppy timing, big power and stretching. */
import { makeBall, copyBall, step, solveLanding, envOf, R, DT } from './physics.js';
import { Score } from './rules.js';
import { PERSONALITIES, planShot, gauss } from './ai.js';
import { WINDOWS, aimX } from './marathon.js';
import { scaleAI } from './difficulty.js';
import { hotFactor, rollPowerup, gravityFor, speedFactor, windowFactor, isGhost } from './party.js';

export const M = { base: 11.885, half: 4.115, svc: 6.4, stand: 12.6, zLimit: 13.4, hitY: 1.0, tossV: 5.9 };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const SIDES = { p: +1, o: -1 };                       // which end of the court (sign of z)

/** The service box a server standing at end `s` (+1 / -1) must hit, for the 'deuce' or 'ad' court. */
export function serviceBox(s, court) {
  const right = court === 'deuce' ? (s > 0 ? [-M.half, 0] : [0, M.half]) : (s > 0 ? [0, M.half] : [-M.half, 0]);
  return s > 0 ? { x0: right[0], x1: right[1], z0: -M.svc, z1: -0.3 } : { x0: right[0], x1: right[1], z0: 0.3, z1: M.svc };
}
/** Server's standing x: right of the centre mark for the deuce court (from the server's own point of view). */
export const serveStandX = (s, court) => s * (court === 'deuce' ? 1.5 : -1.5);

const insideCourt = (x, z, hitterSide, box) => {
  if (box) return x >= box.x0 - R && x <= box.x1 + R && z >= box.z0 - R && z <= box.z1 + R;
  return Math.abs(x) <= M.half + R && z * hitterSide < 0 && Math.abs(z) <= M.base + R;
};

/** Simulates a hit ball: does it clear the net, does it land in, and where / when can the receiver hit it?
 *  Returns {outcome:'net'|'out'|'in', t, contact?:{t,x,y,z,state}, bounceAt?:{x,z}} (t in seconds from the launch). */
export function predictFlight(ball0, hitterSide, envIn, box) {
  const env = { ...envOf(envIn), net: true };
  const b = copyBall(ball0), recv = -hitterSide, t0 = ball0.t || 0;
  let bounced = false, apexSeen = false;
  for (let i = 0, n = Math.ceil(5 / DT); i < n; i++) {
    const ev = step(b, env);
    for (const e of ev) {
      if (e.type === 'net') return { outcome: 'net', t: b.t - t0 };
      if (e.type === 'bounce') {
        if (!bounced) { if (!insideCourt(e.x, e.z, hitterSide, box)) return { outcome: 'out', t: b.t - t0, bounceAt: { x: e.x, z: e.z } }; bounced = true; continue; }
        return { outcome: 'in', t: b.t - t0, contact: { t: b.t - t0, x: b.x, y: Math.max(b.y, 0.3), z: b.z, state: copyBall(b) }, bounceAt: null };   // second bounce: reach for it where it is
      }
    }
    if (!bounced) continue;
    if (!apexSeen && b.vy <= 0) { apexSeen = true; if (b.y < M.hitY + 0.05) return done(b); }
    if (apexSeen && b.y <= M.hitY && b.vy < 0) return done(b);
    if (b.z * recv >= M.zLimit) return done(b);
  }
  return { outcome: 'in', t: b.t - t0, contact: null };
  function done(s) { return { outcome: 'in', t: s.t - t0, contact: { t: s.t - t0, x: s.x, y: Math.max(s.y, 0.3), z: s.z, state: copyBall(s) } }; }
}

export class MatchGame {
  /** @param {{hand?:string, rng?:()=>number, wide?:number, latency?:number, surface?:string, opp?:string, games?:number, firstServer?:number, names?:string[]}} o */
  constructor({ hand = 'right', rng = Math.random, wide = 1, latency = 0, surface = 'hard', opp = 'wall', games = 3, firstServer = 0, rule = null, diff = 'normal', aiTweak = 1, versus = false, party = null, names = null, hand2 = 'right' } = {}) {
    this.hand = hand; this.rng = rng; this.latency = latency; this.env = envOf(surface); this.surface = this.env.surface || 'hard'; this.wide = wide; this.rule = rule; this.versus = versus; this.party = party; this.names = names; this.hand2 = hand2; this.power = null; this.baseEnv = this.env;
    this.ai = scaleAI(PERSONALITIES[opp] || PERSONALITIES.wall, diff, aiTweak);
    this.score = new Score({ games, firstServer });
    this.win = Object.fromEntries(Object.entries(WINDOWS).map(([k, v]) => [k, v * (k === 'earlyIgnore' ? 1 : wide)]));
    this.phase = 'idle'; this.ball = null; this.events = []; this.last = 0; this._acc = 0;
    this.serveNo = 1; this.serving = false; this.hitter = null; this.bounces = 0; this.box = null;
    this.plan = null;                                   // {who:'p'|'o', tc, x,y,z, state, lead, stretch}
    this.pos = { p: { x: 0, z: M.stand, t: 0 }, o: { x: 0, z: -M.stand, t: 0 } };
    this.rally = 0; this.lastShot = null; this.next = 0; this.pointInfo = null; this.stats = { aces: 0, faults: 0, winners: 0, errors: 0, perfects: 0, points: 0 };
  }

  /* ---------------- view for the renderer / HUD ---------------- */
  get view() {
    const p = this.plan;
    return {
      phase: this.phase, ball: this.power && isGhost(this.power) && this.bounces >= 1 && this.phase === 'flight' ? null : this.ball, shots: 0, best: 0, tempo: 1,
      ring: p && p.who === 'p' ? { x: p.x, z: p.z, tc: p.tc, lead: p.lead } : null,
      ring2: this.versus && p && p.who === 'o' ? { x: p.x, z: p.z, tc: p.tc, lead: p.lead } : null, power: this.power,
      tc: p ? p.tc : 0,
      pTarget: p && p.who === 'p' ? { x: p.x, z: p.z } : this._ready('p'),
      oTarget: p && p.who === 'o' ? { x: p.x, z: p.z } : this._ready('o'),
      board: this.board(), over: this.score.over ? { winner: this.score.winner } : null
    };
  }
  board() { return { ...this.score.display(), names: this.names || (this.versus ? ['P1', 'P2'] : ['You', this.ai.name]), serveNo: this.serveNo, over: this.score.over, winner: this.score.winner }; }
  _ready(who) {
    if (this.serving && this._serverWho() === who && (this.phase === 'announce' || this.phase === 'toss')) return { x: serveStandX(SIDES[who], this.score.serveCourt()), z: SIDES[who] * M.stand };
    return { x: this.pos[who].x * 0.4, z: SIDES[who] * M.stand };
  }
  _serverWho() { return this.score.currentServer() === 0 ? 'p' : 'o'; }
  /** The timing windows, widened while the 'wide' power-up is on. */
  _win() { const k = windowFactor(this.power); return k === 1 ? this.win : Object.fromEntries(Object.entries(this.win).map(([n, v]) => [n, n === 'earlyIgnore' ? v : v * k])); }
  _say(text, kind = '') { this.events.push({ type: 'announce', text, kind }); }
  _flush() { const e = this.events; this.events = []; return e; }

  /* ---------------- flow ---------------- */
  start(now) {
    this.last = now; this.next = now + 1400; this.phase = 'announce'; this.serveNo = 1; this.plan = null; this.ball = null;
    this.serving = true; this._say((this.score.N === 6 ? 'First to 6 games' : this.score.N === 1 ? 'One game decides it' : 'First to ' + this.score.N + ' games'), 'info');
    return this._flush();
  }
  _beginServe(now) {
    const who = this._serverWho(), s = SIDES[who], court = this.score.serveCourt();
    if (this.party && this.party.powerups) { this.power = rollPowerup(this.rng); if (this.power) this._say('Power-up: ' + this.power, 'info'); } else this.power = null;
    this.serving = true; this.box = serviceBox(s, court); this.rally = 0;
    const x = serveStandX(s, court), z = s * M.stand;
    this.pos[who] = { x, z, t: now }; this.pos[who === 'p' ? 'o' : 'p'] = { x: 0, z: -s * M.stand, t: now };
    const b = makeBall({ x, y: 1.1, z: z - s * 0.25 }, { x: 0, y: M.tossV, z: 0 }, 0);
    const probe = copyBall(b); while (probe.vy > 0) step(probe, {});
    this.ball = b; this.phase = 'toss'; this.hitter = who; this.bounces = 0;
    const tc = now + probe.t * 1000;
    this.plan = { who, tc, x, y: probe.y, z: probe.z, state: copyBall(probe), lead: probe.t * 1000, serve: true, stretch: 0 };
    if (this.versus) this._say(this.serveNo === 1 ? `${this.board().names[who === 'p' ? 0 : 1]} serves` : 'Second serve', 'info');
    else if (who === 'p') this._say(this.serveNo === 1 ? 'Your serve: swing when the ring closes' : 'Second serve', 'info');
    else this._say(this.serveNo === 1 ? `${this.ai.name} serves` : 'Second serve', 'info');
    this.events.push({ type: 'toss', who });
  }
  _faultServe(reason, now) {
    this.stats.faults++;
    if (this.serveNo === 1) { this.serveNo = 2; this._say(reason === 'net' ? 'Fault: net' : 'Fault', 'bad'); this._endBall(now, 1500, false); }
    else this._point(this.hitter === 'p' ? 1 : 0, 'double fault', now);
  }
  _endBall(now, wait, point) { this.phase = 'dead'; this.plan = null; this.next = now + wait; this.pointOver = point; }
  _point(winner, reason, now) {
    this.stats.points++;
    this.power = null;
    if (this.party && this.party.gravity) { const g = gravityFor(this.rng); this.env = envOf({ ...this.baseEnv, gravity: g }); if (g !== this.baseEnv.gravity) this._say('Gravity: ' + g, 'info'); }
    if (reason === 'ace') this.stats.aces++;
    const evs = this.score.pointWon(winner);
    const gameEv = evs.find((e) => e.type === 'game');
    this.events.push({ type: 'point', winner, reason, board: this.board() });
    this._say(({ ace: 'Ace!', winner: 'Winner!', net: 'Net!', out: 'Out!', 'double fault': 'Double fault', missed: 'Missed it' })[reason] || reason, winner === 0 ? 'good' : 'bad');
    for (const e of evs) {
      if (e.type === 'deuce') this._say('Deuce', 'info');
      if (e.type === 'advantage') this._say(e.side === 0 ? 'Advantage you' : 'Advantage ' + this.ai.name, 'info');
      if (e.type === 'tiebreak') this._say('Tiebreak!', 'info');
      if (e.type === 'game') this._say(e.winner === 0 ? 'Game: you!' : 'Game: ' + this.ai.name, e.winner === 0 ? 'good' : 'bad');
      if (e.type === 'match') { this.phase = 'over'; this.plan = null; this.events.push({ type: 'match', winner: e.winner, board: this.board(), stats: this.stats }); return; }
    }
    this.serveNo = 1; this._endBall(now, gameEv ? 2600 : 1900, true);
  }

  /* ---------------- stepping ---------------- */
  update(now) {
    if (this.phase === 'idle') return [];
    let dt = (now - this.last) / 1000; this.last = now;
    if (dt > 0.25) { const lost = (dt - 0.016) * 1000; if (this.plan) this.plan.tc += lost; this.next += lost; dt = 0.016; }
    if (this.phase === 'announce') { if (now >= this.next) this._beginServe(now); return this._flush(); }
    if (this.phase === 'over') return this._flush();
    this._acc += dt;
    for (let n = 0; this._acc >= DT && n < 40; n++, this._acc -= DT) {
      if (this.ball && !(this.phase === 'dead' && this.ball.y <= R + 0.01 && Math.abs(this.ball.vy) < 0.2)) this._tick(now);
      if (this.phase === 'over') break;
    }
    if (this.phase === 'dead' && now >= this.next) this._beginServe(now);
    const p = this.plan;
    if (p && this.phase !== 'dead') {
      if (p.who === 'o' && !this.versus) { if (p.serve && now >= p.tc) this._aiServe(now); else if (!p.serve && now >= p.tc) this._aiHit(now); }
      else if (now > p.tc + this._win().ok + 90) this._sideMissed(p.who, now);
    }
    return this._flush();
  }
  _tick(now) {
    const b = this.ball, ev = step(b, { ...this.env, net: true });
    for (const e of ev) {
      if (this.phase === 'dead' || this.phase === 'over') break;
      if (e.type === 'net') { if (this.phase === 'toss') continue; this.serving && this.bounces === 0 ? this._faultServe('net', now) : this._point(this.hitter === 'p' ? 1 : 0, 'net', now); }
      else if (e.type === 'bounce') {
        this.events.push({ type: 'bounce', x: e.x, z: e.z });
        if (this.phase === 'toss') continue;                       // the toss fell: handled by the deadline
        this.bounces++;
        if (this.bounces === 1) {
          if (!insideCourt(e.x, e.z, SIDES[this.hitter], this.serving ? this.box : null)) { this.serving ? this._faultServe('out', now) : this._point(this.hitter === 'p' ? 1 : 0, 'out', now); }
        } else if (this.bounces >= 2 && this.phase === 'flight' && !(this.plan && (this.plan.who === 'p' || (this.versus && this.plan.who === 'o')))) {   // while the player may still swing, the deadline decides
          const winner = this.hitter === 'p' ? 0 : 1;
          this._point(winner, this.serving ? 'ace' : 'winner', now);
        }
      }
    }
  }

  /* ---------------- hits ---------------- */
  /** Common launch: ball leaves `from` with a solved velocity, then everything about the flight is planned. */
  _hit(who, from, target, speed, top, sigma, prefer, now, isServe) {
    if (this.party && this.party.hot) speed *= hotFactor(this.rally);
    speed *= speedFactor(this.power);
    const err = (k) => gauss(this.rng) * sigma * k;
    const to = { x: target.x + err(1), z: target.z + err(1.3) };
    let s = null, sp = speed;
    for (const d of [0, -2.5, 2.5, -5, 5, -8]) {          // too fast to land short, too slow to reach: try both ways
      sp = clamp(speed + d, 10, 36);
      s = solveLanding(from, to, { speed: sp, top, env: this.env, prefer });
      if (s.ok) break;
    }
    const b = makeBall(from, s.v, top); b.t = 0; b.bounces = 0;
    this.rally++;
    this.ball = b; this.hitter = who; this.bounces = 0; this.serving = isServe; this.phase = 'flight'; this.pos[who] = { x: from.x, z: from.z, t: now };
    return { sp, solved: s.ok };
  }
  _afterLaunch(now) {
    const hs = SIDES[this.hitter], recv = this.hitter === 'p' ? 'o' : 'p';
    const f = predictFlight(this.ball, hs, this.env, this.serving ? this.box : null);
    this.plan = null;
    if (f.outcome !== 'in' || !f.contact) return;                  // the tick will call it: net / out
    const c = f.contact, tc = now + c.t * 1000;
    const start = this._posAt(recv, now);
    const run = recv === 'p' || this.versus ? 5.8 : this.ai.run;
    const need = Math.hypot(c.x - start.x, c.z - start.z), have = run * c.t + 1.1;
    const over = Math.max(0, need - have);
    if (over > 1.7) return;                                        // out of reach: the point will be lost at the second bounce
    this.plan = { who: recv, tc, x: c.x, y: c.y, z: c.z, state: c.state, lead: Math.min(1100, c.t * 1000), stretch: over };
  }
  _posAt(who, now) {
    const a = this.pos[who], ready = { x: 0, z: SIDES[who] * M.stand }, d = Math.hypot(ready.x - a.x, ready.z - a.z), k = Math.min(1, ((now - a.t) / 1000) * 6.5 / (d || 1));
    return { x: a.x + (ready.x - a.x) * k, z: a.z + (ready.z - a.z) * k };
  }
  _aiServe(now) {
    const p = this.plan, plan = planShot(this.ai, this.rng, { box: this.box, second: this.serveNo === 2 });
    const from = { x: p.x, y: p.y, z: p.z };
    this._hit('o', from, plan.target, plan.speed, plan.top, plan.sigma, 'flat', now, true);
    this.events.push({ type: 'swing', who: 'o', side: 'forehand', serve: true });
    this._afterLaunch(now);
  }
  _aiHit(now) {
    const p = this.plan, pl = planShot(this.ai, this.rng, { playerX: this.pos.p.x, last: this.lastShot });
    const from = { x: p.x, y: Math.max(0.5, p.y), z: p.z };
    const tired = Math.max(0, this.rally - 2) * (this.ai.tire ?? 1);              // long rallies wear the opponent down: faster balls, wilder aim
    const spd = pl.speed * (1 - Math.min(0.25, p.stretch * 0.12)) * (1 + Math.min(0.3, tired * 0.03));
    this._hit('o', from, pl.target, spd, pl.top, pl.sigma * (1 + p.stretch * 0.9 + tired * 0.2), pl.prefer || 'flat', now, false);
    this.events.push({ type: 'swing', who: 'o', side: p.x * SIDES.o > 0 ? 'forehand' : 'backhand' });
    this._afterLaunch(now);
  }
  _sideMissed(who, now) {
    const p = this.plan; this.plan = null;
    if (p.serve) { this._faultServe('late', now); return; }
    this.events.push({ type: 'miss', who });
    this.plan = null;                                              // the ball bounces twice -> the opponent's winner
  }

  /** A swing (ev.tPeak on the shared clock; `now` = when it was detected). `who` is 'p' (the player) or, in a two-player match, 'o'. */
  swing(ev, now, who = 'p') {
    const p = this.plan;
    if (!p || p.who !== who || (who === 'o' && !this.versus) || (this.phase !== 'flight' && this.phase !== 'toss')) return { type: 'ignored' };
    const s = SIDES[who], win = this._win(), hand = who === 'p' ? this.hand : this.hand2;
    const e = (ev.tPeak - this.latency) - p.tc;
    if (e < -win.earlyIgnore) return { type: 'ignored', e };
    if (e < -win.ok) { const r = { type: 'early', e, who }; this.events.push(r); return r; }
    if (e > win.ok) { this._sideMissed(who, now); return { type: 'late', e, who }; }
    const grade = Math.abs(e) <= win.perfect ? 'perfect' : Math.abs(e) <= win.good ? 'good' : 'ok';
    if (who === 'p' && this.rule && !this.rule(ev, grade)) {         // Daily Challenge restriction: a forbidden shot loses the point
      this.plan = null; this.events.push({ type: 'rule', grade }); this._point(1, 'rule', now); return { type: 'rule', grade, e };
    }
    if (grade === 'perfect') this.stats.perfects++;
    const q = { perfect: 0.22, good: 0.5, ok: 0.95 }[grade];
    const over = ev.power > 1.2 ? 1.5 : 1;
    const from = { x: p.x, y: Math.max(0.5, p.y), z: p.z };
    const aim = clamp(aimX(ev, e, hand) / 5.7, -1, 1) * s;           // the far player faces the other way: his "right" is -x
    const ahead = Math.max(0, (now - p.tc) / 1000);
    let r;
    if (p.serve) {
      const box = this.box, cx = (box.x0 + box.x1) / 2, hw = (box.x1 - box.x0) / 2;
      const depth = clamp(ev.power / 1.2, 0.25, 1);
      const target = { x: cx + aim * hw * 0.7, z: -s * (1.6 + depth * (M.svc - 2.3)) };
      const speed = 21 + 13 * clamp(ev.power, 0.3, 1.4) / 1.4;
      const sig = q * over * (this.serveNo === 2 ? 0.6 : 1);
      r = this._hit(who, from, target, this.serveNo === 2 ? speed * 0.88 : speed, ev.spin === 'slice' ? -80 : 70, sig, 'flat', now, true);
    } else {
      let mag = 4.4 + 6.4 * clamp(ev.power / 1.2, 0.25, 1), top = ev.spin === 'slice' ? -110 : ev.spin === 'flat' ? 20 : 130, k = 1, prefer = 'flat';
      let speed = 22 + 9 * clamp(ev.power, 0.3, 1.4) / 1.4;
      if (ev.kind === 'drop') { mag = 2.2 + this.rng() * 0.8; top = -170; speed = 11; k = 1.1; }
      else if (ev.kind === 'lob') { mag = 10.4; top = 90; prefer = 'high'; speed = 19; k = 0.7; }
      else if (ev.kind === 'smash') { mag = 6 + this.rng() * 3; speed = Math.max(speed, 27); k = 1.15; }
      if (ev.spin === 'slice') k *= 0.75;
      const target = { x: clamp(aim * 3.4, -3.5, 3.5), z: -s * mag };
      r = this._hit(who, from, target, speed, top, q * over * k * (1 + p.stretch * 0.9), prefer, now, false);
    }
    if (who === 'p') this.lastShot = { kind: ev.kind, top: ev.spin === 'slice' ? -110 : ev.spin === 'flat' ? 20 : 130, speed: r.sp };
    this.plan = null;
    for (let t = 0; t < ahead; t += DT) step(this.ball, { ...this.env, net: true });
    this._afterLaunch(now);
    const out = { type: 'hit', grade, e, kmh: Math.round(r.sp * 3.6), serve: p.serve, who };
    this.events.push(out);
    return out;
  }
}
