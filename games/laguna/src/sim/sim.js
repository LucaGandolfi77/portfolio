/**
 * The whole game without a screen: time, water, residents, animals, building, story.
 * Every random choice comes from the seeded generator, so a seed and the same inputs give the same game.
 */
import { Rng } from './rng.js';
import * as W from './world.js';
import { MATERIALS, OBJECTS, KNOWN } from '../data/items.js';
import { SPECIES, PLANTS } from '../data/species.js';
import { PEOPLE, FOLK, SIX, VILLAGE, LINES, DOOR } from '../data/people.js';
import { ARCS, OPENS, STEPS, pactObjections } from '../data/story.js';
import { SPOTS as QPOINTS } from '../data/quests.js';
import { POINTS } from '../data/feasts.js';
import { Missions } from './missions.js';
import { Calendar } from './calendar.js';
import { Events } from './events.js';
import { Bonds } from './bonds.js';
import { Works } from './works.js';

export const BELL = 110;               // seconds between two bells
export const STILL = 12;               // a wish is granted once the water has kept still this long
export const SEASON_DAYS = 4;
export const FAUNA = 14;                // most animals about at once
export const ROOM = { w: 3.4, d: 2.9 }; // half sizes of the keeper's room
export const VERSION = 2;
const WEATHER = [
  ['sereno', 'sereno', 'velato', 'pioggia', 'vento'], ['sereno', 'sereno', 'sereno', 'velato', 'vento'],
  ['sereno', 'velato', 'nebbia', 'pioggia', 'vento'], ['velato', 'nebbia', 'nebbia', 'pioggia', 'sereno']
];
const VISIT_AT = [W.PLACES.casa[0] + 1.6, W.PLACES.casa[1] + 0.8]; // where a visitor waits: beside the door, never in front of it
const dist = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);

/* ---------- fixed spots: same lagoon for everybody ---------- */
const spotRng = new Rng(4711);
function scatter(n, x0, z0, x1, z1, ok, gap) {
  const out = [];
  for (let i = 0; i < 9000 && out.length < n; i++) {
    const x = spotRng.range(x0, x1), z = spotRng.range(z0, z1), c = W.cellOf(x, z);
    if (W.kind[c] !== W.OPEN || W.deck[c] || !ok(W.ground(x, z), x, z) || out.some((p) => dist(p.x, p.z, x, z) < gap)) continue;
    if (Object.values(W.PLACES).some((p) => dist(p[0], p[1], x, z) < 1.4)) continue;
    out.push({ x, z });
  }
  return out;
}
const reach0 = W.flood(W.cellOf(...W.PLACES.ruota), 0);
const floor = (h, x, z) => h > -1.25 && h < -0.6 && W.zoneAt(x, z) === 'fondale' && reach0[W.cellOf(x, z)];
const SPOTS = {
  canna: scatter(MATERIALS.canna.spots, -40, -12, -18, 14, (h) => h > -0.2, 2.6),
  legno: scatter(MATERIALS.legno.spots, -26, 8, 40, 40, floor, 4),
  creta: scatter(MATERIALS.creta.spots, -24, -15, 26, 32, (h, x, z) => h > -1.72 && h < -1.35 && W.cellH[W.cellOf(x, z)] > W.LEVEL_Y[0] - W.WADE && reach0[W.cellOf(x, z)], 4),
  vetro: scatter(MATERIALS.vetro.spots, -14, 8, 40, 36, floor, 4),
  sale: scatter(MATERIALS.sale.spots, 18.5, -16.5, 37.5, -1.5, (h) => h < -0.18, 2.6),
  erba: scatter(MATERIALS.erba.spots, -15, 20, 17, 39, (h) => h > 0.08, 3),
  fiore: scatter(MATERIALS.fiore.spots, -15, 20, 17, 39, (h) => h > 0.16, 3),
  rete: W.BRICOLE.slice(0, MATERIALS.rete.spots).map(([x, z]) => ({ x, z })),
  // the outer lagoon comes last: everything above keeps its place
  conchiglia: scatter(MATERIALS.conchiglia.spots, 6, -62, 43, -50, (h) => h > -0.3 && h < 0.44, 2.6),
  miele: [[-52, -21.8], [-50.4, -21.2], [-49.4, -19.6], [-53.6, -22], [-50.6, -17.8], [-52.4, -18], [-54.6, -20.4]].map(([x, z]) => ({ x, z }))
};
const second = (h, x, z, k) => floor(h, x, z) && !(k === 'creta' && x > 36 && x < 39 && z > -24 && z < -21) && !(k === 'vetro' && dist(x, z, 17.8, 67.74) < 1); // reached only since the map grew: kept out so that nothing moves
for (const [k, n] of [['legno', 10], ['vetro', 12], ['creta', 6]]) for (const [x0, z0, x1, z1] of [[34, -30, 68, 40], [-66, 30, 40, 68]]) SPOTS[k].push(...scatter(n / 2, x0, z0, x1, z1, (h, x, z) => second(h, x, z, k), 5));
// the far ring
for (const [k, n] of [['legno', 12], ['vetro', 12], ['creta', 6]]) for (const [x0, z0, x1, z1] of [[70, -30, 92, 66], [-92, -30, -70, 36], [-60, 70, 66, 92]]) SPOTS[k].push(...scatter(n / 3, x0, z0, x1, z1, floor, 6));
SPOTS.piuma = [...scatter(9, -92, 36, -66, 64, (h) => h > -0.35 && h < 0.4, 4), ...scatter(4, -58, -84, -42, -68, (h) => h > 1.4, 3)];
SPOTS.canna.push(...scatter(6, -92, 36, -66, 64, (h) => h > -0.35 && h < 0.1, 4));
export const NODES = Object.entries(SPOTS).flatMap(([type, list]) => list.map((p, i) => ({ id: `${type}${i}`, type, x: p.x, z: p.z, c: W.cellOf(p.x, p.z) })));
const NODE = Object.fromEntries(NODES.map((n) => [n.id, n]));
export const FLORA = [
  { id: 'canna', x: -23.4, z: 4.6 }, { id: 'salicornia', x: -5.6, z: 28 }, { id: 'limonio', x: 10.4, z: 25.4 },
  { id: 'tamerice', x: -11.6, z: -21.6 }, { id: 'zostera', x: -5.5, z: 17.6 }, { id: 'astro', x: 1.4, z: 24.2 }
];
export const WRECK = [9.6, 17.4];

/** Can this material be taken now? */
export function nodeReady(s, n) {
  if (s.taken[n.id]) return false;
  const d = W.LEVEL_Y[s.level] - W.cellH[n.c];
  if (n.type === 'rete') return s.level === 2;
  if (n.type === 'fiore' && (s.season === 0 || s.season === 3) && +n.id.slice(5) % 3) return false;
  if (n.type === 'sale') return s.level === 0;
  if (n.type === 'miele') return true;
  return d <= W.WADE;
}

