/* One operation, simulated at a fixed 60 Hz. No DOM, no rendering, seeded.
   The renderer and the audio only read this object and drain `events`. */
import { clamp, dist, makeRng, slitToLocal, slitToField, SLIT_N } from './geom.js';
import { Breath } from './breath.js';
import { Fluid } from './fluid.js';
import { goals, grip } from './goals.js';
import { LEVELS } from './levels.js';
import { weight, why, costs } from './debrief.js';

export const DT = 1 / 60;
const GAUZE_LIFE = 16;

export class Operation {
  constructor(def, { level = 'mosso', seed = 1, flags = {} } = {}) {
    this.def = def; this.level = level; this.lv = { ...LEVELS[level] }; if (def.bleedK) this.lv.bleed *= def.bleedK; if (def.fog) this.lv.hint = 0; this.fog = !!def.fog; this.seed = seed;
    this.rng = makeRng(seed); this.t = 0; this.events = []; this.flags = { ...flags };
    this.breath = new Breath({ ...def.breath, drop: this.lv.drop * (def.breath?.drop || 1) }, this.rng);
    this.fluid = new Fluid(def.rim);
    this.st = 100; this.cap = 100; this.stress = 0; this.hr = def.hr || 74; this.beatPh = 0; this.beatT = 0;
    this.crises = 0; this.crisis = null; this.choice = null; this.over = null; this.mode = 'work';
    this.slits = {}; for (const s of def.sheets) if (s.slit) this.slits[s.id] = this.makeSlit(s.slit, s);
    this.objs = {}; for (const o of def.objects || []) this.addObj(o);
    this.clamps = {}; for (const c of def.clamps || []) this.clamps[c.id] = { ...c, clicks: 0, on: false, set: false };
    this.ties = {}; for (const c of def.ties || []) this.ties[c.id] = { ...c, loop: 0, ten: 0, done: false };
    this.spots = {}; for (const [k, l] of Object.entries(def.spots || {})) { const q = l[Math.floor(this.rng() * l.length)]; this.spots[k] = { x: q[0], y: q[1] }; }
    this.nerve = def.nerve ? def.nerve.map((p) => ({ ...p })) : null;
    this.bleeders = []; this.gauzes = []; this.bid = 0; this.removedGauze = 0; this.placedGauze = 0;
    for (const b of def.bleeders || []) this.addBleeder(b);
    this.tool = def.tools[0];
    this.tip = { x: 0, y: -1, tx: 0, ty: -1, down: false }; this.beam = null; this.near = 9;
    this.count = { graze: 0, deep: 0, tear: 0, scrape: 0, yank: 0, crush: 0, snap: 0, nick: 0, prick: 0, sting: 0, nerve: 0, burn: 0, wrong: 0 };
    this.stuck = 0; this.qs = []; this.slips = []; this.toll = { blood: 0, air: 0, hand: 0, ill: 0, heart: 0 }; this.order = 100; this.lost = 0; this.hidden = {}; this.dark = !!def.dark; this.swayK = 1; this.reactT = 0;
    this.phases = def.phases.map((p) => ({ ...p })); this.pi = -1; this.goal = null; this.waitT = 0; this.idle = 0; this.surface = true;
    this.m = { x: 0, y: 0, z: 0 }; this.song = def.song ? { midi: def.song[0], on: false, i: 0 } : null;
    if (def.dark0) this.dark = true;
    if (def.start) this.fx(def.start);
    this.nextPhase();
  }

  makeSlit(s, sheet) {
    return { cx: 0, cy: 0, rot: 0, half: .55, bow: 0, max: .34, z: sheet.z || 0, ...s, id: sheet.id, open: s.open || 0, depth: new Float32Array(SLIT_N).fill(s.cut ? 1 : 0), stitches: [] };
  }
  addObj(o) { this.objs[o.id] = { out: 0, len: .3, ang: Math.PI / 2, gone: false, free: false, ...o }; }
  addBleeder(b) { const q = { rate: .5, heat: 0, sealed: false, r: .06, ...b, ...(this.damp?.[b.vessel] ? { rate: b.rate * this.damp[b.vessel] } : {}), id: b.id || `b${++this.bid}` }; this.bleeders.push(q); return q; }
  emit(k, d) { this.events.push(d ? { k, ...d } : { k }); if (this.events.length > 400) this.events.shift(); }
  note(id) { if (this.noteId === id && this.t - this.noteT < 4) return; this.noteId = id; this.noteT = this.t; this.emit('note', { id }); }

