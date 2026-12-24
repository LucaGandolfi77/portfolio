/* One playable operation: fixed-step loop, touch input, events → sound, HUD, particles. */
import { Operation, DT, snapshot } from './sim/op.js';
import { Duo } from './sim/duo.js';
import { Bot } from './sim/bot.js';
import { Score, play, drive, beep, breathe, Voice, resume, suspend } from './audio/sound.js';
import { t, L } from './ui/i18n.js';

const OFF = { none: 0, near: 46, normal: 74, far: 104 };
export class Session {
  constructor({ stage, field, overlay, hud, surface, settings, onOver, onPause }) {
    Object.assign(this, { stage, field, overlay, hud, surface, settings, onOver, onPause }); this.score = new Score(); this.acc = 0; this.running = false; this.pid = null;
    const on = (e, f) => surface.addEventListener(e, f, { passive: false });
    on('pointerdown', (e) => { this.ghostT = 0; if (!this.op || !this.running) return; e.preventDefault(); if (this.pid !== null && this.op.tip.down) return; this.pid = e.pointerId; try { surface.setPointerCapture(e.pointerId); } catch { /* synthetic events */ } const p = this.tip(e); this.op.pointer('down', p.x, p.y); });
    on('pointermove', (e) => { if (e.pointerId !== this.pid || !this.op) return; e.preventDefault(); const list = e.getCoalescedEvents?.() || [e], q = this.tip(list[list.length - 1] || e); this.op.pointer('move', q.x, q.y); });
    const up = (e) => { if (e.pointerId !== this.pid || !this.op) return; this.pid = null; const p = e.type === 'pointercancel' ? this.op.tip : this.tip(e); /* a cancelled touch may carry no position */ this.op.pointer('up', p.x, p.y); }; on('pointerup', up); on('pointercancel', up);
    on('touchstart', (e) => e.preventDefault()); on('contextmenu', (e) => e.preventDefault());
  }
  /** The instrument tip floats above the finger so the point of work stays visible. */
  offset() { const o = OFF[this.settings.offset] ?? 74; return { x: this.settings.left ? o * .16 : -o * .16, y: -o }; }
  tip(e) { const o = e.pointerType === 'mouse' ? { x: 0, y: 0 } : this.offset(); this.mouse = e.pointerType === 'mouse'; const r = this.surface.getBoundingClientRect(); return this.stage.toField(e.clientX - r.left + o.x, e.clientY - r.top + o.y, this.field.workZ); }
  async start(def, opts, from) {
    this.op = null; this.running = false; this.def = def; this.opts = opts; this.ended = false; this.snap = from || null;
    const sim = from ? snapshot(from) : def.duo ? new Duo(def.duo, opts) : new Operation(def, opts); this.duo = def.duo ? sim : null; const op = this.duo ? sim.op : sim;
    if (from) for (const o of this.duo ? sim.ops : [sim]) { o.events.length = 0; if (o.phases[o.pi]) o.emit('phase', { p: o.phases[o.pi], i: o.pi }); if (o.mode === 'choice') o.emit('choice', { p: o.choice }); o.st = Math.max(o.st, 72); }
    await this.field.load(op, { pale: this.settings.pale }); this.op = op; this.pid = null;
    this.score.set(def.mood || 'sea'); this.score.i = 0; this.hud.open(op, { left: this.settings.left }); this.overlay.reduced = this.settings.calmfx; this.focus(true); this.stage.frame(0, true); this.field.sync(0, {}); try { await this.stage.r.compileAsync(this.stage.scene, this.stage.cam); } catch { /* compile on first frame */ } this.running = true; this.acc = 0; this.last = 0; this.voice?.stop(); this.voice = null; this.pump();
    return op;
  }
  /** Crosses to the other table. The field is rebuilt from the simulation state. */
  async cross() {
    const op = this.duo.op; this.running = false; this.op = null; this.pid = null; document.body.classList.add('crossing'); await new Promise((r) => { setTimeout(r, 180); });
    await this.field.load(op, { pale: this.settings.pale }); this.op = op; this.hud.open(op, { left: this.settings.left, keep: true }); if (op.phases[op.pi]) { op.emit('phase', { p: op.phases[op.pi], i: op.pi }); if (op.mode === 'choice') op.emit('choice', { p: op.choice }); } this.focus(true); this.running = !this.paused; document.body.classList.remove('crossing'); this.pump();
  }
  bed() { if (this.running && this.duo?.canSwitch) { this.duo.swap(); play.tool(); this.cross(); } }
  stop() { this.duo = null; this.running = false; this.op = null; this.voice?.stop(); this.voice = null; this.hud.close(); this.field.clear(); drive(null); }
  pause(on) { this.paused = on; if (!this.op) return; this.running = !on; if (on && this.op.tip.down) this.op.pointer('up', this.op.tip.x, this.op.tip.y); this.pid = null; if (on) suspend(); else resume(); }
  tool(id) { const op = this.op; if (!op || !this.running) return; op.setTool(id); this.hud.tool(id); }
  hold() { const op = this.op; if (!op || !this.running) return; op.hold(!op.breath.held); }
  focus(snap) { const p = this.op.phases[this.op.pi]; if (!p) return; const f = this.op.def.focus || {}; Object.assign(this.stage.goal, { x: p.fx0 ?? f.x ?? 0, y: p.fy0 ?? f.y ?? 0, zoom: (p.zoom || f.zoom || 1) }); if (snap) this.stage.frame(0, true); }
  buzz(ms) { if (this.settings.haptics && !this.settings.calmfx) navigator.vibrate?.(ms); }