export class Sim {
  constructor(seed = 1, save = null) {
    this.events = [];
    this.fauna = []; this.folk = {}; this.undoStack = []; this.input = { x: 0, z: 0 };
    this.act = null; this.path = null; this.fid = 0;
    this.s = save || {
      v: VERSION, seed, rng: seed >>> 0, day: 1, phase: 0, t: 0, level: 1, wheel: false, season: 0, weather: 'sereno',
      player: { x: W.PLACES.molo[0], z: W.PLACES.molo[1], dir: Math.PI, in: false },
      inv: { canna: 3, legno: 2 }, knots: 0, known: [...KNOWN], placed: [], store: {}, nid: 1, taken: {},
      journal: {}, step: 0, flags: {}, arcs: {}, bottles: [], aff: {}, talked: {}, seen: {}, wishes: [], met: [], errands: [],
      log: {}, q: {}, track: null, docks: ['paese'], pact: null, auto: false, stats: { gathered: 0, built: 0, drawn: 0, turns: 0, time: 0 }
    };
    this.s.feasts ||= {}; this.s.notes ||= []; this.s.tide ??= null; // since 0.3
    this.s.evs ||= {}; this.s.ev ??= null; // since 0.4
    this.s.bond ||= {}; this.s.heart ||= []; this.s.visit ??= null; this.s.works ||= { on: null, night: null, given: {}, done: {}, said: [] }; // since 0.5
    this.rng = new Rng(1); this.rng.s = this.s.rng;
    this.waterY = W.LEVEL_Y[this.s.level];
    this.reblock();
    if (!save) { this.dawn(true); }
    for (const id of FOLK) this.folk[id] = { id, x: 0, z: 0, dir: 0, path: null, act: 'idle', hidden: false, boat: false, speed: 0, key: '' };
    for (const id of this.active()) this.openSubs(id); // missions begun before their small jobs existed
    this.assignFolk(true);
    this.populate();
    this.events.length = 0;
  }
  save() { this.s.rng = this.rng.s; return JSON.parse(JSON.stringify(this.s)); }
  emit(type, data = {}) { this.events.push({ type, ...data }); }
  drain() { const e = this.events; this.events = []; return e; }
  get step() { return STEPS[this.s.step]; }
  hearts(who) { return Math.min(5, Math.floor((this.s.aff[who] || 0) / 5)); }
  log(k, n = 1) { this.s.log[k] = (this.s.log[k] || 0) + n; }

  /* ---------- time ---------- */
  /** clock false: the world moves but the bell does not come nearer (dialogues, panels, building). */
  tick(dt, clock = true) {
    const s = this.s;
    s.stats.time += dt;
    if (clock) { s.t += dt; this.still = (this.still || 0) + dt; if (this.still >= STILL && !this.settled) { this.settled = true; this.checkWish(); } }
    if (s.t >= BELL) { s.t -= BELL; this.bell(); }
    const ty = W.LEVEL_Y[s.level], dy = ty - this.waterY;
    if (dy) this.waterY = Math.abs(dy) < 0.28 * dt ? ty : this.waterY + Math.sign(dy) * 0.28 * dt;
    this.movePlayer(dt);
    this.moveFolk(dt);
    this.moveFauna(dt);
    this.makeRoom();
    if (this.act) this.runAct(dt);
    this.noteDock();
    if (s.phase === 3 && s.t > BELL * 0.45 && s.rung !== s.day) { s.rung = s.day; this.fifth(); }
    if (s.auto && s.pact && s.level !== s.pact[s.phase] && !s.held) {
      this.autoT = (this.autoT || 0) + dt;
      if (this.autoT > 1) { this.autoT = 0; if (this.safeAt(s.pact[s.phase])) this.setLevel(s.pact[s.phase]); }
    }
  }
  bell() {
    const s = this.s;
    this.checkWish(); // the water kept to the end of the hour counts
    for (const id of Object.keys(s.taken)) if (s.taken[id] === 2) delete s.taken[id]; // what the tide brought back shows at the bell
    s.phase = (s.phase + 1) % 4; s.wheel = false;
    if (s.phase === 0) { s.day++; this.dawn(); }
    else if (this.rng.chance(0.3)) this.rollWeather();
    this.eventBell();
    this.emit('bell', { phase: s.phase });
    this.settled = this.still >= STILL; if (this.settled) this.checkWish(); this.assignFolk(); this.populate(); this.calendarBell(); this.visitBell();
  }
  rollWeather() { this.s.weather = this.rng.pick(WEATHER[this.s.season]); }
  dawn(first = false) {
    const s = this.s;
    s.season = Math.floor((s.day - 1) / SEASON_DAYS) % 4;
    s.weather = first ? 'sereno' : s.weather; if (!first) this.rollWeather();
    s.talked = {}; s.met = []; s.log = {};
    for (const id of Object.keys(s.taken)) if (['canna', 'erba', 'fiore', 'creta', 'rete', 'miele', 'piuma'].includes(NODE[id]?.type)) delete s.taken[id];
    s.wishes = [];
    if (s.step >= STEPS.indexOf('bottiglie')) {
      const who = [...SIX];
      for (let p = 0; p < 4; p++) {
        const fits = who.filter((w) => PEOPLE[w].wish[0] === p);
        const w = fits.length && this.rng.chance(0.75) ? this.rng.pick(fits) : this.rng.pick(who);
        who.splice(who.indexOf(w), 1);
        let l = PEOPLE[w].wish[1]; if (w === 'vasco' && this.rng.chance(0.5)) l = 1;
        s.wishes.push({ who: w, level: l, met: false });
      }
      this.newErrand(); if (s.day % 2) this.newErrand();
    }
    if (!first) { this.worksDawn(); this.bondsDawn(); }
  }
  /** Rest on the spot until the next bell. */
  wait() { this.still = STILL; this.s.t = 0; this.act = null; this.path = null; this.s.t = BELL - 0.001; this.tick(0.002); }
  sleep() {
    const s = this.s, day = { ...s.log }, n = s.day;
    this.act = null; this.path = null;
    while (s.day === n) { s.t = 0; this.still = STILL; this.bell(); }
    this.snapFolk(); this.emit('slept', { log: day, day: n });
  }

