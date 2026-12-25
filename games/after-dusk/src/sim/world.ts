/** One night being played: Emma, her phone, her breath, the place and what is in it. Fixed step, seeded, no DOM. */
import { Rng } from './rng';
import { Place, type Door } from './place';
import { inView, makeShade, stepShade, type Shade } from './shades';
import { NO_INPUT, type Hold, type Input, type Mode, type ShadeKind, type T2, type Voice, type ZoneId } from './types';
import { NIGHTS, type Beat } from '../content/nights';
import { CALLS } from '../content/calls';
import { CONTACTS, UI } from '../content/texts';

export const STEP = 1 / 60;
export interface Ev { t: string; id?: string; x?: number; z?: number; text?: T2; who?: Voice; v?: number }
export interface Choice { t: T2; to?: string | null; fx?: (w: World) => void; if?: (w: World) => boolean; believe?: boolean; /** a wrong number, or a word that hurts */ bad?: boolean }
export interface Node { say: readonly T2[]; ask?: Choice[]; to?: string | null; silent?: number; wait?: number; fx?: (w: World) => void }
export interface CallDef { id: string; voice: Voice; name?: T2; nodes: Record<string, Node>; chat?: T2[]; talk?: number; land?: boolean; calm?: number; onEnd?: (w: World, how: string) => void }
export interface Live { def: CallDef; node: string; line: number; t: number; dur: number; asking: Choice[] | null; askT: number; tree: boolean; left: number; weak: number; land: boolean; silent: number; chat: number }
export interface Use { id: string; label: T2; hold: number; do: (w: World) => void; pos: [number, number, number]; r: number; kind: string; keep: boolean; quiet?: boolean }
export interface Thing { model: string; x: number; y: number; z: number; rot: number; on: boolean; v: number }
export interface Run { night: number; beat: number; flags: string[]; tags: string[]; honest: number[]; believed: string[]; battery: number; mode: Mode; lost: number; ending?: string }
export const newRun = (mode: Mode = 'normal'): Run => ({ night: 1, beat: 0, flags: [], tags: [], honest: [], believed: [], battery: 100, mode, lost: 0 });
interface Snap { zone: ZoneId; x: number; z: number; yaw: number; battery: number; doors: boolean[]; lamps: [string, boolean, boolean][]; things: [string, Thing][]; curtains: string[] }

const PACE: Record<Mode, number> = { story: .62, normal: 1, hard: 1.2 };
const LINE = (t: string) => Math.max(1.7, .9 + t.length * .052);

export class World {
  rng: Rng; place: Place; run: Run; flags: Set<string>; tags: Set<string>;
  emma = { x: 0, z: 0, yaw: 0, pitch: 0, vx: 0, vz: 0, crouch: false, eye: 1.6, noise: 0, step: 0, lit: 1, panic: 10, breath: 0, breathing: false, hidden: '', faint: 0, speed: 0, run: false, stride: 0 };
  phone = { hold: 'down' as Hold, battery: 100, signal: 1, ring: null as null | { call: string; t: number; land: boolean }, off: false };
  call: Live | null = null; shades: Shade[] = []; uses = new Map<string, Use>(); things = new Map<string, Thing>(); curtains = new Set<string>();
  time = 0; beatTime = 0; clock = 19.5; beat!: Beat; beatNo = 0; goal: T2 | null = null; goalAt: [number, number] | null = null; safe = false; frozen = 0; over: null | 'night' | 'ending' = null; pending: null | (() => void) = null;
  using: { id: string; t: number } | null = null; focus: Use | null = null; events: Ev[] = []; stats = { burned: 0, breaths: 0, looked: 0 }; talked = new Map<string, number>(); rain = 0; /** the last night: how worn the child's line is, and two clocks for the beat being played */ strain = 0; timer = 0; low = 0;
  director = { mode: 'calm' as 'calm' | 'build' | 'peak' | 'release', t: 0, tension: 0, need: 20, cue: 8, roster: [] as ShadeKind[], max: 1, pace: 1 };
  private snap!: Snap; private timers: { t: number; fn: (w: World) => void }[] = []; lastSay: { who: Voice; text: T2; t: number } | null = null; blackout = 0; private touchdown = 0;

  constructor(run: Run, seed = 1) {
    this.run = structuredClone(run); this.rng = new Rng(seed * 7919 + run.night * 101 + 3); this.flags = new Set(run.flags); this.tags = new Set(run.tags); this.phone.battery = run.battery; this.place = new Place('house');
    const n = NIGHTS[run.night - 1]; this.rain = n.rain; this.clock = n.beats[0].at; this.setZone(n.zone, n.spawn, true); n.dress?.(this); this.enter(Math.min(run.beat, n.beats.length - 1), true);
  }
  get night() { return NIGHTS[this.run.night - 1]; }
  get pace(): number { return PACE[this.run.mode]; }
  ev(e: Ev): void { this.events.push(e); }
  drain(): Ev[] { const e = this.events; this.events = []; return e; }

