/** Teaches one thing at a time, in the first room, by waiting until you have done it. */
export class Tutor {
  constructor(S, hud, t, kind) { this.S = S; this.hud = hud; this.t = t; this.kind = kind; this.i = 0; this.d = 0; this.steps = ['move', 'dodge', 'fire', 'cast', 'bless', 'swap']; S.hold = true; S.safeGauge = true; this.show(); }
  show() { const s = this.steps[this.i]; if (!s) { this.hud.tip(''); this.done = true; this.S.safeGauge = false; this.onend?.(); return; } const k = this.kind() === 'keys' && ['move', 'dodge', 'fire', 'cast'].includes(s) ? 'k.' : 't.'; this.hud.tip(this.t(k + s)); this.n = 0; }
  next() { this.i++; if (this.i === 2) this.S.hold = false; this.show(); }
  on(e) { const s = this.steps[this.i]; if (s === 'dodge' && e.type === 'dodge') this.next(); else if (s === 'cast' && e.type === 'cast') { if (e.prodigy || ++this.n > 1) this.next(); } else if (s === 'fire' && e.type === 'shot' && ++this.n > 5) this.next(); else if (s === 'bless' && e.type === 'shot' && ++this.n > 6) this.next(); }
  step(dt) { const s = this.steps[this.i], p = this.S.p; if (s === 'move') { this.d += Math.hypot(p.vx, p.vz) * dt; if (this.d > 4) this.next(); } if (s === 'swap' || s === 'bless') { this.n += s === 'swap' ? dt : 0; if (this.n > 7) this.next(); } if (this.S.zi > 0 && !this.done) { this.i = 9; this.S.hold = false; this.show(); } }
}