  /* ---------- water ---------- */
  safeAt(level) {
    if (this.s.player.in) return true;
    const c = W.cellOf(this.s.player.x, this.s.player.z);
    return W.passable(c, level) && !!W.flood(W.cellOf(...W.PLACES.ruota), level, this.blocked)[c];
  }
  /** As often as you like. The first time by hand, at the wheel; from then on the keeper's handbell calls it from anywhere. */
  canTurn() { return this.s.step >= STEPS.indexOf('ruota'); }
  atWheel() { const p = this.s.player, [x, z] = W.PLACES.ruota; return !p.in && dist(p.x, p.z, x, z) < 3; }
  canCall() { return this.s.step > STEPS.indexOf('ruota') || (this.canTurn() && this.atWheel()); }
  /** After the ending: the water goes back to following the Pact. */
  backToPact() { this.s.held = false; this.autoT = 1; }
  turn(level) {
    const s = this.s;
    if (!this.canCall() || level === s.level) return false;
    if (this.step === 'ruota' && level !== 0) return false;
    s.wheel = true; s.stats.turns++; s.held = !!s.auto; this.path = null; this.goal = null; if (this.act) { this.act = null; this.emit('cancel'); }
    this.setLevel(level);
    if (this.step === 'ruota') { this.advance('relitto'); this.emit('scene', { id: 'ruotaPrima', reveal: true }); }
    return true;
  }
  setLevel(level) {
    const s = this.s, old = s.level;
    s.level = level; this.still = 0; this.settled = false;
    for (const id of Object.keys(s.taken)) { // the tide brings things back where it covers
      const n = NODE[id]; if (n && ['legno', 'vetro', 'sale', 'conchiglia'].includes(n.type) && level > 0) s.taken[id] = 2;
    }
    this.emit('water', { from: old, to: level });
    if (!s.player.in) { // never leave the player on a cell that stopped being passable
      const c = W.cellOf(s.player.x, s.player.z);
      if (!W.passable(c, level)) { const b = W.nearestOpen(s.player.x, s.player.z, level, this.blocked); if (b >= 0) { s.player.x = W.cellX(b); s.player.z = W.cellZ(b); } }
    }
    this.assignFolk(); this.checkQuests(); this.populate();
  }
  checkWish() {
    const w = this.s.wishes[this.s.phase];
    if (!w || w.met || w.level !== this.s.level) return;
    w.met = true; this.s.met.push(w.who); this.gainKnots(1); this.like(w.who, 2); this.log('wishes');
    this.emit('wish', { who: w.who });
  }
  gainKnots(n) { this.s.knots += n; this.log('knots', n); }
  like(who, n) { const a = this.hearts(who); this.s.aff[who] = (this.s.aff[who] || 0) + n; if (this.hearts(who) > a) this.emit('closer', { who, n: this.hearts(who) }); }

  /* ---------- player ---------- */
  get boat() { const p = this.s.player; return !p.in && W.afloat(W.cellOf(p.x, p.z), this.s.level); }
  free(x, z, fromC) {
    const s = this.s;
    if (s.player.in) return Math.abs(x) < ROOM.w - 0.3 && z > -ROOM.d + 0.3 && z < ROOM.d - 0.2 && !(x < -1.5 && z < -1.2) &&
      !s.placed.some((o) => o.in && !OBJECTS[o.k].flat && !OBJECTS[o.k].seat && dist(o.x, o.z, x, z) < OBJECTS[o.k].r + 0.12);
    const c = W.cellOf(x, z);
    return c === fromC || W.canStep(fromC, c, s.level, this.blocked);
  }
  movePlayer(dt) {
    const p = this.s.player; let { x, z } = this.input, m = Math.hypot(x, z), reach = 99;
    if (m > 0.12) { this.path = null; this.goal = null; if (m > 1) { x /= m; z /= m; m = 1; } }
    else if (this.path && this.path.length) {
      const [tx, tz] = this.path[0], d = dist(p.x, p.z, tx, tz);
      if (d < 0.22) { this.path.shift(); if (!this.path.length) { this.path = null; this.arrived(); } return; }
      x = (tx - p.x) / d; z = (tz - p.z) / d; m = 1; reach = d / dt; // never step past the next bend
    } else { p.speed = 0; return; }
    if (this.act) { this.act = null; this.emit('cancel'); }
    p.sit = null;
    const boat = this.boat, c0 = W.cellOf(p.x, p.z);
    const wet = !p.in && !boat && !W.deck[c0] && W.depth(c0, this.s.level) > 0.05;
    const v = Math.min(reach, (boat ? (this.s.flags.vela ? 8.8 : 5.6) : wet ? 3.3 : 4.3) * m);
    const nx = p.x + x * v * dt, nz = p.z + z * v * dt;
    const ox = p.x, oz = p.z;
    if (this.free(nx, nz, c0)) { p.x = nx; p.z = nz; }
    else if (this.free(nx, p.z, c0)) p.x = nx;
    else if (this.free(p.x, nz, c0)) p.z = nz;
    p.speed = dist(ox, oz, p.x, p.z) / Math.max(dt, 1e-4);
    p.dir = Math.atan2(x, z);
    if (this.path) { this.stuck = p.speed < v * 0.3 ? (this.stuck || 0) + dt : 0; if (this.stuck > 0.8) { this.path = null; this.goal = null; } } // against something: give up
  }
  /** Standing still on top of somebody: step aside. */
  makeRoom() {
    const p = this.s.player; if (p.in || p.speed || p.sit || this.path) return;
    const mid = this.centrepiece(), all = FOLK.map((id) => this.folk[id]).filter((f) => !f.hidden); if (mid) all.push({ x: mid[0], z: mid[1], r: 1.15 });
    for (const f of all) { let dx = p.x - f.x, dz = p.z - f.z, d = Math.hypot(dx, dz); if (d > (f.r || 0.75)) continue; if (d < 0.01) { dx = 0; dz = d = 1; } const x = p.x + dx / d * 0.04, z = p.z + dz / d * 0.04; if (this.free(x, z, W.cellOf(p.x, p.z))) { p.x = x; p.z = z; } }
  }
  /** Tap to walk. goal: optional focus to use on arrival. */
  walkTo(x, z, goal = null) {
    const p = this.s.player;
    this.stuck = 0; this.goal = goal;
    if (goal && this.inReach(goal)) { this.path = null; this.arrived(); return true; }
    if (p.in) { this.path = [[Math.max(-ROOM.w + 0.4, Math.min(ROOM.w - 0.4, x)), Math.max(-ROOM.d + 0.4, Math.min(ROOM.d - 0.3, z))]]; return true; }
    this.path = W.route(p.x, p.z, x, z, this.s.level, this.blocked, goal ? 1.1 : 0);
    if (this.path && !this.path.length) { this.path = null; this.arrived(); return true; } // already next to it
    return !!this.path;
  }
  inReach(f) { const g = this.focus(f); return g && g.type === f.type && g.id === f.id; }
  arrived() { const g = this.goal; this.goal = null; if (g) { const f = this.focus(g); if (f && f.type === g.type && f.id === g.id) this.use(f); } }