  // ---- the night's script
  enter(i: number, fresh = false): void {
    this.uses.forEach((u, k) => { if (!u.keep) this.uses.delete(k); }); this.beatNo = i; this.beat = this.night.beats[i]; this.beatTime = 0; this.run.beat = i; this.timers = []; this.goal = this.beat.goal ?? null; this.goalAt = null; this.safe = false; this.director.roster = []; this.director.mode = 'calm'; this.director.t = 0; this.director.need = 14;
    if (fresh && this.beat.place) { const [z, s] = this.beat.place; if (z !== this.place.id || i > 0) this.setZone(z, s, true); }
    this.snap = this.take(); this.syncRun(); this.beat.enter?.(this); this.common(); this.ev({ t: 'beat', id: this.beat.id }); if (this.goal) this.ev({ t: 'goal', text: this.goal });
  }
  next(): void { if (this.over) return; const n = this.night.beats; if (this.beatNo + 1 < n.length) { this.phone.battery = Math.max(this.phone.battery, 12); this.enter(this.beatNo + 1); } else this.finish(); }
  finish(): void { this.over = 'night'; this.clock = 6; this.shades = []; this.hang('end'); this.syncRun(); this.ev({ t: 'dawn' }); }
  end(id: string): void { this.over = 'ending'; this.shades = []; this.hang('end'); this.run.ending = id; this.syncRun(); this.ev({ t: 'ending', id }); }
  syncRun(): void { this.run.flags = [...this.flags]; this.run.tags = [...this.tags]; this.run.battery = Math.round(this.phone.battery); }
  after(t: number, fn: (w: World) => void): void { this.timers.push({ t, fn }); }
  private take(): Snap { return { zone: this.place.id, x: this.emma.x, z: this.emma.z, yaw: this.emma.yaw, battery: Math.max(25, this.phone.battery), doors: this.place.doors.map((d) => d.open), lamps: [...this.place.lamps].map(([k, l]) => [k, l.on, l.broken]), things: [...this.things].map(([k, v]) => [k, { ...v }]), curtains: [...this.curtains] }; }
  /** the line goes dead: back to where this part of the night began */
  lose(s: Shade): void { if (this.over || this.blackout > 0) return; this.run.lost++; if (this.run.night === 5) this.strain++; this.blackout = 3.4; this.hang('dead'); this.phone.ring = null; this.ev({ t: 'lost', id: s.kind, x: s.x, z: s.z }); }
  private retry(): void {
    const s = this.snap; this.shades = []; this.setZone(s.zone, null, true); Object.assign(this.emma, { x: s.x, z: s.z, yaw: s.yaw, panic: Math.min(this.emma.panic, 35), hidden: '', vx: 0, vz: 0, crouch: false }); this.phone.battery = s.battery; this.phone.hold = 'down'; this.things = new Map(s.things.map(([k, v]) => [k, { ...v }])); this.curtains = new Set(s.curtains);
    this.place.doors.forEach((d, i) => { d.open = s.doors[i]; d.angle = d.open ? 1 : 0; }); for (const [k, on, br] of s.lamps) Object.assign(this.place.lamp(k), { on, broken: br, level: on ? 1 : 0 }); this.place.changed(); this.ev({ t: 'retry' }); this.enter(this.beatNo);
  }

  setZone(id: ZoneId, spawn: string | null, quiet = false): void {
    const same = this.place.id === id && this.time === 0 && !quiet; if (!same) this.place = new Place(id); this.shades = []; this.uses.clear(); this.emma.hidden = ''; this.using = null; this.call && !this.call.land || this.hang('zone');
    if (id !== 'house') this.curtains = new Set(this.curtains); if (spawn) { const s = this.place.def.spawns[spawn]; if (!s) throw new Error(`no spawn ${spawn} in ${id}`); Object.assign(this.emma, { x: s[0], z: s[1], yaw: s[2] * Math.PI / 180, pitch: 0, vx: 0, vz: 0 }); }
    this.things = new Map(); this.night?.furnish?.[id]?.(this); this.common(); this.ev({ t: 'zone', id }); this.place.changed();
  }
  travel(id: ZoneId, spawn: string): void { if (this.pending) return; this.frozen = 1.1; this.ev({ t: 'fade' }); this.pending = () => { this.setZone(id, spawn); this.beat.arrive?.(this, id); this.common(); if (this.goal) this.ev({ t: 'goal', text: this.goal }); }; }

