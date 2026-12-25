// One key moment of a match, played out in space at a fixed step.
//
// Frame: metres, x across (-34..34), y along (-52.5..52.5), z up. The side with
// the ball always attacks towards +y. Whoever decides (a person, the opponent's
// AI, the assistant coach) sends the same commands to act(); nothing in here
// knows who is playing, and that is what makes the game fair.
import { Rng } from './rng.js';
import { SHAPES, PLANS, MENTALITY, INTENSITY } from './tactics.js';

export const DT = 1 / 30;
export const GOAL_Y = 52.5, GOAL_W = 3.66, GOAL_H = 2.44, HALF_W = 34;
const G = 9.81;
const FRICTION = 3.4;
const REACT = 0.42;      // seconds before a defender reads a pass

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const hyp = (a, b, c = 0) => Math.sqrt(a * a + b * b + c * c); // Math.hypot is several times slower

export const KINDS = ['manovra', 'recupero', 'contropiede', 'lancio', 'fascia', 'angolo', 'punizione', 'rigore'];

/** Chance of scoring, estimated BEFORE the shot from what can be seen. */
export function shotValue(x, y, { header = false, pressure = 0, blockers = 0, keeperOff = 0 } = {}) {
  const d = hyp(x, GOAL_Y - y);
  const a = Math.atan2(GOAL_W - x, GOAL_Y - y + 0.01) - Math.atan2(-GOAL_W - x, GOAL_Y - y + 0.01);
  const l = -0.55 - 0.115 * d + 1.55 * a - (header ? 0.75 : 0) - pressure * 0.55 - blockers * 0.6 + keeperOff * 0.35;
  return 1 / (1 + Math.exp(-l));
}

export class Moment {
  /**
   * spec: { kind, seed, side: ±1, att: team, def: team, minute }
   * team: { lineup: [{ id, slot, x, y, a:{pas,sho,dri,spd,def,hea,gk,com}, foul }], plan, mentality, intensity, edge }
   * Ability numbers arrive already adjusted for tiredness, morale and role.
   */
  constructor(spec) {
    this.spec = spec;
    this.kind = spec.kind;
    this.rng = new Rng(spec.seed);
    this.t = 0;
    this.done = null;
    this.events = [];
    this.players = [];
    this.touches = 0;
    this.passes = 0;
    this.beaten = 0;
    this.assist = null;
    this.lastShot = null;
    this.setPiece = ['angolo', 'punizione', 'rigore'].includes(this.kind);
    this.ball = { x: 0, y: 0, z: 0.11, vx: 0, vy: 0, vz: 0, bend: 0, bendT: 0, bnx: 0, bny: 0, owner: null, kicker: null, flight: null, tried: new Set() };
    this.dive = null;
    this.limit = this.kind === 'contropiede' ? 17 : 15;
    this.#place();
  }

  // ---------------------------------------------------------------- set-up
  #place() {
    const { rng, kind } = this;
    const side = this.spec.side || rng.sign();
    const att = this.spec.att, def = this.spec.def;
    const B = {
      manovra: [side * rng.range(3, 14), rng.range(22, 27)],
      recupero: [side * rng.range(4, 17), rng.range(17, 23)],
      contropiede: [side * rng.range(4, 15), rng.range(2, 10)],
      lancio: [side * rng.range(2, 9), rng.range(27, 32)],
      fascia: [side * rng.range(24, 28), rng.range(28, 35)],
      angolo: [side * 33.6, 52.1],
      punizione: [side * rng.range(3, 14), rng.range(26, 31)],
      rigore: [0, 41.5],
    }[kind];
    const [bx, by] = B;
    this.ball.x = bx; this.ball.y = by;
    const push = MENTALITY[att.mentality] ?? 0;
    // Where the defending block stands.
    const defLine = {
      manovra: 37, recupero: 34, contropiede: 27, lancio: 38, fascia: 42, angolo: 47, punizione: 39, rigore: 38,
    }[kind] - PLANS[def.plan].line * 0.45 - (MENTALITY[def.mentality] ?? 0) * 1.6;
    this.line = defLine;
    // A plan that is beaten leaves its men a step out of place.
    const mess = { manovra: 0.8, recupero: 2.6, contropiede: 2.0, lancio: 1.5, fascia: 1.3, angolo: 1, punizione: 0.6, rigore: 0.5 }[kind]
      + Math.max(0, att.edge || 0) * 1.5 - Math.max(0, -(att.edge || 0)) * 0.5;

    att.lineup.forEach((p, i) => {
      if (!p) return;
      const [slot, sx, sy] = SHAPES[att.shape][i];
      let x, y;
      const wide = slot[0] === 'W' || slot === 'DL' || slot === 'DR';
      if (slot === 'GK') { x = 0; y = -44; }
      else if (kind === 'contropiede') {
        const fwd = slot === 'ST' || slot === 'WL' || slot === 'WR';
        x = sx * 27; y = fwd ? by + rng.range(9, 18) : by - 6 - (0.55 - sy) * 60 + push * 3;
        if (slot === 'MC') y = by + rng.range(-9, -2) + push * 2;
      } else {
        x = sx * (wide ? 29 : 26);
        y = -26 + sy * 82 + push * 2.5;
        if (slot === 'ST') { x = sx * 26 + rng.range(-3, 3); y = defLine - rng.range(0.5, 3); }
        if (slot === 'WL' || slot === 'WR') y = Math.min(defLine - 1, Math.max(y, by + rng.range(2, 8)));
        if (slot === 'MC') y = Math.max(y, by - 7 + push * 2);
      }
      if (kind === 'angolo') {
        const box = [[-5, 44], [2, 46.5], [6, 43], [-1, 41], [9, 47], [0, 35], [-14, 38]];
        if (slot !== 'GK' && slot !== 'DL' && slot !== 'DR' && slot !== 'MD') {
          this.__c = (this.__c ?? -1) + 1;
          const b = box[this.__c % box.length];
          x = b[0] + rng.range(-1.2, 1.2); y = b[1] + rng.range(-1, 1);
        } else if (slot !== 'GK') { x = sx * 18; y = slot === 'MD' ? 26 : 8; }
      }
      if (kind === 'rigore' && slot !== 'GK') { x = (i - 5.5) * 4.4; y = 34 - Math.abs(x) * 0.05 - rng.range(0, 1.5); }
      this.#add(p, 0, slot, x + rng.range(-1.2, 1.2), y + rng.range(-1.2, 1.2));
    });

