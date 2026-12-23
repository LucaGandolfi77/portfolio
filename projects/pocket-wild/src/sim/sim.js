// Pocket Wild simulation: fixed step, seeded, no DOM and no three.js.
// `step(dt, input)` advances the world; `events` tells the outside what happened.
import { Rng, clamp, angDiff, turnTo, hash2 } from './rng.js';
import { World, HOME } from './world.js';
import { Drawing } from './draw.js';
import { Base } from './base.js';
import { SP, SPECIES, BLOTS, statsFor, elementFactor } from '../data/species.js';
import { ITEMS, NODES, GEAR, TECH } from '../data/items.js';
import { REGIONS, PLACES, LUMI } from '../data/regions.js';
import { QUESTS } from '../data/quests.js';

export const DT = 1 / 30;
export const DAY = 720; // seconds
export const TEAM = 4;
export const SAVE_V = 1;
const GRAV = 17, SEA = 0;

export const DIFF = {
  favola: { dmg: 0.45, foe: 0.8, limit: 1.5, odds: 0.15, raid: 0.7 },
  normale: { dmg: 1, foe: 1, limit: 1, odds: 0, raid: 1 },
  inverno: { dmg: 1.5, foe: 1.25, limit: 0.8, odds: -0.08, raid: 1.35 }
};

export const xpNext = (l) => Math.round(34 * Math.pow(l, 1.32));

export const newState = (o = {}) => ({
  v: SAVE_V, seed: o.seed || 7, diff: o.diff || 'normale', easyTrace: false, time: DAY * 0.12, uid: 1,
  player: { x: HOME.x + 3, y: 0, z: HOME.z + 17, yaw: Math.PI, hp: 100, food: 100, stam: 100, lvl: 1, xp: 0, pts: 1 },
  inv: { foglio: 3 }, gear: { pennello: 0, ascia: 0 }, tech: {}, crew: [], active: null,
  base: { lamp: 0, hp: 400, blds: [], made: {}, raids: 0, nextRaid: 0 },
  lumi: {}, bosses: {}, nodes: {}, finds: {}, seen: {}, count: {}, flags: {}, quest: 0, colour: 0, rng: 12345
});

export class Sim {
  constructor(state, world) {
    this.S = state || newState();
    this.world = world || new World(this.S.seed);
    this.rng = new Rng(this.S.rng);
    this.events = [];
    this.mobs = [];
    this.shots = [];
    this.zones = [];
    this.loot = [];
    this.gone = new Map();
    for (const [id, n] of Object.entries(this.S.nodes)) if (n.hp <= 0) this.gone.set(+id, n.t);
    const p = this.S.player;
    this.P = { ...p, vy: 0, vx: 0, vz: 0, st: 'free', t: 0, anim: 'idle', combo: 0, comboT: 0, inv: 0, ground: true, mount: null, glide: false, swim: false, run: 0, sinceHit: 9, act: null, target: null, r: 0.36 };
    this.P.y = Math.max(this.ground(p.x, p.z), SEA - 0.6);
    this.draw = null;
    this.spawnT = 0;
    this.mobId = 1;
    this.region = -1;
    this.raid = null;
    this.shake = 0;
    this.base = new Base(this);
    for (const c of this.S.crew) if (c.at === 'base') this.base.enter(c);
    if (this.S.active) this.summon(this.S.active, true);
    this.enterRegion(true);
  }

  // ------------------------------------------------------------ helpers
  emit(t, o = {}) { this.events.push({ t, ...o }); }
  drain() { const e = this.events; this.events = []; return e; }
  get diff() { return DIFF[this.S.diff] || DIFF.normale; }
  get dayT() { return (this.S.time % DAY) / DAY; }
  get day() { return Math.floor(this.S.time / DAY) + 1; }
  get night() { const t = this.dayT; return t > 0.74 || t < 0.03; }
  ground(x, z) { return this.world.sample(x, z); }
  has(cost) { return Object.entries(cost).every(([k, n]) => (this.S.inv[k] || 0) >= n); }
  give(id, n, x, y, z) {
    this.S.inv[id] = Math.min(999, (this.S.inv[id] || 0) + n);
    this.count('got_' + id, n);
    this.emit('item', { id, n, x, y, z });
  }
  take(cost) { for (const [k, n] of Object.entries(cost)) this.S.inv[k] = (this.S.inv[k] || 0) - n; }
  pay(cost) { if (!this.has(cost)) return false; this.take(cost); return true; }
  count(k, n = 1) { this.S.count[k] = (this.S.count[k] || 0) + n; }
  n(k) { return this.S.count[k] || 0; }
  rec(uid) { return this.S.crew.find((c) => c.uid === uid); }
  tech(id) { return !id || !!this.S.tech[id]; }
  get team() { return this.S.crew.filter((c) => c.at === 'team'); }
  get ally() { return this.mobs.find((m) => m.side === 'ally'); }
  lit(ri) { return !!this.S.lumi[REGIONS[ri].id]; }

  addColour(n) { this.S.colour += n; }

  xp(n) {
    const p = this.P;
    p.xp += n;
    while (p.xp >= xpNext(p.lvl) && p.lvl < 40) {
      p.xp -= xpNext(p.lvl);
      p.lvl++; p.pts++;
      p.hp = this.maxHp;
      this.emit('level', { lvl: p.lvl });
    }
  }
  get maxHp() { return 100 + 9 * (this.P.lvl - 1) + 15 * (this.S.gear.cappotto || 0); }
  get brush() { return (11 + 1.5 * (this.P.lvl - 1)) * [1, 1.35, 1.8, 2.4, 3.1][this.S.gear.pennello || 0]; }

  xpCrew(c, n) {
    c.xp += n;
    const cap = this.P.lvl + 4;
    while (c.lvl < cap && c.xp >= xpNext(c.lvl) * 0.8) {
      c.xp -= xpNext(c.lvl) * 0.8;
      c.lvl++;
      const st = this.crewStats(c);
      c.hp = st.hp;
      const m = this.mobs.find((q) => q.rec === c);
      if (m) { m.max = st.hp; m.hp = st.hp; m.atk = st.atk; m.def = st.def; }
      this.emit('crewlevel', { uid: c.uid, lvl: c.lvl });
    }
    if (c.lvl >= cap) c.xp = Math.min(c.xp, xpNext(c.lvl) * 0.8 - 1);
  }
  crewStats(c) { const s = statsFor(SP[c.sp], c.lvl), k = c.alpha ? 1.25 : 1; return { hp: Math.round(s.hp * k), atk: s.atk * k, def: s.def * k }; }

  // ------------------------------------------------------------ mobs
  mob(o) {
    const d = o.npc ? NPC : o.blot ? BLOTS[o.sp] : o.sp === 'silenzio' ? SILENZIO : SP[o.sp];
    const lvl = o.lvl || 1;
    const s = o.blot ? { hp: d.hp * (1 + 0.13 * (lvl - 1)), atk: d.atk * (1 + 0.085 * (lvl - 1)), def: d.def } : statsFor(d, lvl);
    const m = {
      id: this.mobId++, d, el: d.el || null, r: (d.r || 0.5) * (o.scale || 1), scale: 1, yaw: this.rng.range(0, 6.28), st: 'idle', t: 0, wait: 0, cd: 1.5, skillCd: 3, anim: 'idle', speed: 0, vy: 0, side: 'wild', stained: false,
      target: null, hx: o.x, hz: o.z, flash: 0, calm: 0, hover: d.hover || 0, reach: (d.reach || 1.3) * (o.scale || 1), ...o, max: s.hp, hp: s.hp, atk: s.atk, def: s.def
    };
    m.y = this.groundFor(m);
    this.mobs.push(m);
    return m;
  }

  groundFor(m) { return Math.max(this.ground(m.x, m.z), m.d.water ? SEA - 0.25 : m.hover ? SEA : SEA - m.d.h * 0.45); }

  summon(uid, quiet) {
    const c = this.rec(uid);
    if (!c || c.at !== 'team' || c.hp <= 0) return false;
    this.recall();
    const p = this.P, st = this.crewStats(c);
    const m = this.mob({ sp: c.sp, lvl: c.lvl, side: 'ally', rec: c, uid, x: p.x + Math.sin(p.yaw + 1.2) * 1.6, z: p.z + Math.cos(p.yaw + 1.2) * 1.6, scale: c.alpha ? 1.2 : 1 });
    Object.assign(m, { max: st.hp, hp: Math.min(c.hp, st.hp), atk: st.atk, def: st.def, yaw: p.yaw, skillCd: 1 });
    this.S.active = uid;
    if (!quiet) this.emit('summon', { x: m.x, y: m.y, z: m.z, sp: c.sp });
    return true;
  }
  recall() {
    const a = this.ally;
    if (!a) return;
    if (this.P.mount === a) this.dismount();
    a.rec.hp = Math.max(0, a.hp);
    this.mobs.splice(this.mobs.indexOf(a), 1);
    this.S.active = null;
  }

  spawnWild() {
    const p = this.P, w = this.world;
    const wild = this.mobs.filter((m) => m.side === 'wild' && !m.boss);
    for (const m of wild) if (!m.first && Math.hypot(m.x - p.x, m.z - p.z) > 105 && m.st !== 'chase') this.kill(m);
    if (wild.length >= 13) return;
    const a = this.rng.range(0, 6.283), d = this.rng.range(48, 82), x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d;
    if (Math.hypot(x - HOME.x, z - HOME.z) < 40) return;
    const y = w.sample(x, z), ri = w.regionAt(x, z), reg = REGIONS[ri];
    for (const pl of Object.values(PLACES)) if (pl.arena && Math.hypot(pl.x - x, pl.z - z) < pl.flat + 6) return;
    if (ri === 5 && !this.S.flags.bianco) return;
    const lit = this.lit(ri);
    const lvl = () => clamp(this.rng.int(reg.lvl[0], reg.lvl[1]) + (this.night ? 1 : 0), 1, 40);
    const blotP = lit ? (this.night ? 0.3 : 0.06) : ri === 5 ? 0.75 : this.night ? 0.42 : 0.24;
    if (y > 0.3 && this.rng.chance(ri === 0 && this.S.quest < 5 ? 0 : blotP)) {
      const n = this.rng.int(1, ri < 1 ? 2 : 3);
      for (let i = 0; i < n; i++) this.mob({ sp: this.rng.chance(0.65) ? 'macchia' : 'strappo', blot: true, stained: true, lvl: Math.max(1, lvl() - 1), x: x + i * 1.6, z: z + i, el: null });
      return;
    }
    const pool = SPECIES.filter((s) => !s.legend && (ri === 5 ? ['carboncino', 'carta'].includes(s.region) : s.region === reg.id) && (s.water ? y < -0.7 : y > 0.4));
    if (!pool.length) return;
    let s = this.rng.pick(pool);
    if (s.id === 'forbicervo' && this.rng.chance(0.4)) s = this.rng.pick(pool);
    const herd = s.temper === 'bold' ? 1 : this.rng.int(1, 3);
    for (let i = 0; i < herd; i++) {
      const stained = this.rng.chance(lit ? (this.night ? 0.3 : 0.08) : s.temper === 'bold' ? 0.75 : 0.4);
      this.mob({ sp: s.id, lvl: lvl(), stained, x: x + this.rng.range(-3, 3), z: z + this.rng.range(-3, 3) });
    }
  }