  // ---- things that can be used
  spot(id: string): [number, number, number, number] { const s = this.place.def.spots[id]; if (!s) throw new Error(`no spot ${id} in ${this.place.id}`); return s as [number, number, number, number]; }
  offer(id: string, label: T2, fn: (w: World) => void, o: { hold?: number; keep?: boolean; at?: string; kind?: string; pos?: [number, number, number]; r?: number; quiet?: boolean } = {}): void { const s = o.pos ? [...o.pos, o.r ?? 1.6] : this.spot(o.at ?? id); this.uses.set(id, { id, label, hold: o.hold ?? 0, do: fn, pos: [s[0], s[1], s[2]], r: s[3] ?? 1.6, kind: o.kind ?? 'use', keep: !!o.keep, quiet: o.quiet }); }
  drop(id: string): void { this.uses.delete(id); }
  /** switches, curtains, hiding places, tags: always there */
  private common(): void {
    const sp = this.place.def.spots;
    for (const l of this.place.lamps.values()) { const k = l.def.switch; if (k && sp[k] && !this.uses.has(k)) this.offer(k, UI.lamp, (w) => { if (l.broken) { w.ev({ t: 'sfx', id: 'switch', x: l.def.p[0], z: l.def.p[2] }); w.note(UI.dead); return; } l.on = !l.on; w.noiseAt(w.emma.x, w.emma.z, 1.6); w.ev({ t: 'sfx', id: 'switch', x: sp[k][0], z: sp[k][2] }); }, { keep: true, kind: 'switch', quiet: true }); }
    for (const k of Object.keys(sp)) if (k.startsWith('cur_') && !this.uses.has(k)) this.offer(k, UI.curtain, (w) => { w.curtains.has(k) ? w.curtains.delete(k) : w.curtains.add(k); w.ev({ t: 'sfx', id: 'curtain', x: sp[k][0], z: sp[k][2] }); w.ev({ t: 'curtain', id: k }); w.beat.curtain?.(w, k); }, { keep: true, kind: 'curtain' });
    for (const h of this.place.def.hides) if (!this.uses.has(`hide_${h.id}`)) this.offer(`hide_${h.id}`, UI.hide, (w) => w.hide(h.id), { keep: true, kind: 'hide', pos: [h.p[0], 1.1, h.p[1]], r: 1.7 });
    for (const [id, spot] of Object.entries(this.night.tags[this.place.id] ?? {})) if (!this.tags.has(id) && !this.uses.has(id)) { const s = this.spot(spot); this.things.set(id, { model: 'tag', x: s[0], y: s[1], z: s[2], rot: 20, on: true, v: 0 }); this.offer(id, UI.tag, (w) => { w.tags.add(id); w.things.delete(id); w.drop(id); w.syncRun(); w.ev({ t: 'tag', id }); }, { keep: true, at: spot, kind: 'tag' }); }
    this.beat?.everywhere?.(this);
  }
  hide(id: string): void { if (this.emma.hidden) { this.unhide(); return; } const h = this.place.def.hides.find((q) => q.id === id)!; Object.assign(this.emma, { hidden: id, x: h.p[0], z: h.p[1], yaw: h.yaw * Math.PI / 180 - Math.PI, vx: 0, vz: 0 }); this.ev({ t: 'sfx', id: 'cloth' }); }
  unhide(): void { const h = this.place.def.hides.find((q) => q.id === this.emma.hidden); if (!h) return; this.emma.hidden = ''; const a = h.yaw * Math.PI / 180; const q = { x: h.p[0] + Math.sin(a) * .9, z: h.p[1] + Math.cos(a) * .9 }; this.place.push(q, .26); this.emma.x = q.x; this.emma.z = q.z; this.ev({ t: 'sfx', id: 'cloth' }); }
  put(id: string, model: string, x: number, y: number, z: number, rot = 0, on = true): Thing { const t = { model, x, y, z, rot, on, v: 0 }; this.things.set(id, t); return t; }
  openDoor(d: Door, open: boolean, by: string = 'emma'): void { if (d.open === open) return; d.open = open; this.place.changed(); this.noiseAt(d.x, d.z, by === 'emma' ? (this.emma.crouch ? 1.5 : 4) : 0); this.ev({ t: 'sfx', id: by === 'emma' ? (open ? 'door' : 'doorshut') : 'dooropens', x: d.x, z: d.z }); }
  toggleDoor(d: Door): void { if (d.locked) { this.ev({ t: 'sfx', id: 'locked', x: d.x, z: d.z }); this.note(UI.locked); return; } this.openDoor(d, !d.open); }
  lampOff(id: string, how = 'pop'): void { const l = this.place.lamp(id); if (!l.on) return; l.on = false; this.ev({ t: 'lamp', id, x: l.def.p[0], z: l.def.p[2] }); this.ev({ t: 'sfx', id: how, x: l.def.p[0], z: l.def.p[2] }); }
  lampOn(id: string): void { const l = this.place.lamp(id); if (l.on && !l.broken) return; l.on = true; l.broken = false; this.ev({ t: 'sfx', id: 'lampon', x: l.def.p[0], z: l.def.p[2] }); }
  power(on: boolean, ids?: string[]): void { for (const [k, l] of this.place.lamps) if (!ids || ids.includes(k)) { l.broken = !on; if (!on) { l.on = false; } } }
  note(text: T2): void { this.ev({ t: 'note', text }); }
  think(text: T2, dur?: number): void { this.lastSay = { who: 'emma', text, t: dur ?? LINE(text[1]) + .6 }; this.ev({ t: 'say', who: 'emma', text }); }
  sound(id: string, spot?: string | [number, number]): void { const p = !spot ? undefined : typeof spot === 'string' ? [this.spot(spot)[0], this.spot(spot)[2]] : spot; this.ev({ t: 'sfx', id, x: p?.[0], z: p?.[1] }); }

