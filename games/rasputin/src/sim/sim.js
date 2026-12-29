/** The game without pictures. Fixed step of 1/60 s, `step(input)`, events through `drain()`. Runs in Node.
 *  input: { mx, mz, aim: angle|null, fire, dodge, swap, cast: 0..2|-1, no } */
import { PRESSURE as P, WEAPONS, SPELLS, BLESS, UP_DMG, BODY, DIFF } from '../data/arms.js';
import { ENEMIES, BOSSES } from '../data/enemies.js';
import { placeOf } from '../data/places.js';
import { Rng, clamp, face, turn, wrap, dist, inside, TAU } from './math.js';
import { foeStep, spawnFoe } from './foes.js';
import { bossStart, bossStep } from './bosses.js';
import { goalStart, goalStep, goalHit, goalCast, goalGold } from './goals.js';

export const DT = 1 / 60;
export const DODGE = { time: 0.36, safe: 0.27, dist: 4.3, cd: 0.85, sharp: 0.2, slow: 1.25 };
export const NO_INPUT = { mx: 0, mz: 0, aim: null, fire: false, dodge: false, swap: false, cast: -1, no: false };

export class Sim {
  /** run = what the player carries between places (see app/run.js) */
  constructor({ place, zone = 0, run = {}, seed = 7, assist = 1 }) {
    this.place = placeOf(place); this.run = run; this.diff = DIFF[run.diff || 'normale']; this.rng = new Rng(seed); this.assist = assist;
    this.t = 0; this.ev = []; this.shots = []; this.orbs = []; this.tells = []; this.puddles = []; this.foes = []; this.drops = []; this.id = 1; this.slow = 0; this.gold = 0; this.kills = 0;
    this.stats = { hurt: 0, prodigies: 0, visions: 0, casts: 0, jams: 0 };
    const up = run.up || {}, max = 100 + (up.salute || 0) * BODY.salute.per;
    this.p = { x: 0, z: 0, a: Math.PI, aim: Math.PI, vx: 0, vz: 0, r: 0.4, hp: max, max, cap: max, press: P.rest, since: 9, jam: 0, shotT: 0, dodgeT: 0, dodgeCd: 0, dx: 0, dz: 0, castT: 0, castGap: 0, hitT: 0, slot: 0, bless: null, blessT: 0, blessMax: 1, moving: 0, down: 0, firing: 0, slowT: 0 };
    this.red = P.red - (up.caldaia || 0) * BODY.caldaia.per; this.dodgeCd = DODGE.cd * (1 - (up.passo || 0) * BODY.passo.per);
    this.arms = run.arms || ['olga', 'samovar']; this.spells = run.spells || ['brace', 'sguardo', 'cuore']; this.up = up;
    this.choice = this.place.id === 'caldaia' ? run.choice || {} : {};   // what you did for others comes back in the last place
    this.refusals = run.refusalsLeft ?? this.diff.refusals + (this.choice.campana === 'suona' ? 1 : 0); this.refused = 0; if (this.choice.campana === 'ferma') this.diff = { ...this.diff, tell: this.diff.tell * 1.15 };
    this.enter(zone, true);
  }

  emit(type, d = {}) { this.ev.push({ type, ...d }); }
  drain() { const e = this.ev; this.ev = []; return e; }
  get zone() { return this.place.zones[this.zi]; }

  /** zones: the room you are in locks behind you, and opens when it is empty */
  enter(i, start = false) {
    this.zi = i; const z = this.zone; this.wave = -1; this.waveT = 0.9; this.open = false; this.done = false; this.holes = []; this.born = []; this.tells.length = this.orbs.length = this.puddles.length = 0;
    if (start) { const s = i === 0 ? this.place.start : null; const d = i > 0 ? this.place.zones[i - 1].door : null; this.p.x = s ? s[0] : (d[0] + d[2]) / 2; this.p.z = s ? s[1] : z.z1 - 2.6; }
    this.props = z.props.map(([kind, x, zz]) => ({ id: this.id++, kind, x, z: zz, r: 0.45, hp: 26, t: -1 }));
    this.emit('zone', { i, id: z.id }); this.goal = goalStart(this); if (this.goal) this.goal.zi = i;
    if (z.boss) this.boss = null;
  }