  /** Characters that must be there: the first friend, and Mira once the lamp is strong. */
  cast() {
    const S = this.S;
    if (S.base.lamp && !this.n('friends') && !this.mobs.some((m) => m.first)) {
      const x = HOME.x + 9, z = HOME.z + 15, m = this.mob({ sp: 'truciolo', lvl: 1, x, z, first: true });
      m.d = { ...m.d, temper: 'calm' };
      if (!S.inv.foglio) this.give('foglio', 1);
      if (!S.inv.bacca) this.give('bacca', 3);
    }
    if (S.base.lamp >= 2 && !this.mobs.some((m) => m.side === 'npc')) this.mob({ sp: 'mira', npc: 'mira', side: 'npc', x: HOME.x + 1.9, z: HOME.z + 1.9, yaw: 0.8 });
  }

  kill(m) { const i = this.mobs.indexOf(m); if (i >= 0) this.mobs.splice(i, 1); }

  hostile(m) { return (m.side === 'wild' || m.side === 'raid') && m.stained && m.st !== 'dazed'; }

  nearestFoe(x, z, r, f) {
    let b = null, bd = r;
    for (const m of this.mobs) if (this.hostile(m) && (!f || f(m))) { const d = Math.hypot(m.x - x, m.z - z) - m.r; if (d < bd) { bd = d; b = m; } }
    return b;
  }

  hurtMob(m, base, el, by) {
    if (m.st === 'dazed' || m.gone) return 0;
    const f = elementFactor(el, m.el), dmg = Math.max(1, base * f * (30 / (30 + m.def)) * this.rng.range(0.9, 1.1));
    m.hp -= dmg;
    m.flash = 0.16;
    this.emit('hit', { x: m.x, y: m.y + m.d.h * (m.scale || 1) * 0.6, z: m.z, n: Math.round(dmg), el, f, id: m.id, foe: this.hostile(m), side: m.side });
    if (m.side === 'ally' || m.side === 'crew') {
      if (m.hp <= 0) this.faintAlly(m);
      return dmg;
    }
    if (!m.stained) { // startled, never punished for being gentle
      m.calm = 0;
      if (m.d.temper === 'bold') { m.stained = true; m.target = by === 'player' ? 'player' : m.target; } else { m.st = 'flee'; m.t = 6; m.hp = Math.max(m.hp, m.max * 0.35); }
    }
    if (m.hp <= 0) this.wash(m);
    else {
      if (!m.boss && m.st !== 'strike' && dmg > m.max * 0.07) { m.st = 'hurt'; m.t = 0.35; m.anim = 'hit'; }
      if (by) { m.target = by; if (m.st === 'idle' || m.st === 'wander' || m.st === 'sleep' || m.st === 'graze') { m.st = 'chase'; m.t = 0; } }
    }
    return dmg;
  }

  /** The stain is gone. Blots vanish; creatures stand there blinking, free at last. */
  wash(m) {
    m.hp = 0;
    const xp = (6 + m.lvl * 4) * (m.boss ? 12 : m.blot ? 0.8 : 1);
    this.xp(xp);
    const a = this.ally;
    if (a) this.xpCrew(a.rec, xp * 0.9);
    this.count(m.blot ? 'blots' : 'washed');
    if (m.blot) {
      m.gone = true;
      this.emit('pop', { x: m.x, y: m.y + 0.5, z: m.z, big: m.sp === 'gommone' });
      if (this.rng.chance(0.5)) this.drop('colore', 1, m.x, m.z);
      if (this.raid) this.raid.killed++;
      this.kill(m);
      return;
    }
    if (m.sp === 'silenzio') { m.stained = false; m.st = 'dazed'; m.t = 1e9; m.anim = 'dazed'; this.emit('washed', { x: m.x, y: m.y, z: m.z, id: m.id, boss: true }); this.emit('scene', { id: 'silenzio' }); return; }
    m.stained = false;
    m.st = 'dazed';
    m.anim = 'dazed';
    m.t = m.boss ? 1e9 : 15;
    m.target = null;
    this.emit('washed', { x: m.x, y: m.y + m.d.h * 0.5, z: m.z, id: m.id, sp: m.sp, boss: !!m.boss });
    if (m.boss) {
      this.S.bosses[REGIONS[m.region].id] = 1;
      this.count('bosses');
      this.addColour(20);
      this.zones.length = 0;
      for (const q of [...this.mobs]) if (q.summoned) { this.emit('pop', { x: q.x, y: q.y + 0.5, z: q.z }); this.kill(q); }
    }
  }

  faintAlly(m) {
    m.hp = 0;
    if (m.side === 'crew') { this.base.faint(m); return; }
    this.emit('faintally', { sp: m.sp, x: m.x, y: m.y, z: m.z, uid: m.uid });
    m.rec.hp = 0;
    m.rec.mood = Math.max(0, m.rec.mood - 12);
    if (this.P.mount === m) this.dismount();
    this.kill(m);
    this.S.active = null;
    const next = this.team.find((c) => c.hp > 0);
    if (next) this.summon(next.uid);
  }

  hurtPlayer(base, from, el) {
    const p = this.P;
    if (p.st === 'dodge' && p.inv > 0 && !p.perf) { p.perf = true; p.edge = 3; p.stam = Math.min(100, p.stam + 18); this.count('perfect'); this.emit('perfect', { x: p.x, y: p.y + 1, z: p.z }); }
    if (p.inv > 0 || p.st === 'faint' || this.draw?.phase === 'hold') return;
    const coat = this.S.gear.cappotto || 0;
    const dmg = base * this.diff.dmg * (30 / (30 + 6 + coat * 9 + p.lvl * 0.6)) * this.rng.range(0.9, 1.1);
    p.hp -= dmg;
    p.sinceHit = 0;
    p.inv = 0.5;
    this.shake = Math.min(1, this.shake + 0.35);
    this.emit('ouch', { n: Math.round(dmg), x: p.x, y: p.y + 1, z: p.z });
    if (this.draw && this.draw.phase === 'trace') this.draw.left -= 1.2;
    if (p.hp <= 0) this.faint();
    else if (!p.mount && p.st !== 'dodge' && !this.draw) { p.st = 'hit'; p.t = 0.3; p.anim = 'hit'; if (from) { const a = Math.atan2(p.x - from.x, p.z - from.z); p.vx = Math.sin(a) * 4; p.vz = Math.cos(a) * 4; } }
  }

  faint() {
    const p = this.P;
    this.dismount();
    if (this.draw) this.endDraw('lost', true);
    p.hp = 0; p.st = 'faint'; p.t = 2.6; p.dur = 0; p.anim = 'faint';
    this.count('faints');
    this.emit('faint', {});
  }
  wake() {
    const p = this.P, lost = {};
    for (const k of ['legno', 'pietra', 'fibra', 'bacca', 'argilla', 'rame', 'carbone']) { const n = Math.floor((this.S.inv[k] || 0) * 0.2); if (n) { lost[k] = n; this.S.inv[k] -= n; } }
    if (Object.keys(lost).length) this.S.bag = { x: p.x, z: p.z, items: lost };
    const l = this.nearestLume(p.x, p.z);
    p.x = l.x + 2; p.z = l.z + 3;
    p.y = this.ground(p.x, p.z); p.hp = this.maxHp * 0.6; p.st = 'free'; p.vy = 0; p.food = Math.max(p.food, 40); p.inv = 3;
    for (const m of [...this.mobs]) if (m.side === 'wild') { if (m.boss) this.kill(m); else if (m.target) { m.target = null; m.st = 'idle'; } }
    const a = this.ally;
    if (a) { a.x = p.x + 1.5; a.z = p.z; }
    this.emit('wake', { bag: !!this.S.bag });
  }
  nearestLume(x, z) {
    let b = { x: HOME.x, z: HOME.z, id: 'casa' }, bd = Math.hypot(HOME.x - x, HOME.z - z);
    for (const l of LUMI) if (this.S.lumi[l.id]) { const d = Math.hypot(l.x - x, l.z - z); if (d < bd) { bd = d; b = l; } }
    return b;
  }

  drop(id, n, x, z) { this.loot.push({ id, n, x: x + this.rng.range(-0.6, 0.6), z: z + this.rng.range(-0.6, 0.6), t: 0, key: this.mobId++ }); }

  // ------------------------------------------------------------ player
  /** What the action button would do right now. */
  context() {
    const p = this.P;
    if (p.st === 'faint' || this.draw) return null;
    if (p.mount) return { kind: 'dismount' };
    let best = null, bd = 9;
    const offer = (kind, d, o) => { if (d < bd) { bd = d; best = { kind, ...o }; } };
    for (const m of this.mobs) {
      if (m.side !== 'wild' && m.side !== 'ally' && m.side !== 'crew' && m.side !== 'npc') continue;
      const d = Math.hypot(m.x - p.x, m.z - p.z) - m.r;
      if (m.side === 'npc') { if (d < 2.4) offer('talk', d - 2, { m }); } else if (m.side === 'wild' && !m.blot) {
        if (m.st === 'dazed' && d < 6) offer('draw', d - 6, { m });
        else if (!m.stained && m.calm >= 1 && d < 4) offer('draw', d - 4, { m });
        else if (!m.stained && d < 3.2 && (this.S.inv[m.d.diet] || 0) > 0) offer('feed', d - 1, { m });
      } else if (m.side === 'ally' && d < 1.5 && !this.boss && !this.nearestFoe(p.x, p.z, 9)) {
        const ride = m.d.ride && this.S.gear[{ ground: 'sella', swim: 'sellaacqua', fly: 'imbraco' }[m.d.ride.type]];
        offer(ride ? 'ride' : 'pet', d + 0.6, { m });
      } else if (m.side === 'crew' && d < 1.3 && !this.raid) offer('pet', d + 0.7, { m });
    }
    for (const f of this.world.finds) if (!this.S.finds[f.id]) {
      const d = Math.hypot(f.x - p.x, f.z - p.z);
      if (d < 2.2 && (!f.buried || this.sees('dig'))) offer(f.kind === 'pagina' ? 'page' : 'chest', d - 1, { f, need: f.lock && !this.sees('unlock') ? 'unlock' : null });
    }
    if (this.S.bag) { const d = Math.hypot(this.S.bag.x - p.x, this.S.bag.z - p.z); if (d < 2.4) offer('bag', d - 1, {}); }
    for (const l of LUMI) {
      const d = Math.hypot(l.x - p.x, l.z - p.z);
      if (d < 3) offer(this.S.lumi[l.id] ? 'travel' : 'lume', d - 1, { l, need: !this.S.lumi[l.id] && !this.S.bosses[l.id] && l.id !== 'bianco' ? 'boss' : null });
    }
    const b = this.base.useAt(p.x, p.z);
    if (b && !(this.raid && this.nearestFoe(p.x, p.z, 7))) offer(b.kind, b.d, b);
    const door = PLACES.arena_bianco;
    if (this.S.flags.fine && Math.hypot(door.x - p.x, door.z - 14 - p.z) < 3) offer('door', 0, {});
    return best;
  }