  /** Motion of the tissue right now: breath + swell + heartbeat + reactions. */
  motion() {
    const b = this.def.motion || {}, v = this.breath.v * this.lv.breath, s = this.lv.sway * (this.def.sway ?? 1) * this.swayK, t = this.t;
    const hb = this.def.heartAmp ? this.def.heartAmp * Math.exp(-this.beatPh * 5) * Math.sin(Math.min(1, this.beatPh * 6) * Math.PI) * (this.heartOff ? 0 : 1) : 0;
    const r = this.reactT > 0 ? Math.sin(this.reactT * 38) * this.reactT * .05 : 0;
    this.m.x = (b.dx ?? .012) * v + s * (.011 * Math.sin(t * .83) + .006 * Math.sin(t * 1.71 + 1)) + hb * .5 + r;
    this.m.y = (b.dy ?? .075) * v + s * (.009 * Math.sin(t * .61 + 2) + .004 * Math.sin(t * 1.37)) + hb;
    this.m.z = (b.dz ?? .06) * v;
    return this.m;
  }

  // ---- input (tip position in field units, already offset from the finger)
  setTool(id) {
    if (this.tool === id || !this.def.tools.includes(id)) return;
    if (this.tip.down) this.up();
    this.tool = id; this.emit('tool', { id });
  }
  pointer(type, x, y) {
    const p = this.tip;
    if (type === 'down') {
      if (this.over) return;
      if (this.crisis) { this.crisisTap(); return; }
      if (this.mode !== 'work') return;
      p.x = p.tx = x; p.y = p.ty = y; p.down = true; p.t = 0; p.path = 0; this.down();
    } else if (type === 'move') { p.tx = x; p.ty = y; } else if (p.down) { p.tx = x; p.ty = y; p.x = x; p.y = y; this.up(); }
  }
  hold(on) {
    if (this.over || this.crisis || this.mode === 'choice') return false;
    if (on) { const ok = this.breath.request(); this.emit(ok ? 'hold' : 'noHold'); if (ok) this.stats('held'); return ok; }
    const ok = this.breath.release(); if (ok) this.emit('release'); return ok;
  }
  stats(k) { this[`n_${k}`] = (this[`n_${k}`] || 0) + 1; }
  local() { return { x: this.tip.x - this.m.x, y: this.tip.y - this.m.y }; }
  mine() { return this.goal && goals[this.goal.type].tools.includes(this.tool); }

