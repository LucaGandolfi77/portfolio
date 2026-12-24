/** Everything that lasts longer than a hunt: missions, people, doors, skills, trade, weather, saves. No pixels here either. */
import { LESSON } from './machine.js';
import { tend } from './after.js';
import { QUESTS, MAIN, SIDE, NPCS, CONTRACTS, SKILLS, UPGRADES, OUTFITS, need, ACCORD } from '../data/quests.js';
import { DIALOGUE } from '../data/story.js';
import { ITEMS } from '../data/items.js';
import { DAY } from '../data/rules.js';
import { clamp, damp, dist2, yawTo } from '../core/math.js';
import { BASE_STAT } from './sim.js';
import { hostile } from './machine.js';

export const SAVE_VERSION = 2;
const RARE = ['lente', 'bombola', 'valvola', 'canna'], COMMON = ['ottone', 'ferro', 'vetro', 'gomma', 'legno', 'seta', 'setole'];

const ORGAN = { x: 150, y: 0, z: 301 };
/** Out of breath and waiting to be taken apart, near enough to matter. */
const fallen = (m) => m.state === 'stall' && !m.asleep && !m.tuned && !m.def.boss;

export class Quests {
  constructor(sim) {
    this.sim = sim; sim.quests = this; sim.gainXp = (n) => this.gainXp(n); sim.extraPrompts = (p) => this.offers(p); sim.extraAct = (q) => this.act(q); sim.keys = {}; sim.picked = new Map(); sim.friends ??= {};
    this.state = {}; this.track = null; this.flags = {}; this.doors = new Set(); this.ears = new Set(); this.camps = new Set(); this.chests = new Set(); this.xp = 0; this.level = 1; this.points = 0; this.skills = new Set(); this.up = {}; this.outfit = 'lavoro'; this.outfits = new Set(['lavoro']); this.contracts = {}; this.dead = []; this.sky = { t: 200, fog: 0.15, rain: 0, k: 'clear' }; this.crafted = 0; this.playtime = 0; this.ending = null;
    sim.layout.herbs.forEach((h, i) => { h.i = i; }); sim.checkpoint = null; this.restat();
  }
  begin() { this.start('m1'); }

