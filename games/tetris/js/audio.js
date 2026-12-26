// All sound is made here: struck glass (a few inharmonic partials) and a slow
// generated music. Nothing is loaded.
const SCALE = [0, 2, 4, 6, 7, 9, 11]; // lydian on D
const note = (deg, oct = 0) => 146.83 * 2 ** ((SCALE[((deg % 7) + 7) % 7] + 12 * (Math.floor(deg / 7) + oct)) / 12);
const CHORDS = [[0, 2, 4, 8], [4, 6, 8, 11], [5, 7, 9, 13], [1, 3, 5, 9], [2, 4, 6, 10], [0, 4, 8, 9]];

export class Sound {
  constructor() { this.ctx = null; this.sfx = 0.8; this.music = 0.5; this.playing = false; this.step = 0; this.voices = 0; }
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      const c = this.ctx = new AC({ latencyHint: 'interactive' });
      this.out = c.createDynamicsCompressor(); this.out.threshold.value = -14; this.out.ratio.value = 5; this.out.connect(c.destination);
      this.gS = c.createGain(); this.gM = c.createGain(); this.gS.connect(this.out); this.gM.connect(this.out);
      // a short room, built from decaying noise
      const len = c.sampleRate * 1.9, ir = c.createBuffer(2, len, c.sampleRate); let s = 7;
      for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) { s = (s * 16807) % 2147483647; d[i] = (s / 1073741823 - 1) * (1 - i / len) ** 3.2; } }
      this.room = c.createConvolver(); this.room.buffer = ir; const wet = c.createGain(); wet.gain.value = 0.22; this.room.connect(wet); wet.connect(this.out);
      this.nb = c.createBuffer(1, c.sampleRate, c.sampleRate); const n = this.nb.getChannelData(0); for (let i = 0; i < n.length; i++) { s = (s * 16807) % 2147483647; n[i] = s / 1073741823 - 1; }
      this.volumes(this.sfx, this.music);
    }
    if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
  }
  volumes(sfx, music) { this.sfx = sfx; this.music = music; if (this.ctx) { const t = this.ctx.currentTime; this.gS.gain.setTargetAtTime(sfx * 0.9, t, 0.03); this.gM.gain.setTargetAtTime(this.quiet ? 0 : music * 0.55, t, 0.2); } }
  hush(q) { this.quiet = q; if (!this.ctx) return; this.volumes(this.sfx, this.music); if (q && document.hidden) this.ctx.suspend().catch(() => {}); else if (!q) this.ctx.resume().catch(() => {}); }

  tone(f, { v = 0.2, d = 0.9, at = 0, hard = 0.5, pan = 0, bus = this.gS } = {}) {
    const c = this.ctx; if (!c || c.state !== 'running' || this.voices > 26 || (bus === this.gS && !this.sfx)) return;
    const t = c.currentTime + at, g = c.createGain(), p = c.createStereoPanner ? c.createStereoPanner() : null;
    if (p) { p.pan.value = Math.max(-0.7, Math.min(0.7, pan)); g.connect(p); p.connect(bus); p.connect(this.room); } else { g.connect(bus); g.connect(this.room); }
    [[1, 1, 1], [2.756, 0.42 * hard, 0.55], [5.404, 0.22 * hard, 0.3], [8.93, 0.10 * hard, 0.16]].forEach(([m, a, l]) => {
      if (f * m > 14000) return;
      const o = c.createOscillator(), e = c.createGain(); o.frequency.value = f * m; e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(v * a, t + 0.004); e.gain.exponentialRampToValueAtTime(0.0001, t + d * l);
      o.connect(e); e.connect(g); o.start(t); o.stop(t + d * l + 0.02); this.voices++; o.onended = () => { this.voices--; };
    });
  }
  noise({ v = 0.1, d = 0.2, f = 3000, q = 1, at = 0, to = f, type = 'bandpass' } = {}) {
    const c = this.ctx; if (!c || c.state !== 'running' || !this.sfx) return;
    const t = c.currentTime + at, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.nb; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(to, t + d);
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d); s.connect(b); b.connect(g); g.connect(this.gS); s.start(t, (t * 7) % 0.6, d + 0.05);
  }

  move(x) { this.tone(note(7 + x, 1), { v: 0.035, d: 0.12, hard: 0.2, pan: (x - 3) / 6 }); }
  rotate(d) { this.tone(note(9 + d, 1), { v: 0.06, d: 0.18, hard: 0.3 }); }
  bump() { this.noise({ v: 0.05, d: 0.05, f: 500, q: 2 }); }
  land(kind, rows, x) { this.tone(note([0, 0, 2, 4, 5, 7, 9][kind] ?? 0, 0), { v: 0.15 + Math.min(0.12, rows * 0.012), d: 0.7, hard: 0.7, pan: (x - 3) / 6 }); this.noise({ v: 0.06 + rows * 0.006, d: 0.07, f: 1400, to: 300 }); }
  pour() { this.noise({ v: 0.13, d: 0.45, f: 420, to: 1500, q: 3 }); [0, 1, 2].forEach((k) => this.tone(note(4 - k, 1), { v: 0.05, d: 0.35, at: k * 0.06, hard: 0.1 })); }
  cool() { [11, 13, 16].forEach((k, i) => this.tone(note(k, 1), { v: 0.028, d: 0.25, at: i * 0.035, hard: 0.6 })); this.noise({ v: 0.022, d: 0.3, f: 6500, to: 3500, q: 0.7 }); }
  fuse(n) { [0, 4].forEach((k, i) => this.tone(note(7 + k + (n % 5)), { v: 0.05, d: 0.6, at: i * 0.05, hard: 0.25 })); }
  light(chain, steps, colour) { const n = Math.min(14, steps); for (let i = 0; i < n; i++) this.tone(note(7 + ((colour * 2) % 7) + [0, 2, 4, 7][i % 4] + 7 * ((i / 4) | 0) * 0.5 | 0, 0) * 2 ** ((chain - 1) * 2 / 12), { v: 0.075, d: 0.8, at: (i / n) * steps * 2 / 60, hard: 0.35, pan: i / n - 0.5 }); }
  shatter(n, chain) { for (let i = 0; i < Math.min(12, 4 + n / 3); i++) this.tone(1500 + ((i * 733 + chain * 211) % 3900), { v: 0.045, d: 0.28 + (i % 4) * 0.1, at: i * 0.018, hard: 0.9, pan: ((i * 5) % 7) / 7 - 0.5 }); this.noise({ v: 0.13, d: 0.32, f: 5200, to: 2200, q: 0.6 }); }
  level() { [0, 2, 4, 7].forEach((k, i) => this.tone(note(k, 1), { v: 0.09, d: 1, at: i * 0.09 })); }
  win() { [0, 4, 7, 9, 11, 14].forEach((k, i) => this.tone(note(k, 1), { v: 0.1, d: 1.6, at: i * 0.1 })); }
  over() { [7, 5, 4, 0].forEach((k, i) => this.tone(note(k, 0), { v: 0.12, d: 1.8, at: i * 0.2, hard: 0.25 })); }
  drain() { this.noise({ v: 0.16, d: 0.9, f: 900, to: 180, q: 1.2 }); }
  tap() { this.tone(note(9, 1), { v: 0.05, d: 0.14, hard: 0.35 }); }

  // music: long pads and sparse glass notes, four bars per chord
  startMusic() { if (this.timer) return; this.next = 0; this.timer = setInterval(() => this.schedule(), 400); }
  schedule() {
    const c = this.ctx; if (!c || c.state !== 'running' || this.quiet || !this.music) { this.next = 0; return; }
    if (!this.next || this.next < c.currentTime - 1) this.next = c.currentTime + 0.1;
    while (this.next < c.currentTime + 1.2) {
      const k = this.step++, chord = CHORDS[Math.floor(k / 16) % CHORDS.length], r = (k * 2654435761 >>> 0) / 4294967296, at = this.next - c.currentTime;
      if (k % 16 === 0) chord.forEach((deg, i) => this.pad(note(deg, i ? 0 : -1), at, 8.6, 0.05));
      if (r > 0.62) this.tone(note(chord[Math.floor(r * 97) % 4] + 7, r > 0.9 ? 1 : 0), { v: 0.05, d: 2.4, at, hard: 0.18, pan: r * 1.6 - 1.3, bus: this.gM });
      this.next += 0.5;
    }
  }
  pad(f, at, d, v) {
    const c = this.ctx, t = c.currentTime + at, g = c.createGain(), lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(300, t); lp.frequency.linearRampToValueAtTime(950, t + d * 0.5); lp.frequency.linearRampToValueAtTime(300, t + d);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 2.4); g.gain.setValueAtTime(v, t + d - 2.6); g.gain.linearRampToValueAtTime(0, t + d); lp.connect(g); g.connect(this.gM); g.connect(this.room);
    for (const [ty, dt] of [['triangle', -4], ['sine', 5]]) { const o = c.createOscillator(); o.type = ty; o.frequency.value = f; o.detune.value = dt; o.connect(lp); o.start(t); o.stop(t + d + 0.05); }
  }
}