  down() {
    const p = this.local(), g = this.goal, T = goals[g?.type];
    this.idle = 0; this.emit('touch', { tool: this.tool });
    if (this.tool === 'gauze' && !(g.type === 'press')) return this.gauzeTap(p);
    if (this.tool === 'forceps' && this.gauzes.length) {
      const i = this.gauzes.findIndex((q) => dist(q.x, q.y, p.x, p.y) < .17);
      const obj = g.type === 'extract' && g.ids.some((id) => { const o = this.objs[id]; if (o.gone) return false; const q = grip(o); return dist(q.x, q.y, p.x, p.y) < .1; });
      if (i >= 0 && !obj) return this.gauzeOff(i);
    }
    if (this.tool === 'suction' || this.tool === 'cautery') this.still = 0;
    if (this.mine()) T.down?.(this, g, p);
    else if (this.tool !== 'suction' && this.tool !== 'cautery') {
      this.misuse = 0; this.emit('miss'); if (this.t - (this.wrongT ?? -9) > 2.5) { this.count.wrong++; this.wrongT = this.t; this.note('wrongTool'); }
    }
  }
  up() {
    const g = this.goal; this.tip.down = false; this.suctionOn = false; this.hot = false;
    if (g && this.mine()) goals[g.type].up?.(this, g, this.local());
    for (const b of this.bleeders) if (b.heating) { b.heating = false; if (!b.sealed && b.heat >= .72) this.seal(b); }
    this.emit('lift');
  }
  gauzeTap(p) {
    const i = this.gauzes.findIndex((q) => dist(q.x, q.y, p.x, p.y) < .15);
    if (i >= 0) return this.gauzeOff(i);
    if (this.gauzes.length >= 5) { this.note('noGauze'); return; }
    const q = { x: p.x, y: p.y, wet: 0, r: .17, id: ++this.placedGauze }; this.gauzes.push(q); this.emit('gauze', { n: this.gauzes.length });
    this.fluid.suck(p.x, p.y, .19, 1.2);
  }
  gauzeOff(i) { this.gauzes.splice(i, 1); this.removedGauze++; this.emit('gauzeOff', { n: this.gauzes.length }); }
  seal(b) { this.heatN = (this.heatN || 0) + 1; this.heatS = (this.heatS || 0) + Math.abs(b.heat - .92); this.heatD = (this.heatD || 0) + b.heat - .92; b.sealed = true; b.heat = 1; this.emit('sealed', { x: b.x, y: b.y }); }
  occlude(vessel) { for (const b of this.bleeders) if (b.vessel === vessel) { b.dry = true; } this.flags[`occ_${vessel}`] = true; }
  ooze(x, y, a) { this.fluid.add(x, y, a * this.lv.bleed, .035); }
  flood(x, y, a) { this.fluid.clear = Math.min(1, this.fluid.clear + a * .5); this.fluid.add(x, y, a, .22); }
  hurt(kind, x, y, dmg, bleed) {
    this.count[kind] = (this.count[kind] || 0) + 1; this.slips.push({ kind, id: this.goal?.id }); this.toll.hand += dmg * this.lv.hurt; this.st -= dmg * this.lv.hurt; this.cap -= dmg * .35 * this.lv.hurt;
    this.stress = Math.min(1, this.stress + dmg * .05); this.reactT = .5;
    if (bleed && this.bleeders.filter((b) => !b.sealed && !b.dry).length < 6) this.addBleeder({ x: x + this.rng.range(-.015, .015), y: y + this.rng.range(-.015, .015), rate: bleed.rate });
    this.emit('hurt', { kind, x, y });
  }

  /** Data-driven consequences used by phases, choices and objects. */
  fx(e, src) {
    if (!e) return; if (Array.isArray(e)) { e.forEach((q) => this.fx(q, src)); return; }
    if (e.bleed) for (const b of [].concat(e.bleed)) this.addBleeder({ x: src?.x, y: src?.y, ...b, ...(b.at ? this.spots[b.at] : {}) });
    if (e.obj) for (const o of [].concat(e.obj)) this.addObj(o);
    if (e.show) for (const i of [].concat(e.show)) this.objs[i].hidden = false;
    if (e.remove) for (const i of [].concat(e.remove)) this.objs[i].gone = true;
    if (e.hide) for (const i of [].concat(e.hide)) this.hidden[i] = true;
    if (e.reveal) for (const i of [].concat(e.reveal)) this.hidden[i] = false;
    if (e.flag) for (const f of [].concat(e.flag)) this.flags[f] = true;
    if (e.occlude) for (const v of [].concat(e.occlude)) this.occlude(v);
    if (e.seal) for (const b of this.bleeders) if (e.seal === true || e.seal.includes(b.id)) b.sealed = true;
    if (e.wash != null) this.fluid.wash(e.wash);
    if (e.flood) this.flood(e.flood.x, e.flood.y, e.flood.a);
    if (e.st) { this.st += e.st; if (e.st < 0) this.stress = 1; }
    if (e.damp) this.damp = { ...this.damp, ...e.damp };
    if (e.order) this.order += e.order;
    if (e.open) for (const [id, v] of Object.entries(e.open)) this.slits[id].open = v;
    if (e.cut) for (const id of [].concat(e.cut)) this.slits[id].depth.fill(1);
    if (e.surface != null) this.surface = e.surface;
    if (e.dark != null) { this.dark = e.dark || this.def.dark0; this.emit(e.dark ? 'blackout' : 'lights'); }
    if (e.flicker != null) { this.flicker = e.flicker ? { t: 0, on: true, k: (e.flicker === true ? 1 : e.flicker) * (this.flags.lit ? 1.6 : 1) } : null; this.dark = !e.flicker && !!this.def.dark0; }
    if (e.sway) this.swayK = e.sway;
    if (e.breath) Object.assign(this.breath, e.breath);
    if (e.heartOff != null) { this.heartOff = e.heartOff; this.emit(e.heartOff ? 'flat' : 'beatBack'); }
    if (e.sound) this.emit(e.sound);
    if (e.move) for (const [id, q] of Object.entries(e.move)) Object.assign(this.objs[id], q);
    // the wound opens where the target really is, not where the chart says
    if (e.aim) { const s = this.slits[e.aim.slit], o = this.objs[e.aim.obj] || this.spots[e.aim.at]; s.cx = clamp(o.x + (e.aim.dx || 0), -.35, .35); s.cy = clamp(o.y + (e.aim.dy || 0), -.4, .4); this.emit('aim', { slit: e.aim.slit }); }
    if (e.swap) this.wantSwap = true;
    if (e.tool) this.setTool(e.tool);
    if (e.clearGauze) this.gauzes.length = 0;
    if (e.release) for (const c of Object.values(this.clamps)) if (e.release.includes(c.id)) { c.set = c.on = false; c.gone = true; }
  }