  /** The one thing the action button would do now. */
  focus(prefer = null) {
    const s = this.s, p = s.player, list = [];
    const add = (type, id, x, z, r, bias = 0, extra = {}) => { const d = dist(p.x, p.z, x, z); if (d < r) list.push({ type, id, x, z, d: d + bias, ...extra }); };
    if (p.in) {
      add('door', 'fuori', 0, ROOM.d - 0.3, 1.1, 0);
      add('bed', 'letto', -2.3, -1.9, 1.9, 0.2);
      for (const o of s.placed) if (o.in && OBJECTS[o.k].seat) add('seat', o.id, o.x, o.z, 1.2, 0.3);
    } else {
      for (const id of FOLK) { const f = this.folk[id]; if (!f.hidden) add('talk', id, f.x, f.z, f.boat || this.boat ? 3.4 : 2.1, -0.9); }
      if (this.step === 'relitto' && s.level === 0) add('bottle', 'relitto', WRECK[0], WRECK[1], 2.2, -1);
      for (const [k, id] of Object.entries(this.spotsOpen())) if (this.spotReady(k)) add('spot', k, POINTS[k].x, POINTS[k].z, 2.6, -1.2, { quest: id });
      if (s.flags.posta && s.docks.length > 1) { const d = this.dockHere(); if (d) add('dock', d.id, d.x, d.z, 2.1, 0.4); }
      add('wheel', 'ruota', W.PLACES.ruota[0], W.PLACES.ruota[1] - 0.9, 2, -0.3);
      add('board', 'lavagna', -2.6, -6, 1.7, -0.2);
      add('door', 'casa', W.PLACES.casa[0], W.PLACES.casa[1] - 1, 1.7, 0);
      for (const n of NODES) if (nodeReady(s, n)) add('gather', n.id, n.x, n.z, n.type === 'rete' ? 2.6 : 1.5, 0, { mat: n.type });
      for (const f of this.fauna) if (!f.gone && f.state !== 'flee') add('draw', f.id, f.x, f.z, SPECIES[f.sp].r, s.journal[f.sp] ? 2.5 : 0.4, { sp: f.sp });
      for (const f of FLORA) if (!s.journal[f.id] && this.floraUp(f)) add('draw', f.id, f.x, f.z, 3, 0.6, { sp: f.id, plant: true });
      for (const o of s.placed) if (!o.in && OBJECTS[o.k].seat) add('seat', o.id, o.x, o.z, 1.3, 0.5);
    }
    if (prefer) { const m = list.find((f) => f.type === prefer.type && f.id === prefer.id); if (m) return m; }
    list.sort((a, b) => a.d - b.d);
    return list[0] || null;
  }
  floraUp(f) { const P = PLANTS[f.id], s = this.s; return P.levels.includes(s.level) && !(f.id === 'astro' && s.season !== 2 && s.season !== 1); }

  use(f) {
    if (!f || this.act) return;
    const s = this.s, p = s.player;
    this.path = null;
    if (f.x !== undefined && f.type !== 'seat') p.dir = Math.atan2(f.x - p.x, f.z - p.z);
    if (f.type === 'gather') this.act = { type: 'gather', t: 0, dur: 0.95, f };
    else if (f.type === 'draw') { this.act = { type: 'draw', t: 0, dur: f.plant ? 2.2 : 3.4, f }; this.emit('drawing', { sp: f.sp }); }
    else if (f.type === 'bottle') { this.act = { type: 'gather', t: 0, dur: 1.1, f }; }
    else if (f.type === 'spot') { this.act = { type: 'gather', t: 0, dur: 1.4, f }; }
    else if (f.type === 'dock') this.emit('dock', { id: f.id });
    else if (f.type === 'talk') this.talk(f.id);
    else if (f.type === 'wheel') this.emit('wheel');
    else if (f.type === 'board') this.emit('board');
    else if (f.type === 'bed') this.emit('bed');
    else if (f.type === 'door') this.door();
    else if (f.type === 'seat') { const o = s.placed.find((q) => q.id === f.id); p.x = o.x; p.z = o.z; p.dir = o.r; p.sit = o.id; p.speed = 0; this.emit('sit'); }
  }
  door() {
    const p = this.s.player;
    if (p.in) { p.in = false; p.x = W.PLACES.casa[0]; p.z = W.PLACES.casa[1]; p.dir = 0; } else { p.in = true; p.x = 0; p.z = ROOM.d - 0.9; p.dir = Math.PI; }
    this.path = null; p.sit = null; this.emit('door', { in: p.in });
  }
  runAct(dt) {
    const a = this.act, s = this.s;
    a.t += dt;
    if (a.type === 'draw' && !a.f.plant) {
      const b = this.fauna.find((q) => q.id === a.f.id);
      if (!b || b.gone || b.state === 'flee') { this.act = null; this.emit('fled', { sp: a.f.sp }); return; }
      s.player.dir = Math.atan2(b.x - s.player.x, b.z - s.player.z);
    }
    if (a.t < a.dur) return;
    this.act = null;
    if (a.f.type === 'bottle') { this.bottle('relitto'); this.advance('lettera'); this.emit('scene', { id: 'relitto' }); return; }
    if (a.f.type === 'spot') { this.useSpot(a.f.id); return; }
    if (a.type === 'gather') {
      const n = NODE[a.f.id]; if (!nodeReady(s, n)) return;
      const k = n.type === 'sale' ? 2 : 1;
      s.taken[n.id] = 1; s.inv[n.type] = (s.inv[n.type] || 0) + k; s.stats.gathered += k; this.log('gathered', k);
      this.emit('got', { mat: n.type, n: k, x: n.x, z: n.z });
    } else {
      const sp = a.f.sp, d = dist(s.player.x, s.player.z, a.f.x, a.f.z), R = a.f.plant ? 3 : SPECIES[sp].r;
      const strokes = a.f.plant ? 3 : d < R * 0.45 ? 3 : d < R * 0.72 ? 2 : 1, old = s.journal[sp];
      s.journal[sp] = { n: (old?.n || 0) + 1, strokes: Math.max(strokes, old?.strokes || 0), day: old?.day || s.day, phase: s.phase, level: s.level, season: s.season };
      if (!old) { s.stats.drawn++; this.log('drawn'); this.gainKnots(1); }
      const b = this.fauna.find((q) => q.id === a.f.id); if (b) b.done = true;
      this.emit('drew', { sp, fresh: !old, strokes, better: old && strokes > old.strokes });
      this.checkQuests();
    }
  }