  // ---- noise
  noiseAt(x: number, z: number, r: number): void { if (r <= 0) return; if (this.place.id === 'orsi' && this.flags.has('clocks_stopped')) r *= 1.3; for (const s of this.shades) if (s.kind === 'receiver') { const d = Math.min(Math.hypot(s.x - x, s.z - z) * 1.6, this.place.distance(s.x, s.z, x, z)); if (d < r * 1.35) { if (s.mode !== 'hunt') this.ev({ t: 'cry', id: 'receiver', x: s.x, z: s.z }); s.mode = 'hunt'; s.goal = [x, z]; s.heard = s.alive; } } }

  // ---- the telephone
  ring(call: string, land = false): void { if (this.phone.ring || this.call) { this.after(4, (w) => w.ring(call, land)); return; } this.phone.ring = { call, t: 0, land }; this.ev({ t: 'ring', id: call, v: land ? 1 : 0, x: land ? this.spot('landline')[0] : undefined, z: land ? this.spot('landline')[2] : undefined }); if (land) this.offer('answer', UI.answer, (w) => w.answer(), { at: 'landline', kind: 'phone' }); }
  answer(): void { const r = this.phone.ring; if (!r) return; this.phone.ring = null; this.drop('answer'); this.start(r.call, r.land); }
  decline(): void { const r = this.phone.ring; if (!r) return; this.phone.ring = null; this.drop('answer'); this.ev({ t: 'ringoff' }); this.beat.missed?.(this, r.call); }
  dial(who: string): void {
    if (this.call || this.phone.ring) return; const id = this.night.dial?.(this, who) ?? null; this.ev({ t: 'sfx', id: 'dial' });
    if (this.phone.signal < .22) { this.after(1.2, (w) => { w.ev({ t: 'sfx', id: 'nosignal' }); w.note(UI.nosignal); }); return; }
    const spent = this.talked.get(who) ?? 0; if (!id || spent >= 2) { this.after(2.2, (w) => { w.ev({ t: 'sfx', id: 'engaged' }); w.note(UI.engaged); }); return; } this.after(1.8, (w) => { if (!w.call) { w.talked.set(who, spent + 1); w.start(id); } });
  }
  start(id: string, land = false): void {
    const def = CALLS[id]; if (!def) throw new Error(`no call ${id}`); this.call = { def, node: 'start', line: -1, t: 0, dur: .7, asking: null, askT: 0, tree: true, left: (def.talk ?? 40), weak: 0, land: land || !!def.land, silent: 0, chat: 0 };
    if (this.call.land) { if (!this.flags.has('cord') || this.phone.hold !== 'torch') this.phone.hold = 'down'; } else if (this.phone.hold !== 'speaker') this.phone.hold = 'ear'; this.ev({ t: 'call', id, who: def.voice }); def.nodes.start.fx?.(this); this.flags.add(`call:${id}`);
    if (def.voice === 'false' && !this.shades.some((s) => s.kind === 'extension')) { const p = this.behind(9); if (p) this.shades.push(makeShade('extension', p[0], p[1])); }
  }
  hang(how = 'you'): void { const c = this.call; if (!c) return; this.call = null; if (this.phone.hold === 'ear') this.phone.hold = 'down'; else if (this.phone.hold === 'speaker') this.phone.hold = 'torch'; this.ev({ t: 'hang', id: c.def.id, text: undefined, who: c.def.voice, v: how === 'you' ? 1 : 0 }); if (how !== 'dead' && how !== 'zone') c.def.onEnd?.(this, how); if (how === 'you' && c.tree) this.beat.hung?.(this, c.def.id); }
  choose(i: number): void { const c = this.call; if (!c?.asking) return; const o = c.asking[i]; if (!o) return; c.asking = null; c.silent = 0; this.ev({ t: 'said', text: o.t, who: 'emma' }); this.noiseAt(this.emma.x, this.emma.z, 2.6); if (o.believe) this.believe(c.def.id); o.fx?.(this); if (this.call === c) this.goto(o.to ?? null, .35); }
  believe(id: string): void { if (!this.run.believed.includes(id)) this.run.believed.push(id); }
  honest(): void { if (!this.run.honest.includes(this.run.night)) this.run.honest.push(this.run.night); }
  private goto(n: string | null, pause = .2): void { const c = this.call!; if (n === null) { c.tree = false; c.t = 0; c.dur = 3.5; if (!c.def.chat?.length) { this.hang('end'); } return; } c.node = n; c.line = -1; c.t = 0; c.dur = pause + (c.def.nodes[n].wait ?? 0); c.def.nodes[n].fx?.(this); }
  private stepCall(dt: number): void {
    const c = this.call; if (!c) return; const voice = c.def.voice;
    if (c.land) { const s = this.spot(this.place.id === 'exchange' ? 'board' : 'landline'); if (!this.flags.has('cord') && Math.hypot(this.emma.x - s[0], this.emma.z - s[2]) > 2.1) { this.hang('left'); return; } }
    else if (voice !== 'false') { c.weak = this.phone.signal < .22 ? c.weak + dt : Math.max(0, c.weak - dt * 2); if (c.weak > 3.2) { this.ev({ t: 'sfx', id: 'cut' }); this.hang('signal'); this.note(UI.dropped); return; } if (this.phone.battery <= 0) { this.hang('battery'); return; } }
    c.t += dt;
    if (c.asking) { const n = c.def.nodes[c.node]; c.askT += dt; const lim = n.wait ? 14 : 22; if (c.askT > lim) { c.asking = null; c.silent++; this.ev({ t: 'said', text: ['…', '…'], who: 'emma' }); const o = n.ask!.filter((q) => !q.if || q.if(this)); this.goto(c.silent > 1 ? null : (o[n.silent ?? o.length - 1].to ?? null)); if (n.silent !== undefined && this.call) o[n.silent].fx?.(this); } return; }
    if (c.t < c.dur) return; c.t = 0;
    if (!c.tree) { c.left -= c.dur; const chat = c.def.chat!; if (c.left <= 0) { this.say(voice, CONTACTS[voice]?.bye ?? UI.bye); this.hang('end'); return; } const l = chat[c.chat++ % chat.length]; if (c.chat > chat.length) { this.hang('end'); return; } this.say(voice, l); c.dur = LINE(l[1]) + this.rng.range(3, 6); return; }
    const n = c.def.nodes[c.node]; c.line++;
    if (c.line < n.say.length) { const l = n.say[c.line]; this.say(voice, l); c.dur = LINE(l[1]) + .35; return; }
    if (n.ask) { c.asking = n.ask.filter((q) => !q.if || q.if(this)); c.askT = 0; this.ev({ t: 'ask' }); return; } this.goto(n.to ?? null);
  }
  say(who: Voice, text: T2): void { this.lastSay = { who, text, t: LINE(text[1]) + .5 }; this.ev({ t: 'say', who, text }); if (this.phone.hold === 'speaker') this.noiseAt(this.emma.x, this.emma.z, 7); }
  setHold(h: Hold): void { if (this.phone.off && h !== 'down') return; if (h === this.phone.hold) return; this.phone.hold = h; this.ev({ t: 'hold', id: h }); }
  /** the torch button: light on or off, and out of the ear if a call is on */
  torch(): void { const h = this.phone.hold; if (this.call?.land && !this.flags.has('cord')) { this.note(UI.busy); return; } if (this.call && !this.call.land) this.setHold(h === 'ear' ? 'speaker' : 'ear'); else this.setHold(h === 'torch' ? 'down' : 'torch'); }
  get lightOn(): boolean { return (this.phone.hold === 'torch' || this.phone.hold === 'speaker') && this.phone.battery > 0 && !this.emma.hidden; }
  get voiced(): boolean { return !!this.call && this.call.def.voice !== 'false'; }