  nextPhase() {
    let p;
    do { this.pi++; p = this.phases[this.pi]; } while (p && ((p.if && !this.flags[p.if]) || (p.unless && this.flags[p.unless])));
    if (this.tip.down) this.up();
    if (!p) { this.finish(true); return; }
    // another layer comes to the surface: what was spilled stays with the old one
    if (p.on && p.on !== this.on) { if (this.on) this.fluid.wash(p.keep ?? .15); this.on = p.on; }
    if (p.fx) this.fx(p.fx);
    this.phaseT = 0; this.phaseHurt = Object.values(this.count).reduce((a, b) => a + b, 0);
    if (p.type === 'choice') { this.goal = null; this.choice = p; this.mode = 'choice'; this.breath.release(); this.emit('choice', { p }); this.emit('phase', { p, i: this.pi }); return; }
    this.goal = { ...p, ids: p.ids && [...p.ids], ...(p.at ? this.spots[p.at] : {}) }; goals[p.type].init(this, this.goal);
    this.mode = 'work'; this.emit('phase', { p, i: this.pi });
    this.checkpoint = this.pi;
  }
  choose(i) {
    const c = this.choice; if (!c) return; const o = c.options[i];
    this.choice = null; this.mode = 'work'; this.flags[`${c.id}_${o.id}`] = true; (this.choices ||= []).push({ id: c.id, pick: o.id });
    if (o.fx) this.fx(o.fx); this.emit('chosen', { c, o }); this.nextPhase();
  }

  // ---- crisis: the crew holds the patient while you bring back the beat
  startCrisis() {
    this.crises++; if (this.tip.down) this.up(); this.breath.held = false;
    if (this.crises > this.lv.rescues) { this.finish(false); return; }
    this.crisis = { t: 0, ok: 0, bad: 0, beat: .62, need: 8, last: -9 }; this.emit('crisis', { left: this.lv.rescues - this.crises });
  }
  crisisTap() {
    const c = this.crisis, ph = (c.t / c.beat) % 1, e = Math.min(ph, 1 - ph) * c.beat, good = e < .16 * Math.min(1.2, this.lv.tol) && c.t - c.last > .3; c.last = c.t;
    if (good) c.ok++; else c.bad++;
    this.emit('press', { good, n: c.ok });
    if (c.ok >= c.need) { this.crisis = null; this.st = Math.max(48, this.cap * .5); this.cap = Math.max(70, this.cap); this.stress = .4; this.breath.o2 = 95; for (const b of this.bleeders) b.rate *= .6; this.emit('rescued'); }
  }

  /** At the other table: Teo presses on the wound, and nobody minds the breath. */
  stepAway() {
    const dt = DT; this.t += dt; if (this.over || this.crisis) return; let flow = 0; for (const b of this.bleeders) if (!b.sealed && !b.dry) flow += b.rate * this.lv.bleed * .55;
    this.breath.held = false; this.breath.o2 = Math.max(84, this.breath.o2 - dt * .42 * this.lv.drop); this.st = Math.max(14, this.st - (flow * 1.15 + this.lv.hurt * .10) * dt); this.awayT = (this.awayT || 0) + dt;
    if (this.st < 40 && !this.called) { this.called = true; this.emit('calls'); } if (this.st > 55) this.called = false;
    this.beatPh = (this.beatPh + dt * this.hr / 60) % 1;
  }

