// All sound is synthesised: no files to download. Effects, and a small generative band per region.
import { VOICES } from './voices.js';
const N = (m) => 440 * Math.pow(2, (m - 69) / 12);
const MAJ = [0, 2, 4, 7, 9], DOR = [0, 2, 3, 5, 7, 9, 10], LYD = [0, 2, 4, 6, 7, 9, 11], MIX = [0, 2, 4, 5, 7, 9, 10], AEO = [0, 2, 3, 5, 7, 8, 10];
// bpm, root, scale, chords (semitones from the root), lead voice, arpeggio density
const BAND = [
  { bpm: 92, root: 60, sc: MAJ, ch: [[0, 4, 7], [9, 12, 16], [5, 9, 12], [7, 11, 14]], lead: 'music', arp: 0.7, bass: 1 },
  { bpm: 84, root: 57, sc: DOR, ch: [[0, 3, 7], [5, 9, 12], [10, 14, 17], [0, 3, 7]], lead: 'wood', arp: 0.55, bass: 1 },
  { bpm: 76, root: 62, sc: LYD, ch: [[0, 4, 7], [2, 6, 9], [7, 11, 14], [4, 7, 11]], lead: 'glass', arp: 0.8, bass: 0.6 },
  { bpm: 100, root: 55, sc: MIX, ch: [[0, 4, 7], [10, 14, 17], [5, 9, 12], [0, 4, 7]], lead: 'wood', arp: 0.75, bass: 1 },
  { bpm: 72, root: 53, sc: AEO, ch: [[0, 3, 7], [8, 12, 15], [3, 7, 10], [10, 14, 17]], lead: 'reed', arp: 0.35, bass: 1 },
  { bpm: 60, root: 64, sc: MAJ, ch: [[0, 7, 14], [9, 16, 19], [5, 12, 16], [0, 7, 14]], lead: 'music', arp: 0.25, bass: 0 }
];
const MOTIF = [[0, 4, 1], [1, 2, 1], [2, 0, 1.5], [3.5, 1, 0.5], [4, 2, 2], [6, 5, 1], [7, 4, 1]]; // Lina's tune: beat, scale degree, length

export class Audio {
  constructor() { this.vm = 0.6; this.vs = 0.8; this.ctx = null; this.region = 0; this.heat = 0; this.night = 0; this.last = {}; }