  sees(field) { return this.team.some((c) => SP[c.sp].field === field); }

  nodeNear(r = 2.5) {
    const p = this.P;
    let b = null, bs = 9;
    this.world.near(p.x, p.z, r + 1, (o, d) => {
      if (o.type === undefined || this.gone.has(o.id)) return;
      const dd = d - (o.r || 0) * (o.s || 1), a = Math.abs(angDiff(p.yaw, Math.atan2(o.x - p.x, o.z - p.z))), s = dd + a * 0.55;
      if (dd < r - 0.8 && s < bs) { bs = s; b = o; }
    });
    return b;
  }

  dismount() {
    const p = this.P, m = p.mount;
    if (!m) return;
    p.mount = null;
    p.y = m.y; p.vy = 0;
    p.x += Math.cos(p.yaw) * 1.1; p.z -= Math.sin(p.yaw) * 1.1;
    m.ridden = false;
    m.y = m.air ? m.y : this.groundFor(m);
    this.emit('dismount', {});
  }

  step(dt, input = {}) {
    const S = this.S, p = this.P;
    this.shake = Math.max(0, this.shake - dt * 2.4);
    const slow = this.draw ? 0.22 : 1, wdt = dt * slow;
    if (!S.flags.stopclock) S.time += wdt;
    if (this.draw) this.stepDraw(dt, input);
    else this.stepPlayer(dt, input);
    for (const m of [...this.mobs]) { if (m.side === 'crew') continue; this.stepMob(m, wdt); }
    this.base.step(wdt);
    this.stepShots(wdt);
    this.stepZones(wdt);
    this.stepLoot(wdt);
    this.spawnT -= wdt;
    if (this.spawnT <= 0) { this.spawnT = 0.7; this.cast(); this.spawnWild(); this.enterRegion(); this.checkBoss(); this.regrow(); }
    this.needs(wdt);
    this.stepQuest(wdt);
    if (this.draw) return;
    S.rng = this.rng.s;
  }

  needs(dt) {
    const p = this.P;
    p.sinceHit += dt;
    p.food = Math.max(0, p.food - dt * 100 / 1100);
    if (p.food > 15 && p.sinceHit > 6 && p.hp > 0) p.hp = Math.min(this.maxHp, p.hp + dt * 2.2);
    if (!p.glide && !p.swim && p.st !== 'dodge') p.stam = Math.min(100, p.stam + dt * (p.food > 0 ? 26 : 12));
    this.cold = 0;
    if (this.region === 5 && !this.lit(5) && p.st !== 'faint') {
      const need = 2 - (S_coat(this)) - (this.ally && this.ally.el === 'brace' ? 1 : 0);
      this.cold = Math.max(0, need);
      if (need > 0) { p.hp -= dt * need * 1.6; p.sinceHit = Math.min(p.sinceHit, 3); if (p.hp <= 0) this.faint(); }
    }
    for (const c of this.S.crew) if (c.at === 'team') {
      const st = this.crewStats(c);
      const live = this.ally?.rec === c;
      if (live) { if (p.sinceHit > 6 && !this.ally.target) this.ally.hp = Math.min(this.ally.max, this.ally.hp + dt * this.ally.max * 0.02); c.hp = this.ally.hp; } else c.hp = Math.min(st.hp, c.hp + dt * st.hp * (c.hp <= 0 ? 0.012 : 0.02));
      c.food = Math.max(0, c.food - dt * 0.03);
    }
  }

  stepPlayer(dt, I) {
    if (this.P.edge > 0) this.P.edge -= dt;
    const p = this.P, S = this.S, w = this.world;
    p.inv = Math.max(0, p.inv - dt);
    p.comboT -= dt;
    if (p.st === 'faint') { p.t -= dt; if (p.t <= 0) this.wake(); return; }
    const mag = Math.min(1, Math.hypot(I.mx || 0, I.mz || 0)), dir = Math.atan2(I.mx || 0, I.mz || 0);
    if (p.mount) { this.stepRide(dt, I, mag, dir); return; }
    const groundY = w.sample(p.x, p.z) + this.base.floorAt(p.x, p.z), depth = SEA - groundY;
    p.swim = depth > 1.0 && p.y < SEA - 0.55;
    let sp = 0;
    if (p.st === 'free') {
      if (I.attack) this.attack();
      else if (I.throw) this.throwJar();
      else if (I.dodge && p.stam >= 18 && !p.swim) { p.st = 'dodge'; p.perf = false; p.t = 0.45; p.stam -= 18; p.inv = 0.42; if (mag > 0.1) p.yaw = dir; p.anim = 'dodge'; this.emit('dodge', { x: p.x, y: p.y, z: p.z }); }
      else if (I.act) this.act();
      else if (I.skill) this.orderSkill();
    }
    if (p.st === 'free') {
      if (mag > 0.08) {
        p.run = mag > 0.92 ? p.run + dt : 0;
        sp = p.swim ? 3.1 : p.glide ? 8.4 : mag * 5.8 + (p.run > 1.1 && !this.nearestFoe(p.x, p.z, 12) ? 1.9 : 0);
        p.yaw = turnTo(p.yaw, dir, dt * 12);
      } else p.run = 0;
      if (I.jump && p.ground && !p.swim) { p.vy = 6.6; p.ground = false; this.emit('jump', { x: p.x, y: p.y, z: p.z }); }
      p.glide = !p.ground && !!I.jumpHeld && p.vy < 0 && p.stam > 0 && !!(S.gear.ombrello || this.sees('glide')) && p.y - groundY > 0.9 && !p.swim;
      if (p.glide) { p.stam -= dt * 7; sp = Math.max(sp, 6.2); }
      if (p.swim) { p.stam -= dt * (mag > 0.1 ? 5 : 2); if (p.stam <= 0) { p.stam = 40; this.emit('tired', {}); this.faint(); return; } }
      p.vx = Math.sin(p.yaw) * sp; p.vz = Math.cos(p.yaw) * sp;
      if (mag <= 0.08 && !p.glide) p.vx = p.vz = 0;
    } else {
      p.t -= dt;
      if (p.st === 'dodge') { p.vx = Math.sin(p.yaw) * 10.5; p.vz = Math.cos(p.yaw) * 10.5; } else if (p.st === 'swing') this.stepSwing(dt); else if (p.st === 'gather') { p.vx = p.vz = 0; } else { p.vx *= 1 - dt * 8; p.vz *= 1 - dt * 8; }
      if (I.dodge && p.st === 'swing' && !p.node && p.stam >= 18) { p.st = 'free'; }
      if (p.t <= 0) { if (p.st === 'gather') this.finishGather(); p.st = 'free'; }
    }
    this.move(p, dt, groundY);
    // animation
    if (p.st === 'free') p.anim = p.swim ? 'swim' : p.glide ? 'glide' : !p.ground ? 'air' : sp > 4 ? 'run' : sp > 0.2 ? 'walk' : 'idle';
    p.sp = sp;
  }

  move(p, dt, groundY) {
    const w = this.world, ox = p.x, oz = p.z;
    p.x += p.vx * dt; p.z += p.vz * dt;
    w.collide(p, p.r, this.gone);
    this.base.collide(p, p.r, true);
    let g = w.sample(p.x, p.z) + this.base.floorAt(p.x, p.z);
    // cliffs: too steep to walk up
    if (g - p.y > 0.55 && w.slope(p.x, p.z) > 1.15) {
      const tx = p.x, tz = p.z;
      p.x = ox; if (w.sample(p.x, tz) - p.y > 0.5) p.z = oz;
      if (p.z === oz) { p.x = tx; if (w.sample(tx, oz) - p.y > 0.5) p.x = ox; }
      g = w.sample(p.x, p.z);
    }
    this.fence(p);
    if (p.swim) { p.y += (SEA - 0.75 - p.y) * Math.min(1, dt * 6); p.vy = 0; p.ground = false; if (g > SEA - 0.9) { p.y = Math.max(p.y, g); } return; }
    p.vy -= GRAV * dt;
    if (p.glide) p.vy = Math.max(p.vy, -1.9);
    p.y += p.vy * dt;
    if (p.y <= g) {
      if (!p.ground && p.vy < -4) this.emit('land', { x: p.x, y: g, z: p.z, v: p.vy });
      p.y = g; p.vy = 0; p.ground = true;
    } else if (p.ground && p.vy <= 0 && p.y - g < 0.5) { p.y = g; p.vy = 0; } else p.ground = false;
  }

  /** The world ends gently; the White stays shut until five lights are lit. */
  fence(p) {
    const r = Math.hypot(p.x, p.z);
    if (r > 345) { p.x *= 345 / r; p.z *= 345 / r; }
    if (!this.S.flags.bianco && this.world.regionAt(p.x, p.z) === 5) {
      const dx = p.x, dz = p.z + 232, d = Math.hypot(dx, dz) || 1;
      for (let i = 0; i < 12 && this.world.regionAt(p.x, p.z) === 5; i++) { p.x += dx / d * 0.25; p.z += dz / d * 0.25; }
      if (!this.wallT || this.S.time - this.wallT > 8) { this.wallT = this.S.time; this.emit('wall', {}); }
    }
  }