  step() {
    const dt = DT; if (this.over) { this.t += dt; this.motion(); return; }
    this.t += dt;
    if (this.crisis) { const c = this.crisis; c.t += dt; this.hr = 0; this.motion(); if (c.t > 15) { this.crisis = null; this.finish(false); } return; }
    const slow = this.mode === 'choice' ? .22 : 1, d = dt * slow;
    this.reactT = Math.max(0, this.reactT - d);
    this.breath.step(d, (k, e) => { if (k === 'gasp') { this.st -= 5 * this.lv.hurt; this.toll.air += 5 * this.lv.hurt; this.stress = Math.min(1, this.stress + .5); } if (k === 'inhale') this.onInhale(); this.emit(k, e); }, clamp((60 - this.st) / 100));
    // heart
    if (!this.heartOff) {
      const target = (this.def.hr || 74) + (100 - this.st) * .6 + this.stress * 26 + Math.max(0, 94 - this.breath.o2) * 1.6;
      this.hr += (target - this.hr) * Math.min(1, d * 1.2); this.beatPh += d * this.hr / 60;
      if (this.beatPh >= 1) { this.beatPh %= 1; this.beatT = this.t; this.emit('beat', { hr: this.hr }); }
    } else { this.hr = 0; this.st -= d * 1.15 * this.lv.hurt; this.toll.heart += d * 1.15 * this.lv.hurt; }
    this.stress = Math.max(0, this.stress - d * .09);
    // bleeding
    let flow = 0;
    for (const b of this.bleeders) {
      if (b.sealed || b.dry) continue;
      const gz = this.gauzes.find((q) => dist(q.x, q.y, b.x, b.y) < q.r); let k = b.rate * this.lv.bleed * (1 + .5 * Math.exp(-this.beatPh * 4));
      if (this.goal?.type === 'press' && this.goal.on) k *= .15;
      if (gz) { const s = gz.wet / GAUZE_LIFE; k *= s < 1 ? .12 : .75; gz.wet += d * b.rate * 1.6; if (gz.wet >= GAUZE_LIFE && !gz.full) { gz.full = true; this.emit('soaked'); this.note('soaked'); } }
      b.now = k; flow += k; this.fluid.add(b.x, b.y, k * d * 1.9, .05);
    }
    if (this.fluid.total < .03) this.fluid.clear = 0; else this.fluid.clear = Math.max(0, this.fluid.clear - flow * d * .06);
    this.flow = flow; this.lost += flow * d;
    const fade = this.def.fade && !this.flags[this.def.fadeEnd] ? this.def.fade * this.lv.hurt : 0; // what the illness itself takes, until it is fixed
    this.st -= (flow * 1.15 + fade) * d; this.toll.blood += flow * 1.15 * d; this.toll.ill += fade * d;
    if (this.breath.o2 < 86) { const a = (86 - this.breath.o2) * d * .35; this.st -= a; this.toll.air += a; }
    this.cap = clamp(this.cap, 45, 100);
    if (flow < .05 && !fade && !this.heartOff && this.breath.o2 > 91 && this.st < this.cap) this.st = Math.min(this.cap, this.st + d * 1.3);
    if (this.flicker && this.mode === 'work') { const f = this.flicker, [on, dim] = this.lv.flash; f.t += d; if (f.t > (f.on ? on * f.k : dim)) { f.t = 0; f.on = !f.on; this.dark = !f.on; this.emit(f.on ? 'flash' : 'dim'); } }
    this.motion();
    if (++this.tick % 2 === 0 || !this.tick) { this.tick = this.tick || 0; this.fluid.step(d * 2, this.lv.sway * Math.sin(this.t * .83) * .25, -.05); }
    // tip follows the finger with a little inertia: a hand, not a cursor
    const p = this.tip, k = 1 - Math.exp(-dt * 34), ox = p.x, oy = p.y;
    p.x += (p.tx - p.x) * k; p.y += (p.ty - p.y) * k; p.v = Math.hypot(p.x - ox, p.y - oy) / dt;
    this.phaseT += d; this.idle += d;
    if (this.mode === 'work') this.work(dt);
    if (this.st <= 0) { this.st = 0; this.startCrisis(); }
  }