  // ------------------------------------------------------------------ ground
  /** open water where the ice has gone */
  wet(z) { return !!this.ice && this.ice.zi === this.zi && z > this.ice.z; }
  walkable(x, z, r, foe = false) {
    if (this.wet(z)) return false; const q = this.zone, ok = (a) => x > a[0] + r && x < a[2] - r && z > a[1] + r && z < a[3] - r;
    if (q.round) { const cx = (q.x0 + q.x1) / 2, cz = (q.z0 + q.z1) / 2; if (Math.hypot(x - cx, z - cz) < q.round - r) return !this.hole(x, z); } else if (ok([q.x0, q.z0, q.x1, q.z1])) return !this.hole(x, z);
    if (foe) return false;
    if (this.open && q.door) { const n = this.place.zones[this.zi + 1]; if (ok(q.door) || ok([n.x0, n.z0, n.x1, n.z1])) return true; }
    return false;
  }
  hole(x, z) { for (const h of this.holes || []) if (h.open && Math.hypot(x - h.x, z - h.z) < h.r) return true; return false; }
  /** push a round body out of columns and boxes */
  unstick(o) {
    const q = this.zone;
    for (const [x, z, r] of q.c) { const dx = o.x - x, dz = o.z - z, d = Math.hypot(dx, dz), m = r + o.r; if (d < m) { const k = d > 1e-4 ? m / d : 0; o.x = x + (k ? dx * k : m); o.z = z + dz * k; } }
    for (const [x, z, hx, hz] of q.b) { const dx = o.x - x, dz = o.z - z, px = hx + o.r - Math.abs(dx), pz = hz + o.r - Math.abs(dz); if (px > 0 && pz > 0) { if (px < pz) o.x += Math.sign(dx || 1) * px; else o.z += Math.sign(dz || 1) * pz; } }
    if (this.goal) for (const t of this.goal.things) { if (t.done && t.full) continue; const dx = o.x - t.x, dz = o.z - t.z, d = Math.hypot(dx, dz), m = t.r + o.r; if (d < m) { const k = d > 1e-4 ? m / d : 0; o.x = t.x + (k ? dx * k : m); o.z = t.z + dz * k; } }
  }
  move(o, dx, dz, foe = false) {
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.3));
    for (let i = 0; i < n; i++) {
      const ox = o.x, oz = o.z;
      if (this.walkable(o.x + dx / n, o.z, o.r, foe)) o.x += dx / n; if (this.walkable(o.x, o.z + dz / n, o.r, foe)) o.z += dz / n;
      this.unstick(o); if (!this.walkable(o.x, o.z, o.r, foe)) { o.x = ox; o.z = oz; }
    }
  }
  solid(x, z, r = 0) { const q = this.zone; for (const c of q.c) if (Math.hypot(x - c[0], z - c[1]) < c[2] + r) return true; for (const b of q.b) if (Math.abs(x - b[0]) < b[2] + r && Math.abs(z - b[1]) < b[3] + r) return true; return !this.walkable(x, z, 0) && !this.hole(x, z) && !this.wet(z); }

  // ------------------------------------------------------------------ one step
  step(input = NO_INPUT) {
    const p = this.p; if (this.over) return; this.t += DT;
    if (p.down > 0) return this.fallen(input);
    const slow = this.slow > 0 ? 0.34 : 1; this.slow = Math.max(0, this.slow - DT); const dt = DT * slow; this.dtE = dt;
    this.player(input, DT);
    this.waves(DT);
    for (const f of this.foes) f.boss ? bossStep(this, f, dt) : foeStep(this, f, dt);
    this.crowd();
    this.fly(DT, dt); this.warn(dt); this.things(dt);
    if (this.foes.some((f) => f.dead)) this.foes = this.foes.filter((f) => !f.dead);
    if (this.born.length) { if (!this.done) for (const b of this.born) spawnFoe(this, b.kind, b.x, b.z, -0.35, true); this.born = []; }   // after every blow of this step has landed
  }

  player(i, dt) {
    const p = this.p, was = p.press;
    for (const k of ['shotT', 'dodgeCd', 'castT', 'castGap', 'hitT', 'firing', 'slowT']) p[k] = Math.max(0, p[k] - dt);
    if (p.blessT > 0 && (p.blessT -= dt) <= 0) { p.bless = null; p.blessT = 0; }
    /* a press that comes a breath too early still counts */ p.wantD = i.dodge ? 0.16 : Math.max(0, (p.wantD || 0) - dt); if (i.cast >= 0) { p.wantC = 0.2; p.wantK = i.cast; } else p.wantC = Math.max(0, (p.wantC || 0) - dt); const cast = p.wantC > 0 ? p.wantK : -1;
    let mx = i.mx || 0, mz = i.mz || 0; const l = Math.hypot(mx, mz); if (l > 1) { mx /= l; mz /= l; } p.moving = Math.min(1, l);
    if (p.wantD > 0 && p.dodgeT <= 0 && p.dodgeCd <= 0) { const m = l > 0.2 ? Math.hypot(mx, mz) : 0; p.dx = m ? mx / m : -Math.sin(p.aim); p.dz = m ? mz / m : -Math.cos(p.aim); p.dodgeT = DODGE.time; p.dodgeCd = this.dodgeCd + DODGE.time; p.sharp = false; p.wantD = 0; this.emit('dodge', { x: p.x, z: p.z, a: face(p.dx, p.dz) }); }
    if (p.dodgeT > 0) { const k = p.dodgeT / DODGE.time; p.dodgeT -= dt; const v = (DODGE.dist / DODGE.time) * (0.55 + 0.9 * k); this.move(p, p.dx * v * dt, p.dz * v * dt); p.vx = p.dx * v; p.vz = p.dz * v; }
    else { const v = (p.firing > 0 ? 4.3 : 5.5) * (p.castT > 0 ? 0.35 : 1) * (p.slowT > 0 ? 0.55 : 1); p.vx += (mx * v - p.vx) * Math.min(1, dt * 16); p.vz += (mz * v - p.vz) * Math.min(1, dt * 16); this.move(p, p.vx * dt, p.vz * dt); }
    // aim: the finger's direction, bent toward a target; without a direction, the nearest one
    const want = this.target(i.aim), firing = i.fire && p.jam <= 0 && p.dodgeT <= 0; this.aimed = want;
    if (want && (i.fire || cast >= 0)) p.aim = face(want.x - p.x, want.z - p.z); else if (i.aim != null) p.aim = i.aim; else if (l > 0.15 && p.firing <= 0) p.aim = face(mx, mz);
    if (p.firing > 0 || i.fire || i.aim != null) p.a = turn(p.a, p.aim, dt * 16); else if (l > 0.15) p.a = turn(p.a, face(mx, mz), dt * 12);
    if (i.swap && p.dodgeT <= 0) { p.slot = 1 - p.slot; p.shotT = Math.max(p.shotT, 0.18); this.emit('swap', { arm: this.arms[p.slot] }); }
    // the gauge
    p.since += dt;
    if (p.jam > 0) { p.jam -= dt; p.press = Math.max(0, p.press - (P.max / P.jam) * dt); if (p.jam <= 0) { p.jam = 0; this.emit('unjam'); } }
    else if (p.press < P.rest) p.press = Math.min(P.rest, p.press + P.rise * dt); else if (p.since > P.hold) p.press = Math.max(P.rest, p.press - P.fall * dt);
    if (cast >= 0 && p.castGap <= 0 && p.dodgeT <= 0) { p.wantC = 0; this.cast(cast); }
    else if (firing && p.shotT <= 0 && p.castT <= 0) this.shoot();
    if (was < this.red && p.press >= this.red) this.emit('red');
  }

  /** the best target near a direction (or near you when aim is null) */
  target(aim, reach = 17) {
    const p = this.p; let best = null, bs = 1e9;
    for (const f of [...this.foes, ...this.props]) {
      if (f.hidden || f.charm > 0 || (f.t < 0 === false && f.kind === 'bricco')) continue; const prop = !f.max; const d = dist(p, f); if (d > reach) continue;
      let s = d + (f.goal ? 2 : prop ? (aim == null ? 1e4 : 3) : 0);
      if (aim != null) { const off = Math.abs(wrap(face(f.x - p.x, f.z - p.z) - aim)), cone = (0.16 + 0.3 * this.assist) + f.r / Math.max(d, 1); if (off > cone) continue; s = d * 0.35 + off * 14 + (prop && !f.goal ? 1.5 : 0); }
      if (s < bs) { bs = s; best = f; }
    }
    return bs >= 1e4 ? null : best;
  }

  shoot() {
    const p = this.p, id = this.arms[p.slot], w = WEAPONS[id], lv = this.up[id] || 0, red = p.press >= this.red, b = p.bless;
    p.shotT = 1 / w.rate; p.firing = 0.4; p.since = 0;
    const dmg = w.dmg * (1 + lv * UP_DMG) * (red ? 1 + P.redBonus : 1) * (b ? BLESS.dmg : 1), n = w.n + (lv >= 3 && w.n > 1 ? 2 : 0);
    for (let k = 0; k < n; k++) {
      const a = p.aim + (n > 1 ? ((k + 0.5) / n - 0.5) * w.spread * 2 + this.rng.range(-0.04, 0.04) : this.rng.range(-w.spread, w.spread));
      this.shots.push({ id: this.id++, arm: id, x: p.x + Math.sin(a) * 0.7, z: p.z + Math.cos(a) * 0.7, a, v: w.speed, left: w.range, r: w.r, dmg, bless: b, red, push: w.push || 0, blast: w.blast ? w.blast * (lv >= 3 ? 1.25 : 1) : 0, pierce: (w.pierce || 0) + (b === 'pierce' ? 2 : 0) + (lv >= 3 && n === 1 ? 1 : 0), hit: new Set() });
    }
    p.press += w.heat * (b ? BLESS.heat : 1) * (red ? P.redHeat : 1); if (this.safeGauge) p.press = Math.min(p.press, P.max - 4); this.emit('shot', { arm: id, x: p.x, z: p.z, a: p.aim, red, bless: b, kick: w.kick });
    if (p.press >= P.max) { p.press = P.max; p.jam = P.jam; this.stats.jams++; this.hurt(P.jamHurt, 'caldaia', true); this.emit('jam', { x: p.x, z: p.z }); }
  }

  cast(k) {
    const p = this.p, id = this.spells[k], s = SPELLS[id]; if (!s) return;
    if (p.press < P.min || p.jam > 0) { this.emit('weak'); p.castGap = 0.3; return; }
    const lv = this.up[id] || 0, f = p.press / P.max, prodigy = p.press >= this.red, pow = (0.45 + 0.95 * f) * (prodigy ? 1.3 : 1) * (1 + lv * UP_DMG), a = p.aim;
    this.stats.casts++; if (prodigy) this.stats.prodigies++;
    p.press = 0; p.castT = 0.3; p.castGap = 0.45; p.since = 0; p.a = a;
    p.bless = s.bless; p.blessT = p.blessMax = BLESS.base + BLESS.perPower * f + (prodigy ? 1.5 : 0) + (lv >= 3 ? 1.5 : 0);
    this.emit('cast', { spell: id, x: p.x, z: p.z, a, pow, prodigy }); goalCast(this, prodigy);
    const near = this.foes.filter((q) => !q.hidden).map((q) => ({ q, d: dist(p, q) - q.r, off: Math.abs(wrap(face(q.x - p.x, q.z - p.z) - a)) })).sort((u, v) => u.d - v.d);
    if (id === 'brace') { for (const o of near) if (o.d < s.reach && (o.off < s.cone + (prodigy ? 0.25 : 0) || o.d < 0.8)) { this.strike(o.q, s.dmg * pow, { magic: true, push: 5 }); this.afflict(o.q, 'burn', pow); } this.breakProps((q) => dist(p, q) < s.reach && Math.abs(wrap(face(q.x - p.x, q.z - p.z) - a)) < s.cone, s.dmg * pow); }
    if (id === 'gelo') { for (const o of near) if (o.d < s.reach * (prodigy ? 1.25 : 1)) { this.strike(o.q, s.dmg * pow, { magic: true }); this.freeze(o.q, s.time * pow); } this.orbs = this.orbs.filter((o) => dist(p, o) > s.reach); this.puddles = this.puddles.filter((o) => dist(p, o) > s.reach); }
    if (id === 'cuore') { const h = Math.min(p.cap - p.hp, s.heal * pow * this.diff.heal); p.hp += h; this.emit('heal', { n: h }); }
    if (id === 'sguardo') { let n = prodigy ? 3 : 1; for (const o of near.sort((u, v) => u.off * 6 + u.d - v.off * 6 - v.d)) { if (!n || o.d > s.reach || o.off > 0.9) continue; n--; this.strike(o.q, s.dmg * pow * (o.q.boss ? 3.4 : 1), { magic: true }); if (o.q.dead) continue; if (!o.q.boss) { this.cancel(o.q); o.q.charm = s.time * pow; o.q.state = 'hunt'; o.q.cd = 0.1; this.emit('charm', { id: o.q.id }); } else this.afflict(o.q, 'doubt', pow); } }
    if (id === 'fulmine') { let from = p, left = s.jumps + (prodigy ? 3 : 0) + (lv >= 3 ? 1 : 0), dmg = s.dmg * pow; const seen = new Set(), path = []; let cur = near.filter((o) => o.d < s.reach && o.off < 1).sort((u, v) => u.off * 5 + u.d - v.off * 5 - v.d)[0]?.q; while (cur && left--) { path.push([from.x, from.z, cur.x, cur.z]); seen.add(cur); this.strike(cur, dmg, { magic: true }); this.stagger(cur, 0.35); dmg *= 0.86; from = cur; cur = this.foes.filter((q) => !q.dead && !q.hidden && !seen.has(q) && dist(q, from) < s.hop).sort((u, v) => dist(u, from) - dist(v, from))[0]; } this.emit('arc', { path, big: true }); }
    if (id === 'catena') { const t = near.filter((o) => o.off < 0.9 && o.d < s.reach)[0]?.q, cx = t ? t.x : p.x + Math.sin(a) * 5, cz = t ? t.z : p.z + Math.cos(a) * 5; this.emit('well', { x: cx, z: cz, r: s.radius }); for (const q of this.foes) { const d = Math.hypot(q.x - cx, q.z - cz); if (q.hidden || d > s.radius * (prodigy ? 1.3 : 1)) continue; this.strike(q, s.dmg * pow, { magic: true }); if (!q.boss && !q.dead) { this.cancel(q); q.pull = { x: cx, z: cz, t: 0.35 }; q.stun = Math.max(q.stun, s.time * pow * (q.kind === 'corazziere' ? 0.6 : 1)); } } }
  }

  // ------------------------------------------------------------------ hurting
  strike(f, dmg, o = {}) {
    if (f.dead || f.hidden) return 0; if (!f.max) { this.hitProp(f, dmg); return dmg; }
    if (f.safe) { this.emit('ping', { x: f.x, z: f.z, y: 1.2 }); return 0; }
    const e = f.boss ? null : ENEMIES[f.kind]; let block = false;
    if (e?.shield && !o.magic && !(f.stun > 0) && f.state !== 'rest' && f.charm <= 0 && o.from != null && Math.abs(wrap(o.from + Math.PI - f.a)) < 1.0) { dmg *= e.shield; block = true; }
    const back = !!e?.back && o.from != null && Math.abs(wrap(o.from - f.a)) < 0.95; if (back) dmg *= e.back; if (f.warded > 0) dmg *= 0.3; if (f.open) dmg *= f.open; if (f.frozen > 0) dmg *= 1.25;
    f.hp -= dmg; f.hitT = 0.14; this.emit('hit', { id: f.id, x: f.x, z: f.z, dmg, block, warded: f.warded > 0, magic: !!o.magic, boss: !!f.boss, a: o.from ?? 0, crit: !!f.open || back });
    if (o.push && !f.boss && !block) { const a = o.from ?? face(f.x - this.p.x, f.z - this.p.z), k = o.push / (f.r > 0.6 ? 3 : 1); f.kx = Math.sin(a) * k; f.kz = Math.cos(a) * k; }
    if (f.hp <= 0) this.kill(f); return dmg;
  }
  /** spent: it went off by itself, so nothing more comes of it */
  kill(f, spent = false) {
    if (f.boss) { f.hp = 0; f.dead = true; this.tells.length = 0; this.orbs.length = 0; this.puddles.length = 0; for (const q of this.foes) if (q !== f && !q.dead) { q.dead = true; this.emit('die', { id: q.id, kind: q.kind, x: q.x, z: q.z, a: q.a }); } this.gold += BOSSES[f.kind].gold; this.emit('bossdown', { kind: f.kind, x: f.x, z: f.z, a: f.a, id: f.id }); this.clear(); return; }
    f.dead = true; this.cancel(f); this.kills++; const e = ENEMIES[f.kind], g = goalGold(this, f.small || spent ? 0 : e.gold); this.gold += g; this.emit('die', { id: f.id, kind: f.kind, x: f.x, z: f.z, a: f.a, gold: g, frozen: f.frozen > 0, small: !!f.small, spent });
    if (spent) this.emit('boom', { x: f.x, z: f.z, r: e.burst.reach });
    else if (e.burst && !this.done) { const b = e.burst; this.emit('fuse', { x: f.x, z: f.z }); this.tell({ shape: 'circle', x: f.x, z: f.z, reach: b.reach, time: b.time, side: 'player', dmg: b.dmg, gain: 1, look: 'steam', then: (t) => { this.emit('boom', { x: t.x, z: t.z, r: b.reach }); if (inside(t, this.p.x, this.p.z, 0)) this.hurt(b.own, f.kind); this.breakProps((q) => dist(q, t) < b.reach); } }); }
    if (e.split && !f.small && !this.done && !this.wet(f.z)) for (let i = 0; i < e.split; i++) { const a = f.a + Math.PI * (0.5 + i * 2 / e.split), s = { x: f.x + Math.sin(a) * 0.6, z: f.z + Math.cos(a) * 0.6 }, ok = this.walkable(s.x, s.z, 0.4, true) && !this.solid(s.x, s.z, 0.35); this.born.push({ kind: f.kind, x: ok ? s.x : f.x, z: ok ? s.z : f.z }); }
    if (this.rng.next() < (this.choice.lastre === 'copia' ? 0.25 : 0.17) && this.p.hp < this.p.cap * 0.75) this.drops.push({ id: this.id++, x: f.x, z: f.z, t: 0 });
  }
  cancel(f) { if (f.tell) { f.tell.dead = true; f.tell = null; } if (f.more) { for (const t of f.more) t.dead = true; f.more = null; } }
  stagger(f, t) { if (f.boss || f.kind === 'corazziere' || f.dead) return; this.cancel(f); f.stun = Math.max(f.stun, t); f.state = 'hunt'; f.cd = Math.max(f.cd, 0.4); }
  freeze(f, t) { if (f.dead) return; if (f.boss) { f.chill = Math.max(f.chill, t); return; } this.cancel(f); f.frozen = Math.max(f.frozen, t * (f.kind === 'corazziere' ? 0.6 : 1)); f.state = 'hunt'; this.emit('freeze', { id: f.id }); }
  afflict(f, k, pow = 1) {
    if (f.dead || !f.max) return;
    if (k === 'burn') { f.burn = Math.max(f.burn, 3); f.burnD = Math.max(f.burnD || 0, 6 * pow); } if (k === 'doubt') f.doubt = Math.max(f.doubt, 3);
    if (k === 'chill') { f.chill = Math.max(f.chill, 1.6); f.cold = (f.cold || 0) + 1; if (f.cold >= (f.kind === 'corazziere' ? 14 : 7) && !f.boss) { f.cold = 0; this.freeze(f, 1.3); } }
  }
  bless(s, f, dealt) {
    if (s.bless === 'burn') this.afflict(f, 'burn', 0.9); else if (s.bless === 'chill') this.afflict(f, 'chill'); else if (s.bless === 'doubt') this.afflict(f, 'doubt');
    else if (s.bless === 'leech') { this.leech = (this.leech || 0) + dealt * 0.045 * this.diff.heal; if (this.leech >= 1) { const n = Math.floor(this.leech); this.leech -= n; this.p.hp = Math.min(this.p.cap, this.p.hp + n); } }
    else if (s.bless === 'arc') { const q = this.foes.filter((o) => o !== f && !o.dead && !o.hidden && dist(o, f) < 4.6).sort((a, b) => dist(a, f) - dist(b, f))[0]; if (q) { this.strike(q, s.dmg * 0.45, { magic: true }); this.emit('arc', { path: [[f.x, f.z, q.x, q.z]] }); } }
    else if (s.bless === 'pierce' && !f.boss) { f.stun = Math.max(f.stun, 0.12); }
  }
  /** returns true when it landed */
  hurt(dmg, by, sure = false) {
    const p = this.p; if (p.down > 0 || this.over || this.done) return false;
    if (!sure) {
      if (p.dodgeT > DODGE.time - DODGE.safe) { if (!p.sharp && p.dodgeT > DODGE.time - DODGE.sharp) { p.sharp = true; this.slow = DODGE.slow; p.press = Math.min(P.max - 6, Math.max(p.press, 0) + 18); this.stats.visions++; this.emit('vision', { x: p.x, z: p.z }); } return false; }
      if (p.safe > this.t) return false; dmg *= this.diff.hurt * (1 + this.diff.grow * (this.run.depth || 0)); p.safe = this.t + 0.45; p.hitT = 0.3;
    }
    p.hp -= dmg; this.stats.hurt += dmg; this.emit('ouch', { dmg, by, x: p.x, z: p.z });
    if (p.hp <= 0) { if (sure) { p.hp = 1; return true; } p.hp = 0; p.down = 4; this.emit('down', { by, can: this.refusals > 0 }); }
    return true;
  }
  /** at zero life the prophet may simply refuse */
  fallen(i) {
    const p = this.p; p.down -= DT;
    if (i.no && this.refusals > 0) {
      this.refusals--; this.refused++; p.cap = Math.max(30, Math.round(p.cap * 0.85)); p.hp = Math.round(p.cap * 0.55); p.down = 0; p.safe = this.t + 2; p.press = this.red + 4; p.jam = 0; p.since = 0; this.orbs.length = 0;
      for (const f of this.foes) if (dist(f, p) < 6) { this.strike(f, 40, { magic: true, push: 8 }); this.stagger(f, 1.2); } this.emit('refuse', { x: p.x, z: p.z, left: this.refusals }); return;
    }
    if (p.down <= 0 || this.refusals <= 0 && p.down < 2.2) { p.down = 0.01; this.over = 'dead'; this.emit('dead'); }
  }

  // ------------------------------------------------------------------ things in the air and on the floor
  fly(dt, dtE) {
    const p = this.p;
    for (const s of this.shots) {
      const d = s.v * dt, n = Math.max(1, Math.ceil(d / 0.3)); 
      for (let k = 0; k < n && s.left > 0; k++) {
        s.x += Math.sin(s.a) * d / n; s.z += Math.cos(s.a) * d / n; s.left -= d / n;
        for (const f of this.foes) { if (f.dead || f.hidden || f.charm > 0 || s.hit.has(f.id) || Math.hypot(f.x - s.x, f.z - s.z) > f.r + s.r) continue; s.hit.add(f.id); if (s.blast) { s.left = 0; break; } const got = this.strike(f, s.dmg, { from: s.a, push: s.push }); if (s.bless && got) this.bless(s, f, got); if (s.pierce-- <= 0) { s.left = 0; break; } }
        if (s.left > 0) for (const q of this.props) if (q.t < 0 && Math.hypot(q.x - s.x, q.z - s.z) < q.r + s.r) { if (!s.blast) this.hitProp(q, s.dmg); s.left = 0; break; }
        if (s.left > 0 && this.solid(s.x, s.z)) { s.left = 0; this.emit('wall', { x: s.x, z: s.z, a: s.a }); }
      }
      if (s.left <= 0 && s.blast) { this.emit('blast', { x: s.x, z: s.z, r: s.blast, bless: s.bless }); for (const f of this.foes) if (!f.hidden && !f.dead && f.charm <= 0 && Math.hypot(f.x - s.x, f.z - s.z) < s.blast + f.r) { const got = this.strike(f, s.dmg, { from: face(f.x - s.x, f.z - s.z), push: 3, magic: true }); if (s.bless && got) this.bless(s, f, got); } this.breakProps((q) => Math.hypot(q.x - s.x, q.z - s.z) < s.blast + (q.goal ? q.r : 0), s.dmg); }
    }
    this.shots = this.shots.filter((s) => s.left > 0);
    for (const o of this.orbs) {
      if (o.wait > 0) { o.wait -= dtE; continue; }
      const goal = o.charm ? this.foes.filter((f) => !f.dead && f.charm <= 0 && !f.hidden).sort((a, b) => dist(a, o) - dist(b, o))[0] : p;
      if (o.home && goal) o.a = turn(o.a, face(goal.x - o.x, goal.z - o.z), o.home * dtE); o.x += Math.sin(o.a) * o.v * dtE; o.z += Math.cos(o.a) * o.v * dtE; o.life -= dtE;
      if (o.charm) { if (goal && dist(o, goal) < goal.r + 0.3) { this.strike(goal, o.dmg * 2.2, { magic: true }); o.life = 0; } }
      else if (dist(o, p) < p.r + o.r) { if (this.hurt(o.dmg, o.by)) o.life = 0; }
      if (this.solid(o.x, o.z) && !o.ghost) { o.life = 0; }
    }
    this.orbs = this.orbs.filter((o) => o.life > 0);
  }
  /** a warning on the floor: the prophecy. When its time comes it strikes. */
  /** the boss walks on: when the wait is over, or earlier if it has something to say first */
  raise() { if (this.boss || !this.zone.boss) return; this.boss = bossStart(this, this.place.boss); this.emit('boss', { kind: this.place.boss }); }
  tell(o) { const t = { id: this.id++, t: 0, side: 'foe', inner: 0, a: 0, wide: 0, ...o }; t.time = o.time * (o.side === 'player' ? 1 : this.diff.tell); this.tells.push(t); return t; }
  warn(dt) {
    for (const t of this.tells) {
      if (t.dead) continue; t.t += dt; if (t.t < t.time) continue; t.dead = true;
      this.emit('strike', { shape: t.shape, x: t.x, z: t.z, a: t.a, reach: t.reach, inner: t.inner, wide: t.wide, look: t.look, by: t.by });
      if (t.side === 'foe') { if (!t.soft && inside(t, this.p.x, this.p.z, this.p.r * 0.6)) { if (this.hurt(t.dmg, t.by) && t.pull) { const a = face(t.x - this.p.x, t.z - this.p.z), d = Math.min(t.pull, dist(t, this.p) - 1.4); this.move(this.p, Math.sin(a) * d, Math.cos(a) * d); this.p.slowT = 0.7; } } for (const f of this.foes) if (f.charm > 0 && inside(t, f.x, f.z, f.r)) this.strike(f, t.dmg, { magic: true }); }
      else for (const f of this.foes) if (f.id !== t.owner && f.charm <= 0 && inside(t, f.x, f.z, f.r)) { this.strike(f, t.dmg * (t.gain || 2.4), { magic: true, push: 4 }); }
      if (t.puddle) this.puddles.push({ id: this.id++, x: t.x, z: t.z, r: t.reach * 0.85, t: t.puddle, max: t.puddle, side: t.side }); t.then?.(t);
    }
    this.tells = this.tells.filter((t) => !t.dead);
  }
  things(dt) {
    const p = this.p; for (const h of this.holes) { h.t -= dt; if (h.t <= 0) { h.open = false; this.emit('mend', { id: h.id, x: h.x, z: h.z }); } } if (this.holes.some((h) => !h.open)) this.holes = this.holes.filter((h) => h.open);
    for (const q of this.puddles) { q.t -= dt; if (q.side === 'foe' && dist(q, p) < q.r) this.hurt(5, 'vapore'); } this.puddles = this.puddles.filter((q) => q.t > 0);
    for (const d of this.drops) { d.t += dt; const m = dist(d, p); if (m < 3.2) { const k = Math.min(1, dt * 7 / Math.max(m, 0.2)); d.x += (p.x - d.x) * k; d.z += (p.z - d.z) * k; } if (m < 0.8) { d.t = 99; p.hp = Math.min(p.cap, p.hp + 9); this.emit('tea', { x: d.x, z: d.z }); } } this.drops = this.drops.filter((d) => d.t < 14);
  }
  hitProp(q, dmg) { if (q.goal) return goalHit(this, q, dmg); if (q.t >= 0) return; q.hp -= dmg; this.emit('ping', { x: q.x, z: q.z, y: 0.9 }); if (q.hp <= 0) this.blow(q); }
  breakProps(fn, dmg = 60) { for (const q of [...this.props]) if (q.t < 0 && fn(q)) q.goal ? goalHit(this, q, dmg) : this.blow(q); }
  /** a kettle on the boil: half a second to step away, then everyone near is scalded */
  blow(q) { q.t = 0; this.emit('fuse', { id: q.id, x: q.x, z: q.z }); this.tell({ shape: 'circle', x: q.x, z: q.z, reach: 3, time: 0.55, side: 'player', dmg: 60, gain: 1, look: 'steam', then: (t) => { q.gone = true; this.props = this.props.filter((o) => o !== q); this.emit('boom', { x: q.x, z: q.z, r: 3, id: q.id }); if (inside(t, this.p.x, this.p.z, 0)) this.hurt(9, 'bricco'); this.breakProps((o) => dist(o, q) < 3); } }); }
  crowd() {
    const L = this.foes; for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const a = L[i], b = L[j]; if (a.hidden || b.hidden) continue; const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 0.01, m = a.r + b.r + 0.12; if (d < m) { const k = (m - d) / d / 2, wa = a.boss ? 0 : b.boss ? 2 : 1, wb = b.boss ? 0 : a.boss ? 2 : 1; this.move(a, -dx * k * wa, -dz * k * wa, true); this.move(b, dx * k * wb, dz * k * wb, true); } }
    const p = this.p; if (p.dodgeT <= 0) for (const f of L) { if (f.hidden || f.dead) continue; const dx = p.x - f.x, dz = p.z - f.z, d = Math.hypot(dx, dz) || 0.01, m = p.r + f.r; if (d < m) this.move(p, dx * (m - d) / d, dz * (m - d) / d); }
  }

  // ------------------------------------------------------------------ rooms
  waves(dt) {
    const z = this.zone;
    if (this.done) { if (this.open && this.zi + 1 < this.place.zones.length) { const n = this.place.zones[this.zi + 1], p = this.p, q = p.z < n.z1 - 1.4; if (q) this.enter(this.zi + 1); } return; }
    if (this.hold) return;
    if (z.boss) { if (!this.boss && (this.waveT -= dt) <= 0) this.raise(); return; }
    if (this.goal) return goalStep(this, dt);
    if (this.foes.length) return; if ((this.waveT -= dt) > 0) return;
    this.wave++; if (this.wave >= z.waves.length) return this.clear();
    this.waveT = 0.8; this.send(z.waves[this.wave]);
  }
  send(list) {
    const wave = list.map(([kind, n], i) => [kind, n - (i === 0 && this.choice.fuochisti === 'libera' ? 1 : 0)]), spots = this.spots(wave.reduce((n, w) => n + w[1], 0)); let k = 0;
    for (const [kind, n] of wave) for (let i = 0; i < n; i++) { const s = spots[k++]; spawnFoe(this, kind, s.x, s.z, k * 0.12); } this.emit('wave', { i: this.wave, n: this.zone.waves.length });
  }
  /** places to appear: far from the player, apart from each other */
  spots(n) {
    const z = this.zone, out = []; for (let i = 0; i < n; i++) { let best = null, bs = -1; for (let k = 0; k < 24; k++) { const s = { x: this.rng.range(z.x0 + 1.4, z.x1 - 1.4), z: this.rng.range(z.z0 + 1.6, z.z1 - 1.6), r: 0.7 }; if (!this.walkable(s.x, s.z, 0.8, true) || this.solid(s.x, s.z, 0.8)) continue; const d = Math.min(7.5, dist(s, this.p)) + Math.min(3, ...out.map((o) => dist(o, s) * 1.2)); if (d > bs) { bs = d; best = s; } } out.push(best || { x: (z.x0 + z.x1) / 2, z: (z.z0 + z.z1) / 2 }); } return out;
  }
  clear() { if (this.done) return; this.done = true; this.open = true; this.p.hp = Math.min(this.p.cap, this.p.hp + this.p.cap * 0.18); this.emit('clear', { i: this.zi, last: this.zi === this.place.zones.length - 1 }); }
}
export { TAU, clamp };