  /* ---------- residents ---------- */
  spotFor(id) {
    const s = this.s, P = PEOPLE[id];
    if (id === 'nives' && !s.flags.nives && this.step !== 'isola') return null;
    const after = s.flags.fineDay === s.day; // the night of the feast, before and after the last scene
    if (VILLAGE.includes(id) && s.phase === 3 && (after || (this.step === 'festa' && id !== 'nives'))) { const i = VILLAGE.indexOf(id), a = (after && id === 'nives' ? VILLAGE.indexOf('ide') + 0.5 : i) / 7 * 6.283 + 0.5; return [[W.PLACES.piazza[0] + Math.sin(a) * 3.1, W.PLACES.piazza[1] + 0.6 + Math.cos(a) * 2.6], after && id === 'nives' ? 'look' : i % 2 ? 'react' : 'talk']; }
    if (VILLAGE.includes(id) && this.feastNow()) { const a = VILLAGE.indexOf(id) / 7 * 6.283 + 0.5; return [[W.PLACES.piazza[0] + Math.sin(a) * 3.3, W.PLACES.piazza[1] + 0.6 + Math.cos(a) * 3], VILLAGE.indexOf(id) % 2 ? 'react' : 'talk']; }
    if (id === 'ettore' && this.eventNow() === 'nebbione' && this.eventLeft().length) return [[11.6, 16.6], 'look']; // lost in the fog
    if (this.visitNow() === id) return [VISIT_AT, 'look'];
    if (this.step === 'arrivo' && id === 'ettore') return [W.PLACES.moloAlto, 'idle'];
    if (id === 'nives' && s.flags.fine && s.day % 2 === 0 && s.phase === 2) return [W.PLACES.ide, 'sit'];
    if (s.flags.fratelli && (id === 'bruna' || id === 'ettore') && s.phase === 2) return [id === 'bruna' ? W.PLACES.tavolo : [W.PLACES.tavolo[0] + 1.5, W.PLACES.tavolo[1]], 'sit'];
    const d = P.day[s.phase]; if (d.any === 'dentro' && !d[s.level]) return null;
    const e = d[s.level] || d.any;
    return e === 'dentro' ? null : [W.PLACES[e[0]], e[1]];
  }
  assignFolk(snap = false) {
    const s = this.s;
    for (const id of FOLK) {
      const f = this.folk[id], t = this.spotFor(id), key = JSON.stringify(t) + s.level;
      if (f.key === key && !snap) continue;
      const wasHidden = f.hidden || !f.key;
      f.key = key;
      if (!t) { f.goHome = !snap && !f.hidden; if (!f.goHome) f.hidden = true; const home = W.PLACES[DOOR[id]]; f.to = home; f.next = 'idle'; if (f.goHome) this.sendFolk(f); continue; }
      f.goHome = false; f.to = t[0]; f.next = t[1];
      if (snap || f.x === 0) { this.land(f); }
      else { if (wasHidden) { const h = W.PLACES[DOOR[id]]; f.x = h[0]; f.z = h[1]; f.hidden = false; }
        if (this.visitNow() === id && dist(f.x, f.z, ...VISIT_AT) > 25) { f.x = W.PLACES.giardino[0]; f.z = W.PLACES.giardino[1]; } /* the boat ride is taken for granted */ this.sendFolk(f); }
    }
  }
  land(f) {
    f.hidden = false; f.path = null; f.act = f.next; f.speed = 0;
    const b = W.nearestOpen(f.to[0], f.to[1], this.s.level, this.blocked), c = W.cellOf(...f.to);
    if (b === c || b < 0) { f.x = f.to[0]; f.z = f.to[1]; } else { f.x = W.cellX(b); f.z = W.cellZ(b); }
    if (f.goHome) { f.hidden = true; f.goHome = false; }
    f.dir = Math.sin(f.x * 7 + f.z) * 0.7;
  }
  snapFolk() { for (const id of FOLK) { const f = this.folk[id]; if (f.path || f.goHome) this.land(f); } }
  sendFolk(f) { f.path = W.route(f.x, f.z, f.to[0], f.to[1], this.s.level, this.blocked); if (!f.path) this.land(f); }
  moveFolk(dt) {
    for (const id of FOLK) {
      const f = this.folk[id]; if (f.hidden) continue;
      f.boat = W.afloat(W.cellOf(f.x, f.z), this.s.level);
      if (f.talking > 0) { f.talking -= dt; f.speed = 0; continue; }
      if (!f.path) { f.speed = 0; continue; }
      f.act = 'walk';
      const [tx, tz] = f.path[0], d = dist(f.x, f.z, tx, tz), v = f.boat ? 3 : 1.75;
      if (d <= v * dt) { f.x = tx; f.z = tz; f.path.shift(); if (!f.path.length) { f.path = null; f.act = f.next; f.speed = 0; if (f.goHome) { f.hidden = true; f.goHome = false; } } continue; }
      f.x += (tx - f.x) / d * v * dt; f.z += (tz - f.z) / d * v * dt; f.dir = Math.atan2(tx - f.x, tz - f.z); f.speed = v;
    }
  }