  onInhale() {
    for (const o of Object.values(this.objs)) if (o.drift && !o.gone && !o.gripped && !o.still) { o.x += o.drift.x; o.y += o.drift.y; o.ang += o.drift.r || 0; o.rot = (o.rot || 0) + (o.drift.r || 0); const e = o.edge; if (e && !o.hit && dist(o.x, o.y, e.x, e.y) < e.r) { o.hit = true; o.still = true; this.fx(e.fx); } }
    if (this.song) { const n = this.def.song; this.song.i = (this.song.i + 1) % n.length; this.song.midi = n[this.song.i]; }
  }
  extras(dt) {
    const b = this.breath, g = this.goal;
    if (this.song) this.song.on = b.ph > b.inn && b.ph < .96;
    if (g?.bubble && !b.held && b.ph < b.inn + b.out * .6) { this.bubT = (this.bubT || 0) + dt; if (this.bubT > .11) { this.bubT = 0; this.emit('bubble', { x: g.x + this.rng.range(-.02, .02), y: g.y + this.rng.range(-.02, .02) }); } }
  }

  work(dt) {
    this.extras(dt);
    const g = this.goal, T = goals[g.type], p = this.local(), tip = this.tip;
    if (tip.down) {
      tip.t += dt; tip.path += tip.v * dt; this.idle = 0;
      if (this.tool === 'suction') this.suction(p, dt);
      else if (this.tool === 'cautery' && !(g.type === 'trace' && this.mine())) this.cautery(p, dt);
      if (this.mine()) T.hold?.(this, g, p, dt);
      else if (this.tool === 'scalpel') { this.misuse += tip.v * dt; if (this.misuse > .14) { this.misuse = -.3; this.hurt('nick', p.x, p.y, 4, { rate: .8 }); } }
    }
    T.always?.(this, g, dt);
    if (g.type === 'suture') for (const s of g.s.stitches) s.pull = Math.min(1, s.pull + dt * 3.2);
    if (g.limit && this.phaseT > g.limit && !g.late) { g.late = true; this.fx(g.onLate); }
    if (T.done(this, g)) {
      // a phase that must end dry does not end while something still runs
      if (g.dry && this.bleeders.some((b) => !b.sealed && !b.dry)) { this.note('stillBleeding'); return; }
      T.end?.(this, g);
      if (!T.free) { const q = T.quality(this, g); this.qs.push({ id: g.id || g.type, type: g.type, q, why: why(this, g, q), t: this.phaseT, par: g.par || 8 }); this.emit('done', { q, id: g.id, type: g.type }); }
      if (g.end) this.fx(g.end);
      this.nextPhase();
    }
  }
  suction(p, dt) {
    const got = this.fluid.suck(p.x, p.y, .17, dt * 5.5); this.suctionOn = true;
    this.sucking = got > .002;
    if (got < .004 && this.tip.v < .06 && this.goal.type !== 'drain') this.still += dt; else this.still = Math.max(0, this.still - dt * 2);
    if (this.still > 2.2) { this.still = -1; this.stuck++; this.st -= 1.5; this.emit('pop'); }
  }
  cautery(p, dt) {
    this.hot = true; let hit = null, bd = .085 * this.lv.tol;
    for (const b of this.bleeders) { if (b.sealed || b.dry) continue; const d = dist(b.x, b.y, p.x, p.y); if (d < bd) { bd = d; hit = b; } }
    for (const b of this.bleeders) if (b !== hit) b.heating = false;
    if (hit) {
      if (hit.vessel) { this.note('tooBig'); return; }
      if (this.fluid.at(hit.x, hit.y) > .75) { this.note('wet'); this.emit('fizz'); return; }
      if (this.gauzes.some((q) => dist(q.x, q.y, hit.x, hit.y) < q.r)) { this.note('underGauze'); return; }
      hit.heating = true; hit.heat += dt * (1.0 + .25 * Math.min(1, hit.heat)); this.still = 0; this.emit('sizzle', { v: hit.heat });
      if (hit.heat >= 1.45) { this.seal(hit); hit.heating = false; this.hurt('burn', p.x, p.y, 2, null); }
    } else { this.still += dt; this.emit('sizzle', { v: .15 }); if (this.still > .55) { this.still = -.5; this.hurt('burn', p.x, p.y, 2, null); } }
  }
  /** No lamp at all: between two flashes only memory helps. */
  get blind() { return !!this.flicker && !this.flicker.on; }
  /** Distance from the tip to the closest open leak, for the ear. */
  leakAt() { const p = this.local(); let d = 9; for (const b of this.bleeders) if (!b.sealed && !b.dry && !b.vessel) d = Math.min(d, dist(p.x, p.y, b.x, b.y)); return d; }
  progress() { return this.goal ? goals[this.goal.type].progress(this, this.goal) : 0; }

