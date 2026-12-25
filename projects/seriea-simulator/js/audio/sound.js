// Every sound is made here, in the browser: no recordings, no downloads.
// Three separate volumes: effects, crowd, music.
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export class Sound {
  constructor(vol = { fx: 0.8, crowd: 0.7, music: 0.5 }) { this.vol = { ...vol }; this.ctx = null; this.hype = 0.2; this.want = 0.2; }
  /** Browsers only allow sound after a touch: call this from one. */
  wake() {
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext; if (!AC) return;
    if (!this.ctx) { try { this.ctx = new AC({ latencyHint: 'interactive' }); } catch { return; } this.#build(); }
    if (this.ctx.state !== 'running') this.ctx.resume?.().catch(() => {});
  }
  sleep() { this.ctx?.suspend?.().catch(() => {}); }
  #build() {
    const c = this.ctx, out = c.createDynamicsCompressor(); out.threshold.value = -14; out.ratio.value = 5; out.connect(c.destination); this.bus = {};
    for (const k of ['fx', 'crowd', 'music']) { const g = c.createGain(); g.gain.value = this.vol[k] ** 1.6; g.connect(out); this.bus[k] = g; }
    const n = c.sampleRate * 2, buf = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0); let s = 1234567; for (let i = 0; i < n; i++) { s = (s * 16807) % 2147483647; d[i] = s / 1073741824 - 1; } this.noise = buf;
    // a small open-air echo off the houses
    const e = c.createDelay(0.5), f = c.createGain(), lp = c.createBiquadFilter(); e.delayTime.value = 0.23; f.gain.value = 0.22; lp.type = 'lowpass'; lp.frequency.value = 1800; e.connect(lp).connect(f); f.connect(e); f.connect(this.bus.fx); this.echo = e;
    // the crowd: three bands of voices that breathe at different speeds
    this.voices = [[320, 1.1, 0.5, 0.31], [760, 1.4, 0.34, 0.47], [1650, 1.6, 0.12, 0.83]].map(([hz, q, amt, lfo], i) => {
      const src = c.createBufferSource(), bp = c.createBiquadFilter(), g = c.createGain(), l = c.createOscillator(), lg = c.createGain(); src.buffer = buf; src.loop = true; src.playbackRate.value = 0.8 + i * 0.13; bp.type = 'bandpass'; bp.frequency.value = hz; bp.Q.value = q; g.gain.value = 0; l.frequency.value = lfo; lg.gain.value = 0; l.connect(lg).connect(g.gain); src.connect(bp).connect(g).connect(this.bus.crowd); src.start(0, i * 0.5); l.start(); return { bp, g, lg, amt, hz };
    });
  }
  volume(k, v) { this.vol[k] = clamp(v, 0, 1); if (this.bus) this.bus[k].gain.setTargetAtTime(this.vol[k] ** 1.6, this.ctx.currentTime, 0.05); if (k === 'music') { if (v > 0 && this.tune) this.#loop(); } }
  /** 0 = murmur, 1 = on their feet. Follows the play; null = no crowd. */
  crowd(h) { this.want = h; if (!this.ctx) return; const t = this.ctx.currentTime, on = h != null, v = clamp(h ?? 0, 0, 1.4); for (const [i, q] of this.voices.entries()) { const a = on ? q.amt * (0.10 + v * v * (0.5 + i * 0.35)) : 0; q.g.gain.setTargetAtTime(a, t, 0.25); q.lg.gain.setTargetAtTime(a * 0.35, t, 0.3); q.bp.frequency.setTargetAtTime(q.hz * (1 + v * 0.35), t, 0.3); } }
  #env(node, t, a, d, peak) { const g = this.ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); node.connect(g); return g; }
  #osc(type, f0, f1, t, a, d, peak, bus = 'fx', echo = false) { const o = this.ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + a + d); const g = this.#env(o, t, a, d, peak); g.connect(this.bus[bus]); if (echo) g.connect(this.echo); o.start(t); o.stop(t + a + d + 0.05); return o; }
  #hiss(hz, q, t, a, d, peak, bus = 'fx', type = 'bandpass', to = hz) { const s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(); s.buffer = this.noise; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(hz, t); f.frequency.exponentialRampToValueAtTime(to, t + a + d); const g = this.#env(s.connect(f), t, a, d, peak); g.connect(this.bus[bus]); s.start(t, Math.random() * 1.5); s.stop(t + a + d + 0.05); }
  play(id, k = 1) {
    if (!this.ctx || this.ctx.state !== 'running') return; const t = this.ctx.currentTime + 0.005;
    switch (id) {
      case 'kick': this.#osc('sine', 165, 62, t, 0.002, 0.11, 0.55 * k); this.#hiss(1900, 0.8, t, 0.001, 0.035, 0.25 * k); break;
      case 'shot': this.#osc('sine', 210, 48, t, 0.002, 0.19, 0.9 * k); this.#hiss(1300, 0.7, t, 0.001, 0.06, 0.5 * k); break;
      case 'touch': this.#osc('sine', 190, 95, t, 0.002, 0.06, 0.22 * k); break;
      case 'head': this.#osc('triangle', 260, 120, t, 0.002, 0.07, 0.4 * k); break;
      case 'tackle': this.#hiss(420, 0.8, t, 0.01, 0.24, 0.35, 'fx', 'bandpass', 180); this.#osc('sine', 130, 60, t + 0.05, 0.002, 0.1, 0.4); break;
      case 'save': this.#hiss(900, 0.7, t, 0.002, 0.09, 0.5); this.#osc('sine', 150, 70, t, 0.002, 0.13, 0.5); break;
      case 'post': for (const [f, a] of [[512, 0.4], [1187, 0.25], [1893, 0.16], [2710, 0.08]]) this.#osc('sine', f, f, t, 0.002, 0.9, a, 'fx', true); break;
      case 'net': this.#hiss(3400, 0.5, t, 0.02, 0.28, 0.22, 'fx', 'bandpass', 1500); break;
      case 'whistle': this.#whistle(t, 0.32); break;
      case 'whistle2': this.#whistle(t, 0.22); this.#whistle(t + 0.3, 0.5); break;
      case 'whistle3': this.#whistle(t, 0.2); this.#whistle(t + 0.28, 0.2); this.#whistle(t + 0.56, 0.8); break;
      case 'roar': this.#swell(t, 1.1 * k, 3.4); break;
      case 'ooh': this.#swell(t, 0.55 * k, 1.1, true); break;
      case 'groan': this.#swell(t, 0.42 * k, 1.5, true); break;
      case 'clap': for (let i = 0; i < 26; i++) this.#hiss(1300 + Math.random() * 1400, 1.2, t + Math.random() * 1.5, 0.001, 0.03, 0.10 * k, 'crowd'); break;
      case 'tap': this.#osc('sine', 880, 660, t, 0.002, 0.05, 0.10); break;
      case 'open': this.#osc('sine', 520, 780, t, 0.01, 0.13, 0.09); break;
      case 'good': [0, 4, 7].forEach((n, i) => this.#pluck(t + i * 0.07, 72 + n, 0.18, 'fx')); break;
      case 'bad': [3, 0].forEach((n, i) => this.#pluck(t + i * 0.1, 60 + n, 0.16, 'fx')); break;
      case 'coin': [84, 91].forEach((n, i) => this.#osc('triangle', hz(n), hz(n), t + i * 0.06, 0.002, 0.22, 0.12, 'fx', true)); break;
      case 'slow': this.#osc('sine', 300, 150, t, 0.02, 0.25, 0.08); break;
      default:
    }
  }
  #whistle(t, d) { for (const [f, a] of [[2150, 0.13], [2290, 0.10]]) { const o = this.ctx.createOscillator(), l = this.ctx.createOscillator(), lg = this.ctx.createGain(), g = this.ctx.createGain(); o.type = 'triangle'; o.frequency.value = f; l.frequency.value = 38; lg.gain.value = 70; l.connect(lg).connect(o.frequency); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(a, t + 0.02); g.gain.setValueAtTime(a, t + d - 0.03); g.gain.linearRampToValueAtTime(0.0001, t + d); o.connect(g); g.connect(this.bus.fx); g.connect(this.echo); o.start(t); l.start(t); o.stop(t + d + 0.02); l.stop(t + d + 0.02); } }
  #swell(t, a, d, down = false) { this.#hiss(down ? 620 : 540, 0.9, t, 0.09, d, a, 'crowd', 'bandpass', down ? 300 : 900); this.#hiss(down ? 1100 : 1250, 1.1, t, 0.12, d * 0.8, a * 0.6, 'crowd', 'bandpass', down ? 600 : 1700); }
  /** Bronze bells: the hum, prime, tierce, quint and nominal of a real one. */
  bell(semis, at = 0, v = 0.5) { if (!this.ctx || this.ctx.state !== 'running') return; const t = this.ctx.currentTime + at + 0.005, f = hz(60 + semis); for (const [r, a, d] of [[0.5, 0.45, 5.5], [1, 0.7, 4], [1.19, 0.5, 3], [1.5, 0.3, 2.2], [2, 0.6, 2.4], [2.51, 0.2, 1.3], [3.01, 0.16, 1]]) this.#osc('sine', f * r, f * r * 0.9995, t, 0.003, d, a * v * 0.32, 'fx', r < 2.1); }
  peal(notes, times = 2, gap = 0.34) { for (let k = 0; k < times; k++) notes.forEach((n, i) => this.bell(n - 5, (k * notes.length + i) * gap, 0.42)); }
  great() { for (let i = 0; i < 7; i++) this.bell(-17, i * 1.5, 1.05); }

  // ------------------------------------------------------------ music: a small square on a Sunday morning
  music(on) { this.tune = on; if (on) this.#loop(); else clearTimeout(this.timer); }
  #pluck(t, n, v, bus = 'music') { this.#osc('triangle', hz(n), hz(n), t, 0.004, 0.5, v, bus); this.#osc('sine', hz(n + 12), hz(n + 12), t, 0.003, 0.18, v * 0.35, bus); }
  #loop() {
    clearTimeout(this.timer); if (!this.tune) return; if (!this.ctx || this.ctx.state !== 'running' || this.vol.music <= 0) { this.timer = setTimeout(() => this.#loop(), 900); return; }
    const c = this.ctx; if (!this.nextBar || this.nextBar < c.currentTime) { this.nextBar = c.currentTime + 0.08; this.bar = this.bar || 0; }
    const Q = 0.205; // an eighth of a slow 6/8
    while (this.nextBar < c.currentTime + 1.6) {
      const b = this.bar % 16, t0 = this.nextBar, chord = CHORDS[b % 8], last = b >= 8; const mel = MELODY[b];
      [0, 3].forEach((q, i) => this.#osc('sine', hz(chord[0] - 12 + (i ? 7 : 0)), hz(chord[0] - 12 + (i ? 7 : 0)), t0 + q * Q, 0.01, 0.42, 0.20, 'music'));
      for (const q of [1, 2, 4, 5]) chord.slice(1).forEach((n) => this.#osc('triangle', hz(n), hz(n), t0 + q * Q + 0.006, 0.004, 0.13, 0.035, 'music'));
      if (this.bar % 48 < 32) mel.forEach((n, q) => { if (n == null) return; for (let r = 0; r < (last ? 2 : 1); r++) this.#pluck(t0 + (q + r * 0.5) * Q, n, r ? 0.05 : 0.10); });
      this.nextBar += Q * 6; this.bar++;
    }
    this.timer = setTimeout(() => this.#loop(), 500);
  }
}
const hz = (n) => 440 * 2 ** ((n - 69) / 12);
const CHORDS = [[48, 60, 64, 67], [53, 60, 65, 69], [48, 60, 64, 67], [55, 59, 62, 65], [57, 60, 64, 69], [50, 62, 65, 69], [55, 59, 62, 67], [48, 60, 64, 67]];
const _ = null, MELODY = [[76, _, 79, 76, _, 72], [77, _, 76, 74, _, _], [72, _, 74, 76, _, 79], [74, _, _, 71, _, 67], [69, _, 72, 76, _, 74], [77, _, 74, 72, _, 69], [71, _, 74, 79, _, 77], [76, _, _, 72, _, _],
  [79, _, 76, 84, _, 79], [81, _, 77, 76, _, _], [79, _, 76, 72, _, 76], [74, _, 77, 71, _, _], [72, _, 76, 81, _, 79], [77, _, 81, 74, _, 77], [79, _, 77, 74, _, 71], [72, _, _, 72, _, _]];