  // ── missions ──────────────────────────────────────────────────────────────
  start(id) { if (this.state[id]) return; this.state[id] = { i: 0, n: 0, got: [] }; if (QUESTS[id].main || !this.track || this.done(this.track)) this.track = id; this.sim.emit('quest', { id, k: 'start' }); this.enter(id); }
  done(id) { return !!this.state[id]?.done; }
  on(id) { return this.state[id] && !this.state[id].done; }
  stepOf(id) { return this.on(id) ? QUESTS[id].steps[this.state[id].i] : null; }
  /** What has to be true when a step begins. */
  enter(id) {
    const s = this.stepOf(id), S = this.state[id], sim = this.sim; if (!s) return; S.n = 0; S.got = []; if (s.bark) sim.emit('bark', { k: s.bark }); if (s.tip) sim.emit('tip', { k: s.tip });
    if (s.k === 'say') this.say(s.d, () => this.advance(id), s.who); else if (s.k === 'ending') sim.emit('ending', { n: Object.keys(sim.friends).length, of: ACCORD });
    else if (s.k === 'boss') this.raise(id, s); else if (['hunt', 'hear', 'break', 'lesson'].includes(s.k)) this.ensure(s.kind); else if (s.k === 'ride') this.ensure('staffetta'); else if (s.k === 'gather') S.n = Math.min(s.n, sim.bag[s.item] || 0);
    sim.emit('goal');
  }
  raise(id, s) { const p = this.sim.player; if (p.state === 'ground') this.sim.checkpoint = { x: p.x, y: p.y, z: p.z, yaw: p.yaw }; if (this.sim.boss && !this.sim.boss.over && this.sim.boss.m.kind === s.kind) return; const { x, z, y, yaw } = s.at; this.sim.machines = this.sim.machines.filter((m) => !m.def.boss); this.sim.bossFight(s.kind, { x, z, y: y || 0, yaw, arena: s.arena, adds: s.adds, points: [[x, z]], onEnd: () => { if (this.stepOf(id) === s) this.advance(id); } }); }
  advance(id) {
    const Q = QUESTS[id], S = this.state[id], s = Q.steps[S.i]; if (!s || S.done) return; if (s.give) this.give(s.give); if (s.k === 'gather') this.sim.bag[s.item] -= s.n; S.i++;
    if (S.i >= Q.steps.length) { S.done = true; this.gainXp(Q.xp); this.sim.coins += Q.coins; this.sim.emit('quest', { id, k: 'done', xp: Q.xp, coins: Q.coins }); if (Q.next) this.start(Q.next); else if (this.track === id) this.track = this.current(); } else this.enter(id);
    this.sim.emit('goal'); this.save();
  }
  current() { return MAIN.find((q) => this.on(q)) || SIDE.find((q) => this.on(q)) || null; }
  give(g) { const sim = this.sim; for (const [k, v] of Object.entries(g)) { if (k === 'key') { this.doors.add(v); sim.emit('got', { k: 'key', v }); } else if (k === 'rank') { sim.keys[v] = true; sim.emit('got', { k: 'rank', v }); } else if (k === 'outfit') { this.outfits.add(v); this.wear(v); sim.emit('got', { k: 'outfit', v }); } else sim.gain(k, v); } }
  /** News from the hunt. */
  heard(t, d) {
    for (const id in this.state) { const s = this.stepOf(id), S = this.state[id]; if (!s) continue; let hit = false;
      if (t === 'finish' && s.k === 'lesson') hit = s.kind === d.kind; if (t === 'finish' && s.k === 'hunt') hit = s.kind === d.kind && (!s.how || s.how === d.how);
      if (t === 'break' && s.k === 'break') hit = s.kind === d.kind && s.part === d.part;
      if (hit && ++S.n >= (s.n || 1)) this.advance(id); else if (hit) this.sim.emit('goal'); }
    for (const c in this.contracts) { const C = CONTRACTS[c], K = this.contracts[c]; if (K.done || C.kind !== d.kind) continue; const how = t === 'finish' ? d.how : t; if (t === 'finish' && (C.how === 'any' || C.how === how) || t === 'silent' && C.how === 'silent') { if (++K.n >= C.n) { K.done = true; K.times = (K.times || 0) + 1; const k = K.times > 1 ? 0.5 : 1; this.sim.coins += Math.round(C.coins * k); this.gainXp(C.xp * k); this.sim.emit('contract', { id: c, coins: Math.round(C.coins * k) }); this.save(); } else this.sim.emit('contractStep', { id: c, n: K.n, of: C.n }); } }
  }
  take(c) { const K = this.contracts[c]; if (K && !K.done) return; this.contracts[c] = { n: 0, times: K?.times || 0 }; this.ensure(CONTRACTS[c].kind); this.sim.emit('tick'); }