  frame(dt) {
    const op = this.op; if (!op) return;
    if (this.running) { this.acc += Math.min(dt, .1); let n = 0; while (this.acc >= DT && n < 6) { if (this.duo) { this.duo.step(); if (this.duo.op !== op) { this.acc = 0; this.pump(); this.cross(); return; } } else op.step(); this.acc -= DT; n++; } if (n === 6) this.acc = 0; this.pump(); if (!this.op) return; }
    const s = this.stage.sway, k = this.settings.calmfx ? .35 : 1, w = op.lv.sway * op.swayK * (op.def.sway ?? 1); s.x = Math.sin(op.t * .43) * .05 * k * w; s.y = Math.sin(op.t * .57 + 1) * .035 * k * w; s.r = Math.sin(op.t * .37) * .012 * k * w;
    this.stage.frame(dt); this.field.sync(dt, { left: this.settings.left, calm: this.settings.calmfx }); this.overlay.draw(op, this.field, dt); this.hud.update(op, dt, this.duo); this.coach(op, dt);
    if (this.running) { drive(op, op.swayK); this.sing(op); }
  }
  /** A ghost fingertip shows the gesture the first time an instrument is used, or after a long hesitation. */
  coach(op, dt) {
    const g = op.goal; if (!g || op.fog || op.mode !== 'work' || op.crisis || op.tip.down || !this.running) { this.overlay.ghost = null; return; }
    const learned = this.taught?.[g.type]; this.ghostT += dt; if (op.tool !== (op.phases[op.pi]?.tool) || this.ghostT < (learned ? (op.lv.hint > 1 ? 7 : 14) : 1.2)) { this.overlay.ghost = null; return; }
    if (['massage', 'wait', 'count', 'drain'].includes(g.type) || (g.type === 'spot') || ((op.dark || op.flicker) && g.type === 'seal')) { this.overlay.ghost = null; return; }
    if (!this.ghost || this.ghost.g !== g || this.ghost.k > this.ghost.L + .9) { const b = new Bot(op, { skill: 1 }), s = b.plan(); if (!s || s.tool !== op.tool) { this.ghost = null; return; } let L = 0; while (L < 7 && s.at(L)) L += .05; this.ghost = { g, s, k: 0, L }; }
    const q = this.ghost; q.k += dt; const p = q.s.at(Math.min(q.k, q.L - .06)); if (!p) return; const o = this.mouse ? { x: 0, y: 0 } : this.offset(), S = this.at(p); this.overlay.ghost = { x: S.x, y: S.y, fx: S.x - o.x, fy: S.y - o.y, a: Math.min(1, q.k * 4, (q.L + .8 - q.k) * 2) };
  }
  sing(op) { if (!op.def.song) return; if (!this.voice) { this.voice = new Voice(); this.voice.start(); } const s = op.song; if (s) this.voice.note(s.midi, op.mode === 'work' && s.on && !op.over ? .5 : 0, Math.max(0, Math.min(1, (.16 - op.near) / .12))); }
  at(e) { return this.stage.toScreen(e.x + this.op.m.x, e.y + this.op.m.y, this.field.workZ); }
  pump() {
    const op = this.op, ev = op.events.splice(0), H = this.hud;
    for (const e of ev) {
      const f = play[e.k]; if (f && !['cut', 'sizzle', 'scrape'].includes(e.k)) f(e);
      switch (e.k) {
        case 'phase': if (e.p.type !== 'choice' && op.st > 30 && !op.over) this.snap = snapshot(this.duo || op); this.ghost = null; this.ghostT = 0; H.phase(e.p); H.tool(op.tool); this.focus(); break;
        case 'tool': H.tool(op.tool); break;
        case 'beat': beep(op); this.score.pluck(1 - op.st / 100); break;
        case 'inhale': if (!op.def.song) breathe('in', op.breath.period, e.v); this.score.chord(op.breath.period, 1 - op.st / 100); break;
        case 'exhale': if (!op.def.song) breathe('out', op.breath.period, e.v); break;
        case 'hurt': { const p = this.at(e); this.overlay.float(p.x, p.y, t(`h.${e.kind}`), '#ffb0a0'); if (!this.settings.calmfx) this.overlay.flash = Math.min(1, this.overlay.flash + .7); this.buzz(35); break; }
        case 'gasp': H.toast(t('h.gasp'), true); this.buzz([40, 40, 60]); break;
        case 'note': H.toast(t(`n.${e.id}`)); break;
        case 'sealed': { const p = this.at(e); for (let i = 0; i < 5; i++) this.overlay.puff(p.x, p.y); this.buzz(12); break; }
        case 'click': case 'ratchet': case 'stitch': case 'tied': this.buzz(8); break;
        case 'done': if (this.taught && !this.taught[e.type]) { this.taught[e.type] = 1; this.onTaught?.(); } this.ghostT = 0; if (e.q > .93 && e.type !== 'drain') { const p = this.stage.toScreen(op.tip.x, op.tip.y, this.field.workZ); for (let i = 0; i < 7; i++) this.overlay.puff(p.x, p.y, { c: '255,226,160', a: .5, r: 2, gr: 5, vy: -40 - i * 6, vx: (i - 3) * 16, l: .8 }); } break;
        case 'choice': H.choice(e.p, (i) => { op.choose(i); }); break;
        case 'crisis': H.crisis(true, t(e.left > 0 ? 'crisis' : 'crisisLast')); this.buzz([60, 60, 60]); break;
        case 'rescued': H.crisis(false); H.toast(t('back')); break;
        case 'over': { H.crisis(false); const all = this.duo ? this.duo.over : op.over; if (!all) { H.toast(t('bedDone')); break; } if (this.ended) break; this.ended = true; setTimeout(() => this.op === op && this.onOver(all), e.ok ? 1700 : 1100); break; }
        case 'aim': this.field.resheet?.(e.slit); break;
        case 'bubble': { const p = this.at(e); this.overlay.puff(p.x, p.y, { c: '16,78,94', a: .9, r: 3 + Math.random() * 2.5, gr: 5, vy: -26 - Math.random() * 26, vx: (Math.random() - .5) * 46, l: 1.1, ring: true }); break; }
      }
      this.onEvent?.(e, op);
    }
  }
}
export { L };