    def.lineup.forEach((p, i) => {
      if (!p) return;
      const [slot, sx, sy] = SHAPES[def.shape][i];
      let x, y;
      if (slot === 'GK') { x = clamp(bx * 0.09, -2, 2); y = GOAL_Y - 1.4; }
      else {
        const back = sy < 0.33;
        const mid = sy >= 0.33 && sy < 0.6;
        x = -sx * (back ? 23 : 21) + bx * 0.26;
        y = back ? defLine - (Math.abs(sx) > 0.6 ? 1 : 0) : mid ? defLine - 11 - (sy - 0.4) * 14 : defLine - 27;
        if (kind === 'contropiede' && slot === (side > 0 ? 'DR' : 'DL')) y = by - rng.range(1, 6); // caught upfield
        if (kind === 'contropiede' && !back) y = slot === 'MD' ? by + 7 : by - rng.range(4, 15);
        if (kind === 'recupero' && mid) y = by + rng.range(-7, 7);
        if (kind === 'fascia' && mid) y = defLine - 7;
      }
      if (kind === 'angolo' && slot !== 'GK') {
        this.__d = (this.__d ?? -1) + 1;
        const m = [[-4, 46], [1, 48.5], [5, 45], [-1, 43], [8, 48.6], [side * 3.4, 51], [0, 38], [-10, 41], [side * 20, 47], [0, 20]][this.__d];
        [x, y] = m;
      }
      if (kind === 'punizione' && this.__w !== 4 && (slot[0] === 'M' || slot[0] === 'W' || slot === 'ST')) {
        this.__w = (this.__w ?? 0) + 1;
        const dx = -bx, dy = GOAL_Y - by, L = hyp(dx, dy), k = 9.15 / L;
        x = bx + dx * k + (dy / L) * (this.__w - 2.5) * 0.75; y = by + dy * k - (dx / L) * (this.__w - 2.5) * 0.75;
        const q = this.#add(p, 1, slot, x, y); q.wall = true; return;
      }
      if (kind === 'rigore' && slot !== 'GK') { x = (i - 5.5) * 4.4 + 2; y = 33.6 - Math.abs(x) * 0.05 - rng.range(0, 1.5); }
      const k = slot === 'GK' || kind === 'rigore' ? 0 : mess;
      this.#add(p, 1, slot, x + rng.range(-k, k), y + rng.range(-k, k));
    });
    delete this.__c; delete this.__d; delete this.__w;