  /** Where a step wants her: a list of points. */
  places(id = this.track) {
    const s = id && this.stepOf(id), S = this.state[id], sim = this.sim, L = sim.layout, under = sim.player.z > 236; if (!s) return []; let out = [];
    if (s.k === 'goto') out = s.trail && Math.abs(sim.player.y - s.at.y) > 5 ? [s.trail] : [this.at(s.at)]; else if (s.k === 'talk') { const n = this.npc(s.who); if (n) out = [n]; } else if (s.k === 'door') { const d = L.doors.find((q) => q.id === s.id); out = [d]; } else if (s.k === 'ear') out = [L.ears.find((e) => e.id === s.id)]; else if (s.k === 'use') out = this.marks(s).filter((_, i) => !S.got.includes(i)); else if (s.k === 'boss') out = [{ y: 0, ...s.at }]; else if (s.k === 'ending') out = [ORGAN]; else if (['hunt', 'hear', 'break', 'ride', 'lesson'].includes(s.k)) { const kind = s.kind || 'staffetta'; out = sim.machines.filter((m) => m.kind === kind && (s.k === 'ride' ? true : hostile(m) || fallen(m)) && !m.gone).sort((a, b) => !!b.pupil - !!a.pupil || fallen(b) - fallen(a) || (s.again ? (b.src?.id === s.again) - (a.src?.id === s.again) : 0) || dist2(a, sim.player) - dist2(b, sim.player)).slice(0, 1).map((m) => ({ x: m.x, y: m.y, z: m.z, r: 12 })); }
    // the way in or out, when the goal is on the other side of a door
    return out.filter(Boolean).map((q) => { if ((q.z > 236) === under) return q; const a = under ? L.doors.find((d) => d.z > 236 && L.areas.some((r) => r.under && sim.player.x > r.x0 && sim.player.x < r.x1 && d.x > r.x0 && d.x < r.x1)) : L.doors.find((d) => d.z < 236 && L.areas.some((r) => r.under && r.id === d.to && q.x > r.x0 && q.x < r.x1)); return a || q; });
  }
  at(a) { return typeof a === 'string' ? this.sim.layout.spots[a] : a; }
  marks(s) { if (s.at === 'valves') return this.sim.layout.valves; if (s.at === 'boss') { const m = this.sim.boss?.m || this.bossAt; return m ? [{ x: m.x, y: m.y, z: m.z }] : [{ ...this.sim.player }]; } return s.at; }
  goal(id = this.track) { const s = id && this.stepOf(id); if (!s) return null; const S = this.state[id]; return { id, key: `q.${id}.${S.i}`, n: s.k === 'use' ? S.got.length : S.n, of: s.k === 'use' ? this.marks(s).length : s.n || 1 }; }

  /** Picks the pupil and keeps the pins coming. */
  teach(s, S) {
    const sim = this.sim, p = sim.player; sim.ammo.spilli = Math.max(sim.ammo.spilli, 8); let m = sim.machines.find((q) => q.uid === S.pupil && !q.gone); if (m) return;
    m = sim.machines.filter((q) => q.kind === s.kind && q.src && hostile(q)).sort((a, b) => dist2(a, p) - dist2(b, p))[0]; if (!m || dist2(m, p) > 60) return;
    S.pupil = m.uid; Object.assign(m, { state: 'work', aware: 0, atk: null, path: null, doing: 0, gauge: 50, stun: 0, off: {} }); for (const id in m.parts) Object.assign(m.parts[id], { hp: m.parts[id].max, on: true, heard: true }); const k = sim.know[m.kind] ??= []; for (const id of LESSON) if (!k.includes(id)) k.push(id); m.pupil = LESSON[0]; sim.combat = 0; sim.emit('lesson', { i: 0 });
  }