  stepRide(dt, I, mag, dir) {
    const p = this.P, m = p.mount, w = this.world, rd = m.d.ride;
    if (I.act) { this.dismount(); return; }
    if (I.skill) this.orderSkill();
    if (I.throw) this.throwJar();
    const g0 = w.sample(m.x, m.z), water = g0 < SEA - 0.6;
    let top = rd.speed * (0.9 + 0.1 * m.rec.mood / 100);
    if (rd.type === 'swim' && !water) top = 3.4;
    if (rd.type === 'ground' && water) top = 3;
    p.rs = (p.rs || 0) + clamp(mag * top - (p.rs || 0), -dt * 16, dt * 9);
    if (mag > 0.08) p.yaw = turnTo(p.yaw, dir, dt * (rd.type === 'fly' ? 2.6 : 4.5));
    p.vx = Math.sin(p.yaw) * p.rs; p.vz = Math.cos(p.yaw) * p.rs;
    if (rd.type === 'fly') {
      const g = Math.max(g0, SEA);
      m.air = m.air || 0;
      m.vy += ((I.jumpHeld ? 6 : I.dodge || I.dodgeHeld ? -7 : -0.5) - m.vy) * Math.min(1, dt * 3);
      p.x += p.vx * dt; p.z += p.vz * dt;
      if (m.y - g < 3) w.collide(p, 0.7, this.gone);
      this.fence(p);
      m.y = clamp(m.y + m.vy * dt, Math.max(w.sample(p.x, p.z), SEA) + 0.4, 88);
      m.air = m.y - Math.max(w.sample(p.x, p.z), SEA);
      p.y = m.y; p.ground = false;
    } else {
      p.swim = false; p.glide = false;
      if (I.jump && p.ground && !water) { p.vy = 7.6; p.ground = false; this.emit('jump', { x: p.x, y: p.y, z: p.z }); }
      this.move(p, dt, g0);
      const surf = SEA - (rd.type === 'swim' ? 0.25 : m.d.h * 0.45);
      if (p.y < surf) { p.y = surf; p.vy = 0; p.ground = true; }
      m.y = p.y;
    }
    m.x = p.x; m.z = p.z; m.yaw = p.yaw;
    m.speed = p.rs;
    m.anim = m.busy > 0 ? m.anim : p.rs > 4 ? 'run' : p.rs > 0.3 ? 'walk' : 'idle';
    if (m.busy > 0) m.busy -= dt;
    m.skillCd -= dt;
    p.anim = 'ride';
  }

  attack() {
    const p = this.P;
    if (p.swim || p.glide) return;
    const foe = this.nearestFoe(p.x, p.z, 3.6);
    if (!foe) {
      const nd = this.nodeNear();
      if (nd) { this.hitNode(nd); return; }
    }
    const far = foe || this.nearestFoe(p.x, p.z, 6);
    if (far) p.yaw = Math.atan2(far.x - p.x, far.z - p.z);
    p.combo = p.comboT > 0 ? (p.combo % 3) + 1 : 1;
    p.st = 'swing'; p.anim = 'swing' + p.combo; p.t = p.dur = p.combo === 3 ? 0.58 : 0.4; p.struck = false; p.comboT = p.dur + 0.45; p.lunge = far ? 3.6 : 1.5; p.tool = 'pennello';
    this.emit('swing', { x: p.x, y: p.y, z: p.z, yaw: p.yaw, k: p.combo, el: this.ally?.el || null });
  }

  stepSwing() {
    const p = this.P, k = 1 - p.t / p.dur;
    const v = k < 0.5 ? p.lunge : 0;
    p.vx = Math.sin(p.yaw) * v; p.vz = Math.cos(p.yaw) * v;
    if (!p.struck && k > 0.42) {
      p.struck = true;
      if (p.node) { this.chip(p.node); p.node = null; return; }
      const big = p.combo === 3, el = this.ally?.el || null, edge = p.edge > 0 ? 2 : 1;
      let hit = 0;
      for (const m of [...this.mobs]) {
        if (m.side === 'ally' || m.side === 'crew' || m.side === 'npc' || m.st === 'dazed') continue;
        const d = Math.hypot(m.x - p.x, m.z - p.z) - m.r, a = Math.abs(angDiff(p.yaw, Math.atan2(m.x - p.x, m.z - p.z)));
        if (d < (big ? 2.9 : 2.4) && a < (big ? 1.5 : 1.2) && Math.abs(m.y - p.y) < 3.5) {
          if (!m.stained && this.nearestFoe(p.x, p.z, 4)) continue;
          this.hurtMob(m, this.brush * (big ? 1.7 : 1) * edge, el, 'player');
          if (!m.boss) { const q = big ? 1.1 : 0.4; m.x += Math.sin(p.yaw) * q; m.z += Math.cos(p.yaw) * q; }
          hit++;
        }
      }
      if (hit && edge > 1) { p.edge = 0; this.emit('edge', { x: p.x + Math.sin(p.yaw) * 1.6, y: p.y + 1, z: p.z + Math.cos(p.yaw) * 1.6 }); }
      if (hit) { this.shake = Math.min(1, this.shake + (big ? 0.3 : 0.12)); this.emit('smack', { big }); }
    }
  }

  hitNode(nd) {
    const p = this.P, def = NODES[nd.type];
    p.yaw = Math.atan2(nd.x - p.x, nd.z - p.z);
    if (def.kind === 'bush') { p.st = 'gather'; p.t = 0.55; p.anim = 'gather'; p.node = nd; this.emit('rustle', { x: nd.x, y: nd.y, z: nd.z }); return; }
    if ((def.tier || 0) > (this.S.gear.ascia || 0)) { this.emit('hard', { tier: def.tier, x: nd.x, y: nd.y + 1, z: nd.z, node: nd.type }); }
    p.st = 'swing'; p.anim = def.kind === 'tree' ? 'chop' : 'mine'; p.tool = def.kind === 'tree' ? 'ascia' : 'piccone'; p.t = p.dur = 0.62; p.struck = false; p.node = nd; p.lunge = 0;
  }

  chip(nd) {
    const def = NODES[nd.type], tool = this.S.gear.ascia || 0;
    const st = this.S.nodes[nd.id] || (this.S.nodes[nd.id] = { hp: def.hp, t: 0 });
    st.t = this.S.time;
    const weak = (def.tier || 0) > tool;
    st.hp -= weak ? 3 : [10, 15, 22, 32][tool];
    this.emit('chip', { x: nd.x, y: nd.y + 0.9, z: nd.z, kind: def.kind, id: nd.id, model: nd.type, last: st.hp <= 0 });
    if (st.hp <= 0) this.fell(nd);
  }

  fell(nd) {
    const def = NODES[nd.type], k = this.sees('harvest') ? 1.5 : 1;
    this.S.nodes[nd.id] = { hp: 0, t: this.S.time };
    this.gone.set(nd.id, this.S.time);
    this.emit('fell', { id: nd.id, x: nd.x, y: nd.y, z: nd.z, kind: def.kind, yaw: this.P.yaw, model: nd.type });
    for (const [id, n] of Object.entries(def.drop)) this.give(id, Math.ceil(n * k), nd.x, nd.y + 1, nd.z);
    if (this.rng.chance(0.12) && this.lit(this.world.regionAt(nd.x, nd.z))) this.give('colore', 1, nd.x, nd.y + 1, nd.z);
    this.count('gather_' + def.kind);
    this.xp(def.kind === 'bush' ? 1.5 : 3);
  }

  finishGather() { const nd = this.P.node; this.P.node = null; if (nd && !this.gone.has(nd.id)) { this.fell(nd); } }

  regrow() {
    for (const [id, t] of this.gone) {
      const nd = this.world.byId.get(id);
      if (!nd) { this.gone.delete(id); continue; }
      const wait = nd.id >= 900000 ? 90 : this.lit(this.world.regionAt(nd.x, nd.z)) || this.world.regionAt(nd.x, nd.z) === 0 ? 260 : 620;
      if (this.S.time - t > wait && Math.hypot(nd.x - this.P.x, nd.z - this.P.z) > 14) { this.gone.delete(id); delete this.S.nodes[id]; this.emit('grow', { id }); }
    }
  }

  throwJar() {
    const p = this.P;
    if (p.swim || !this.pay({ barattolo: 1 })) { this.emit('nojar', {}); return; }
    const foe = this.nearestFoe(p.x, p.z, 16);
    if (foe && !p.mount) p.yaw = Math.atan2(foe.x - p.x, foe.z - p.z);
    const d = foe ? Math.hypot(foe.x - p.x, foe.z - p.z) : 8, T = clamp(d / 15, 0.25, 0.9);
    const tx = foe ? foe.x : p.x + Math.sin(p.yaw) * 8, tz = foe ? foe.z : p.z + Math.cos(p.yaw) * 8, y0 = p.y + 1.3, y1 = foe ? foe.y + foe.d.h * 0.5 : this.ground(tx, tz) + 0.2;
    if (!p.mount) { p.st = 'throw'; p.t = 0.45; p.anim = 'throw'; }
    this.shots.push({ k: 'jar', x: p.x, y: y0, z: p.z, vx: (tx - p.x) / T, vz: (tz - p.z) / T, vy: (y1 - y0) / T + 0.5 * 14 * T, g: 14, t: 0, life: T + 0.6, side: 'ally', dmg: this.brush * 2.4, r: 2.6, el: this.ally?.el || null, key: this.mobId++ });
    this.emit('throw', {});
  }