  /** how strongly the torch falls on a point */
  beam(x: number, z: number): number { if (!this.lightOn) return 0; const e = this.emma, dx = x - e.x, dz = z - e.z, d = Math.hypot(dx, dz); if (d > 8.5) return 0; if (d < .5) return .3; const dot = (-Math.sin(e.yaw) * dx - Math.cos(e.yaw) * dz) / d; const a = Math.max(0, (dot - .90) / .07); if (a <= 0 || !this.place.sees(e.x, e.z, x, z)) return 0; return Math.min(1, a) * (1 - d / 9.5) * (this.phone.battery < 8 ? .5 : 1) * 1.25; }

  // ---- shades
  spawn(kind: ShadeKind, x: number, z: number, scripted = true): Shade { const s = makeShade(kind, x, z, scripted); this.shades.push(s); this.ev({ t: 'shade', id: kind, x, z }); return s; }
  spawnAt(kind: ShadeKind, spot: string, scripted = true): Shade { const s = this.spot(spot); return this.spawn(kind, s[0], s[2], scripted); }
  clear(kind?: ShadeKind): void { this.shades = this.shades.filter((s) => kind && s.kind !== kind); }
  private free(x: number, z: number): boolean { return !this.place.hit(x, z, .3) && this.place.def.rooms.some((r) => x > r.b[0] && x < r.b[2] && z > r.b[1] && z < r.b[3]); }
  behind(dist: number): [number, number] | null { const e = this.emma; for (let i = 0; i < 40; i++) { const a = e.yaw + Math.PI + this.rng.range(-1.2, 1.2) * (1 + i / 20), d = dist * this.rng.range(.7, 1.3), x = e.x - Math.sin(a) * d, z = e.z - Math.cos(a) * d; if (this.free(x, z) && !inView(this, x, z, .75) && this.place.distance(x, z, e.x, e.z) < 40) return [x, z]; } return null; }
  roam(s: Shade): [number, number] { for (let i = 0; i < 20; i++) { const r = this.rng.pick(this.place.def.rooms).b, x = this.rng.range(r[0] + .4, r[2] - .4), z = this.rng.range(r[1] + .4, r[3] - .4), d = Math.hypot(x - s.x, z - s.z); if (this.free(x, z) && d > 2 && d < 14 && this.place.distance(s.x, s.z, x, z) < 30) return [x, z]; } return s.home; }
  private direct(dt: number): void {
    const d = this.director; d.t += dt; const near = this.shades.reduce((m, s) => Math.max(m, Math.max(0, 1 - s.near / (s.kind === 'waiting' ? 14 : 8))), 0); const want = Math.max(near, this.emma.panic / 130); d.tension += (want - d.tension) * Math.min(1, dt * (want > d.tension ? 1.6 : .35));
    d.cue -= dt; if (d.cue <= 0 && !this.safe) { d.cue = this.rng.range(9, 20) * (d.mode === 'build' ? .6 : 1); if (d.mode !== 'peak') { const p = this.behind(this.rng.range(5, 11)); if (p) this.ev({ t: 'cue', x: p[0], z: p[1], v: d.tension }); } if (d.mode === 'build' && this.rng.next() < .5) { const l = this.place.pool(this.emma.x, this.emma.z); if (l) l.flicker = 1.1; } }
    if (!d.roster.length || this.safe) return; const mine = this.shades.filter((s) => !s.scripted && s.kind !== 'extension');
    if (d.mode === 'calm' && d.t > d.need) { d.mode = 'build'; d.t = 0; }
    else if (d.mode === 'build' && d.t > 9 / d.pace) { d.mode = 'peak'; d.t = 0; this.send(this.rng.pick(d.roster)); }
    else if (d.mode === 'peak') { if (mine.length < d.max && d.t > 14) { this.send(this.rng.pick(d.roster)); d.t = 0; } if (!mine.length && d.t > 6 || d.t > 45) { d.mode = 'release'; d.t = 0; this.ev({ t: 'release' }); } }
    else if (d.mode === 'release' && d.t > 5) { d.mode = 'calm'; d.t = 0; d.need = this.rng.range(16, 28) / d.pace; }
  }
  private send(kind: ShadeKind): void {
    const e = this.emma;
    if (kind === 'waiting') { const g = this.goalAt; for (let i = 0; i < 40; i++) { const a = this.rng.next() * 7, r = this.rng.range(7, 15), bx = g ? e.x + (g[0] - e.x) * Math.min(1, 11 / (Math.hypot(g[0] - e.x, g[1] - e.z) + .1)) : e.x, bz = g ? e.z + (g[1] - e.z) * Math.min(1, 11 / (Math.hypot(g[0] - e.x, g[1] - e.z) + .1)) : e.z, x = g ? bx + Math.cos(a) * 3 : e.x + Math.cos(a) * r, z = g ? bz + Math.sin(a) * 3 : e.z + Math.sin(a) * r; if (this.free(x, z) && !inView(this, x, z, .6) && Math.hypot(x - e.x, z - e.z) > 5) { this.spawn(kind, x, z, false); return; } } }
    const p = this.behind(kind === 'spill' ? 9 : 10); if (p) this.spawn(kind, p[0], p[1], false);
  }