  // ── people ────────────────────────────────────────────────────────────────
  npc(who) { let r = null; for (const q of NPCS[who]) if ((!q.on || this.state[q.on]) && (!q.after || this.done(q.after))) r = q; return r && !r.hide ? { who, ...r } : null; }
  /** Which side mission somebody has for her. */
  offer(who) { return SIDE.find((q) => QUESTS[q].giver === who && !this.state[q] && this.done(QUESTS[q].after)); }
  wants(who) { for (const id of [...MAIN, ...SIDE]) { const s = this.stepOf(id); if (s?.k === 'talk' && s.who === who) return id; } return null; }
  talk(who) { const id = this.wants(who); if (id) return this.say(this.stepOf(id).d, () => this.advance(id), who); const own = `idle.${who}.${this.sim.city}`; if (DIALOGUE[own] && !this.flags['said.' + own]) { this.flags['said.' + own] = true; return this.say(own, null, who); } const o = this.offer(who); if (o) return this.say(`${o}.start`, () => { this.start(o); this.track = o; this.sim.emit('goal'); }, who); this.say(DIALOGUE[own] ? own : `idle.${who}`, null, who); }
  say(d, then, who) { const p = this.sim.player; if (p.state === 'ride') this.sim.dismount(); p.held = 0; p.vx = p.vz = p.speed = 0; this.sim.dialog = { d, i: 0, lines: DIALOGUE[d], after: then, who }; this.sim.emit('say', { d }); }
  /** One tap of the button; `pick` answers a question. */
  next(pick) {
    const D = this.sim.dialog; if (!D) return; const l = D.lines[D.i]; if (l[0] === 'choice') { if (pick === undefined) return; this.flags[l[1 + pick][0]] = true; }
    D.i++; if (D.i >= D.lines.length) { this.sim.dialog = null; this.sim.emit('sayEnd'); D.after?.(); } else this.sim.emit('sayNext');
  }
  finale(which) { this.ending = which; this.flags[`end.${which}`] = true; const id = 'm10'; this.sim.emit('finale', { which }); if (this.stepOf(id)?.k === 'ending') this.advance(id); }