  act() {
    const c = this.context(), p = this.P;
    if (!c) return;
    const face = (o) => { p.yaw = Math.atan2(o.x - p.x, o.z - p.z); };
    if (c.need) { this.emit('need', { what: c.need, region: c.l?.id }); return; }
    if (c.kind === 'draw') { face(c.m); this.startDraw(c.m); }
    if (c.kind === 'feed') {
      face(c.m);
      this.take({ [c.m.d.diet]: 1 });
      c.m.calm = Math.min(1, c.m.calm + (c.m.d.temper === 'shy' ? 0.5 : c.m.d.temper === 'calm' ? 0.5 : 0.34));
      c.m.st = 'eatgift'; c.m.t = 2.6; c.m.anim = 'eat';
      p.st = 'gather'; p.t = 0.5; p.anim = 'pet'; p.node = null;
      this.count('fed');
      this.emit('feed', { x: c.m.x, y: c.m.y + c.m.d.h, z: c.m.z, calm: c.m.calm, sp: c.m.sp });
    }
    if (c.kind === 'ride') { p.mount = c.m; c.m.ridden = true; c.m.st = 'follow'; c.m.air = 0; c.m.vy = 0; p.rs = 0; p.yaw = c.m.yaw; p.x = c.m.x; p.z = c.m.z; p.y = c.m.y; p.vy = 0; this.count('rides'); this.emit('mount', { sp: c.m.sp }); }
    if (c.kind === 'pet') {
      face(c.m); p.st = 'pet'; p.t = 1.1; p.anim = 'pet';
      const r = c.m.rec;
      if (!r.petT || this.S.time - r.petT > 60) { r.petT = this.S.time; r.mood = Math.min(100, r.mood + 14); r.trust = Math.min(100, (r.trust || 0) + 4); }
      if (c.m.side === 'crew') this.base.petted(c.m); else { c.m.busy = 1.2; c.m.anim = 'happy'; }
      this.count('pets');
      this.emit('pet', { x: c.m.x, y: c.m.y + c.m.d.h, z: c.m.z, sp: c.m.sp });
    }
    if (c.kind === 'page' || c.kind === 'chest') this.open(c.f);
    if (c.kind === 'bag') { for (const [k, n] of Object.entries(this.S.bag.items)) this.give(k, n, this.S.bag.x, p.y + 1, this.S.bag.z); this.S.bag = null; }
    if (c.kind === 'lume') this.relight(c.l);
    if (c.kind === 'travel') this.emit('ui', { open: 'map' });
    if (c.kind === 'talk') this.emit('talk', { id: c.m.npc });
    if (c.kind === 'door') this.emit('scene', { id: 'epilogo' });
    if (c.kind === 'station') { this.emit('ui', { open: 'station', id: c.b.id }); }
    if (c.kind === 'lamp') this.emit('ui', { open: 'lamp' });
    if (c.kind === 'harvest') this.base.harvestBy(c.b);
    if (c.kind === 'collect') this.base.collect(c.b);
  }

  open(f) {
    this.S.finds[f.id] = 1;
    if (f.kind === 'pagina') {
      this.P.pts++;
      this.count('pages');
      this.xp(15 + f.region * 10);
      this.emit('page', { id: f.id, region: f.region, n: this.n('pages'), x: f.x, y: f.y, z: f.z });
    } else {
      const k = 1 + f.region, prize = [{ foglio: 3, barattolo: 3, asse: 5 }, { foglio: 5, stoffa: 3, asse: 6 }, { foglio2: 3, argilla: 8, barattolo: 5 }, { foglio2: 4, lingotto: 4 }, { foglio2: 6, cristallo: 4 }, { foglio3: 3, cristallo: 6 }][f.region];
      for (const [id, n] of Object.entries(prize)) this.give(id, Math.ceil(n * (f.lock || f.buried ? 1.8 : 1)), f.x, f.y + 1, f.z);
      this.xp(10 * k);
      this.count('chests');
      this.emit('chest', { id: f.id, x: f.x, y: f.y, z: f.z });
    }
  }

  relight(l) {
    this.S.lumi[l.id] = 1;
    this.count('lumi');
    this.addColour(25);
    this.xp(60 + 40 * REGIONS.findIndex((r) => r.id === l.id));
    for (const m of this.mobs) if (m.side === 'wild' && m.blot) { m.hp = 0; m.gone = true; }
    this.mobs = this.mobs.filter((m) => !m.gone);
    this.emit('lume', { id: l.id, x: l.x, z: l.z, y: this.ground(l.x, l.z) });
    if (LUMI.filter((q) => q.id !== 'bianco').every((q) => this.S.lumi[q.id]) && !this.S.flags.bianco) { this.S.flags.bianco = 1; this.emit('opened', {}); }
  }

  travel(id) {
    const l = id === 'casa' ? { x: HOME.x, z: HOME.z } : LUMI.find((q) => q.id === id);
    if (!l || (id !== 'casa' && !this.S.lumi[id]) || this.nearestFoe(this.P.x, this.P.z, 12)) return false;
    const p = this.P;
    this.dismount();
    p.x = l.x + 2; p.z = l.z + 3; p.y = this.ground(p.x, p.z); p.vy = 0;
    for (const m of [...this.mobs]) if (m.side === 'wild') this.kill(m);
    const a = this.ally;
    if (a) { a.x = p.x + 1.6; a.z = p.z; a.y = this.groundFor(a); }
    this.emit('travel', { id });
    this.enterRegion();
    return true;
  }

  /** The first lighting costs a little wood. */
  lightUp() { return this.S.base.lamp ? false : this.pay({ legno: 6 }) && this.base.upgrade(); }

  /** Rest by the lamp until dawn: the base sleeps too, crops grow, everyone wakes up better. */
  sleep() {
    const p = this.P;
    if (!(this.dayT > 0.7 || this.dayT < 0.03) || this.raid || !this.S.base.lamp || this.nearestFoe(p.x, p.z, 20)) return false;
    if (this.S.base.lamp >= 2 && this.S.base.nextRaid && this.day >= this.S.base.nextRaid && this.dayT > 0.7 && this.dayT < 0.86) return false; // tonight you are needed
    const t = this.dayT, skip = (t > 0.5 ? 1 - t : -t) * DAY + DAY * 0.05;
    this.S.time += skip;
    for (const b of this.base.blds) if (b.type === 'orto' && b.s.st === 'grow') b.s.g += skip * 0.6;
    for (const c of this.S.crew) { c.rest = 100; c.mood = Math.min(100, c.mood + 6); c.food = Math.max(20, c.food - 12); if (c.at !== 'base') c.hp = this.crewStats(c).hp; }
    if (this.ally) this.ally.hp = this.ally.max;
    p.hp = this.maxHp; p.food = Math.max(15, p.food - 15);
    for (const m of [...this.mobs]) if (m.side === 'wild' && !m.first) this.kill(m);
    this.count('slept');
    this.emit('morning', {});
    return true;
  }

  // ------------------------------------------------------------ drawing
  startDraw(m) {
    const tier = this.S.inv.foglio3 ? 3 : this.S.inv.foglio2 ? 2 : this.S.inv.foglio ? 1 : 0;
    const pick = this.S.page && this.S.inv['foglio' + (this.S.page > 1 ? this.S.page : '')] ? this.S.page : tier;
    if (!tier && m.sp !== 'silenzio') { this.emit('nopage', {}); return; }
    const reg = m.lvl - this.P.lvl;
    const outline = this.outlines?.[m.sp] || CIRCLE;
    const sure = m.boss || (m.sp === 'truciolo' && !this.S.crew.length);
    this.draw = new Drawing({
      outline, limit: (m.boss ? 16 : clamp(10 - reg * 0.35, 6.5, 12)) * this.diff.limit * (this.S.easyTrace ? 1.6 : 1), tol: this.S.easyTrace ? 0.115 : 0.078,
      odds: (acc) => sure ? 1 : clamp(0.6 + 0.3 * acc + 0.13 * (pick - 1) - 0.035 * Math.max(0, reg) + (m.st === 'dazed' ? 0.06 : 0.02) + this.diff.odds, 0.12, 0.985)
    });
    Object.assign(this.draw, { m, page: pick, sp: m.sp });
    this.P.st = 'free'; this.P.anim = 'draw'; this.P.vx = this.P.vz = 0;
    m.st = 'dazed'; m.anim = 'dazed'; m.t = Math.max(m.t, 20);
    this.emit('draw', { id: m.id, sp: m.sp, x: m.x, y: m.y, z: m.z });
  }

  stepDraw(dt, I) {
    const d = this.draw;
    this.P.anim = 'draw';
    if (I.pen) for (const q of I.pen) { if (q === null) d.lift(); else if (d.move(q[0], q[1])) this.emit('scratch', { k: d.progress }); if (d.phase !== 'trace') break; }
    if (I.cancel && d.phase === 'trace') { this.endDraw('cancel'); return; }
    const r = d.step(dt, this.rng);
    if (r === 'beat') this.emit('beat', { n: d.beat });
    if (r === 'won' || r === 'lost') this.endDraw(r);
  }

  endDraw(how, quiet) {
    const d = this.draw, m = d.m;
    this.draw = null;
    this.P.anim = 'idle';
    if (how === 'cancel') return;
    if (m.sp !== 'silenzio') this.S.inv['foglio' + (d.page > 1 ? d.page : '')]--;
    if (how === 'lost') {
      this.count('torn');
      if (m.boss) { this.emit('torn', { x: m.x, y: m.y, z: m.z, sp: m.sp }); return; }
      if (m.d.temper === 'shy' || this.rng.chance(0.3)) { m.st = 'flee'; m.t = 6; m.hp = m.max * 0.4; } else { m.stained = true; m.hp = m.max * 0.35; m.st = 'chase'; m.target = 'player'; }
      if (!quiet) this.emit('torn', { x: m.x, y: m.y, z: m.z, sp: m.sp });
      return;
    }
    if (m.sp === 'silenzio') { this.S.flags.fine = 1; this.S.lumi.bianco = 1; this.kill(m); this.emit('scene', { id: 'fine' }); this.emit('lume', { id: 'bianco', x: m.x, y: m.y, z: m.z }); return; }
    this.befriend(m, d.accuracy);
  }

  befriend(m, acc = 1) {
    const first = !this.S.seen[m.sp];
    const c = this.newCrew(m.sp, m.lvl, !!m.boss);
    c.mood = Math.round(60 + 30 * acc);
    this.S.seen[m.sp] = (this.S.seen[m.sp] || 0) + 1;
    this.count('friends');
    this.xp((14 + m.lvl * 5) * (first ? 2 : 1));
    this.kill(m);
    this.emit('friend', { uid: c.uid, sp: m.sp, first, x: m.x, y: m.y, z: m.z, acc });
    if (this.team.length < TEAM) { c.at = 'team'; if (!this.ally) this.summon(c.uid); } else this.base.send(c);
    return c;
  }

  newCrew(sp, lvl = 1, alpha = false) {
    const c = { uid: this.S.uid++, sp, lvl, xp: 0, hp: 1, mood: 75, food: 80, rest: 90, trust: 0, at: 'box', born: this.day };
    if (alpha) c.alpha = 1;
    c.hp = this.crewStats(c).hp;
    this.S.crew.push(c);
    return c;
  }

  setPlace(uid, at) {
    const c = this.rec(uid);
    if (!c || c.at === at) return false;
    if (at === 'team' && this.team.length >= TEAM) return false;
    if (at === 'base' && !this.base.room()) return false;
    if (this.S.active === uid) this.recall();
    if (c.at === 'base') this.base.leave(c);
    c.at = at;
    if (at === 'base') this.base.enter(c);
    if (at === 'team' && !this.ally) this.summon(uid);
    return true;
  }

