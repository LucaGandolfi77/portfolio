/* Mystic Quest — ASMR-inspired procedural chimes, wind/water pad & warm swells */
const PENTATONIC = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66];

export class Sfx {
  constructor(prefs) {
    this.prefs = prefs;
    this.ctx = null;
    this.master = null;
    this.ambient = null;
  }

  ensure() {
    if (!this.prefs.sound) return null;
    if (!this.ctx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      this.ctx = new Ctx();
      // Warm low-pass master bus + gentle shimmer echo
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 2600;
      filter.Q.value = 0.7;

      const master = this.ctx.createGain();
      master.gain.value = 0.85;

      const delay = this.ctx.createDelay(1.0);
      delay.delayTime.value = 0.24;
      const fb = this.ctx.createGain();
      fb.gain.value = 0.26;
      const wet = this.ctx.createGain();
      wet.gain.value = 0.28;
      const damp = this.ctx.createBiquadFilter();
      damp.type = 'lowpass';
      damp.frequency.value = 1400;

      filter.connect(master);
      filter.connect(delay);
      delay.connect(damp);
      damp.connect(fb);
      fb.connect(delay);
      damp.connect(wet);
      wet.connect(master);
      master.connect(this.ctx.destination);
      this.master = filter;
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    return this.ctx;
  }

  startAmbient() {
    if (!this.prefs.sound) return;
    const ctx = this.ensure();
    if (!ctx || this.ambient) return;
    const now = ctx.currentTime;

    // Soft filtered pink-ish wind / water bed
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.950 * b2 + white * 0.048;
      data[i] = (b0 + b1 + b2) * 0.28;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buf;
    noise.loop = true;

    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 340;
    windFilter.Q.value = 0.8;

    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.08;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 110;
    lfo.connect(lfoGain).connect(windFilter.frequency);

    const windGain = ctx.createGain();
    windGain.gain.setValueAtTime(0.0001, now);
    windGain.gain.linearRampToValueAtTime(0.018, now + 1.5);

    // Warm drone fifth harmonics (110 Hz + 164.8 Hz)
    const padGain = ctx.createGain();
    padGain.gain.setValueAtTime(0.0001, now);
    padGain.gain.linearRampToValueAtTime(0.011, now + 2.0);

    const o1 = ctx.createOscillator();
    o1.type = 'sine';
    o1.frequency.value = 110;
    const o2 = ctx.createOscillator();
    o2.type = 'sine';
    o2.frequency.value = 164.81;

    noise.connect(windFilter).connect(windGain).connect(this.master);
    o1.connect(padGain);
    o2.connect(padGain);
    padGain.connect(this.master);

    noise.start(now);
    lfo.start(now);
    o1.start(now);
    o2.start(now);
    this.ambient = { noise, lfo, o1, o2, windGain, padGain };
  }

  stopAmbient() {
    if (!this.ambient || !this.ctx) return;
    const { noise, lfo, o1, o2, windGain, padGain } = this.ambient;
    const now = this.ctx.currentTime;
    try {
      windGain.gain.setTargetAtTime(0.0001, now, 0.25);
      padGain.gain.setTargetAtTime(0.0001, now, 0.25);
      setTimeout(() => {
        try { noise.stop(); lfo.stop(); o1.stop(); o2.stop(); } catch (e) {}
      }, 650);
    } catch (e) {}
    this.ambient = null;
  }

  setSound(enabled) {
    if (!enabled) this.stopAmbient();
    else this.startAmbient();
  }

  tone(freq, dur, gain = 0.045, type = 'sine', slide = 0, attack = 0.025) {
    const ctx = this.ensure();
    if (!ctx || !this.master) return;
    const now = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, now);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), now + dur);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(gain, now + Math.min(attack, dur * 0.4));
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    o.connect(g).connect(this.master);
    o.start(now);
    o.stop(now + dur + 0.02);
  }

  star() {
    [783.99, 987.77, 1174.66, 1567.98].forEach((f, i) => {
      setTimeout(() => this.tone(f, 0.65, 0.036, 'sine', 0, 0.02), i * 95);
    });
  }

  spirit() {
    // Warm harmonic swell + cascading chime sparkles
    [261.63, 329.63, 392.0, 523.25].forEach(f => {
      this.tone(f, 1.9, 0.024, 'sine', 0, 0.35);
      this.tone(f * 1.004, 1.8, 0.015, 'triangle', 0, 0.4);
    });
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
      setTimeout(() => this.tone(f, 0.9, 0.028, 'sine', 0, 0.03), 160 + i * 130);
    });
  }

  charge(v) {
    const idx = Math.min(PENTATONIC.length - 1, Math.floor(v * PENTATONIC.length));
    this.tone(PENTATONIC[idx], 0.38, 0.02, 'sine', 12, 0.03);
  }

  step() {
    // Ultra-soft felt/grass brush
    this.tone(175 + Math.random() * 30, 0.09, 0.009, 'sine', -35, 0.018);
  }

  click() {
    this.tone(440, 0.11, 0.022, 'sine', -70, 0.012);
  }

  vibrate(ms) {
    if (this.prefs.vibration && navigator.vibrate) navigator.vibrate(ms);
  }
}