    // Who starts with the ball.
    const want = { manovra: ['MC', 'MD'], recupero: ['MC', 'ST', 'WL', 'WR'], contropiede: ['MC', 'WL', 'WR'], lancio: ['ST'], fascia: side < 0 ? ['WL'] : ['WR'] }[kind];
    const mates = this.players.filter((p) => p.side === 0 && p.slot !== 'GK');
    let c;
    if (kind === 'rigore' || kind === 'punizione') c = mates.reduce((m, p) => (p.a.sho + p.a.com * 0.6 > m.a.sho + m.a.com * 0.6 ? p : m));
    else if (kind === 'angolo') c = mates.filter((p) => p.y < 40 || p.slot[0] === 'W').reduce((m, p) => (p.a.pas > m.a.pas ? p : m));
    else {
      let pool = mates.filter((p) => want.includes(p.slot)); if (!pool.length) pool = mates;
      c = pool.reduce((m, p) => (hyp(p.x - bx, p.y - by) < hyp(m.x - bx, m.y - by) ? p : m));
    }
    c.x = bx; c.y = by - (this.setPiece ? 0.5 : 0);
    if (kind === 'angolo') c.x = bx + side * 0.5;
    c.h = Math.atan2(-c.x, GOAL_Y - c.y);
    this.#own(c, true);
    if (kind === 'lancio') { // a marker leans on the target man
      const m = this.players.filter((p) => p.side === 1 && p.slot === 'DC')[0] || this.players.filter((p) => p.side === 1 && p.slot !== 'GK')[0];
      m.x = bx + rng.range(-0.8, 0.8); m.y = by + 1.9;
      c.h = Math.PI; c.got = 0.5; // back to goal, shielding it
    }
    if (kind === 'fascia') {
      const m = this.players.filter((p) => p.side === 1 && p.slot !== 'GK').reduce((a, p) => (hyp(p.x - bx, p.y - by - 3) < hyp(a.x - bx, a.y - by - 3) ? p : a));
      m.x = bx - side * 2.4; m.y = by + 3.4;
    }
    // Tactics made visible. A side whose plan is being countered is caught
    // out: one marker is drawn away and the block starts late. A side that
    // holds the upper hand is set earlier and closer.
    const edge = this.setPiece ? 0 : clamp(att.edge || 0, -1, 1);
    this.late = Math.max(0, edge) * 1.0;
    if (edge > 0) {
      const free = this.players.filter((p) => p.side === 0 && p !== c && (p.slot === 'ST' || p.slot[0] === 'W')).sort((a, z) => Math.abs(a.x) - Math.abs(z.x))[0];
      const m = free && this.players.filter((p) => p.side === 1 && p.slot !== 'GK').sort((a, z) => hyp(a.x - free.x, a.y - free.y) - hyp(z.x - free.x, z.y - free.y))[0];
      if (m) { m.x += (Math.sign(m.x - free.x) || 1) * 5.5 * edge; m.y -= 4.5 * edge; m.caught = true; this.free = free.id; }
    } else if (edge < 0) {
      for (const p of this.players) if (p.side === 1 && p.slot !== 'GK') { p.x += (bx - p.x) * 0.1; p.y += 0.8; }
      for (const p of this.players) if (p.side === 0 && p !== c) p.late = 0.6;
    }
    // Nobody starts offside or on top of the ball carrier.
    const off = this.offsideLine();
    for (const p of this.players) {
      if (p.side === 0 && p !== c && kind !== 'angolo' && p.y > off - 0.3) p.y = off - rng.range(0.4, 1.6);
      if (p.side === 1 && p.slot !== 'GK' && !p.wall) {
        const d = hyp(p.x - bx, p.y - by), min = this.setPiece ? 9.2 : kind === 'lancio' ? 1.7 : 3.6;
        if (d < min) { const k = min / Math.max(0.2, d); p.x = bx + (p.x - bx) * k; p.y = Math.max(by + (p.y - by) * k, by - 8); }
      }
    }
    for (const p of this.players) { p.tx = p.x; p.ty = p.y; }
  }

  #add(src, side, slot, x, y) {
    const a = src.a, p = {
      id: src.id, side, slot, a: { pas: +a.pas, sho: +a.sho, dri: +a.dri, spd: +a.spd, def: +a.def, hea: +a.hea, gk: +a.gk, com: +a.com }, foul: src.foul ?? 0.1, src,
      x: clamp(x, -33.5, 33.5), y: clamp(y, -50, 52), vx: 0.0001, vy: 0.0001, h: side ? Math.PI : 0.0001,
      tx: x, ty: y, urge: 0.6, think: this.rng.next() * 0.3, stun: 0, order: null, cool: 0.5, wind: null, down: 0,
      // every field exists from the start: same hidden class, twice the speed
      got: 0, mark: null, wall: false, caught: false, late: 0, diving: false, hold: false,
      top: 5.7 + src.a.spd * 0.031, acc: 7 + src.a.spd * 0.03, pose: 'idle',
    };
    this.players.push(p);
    return p;
  }

  // ---------------------------------------------------------------- queries
  get carrier() { return this.ball.owner; }
  keeper(side = 1) { return this.players.find((p) => p.side === side && p.slot === 'GK'); }
  mates(p) { return this.players.filter((q) => q.side === p.side && q !== p); }
  foes(p) { return this.players.filter((q) => q.side !== p.side); }
  offsideLine() {
    let a = -99, b = -99;
    for (const p of this.players) if (p.side === 1) { if (p.y > a) { b = a; a = p.y; } else if (p.y > b) b = p.y; }
    return Math.max(b, this.ball.y, 0);
  }
  /** 0 = free, 1+ = someone is right on him. */
  pressure(p) {
    let s = 0;
    for (const q of this.players) if (q.side !== p.side && q.stun <= 0) s += clamp(1 - (hyp(q.x - p.x, q.y - p.y) - 0.7) / 2.6, 0, 1);
    return Math.min(1.6, s);
  }
  blockers(x, y) {
    let n = 0;
    const L = hyp(x, GOAL_Y - y) || 1, ux = -x / L, uy = (GOAL_Y - y) / L;
    for (const q of this.players) {
      if (q.side !== 1 || q.slot === 'GK') continue;
      const rx = q.x - x, ry = q.y - y, along = rx * ux + ry * uy;
      if (along > 0.6 && along < L && Math.abs(rx * uy - ry * ux) < 0.55 + along * 0.05) n++;
    }
    return n;
  }
  value(p) {
    const k = this.keeper(1);
    const ideal = p.x * clamp((GOAL_Y - k.y) / Math.max(1, GOAL_Y - p.y), 0, 1);
    return this.kind === 'rigore' && !this.passes ? 0.76
      : shotValue(p.x, p.y, { pressure: this.pressure(p), blockers: this.blockers(p.x, p.y), keeperOff: Math.min(3, Math.abs(k.x - ideal)) });
  }
  /** Spread of a kick in radians: shown to the player, then used. Same number. */
  spread(p, type, dist = 15) {
    const skill = type === 'shot' ? p.a.sho : p.a.pas;
    const calm = clamp(1.25 - p.a.com * 0.006, 0.65, 1.2);
    const run = hyp(p.vx, p.vy) / 9;
    const base = type === 'shot' ? 0.026 + (100 - skill) * 0.00115 : 0.012 + (100 - skill) * 0.0007;
    const set = this.setPiece && !this.passes ? 0.72 : 1;
    return base * (1 + this.pressure(p) * 0.75 * calm) * (1 + run * 0.35) * (1 + dist / 90) * set;
  }

  // ---------------------------------------------------------------- commands
  /** Returns true when the command was accepted. */
  act(cmd) {
    if (this.done) return false;
    const c = this.ball.owner;
    if (cmd.type === 'pass' || cmd.type === 'shot') {
      if (c && c.side === 0 && !c.wind && c.stun <= 0) {
        c.wind = { t: cmd.type === 'shot' ? 0.2 : 0.13, cmd: { ...cmd } };
        this.#emit('wind', c, { act: cmd.type, dur: c.wind.t, loft: !!cmd.loft });
        return true;
      }
      if (!c && this.ball.flight?.side === 0 && this.ball.flight.type === 'pass') { this.queued = { ...cmd }; return true; }
      return false;
    }
    if (cmd.type === 'carry') {
      if (!c || c.side !== 0 || c.wind || this.setPiece && !this.touches) return false;
      c.order = { x: clamp(cmd.x, -33, 33), y: clamp(cmd.y, -40, 51.5), t: 1.6 };
      return true;
    }
    if (cmd.type === 'run') {
      const p = this.players.find((q) => q.id === cmd.id && q.side === (cmd.side ?? 1));
      if (!p || p.stun > 0) return false;
      p.order = { x: clamp(cmd.x, -33.5, 33.5), y: clamp(cmd.y, -45, 52), t: 2.4, mark: cmd.mark };
      return true;
    }
    if (cmd.type === 'tackle') {
      const p = this.players.find((q) => q.id === cmd.id && q.side === 1);
      return !!(p && this.#tackle(p));
    }
    if (cmd.type === 'dive') {
      const f = this.ball.flight;
      if (!f || f.type !== 'shot' || this.dive?.by === 'order') return false;
      this.dive = { x: clamp(cmd.x, -4.2, 4.2), z: clamp(cmd.z, 0, 2.5), at: Math.max(this.t + 0.02, f.t0 + 0.06), by: 'order' };
      return true;
    }
    return false;
  }

  #emit(type, p, extra = {}) { this.events.push({ t: this.t, type, id: p?.id ?? null, side: p?.side ?? null, x: p?.x, y: p?.y, ...extra }); }

  #own(p, quiet = false) {
    const b = this.ball;
    const from = b.flight;
    b.owner = p; b.flight = null; b.vx = b.vy = b.vz = 0; b.z = 0.11; b.bend = 0; b.tried.clear();
    p.got = this.t; p.order = null; p.cool = Math.max(p.cool, 0.12);
    if (!quiet) {
      this.touches++;
      if (p.side === 0) {
        if (from?.type === 'pass' && from.by !== p) { this.assist = from.by; this.passes++; }
        this.#emit('control', p);
        const q = this.queued; this.queued = null;
        if (q) this.act(q);
      }
    }
    this.queued = null;
  }

  #kick(p, cmd, header = false) {
    const b = this.ball, rng = this.rng;
    this.touches++;
    b.owner = null; b.kicker = p; b.tried.clear(); b.x = p.x + Math.sin(p.h) * 0.4; b.y = p.y + Math.cos(p.h) * 0.4;
    const z0 = header ? 1.9 : 0.11; b.z = z0;
    if (cmd.type === 'shot') {
      const tx = clamp(cmd.x, -7, 7), tz = clamp(cmd.z ?? 0.8, 0.1, 4);
      const d = hyp(tx - b.x, GOAL_Y - b.y);
      const s = this.spread(p, 'shot', d) * (header ? 1.45 : 1);
      const xg = header ? shotValue(p.x, p.y, { header: true, pressure: this.pressure(p) }) : this.value(p);
      const power = (header ? 11 + p.a.hea * 0.06 : 18.5 + p.a.sho * 0.1) * (cmd.soft ? 0.72 : 1);
      const fx = tx + rng.gauss(s) * d, fz = Math.max(0.05, tz + rng.gauss(s * 0.62) * d);
      const T = d / power;
      b.vx = (fx - b.x) / T; b.vy = (GOAL_Y - b.y) / T; b.vz = (fz - z0 + 0.5 * G * T * T) / T;
      this.#bend(cmd.curve || 0, T, fx - b.x, GOAL_Y - b.y, 2.6);
      b.flight = { type: 'shot', side: 0, by: p, t0: this.t, T, tx: fx, tz: fz, aimX: tx, aimZ: tz, header, xg };
      this.lastShot = { by: p, xg, header, d, assist: this.assist && this.assist !== p ? this.assist : null };
      this.shots = (this.shots || 0) + 1;
      this.xg = 1 - (1 - (this.xg || 0)) * (1 - xg);
      this.#emit('shot', p, { xg, header, T, aimX: tx, aimZ: tz });
      this.dive = null;
      this.reading = { x: fx, z: fz };
    } else {
      let dx = cmd.x - b.x, dy = cmd.y - b.y;
      const d = Math.max(1.5, hyp(dx, dy));
      const s = this.spread(p, 'pass', d) * (cmd.loft ? 1.35 : 1) * (header ? 1.5 : 1);
      const e = rng.gauss(s), c = Math.cos(e), n = Math.sin(e);
      [dx, dy] = [dx * c - dy * n, dx * n + dy * c];
      const len = d * (1 + rng.gauss(s * 0.9));
      const ux = dx / d, uy = dy / d;
      let T;
      if (cmd.loft) {
        const v = clamp(9.5 + d * 0.32, 10, 23); T = len / v;
        b.vx = ux * v; b.vy = uy * v; b.vz = 0.5 * G * T + (0.9 - z0) / T;
      } else {
        const end = len > 22 ? 5 : 7, v = Math.min(25, Math.sqrt(end * end + 2 * FRICTION * len)); T = (v - Math.sqrt(Math.max(1, v * v - 2 * FRICTION * len))) / FRICTION;
        b.vx = ux * v; b.vy = uy * v; b.vz = 0;
      }
      this.#bend(cmd.curve || 0, T, ux * len, uy * len, d * 0.24);
      const line = this.offsideLine();
      const off = this.kind === 'angolo' && this.touches === 1 ? [] : this.players.filter((q) => q.side === 0 && q !== p && q.y > line + 0.25).map((q) => q.id);
      b.flight = { type: 'pass', side: 0, by: p, t0: this.t, T, tx: b.x + ux * len, ty: b.y + uy * len, loft: !!cmd.loft, off };
      this.#emit('pass', p, { loft: !!cmd.loft, tx: cmd.x, ty: cmd.y });
    }
    for (const q of this.players) q.think = Math.min(q.think, 0.05 + rng.next() * 0.12);
  }

  // A drawn curve: the ball leaves wide and comes back by the same amount.
  #bend(amount, T, dx, dy, max) {
    const b = this.ball, c = clamp(amount, -max, max), L = hyp(dx, dy) || 1;
    if (Math.abs(c) < 0.05) { b.bend = 0; return; }
    const nx = dy / L, ny = -dx / L; // to the right of travel
    b.vx += (nx * 4 * c) / T; b.vy += (ny * 4 * c) / T;
    b.bend = (-8 * c) / (T * T); b.bnx = nx; b.bny = ny; b.bendT = T;
  }

  #tackle(p) {
    const c = this.ball.owner;
    if (!c || c.side === p.side || p.stun > 0 || p.cool > 0) return false;
    const d = hyp(p.x - c.x, p.y - c.y);
    if (d > 2.1) return false;
    const rng = this.rng;
    // The ball is open between two touches: that is the time to go in.
    const open = this.exposed(c);
    const behind = Math.cos(Math.atan2(p.x - c.x, p.y - c.y) - c.h) < -0.35;
    const l = (p.a.def - c.a.dri) / 24 - 0.6 + (open ? 0.75 : -0.35) - (behind ? 0.6 : 0) - Math.max(0, d - 1.3) * 0.9 + (c.wind ? 0.25 : 0);
    const win = rng.chance(1 / (1 + Math.exp(-l)));
    p.cool = 1.1;
    this.#emit('tackle', p, { win, on: c.id });
    if (win) { this.#own(p); this.#end('tackled', { by: p, from: c }); return true; }
    const foul = rng.chance(clamp(p.foul + (behind ? 0.22 : 0) + (open ? -0.04 : 0.08), 0.02, 0.6));
    if (foul) {
      const box = c.y > 36 && Math.abs(c.x) < 20.15;
      this.#emit('foul', p, { on: c.id });
      this.#end(box ? 'penalty' : 'foul', { by: p, from: c, x: c.x, y: c.y, card: rng.chance(0.24 + (behind ? 0.25 : 0) + (box ? 0.2 : 0)) });
      return true;
    }
    p.stun = 0.95; p.down = 0.95; this.beaten++; c.cool = 0;
    this.#emit('beaten', p, { on: c.id });
    return true;
  }
  exposed(c = this.ball.owner) {
    if (!c) return false;
    const v = hyp(c.vx, c.vy);
    if (v < 1.2) return false;
    return ((this.t - (c.got || 0)) % 0.62) / 0.62 > 0.45;
  }

  #end(type, extra = {}) {
    if (this.done) return;
    const s = this.lastShot;
    this.done = { type, t: this.t, kind: this.kind, xg: this.xg || 0, shots: this.shots || 0, passes: this.passes, beaten: this.beaten,
      by: extra.by?.id ?? null, from: extra.from?.id ?? null, x: extra.x ?? this.ball.x, y: extra.y ?? this.ball.y, card: !!extra.card,
      shooter: s?.by.id ?? null, assist: s?.assist?.id ?? null, header: !!s?.header, dist: s?.d ?? null };
    this.#emit('end', null, { result: type });
  }

  // ---------------------------------------------------------------- step
  step() {
    if (this.done) { this.#coast(); return; }
    this.t += DT;
    const b = this.ball;
    this.#think();
    for (const p of this.players) this.#move(p);
    this.#separate();
    const c = b.owner;
    if (c) {
      if (c.wind) {
        c.wind.t -= DT;
        if (c.wind.t <= 0) { const cmd = c.wind.cmd; c.wind = null; this.#kick(c, cmd); return; }
      }
      const v = hyp(c.vx, c.vy);
      const roll = v > 1.2 ? 0.45 + 0.6 * Math.max(0, Math.sin((((this.t - c.got) % 0.62) / 0.62) * Math.PI)) : 0.42;
      const k = this.setPiece && !this.touches ? 0 : 1;
      if (k) { b.x += (c.x + Math.sin(c.h) * roll - b.x) * 0.5; b.y += (c.y + Math.cos(c.h) * roll - b.y) * 0.5; }
      b.z = 0.11;
      if (b.y > GOAL_Y || Math.abs(b.x) > HALF_W) this.#end('out', { by: c });
    } else this.#fly();
    if (b.flight?.type === 'shot' && this.t - b.flight.t0 > 2.5) b.flight.type = 'loose';
    if (!this.done && this.t > this.limit && (b.flight?.type !== 'shot' || this.t > this.limit + 4)) this.#end('faded', {});
  }

  #coast() { // after the whistle bodies slow down, the ball settles in the net
    this.t += DT;
    for (const p of this.players) { p.vx *= 0.93; p.vy *= 0.93; p.x += p.vx * DT; p.y += p.vy * DT; if (p.stun > 0) p.stun -= DT; }
    const b = this.ball;
    if (b.owner) return;
    b.vz -= G * DT; b.x += b.vx * DT; b.y += b.vy * DT; b.z += b.vz * DT;
    if (b.z < 0.11) { b.z = 0.11; b.vz = Math.abs(b.vz) * 0.45; b.vx *= 0.9; b.vy *= 0.9; }
    if (this.done.type === 'goal') {
      if (b.y > GOAL_Y + 1.7) { b.y = GOAL_Y + 1.7; b.vy *= -0.12; b.vx *= 0.3; }
      if (Math.abs(b.x) > GOAL_W - 0.12) { b.x = Math.sign(b.x) * (GOAL_W - 0.12); b.vx *= -0.1; }
      if (b.z > GOAL_H - 0.12) { b.z = GOAL_H - 0.12; b.vz = 0; }
    }
  }

  // Ball positions ahead of time, for players who read its path.
  forecast(dt, n) {
    const b = this.ball, out = [];
    let { x, y, z, vx, vy, vz } = b, age = this.t - (b.flight?.t0 ?? this.t);
    for (let i = 0; i < n; i++) {
      if (b.bend && age < b.bendT) { vx += b.bnx * b.bend * dt; vy += b.bny * b.bend * dt; }
      if (z <= 0.12 && Math.abs(vz) < 1.2) { const v = hyp(vx, vy) || 1, k = Math.max(0, v - FRICTION * dt) / v; vx *= k; vy *= k; z = 0.11; vz = 0; }
      else { vz -= G * dt; z += vz * dt; if (z < 0.11) { z = 0.11; vz = -vz * 0.42; vx *= 0.58; vy *= 0.58; } }
      x += vx * dt; y += vy * dt; age += dt;
      out.push({ x, y, z, t: (i + 1) * dt });
    }
    return out;
  }

  #fly() {
    const b = this.ball, f = b.flight;
    const py = b.y, px = b.x, pz = b.z;
    if (b.bend && this.t - f.t0 < b.bendT) { b.vx += b.bnx * b.bend * DT; b.vy += b.bny * b.bend * DT; }
    if (b.z <= 0.12 && Math.abs(b.vz) < 1.2) {
      const v = hyp(b.vx, b.vy) || 1, k = Math.max(0, v - FRICTION * DT) / v; b.vx *= k; b.vy *= k; b.vz = 0; b.z = 0.11;
    } else { b.vz -= G * DT; b.z += b.vz * DT; if (b.z < 0.11) { b.z = 0.11; b.vz = -b.vz * 0.42; b.vx *= 0.58; b.vy *= 0.58; } }
    b.x += b.vx * DT; b.y += b.vy * DT;
    if (f?.type === 'shot') { this.#keeperSave(px, py, pz); if (this.done || b.flight !== f) return; }
    // Goal line
    if (py < GOAL_Y && b.y >= GOAL_Y) {
      const k = (GOAL_Y - py) / (b.y - py), gx = px + (b.x - px) * k, gz = pz + (b.z - pz) * k;
      if (Math.abs(gx) < GOAL_W && gz < GOAL_H) {
        if (f?.type === 'shot') { this.#emit('goal', f.by, { x: gx, z: gz }); this.#end('goal', { by: f.by }); } else this.#end('out', {});
        return;
      }
      const wood = (Math.abs(Math.abs(gx) - GOAL_W) < 0.14 && gz < GOAL_H + 0.1) || (Math.abs(gz - GOAL_H) < 0.13 && Math.abs(gx) < GOAL_W);
      if (wood && f?.type === 'shot') {
        this.#emit('post', null, { x: gx, z: gz });
        b.y = GOAL_Y - 0.1; b.vy *= -0.42; b.vx = b.vx * 0.5 + this.rng.range(-3, 3); b.vz *= 0.4; b.bend = 0;
        b.flight = { type: 'loose', side: 0, by: f.by, t0: this.t, off: [] }; b.tried.clear(); this.post = true; if (this.spec.shootout) this.#end('wide', { by: f.by, x: gx });
        return;
      }
      this.#end(f?.type === 'shot' ? 'wide' : 'out', { by: f?.by, x: gx }); return;
    }
    if (Math.abs(b.x) > HALF_W || b.y < -52) { this.#end('out', {}); return; }
    // Anyone near enough to play it?
    const near = [];
    for (const p of this.players) {
      if (p.stun > 0 || b.tried.has(p) || (p === b.kicker && this.t - f.t0 < 0.45)) continue;
      if (f?.type === 'shot' && p.slot === 'GK' && p.side === 1) continue;
      const reachXY = p.slot === 'GK' ? 1.25 : b.z > 1 ? 1.05 : 0.95, top = p.slot === 'GK' ? 2.7 : 2.05 + p.a.hea * 0.005;
      const d = hyp(p.x - b.x, p.y - b.y);
      if (d < (p.side && p.slot !== 'GK' ? reachXY - 0.15 : reachXY) && b.z < top) near.push([p, d]);
    }
    if (!near.length) return;
    const speed = hyp(b.vx, b.vy, b.vz), rng = this.rng, high = b.z > 1.15;
    // Several men on one ball: strength in the air or being first decides.
    const pick = near.length === 1 ? near[0][0] : rng.weighted(near.map(([p, d]) => [p, Math.exp((high ? p.a.hea : (p.a.def + p.a.dri) / 2) / 22 - d * 1.6 + (p.slot === 'GK' ? 1.2 : 0))]));
    for (const [p] of near) b.tried.add(p);
    if (pick.side === 0) {
      if (f?.off?.includes(pick.id)) { this.#emit('offside', pick); this.#end('offside', { by: pick }); return; }
      if (f?.type === 'shot') { // hits a team-mate
        b.vx *= 0.3; b.vy *= 0.3; b.flight = { type: 'loose', side: 0, by: pick, t0: this.t, off: [] }; return;
      }
      const inBox = pick.y > 37 && Math.abs(pick.x) < 15;
      if (high && (inBox || this.queued)) { // first time, with the head
        const cmd = this.queued || { type: 'shot', x: rng.range(-2.9, 2.9), z: rng.range(0.4, 1.9) };
        this.queued = null; this.assist = f?.by ?? null; if (f?.type === 'pass') this.passes++;
        this.#emit('header', pick); pick.h = Math.atan2((cmd.x || 0) - pick.x, (cmd.type === 'shot' ? GOAL_Y : cmd.y) - pick.y);
        this.#kick(pick, cmd, true); return;
      }
      const ok = clamp(1.02 - Math.max(0, speed - 12) * 0.016 - (high ? 0.12 : 0) + (pick.a.dri - 60) * 0.003 - this.pressure(pick) * 0.09, 0.4, 0.99);
      if (rng.chance(ok)) this.#own(pick);
      else { b.vx = b.vx * 0.25 + rng.range(-3, 3); b.vy = b.vy * 0.25 + rng.range(-1, 4); b.vz = 1; b.bend = 0; this.#emit('miscontrol', pick); b.flight = { type: 'loose', side: 0, by: pick, t0: this.t, off: [] }; }
    } else {
      const block = f?.type === 'shot';
      const p0 = block ? 0.62 - (speed - 18) * 0.012 : pick.slot === 'GK' ? 0.97 : clamp(0.55 + (pick.a.def - 60) * 0.006 - Math.max(0, speed - 7) * 0.034, 0.12, 0.9);
      if (rng.chance(p0)) {
        if (block) {
          this.#emit('block', pick);
          if (rng.chance(0.42)) { this.#end('blocked', { by: pick, from: f.by }); b.vx *= -0.3; b.vy *= -0.3; b.flight = null; return; }
          b.vx = rng.range(-7, 7); b.vy = rng.range(-6, 3); b.vz = rng.range(0, 4); b.bend = 0;
          b.flight = { type: 'loose', side: 0, by: pick, t0: this.t, off: [] };
          return;
        }
        this.#emit(high ? 'clear' : 'intercept', pick);
        const by = f?.by; this.#own(pick); this.#end(pick.slot === 'GK' ? 'claimed' : 'intercepted', { by: pick, from: by });
      } else if (!block) { b.vx = b.vx * 0.7 + rng.range(-2, 2); b.vy = b.vy * 0.7 + rng.range(-2, 2); b.bend = 0; }
    }
  }

  #keeperSave(px, py, pz) {
    const b = this.ball, f = b.flight, k = this.keeper(1), rng = this.rng;
    // The keeper reads the shot by himself unless someone sent a dive.
    // A person at the gloves gets the first word; if none comes, he goes late.
    if (!this.dive && !(this.manual && this.t < f.t0 + Math.min(0.42, f.T * 0.5))) {
      const err = (0.32 + (100 - k.a.gk) * 0.0115) * (0.75 + Math.min(1.2, 8 / Math.max(4, hyp(f.tx - b.x, GOAL_Y - f.by.y))));
      this.dive = { x: this.#cross(k, f).x + rng.gauss(err), z: f.tz + rng.gauss(err * 0.6), at: f.t0 + 0.31 - k.a.gk * 0.0013, by: 'self' };
      if (this.kind === 'rigore' && !this.passes) { // on a penalty he has to guess
        const right = rng.chance(0.24 + k.a.gk * 0.0014);
        this.dive.x = (right ? Math.sign(f.tx || 1) : rng.pick([-Math.sign(f.tx || 1), -Math.sign(f.tx || 1), 0])) * rng.range(1.2, 2.7); this.dive.z = rng.range(0.2, 1.4); this.dive.at = Math.max(this.t, f.t0 + 0.05);
      }
    }
    const D = this.dive;
    if (D && this.t >= D.at) {
      if (!D.go) { D.go = true; this.#emit('dive', k, { dx: D.x - k.x, z: D.z }); D.x0 = k.x; }
      const v = (4.4 + k.a.gk * 0.022) * (D.by === 'order' ? 1.06 : 1) * DT;
      k.x += clamp(D.x - k.x, -v, v); k.diving = true;
    }
    if (py < k.y && b.y >= k.y) {
      const q = (k.y - py) / (b.y - py), cx = px + (b.x - px) * q, cz = pz + (b.z - pz) * q;
      const dx = Math.abs(cx - k.x), go = D?.go ? 1 : 0;
      const reach = 0.72 + go * (0.42 + k.a.gk * 0.0022);
      const dz = cz > 2.65 ? 9 : Math.abs(cz - (go ? clamp(D.z, 0.3, 2.2) : 1.1)) * 0.45;
      const miss = hyp(dx, dz) - reach;
      if (miss < 0) {
        const clean = miss < -0.62 || (miss < -0.35 && rng.chance(k.a.gk / 130));
        this.#emit('save', k, { clean, z: cz, dx: cx - k.x });
        if (clean) { b.x = k.x; b.y = k.y; this.#own(k); this.#end('saved', { by: k, from: f.by }); return; }
        if (this.spec.shootout || rng.chance(0.55)) { b.vx = Math.sign(cx || 1) * rng.range(5, 10); b.vy = rng.range(3, 6); b.vz = 2; b.bend = 0; b.flight = null; this.#end(this.spec.shootout ? 'saved' : 'corner', { by: k, from: f.by }); return; }
        b.y = k.y - 0.2; b.vy = -rng.range(3, 8); b.vx = Math.sign(cx - k.x || rng.sign()) * rng.range(1, 7); b.vz = rng.range(0, 3); b.bend = 0;
        k.stun = 0.75; b.tried.clear();
        b.flight = { type: 'loose', side: 0, by: k, t0: this.t, off: [] };
      }
    }
  }
  #cross(k, f) {
    const s = clamp((k.y - f.by.y) / Math.max(0.5, GOAL_Y - f.by.y), 0, 1);
    return { x: f.by.x + (f.tx - f.by.x) * s };
  }

  // ---------------------------------------------------------------- off the ball
  #think() {
    const b = this.ball, c = b.owner;
    const line = this.offsideLine();
    let chase = null;
    if (!c && b.flight?.type !== 'shot') chase = this.#chasers();
    const pressN = 1 + (this.spec.def.plan === 'pressing' ? 1 : 0);
    let pressers = null;
    if (c && c.side === 0) {
      pressers = this.players.filter((p) => p.side === 1 && p.slot !== 'GK' && p.stun <= 0 && !(this.setPiece && !this.touches))
        .map((p) => [p, hyp(p.x - c.x, p.y - c.y) - (p.y > c.y ? 1.8 : 0)]).sort((a, z) => a[1] - z[1]).slice(0, pressN).map((e) => e[0]);
    }
    for (const p of this.players) {
      p.think -= DT; if (p.cool > 0) p.cool -= DT; if (p.stun > 0) { p.stun -= DT; continue; }
      if (p.down > 0) p.down -= DT;
      if (chase?.has(p)) { const g = chase.get(p); p.tx = g.x; p.ty = g.y; p.urge = 1; p.order = null; continue; }
      if (p.order) {
        p.order.t -= DT;
        if (p.order.mark) { const m = this.players.find((q) => q.id === p.order.mark && q.side === 0); if (m) { p.order.x = m.x + m.vx * 0.25 - m.x * 0.03; p.order.y = m.y + m.vy * 0.25 + 1.1; } }
        p.tx = p.order.x; p.ty = p.order.y; p.urge = 1;
        if (p.order.t <= 0 || (!p.order.mark && hyp(p.x - p.tx, p.y - p.ty) < 0.6)) p.order = null;
        if (p.side === 1 && p === pressers?.[0]) this.#auto(p, c);
        continue;
      }
      if (p === c) { // carries it forward until told otherwise
        if (this.setPiece && !this.touches) { p.tx = p.x; p.ty = p.y; p.urge = 0; continue; }
        const held = this.t - p.got;
        p.tx = p.x * (p.y > 40 ? 0.7 : 0.93); p.ty = Math.min(50, p.y + 8);
        const f = this.foes(p).reduce((m, q) => { const d = hyp(q.x - p.x, q.y - p.y - 1.5); return d < m[1] ? [q, d] : m; }, [null, 4.2]);
        if (f[0]) p.tx += Math.sign(p.x - f[0].x || 1) * 6;
        p.urge = held < 0.25 ? 0.45 : 0.72;
        continue;
      }
      if (this.setPiece && !this.touches) { p.tx = p.x; p.ty = p.y; p.urge = 0.2; if (p.slot === 'GK' && p.side === 1) p.ty = GOAL_Y - (this.kind === 'rigore' ? 0.1 : 1.2); continue; }
      if (p.slot === 'GK') { if (p.side === 1) this.#keeperWalk(p, c); continue; }
      if (p.side === 1 && pressers?.includes(p)) { this.#press(p, c, pressers.indexOf(p)); continue; }
      if (p.think > 0) continue;
      p.think = (p.side ? 0.42 : 0.3) + this.rng.next() * 0.25;
      if (p.side === 0) this.#support(p, c, line); else this.#cover(p, c, line);
    }
  }

  #chasers() {
    const path = this.forecast(0.12, 28), out = new Map();
    const age = this.t - (this.ball.flight?.t0 ?? 0);
    for (const side of [0, 1]) {
      const list = [], wait = REACT - age;
      if (side && wait > 0 && this.ball.flight?.type === 'pass') continue;
      for (const p of this.players) {
        if (p.side !== side || p.stun > 0 || (p === this.ball.kicker && this.t - this.ball.flight.t0 < 0.5)) continue;
        if (this.ball.flight?.off?.includes(p.id)) continue;
        for (const s of path) {
          if (s.z > 2.1) continue;
          const d = hyp(s.x - p.x, s.y - p.y);
          if (p.slot === 'GK' && (s.y < 39 || Math.abs(s.x) > 13 || side === 0)) continue;
          if (d < 0.5 + p.top * 0.9 * Math.max(0, s.t - (side ? Math.max(0.1, wait) : 0.08))) { list.push([p, s, s.t]); break; }
        }
      }
      list.sort((a, z) => a[2] - z[2]);
      for (const e of list.slice(0, side ? 2 : 1)) out.set(e[0], e[1]);
      if (list.length && list[0][0].slot === 'GK' && side === 1) out.set(list[0][0], list[0][1]);
    }
    return out;
  }

  #press(p, c, rank) {
    const hot = INTENSITY[this.spec.def.intensity] ?? 0;
    const d = hyp(p.x - c.x, p.y - c.y);
    const L = hyp(c.x, GOAL_Y - c.y) || 1, gx = -c.x / L, gy = (GOAL_Y - c.y) / L;
    // Goal side first, then close in.
    const jockey = c.y < 30 ? 1.9 : 1.25; // the nearer the goal, the tighter
    const stand = rank ? 3.2 : clamp(d * 0.5, jockey, 3);
    p.tx = c.x + c.vx * 0.28 + gx * stand + (rank ? gy * 2.2 : 0); p.ty = c.y + c.vy * 0.28 + gy * stand;
    p.urge = d > 5 ? 0.86 + hot * 0.07 : 0.95;
    this.#auto(p, c);
  }
  #auto(p, c) {
    if (!c || p.cool > 0) return;
    const d = hyp(p.x - c.x, p.y - c.y);
    if (d > 1.65) return;
    if (this.t - c.got < 0.55) return; // just received: he shields it
    const read = this.exposed(c) ? 0.02 + p.a.def * 0.0006 : 0.008;
    if (p.hold) return; // a person is choosing the moment for this one
    if (this.rng.chance(read)) this.#tackle(p);
  }

  #cover(p, c, line) {
    const b = this.ball, att = this.players.filter((q) => q.side === 0 && q.slot !== 'GK' && q !== c);
    const back = p.slot[0] === 'D' || (p.slot === 'MD');
    // Pick the most dangerous free man in the zone.
    let best = null, bs = -1e9;
    for (const q of att) {
      const d = hyp(q.x - p.x, q.y - p.y);
      let s = (q.y - 20) * 0.08 - Math.abs(q.x) * 0.03 - d * 0.24;
      for (const o of this.players) if (o.side === 1 && o !== p && o.mark === q) s -= 3.2;
      if (s > bs) { bs = s; best = q; }
    }
    p.mark = best;
    const slip = (100 - p.a.def) * 0.026 + 0.7;
    if (best && (hyp(best.x - p.x, best.y - p.y) < (back ? 15 : 11))) {
      const gap = back ? 1.9 : 2.8;
      const L = hyp(best.x, GOAL_Y - best.y) || 1;
      p.tx = best.x + best.vx * 0.3 + (-best.x / L) * gap + (b.x - best.x) * 0.06 + this.rng.range(-slip, slip);
      p.ty = best.y + best.vy * 0.25 + ((GOAL_Y - best.y) / L) * gap + this.rng.range(-slip, slip);
    } else {
      p.tx = p.x * 0.85 + b.x * 0.12; p.ty = Math.max(p.y, b.y + 6);
    }
    const drop = clamp(b.y + (back ? (b.y < 22 ? 13 : 7) : 0), 0, 46);
    p.ty = back ? Math.max(p.ty, Math.min(drop, 46)) : Math.max(p.ty, b.y - 3);
    p.ty = Math.min(p.ty, 50.5);
    p.urge = p.ty > p.y + 2 || hyp(p.tx - p.x, p.ty - p.y) > 4 ? 0.93 : 0.6;
  }

  #support(p, c, line) {
    const b = this.ball, rng = this.rng, push = MENTALITY[this.spec.att.mentality] ?? 0;
    const front = p.slot === 'ST' || p.slot[0] === 'W', mid = p.slot[0] === 'M';
    if (!front && !mid) { // defenders hold, a full back may join
      const join = (p.slot === 'DL' || p.slot === 'DR') && (push > 0 || this.spec.att.plan === 'fasce') && Math.sign(p.x) === Math.sign(b.x);
      p.tx = p.x; p.ty = join ? Math.min(b.y + 6, 45) : Math.min(b.y - 16, 12); p.urge = join ? 0.8 : 0.5; return;
    }
    let best = null, bs = -1e9;
    for (let i = 0; i < 7; i++) {
      const x = clamp(p.x + rng.range(-9, 9), -31, 31);
      const y = clamp(p.y + rng.range(-4, front ? 11 : 7), b.y - 14, front ? 49.5 : 46);
      let free = 9;
      for (const q of this.players) if (q.side === 1) free = Math.min(free, hyp(q.x - x, q.y - y));
      let crowd = 0;
      for (const q of this.players) if (q.side === 0 && q !== p) crowd += Math.max(0, 7 - hyp(q.tx - x, q.ty - y));
      const dist = hyp(x - b.x, y - b.y);
      let s = Math.min(free, 6) * 0.62 - crowd * 0.4 - Math.abs(dist - (front ? 14 : 11)) * 0.11 + (front ? y * 0.17 : -Math.abs(y - b.y + 1) * 0.05) - Math.abs(x) * (y > 38 ? 0.07 : 0.01);
      if (y > line - 0.4 && b.y < line) s -= front ? 1.4 : 2.5; // goes only when the pass can come
      if (p.slot[0] === 'W') s += Math.abs(x) * 0.05;
      if (front && b.y < 25 && y > p.y) s += (y - p.y) * 0.12; // stretch a retreating defence
      if (s > bs) { bs = s; best = [x, y]; }
    }
    let [x, y] = best;
    const early = c && !(c.wind) && y > line - 0.35 && b.y < line;
    if (early) y = line - 0.5;
    p.tx = x; p.ty = y; p.urge = front ? 0.9 : 0.78;
  }

  #keeperWalk(p, c) {
    const b = this.ball;
    if (p.diving && this.ball.flight?.type !== 'shot') p.diving = false;
    if (this.ball.flight?.type === 'shot') return;
    const L = hyp(b.x, GOAL_Y - b.y) || 1;
    let off = clamp((L - 9) * 0.13, 0.7, 5);
    if (c && c.side === 0 && L < 17 && Math.abs(c.x) < 14) { // alone in front of him: close the angle
      const cover = this.players.some((q) => q.side === 1 && q !== p && q.stun <= 0 && q.y > c.y - 0.5 && hyp(q.x - c.x, q.y - c.y) < 4);
      if (!cover) off = clamp(L - 4.5, 0.7, 6.5);
    }
    p.tx = (b.x / L) * off; p.ty = GOAL_Y - ((GOAL_Y - b.y) / L) * off; p.urge = 0.75;
  }

  #move(p) {
    if (p.stun > 0) { p.vx *= 0.86; p.vy *= 0.86; p.x += p.vx * DT; p.y += p.vy * DT; return; }
    if (p.diving) return;
    const dx = p.tx - p.x, dy = p.ty - p.y, d = hyp(dx, dy);
    const own = p === this.ball.owner;
    let top = p.top * p.urge * (own ? 0.8 + p.a.dri * 0.0012 : 1);
    if (p.wind) top *= 0.45;
    if (p.side === 1 && this.t < this.late + (p.caught ? 0.7 : 0)) top *= 0.55;
    if (p.late && this.t < p.late) top *= 0.4;
    if (p.wall && this.touches === 0) top = 0;
    const want = d < 0.12 ? 0 : Math.min(top, d * 3.2);
    const wx = d ? (dx / d) * want : 0, wy = d ? (dy / d) * want : 0;
    let ax = wx - p.vx, ay = wy - p.vy; const al = hyp(ax, ay), m = p.acc * (want < 0.3 ? 1.6 : 1) * DT;
    if (al > m) { ax *= m / al; ay *= m / al; }
    p.vx += ax; p.vy += ay; p.x += p.vx * DT; p.y += p.vy * DT;
    const v = hyp(p.vx, p.vy);
    let face = p.h;
    if (p.wind) { const w = p.wind.cmd; face = Math.atan2(w.x - p.x, (w.type === 'shot' ? GOAL_Y : w.y) - p.y); }
    else if (v > 1.1) face = Math.atan2(p.vx, p.vy);
    else face = own ? Math.atan2(-p.x, GOAL_Y - p.y) : Math.atan2(this.ball.x - p.x, this.ball.y - p.y);
    if (p.side === 1 && v < 3.2 && v > 1.1) face = Math.atan2(this.ball.x - p.x, this.ball.y - p.y);
    let dh = face - p.h; while (dh > Math.PI) dh -= 2 * Math.PI; while (dh < -Math.PI) dh += 2 * Math.PI;
    const turn = (p.wind ? 16 : 9) * DT;
    p.h += clamp(dh, -turn, turn);
  }
  #separate() {
    const P = this.players;
    for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
      const a = P[i], b = P[j], dx = b.x - a.x, dy = b.y - a.y;
      if (Math.abs(dx) > 0.7 || Math.abs(dy) > 0.7) continue;
      const d = hyp(dx, dy) || 0.01, o = (0.7 - d) / 2;
      if (o > 0) { const ux = dx / d, uy = dy / d; a.x -= ux * o; a.y -= uy * o; b.x += ux * o; b.y += uy * o; }
    }
  }
}