  // ── things within reach ───────────────────────────────────────────────────
  offers(p) {
    const L = this.sim.layout, out = [], near = (q, r, dy = 1.6) => Math.hypot(q.x - p.x, q.z - p.z) < r && Math.abs(q.y - p.y) < dy;
    for (const who in NPCS) { const n = this.npc(who); if (n && near(n, 2.6)) out.push({ k: 'talk', who, hot: !!(this.wants(who) || this.offer(who)) }); }
    for (const id in this.state) { const s = this.stepOf(id); if (s?.k !== 'use') continue; this.marks(s).forEach((q, i) => { if (!this.state[id].got.includes(i) && near(q, s.r, 3)) out.push({ k: 'use', id, i, q, label: s.label }); }); }
    if (this.stepOf('m10')?.k === 'ending' && near(ORGAN, 9, 4)) out.push({ k: 'decide', hot: true });
    for (const d of L.doors) if (near(d, 3)) out.push({ k: d.need && !this.doors.has(d.need.slice(4)) ? 'locked' : 'door', door: d });
    for (const e of L.ears) if (near(e, 2) && (!this.ears.has(e.id) || Object.values(this.state).length && !out.length)) out.push({ k: 'ear', ear: e });
    for (const c of L.chests) if (!this.chests.has(c.id) && near(c, 1.7)) out.push({ k: 'chest', chest: c });
    for (const c of L.camps) if (near(c, 4.2)) out.push({ k: 'camp', camp: c });
    if (out.length < 2) for (const h of L.herbs) if (!this.sim.picked.has(h.i) && near(h, 1.6)) { out.push({ k: 'pick', herb: h }); break; }
    return out;
  }
  act(q) {
    const sim = this.sim, p = sim.player;
    if (q.k === 'talk') { const n = this.npc(q.who); p.yaw = yawTo(p, n); this.talk(q.who); }
    else if (q.k === 'use') { const s = this.stepOf(q.id); sim.busy({ kind: 'work', dur: s.dur || 1, face: q.q, done: () => { const S = this.state[q.id]; if (this.stepOf(q.id) !== s || S.got.includes(q.i)) return; S.got.push(q.i); sim.emit('used', { x: q.q.x, y: q.q.y + 1, z: q.q.z, label: q.label }); if (s.noise) sim.noise(p.x, p.z, s.noise); const last = S.got.length >= this.marks(s).length, d = s.each?.[q.i] || s.d; if (d) this.say(d, () => last && this.advance(q.id)); else if (last) this.advance(q.id); sim.emit('goal'); } }); }
    else if (q.k === 'decide') this.enter('m10');
    else if (q.k === 'locked') sim.emit('bark', { k: 'locked' });
    else if (q.k === 'door') { sim.emit('warp'); sim.busy({ kind: 'pick', dur: 0.45, cancel: false, done: () => { this.warp(q.door.to); for (const id in this.state) { const s = this.stepOf(id); if (s?.k === 'door' && s.id === q.door.id) this.advance(id); } } }); }
    else if (q.k === 'ear') sim.busy({ kind: 'work', dur: 1.2, face: q.ear, done: () => { const fresh = !this.ears.has(q.ear.id); this.ears.add(q.ear.id); if (fresh) this.gainXp(60); sim.emit('ear', { id: q.ear.id, fresh, x: q.ear.x, y: q.ear.y + 2, z: q.ear.z }); for (const id in this.state) { const s = this.stepOf(id); if (s?.k === 'ear' && s.id === q.ear.id) this.advance(id); } this.save(); } });
    else if (q.k === 'chest') sim.busy({ kind: 'pick', dur: 0.9, face: q.chest, done: () => { if (this.chests.has(q.chest.id)) return; this.chests.add(q.chest.id); const t = q.chest.tier, r = sim.rng; for (let i = 0; i < t * 2 - 1; i++) sim.gain(r.pick(RARE), 1); for (let i = 0; i < 2 + t; i++) sim.gain(r.pick(COMMON), r.int(3) + 1 + t); const c = 10 * t + r.int(12); sim.coins += c; sim.emit('coins', { n: c }); sim.emit('chest', { x: q.chest.x, y: q.chest.y + 0.5, z: q.chest.z }); this.gainXp(20 * t); this.save(); } });
    else if (q.k === 'camp') { this.camps.add(q.camp.id); this.home = q.camp.id; sim.checkpoint = { ...this.foot(q.camp) }; p.hp = p.hpMax; sim.ammo.tisana = Math.max(sim.ammo.tisana, 2); sim.emit('camp', { id: q.camp.id }); this.save(); }
    else if (q.k === 'pick') sim.busy({ kind: 'pick', dur: 0.6, done: () => { sim.picked.set(q.herb.i, sim.time); sim.gain('salvia', 1 + (sim.rng.chance(0.4) ? 1 : 0)); sim.emit('picked'); } });
  }
  foot(c) { const s = Math.sin(c.yaw), k = Math.cos(c.yaw); return { x: c.x + s * 2.4 + k * 0.4, y: c.y, z: c.z + k * 2.4 - s * 0.4, yaw: c.yaw }; }
  warp(spot) { const sim = this.sim, p = sim.player, s = typeof spot === 'string' ? sim.layout.spots[spot] : spot; if (p.ride) { p.ride.ridden = false; p.ride = null; } Object.assign(p, { x: s.x, y: s.y, z: s.z, yaw: s.yaw ?? p.yaw, vx: 0, vy: 0, vz: 0, speed: 0, fallY: s.y, state: 'ground', busy: null, crouch: false, safe: { x: s.x, y: s.y, z: s.z } }); sim.checkpoint = { x: s.x, y: s.y, z: s.z, yaw: p.yaw }; sim.combat = 0; sim.lines = []; for (const m of sim.machines) if (m.tuned && m.lead && !m.gone) { m.x = s.x + 1.5; m.z = s.z + 1.5; m.y = s.y; m.path = null; } sim.emit('warped', { yaw: p.yaw }); this.save(); }
  canTravel() { const s = this.sim; return !(s.combat > 0 || s.player.z > 236 || s.player.state === 'down' || s.dialog || s.boss?.on && !s.boss.over); }
  travel(kind, id) { if (!this.canTravel()) return false; const L = this.sim.layout, c = kind === 'camp' ? L.camps.find((q) => q.id === id) : L.ears.find((q) => q.id === id); this.sim.emit('warp'); this.warp(kind === 'camp' ? this.foot(c) : { x: c.x + Math.sin(c.yaw) * -1.2, y: c.y, z: c.z + Math.cos(c.yaw) * -1.2, yaw: c.yaw }); return true; }
  rest(hour) { const sim = this.sim; sim.clock = hour / 24 * DAY; sim.player.hp = sim.player.hpMax; this.sky.t = 0; this.dead.forEach((d) => { d.t = 0; }); sim.updateSky(); sim.emit('rested', { hour }); this.save(); }