  /** Must be called from a tap. */
  start() {
    if (this.ctx) { this.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return;
    try { this.ctx = new C({ latencyHint: 'interactive' }); } catch { return; }
    const c = this.ctx;
    this.master = c.createDynamicsCompressor(); this.master.threshold.value = -12; this.master.ratio.value = 8; this.master.connect(c.destination);
    this.sfx = c.createGain(); this.sfx.connect(this.master);
    this.mus = c.createGain(); this.mlp = c.createBiquadFilter(); this.mlp.frequency.value = 9000; this.mus.connect(this.mlp); this.mlp.connect(this.master);
    const len = c.sampleRate * 1.6, b = c.createBuffer(2, len, c.sampleRate);
    for (let k = 0; k < 2; k++) { const d = b.getChannelData(k); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
    this.rev = c.createConvolver(); this.rev.buffer = b; const g = c.createGain(); g.gain.value = 0.32; this.rev.connect(g); g.connect(this.master);
    const n = c.createBuffer(1, c.sampleRate, c.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; this.noise = n;
    this.volumes(this.vm, this.vs);
    this.bar = 0; this.at = c.currentTime + 0.3;
    this.timer = setInterval(() => this.tick(), 120);
    this.resume();
  }
  resume() { if (this.ctx && this.ctx.state !== 'running') this.ctx.resume().catch(() => {}); }
  pause() { if (this.ctx && this.ctx.state === 'running') this.ctx.suspend().catch(() => {}); }
  volumes(m, s) { this.vm = m; this.vs = s; if (this.ctx) { this.mus.gain.value = m * 3; this.sfx.gain.value = s * 2.2; } }

  // ------------------------------------------------------------ voices
  tone(f, t, d, o = {}) {
    const c = this.ctx, os = c.createOscillator(), g = c.createGain(), v = o.v ?? 0.2;
    os.type = o.type || 'sine'; os.frequency.setValueAtTime(f, t);
    if (o.to) os.frequency.exponentialRampToValueAtTime(Math.max(20, o.to), t + d);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + (o.a ?? 0.005)); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    os.connect(g);
    let out = g;
    if (o.lp) { const f2 = c.createBiquadFilter(); f2.frequency.value = o.lp; g.connect(f2); out = f2; }
    out.connect(o.bus || this.sfx); if (o.rev) out.connect(this.rev);
    os.start(t); os.stop(t + d + 0.03);
  }
  hiss(t, d, o = {}) {
    const c = this.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise; s.loop = true; f.type = o.type || 'bandpass'; f.Q.value = o.q ?? 1; f.frequency.setValueAtTime(o.f || 1200, t); if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t + d);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(o.v ?? 0.2, t + (o.a ?? 0.004)); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    s.connect(f); f.connect(g); g.connect(o.bus || this.sfx); if (o.rev) g.connect(this.rev);
    s.start(t, Math.random() * 0.8); s.stop(t + d + 0.03);
  }

  /** x: volume 0..1 (distance), p: pitch factor. */
  play(name, x = 1, p = 1, who) {
    if (!this.ctx || this.ctx.state !== 'running' || this.vs <= 0 || x < 0.03) return;
    const t = this.ctx.currentTime, key = who ? name + who : name, l = this.last[key] || 0;
    if (t - l < (who ? 0.3 : GAP[name] ?? 0.035)) return;
    this.last[key] = t;
    p *= 0.95 + Math.random() * 0.1;
    if (who) VOICES[who]?.(this, t, x * (LOUD[who] || 1), p); else FX[name]?.(this, t, x * (SOFT[name] || 1), p);
  }

  // ------------------------------------------------------------ music
  tick() {
    const c = this.ctx;
    if (c.state !== 'running') return;
    if (this.at < c.currentTime) this.at = c.currentTime + 0.1;
    while (this.at < c.currentTime + 0.5) { this.playBar(this.at); }
    this.mlp.frequency.setTargetAtTime(this.night ? 2600 : 9000, c.currentTime, 1.5);
  }
  playBar(t0) {
    const b = BAND[this.region] || BAND[0], hot = this.heat, bpm = b.bpm * (hot > 1 ? 1.32 : hot ? 1.18 : 1), q = 60 / bpm, i = this.bar++, bus = this.mus;
    this.at = t0 + q * 4;
    if (this.vm <= 0) return;
    const ch = b.ch[i % 4], sect = Math.floor(i / 8) % 4, r = b.root;
    const deg = (d) => r + 12 + b.sc[((d % b.sc.length) + b.sc.length) % b.sc.length] + 12 * Math.floor(d / b.sc.length);
    // breathing pad
    for (const n of ch) this.tone(N(r - 12 + n), t0, q * 4.4, { type: 'triangle', v: 0.034, a: q * 1.1, lp: 1400, bus, rev: true });
    // arpeggio, sparse and never the same twice
    const patt = [0, 2, 1, 2, 0, 1, 2, 1];
    for (let k = 0; k < 8; k++) if (Math.random() < b.arp * (sect === 3 ? 0.5 : 1)) this.voice('pluck', r + ch[patt[k]] + (k % 4 === 3 ? 12 : 0), t0 + q * k / 2, q * 0.9, 0.045 + 0.02 * (k % 2 === 0));
    if (b.bass || hot) { this.voice('bass', r - 24 + ch[0], t0, q * 1.6, 0.13); this.voice('bass', r - 24 + (i % 2 ? ch[2] - 12 : ch[0]), t0 + q * 2, q * 1.2, 0.1); }
    // melody: Lina's tune every eighth bar, short answers in between
    if (i % 8 === 4 && !hot) for (const [at, d, len] of MOTIF) this.voice('music', deg(d), t0 + at * q / 2 * 1.0, len * q, 0.085);
    else if (i % 2 === 1 && sect !== 3 && Math.random() < 0.75) { let d = [2, 4, 0, 1][i % 4], at = Math.random() < 0.5 ? 0 : 0.5; while (at < 3.4) { const len = [0.5, 1, 1, 1.5][Math.floor(Math.random() * 4)]; if (Math.random() < 0.8) this.voice(b.lead, deg(d), t0 + at * q, len * q, 0.06); d = Math.max(-2, Math.min(7, d + Math.floor(Math.random() * 5) - 2)); at += len; } }
    if (hot) { // fight: brushes, wood and a driving low string
      for (let k = 0; k < 8; k++) { this.hiss(t0 + q * k / 2, 0.05, { f: 6500, v: k % 2 ? 0.03 : 0.05, bus, type: 'highpass' }); this.voice('bass', r - 24 + (hot > 1 && k % 4 === 3 ? 1 : 0) + (k % 2 ? 12 : 0), t0 + q * k / 2, q * 0.4, 0.075); }
      for (const k of hot > 1 ? [0, 1.5, 2, 3.5] : [0, 2, 2.5]) this.tone(120, t0 + q * k, 0.16, { to: 45, v: 0.2, bus });
      for (const k of [1, 3]) this.hiss(t0 + q * k, 0.13, { f: 1700, v: 0.11, bus, q: 0.7 });
      if (hot > 1 && i % 2) for (let k = 0; k < 3; k++) this.voice('reed', r + ch[k % 3] + 12, t0 + q * (k + 1), q * 0.8, 0.045);
    }
  }
  voice(v, m, t, d, vol) {
    const f = N(m), bus = this.mus;
    if (v === 'pluck') this.tone(f, t, d + 0.25, { type: 'triangle', v: vol, lp: 2400, bus, rev: true });
    else if (v === 'music') { this.tone(f * 2, t, d + 0.9, { v: vol * 0.8, bus, rev: true }); this.tone(f * 6.02, t, 0.25, { v: vol * 0.16, bus }); }
    else if (v === 'glass') { this.tone(f, t, d + 1.1, { v: vol, a: 0.03, bus, rev: true }); this.tone(f * 3, t, d + 0.4, { v: vol * 0.2, a: 0.02, bus, rev: true }); }
    else if (v === 'wood') { this.tone(f, t, 0.45, { v: vol * 1.3, bus, rev: true }); this.tone(f * 4, t, 0.08, { v: vol * 0.5, bus }); }
    else if (v === 'reed') this.tone(f, t, d, { type: 'sawtooth', v: vol * 0.55, a: 0.06, lp: 1100, bus, rev: true });
    else this.tone(f, t, d, { type: 'triangle', v: vol, a: 0.01, lp: 700, bus });
  }
}

const SOFT = { step: 3, swing: 2.6, ui: 1.8, scratch: 1.9, dodge: 1.8, sow: 1.4, water: 1.5, kindle: 1.5, made: 1.6, item: 1.3 };
// evens out the voices (measured), so that a lamb is not lost next to a bear
export const LOUD = { truciolo: 2.2, galliseme: 2, forbicervo: 1.5, innaffante: 2, carpabarca: 1.6, dondolo: 2.2, ricciospillo: 2.2, librellula: 2.8, aquirazza: 1.6, strappo: 2.6, macchia: 1.3, comodalpa: 1.2, martellepre: 1.2, granchiave: 1.3, fisarmobruco: 1.3, cestaruga: 1.1, tostarana: 1.2 };
const GAP = { step: 0.12, scratch: 0.045, chop: 0.05, item: 0.05, pop: 0.05 };
export const FX = {
  step: (a, t, x, p) => a.hiss(t, 0.06, { f: 900 * p, v: 0.05 * x, q: 0.8 }),
  splash: (a, t, x, p) => { a.hiss(t, 0.3, { f: 1900 * p, to: 500, v: 0.22 * x, q: 0.6 }); a.tone(320 * p, t, 0.14, { to: 130, v: 0.12 * x }); },
  swing: (a, t, x, p) => a.hiss(t, 0.18, { f: 700 * p, to: 2600 * p, v: 0.16 * x, q: 1.4 }),
  smack: (a, t, x, p) => { a.tone(210 * p, t, 0.13, { to: 70, v: 0.32 * x, type: 'triangle' }); a.hiss(t, 0.12, { f: 1500 * p, v: 0.24 * x, q: 0.5 }); },
  bigsmack: (a, t, x, p) => { a.tone(150 * p, t, 0.26, { to: 45, v: 0.45 * x, type: 'triangle' }); a.hiss(t, 0.24, { f: 900 * p, v: 0.3 * x, q: 0.4 }); },
  chop: (a, t, x, p) => { a.tone(330 * p, t, 0.07, { to: 180, v: 0.26 * x, type: 'triangle' }); a.hiss(t, 0.05, { f: 2100 * p, v: 0.2 * x }); },
  mine: (a, t, x, p) => { a.tone(1250 * p, t, 0.16, { v: 0.1 * x, type: 'triangle' }); a.tone(1890 * p, t, 0.1, { v: 0.06 * x }); a.hiss(t, 0.05, { f: 3000, v: 0.16 * x }); },
  fall: (a, t, x) => { a.hiss(t, 0.5, { f: 500, to: 1800, v: 0.1 * x, a: 0.3 }); a.tone(90, t + 0.5, 0.3, { to: 40, v: 0.4 * x }); a.hiss(t + 0.5, 0.3, { f: 700, v: 0.25 * x }); },
  crumble: (a, t, x) => { for (let i = 0; i < 4; i++) a.hiss(t + i * 0.06, 0.12, { f: 600 + i * 200, v: 0.18 * x }); a.tone(110, t, 0.2, { to: 50, v: 0.3 * x }); },
  rustle: (a, t, x) => { a.hiss(t, 0.16, { f: 3600, v: 0.1 * x }); a.hiss(t + 0.14, 0.14, { f: 2900, v: 0.08 * x }); },
  item: (a, t, x, p) => { a.tone(620 * p, t, 0.08, { v: 0.09 * x, type: 'triangle' }); a.tone(930 * p, t + 0.05, 0.12, { v: 0.08 * x, type: 'triangle' }); },
  jump: (a, t, x, p) => a.tone(260 * p, t, 0.14, { to: 520, v: 0.09 * x, type: 'triangle' }),
  land: (a, t, x) => { a.tone(120, t, 0.1, { to: 60, v: 0.18 * x }); a.hiss(t, 0.08, { f: 700, v: 0.08 * x }); },
  dodge: (a, t, x) => a.hiss(t, 0.22, { f: 1800, to: 500, v: 0.15 * x, q: 1 }),
  ouch: (a, t) => { a.tone(240, t, 0.22, { to: 110, v: 0.24, type: 'sawtooth', lp: 900 }); a.hiss(t, 0.1, { f: 900, v: 0.2 }); },
  notice: (a, t, x) => { a.tone(520, t, 0.09, { v: 0.12 * x, type: 'square', lp: 1800 }); a.tone(690, t + 0.09, 0.14, { v: 0.12 * x, type: 'square', lp: 1800 }); },
  windup: (a, t, x) => a.tone(180, t, 0.4, { to: 420, v: 0.07 * x, type: 'sawtooth', lp: 900, a: 0.1 }),
  boom: (a, t, x, p) => { a.tone(120 * p, t, 0.34, { to: 38, v: 0.4 * x }); a.hiss(t, 0.35, { f: 800, to: 200, v: 0.28 * x, q: 0.4 }); },
  washed: (a, t) => { [0, 4, 7, 12, 16].forEach((n, i) => a.tone(N(72 + n), t + i * 0.055, 0.5, { v: 0.1, rev: true })); a.hiss(t, 0.6, { f: 3000, to: 900, v: 0.12 }); },
  pop: (a, t, x, p) => { a.tone(300 * p, t, 0.12, { to: 700, v: 0.16 * x }); a.hiss(t, 0.14, { f: 1400, v: 0.12 * x }); },
  page: (a, t) => { a.hiss(t, 0.28, { f: 2400, to: 5200, v: 0.16, q: 0.8 }); a.tone(N(76), t + 0.1, 0.5, { v: 0.05, rev: true }); },
  scratch: (a, t, x, p) => a.hiss(t, 0.07, { f: 2600 * p, v: 0.13, q: 2.2 }),
  beat: (a, t, x, p) => { a.tone(74 * p, t, 0.2, { to: 48, v: 0.5 }); a.tone(70 * p, t + 0.17, 0.2, { to: 44, v: 0.34 }); },
  friend: (a, t) => { [[0, 0], [4, 0.1], [7, 0.2], [12, 0.32], [11, 0.5], [12, 0.62], [16, 0.78]].forEach(([n, d]) => { a.tone(N(67 + n), t + d, 0.7, { v: 0.12, rev: true, type: 'triangle' }); a.tone(N(79 + n), t + d, 0.5, { v: 0.045, rev: true }); }); [48, 55, 64].forEach((n) => a.tone(N(n), t + 0.75, 1.6, { v: 0.07, type: 'triangle', a: 0.05, rev: true })); },
  torn: (a, t) => { a.hiss(t, 0.4, { f: 3800, to: 900, v: 0.3, q: 0.5 }); a.tone(300, t + 0.1, 0.4, { to: 150, v: 0.12, type: 'triangle' }); },
  heart: (a, t, x) => { a.tone(N(76), t, 0.16, { v: 0.1 * x, rev: true }); a.tone(N(81), t + 0.1, 0.3, { v: 0.1 * x, rev: true }); },
  ui: (a, t) => a.tone(520, t, 0.05, { v: 0.07, type: 'triangle' }),
  no: (a, t) => { a.tone(200, t, 0.09, { v: 0.12, type: 'triangle' }); a.tone(160, t + 0.09, 0.13, { v: 0.12, type: 'triangle' }); },
  build: (a, t, x) => { for (let i = 0; i < 3; i++) { a.tone(260 + i * 60, t + i * 0.09, 0.08, { to: 150, v: 0.2 * x, type: 'triangle' }); a.hiss(t + i * 0.09, 0.05, { f: 1800, v: 0.14 * x }); } },
  made: (a, t, x, p) => { a.tone(780 * p, t, 0.1, { v: 0.07 * x, type: 'triangle' }); a.tone(1170 * p, t + 0.07, 0.2, { v: 0.06 * x }); },
  craft: (a, t, x, p) => { a.tone(480 * p, t, 0.05, { v: 0.14 * x, type: 'triangle' }); a.hiss(t, 0.04, { f: 2500, v: 0.12 * x }); },
  kindle: (a, t, x) => a.hiss(t, 0.35, { f: 500, to: 1400, v: 0.12 * x, q: 0.6, a: 0.08 }),
  water: (a, t, x) => a.hiss(t, 0.5, { f: 2600, to: 1500, v: 0.08 * x, q: 0.7, a: 0.05 }),
  sow: (a, t, x, p) => { for (let i = 0; i < 3; i++) a.tone(700 * p + i * 90, t + i * 0.04, 0.03, { v: 0.05 * x }); },
  sing: (a, t, x) => a.tone(N(72 + MAJ[Math.floor(Math.random() * 5)]), t, 0.7, { v: 0.06 * x, a: 0.04, type: 'triangle', rev: true }),
  quest: (a, t) => [0, 7, 12].forEach((n, i) => a.tone(N(69 + n), t + i * 0.1, 0.5, { v: 0.09, type: 'triangle', rev: true })),
  level: (a, t) => [0, 4, 7, 11, 14].forEach((n, i) => a.tone(N(65 + n), t + i * 0.07, 0.8, { v: 0.1, type: 'triangle', rev: true })),
  lume: (a, t) => { [0, 7, 12, 16, 19, 24].forEach((n, i) => a.tone(N(48 + n), t + i * 0.16, 3 - i * 0.2, { v: 0.12, a: 0.06, type: 'triangle', rev: true })); a.hiss(t, 1.6, { f: 400, to: 5000, v: 0.12, a: 0.6 }); },
  bell: (a, t) => { for (let k = 0; k < 3; k++) { a.tone(392, t + k * 0.7, 1.4, { v: 0.2, rev: true }); a.tone(392 * 2.76, t + k * 0.7, 0.7, { v: 0.07, rev: true }); } },
  phase: (a, t) => { a.tone(70, t, 0.9, { to: 160, v: 0.3, type: 'sawtooth', lp: 500, a: 0.2 }); a.hiss(t, 0.8, { f: 300, to: 1800, v: 0.2, a: 0.4 }); },
  jar: (a, t, x) => { a.hiss(t, 0.3, { f: 2200, to: 500, v: 0.3 * x, q: 0.5 }); a.tone(1500, t, 0.08, { v: 0.1 * x, type: 'triangle' }); a.tone(180, t, 0.2, { to: 70, v: 0.28 * x }); },
  perfect: (a, t, x) => { [0, 7, 12].forEach((n, i) => a.tone(N(79 + n), t + i * 0.035, 0.6, { v: 0.09 * x, rev: true })); a.hiss(t, 0.3, { f: 5200, v: 0.08 * x, q: 1.4 }); },
  heal: (a, t, x) => [0, 5, 9].forEach((n, i) => a.tone(N(72 + n), t + i * 0.08, 0.5, { v: 0.07 * x, rev: true })),
  faint: (a, t) => [12, 8, 5, 0].forEach((n, i) => a.tone(N(55 + n), t + i * 0.2, 0.6, { v: 0.13, type: 'triangle', rev: true })),
  // creature voices: body size sets the pitch
  voice: () => {}
};
export const FX_NAMES = Object.keys(FX);
