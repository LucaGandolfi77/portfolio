// OPIS' — procedural sound (WebAudio). Nothing is downloaded: every sound is synthesised.
export class Sound {
  constructor() { this.ctx = null; this.enabled = true; this.amb = null; this.ambSet = null; }

  start() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.7;
      this.master.connect(this.ctx.destination);
      const n = this.ctx.sampleRate * 2;
      this.noiseBuf = this.ctx.createBuffer(1, n, this.ctx.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === "suspended") this.ctx.resume();
  }

  setEnabled(on) {
    this.enabled = on;
    if (this.master) this.master.gain.value = on ? 0.7 : 0;
  }

  _noise(type, freq, q = 1) {
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    const f = this.ctx.createBiquadFilter();
    f.type = type; f.frequency.value = freq; f.Q.value = q;
    src.connect(f);
    return { src, out: f };
  }

  // Looping room tone for each set: stove crackle (kitchen), low room hum (front room), wind (yard).
  setAmbient(set) {
    if (!this.ctx || set === this.ambSet) return;
    this.ambSet = set;
    if (this.amb) { const old = this.amb; old.g.gain.setTargetAtTime(0, this.ctx.currentTime, 0.2); setTimeout(() => old.nodes.forEach((x) => x.stop?.()), 800); }
    const g = this.ctx.createGain();
    g.connect(this.master);
    const nodes = [];
    if (set === "kitchen") {
      const c = this._noise("bandpass", 1800, 0.7);
      c.out.connect(g); c.src.start(); nodes.push(c.src);
      g.gain.value = 0.05;
    } else if (set === "yard") {
      const w = this._noise("lowpass", 520, 0.4);
      w.out.connect(g); w.src.start(); nodes.push(w.src);
      g.gain.value = 0.07;
    } else {
      const o = this.ctx.createOscillator();
      o.frequency.value = 55; o.type = "triangle";
      o.connect(g); o.start(); nodes.push(o);
      g.gain.value = 0.02;
    }
    this.amb = { g, nodes };
  }

  _env(gain, attack, decay) {
    const g = this.ctx.createGain();
    const t = this.ctx.currentTime;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
    g.connect(this.master);
    return g;
  }

  // One-shot sounds by name (the names used in film.js).
  play(name) {
    if (!this.ctx || !this.enabled) return;
    const t = this.ctx.currentTime;
    const osc = (type, f0, f1, dur, gain) => {
      const o = this.ctx.createOscillator();
      o.type = type;
      o.frequency.setValueAtTime(f0, t);
      o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
      const g = this._env(gain, 0.005, dur);
      o.connect(g); o.start(t); o.stop(t + dur + 0.05);
    };
    const noise = (type, f, q, dur, gain) => {
      const n = this._noise(type, f, q);
      const g = this._env(gain, 0.003, dur);
      n.out.connect(g); n.src.start(t); n.src.stop(t + dur + 0.05);
    };
    switch (name) {
      case "knock": osc("sine", 120, 60, 0.18, 0.5); noise("lowpass", 900, 0.5, 0.05, 0.3); break;
      case "knock_rail": noise("bandpass", 2400, 4, 0.08, 0.25); osc("sine", 900, 500, 0.08, 0.08); break;
      case "axe": noise("lowpass", 700, 0.6, 0.12, 0.6); osc("sine", 110, 45, 0.15, 0.35); break;
      case "stove_pop": noise("highpass", 2600, 1, 0.06, 0.12); break;
      case "clock": noise("highpass", 3800, 2, 0.02, 0.18); break;
      case "step": osc("sine", 140, 70, 0.12, 0.3); noise("lowpass", 500, 0.5, 0.06, 0.15); break;
      case "distant_steps": osc("sine", 110, 60, 0.12, 0.08); break;
      case "door": noise("lowpass", 420, 0.7, 0.35, 0.35); osc("sine", 90, 55, 0.25, 0.25); break;
      case "wind": noise("lowpass", 380, 0.4, 2.6, 0.12); break;
      case "laugh_far": noise("bandpass", 800, 2, 1.2, 0.05); break;
      default: break;
    }
  }
}