  // ── growing ───────────────────────────────────────────────────────────────
  gainXp(n) { this.xp += Math.round(n); let up = 0; while (this.xp >= need(this.level)) { this.xp -= need(this.level); this.level++; this.points++; up++; } if (up) { this.restat(); this.sim.player.hp = Math.min(this.sim.player.hpMax, this.sim.player.hp + 25); this.sim.emit('level', { n: this.level }); } }
  canLearn(id) { for (const b in SKILLS) { const i = SKILLS[b].findIndex((s) => s[0] === id); if (i >= 0) return this.points > 0 && !this.skills.has(id) && (i === 0 || this.skills.has(SKILLS[b][i - 1][0])); } return false; }
  learn(id) { if (!this.canLearn(id)) return false; this.points--; this.skills.add(id); this.restat(); this.save(); return true; }
  canUpgrade(k) { const u = UPGRADES[k][this.up[k] || 0]; return !!u && Object.entries(u.cost).every(([i, n]) => (this.sim.bag[i] || 0) >= n); }
  upgrade(k) { if (!this.canUpgrade(k)) return false; const u = UPGRADES[k][this.up[k] || 0]; for (const [i, n] of Object.entries(u.cost)) this.sim.bag[i] -= n; this.up[k] = (this.up[k] || 0) + 1; this.restat(); this.sim.emit('upgrade', { k }); this.save(); return true; }
  wear(k) { if (!this.outfits.has(k)) return; this.outfit = k; this.restat(); }
  restat() {
    const s = { ...BASE_STAT, open: 1, bag: 1, fall: 0 }, add = (o) => { for (const [k, v] of Object.entries(o)) s[k] = typeof v === 'string' ? s[k] + +v : s[k] * v; };
    for (const b in SKILLS) for (const [id, o] of SKILLS[b]) if (this.skills.has(id)) add(o); for (const k in this.up) for (let i = 0; i < this.up[k]; i++) add(UPGRADES[k][i].stat); add(OUTFITS[this.outfit].stat);
    s.hp += (this.level - 1) * 3; const p = this.sim.player, was = p.hpMax; this.sim.stat = s; p.hpMax = s.hp; if (p.hpMax > was) p.hp += p.hpMax - was; p.hp = Math.min(p.hp, p.hpMax);
  }

  // ── trade ─────────────────────────────────────────────────────────────────
  price(k, buy) { return buy ? Math.ceil((ITEMS[k]?.v || 4) * 2.5) : ITEMS[k].v; }
  buy(k, n = 1) { const c = this.price(k, true) * n; if (this.sim.coins < c) return false; this.sim.coins -= c; this.sim.bag[k] = (this.sim.bag[k] || 0) + n; this.sim.emit('coins', { n: -c }); return true; }
  sell(k, n = 1) { n = Math.min(n, this.sim.bag[k] || 0); if (!n) return false; this.sim.bag[k] -= n; this.sim.coins += this.price(k) * n; this.sim.emit('coins', { n: this.price(k) * n }); return true; }
  buyOutfit(k) { const o = OUTFITS[k]; if (!o.price || this.outfits.has(k) || this.sim.coins < o.price) return false; this.sim.coins -= o.price; this.outfits.add(k); this.wear(k); this.save(); return true; }

