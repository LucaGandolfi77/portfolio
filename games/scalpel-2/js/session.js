/* One playable operation: fixed-step loop, touch input, events → sound, HUD, particles. */
import { Operation, DT } from './sim/op.js';
import { Score, play, drive, beep, breathe, Voice, resume, suspend } from './audio/sound.js';
import { t, L } from './ui/i18n.js';

const OFF = { none: 0, near: 46, normal: 74, far: 104 };
export class Session {
  constructor({ stage, field, overlay, hud, surface, settings, onOver, onPause }) {
    Object.assign(this, { stage, field, overlay, hud, surface, settings, onOver, onPause }); this.score = new Score(); this.acc = 0; this.running = false; this.pid = null;
    const on = (e, f) => surface.addEventListener(e, f, { passive: false });
    on('pointerdown', (e) => { if (!this.op || !this.running) return; e.preventDefault(); if (this.pid !== null && this.op.tip.down) return; this.pid = e.pointerId; try { surface.setPointerCapture(e.pointerId); } catch { /* synthetic events */ } const p = this.tip(e); this.op.pointer('down', p.x, p.y); });
    on('pointermove', (e) => { if (e.pointerId !== this.pid || !this.op) return; e.preventDefault(); const list = e.getCoalescedEvents?.() || [e], q = this.tip(list[list.length - 1] || e); this.op.pointer('move', q.x, q.y); });
    const up = (e) => { if (e.pointerId !== this.pid || !this.op) return; this.pid = null; const p = this.tip(e); this.op.pointer('up', p.x, p.y); }; on('pointerup', up); on('pointercancel', up);
    on('touchstart', (e) => e.preventDefault()); on('contextmenu', (e) => e.preventDefault());
  }
  /** The instrument tip floats above the finger so the point of work stays visible. */
  offset() { const o = OFF[this.settings.offset] ?? 74; return { x: this.settings.left ? o * .16 : -o * .16, y: -o }; }
  tip(e) { const o = e.pointerType === 'mouse' ? { x: 0, y: 0 } : this.offset(); this.mouse = e.pointerType === 'mouse'; const r = this.surface.getBoundingClientRect(); return this.stage.toField(e.clientX - r.left + o.x, e.clientY - r.top + o.y, this.field.workZ); }
  async start(def, opts) {
    this.op = null; this.opts = opts; const op = new Operation(def, opts); await this.field.load(op, { pale: this.settings.pale }); this.op = op; this.pid = null;
    this.score.set(def.mood || 'sea'); this.score.i = 0; this.hud.open(op, { left: this.settings.left }); this.overlay.reduced = this.settings.calmfx; this.focus(true); this.running = true; this.acc = 0; this.last = 0; this.voice?.stop(); this.voice = null; this.pump();
    return op;
  }
  stop() { this.running = false; this.op = null; this.voice?.stop(); this.voice = null; this.hud.close(); this.field.clear(); drive(null); }
  pause(on) { if (!this.op) return; this.running = !on; if (on && this.op.tip.down) this.op.pointer('up', this.op.tip.x, this.op.tip.y); this.pid = null; if (on) suspend(); else resume(); }
  tool(id) { const op = this.op; if (!op || !this.running) return; op.setTool(id); this.hud.tool(id); }
  hold() { const op = this.op; if (!op || !this.running) return; op.hold(!op.breath.held); }
  focus(snap) { const p = this.op.phases[this.op.pi]; if (!p) return; const f = this.op.def.focus || {}; Object.assign(this.stage.goal, { x: p.fx0 ?? f.x ?? 0, y: p.fy0 ?? f.y ?? 0, zoom: (p.zoom || f.zoom || 1) }); if (snap) this.stage.frame(0, true); }
  buzz(ms) { if (this.settings.haptics && !this.settings.calmfx) navigator.vibrate?.(ms); }

  frame(dt) {
    const op = this.op; if (!op) return;
    if (this.running) { this.acc += Math.min(dt, .1); let n = 0; while (this.acc >= DT && n < 6) { op.step(); this.acc -= DT; n++; } if (n === 6) this.acc = 0; this.pump(); if (!this.op) return; }
    const s = this.stage.sway, k = this.settings.calmfx ? .35 : 1, w = op.lv.sway * op.swayK * (op.def.sway ?? 1); s.x = Math.sin(op.t * .43) * .05 * k * w; s.y = Math.sin(op.t * .57 + 1) * .035 * k * w; s.r = Math.sin(op.t * .37) * .012 * k * w;
    this.stage.frame(dt); this.field.sync(dt, { left: this.settings.left }); this.overlay.draw(op, this.field, dt); this.hud.update(op, dt);
    if (this.running) { drive(op, op.swayK); this.sing(op); }
  }
  sing(op) { if (!op.def.song) return; if (!this.voice) { this.voice = new Voice(); this.voice.start(); } const s = op.song; if (s) this.voice.note(s.midi, op.mode === 'work' && s.on && !op.over ? .5 : 0, Math.max(0, Math.min(1, (.16 - op.near) / .12))); }
  at(e) { return this.stage.toScreen(e.x + this.op.m.x, e.y + this.op.m.y, this.field.workZ); }
  pump() {
    const op = this.op, ev = op.events.splice(0), H = this.hud;
    for (const e of ev) {
      const f = play[e.k]; if (f && !['cut', 'sizzle', 'scrape'].includes(e.k)) f(e);
      switch (e.k) {
        case 'phase': H.phase(e.p); H.tool(op.tool); this.focus(); break;
        case 'tool': H.tool(op.tool); break;
        case 'beat': beep(op); this.score.pluck(1 - op.st / 100); break;
        case 'inhale': if (!op.def.song) breathe('in', op.breath.period, e.v); this.score.chord(op.breath.period, 1 - op.st / 100); break;
        case 'exhale': if (!op.def.song) breathe('out', op.breath.period, e.v); break;
        case 'hurt': { const p = this.at(e); this.overlay.float(p.x, p.y, t(`h.${e.kind}`), '#ffb0a0'); if (!this.settings.calmfx) this.overlay.flash = Math.min(1, this.overlay.flash + .7); this.buzz(35); break; }
        case 'gasp': H.toast(t('h.gasp'), true); this.buzz([40, 40, 60]); break;
        case 'note': H.toast(t(`n.${e.id}`)); break;
        case 'sealed': { const p = this.at(e); for (let i = 0; i < 5; i++) this.overlay.puff(p.x, p.y); this.buzz(12); break; }
        case 'click': case 'ratchet': case 'stitch': case 'tied': this.buzz(8); break;
        case 'done': if (e.q > .93 && e.type !== 'drain') { const p = this.stage.toScreen(op.tip.x, op.tip.y, this.field.workZ); for (let i = 0; i < 7; i++) this.overlay.puff(p.x, p.y, { c: '255,226,160', a: .5, r: 2, gr: 5, vy: -40 - i * 6, vx: (i - 3) * 16, l: .8 }); } break;
        case 'choice': H.choice(e.p, (i) => { op.choose(i); }); break;
        case 'crisis': H.crisis(true, t(e.left > 0 ? 'crisis' : 'crisisLast')); this.buzz([60, 60, 60]); break;
        case 'rescued': H.crisis(false); H.toast(t('back')); break;
        case 'over': H.crisis(false); this.ended = true; setTimeout(() => this.op === op && this.onOver(op), e.ok ? 1500 : 900); break;
      }
      this.onEvent?.(e, op);
    }
  }
}
export { L };