  // ------------------------------------------------------------ minds
  orderSkill() {
    const a = this.ally, p = this.P;
    if (!a || a.skillCd > 0) return;
    const f = a.d.skill.kind === 'heal' ? null : this.nearestFoe(p.x, p.z, 18);
    if (!f && a.d.skill.kind !== 'heal') { this.emit('noskill', {}); return; }
    this.useSkill(a, f);
    this.count('skills');
  }

  useSkill(m, f) {
    const k = m.d.skill, big = m.boss ? 1.55 : 1;
    if (f) m.yaw = Math.atan2(f.x - m.x, f.z - m.z);
    m.skillCd = k.cd * (m.boss ? 0.75 : 1);
    m.busy = 0.8; m.anim = 'attack'; m.animT = 0;
    if (!m.ridden) { m.st = 'skill'; m.t = 0.85; }
    const side = m.side === 'ally' || m.side === 'crew' ? 'ally' : 'wild', dmg = m.atk * k.power, warn = side === 'ally' ? 0.35 : m.boss ? 0.95 : 0.85;
    this.emit('skill', { x: m.x, y: m.y, z: m.z, kind: k.kind, el: m.el, name: k.name, side, yaw: m.yaw, r: k.r * big, sp: m.sp });
    const z = (o) => this.zones.push({ side, dmg, el: m.el, delay: warn, t: 0, src: m.id, key: this.mobId++, ...o });
    if (k.kind === 'slam') z({ x: m.x, z: m.z, r: k.r * big });
    if (k.kind === 'burst' && f) z({ x: f.x, z: f.z, r: k.r * big });
    if (k.kind === 'cone') z({ x: m.x, z: m.z, r: k.r * big, yaw: m.yaw, arc: 0.62 });
    if (k.kind === 'dash' && f) { const L = clamp(Math.hypot(f.x - m.x, f.z - m.z) + 1.5, 3, k.r * big); z({ x: m.x, z: m.z, r: L, yaw: m.yaw, line: 0.9 * big + (m.boss ? 0.4 : 0) }); m.dash = { yaw: m.yaw, v: L / 0.28, wait: warn, t: 0.28 }; m.t = warn + 0.4; }
    if (k.kind === 'volley' && f) {
      const n = m.boss ? 5 : 3;
      for (let i = 0; i < n; i++) { const a = m.yaw + (i - (n - 1) / 2) * 0.2; this.shots.push({ k: 'orb', x: m.x, y: m.y + m.d.h * 0.7 * (m.scale || 1), z: m.z, vx: Math.sin(a) * 12, vz: Math.cos(a) * 12, vy: clamp(((f === 'p' ? 0 : (f.y ?? m.y)) + 0.8 - m.y - m.d.h * 0.7) * 1.1, -4, 4), g: 0, t: -0.25 - i * 0.05, life: k.r * big / 12, side, dmg, r: 0.75, el: m.el, key: this.mobId++ }); }
    }
    if (k.kind === 'heal') {
      const heal = (o) => { if (o && Math.hypot(o.x - m.x, o.z - m.z) < k.r * 1.4) { o.hp = Math.min(o.max ?? this.maxHp, o.hp + k.power * (o.max ?? this.maxHp)); this.emit('heal', { x: o.x, y: o.y + 1.2, z: o.z }); } };
      if (m.boss) { if ((m.tucked || 0) <= m.phase) { m.tucked = m.phase + 1; m.hp = Math.min(m.max, m.hp + m.max * 0.05); this.emit('heal', { x: m.x, y: m.y + 2, z: m.z }); } } else heal(m);
      if (side === 'ally') { heal(this.P); for (const q of this.mobs) if (q.side === 'crew') heal(q); } else if (m.boss) z({ x: m.x, z: m.z, r: k.r * 0.8, dmg: m.atk * 1.7 });
    }
  }

  walk(m, x, z, sp, dt, stop = 0) {
    const d = Math.hypot(x - m.x, z - m.z);
    if (d <= stop) { m.speed = 0; return true; }
    let a = Math.atan2(x - m.x, z - m.z);
    if (m.dodgeT > 0) { m.dodgeT -= dt; a += m.dodgeS; }
    m.yaw = turnTo(m.yaw, a, dt * 7);
    const v = Math.min(sp, d / dt), ox = m.x, oz = m.z;
    m.x += Math.sin(m.yaw) * v * dt; m.z += Math.cos(m.yaw) * v * dt;
    if (!(m.hover > 1)) this.world.collide(m, m.r * 0.8, this.gone);
    if (m.side !== 'crew' && Math.hypot(m.x - HOME.x, m.z - HOME.z) < 36) this.base.collide(m, m.r * 0.7, m.side === 'ally');
    const g = this.world.sample(m.x, m.z);
    if (!m.hover && g - m.y > 0.6 && this.world.slope(m.x, m.z) > 1.3) { m.x = ox; m.z = oz; }
    if (m.d.water ? g > -0.35 && m.side === 'wild' : !m.hover && g < -0.8 && m.side === 'wild') { m.x = ox; m.z = oz; m.wait = 0; m.st = m.st === 'wander' ? 'idle' : m.st; }
    const moved = Math.hypot(m.x - ox, m.z - oz);
    if (moved < v * dt * 0.35 && !(m.dodgeT > 0)) { m.dodgeT = 0.7; m.dodgeS = (m.id % 2 ? 1 : -1) * 1.35; }
    m.speed = moved / dt;
    if (m.boss) { const hx = m.x - m.hx, hz = m.z - m.hz, h = Math.hypot(hx, hz); if (h > 15) { m.x = m.hx + hx / h * 15; m.z = m.hz + hz / h * 15; } }
    m.y += (this.groundFor(m) - m.y) * Math.min(1, dt * 12);
    return false;
  }

  stepMob(m, dt) {
    if (m.ridden) return;
    m.flash = Math.max(0, m.flash - dt);
    m.cd -= dt; m.skillCd -= dt;
    if (m.dash) {
      m.dash.wait -= dt;
      if (m.dash.wait <= 0) { m.x += Math.sin(m.dash.yaw) * m.dash.v * dt; m.z += Math.cos(m.dash.yaw) * m.dash.v * dt; m.dash.t -= dt; m.y = this.groundFor(m); if (m.dash.t <= 0) m.dash = null; }
    }
    if (m.side === 'ally') this.stepAlly(m, dt);
    else if (m.side === 'npc') { m.y = this.ground(m.x, m.z); if (Math.hypot(this.P.x - m.x, this.P.z - m.z) < 8) m.yaw = turnTo(m.yaw, Math.atan2(this.P.x - m.x, this.P.z - m.z), dt * 3); } else this.stepWild(m, dt);
    // keep bodies apart
    for (const o of this.mobs) if (o !== m && o.id > m.id && o.side !== 'crew' && !o.ridden) {
      const dx = o.x - m.x, dz = o.z - m.z, r = (o.r + m.r) * 0.85, d = Math.hypot(dx, dz);
      if (d < r && d > 1e-3) { const q = (r - d) * 0.5; m.x -= dx / d * q; m.z -= dz / d * q; o.x += dx / d * q; o.z += dz / d * q; }
    }
  }

  stepAlly(m, dt) {
    const p = this.P;
    if (m.st === 'skill' || m.st === 'hurt' || m.st === 'strike') {
      m.t -= dt;
      if (m.st === 'strike' && !m.struck && m.t < 0.32) { m.struck = true; const f = this.byId(m.target); if (f && Math.hypot(f.x - m.x, f.z - m.z) < m.reach + f.r + 1) this.hurtMob(f, m.atk * (0.8 + m.rec.mood / 250), m.el, m.id); }
      if (m.t <= 0) m.st = 'follow';
      return;
    }
    if (m.busy > 0) { m.busy -= dt; return; }
    const dp = Math.hypot(p.x - m.x, p.z - m.z);
    if (dp > 34) { m.x = p.x - Math.sin(p.yaw) * 2; m.z = p.z - Math.cos(p.yaw) * 2; m.y = this.groundFor(m); this.emit('poof', { x: m.x, y: m.y + 0.5, z: m.z }); }
    // a companion reads the ground too: most of the time it steps out of a marked area
    const dz = this.zones.find((z) => z.side === 'wild' && !z.hit && z.t > 0.18 && this.inZone(z, m.x, m.z, m.r * 0.6) && (z.src * 7 + z.key * 13 + m.id) % 5);
    if (dz && !this.draw) {
      let ax = m.x - dz.x, az = m.z - dz.z;
      if (dz.line) { const b = ax * Math.cos(dz.yaw) - az * Math.sin(dz.yaw), q = b < 0 ? -1 : 1; ax = Math.cos(dz.yaw) * q; az = -Math.sin(dz.yaw) * q; } else if (dz.arc) { const q = angDiff(dz.yaw, Math.atan2(ax, az)) < 0 ? -1 : 1, a = dz.yaw + q * 1.9; ax = Math.sin(a); az = Math.cos(a); }
      const L = Math.hypot(ax, az) || 1;
      this.walk(m, m.x + ax / L * 5, m.z + az / L * 5, Math.max(m.d.run * 1.3, 7.5), dt); m.anim = 'run';
      return;
    }
    let f = m.target && this.byId(m.target);
    if (!f || !this.hostile(f) || Math.hypot(f.x - p.x, f.z - p.z) > 17) f = this.nearestFoe(p.x, p.z, 11, (q) => q.target || q.boss || this.P.sinceHit < 4);
    m.target = f ? f.id : null;
    if (f && !this.draw) {
      const d = Math.hypot(f.x - m.x, f.z - m.z) - f.r - m.r;
      if (d < m.reach) {
        m.speed = 0; m.yaw = turnTo(m.yaw, Math.atan2(f.x - m.x, f.z - m.z), dt * 9); m.anim = 'idle';
        if (m.boss) {
          if (m.cd <= 0) { // big swipes are drawn on the ground like every other boss attack
            m.st = 'skill'; m.t = 1.15; m.cd = this.rng.range(2, 3) * (1 - m.phase * 0.12) / this.diff.foe; m.anim = 'attack'; m.animT = 0; m.yaw = Math.atan2(f.x - m.x, f.z - m.z);
            this.zones.push({ side: 'wild', dmg: m.atk * 1.15, el: m.el, delay: 0.72, t: 0, src: m.id, key: this.mobId++, x: m.x, z: m.z, r: m.reach + m.r + 0.9, yaw: m.yaw, arc: 0.95 });
            this.emit('windup', { id: m.id, x: m.x, y: m.y + m.d.h * m.scale, z: m.z });
          }
        } else if (m.cd <= 0) { m.st = 'strike'; m.t = 0.7; m.struck = false; m.cd = 1.5; m.anim = 'attack'; m.animT = 0; }
      } else { this.walk(m, f.x, f.z, m.d.run * 1.05, dt); m.anim = 'run'; }
      return;
    }
    const side = p.yaw + 2.3, tx = p.x + Math.sin(side) * (1.5 + m.r), tz = p.z + Math.cos(side) * (1.5 + m.r), d = Math.hypot(tx - m.x, tz - m.z);
    if (d > 1.6 || (m.speed > 0.5 && d > 0.7)) { const v = clamp(d * 2.2, 1.4, Math.max(m.d.run, 8.2)); this.walk(m, tx, tz, v, dt); m.anim = v > 3.2 ? 'run' : 'walk'; } else {
      m.speed = 0; m.anim = 'idle';
      m.y += (this.groundFor(m) - m.y) * Math.min(1, dt * 10);
      if (p.anim === 'idle') m.yaw = turnTo(m.yaw, Math.atan2(p.x - m.x, p.z - m.z), dt * 2);
    }
  }

