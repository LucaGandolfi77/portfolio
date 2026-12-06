/* Procedural soundtracks and UI sounds with WebAudio. Nothing is sampled or downloaded:
 * every note is synthesised, so there is no copyrighted music anywhere. */

export class Score {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.track = null;
    this.timer = null;
  }

  #ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.7;
      this.master.connect(this.ctx.destination);
      const len = this.ctx.sampleRate;
      this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      let s = 1;
      for (let i = 0; i < len; i++) { s = (s * 16807) % 2147483647; d[i] = (s / 2147483647) * 2 - 1; }
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    return this.ctx;
  }

  setEnabled(on) {
    this.enabled = on;
    if (this.master) this.master.gain.value = on ? 0.7 : 0;
  }

  /* ---- building blocks ---- */
  #env(node, t, a, peak, d) {
    node.gain.setValueAtTime(0.0001, t);
    node.gain.exponentialRampToValueAtTime(peak, t + a);
    node.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  }
  #osc(type, freq, t, dur, peak, dest = this.bus, a = 0.005) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    this.#env(g, t, a, peak, dur);
    o.connect(g).connect(dest);
    o.start(t);
    o.stop(t + a + dur + 0.05);
    return o;
  }
  #noise(t, dur, peak, type, freq, q = 1, dest = this.bus) {
    const c = this.ctx, src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    src.buffer = this.noise;
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    this.#env(g, t, 0.002, peak, dur);
    src.connect(f).connect(g).connect(dest);
    src.start(t, Math.random() * 0.5);
    src.stop(t + dur + 0.05);
  }

  /* ---- soundtracks ---- */
  play(trackId) {
    this.stop();
    if (!this.enabled || trackId === 'silent' || !this.#ensure()) return;
    const c = this.ctx;
    this.bus = c.createGain();
    this.bus.gain.value = 0;
    this.bus.gain.linearRampToValueAtTime(0.9, c.currentTime + 1.5);
    this.bus.connect(this.master);
    this.track = trackId;
    const bpm = { techno: 128, strings: 72, drone: 40 }[trackId] || 120;
    const step = 60 / bpm / 4;          // sixteenth notes
    let next = c.currentTime + 0.1, n = 0;
    const schedule = () => {
      while (next < c.currentTime + 0.2) {
        if (trackId === 'techno') this.#techno(next, n);
        else if (trackId === 'strings') this.#strings(next, n, step);
        else this.#drone(next, n, step);
        next += step;
        n++;
      }
    };
    schedule();
    this.timer = setInterval(schedule, 40);
  }

  #techno(t, n) {
    const s = n % 16, bar = Math.floor(n / 16);
    if (s % 4 === 0) {
      const o = this.#osc('sine', 150, t, 0.28, 0.9);
      o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
    }
    if (s % 4 === 2) this.#noise(t, 0.05, 0.22, 'highpass', 7000);
    if (s % 2 === 1) this.#noise(t, 0.02, 0.08, 'highpass', 9000);
    if (s === 4 || s === 12) this.#noise(t, 0.12, 0.25, 'bandpass', 1800, 0.8);
    const roots = [55, 55, 49, 58.27];
    if (s % 4 === 2) {
      const f = this.ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 380 + 300 * Math.sin(bar * 0.7);
      f.connect(this.bus);
      this.#osc('sawtooth', roots[bar % 4], t, 0.16, 0.22, f);
    }
    if (s === 0 && bar % 2 === 1) for (const k of [1, 1.19, 1.5]) this.#osc('square', roots[bar % 4] * 4 * k, t, 0.12, 0.03);
  }

  #strings(t, n, step) {
    const s = n % 16, bar = Math.floor(n / 16);
    const chords = [[220, 261.6, 329.6], [174.6, 220, 261.6], [196, 246.9, 293.7], [164.8, 207.7, 246.9]];
    const ch = chords[bar % 4];
    if (s === 0) for (const f of ch) for (const det of [-3, 3]) {
      const o = this.#osc('sawtooth', f, t, step * 15, 0.035, this.#lp(1100), 0.6);
      o.detune.value = det;
    }
    if (s % 2 === 0) this.#osc('triangle', ch[(s / 2) % 3] * 2, t, step * 1.6, 0.06);   // the minimalist pulse
    if (s === 0 && bar % 4 === 0) this.#osc('sine', ch[0] / 2, t, step * 16, 0.12, this.bus, 0.4);
  }

  #drone(t, n, step) {
    const s = n % 16, bar = Math.floor(n / 16);
    if (s === 0) {
      for (const [f, det] of [[41.2, 0], [41.2, 7], [61.7, -4]]) {
        const o = this.#osc('sawtooth', f, t, step * 17, 0.12, this.#lp(220 + (bar % 3) * 60), 1.2);
        o.detune.value = det;
      }
      this.#noise(t, step * 16, 0.08, 'bandpass', 120, 0.6);
    }
    if (s === 8 && bar % 2 === 0) {
      const o = this.#osc('sine', 880 + (bar % 5) * 60, t, 1.4, 0.05);
      o.frequency.exponentialRampToValueAtTime(330, t + 1.2);
      this.#noise(t, 0.3, 0.1, 'highpass', 3000);
    }
  }

  #lp(freq) {
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = freq;
    f.connect(this.bus);
    return f;
  }

  stop() {
    clearInterval(this.timer);
    this.timer = null;
    if (this.bus && this.ctx) {
      const b = this.bus;
      b.gain.cancelScheduledValues(this.ctx.currentTime);
      b.gain.setValueAtTime(b.gain.value, this.ctx.currentTime);
      b.gain.linearRampToValueAtTime(0, this.ctx.currentTime + 0.6);
      setTimeout(() => b.disconnect(), 800);
    }
    this.bus = null;
    this.track = null;
  }

  /* ---- UI sounds ---- */
  sfx(name) {
    if (!this.enabled || !this.#ensure()) return;
    const c = this.ctx, t = c.currentTime + 0.01;
    const prev = this.bus;
    this.bus = this.master;
    if (name === 'tap') this.#osc('sine', 1320, t, 0.04, 0.08);
    else if (name === 'select') { this.#osc('triangle', 660, t, 0.06, 0.1); this.#osc('triangle', 990, t + 0.05, 0.08, 0.08); }
    else if (name === 'shutter') { this.#noise(t, 0.04, 0.4, 'highpass', 2500); this.#noise(t + 0.06, 0.05, 0.3, 'highpass', 3500); }
    else if (name === 'applause') for (let i = 0; i < 40; i++) this.#noise(t + i * 0.06 + Math.random() * 0.05, 0.05, 0.12 + Math.random() * 0.1, 'bandpass', 1500 + Math.random() * 1500, 1.2);
    else if (name === 'alarm') for (let i = 0; i < 3; i++) this.#osc('square', 440, t + i * 0.22, 0.12, 0.08);
    else if (name === 'reveal') [523.3, 659.3, 784, 1046.5].forEach((f, i) => this.#osc('sine', f, t + i * 0.09, 0.3, 0.09));
    this.bus = prev;
  }
}