  // ── the passing of time ───────────────────────────────────────────────────
  ensure(kind) { const sim = this.sim; if (sim.machines.some((m) => m.kind === kind && hostile(m) && m.src)) return; const q = this.dead.filter((d) => d.src.kind === kind).sort((a, b) => a.t - b.t); if (q.length) for (const d of q.slice(0, 3)) d.t = 0; else { const s = sim.layout.spawns.filter((a) => a.kind === kind); if (s.length) this.dead.push(...s.slice(0, 2).map((src) => ({ src, t: 0 }))); } }
  fell(m) { if (m.src && !m.add) this.dead.push({ src: m.src, t: 260 }); }
  step(dt) {
    const sim = this.sim, p = sim.player; this.playtime += dt;
    for (const id in this.state) { const s = this.stepOf(id); if (!s) continue; const S = this.state[id];
      if (s.k === 'goto') { const q = this.at(s.at); if (Math.hypot(q.x - p.x, q.z - p.z) < s.r && Math.abs(q.y - p.y) < (s.dy || 6) && (p.state === 'ground' || p.state === 'ride') && (!s.ride || p.state === 'ride')) this.advance(id); }
      else if (s.k === 'lesson') this.teach(s, S);
      else if (s.again && !S.came) { const d = this.dead.find((q) => q.src.id === s.again); if (d) { // another one comes down the same quay, from the far end
        S.came = true; this.dead = this.dead.filter((q) => q !== d); const at = d.src.lamps.reduce((a, b) => (Math.hypot(b[0] - p.x, b[1] - p.z) > Math.hypot(a[0] - p.x, a[1] - p.z) ? b : a)), m = sim.spawn(d.src); m.x = at[0] - 1.5; m.z = at[1]; } }
      else if (s.k === 'ride') { if (p.state === 'ride') this.advance(id); }
      else if (s.k === 'craft') { if (this.crafted > (S.base ??= this.crafted)) this.advance(id); }
      else if (s.k === 'gather') { const n = Math.min(s.n, sim.bag[s.item] || 0); if (n !== S.n) { S.n = n; sim.emit('goal'); } if (n >= s.n) this.advance(id); }
      else if (s.k === 'hear') { if (sim.machines.some((m) => m.kind === s.kind && m.heardT > 0 && !m.gone && dist2(m, p) < 40)) this.advance(id); }
      if (sim.dialog) return; }
    if ((this.slow = (this.slow || 0) + dt) < 1) return; this.slow = 0;
    // machines come back to their work, out of sight
    for (const d of this.dead) d.t -= 1; const back = this.dead.filter((d) => d.t <= 0 && Math.hypot(d.src.x - p.x, d.src.z - p.z) > (d.src.z > 236 ? 20 : 46)); if (back.length) { this.dead = this.dead.filter((d) => !back.includes(d)); for (const d of back) if (!sim.machines.some((m) => m.src === d.src && hostile(m))) sim.spawn(d.src); }
    for (const [i, t] of sim.picked) if (sim.time - t > 400) { sim.picked.delete(i); sim.emit('picked'); }
    tend(sim);
    // weather
    const K = this.sky; K.t -= 1; if (K.t <= 0) { const r = sim.rng.next(); [K.k, K.fog, K.rain] = r < 0.45 ? ['clear', 0.12, 0] : r < 0.68 ? ['fog', 0.75, 0] : r < 0.9 ? ['rain', 0.32, 1] : ['mist', 0.4, 0.15]; K.t = sim.rng.range(150, 300); if (sim.city === 'la') [K.k, K.fog, K.rain] = ['clear', 0.06, 0]; if (sim.city === 'silenzio' && K.fog < 0.4) K.fog = 0.42; }
    sim.fog = damp(sim.fog, K.fog, 0.06, 1); sim.rain = damp(sim.rain, K.rain, 0.08, 1); if (sim.rain < 0.01) sim.rain = 0; sim.wet = damp(sim.wet ?? 0.55, 0.35 + K.rain * 0.65 + K.fog * 0.15, 0.03, 1);
  }