  byId(id) { return id === 'player' ? null : this.mobs.find((m) => m.id === id); }

  targetPos(m) {
    if (m.target === 'player') return this.P.st === 'faint' ? null : { x: this.P.x, y: this.P.y, z: this.P.z, r: 0.4, player: true };
    if (typeof m.target === 'number') { const q = this.byId(m.target); return q && q.hp > 0 ? q : null; }
    if (m.target && m.target.b) return this.base.targetPos(m.target);
    return null;
  }

  stepWild(m, dt) {
    const p = this.P, dp = Math.hypot(p.x - m.x, p.z - m.z);
    m.t -= dt;
    m.y += (this.groundFor(m) - m.y) * Math.min(1, dt * 10);
    switch (m.st) {
      case 'dazed':
        m.speed = 0; m.anim = 'dazed';
        if (m.t <= 0 && this.draw?.m !== m) { m.st = 'flee'; m.t = 7; m.hp = m.max; this.emit('thanks', { x: m.x, y: m.y, z: m.z, sp: m.sp }); this.drop('colore', 1, m.x, m.z); this.drop(m.d.diet, 2, m.x, m.z); }
        return;
      case 'hurt': if (m.t <= 0) m.st = m.stained ? 'chase' : 'flee'; return;
      case 'skill': if (m.t <= 0) m.st = 'chase'; return;
      case 'eatgift': m.speed = 0; if (m.t <= 0) { m.st = 'trust'; m.t = 9; m.anim = m.calm >= 1 ? 'happy' : 'idle'; } return;
      case 'trust':
        m.yaw = turnTo(m.yaw, Math.atan2(p.x - m.x, p.z - m.z), dt * 3);
        if (m.t < 7.6 && m.anim === 'happy') m.anim = 'idle';
        if (m.t <= 0) { m.st = 'idle'; m.calm *= 0.5; }
        return;
      case 'strike': {
        const f = this.targetPos(m);
        m.speed = 0;
        if (!m.struck && m.t <= m.hitAt) {
          m.struck = true;
          if (f && Math.hypot(f.x - m.x, f.z - m.z) < m.reach + f.r + m.r + 0.35) this.land(m, f, m.atk);
        } else if (f && !m.struck) m.yaw = turnTo(m.yaw, Math.atan2(f.x - m.x, f.z - m.z), dt * 3);
        if (m.t <= 0) m.st = 'chase';
        return;
      }
      case 'flee': {
        const a = Math.atan2(m.x - p.x, m.z - p.z) + Math.sin(this.S.time * 1.3 + m.id) * 0.5;
        this.walk(m, m.x + Math.sin(a) * 6, m.z + Math.cos(a) * 6, m.d.run, dt); m.anim = 'run';
        if (m.t <= 0 && dp > 12) { m.st = 'idle'; m.hp = m.max; }
        return;
      }
      default:
    }
    if (m.side === 'raid') { this.base.raider(m, dt); return; }
    // notice the player
    const sight = m.boss ? 26 : m.blot ? 13 : 11;
    if (m.stained && !m.target && dp < sight && p.st !== 'faint' && Math.abs(p.y - m.y) < 7 && (m.boss || !this.draw)) { m.target = 'player'; m.st = 'chase'; m.cd = Math.max(m.cd, 0.8); this.emit('notice', { sp: m.sp, x: m.x, y: m.y + m.d.h * m.scale + 0.4, z: m.z, id: m.id }); }
    if (m.st === 'chase') {
      let f = this.targetPos(m);
      const a = this.ally;
      if (a && !m.boss && m.target === 'player' && m.id % 3 === 0 && Math.hypot(a.x - m.x, a.z - m.z) < 7) f = a;
      if (!f) { m.target = null; m.st = 'idle'; return; }
      const d = Math.hypot(f.x - m.x, f.z - m.z) - f.r - m.r, home = Math.hypot(m.x - m.hx, m.z - m.hz);
      if (!m.boss && (home > 42 || d > 26)) { m.target = null; m.st = 'idle'; m.hp = m.max; return; }
      if (m.boss) { // the fight stays in its glade; walking far away for a while calms the boss down
        m.away = Math.hypot(p.x - m.hx, p.z - m.hz) > 34 || p.st === 'faint' ? (m.away || 0) + dt : 0;
        if (m.away > 5) { m.target = null; m.st = 'home'; m.hp = m.max; m.phase = 0; m.away = 0; return; }
      }
      if (m.boss) this.bossMind(m, f, d);
      if (m.st !== 'chase') return;
      if (this.draw && f.player) { m.speed = 0; m.anim = 'idle'; return; }
      if (!m.boss && !m.blot && m.skillCd <= 0 && d < (m.d.skill.kind === 'volley' ? 9 : m.d.skill.kind === 'dash' ? 7 : 3) && m.lvl > 2 && this.rng.chance(0.5)) { this.useSkill(m, f.player ? { ...f, y: f.y } : f); return; }
      if (d < m.reach) {
        m.speed = 0; m.yaw = turnTo(m.yaw, Math.atan2(f.x - m.x, f.z - m.z), dt * 6); m.anim = 'idle';
        if (m.cd <= 0) { m.st = 'strike'; m.t = 0.95; m.hitAt = 0.42; m.struck = false; m.cd = this.rng.range(1.5, 2.6) / this.diff.foe; m.anim = 'attack'; m.animT = -0.12; this.emit('windup', { id: m.id, x: m.x, y: m.y + m.d.h * m.scale, z: m.z }); }
      } else { this.walk(m, f.x, f.z, m.d.run * 0.86, dt); m.anim = m.speed > 2.4 || m.blot ? 'run' : 'walk'; }
      return;
    }
    if (m.st === 'home') { m.anim = 'walk'; if (this.walk(m, m.hx, m.hz, m.d.walk * 2, dt, 1)) m.st = 'idle'; return; }
    // calm life: graze, wander, sleep at night
    const shy = m.d.temper === 'shy';
    if (!m.stained && !m.blot && m.calm < 0.3 && shy && dp < 5.2 && (p.sp || 0) > 4) { m.st = 'flee'; m.t = 3.5; this.emit('startle', { sp: m.sp, x: m.x, y: m.y + m.d.h, z: m.z }); return; }
    if (m.wait <= 0) {
      m.wait = this.rng.range(3, 8);
      if (this.night && !m.blot && !m.stained && !m.boss) { m.st = 'sleep'; m.wait = 12; } else m.st = this.rng.chance(m.boss ? 0.2 : 0.55) ? 'wander' : this.rng.chance(0.6) && !m.blot ? 'graze' : 'idle';
      const a = this.rng.range(0, 6.283), r = this.rng.range(2, 9);
      m.wx = m.hx + Math.cos(a) * r; m.wz = m.hz + Math.sin(a) * r;
    }
    m.wait -= dt;
    if (m.st === 'wander') { m.anim = 'walk'; if (this.walk(m, m.wx, m.wz, m.d.walk || 1.4, dt, 0.4)) { m.st = 'idle'; } } else {
      m.speed = 0;
      m.anim = m.st === 'graze' ? 'eat' : m.st === 'sleep' ? 'sleep' : 'idle';
      if (m.st === 'sleep' && dp < 3 && (p.sp || 0) > 4) { m.st = 'idle'; m.wait = 2; }
      if (m.st === 'idle' && dp < 7 && !m.stained) m.yaw = turnTo(m.yaw, Math.atan2(p.x - m.x, p.z - m.z), dt * 2);
    }
  }

  land(m, f, dmg) {
    if (f.player) this.hurtPlayer(dmg, m, m.el);
    else if (f.bld) this.base.damage(f.bld, dmg * 1.3 * Math.sqrt(this.diff.dmg));
    else this.hurtMob(f, dmg, m.el, m.id);
  }

  // ------------------------------------------------------------ bosses
  checkBoss() {
    const p = this.P;
    for (const [id, pl] of Object.entries(PLACES)) {
      if (!pl.arena) continue;
      const ri = REGIONS.findIndex((r) => r.id === pl.arena), reg = REGIONS[ri], here = this.mobs.find((m) => m.boss && m.region === ri), d = Math.hypot(pl.x - p.x, pl.z - p.z);
      if (this.S.bosses[reg.id] || this.S.flags.fine && ri === 5) continue;
      if (!here && d < 70 && (ri < 5 || this.S.flags.bianco)) {
        const final = ri === 5;
        const m = this.mob({ sp: reg.boss, lvl: reg.lvl[1] + (final ? 2 : 1), x: pl.x, z: pl.z - (final ? 6 : 2), boss: true, stained: true, region: ri, scale: final ? 1 : SP[reg.boss].legend ? 1.35 : 1.9, yaw: 0 });
        m.max *= final ? 8.5 : [4.6, 4.2, 6.2, 7.6, 3.6][ri]; m.max *= this.diff.foe; m.hp = m.max; m.atk *= final ? 0.95 : ri === 4 ? 0.8 : 0.9; m.phase = 0;
      } else if (here && d > 95 && here.st !== 'dazed') this.kill(here);
    }
  }
  get boss() { const p = this.P; return this.mobs.find((m) => m.boss && m.target && m.st !== 'dazed' && Math.hypot(m.x - p.x, m.z - p.z) < 40); }