  finish(ok) {
    this.goal = null; this.mode = 'over';
    if (this.gauzes.length) this.order -= 20 * this.gauzes.length;
    this.over = { ok, report: ok ? this.report() : null, why: ok ? null : Object.entries(this.toll).sort((a, b) => b[1] - a[1])[0][0] }; this.emit('over', { ok });
  }
  report() {
    const mean = (f, w = () => 1) => { let a = 0, b = 0; for (const q of this.qs) { a += f(q) * w(q); b += w(q); } return b ? a / b : 1; };
    const err = Object.entries(this.count).reduce((a, [k, n]) => a + (k === 'wrong' ? 0 : n), 0);
    const precision = Math.round(clamp(1 - (1 - mean((q) => q.q, (q) => weight(q.type))) * 1.3 - err * .014) * 100);
    const par = this.qs.reduce((a, q) => a + q.par, 0) || 1, time = this.qs.reduce((a, q) => a + q.t, 0);
    const pace = Math.round(clamp(1.05 - Math.max(0, time / par - .5) * .5) * 100);
    const calm = Math.round(clamp(1.02 - this.breath.total * .0085 - Math.max(0, 90 - this.breath.low) * .02 - (this.count.yank + this.count.tear + this.count.snap + this.count.sting) * .07 - this.crises * .25) * 100);
    const order = Math.round(clamp((this.order - this.count.wrong * 5) / 100) * 100);
    const life = Math.round(clamp(this.st, 0, 100));
    const total = Math.round(precision * .50 + calm * .20 + order * .12 + pace * .08 + life * .10);
    const rank = total >= 93 ? 3 : total >= 82 ? 2 : total >= 68 ? 1 : 0;
    const scar = Object.values(this.slits).find((s) => s.scar !== false && s.z === 0);
    return { total, rank, costs: costs(this, { total, pace, life }), precision, calm, order, pace, life, time: Math.round(time), held: Math.round(this.breath.total), err, count: { ...this.count }, qs: this.qs.map((q) => ({ id: q.id, q: +q.q.toFixed(2) })), crises: this.crises, lost: Math.round(this.lost * 10), gauze: [this.placedGauze, this.removedGauze], choices: this.choices || [],
      scar: scar && { half: scar.half, bow: scar.bow, rot: scar.rot, st: scar.stitches.map((s) => [+(s.u / scar.half).toFixed(2), +s.e.toFixed(3), +(s.slant || 0).toFixed(3)]), rough: +(1 - precision / 100).toFixed(2) } };
  }
}
Operation.prototype.tick = 0;
export { slitToLocal, slitToField };

/** Deep copy of a running simulation, so a failed operation can resume from its last phase.
    Data files, difficulty and the random generator are shared, everything else is copied. */
export function snapshot(sim) {
  const seen = new Map(), share = new Set(['def', 'lv', 'rng', 'phases', 'choice']);
  const cp = (v) => {
    if (typeof v !== 'object' || v === null) return v; if (seen.has(v)) return seen.get(v);
    if (ArrayBuffer.isView(v)) { const t = v.slice(); seen.set(v, t); return t; }
    if (v instanceof Set) { const t = new Set(v); seen.set(v, t); return t; }
    const o = Array.isArray(v) ? [] : Object.create(Object.getPrototypeOf(v)); seen.set(v, o); for (const k of Object.keys(v)) o[k] = share.has(k) ? v[k] : cp(v[k]); return o;
  };
  return cp(sim);
}
