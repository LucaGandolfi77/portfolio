// Conducts a match on screen: the clock, the key moments, the thumb, the
// cameras and the replay. Every rule lives in engine/; this file only asks.
import { Moment, DT, GOAL_Y } from '../engine/moment.js';
import { Policy } from '../engine/policy.js';
import { Rng } from '../engine/rng.js';

import { shootoutDone, simulate } from '../engine/match.js';
import { LEVELS, ASSISTANT } from '../engine/levels.js';
import { readAttack, readTap, chooseDefender, readRun, readDefTap, readDive, source, offscreen } from '../engine/gesture.js';
import { Ambient } from '../render/ambient.js';
import { strips } from '../data/clubs.js';
import { Recorder } from './record.js';
import { sayLine, flowLine, reasonFor } from './story.js';
import { t } from '../ui/i18n.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const MIN_PER_SEC = 1.55;

export class Play {
  /** o: { stage, hud, sound, match, clubs:[home,away], me, level, defend, calm, coachMarks, onEnd } */
  constructor(o) {
    Object.assign(this, o); this.lv = LEVELS[o.level] || LEVELS.domenica; this.opp = 1 - this.me; this.fast = 1; this.acc = 0; this.rec = new Recorder(); this.clock = 0; this.running = true; this.paused = false; this.loft = 'auto'; this.seen = { att: 0, def: 0, save: 0 };
    this.match.human = this.me; this.match.sides[this.opp].vision = this.lv.vision; this.match.sides[this.opp].brain = this.lv.brain;
    this.kits = strips(this.clubs[0], this.clubs[1]); this.M = { match: this.match, name: (i) => this.clubs[i].name, man: (i, id) => this.match.player(i, id)?.last ?? '' };
    this.stage.calm = !!o.calm; this.stage.ground.colours(this.clubs[0].kit.a, this.clubs[0].kit.b); this.recast();
    this.amb = new Ambient(this.match.sides.map((s) => s.lineup), this.match.sides.map((s) => s.shape), this.match.seed % 9999 + 1);
    this.stage.onEvent = (e) => this.#hear(e); this.#bind(); this.phase = 'intro'; this.pt = 0; this.stage.moods(() => null); this.stage.camera('intro', { cut: 1 }); this.hud.start(this); this.sound.music(false); this.sound.crowd(0.35);
  }
  // ------------------------------------------------------------ people on the pitch
  recast() {
    const list = []; this.match.sides.forEach((s, i) => s.lineup.forEach((id, k) => { if (!id) return; const p = s.by.get(id), gk = k === 0, a = i ? '#f2d13c' : '#2fbf8f'; list.push({ id, side: i, keeper: gk, look: p.look, num: p.num, captain: s.by.get(id).cap, strip: gk ? { pattern: 'solid', a, b: '#1c1c22', c: '#1c1c22', shorts: '#1c1c22', socks: a, gloves: '#ffffff' } : this.kits[i] }); }));
    this.stage.cast(list);
  }
  // ------------------------------------------------------------ the thumb
  #bind() {
    const el = this.stage.canvas, on = (n, f) => { el.addEventListener(n, f, { passive: false }); (this.off ??= []).push(() => el.removeEventListener(n, f)); }; el.style.touchAction = 'none';
    on('pointerdown', (e) => { if (this.g || !e.isPrimary) return; e.preventDefault(); this.sound.wake(); try { el.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ } const x = e.clientX, y = e.clientY; this.g = { id: e.pointerId, x0: x, y0: y, sx: x, sy: y, x, y, path: [[x, y]], t: performance.now(), goal: null }; if (this.phase === 'card' || this.phase === 'replay' || this.phase === 'intro' || this.phase === 'after') { this.skip = true; this.g = null; } });
    on('pointermove', (e) => { const g = this.g; if (!g || e.pointerId !== g.id) return; e.preventDefault(); g.x = e.clientX; g.y = e.clientY; const l = g.path[g.path.length - 1]; if (Math.hypot(g.x - l[0], g.y - l[1]) > 5) { g.path.push([g.x, g.y]); if (g.path.length > 90) g.path.splice(1, 1); } });
    on('pointerup', (e) => { if (this.g?.id === e.pointerId) this.#release(); }); on('pointercancel', (e) => { if (this.g?.id === e.pointerId) this.#drop(); });
  }
  #drop() { this.g = null; this.edges = []; this.hud.mates?.([], this); this.aim = null; this.stage.aim(null); this.stage.lens(null); this.hud.aim(null); this.hud.glove(null); }
  get mine() { return this.phase === 'moment' && this.hands && this.att; }
  #release() {
    const g = this.g, m = this.m; if (this.phase !== 'moment' || !this.hands) return this.#drop(); const tap = Math.hypot(g.x - g.sx, g.y - g.sy) < 11 && g.path.length < 6;
    let ok = false;
    if (this.att) { const c = tap ? readTap(m, g.x, g.y, this.stage, this.edges) : readAttack(m, g, this.stage, { snap: this.lv.snap, loftMode: this.loft })?.cmd; if (c) { ok = m.act(c); if (ok) this.acts++; } }
    else if (this.saving) { if (!tap) { ok = m.act(readDive(m, g)); if (ok) this.saving = 'done'; } }
    else { const c = tap ? readDefTap(m, this.sel, g.x, g.y, this.stage) : readRun(m, this.sel, g, this.stage)?.cmd; if (c) { ok = m.act(c); this.acts++; const p = m.players.find((q) => q.id === c.id); if (p && c.type === 'run') { p.hold = true; this.holdT = 1.6; } } }
    if (ok) this.sound.play('tap'); this.#drop();
  }
  #think(real) { // how fast the world moves right now
    const m = this.m, L = this.lv; let want = L.live; this.free = false;
    if (!this.hands) return this.handedOver ? 2 : 1.25;
    if (this.saving) return this.saving === 'done' ? 0.85 : L.dive;
    if (this.att && m.setPiece && !m.touches && !m.carrier?.wind) { this.free = true; return 0; } // the ball is still: take your time
    if (this.g) { if (!this.spent) { want = L.slow; this.think -= real; if (this.think <= 0) { this.think = 0; this.spent = true; this.sound.play('slow'); } } } // once it is gone it stays gone until the finger lifts
    else if (this.att && m.carrier?.side === 0 && this.settle > 0) { this.settle -= real; want = Math.max(L.slow * 2.2, 0.3); }
    else { this.spent = false; this.think = Math.min(this.thinkMax, this.think + real * 0.22); }
    return want;
  }
  // ------------------------------------------------------------ frame
  frame(real) {
    if (!this.running) return; real = Math.min(real, 0.06); this.#keys(); const f = this['on_' + this.phase]; if (this.paused) { this.stage.render(0.0001, this.F, real); return; }
    this.pt += real; f?.call(this, real); this.hud.tick(this, real); this.stage.render(real * (this.phase === 'moment' ? Math.max(this.ts || 0.05, 0.25) : 1), this.F, real);
  }
  go(p) { this.phase = p; this.pt = 0; this.skip = false; this.hud.phase(this, p); }
  #flow(dt) { const po = this.match.possession(); this.F = this.amb.step(dt, po, this.match.momentum * 0.8); this.F.userSide = this.me; for (const e of this.F.events) this.stage.react(e, this.F); this.stage.put(this.F, null, 1, dt, 1); }
  on_intro(dt) { this.#flow(dt * 0.4); if (this.pt > 5.2 || this.skip) { this.sound.play('whistle'); this.stage.camera('wide', { cut: this.skip }); if (this.drills) return this.#drill(0); this.go('flow'); } }
  // The tutorial: real moments, one skill at a time, repeated until it works.
  #drill(i) { const q = this.drills[i]; if (!q) { this.go('end'); return this.hud.taught(this).then((v) => { this.dispose(); this.onEnd?.(null, v); }); } if (this.di !== i) this.missed = 0; this.di = i; const M = this.match, side = q.side; M.minute = i * 5 + 1; this.begin({ type: 'moment', side, kind: q.kind, why: 'plan', text: q.text, plans: M.sides.map((s) => s.plan), spec: { kind: q.kind, seed: q.seed + (this.tries = (this.tries || 0) + 1), att: { ...M.team(side), edge: q.edge || 0 }, def: M.team(1 - side), minute: M.minute } }); }
  on_flow(dt) {
    this.#flow(dt); this.stage.camera('wide'); const h = 0.32 + Math.abs(this.match.momentum) * 0.25 + (this.match.minute > 80 ? 0.12 : 0); this.sound.crowd(h); this.stage.ground.u.uHype.value += (h * 0.5 - this.stage.ground.u.uHype.value) * dt;
    this.clock += dt * MIN_PER_SEC * this.fast; if (this.clock < 1) return; this.clock -= 1; this.#next();
  }
  #next() {
    const n = this.match.next(true); this.hud.score(this);
    if (n.type === 'minute') { const l = flowLine(this.M, this.me); if (l) this.hud.say(l); return; }
    if (n.type === 'note') { const l = sayLine(n.e, this.M); if (l) this.hud.say(l, n.e.type); if (n.e.type === 'yellow' || n.e.type === 'red') this.sound.play('whistle'); this.recast(); this.amb.set(this.match.sides.map((s) => s.lineup), this.match.sides.map((s) => s.shape)); if (n.e.type === 'red' && n.e.side === this.me) this.hud.pulse('tactics'); if (n.e.type === 'injury' && n.e.side === this.me) this.hud.pulse('subs'); return; }
    if (n.type === 'moment') return this.begin(n);
    if (n.type === 'half') { this.sound.play('whistle2'); this.go('half'); this.hud.half(this).then(() => { this.sound.play('whistle'); this.recast(); this.amb.set(this.match.sides.map((s) => s.lineup), this.match.sides.map((s) => s.shape)); this.go('flow'); }); return; }
    if (n.type === 'shootout') return this.#pens();
    this.finish();
  }
  on_half(dt) { this.#flow(dt * 0.3); this.stage.camera('wide'); }
  // ------------------------------------------------------------ a key moment
  begin(n) {
    this.recast(); this.n = n; this.att = n.side === this.me; this.hands = !this.handed && (this.att || this.defend !== false); this.handedOver = false; const m = this.m = new Moment(n.spec), v = this.match.sides[n.side].vision;
    this.pol = new Policy(new Rng(n.spec.seed ^ 0x5bd1), this.att ? ASSISTANT.vision : v); this.ev = 0; this.acts = 0; this.sel = null; this.saving = null; this.spent = false; m.manual = !this.att && this.hands; this.acc = 0; this.settle = this.lv.settle + 0.5; this.rec.start(m.players); this.rec.push(m); this.goalAt = 0; this.#drop();
    const s = this.match.sides[this.me], ids = s.lineup.filter(Boolean), e = ids.reduce((a, id) => a + s.energy[id], 0) / ids.length, c = ids.reduce((a, id) => a + s.by.get(id).a.com, 0) / ids.length;
    this.thinkMax = this.lv.think * (0.72 + c * 0.0028 + (e - 70) * 0.004); this.think = this.thinkMax;
    this.#show(1, 0); this.stage.moods(() => null); this.stage.mark && (this.stage.mark.visible = false); this.stage.camera(this.att ? 'attack' : 'defend', { cut: 1 }); this.go('card'); this.hud.card(this, n); this.sound.play('open'); this.sound.crowd(0.55);
  }
  on_card() { this.#show(1, 0); this.stage.camera(this.att ? 'attack' : 'defend'); if (this.pt > (this.n.text ? 6 : this.fast > 1 ? 1.1 : 1.9) || this.skip) { this.go('moment'); this.hud.hint(this.#hint()); } }
  #hint() { const m = this.m; if (!this.hands) return t('card.hands'); if (this.drills) return t(this.n.text); if (this.att) return t(m.kind === 'rigore' ? 'hint.pen' : m.kind === 'angolo' ? 'hint.corner' : 'hint.att'); return m.kind === 'rigore' ? t('hint.save') : t('hint.def'); }
  handOver() { if (this.phase === 'moment') { this.hands = false; this.m.manual = false; this.handedOver = true; this.#drop(); this.hud.hint(t('card.hands')); for (const p of this.m.players) p.hold = false; } }
  on_moment(real) {
    const m = this.m; const ts = this.#think(real); this.ts = this.ts == null ? ts : this.ts + (ts - this.ts) * Math.min(1, real * (ts < this.ts ? 16 : 7)); this.acc += real * this.ts; let k = 0;
    while (this.acc >= DT && k++ < 5) { this.acc -= DT; this.#step(); if (this.phase !== 'moment') return; }
    this.#show(clamp(this.acc / DT, 0, 1), real); this.#aim(); const b = m.ball, risk = clamp((b.y - 8) / 44, 0, 1); this.sound.crowd(0.35 + risk * 0.55); this.stage.ground.u.uHype.value += (risk * 0.55 - this.stage.ground.u.uHype.value) * real * 2;
    this.stage.camera(this.saving ? 'save' : this.att ? 'attack' : 'defend', { with: this.att ? null : this.sel, lift: this.g && !this.g.goal ? 0.55 : 0 });
  }
  #step() {
    const m = this.m, held = m.carrier; if (this.att ? !this.hands : true) this.pol.attack(m); m.step(); this.rec.push(m);
    if (this.holdT > 0) { this.holdT -= DT; if (this.holdT <= 0) for (const p of m.players) p.hold = false; }
    if (this.att && m.carrier && m.carrier !== held && m.carrier.side === 0) { this.settle = this.lv.settle; if (this.g && this.aim?.by !== m.carrier) this.#rebase(); }
    if (!this.att && this.hands) this.sel = this.g && this.sel && !this.sel.stun ? this.sel : chooseDefender(m, this.sel);
    while (this.ev < m.events.length) { const e = m.events[this.ev++]; this.rec.event(e); this.stage.react(e, this.F); if (e.type === 'shot' && !this.att && this.hands && Math.abs(e.aimX) < 4.6) { this.saving = 'ready'; this.g = null; this.#drop(); this.stage.camera('save', { cut: 1 }); this.hud.hint(t('hint.save')); } }
    if (this.saving && m.ball.flight?.type !== 'shot' && !m.done) { this.saving = null; this.stage.camera('defend', { cut: 1 }); this.hud.hint(this.#hint()); }
    if (m.done) this.#over();
  }
  // A new man on the ball while the finger is down: the line starts from him.
  #rebase() { const g = this.g; g.x0 = g.x; g.y0 = g.y; g.path = [[g.x, g.y]]; g.goal = null; }
  #show(k, real) { const n = this.rec.n; if (!n) return; this._a = this.rec.read(Math.max(0, n - 2), this._a?.who === this.rec.who ? this._a : null); this._b = this.rec.read(n - 1, this._b?.who === this.rec.who ? this._b : null); this._a.who = this._b.who = this.rec.who; const F = this.F = this._b; F.live = !this.m.done; F.userSide = this.att ? 0 : 1; this.stage.put(F, this._a, k, real, this.phase === 'moment' ? this.ts ?? 1 : 1); }
  #aim() {
    const m = this.m, g = this.g; if (!this.hands) return;
    if (this.att) { const a = g && readAttack(m, g, this.stage, { snap: this.lv.snap, loftMode: this.loft }); this.aim = a; this.stage.aim(a || null); this.stage.lens(a?.lens || null); this.hud.aim(a); this.edges = m.kind === 'rigore' ? [] : offscreen(m, this.stage, this.stage.w, this.stage.h); this.hud.mates(this.edges, this); if (!a && !g && source(m)?.early && this.acts) this.hud.hint(t('hint.first')); return; }
    const M = this.stage.mark, s = this.sel;
    if (this.saving === 'ready') { if (M) M.visible = false; if (g) { const d = readDive(m, g), q = this.stage.toScreen(d.x, d.z, GOAL_Y - 0.4); this.hud.glove(q, true); } else { const k = m.keeper(1), q = this.stage.toScreen(k.x, 1.2, k.y); this.hud.glove(q, false); } return; }
    if (M) { M.visible = !!s && !this.saving; if (s) { M.position.set(s.x, 0.04, -s.y); const c = m.carrier, near = c && Math.hypot(s.x - c.x, s.y - c.y) <= 2.1; this.stage.tick.material.color.copy(M.material.color); M.material.color.set(near ? (m.exposed(c) ? '#7dffa8' : '#ff9a80') : '#ffe27a'); M.scale.setScalar(near && m.exposed(c) ? 1.35 : 1); this.hud.tackle(near ? (m.exposed(c) ? 'go' : 'wait') : null); } else this.hud.tackle(null); }
    { const q = s && this.stage.toScreen(s.x, 0.9, s.y), W = this.stage.w, H = this.stage.h; this.hud.mates(q && !this.saving && (q.x < 0 || q.x > W || q.y < 80 || q.y > H) ? [{ id: s.id, x: clamp(q.x, 26, W - 26), y: clamp(q.y, 150, H - 130), a: Math.atan2(q.y - H / 2, q.x - W / 2) }] : [], this); }
    const a = g && !this.saving && readRun(m, s, g, this.stage); this.stage.aim(a || null); this.hud.aim(a ? { kind: 'run' } : null);
  }
  // ------------------------------------------------------------ afterwards
  #over() {
    const m = this.m, d = m.done; this.#drop(); this.hud.tackle(null); if (this.stage.mark) this.stage.mark.visible = false; this.ts = 1; this.d = d; 
    if (this.pens) this.#kicked(d); else if (this.drills) this.passed = this.drills[this.di].ok(d, m); else { this.entry = this.match.resolve(d); this.match.sides[this.n.side].log ??= []; }
    const nm = this.M.man(this.n.side, d.by) || this.M.man(1 - this.n.side, d.by), goal = d.type === 'goal'; this.hud.score(this);
    if (goal) { this.sound.play('net'); const us = this.n.side; this.sound.play(us === 0 || this.match.neutral ? 'roar' : 'groan', 1); this.sound.peal(this.clubs[us].bell, us === this.me ? 2 : 1); this.hud.goal(this, d, nm); }
    else { this.hud.result(t(m.post && d.type !== 'corner' ? 'res.post' : 'res.' + d.type, { b: nm }), reasonFor(d), this.att === (['foul', 'penalty', 'corner'].includes(d.type))); if (d.shots) this.sound.play('ooh'); if (['foul', 'penalty', 'offside'].includes(d.type)) this.sound.play('whistle'); else if (d.shots && this.n.side === 1) this.sound.play('clap'); }
    this.go('after');
  }
  on_after(dt) {
    const m = this.m, d = this.d; this.acc += dt; let k = 0; if (d.type === 'goal') this.#party(); while (this.acc >= DT && k++ < 4) { this.acc -= DT; m.step(); this.rec.push(m); } this.#show(this.acc / DT, dt);
    if (d.type === 'goal') {
      this.stage.ground.u.uWave.value = -95 + this.pt * 62; this.stage.ground.u.uHype.value = 1; this.sound.crowd(1.1); if (this.pt > 1.05 && !this.party) { this.party = true; const a = this.n.side; this.stage.moods((id, q) => (q.sideTag === a ? (id === d.shooter ? 'joy' : q.keeper ? 'fist' : 'joy') : 'grief')); this.stage.camera('celebrate', { id: d.shooter, cut: 1 }); }
      if ((this.pt > 4.4 || (this.skip && this.pt > 0.8))) { this.party = false; this.stage.moods(() => null); if (this.skip || this.fast > 1 || this.pens) return this.#back(); this.rp = { v: 0, i: Math.max(this.rec.first, this.goalFrame() - 62) }; this.stage.shake = 0; this.go('replay'); this.hud.replay(true); } this.skip &&= this.pt > 0.8; return;
    }
    this.stage.camera(this.saving ? 'save' : this.att ? 'attack' : 'defend'); if (this.pt > (this.fast > 1 ? 0.9 : 1.7) || this.skip) this.#back();
  }
  goalFrame() { const e = this.rec.ev.find((q) => q.type === 'goal'); return e ? e.at : this.rec.n - 60; }
  #party() { const m = this.m, s = m.players.find((p) => p.id === this.d.shooter); if (!s) return; const tx = (s.x > 0 ? 1 : -1) * 25, ty = 46; for (const p of m.players) { if (p.side !== 0 || p.slot === 'GK') continue; const x = p === s ? tx : s.x + ((p.id.length * 7 + p.x) % 3) - 1.5, y = p === s ? ty : s.y - 1.6, dx = x - p.x, dy = y - p.y, L = Math.hypot(dx, dy), v = this.pt < 0.25 || L < 1.4 ? 0 : Math.min(p === s ? 5.2 : 6, L * 1.4); if (p === s && this.pt > 2.4) continue; p.vx = (dx / (L || 1)) * v; p.vy = (dy / (L || 1)) * v; p.stun = 0; if (v > 1) p.h = Math.atan2(p.vx, p.vy); } }
  on_replay(dt) {
    const r = this.rp, end = this.goalFrame() + 20; r.i += dt * 30 * (r.v === 0 ? 0.62 : 0.42); const i = Math.floor(r.i), a = this.rec.read(i, this._c?.who === this.rec.who ? this._c : null), b = this.rec.read(Math.min(i + 1, this.rec.n - 1), this._d?.who === this.rec.who ? this._d : null); a.who = b.who = this.rec.who; this._c = a; this._d = b; this.F = b; b.live = false; this.stage.put(b, a, r.i - i, dt, 0.5);
    for (const e of this.rec.ev) if (e.at > (r.last ?? i) && e.at <= i && ['wind', 'header', 'dive', 'goal'].includes(e.type)) { const h = this.stage.onEvent; this.stage.onEvent = null; this.stage.react(e, b); this.stage.onEvent = h; if (e.type === 'goal') this.sound.play('net'); } r.last = i;
    this.stage.camera('replay', { v: r.v, x: this.d.x, cut: !r.on }); r.on = true; if (r.i >= end) { r.v++; r.on = false; r.last = null; r.i = Math.max(this.rec.first, this.goalFrame() - (r.v === 1 ? 26 : 30)); if (r.v > 1) return this.#back(); } if (this.skip) this.#back();
  }
  #back() {
    this.hud.replay(false); this.hud.result(null); this.hud.hint(''); this.stage.moods(() => null); this.stage.ground.u.uWave.value = -999; this.saving = null; this.m = this.m; if (this.pens) return this.#pens(); if (this.drills) return this.#drill(this.di + (this.passed || ++this.missed > 2 ? 1 : 0));
    this.recast(); this.amb.set(this.match.sides.map((s) => s.lineup), this.match.sides.map((s) => s.shape)); this.stage.camera('wide', { cut: 1 }); if (this.stage.rings) this.stage.rings.count = 0; this.go('flow'); if (this.match.queue.length) this.clock = 0.6;
  }
  // ------------------------------------------------------------ penalties
  #pens() { const P = this.pens ??= { s: [0, 0], k: [0, 0], marks: [[], []] }; if (shootoutDone(P.s, P.k)) { this.match.settlePens(P.s.slice()); this.pens = null; this.match.next(); return this.finish(); } const i = P.k[0] <= P.k[1] ? 0 : 1; this.hud.pens(P, this); this.begin({ type: 'moment', side: i, kind: 'rigore', why: 'penalty', spec: this.match.penaltySpec(i, P.k[i]), plans: this.match.sides.map((s) => s.plan), shoot: true }); }
  #kicked(d) { const P = this.pens, i = this.n.side; P.k[i]++; P.marks[i].push(d.type === 'goal'); if (d.type === 'goal') P.s[i]++; this.hud.pens(P, this); }
  // ------------------------------------------------------------ ends
  assist() { // the assistant finishes the match, by the same rules
    const s = this.match.sides[this.me]; s.vision = ASSISTANT.vision; s.brain = ASSISTANT.brain; if (this.phase === 'moment' || this.phase === 'card') { if (!this.pens) { let g = 0; while (!this.m.done && g++ < 1500) { this.pol.attack(this.m); this.m.step(); } this.match.resolve(this.m.done); } } this.match.human = null; if (this.pens) { this.match.pens = null; this.pens = null; } simulate(this.match); this.match.human = this.me; this.hud.score(this); this.finish();
  }
  finish() { if (this.phase === 'end') return; this.onResult?.(this.match); // the week is saved before anyone reads the numbers
    this.sound.play('whistle3'); this.sound.play('clap'); this.go('end'); this.stage.camera('wide'); const w = this.match.winner; this.sound.crowd(0.4); this.hud.full(this, w === this.me ? 'win' : w == null ? 'draw' : 'loss').then(() => { this.dispose(); this.onEnd?.(this.match); }); }
  on_end(dt) { this.#flow(dt * 0.3); this.stage.camera('wide'); }
  pause(v = !this.paused) { this.paused = v; if (v) this.#drop(); this.sound.crowd(v ? null : 0.35); }
  dispose() { this.running = false; for (const f of this.off || []) f(); this.off = []; this.stage.onEvent = null; this.stage.aim(null); this.stage.lens(null); this.sound.crowd(null); this.hud.stop(); }
  #hear(e) { const s = this.sound; switch (e.type) { case 'pass': s.play('kick', e.loft ? 1 : 0.75); break; case 'wind': break; case 'shot': s.play('shot'); if (navigator.vibrate && this.mine) navigator.vibrate(12); break; case 'control': s.play('touch'); break; case 'header': s.play('head'); break; case 'tackle': s.play('tackle'); this.stage.shake = 0.5; break; case 'save': s.play('save'); this.stage.shake = 0.6; break; case 'block': s.play('save', 0.7); break; case 'post': s.play('post'); this.stage.shake = 1; s.play('ooh'); break; case 'goal': this.stage.shake = 0.8; break; default: } }
  // Keyboard: arrows draw the line, space lets it go, S asks the assistant.
  key(e, down) {
    if (this.paused) return false; const k = e.key; if (!['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ', 'Enter'].includes(k)) return false; if (!down) { this.keys?.delete(k); return true; } if (e.repeat) return true;
    if (['card', 'replay', 'intro', 'after'].includes(this.phase)) { this.skip = true; return true; } if (this.phase !== 'moment') return false; (this.keys ??= new Set()).add(k);
    if (k.startsWith('Arrow') && !this.g) { const x = this.stage.w / 2, y = this.stage.h * 0.75; this.g = { id: 'key', x0: x, y0: y, sx: x, sy: y, x, y, path: [[x, y]], goal: null }; }
    if (k === ' ' || k === 'Enter') { if (!this.g) this.g = { id: 'key', x0: 0, y0: 0, sx: 0, sy: 0, x: 0, y: 0, path: [[0, 0]], goal: null, tapKey: true }; if (this.g.tapKey && !this.att && this.sel && this.m.carrier) { const q = this.stage.toScreen(this.m.carrier.x, 0.9, this.m.carrier.y); this.g.x = this.g.sx = q.x; this.g.y = this.g.sy = q.y; } this.#release(); } return true;
  }
  #keys() { const g = this.g; if (g?.id !== 'key' || !this.keys?.size) return; const v = 5; if (this.keys.has('ArrowUp')) g.y -= v; if (this.keys.has('ArrowDown')) g.y += v; if (this.keys.has('ArrowLeft')) g.x -= v; if (this.keys.has('ArrowRight')) g.x += v; g.path.push([g.x, g.y]); if (g.path.length > 90) g.path.splice(1, 1); }
}