  bossMind(m, f, d) {
    const k = m.hp / m.max, ph = k < 0.34 ? 2 : k < 0.67 ? 1 : 0;
    if (ph > m.phase) {
      m.phase = ph; m.skillCd = 1.2;
      this.emit('phase', { id: m.id, n: ph, sp: m.sp });
      const n = 1 + ph + (m.region > 2 ? 1 : 0);
      for (let i = 0; i < n; i++) { const a = i / n * 6.283 + 0.6; const b = this.mob({ sp: ph === 2 && i === 0 && m.region > 2 ? 'gommone' : i % 2 ? 'strappo' : 'macchia', blot: true, stained: true, lvl: Math.max(1, m.lvl - 3), x: m.x + Math.cos(a) * 6, z: m.z + Math.sin(a) * 6, el: null, summoned: true }); b.target = 'player'; b.st = 'chase'; this.emit('blot', { x: b.x, y: b.y, z: b.z }); }
      return;
    }
    if (m.skillCd > 0 || this.draw) return;
    // patterns: the signature skill, a ring under the player's feet, or a crossed charge
    const r = this.rng.next(), tele = (o) => this.zones.push({ side: 'wild', dmg: m.atk * 1.5, el: m.el, delay: 1.0, t: 0, src: m.id, key: this.mobId++, ...o });
    const calm = 1 - ph * 0.17;
    if (r < 0.42 || (d > 7 && m.d.skill.kind === 'dash')) this.useSkill(m, f);
    else if (r < 0.72) {
      const n = 3 + ph * 2;
      for (let i = 0; i < n; i++) tele({ x: this.P.x + this.rng.range(-1, 1) * (i ? 5.5 : 0), z: this.P.z + this.rng.range(-1, 1) * (i ? 5.5 : 0), r: 2.3, delay: 0.95 + i * 0.16 });
      m.st = 'skill'; m.t = 1.1; m.anim = 'attack'; m.animT = 0; m.yaw = Math.atan2(f.x - m.x, f.z - m.z);
      this.emit('cast', { x: m.x, y: m.y + 2, z: m.z });
    } else {
      for (let i = 0; i < 3 + ph; i++) tele({ x: m.x, z: m.z, r: 13, yaw: m.yaw + i * 6.283 / (3 + ph), line: 1.1, delay: 1.15 });
      m.st = 'skill'; m.t = 1.3; m.anim = 'attack'; m.animT = 0;
      this.emit('cast', { x: m.x, y: m.y + 2, z: m.z });
    }
    m.skillCd = this.rng.range(2.6, 3.8) * calm / this.diff.foe;
  }

  // ------------------------------------------------------------ hazards and loot
  inZone(z, x, zz, r) {
    const dx = x - z.x, dz = zz - z.z, d = Math.hypot(dx, dz);
    if (d > z.r + r) return false;
    if (z.line) { const a = dx * Math.sin(z.yaw) + dz * Math.cos(z.yaw), b = Math.abs(dx * Math.cos(z.yaw) - dz * Math.sin(z.yaw)); return a > -r && b < z.line + r; }
    if (z.arc) return d < 0.9 + r || Math.abs(angDiff(z.yaw, Math.atan2(dx, dz))) < z.arc + 0.12;
    return true;
  }

  stepZones(dt) {
    for (const z of this.zones) {
      z.t += dt;
      if (z.t < z.delay || z.hit) continue;
      z.hit = true;
      this.emit('boom', { x: z.x, y: this.ground(z.x, z.z), z: z.z, r: z.r, yaw: z.yaw, arc: z.arc, line: z.line, el: z.el, side: z.side });
      if (z.side === 'wild') {
        if (this.inZone(z, this.P.x, this.P.z, 0.2) && this.P.y - this.ground(this.P.x, this.P.z) < 1.6) this.hurtPlayer(z.dmg, z, z.el);
        for (const m of [...this.mobs]) if ((m.side === 'ally' || m.side === 'crew') && !m.ridden && this.inZone(z, m.x, m.z, m.r * 0.5)) this.hurtMob(m, z.dmg * 0.35, z.el, z.src);
      } else for (const m of [...this.mobs]) if (this.hostile(m) && this.inZone(z, m.x, m.z, m.r)) this.hurtMob(m, z.dmg, z.el, this.ally?.id);
    }
    this.zones = this.zones.filter((z) => z.t < z.delay + 0.35);
  }

  stepShots(dt) {
    for (const s of this.shots) {
      s.t += dt;
      if (s.t < 0) continue;
      s.vy -= s.g * dt;
      s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt;
      let boom = s.t > s.life || s.y < this.ground(s.x, s.z);
      if (s.side === 'ally') { for (const m of this.mobs) if (this.hostile(m) && Math.hypot(m.x - s.x, m.z - s.z) < m.r + 0.4 && s.y < m.y + m.d.h * m.scale + 0.5) boom = true; } else {
        if (Math.hypot(this.P.x - s.x, this.P.z - s.z) < 0.6 && Math.abs(this.P.y + 0.8 - s.y) < 1.3) { this.hurtPlayer(s.dmg, s, s.el); boom = true; }
        const a = this.ally;
        if (a && !a.ridden && Math.hypot(a.x - s.x, a.z - s.z) < a.r + 0.2) { this.hurtMob(a, s.dmg * 0.7, s.el, null); boom = true; }
      }
      if (boom) {
        s.dead = true;
        if (s.side === 'ally') for (const m of [...this.mobs]) if (this.hostile(m) && Math.hypot(m.x - s.x, m.z - s.z) < s.r + m.r) this.hurtMob(m, s.dmg, s.el, s.k === 'jar' ? 'player' : this.ally?.id);
        this.emit('splash', { x: s.x, y: Math.max(s.y, this.ground(s.x, s.z)), z: s.z, r: s.r, k: s.k, el: s.el });
      }
    }
    this.shots = this.shots.filter((s) => !s.dead);
  }

  stepLoot(dt) {
    const p = this.P;
    for (const l of this.loot) {
      l.t += dt;
      const d = Math.hypot(l.x - p.x, l.z - p.z);
      if (l.t > 0.5 && d < 3.4) { const v = dt * 9; l.x += (p.x - l.x) / d * v; l.z += (p.z - l.z) / d * v; if (d < 0.6) { l.dead = true; this.give(l.id, l.n, l.x, p.y + 1, l.z); } }
      if (l.t > 90) l.dead = true;
    }
    this.loot = this.loot.filter((l) => !l.dead);
  }

  enterRegion(quiet) {
    const r = this.world.regionAt(this.P.x, this.P.z);
    if (r === this.region) return;
    this.region = r;
    const id = REGIONS[r].id, first = !this.S.flags['in_' + id];
    this.S.flags['in_' + id] = 1;
    if (!quiet) this.emit('region', { r, first });
  }

  // ------------------------------------------------------------ progress
  learn(id) {
    const t = TECH[id];
    if (!t || this.S.tech[id] || this.P.pts < t.cost || !t.req.every((q) => this.S.tech[q])) return false;
    this.P.pts -= t.cost;
    this.S.tech[id] = 1;
    this.count('tech');
    this.emit('tech', { id });
    return true;
  }

  forge(id) {
    const g = GEAR[id], l = (this.S.gear[id] || 0) + 1, r = g?.levels[l];
    if (!r || !this.tech(r.tech) || !this.pay(r.in)) return false;
    this.S.gear[id] = l;
    this.count('gear');
    this.xp(20 * l);
    this.emit('gear', { id, l });
    return true;
  }

  eat(id) {
    const it = ITEMS[id], p = this.P;
    if (!it?.food || !this.pay({ [id]: 1 })) return false;
    p.food = Math.min(100, p.food + it.food);
    p.hp = Math.min(this.maxHp, p.hp + it.heal);
    this.count('ate');
    this.emit('eat', { id });
    return true;
  }

  feedCrew(uid, id) {
    const c = this.rec(uid), it = ITEMS[id];
    if (!c || !it?.food || !this.pay({ [id]: 1 })) return false;
    c.food = Math.min(100, c.food + it.food * 1.6);
    c.mood = Math.min(100, c.mood + (id === SP[c.sp].diet ? 8 : 3) + (it.food > 20 ? 6 : 0));
    const m = this.ally?.rec === c ? this.ally : null, st = this.crewStats(c);
    const hp = Math.min(st.hp, Math.max(0, c.hp) + st.hp * it.heal / 90);
    c.hp = hp; if (m) m.hp = hp;
    this.emit('fedcrew', { uid, id });
    return true;
  }

  stepQuest() {
    const q = QUESTS[this.S.quest];
    if (!q || !q.test(this)) return;
    this.S.quest++;
    if (q.reward) for (const [id, n] of Object.entries(q.reward)) this.give(id, n);
    this.xp(q.xp || 10);
    this.emit('quest', { id: q.id, next: QUESTS[this.S.quest]?.id });
    if (q.after) this.emit('scene', { id: q.after });
  }

  /** Plain JSON, ready to be stored. */
  save() {
    const p = this.P, S = this.S;
    for (const k of ['x', 'y', 'z', 'yaw', 'hp', 'food', 'stam', 'lvl', 'xp', 'pts']) S.player[k] = Math.round(p[k] * 1000) / 1000;
    S.rng = this.rng.s;
    const a = this.ally;
    if (a) a.rec.hp = a.hp;
    for (const [id, n] of Object.entries(S.nodes)) if (n.hp > 0 && S.time - n.t > 300) delete S.nodes[id];
    this.base.store();
    return JSON.parse(JSON.stringify(S));
  }
}

const NPC = { hp: 100, atk: 0, def: 0, h: 1.6, r: 0.35, walk: 1, run: 2, jobs: {} };
const S_coat = (s) => Math.min(2, s.S.gear.cappotto || 0);
const CIRCLE = Array.from({ length: 40 }, (_, i) => [0.5 + 0.36 * Math.cos(i / 40 * 6.283), 0.5 + 0.36 * Math.sin(i / 40 * 6.283)]);
export const SILENZIO = {
  id: 'silenzio', name: ['Il Silenzio', 'The Silence'], el: null, hp: 120, atk: 17, def: 14, walk: 1.4, run: 4.2, r: 1.3, h: 4.2, reach: 3, temper: 'bold', diet: 'bacca',
  skill: { kind: 'slam', name: ['Fermati', 'Stop'], power: 1.9, r: 5.5, cd: 5 }
};
export { hash2 };