  // ── saving ────────────────────────────────────────────────────────────────
  save() { this.sim.emit('save'); }
  pack() {
    const s = this.sim, p = s.player, c = s.checkpoint, at = p.state === 'ground' && s.combat <= 0 && !s.boss?.on ? { x: p.x, y: p.y, z: p.z, yaw: p.yaw } : c || p.safe;
    return { v: SAVE_VERSION, at: { x: at.x, y: at.y, z: at.z, yaw: at.yaw ?? 0 }, check: c, hp: p.hp, tool: p.tool, essence: p.essence, difficulty: s.difficulty, clock: s.clock, bag: s.bag, ammo: s.ammo, coins: s.coins, know: s.know, kills: s.kills, friends: s.friends, record: s.record || {}, keys: s.keys, state: this.state, track: this.track, flags: this.flags, doors: [...this.doors], ears: [...this.ears], camps: [...this.camps], home: this.home, chests: [...this.chests], xp: this.xp, level: this.level, points: this.points, skills: [...this.skills], up: this.up, outfit: this.outfit, outfits: [...this.outfits], contracts: this.contracts, crafted: this.crafted, playtime: Math.round(this.playtime), ending: this.ending, tamed: s.machines.filter((m) => m.tuned && !m.gone).map((m) => ({ kind: m.kind, x: m.x, y: m.y, z: m.z })) };
  }
  load(d) {
    const s = this.sim, p = s.player; d = migrate(d); Object.assign(p, { x: d.at.x, y: d.at.y, z: d.at.z, yaw: d.at.yaw, fallY: d.at.y, safe: { ...d.at }, tool: d.tool, essence: d.essence }); s.checkpoint = d.check || null; s.difficulty = d.difficulty; s.clock = d.clock;
    s.bag = { ...d.bag }; s.ammo = { ...s.ammo, ...d.ammo }; s.coins = d.coins; s.know = d.know; s.kills = d.kills; s.friends = d.friends; s.record = d.record; Object.assign(s.keys, d.keys);
    for (const k of ['state', 'track', 'flags', 'home', 'xp', 'level', 'points', 'up', 'outfit', 'contracts', 'crafted', 'playtime', 'ending']) this[k] = d[k]; for (const k of ['doors', 'ears', 'camps', 'chests', 'skills', 'outfits']) this[k] = new Set(d[k]);
    for (const m of d.tamed) { const q = s.spawn({ kind: m.kind, id: 'tamed', x: m.x, y: m.y, z: m.z, yaw: 0, points: [[m.x, m.z]] }); q.tuned = true; } this.restat(); p.hp = clamp(d.hp, 20, p.hpMax); s.updateSky();
    // a fight, a page half read: those begin again
    for (const id in this.state) { const st = this.stepOf(id); if (!st) continue; if (st.k === 'boss') this.raise(id, st); else if (st.k === 'say') this.say(st.d, () => this.advance(id), st.who); else if (['hunt', 'hear', 'break', 'lesson'].includes(st.k)) this.ensure(st.kind); if (st.k === 'lesson') this.state[id].pupil = null; if (st.at === 'boss') this.bossAt = { x: p.x, y: p.y, z: p.z }; }
    if (this.state.m10 && (this.state.m10.i > 1 || this.state.m10.done)) { const m = s.spawn({ kind: 'organo', id: 'organo', x: 150, y: 0, z: 309, yaw: Math.PI, points: [[150, 309]] }); m.state = 'stall'; m.held = true; m.gauge = 0; }
    if (this.done('m10') && this.ending) { s.city = this.ending; this.sky.t = 0; tend(s, true); s.fog = { la: 0.06, silenzio: 0.45, accordo: 0.12 }[s.city] ?? s.fog; } s.emit('goal');
  }
}
export function migrate(d) { if (!d || typeof d !== 'object' || !d.v || d.v > SAVE_VERSION) throw new Error('save'); if (d.v < 2) { d = structuredClone(d); const m = d.state?.m1; if (m && !m.done && m.i >= 3) m.i++; d.v = 2; } return d; }