  /* ---------- talking ---------- */
  advance(step) { this.s.step = STEPS.indexOf(step); this.emit('step', { step }); }
  bottle(who) { if (!this.s.bottles.includes(who)) { this.s.bottles.push(who); this.emit('bottle', { n: this.s.bottles.length }); } if (this.step === 'bottiglie' && this.s.bottles.length >= 6 && this.s.flags.fratelli) this.advance('ide2'); }
  has(cost) { return Object.entries(cost).every(([k, n]) => (this.s.inv[k] || 0) >= n); }
  pay(cost) { for (const [k, n] of Object.entries(cost)) this.s.inv[k] -= n; }
  talk(who) {
    const s = this.s, f = this.folk[who], p = s.player;
    f.dir = Math.atan2(p.x - f.x, p.z - f.z); f.talking = 1.5;
    const scene = (id, extra = {}) => { this.emit('scene', { id, who, ...extra }); };
    if (!s.talked[who]) { s.talked[who] = 1; this.like(who, 1); this.log('talked'); }
    const st = this.step;
    if (st === 'arrivo' && who === 'ettore') { this.advance('perno'); return scene('arrivo'); }
    if (st === 'perno' && who === 'ide') { this.advance('ruota'); return scene('perno'); }
    if (st === 'lettera' && who === 'ide') { this.advance('bottiglie'); this.gainKnots(2); s.flags.need_ide = 1; this.dawnWishesNow(); return scene('lettera'); }
    if (st === 'ide2' && who === 'ide') { this.advance('isola'); this.assignFolk(); return scene('ide2'); }
    if (st === 'isola' && who === 'nives') { s.flags.nives = 1; s.flags.isola = 1; this.advance('patto'); return scene('isola'); }
    if (st === 'festa' && s.phase === 3 && who !== 'nives') { this.finish(); return scene('festa', { end: true }); }
    if (st === 'dopo' && who === 'nives' && !s.flags.dono) { s.flags.dono = 1; s.store.cannocchiale = 1; return scene('dono'); }
    if (st === 'bottiglie') {
      const arc = ARCS[who], a = s.arcs[who] || 0;
      if (arc && a === 0 && this.arcOpen(who)) { s.arcs[who] = 1; return scene(who + '1'); }
      if (arc?.todo && a === 1 && this.has(arc.bring) && !this.arcReady(who)) return this.emit('say', { who, todo: true });
      if (arc && a === 1 && this.arcReady(who) && !this.waterOk(who)) return this.emit('say', { who });
      if (arc && a === 1 && this.arcReady(who)) {
        if (arc.bring) this.pay(arc.bring);
        s.arcs[who] = 2; s.flags['need_' + who] = 1; s.arcDay = s.day; this.gainKnots(3); this.like(who, 5); this.bottle(who); return scene(who + '2');
      }
      if (this.peace()) {
        if (who === 'bruna' && !s.flags.sale) { s.flags.sale = 1; return scene('sale'); }
        if (who === 'ettore' && s.flags.sale && !s.flags.lettere) { s.flags.lettere = 1; return scene('saleDato'); }
        if (who === 'bruna' && s.flags.lettere && !s.flags.fratelli) { s.flags.fratelli = 1; this.gainKnots(3); this.like('bruna', 5); this.like('ettore', 5); this.bottle('relitto'); this.assignFolk(); return scene('lettereDate'); }
      }
    }
    if (this.talkFeast(who) || this.talkQuest(who) || this.talkWork(who) || this.talkBond(who)) return;
    const e = s.errands.find((q) => q.who === who);
    if (e && this.errandReady(e)) {
      if (e.kind === 'bring') this.pay({ [e.x]: e.n });
      s.errands.splice(s.errands.indexOf(e), 1); this.gainKnots(2); this.like(who, 3); this.log('errands');
      return this.emit('errand', { who, e, done: true });
    }
    if (e && !e.told) { e.told = 1; return this.emit('errand', { who, e, done: false }); }
    this.emit('line', { who, i: this.pickLine(who) });
  }
  arcOpen(who) { const s = this.s; return s.bottles.length >= OPENS[who] && !(s.arcDay === s.day && s.bottles.length > 2 && !Object.values(s.arcs).includes(1) && s.bottles.length % 2); }
  /** All five letters are out: brother and sister can talk, from the next morning. */
  peace() { const s = this.s; return s.bottles.length >= 6 && s.day > (s.arcDay || 0); }
  /** Who has something for the player now: 'new' to tell, 'ready' to receive, 'wait' = still gathering. */
  lead(who) {
    const s = this.s, st = this.step, one = { arrivo: 'ettore', perno: 'ide', lettera: 'ide', ide2: 'ide', isola: 'nives' }[st];
    if (one) return one === who ? 'new' : null;
    if (st === 'festa') return s.phase === 3 && who === 'ide' ? 'new' : null;
    if (st === 'dopo' && who === 'nives' && !s.flags.dono) return 'new';
    if (st === 'bottiglie' && ARCS[who]) { const a = s.arcs[who] || 0; if (a === 1) return !this.arcReady(who) ? 'wait' : this.waterOk(who) ? 'ready' : 'water'; if (a === 0 && this.arcOpen(who)) return 'new'; }
    if (st === 'bottiglie' && this.peace()) { if (who === 'bruna' && (!s.flags.sale || (s.flags.lettere && !s.flags.fratelli))) return 'new'; if (who === 'ettore' && s.flags.sale && !s.flags.lettere) return 'new'; }
    const fl = this.feastLead(who); if (fl) return fl;
    const m = this.questWith(who); if (m) return { offer: 'new', ready: 'ready', choose: 'ready', wait: 'wait' }[m[1]];
    const e = s.errands.find((q) => q.who === who); if (e && this.errandReady(e)) return 'ready';
    return this.workLead(who) || this.bondLead(who);
  }
  arcReady(who) { const a = ARCS[who]; return (!a.spot || !!this.s.flags[`spot_${a.spot}`]) && (a.draw ? this.drawn() >= a.draw && !!this.s.journal[a.must] : this.has(a.bring)); }
  drawn() { return Object.keys(this.s.journal).filter((k) => SPECIES[k]).length; }
  waterOk(who) { const L = ARCS[who].level; return !L || L.includes(this.s.level); }
  /** Next bell at which a resident is outdoors, with the water as it is now. */
  nextSeen(who) { const s = this.s, p = s.phase; let out = null; for (let i = 1; i < 4 && out === null; i++) { s.phase = (p + i) % 4; if (this.spotFor(who)) out = s.phase; } s.phase = p; return out; }
  dawnWishesNow() { const log = this.s.log, w = this.s.weather, t = this.s.talked; this.dawn(true); this.s.log = log; this.s.weather = w; this.s.talked = t; for (let p = 0; p < this.s.phase; p++) this.s.wishes[p].past = true; }
  matches(c, who) {
    const s = this.s;
    for (const [k, v] of Object.entries(c || {})) {
      const ok = k === 'level' ? s.level === v : k === 'phase' ? s.phase === v : k === 'weather' ? s.weather === v : k === 'season' ? s.season === v :
        k === 'placed' ? s.placed.some((o) => o.k === v && !o.in) : k === 'drew' ? !!s.journal[v] : k === 'met' ? s.met.includes(who) :
        k === 'mem' ? true : k === 'bell' ? s.flags.campana === v : k === 'work' ? !!s.works.done[v] : k === 'heard' ? (s.bond[who]?.n || 0) >= v :
        k === 'flag' ? !!s.flags[v] : k === 'noflag' ? !s.flags[v] : k === 'aff' ? this.hearts(who) >= v : k === 'quest' ? this.questDone(v) : k === 'step' ? s.step >= v : false;
      if (!ok) return false;
    }
    return true;
  }
  pickLine(who) {
    const s = this.s, seen = (s.seen[who] ||= []);
    const fit = LINES[who].map((l, i) => i).filter((i) => this.matches(LINES[who][i].c, who));
    let left = fit.filter((i) => !seen.includes(i));
    if (!left.length) { s.seen[who] = seen.slice(-2).filter((i) => fit.length > 2 && fit.includes(i)); left = fit.filter((i) => !s.seen[who].includes(i)); }
    const w = (i) => { const c = LINES[who][i].c || {}; return Object.keys(c).length + (c.mem ? 2 : 0); }, /* what they remember of you comes first */ best = Math.max(...left.map(w));
    const i = this.rng.pick(left.filter((q) => w(q) >= best - (best > 1 ? 0 : 1)));
    s.seen[who].push(i);
    return i;
  }
  newErrand() {
    const s = this.s; if (s.errands.length >= Math.max(1, Math.min(this.step === 'dopo' ? 3 : 2, 3 - this.busy(), 5 - this.busy() - this.offered().length))) return; // small favours make room for the big ones
    const who = this.rng.pick(SIX.filter((w) => !s.errands.some((e) => e.who === w)));
    const undrawn = Object.keys(SPECIES).filter((k) => !s.journal[k] && (s.flags.posta || !['mare', 'lido', 'bosco'].includes(SPECIES[k].home)) && (!SPECIES[k].seasons || SPECIES[k].seasons.includes(s.season)) && !s.errands.some((e) => e.x === k));
    if (undrawn.length && this.rng.chance(0.4)) s.errands.push({ who, kind: 'draw', x: this.rng.pick(undrawn), n: 1 });
    else { const x = this.rng.chance(0.5) ? PEOPLE[who].likes : this.rng.pick(Object.keys(MATERIALS).filter((k) => s.flags.posta || !['conchiglia', 'miele', 'piuma'].includes(k))); s.errands.push({ who, kind: 'bring', x, n: x === 'rete' || x === 'creta' ? 2 : 3 }); }
  }
  errandReady(e) { return e.kind === 'draw' ? !!this.s.journal[e.x] : (this.s.inv[e.x] || 0) >= e.n; }
  patterns(who) { return Object.keys(OBJECTS).filter((k) => OBJECTS[k].by === who && OBJECTS[k].knots && !this.s.known.includes(k)); }
  learn(k) {
    const s = this.s, o = OBJECTS[k];
    if (!o || s.known.includes(k) || s.knots < o.knots) return false;
    s.knots -= o.knots; s.known.push(k); this.emit('learnt', { k }); return true;
  }
  needsKnown() { return SIX.filter((w) => this.s.flags['need_' + w]); }
  signPact(p) {
    if (this.step !== 'patto') return null;
    const no = pactObjections(p);
    if (!no.length) { this.s.pact = [...p]; this.advance('festa'); this.emit('scene', { id: 'pattoOk' }); this.assignFolk(); }
    return no;
  }
  finish() { const s = this.s; s.flags.fine = 1; s.flags.fineDay = s.day; s.flags.nives = 1; s.auto = true; this.advance('dopo'); this.assignFolk(true); }