  // ---- one step
  step(inp: Input = NO_INPUT, dt = STEP): void {
    if (this.over) return; this.time += dt; if (this.lastSay && (this.lastSay.t -= dt) <= 0) this.lastSay = null;
    if (this.blackout > 0) { this.blackout -= dt; if (this.blackout <= 0) { this.blackout = 0; if (this.strain >= 5) { this.flags.add('childlost'); this.end('deadline'); return; } this.retry(); } return; }
    if (this.pending && this.frozen <= .55) { const f = this.pending; this.pending = null; f(); } if (this.frozen > 0) { this.frozen -= dt; return; }
    this.beatTime += dt; for (const q of [...this.timers]) if ((q.t -= dt) <= 0) { this.timers.splice(this.timers.indexOf(q), 1); q.fn(this); if (this.over || this.pending) return; }
    const nextAt = this.night.beats[this.beatNo + 1]?.at ?? 6; const T = (h: number) => (h < 12 ? h + 24 : h); const a = T(this.beat.at), b = T(nextAt); this.clock = (a + (b - a) * .85 * (1 - Math.exp(-this.beatTime / 110))) % 24;
    this.move(inp, dt); this.lights(dt); this.phoneStep(dt); this.mind(inp, dt); this.stepCall(dt); if (this.over) return;
    for (const s of [...this.shades]) { stepShade(this, s, dt); if (this.blackout > 0) return; } this.shades = this.shades.filter((s) => s.life > 0 || s.scripted && s.life > 0); this.direct(dt); this.find(); this.hold(dt); if (this.over || this.pending) return; this.beat.step?.(this, dt);
  }
  private move(inp: Input, dt: number): void {
    const e = this.emma; e.yaw = inp.yaw; e.pitch = Math.max(-1.35, Math.min(1.35, inp.pitch)); e.breathing = inp.breathe && e.faint <= 0; e.crouch = inp.crouch || e.faint > 0; if (e.faint > 0) e.faint -= dt;
    if (e.hidden) { if (Math.hypot(inp.mx, inp.my) > .5) { this.touchdown += dt; if (this.touchdown > .35) { this.touchdown = 0; this.unhide(); } } else this.touchdown = 0; e.noise = this.call && this.phone.hold === 'speaker' ? 5 : 0; e.speed = 0; return; }
    const m = Math.min(1, Math.hypot(inp.mx, inp.my)); e.run = inp.run && !e.crouch && m > .8 && !e.breathing; const max = e.faint > 0 ? 0 : e.breathing ? .75 : e.crouch ? 1.25 : e.run ? 4.1 : 2.15; const s = Math.sin(e.yaw), c = Math.cos(e.yaw), tx = (inp.mx * c - inp.my * s) * max, tz = (-inp.mx * s - inp.my * c) * max, k = Math.min(1, dt * 9);
    e.vx += (tx - e.vx) * k; e.vz += (tz - e.vz) * k; const q = { x: e.x + e.vx * dt, z: e.z + e.vz * dt }; this.place.push(q, .27); const v = Math.hypot(q.x - e.x, q.z - e.z) / dt; e.x = q.x; e.z = q.z; e.speed = v; e.eye += ((e.crouch ? .98 : 1.58) - e.eye) * Math.min(1, dt * 7);
    if (v > .15) { e.stride += v * dt; const len = e.run ? 1.05 : e.crouch ? .6 : .74; if (e.stride > len) { e.stride = 0; e.step++; const r = this.place.roomAt(e.x, e.z), loud = (e.run ? 8 : e.crouch ? .9 : 3.1) * (r.step === 'leaves' || r.step === 'gravel' ? 1.25 : r.step === 'grass' ? .7 : 1); this.ev({ t: 'step', id: r.step, v: e.run ? 1 : e.crouch ? .25 : .55 }); this.noiseAt(e.x, e.z, loud); } }
    e.noise = (v > .3 ? (e.run ? 8 : e.crouch ? .45 : 3) : 0) + (this.phone.hold === 'speaker' && this.call ? 4 : 0) + (e.panic > 70 && !e.breathing ? 1 : 0);
  }
  private lights(dt: number): void {
    for (const l of this.place.lamps.values()) { const on = l.on && !l.broken ? 1 : 0; if (l.flicker > 0) l.flicker -= dt; const dip = l.flicker > 0 ? .55 + .35 * Math.sin(l.flicker * 9) : 1; l.level += (on * dip - l.level) * Math.min(1, dt * (on ? 5 : 12)); if (l.level < .004) l.level = 0; }
    for (const d of this.place.doors) { const t = d.open ? 1 : 0; d.angle += Math.max(-2.4 * dt, Math.min(2.4 * dt, t - d.angle)); }
    this.emma.lit = Math.max(this.place.light(this.emma.x, this.emma.z), 0);
  }
  private phoneStep(dt: number): void {
    const p = this.phone; p.signal += (this.place.signalAt(this.emma.x, this.emma.z) - p.signal) * Math.min(1, dt * 1.5); const k = this.run.mode === 'story' ? .55 : this.run.mode === 'hard' ? 1.25 : 1; if (this.lightOn) p.battery -= .15 * k * dt; if (this.call && !this.call.land) p.battery -= .07 * k * dt;
    if (p.battery < 0) { p.battery = 0; } if (p.ring) { p.ring.t += dt; if (Math.floor(p.ring.t / 3) !== Math.floor((p.ring.t - dt) / 3)) { const s = p.ring.land ? this.spot('landline') : null; this.noiseAt(s ? s[0] : this.emma.x, s ? s[2] : this.emma.z, 7); } if (p.ring.t > (p.ring.land ? 90 : 26)) this.decline(); }
  }
  private mind(inp: Input, dt: number): void {
    const e = this.emma; let d = 0; const dark = Math.max(0, 1 - e.lit * 1.4) * (this.lightOn ? .5 : 1); d += dark * 1.25 - (e.lit > .4 ? 2.2 : 0); if (this.voiced) d -= 2.4 * (this.call!.def.calm ?? 1); for (const s of this.shades) { const n = Math.max(0, 1 - s.near / 9); d += n * n * 9; } if (e.hidden) d -= .8; if (this.safe) d -= 3; d *= d > 0 ? (this.run.mode === 'story' ? .6 : 1) : 1;
    if (e.breathing) { const o = e.breath; e.breath += dt; d -= 7.5; if (Math.floor(e.breath / 6.5) > Math.floor(o / 6.5)) { this.stats.breaths++; e.panic -= 6; this.ev({ t: 'calm' }); } } else e.breath = 0; void inp;
    e.panic = Math.max(0, Math.min(100, e.panic + d * dt)); if (e.panic >= 100 && e.faint <= 0) { e.faint = 5.5; e.panic = 72; this.ev({ t: 'faint' }); }
  }
  private find(): void {
    const e = this.emma; if (e.hidden) { this.focus = this.uses.get(`hide_${e.hidden}`) ?? null; return; } let best: Use | null = null, bs = .60; const cy = Math.cos(e.pitch), fx = -Math.sin(e.yaw) * cy, fy = Math.sin(e.pitch), fz = -Math.cos(e.yaw) * cy;
    const score = (x: number, y: number, z: number, r: number, bias: number): number => { const dx = x - e.x, dy = y - e.eye, dz = z - e.z, h = Math.hypot(dx, dz); if (h > r) return 0; const d = Math.hypot(dx, dy, dz) || 1; return (dx * fx + dy * fy * .6 + dz * fz) / d + bias - h * .07; };
    for (const u of this.uses.values()) { const s = score(...u.pos, u.r, u.kind === 'use' ? .1 : u.kind === 'phone' || u.kind === 'tag' ? .12 : 0); if (s > bs && this.place.sees(e.x, e.z, u.pos[0], u.pos[2], true)) { bs = s; best = u; } }
    for (const d of this.place.doors) { const cx = d.x + (d.axis === 'x' ? d.w / 2 : 0), cz = d.z + (d.axis === 'z' ? d.w / 2 : 0); const s = score(cx, 1.15, cz, 1.55, .03); if (s > bs) { bs = s; best = { id: d.id, label: d.open ? UI.close : UI.open, hold: 0, do: (w) => w.toggleDoor(d), pos: [cx, 1.1, cz], r: 1.5, kind: 'door', keep: true }; } }
    this.focus = best;
  }
  /** press and release of the use button */
  use(): void { const f = this.focus; if (!f || this.frozen > 0 || this.blackout > 0) return; if (f.hold > 0) { this.using = { id: f.id, t: 0 }; this.ev({ t: 'using', id: f.id }); } else { if (!f.quiet && f.kind === 'use') this.ev({ t: 'sfx', id: 'pick', x: f.pos[0], z: f.pos[2] }); f.do(this); } }
  release(): void { if (this.using) { this.using = null; this.ev({ t: 'unuse' }); } }
  private hold(dt: number): void { const u = this.using; if (!u) return; const f = this.uses.get(u.id); if (!f || this.focus?.id !== u.id) { this.release(); return; } u.t += dt; if (u.t >= f.hold) { this.using = null; this.ev({ t: 'unuse' }); f.do(this); } }
}
export type { Beat };