  /* ---------- building ---------- */
  reblock() {
    this.blocked = new Set();
    for (const o of this.s.placed) if (!o.in) for (const c of this.cellsOf(o)) this.blocked.add(c);
  }
  cellsOf(o) {
    const O = OBJECTS[o.k]; if (O.flat || O.seat || O.floats) return [];
    const out = [W.cellOf(o.x, o.z)];
    if (O.r > 0.6) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const c = W.cellOf(o.x + dx, o.z + dz); if (dist(W.cellX(c), W.cellZ(c), o.x, o.z) < O.r) out.push(c); }
    return out;
  }
  canPlace(k, x, z, inside, skip = 0) {
    const s = this.s, O = OBJECTS[k];
    if (s.placed.some((o) => o.id !== skip && !!o.in === !!inside && !(OBJECTS[o.k].flat !== O.flat) && dist(o.x, o.z, x, z) < (OBJECTS[o.k].r + O.r) * 0.85)) return 'occupato';
    if (inside) return Math.abs(x) < ROOM.w - O.r * 0.8 && Math.abs(z) < ROOM.d - O.r * 0.8 && !(x < -1.3 && z < -1) && !(Math.abs(x) < 0.8 && z > ROOM.d - 1.2) ? null : 'spazio';
    const c = W.cellOf(x, z);
    if (O.floats) return W.kind[c] === W.OPEN && !W.deck[c] && W.cellH[c] < 0.3 ? null : 'acqua';
    if (W.kind[c] !== W.OPEN || W.deck[c] || W.BUILDINGS.some((b) => W.inBox(b, x, z, O.r * 0.7 + 0.1))) return 'spazio';
    if (W.cellH[c] < 1.02) return 'bagnato';
    if (Object.values(W.PLACES).some((p) => dist(p[0], p[1], x, z) < 1 + O.r * 0.5) || W.DOCKS.some((d) => dist(d.x, d.z, x, z) < 1 + O.r * 0.5) || Object.values(QPOINTS).some((d) => dist(d.x, d.z, x, z) < 0.7 + O.r * 0.5)) return 'passaggio';
    if (dist(s.player.x, s.player.z, x, z) < O.r + 0.25 && !O.flat && !O.seat) return 'spazio';
    const mine = this.cellsOf({ k, x, z }); if (!mine.length) return null;
    const b = new Set(); for (const o of s.placed) if (!o.in && o.id !== skip) for (const q of this.cellsOf(o)) b.add(q);
    for (const q of mine) b.add(q);
    const start = W.cellOf(...W.PLACES.ruota), pc = W.cellOf(s.player.x, s.player.z);
    const base = [0, 1, 2].map((l) => W.flood(start, l, this.blocked));
    for (const l of [0, 1, 2]) {
      const seen = W.flood(start, l, b);
      for (const q of Object.values(W.PLACES)) { const t = W.cellOf(...q); if (base[l][t] && !seen[t]) return 'passaggio'; }
      if (!s.player.in && base[l][pc] && !seen[pc]) return 'passaggio';
    }
    return null;
  }
  /** What to do to take the last building action back; the rest of the bag is never touched. */
  remember(u) { this.undoStack.push(u); if (this.undoStack.length > 20) this.undoStack.shift(); }
  affordable(k) { return (this.s.store[k] || 0) > 0 || (OBJECTS[k].cost && this.s.known.includes(k) && this.has(OBJECTS[k].cost)); }
  place(k, x, z, r, inside = this.s.player.in) {
    const s = this.s;
    if (!this.affordable(k) || this.canPlace(k, x, z, inside)) return false;
    const stored = s.store[k] > 0, id = s.nid++;
    if (stored) s.store[k]--; else this.pay(OBJECTS[k].cost);
    this.remember({ op: 'place', id, stored });
    s.placed.push({ id, k, x: +x.toFixed(2), z: +z.toFixed(2), r: +r.toFixed(3), in: !!inside });
    s.stats.built++; this.log('built'); this.reblock(); this.emit('placed', { k }); this.checkQuests();
    return true;
  }
  movePlaced(id, x, z, r) {
    const o = this.s.placed.find((q) => q.id === id); if (!o || this.canPlace(o.k, x, z, o.in, id)) return false;
    this.remember({ op: 'move', id, x: o.x, z: o.z, r: o.r }); Object.assign(o, { x: +x.toFixed(2), z: +z.toFixed(2), r: +r.toFixed(3) }); this.reblock(); this.emit('placed', { k: o.k, moved: true }); return true;
  }
  pick(id) {
    const s = this.s, i = s.placed.findIndex((q) => q.id === id); if (i < 0) return false;
    const [o] = s.placed.splice(i, 1); this.remember({ op: 'pick', o: { ...o } }); s.store[o.k] = (s.store[o.k] || 0) + 1; if (s.player.sit === id) s.player.sit = null; this.reblock(); this.emit('picked', { k: o.k }); return true;
  }
  undo() {
    const s = this.s, u = this.undoStack.pop(); if (!u) return false;
    if (u.op === 'place') {
      const i = s.placed.findIndex((q) => q.id === u.id); if (i < 0) return false; const [o] = s.placed.splice(i, 1);
      if (u.stored) s.store[o.k] = (s.store[o.k] || 0) + 1; else for (const [k, n] of Object.entries(OBJECTS[o.k].cost)) s.inv[k] = (s.inv[k] || 0) + n;
    } else if (u.op === 'move') { const o = s.placed.find((q) => q.id === u.id); if (!o || this.canPlace(o.k, u.x, u.z, o.in, o.id)) return false; Object.assign(o, { x: u.x, z: u.z, r: u.r }); }
    else { if (!(s.store[u.o.k] > 0) || this.canPlace(u.o.k, u.o.x, u.o.z, u.o.in)) return false; s.store[u.o.k]--; s.placed.push(u.o); }
    s.player.sit = null; this.reblock();
    if (!this.s.player.in) { const p = this.s.player, c = W.cellOf(p.x, p.z); if (this.blocked.has(c)) { const b = W.nearestOpen(p.x, p.z, this.s.level, this.blocked); p.x = W.cellX(b); p.z = W.cellZ(b); } }
    this.emit('undone'); return true;
  }

  /* ---------- animals ---------- */
  fits(sp) { const S = SPECIES[sp], s = this.s; return S.levels.includes(s.level) && S.phases.includes(s.phase) && (!S.seasons || S.seasons.includes(s.season)); }
  homeSpot(home) {
    const s = this.s, r = this.rng, Y = W.LEVEL_Y[s.level];
    if (home === 'palo') {
      const perch = s.placed.filter((o) => !o.in && OBJECTS[o.k].perch);
      if (perch.length && r.chance(0.6)) { const o = r.pick(perch); return { x: o.x, z: o.z, y: W.ground(o.x, o.z) + 1.42, still: true }; }
      const b = r.pick(W.BRICOLE); return { x: b[0], z: b[1], y: 2.35, still: true };
    }
    const zone = { saline: [18, -17, 38, -1], canneto: [-38, -10, -19, 13], barena: [-14, 20, 16, 38], mare: [2, -47, 46, -37], lido: [5, -61, 44, -50], bosco: [-65, 13, -51, 31] }[home] || [-30, -16, 38, 38];
    for (let i = 0; i < 260; i++) {
      const x = r.range(zone[0], zone[2]), z = r.range(zone[1], zone[3]), c = W.cellOf(x, z);
      if (W.kind[c] === W.SOLID || W.deck[c] || this.fauna.some((f) => dist(f.x, f.z, x, z) < 6) || dist(x, z, s.player.x, s.player.z) < 9) continue;
      const d = Y - W.ground(x, z);
      if (home === 'mare' ? d > 1.3 : home === 'lido' ? d < 0.3 && W.ground(x, z) < 0.5 && W.ground(x, z) > -0.7 : home === 'bosco' ? d < -0.2 : home === 'acqua' ? d > 0.75 && dist(x, z, 0, 5) < 34 : home === 'secca' ? d < 0.05 && d > -0.6 : home === 'basso' ? d > 0.04 && d < 0.4 : home === 'canneto' ? d < 0.95 : d < 0.42) return { x, z };
    }
    return null;
  }
  populate() {
    const all = Object.keys(SPECIES).filter((k) => this.fits(k));
    this.fauna = this.fauna.filter((f) => !f.gone && this.fits(f.sp) && this.stands(f));
    // first what somebody asked for, then what the notebook is missing; one of each before any second one
    const want = this.wanted(), rank = (k) => (want.includes(k) ? 0 : this.s.journal[k] ? 2 : 1);
    all.sort((a, b) => rank(a) - rank(b));
    for (const max of [1, 2]) for (const sp of all) {
      if (this.fauna.length >= FAUNA || (max === 2 && this.s.journal[sp]) || this.fauna.filter((f) => f.sp === sp).length >= max) continue;
      const h = this.homeSpot(SPECIES[sp].home); if (!h) continue;
      this.fauna.push({ id: `f${this.fid++}`, sp, x: h.x, z: h.z, y: h.y, hx: h.x, hz: h.z, still: !!h.still, dir: this.rng.range(0, 6.28), state: 'idle', t: this.rng.range(1, 4), fear: 0, gone: false });
    }
  }
  stands(f) {
    if (f.still) return true; const h = SPECIES[f.sp].home, d = W.LEVEL_Y[this.s.level] - W.ground(f.x, f.z);
    return h === 'mare' ? d > 1.2 : h === 'lido' ? d < 0.4 : h === 'bosco' ? d < 0 : h === 'acqua' ? d > 0.7 : h === 'secca' ? d < 0.1 : h === 'canneto' ? d < 0.95 : d < 0.45;
  }
  moveFauna(dt) {
    const p = this.s.player, noisy = p.in ? 0 : p.speed || 0;
    for (const f of this.fauna) {
      if (f.gone) continue;
      const S = SPECIES[f.sp], d = dist(f.x, f.z, p.x, p.z);
      if (f.state === 'flee') { f.t -= dt; f.x += Math.sin(f.dir) * 6 * dt; f.z += Math.cos(f.dir) * 6 * dt; if (f.t < 0) f.gone = true; continue; }
      const near = Math.max(0, 1 - d / (S.r * 0.95));
      if (near > 0 && noisy > 0.6) f.fear += near * (noisy / 4.3) * S.shy * dt * 1.35; else f.fear = Math.max(0, f.fear - dt * 0.3);
      if (f.fear > 1) { f.state = 'flee'; f.t = 2.6; f.dir = Math.atan2(f.x - p.x, f.z - p.z); this.emit('flee', { sp: f.sp, id: f.id }); continue; }
      const watched = this.act && this.act.type === 'draw' && this.act.f.id === f.id;
      f.t -= dt;
      if (f.t < 0) { f.state = f.state === 'idle' && !f.still && !watched ? 'move' : 'idle'; f.t = this.rng.range(1.5, 4.5) * (f.state === 'idle' ? 1.6 : 1); if (f.state === 'move') f.dir = dist(f.x, f.z, f.hx, f.hz) > (S.home === 'mare' ? 7 : 3) ? Math.atan2(f.hx - f.x, f.hz - f.z) : this.rng.range(0, 6.28); }
      if (f.state === 'move' && !watched) {
        const v = S.home === 'mare' ? 2.4 : S.home === 'acqua' ? 0.9 : S.rig === 'star' ? 0.02 : 0.55, x = f.x + Math.sin(f.dir) * v * dt, z = f.z + Math.cos(f.dir) * v * dt, o = { ...f, x, z };
        if (this.stands(o) && W.kind[W.cellOf(x, z)] !== W.SOLID) { f.x = x; f.z = z; } else f.t = 0;
      }
    }
  }
}
Object.assign(Sim.prototype, Missions, Calendar, Events, Bonds, Works);
