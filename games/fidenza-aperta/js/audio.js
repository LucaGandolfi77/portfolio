/**
 * Every sound is made here with Web Audio, no files: engines, horn, siren,
 * the bells of the Duomo, the coffee machine, and Radio Stirone, three
 * stations that compose their music live.
 */
export class Audio {
  constructor() {
    this.ctx = null;
    this.on = true;
    this.station = 0;
    this.stations = ['Radio Stirone · liscio', 'Radio Stirone · italo', 'Radio Stirone · notte', 'Radio spenta'];
  }
  /** Browsers only allow sound after a tap: called on the first one. */
  start() {
    if (this.ctx) return;
    try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
    const c = this.ctx;
    this.master = c.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(c.destination);
    this.music = c.createGain();
    this.music.gain.value = 0.0;
    this.music.connect(this.master);
    // engine: two detuned saws through a low-pass
    this.eng = c.createGain();
    this.eng.gain.value = 0;
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 600;
    this.engLp = lp;
    this.o1 = c.createOscillator(); this.o1.type = 'sawtooth';
    this.o2 = c.createOscillator(); this.o2.type = 'square';
    this.o1.frequency.value = 40; this.o2.frequency.value = 41;
    const g2 = c.createGain(); g2.gain.value = 0.3;
    this.o1.connect(lp); this.o2.connect(g2).connect(lp);
    lp.connect(this.eng).connect(this.master);
    this.o1.start(); this.o2.start();
    this.next = c.currentTime + 0.2;
    this.beat = 0;
  }
  suspend(v) { if (this.ctx) (v ? this.ctx.suspend() : this.ctx.resume()); }
  setOn(v) { this.on = v; if (this.master) this.master.gain.value = v ? 0.5 : 0; }

  tone(freq, dur, type = 'sine', vol = 0.2, when = 0, out = this.master, glide = 0) {
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime + when;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (glide) o.frequency.exponentialRampToValueAtTime(glide, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + dur + 0.05);
  }
  noise(dur, vol = 0.3, freq = 800, when = 0) {
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime + when;
    const b = c.createBuffer(1, Math.ceil(c.sampleRate * dur), c.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = b;
    f.type = 'bandpass';
    f.frequency.value = freq;
    g.gain.value = vol;
    s.connect(f).connect(g).connect(this.master);
    s.start(t);
  }

  engine(id) { this.engineOn = id; if (this.eng) this.eng.gain.value = id ? 0.08 : 0; }
  engineLevel(rev, throttle) {
    if (!this.ctx || !this.engineOn) return;
    const base = this.engineOn === 'scooter' || this.engineOn === 'motocarro' ? 70 : this.engineOn === 'trattore' ? 28 : this.engineOn === 'ultraleggero' ? 60 : 38;
    const f = base + rev * base * 2.2 + Math.abs(throttle) * 8;
    this.o1.frequency.setTargetAtTime(f, this.ctx.currentTime, 0.08);
    this.o2.frequency.setTargetAtTime(f * 1.02, this.ctx.currentTime, 0.08);
    this.engLp.frequency.setTargetAtTime(400 + rev * 1400, this.ctx.currentTime, 0.1);
    this.eng.gain.setTargetAtTime(0.05 + Math.abs(throttle) * 0.05, this.ctx.currentTime, 0.1);
  }
  horn(_, vol = 1, tune = false) {
    if (tune) { [392, 523, 659, 784, 659, 784].forEach((f, i) => this.tone(f, 0.16, 'square', 0.07, i * 0.14)); return; }
    this.tone(415, 0.35, 'square', 0.08 * vol);
    this.tone(523, 0.35, 'square', 0.06 * vol);
  }
  bell() { this.tone(1180, 0.15, 'triangle', 0.15); this.tone(1580, 0.25, 'triangle', 0.08, 0.05); }
  crash(v) { this.noise(0.35, Math.min(0.6, 0.1 + v * 0.03), 300); }
  coin() { this.tone(988, 0.08, 'square', 0.07); this.tone(1319, 0.2, 'square', 0.07, 0.08); }
  ok() { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.18, 'triangle', 0.12, i * 0.09)); }
  fail() { this.tone(300, 0.4, 'sawtooth', 0.08, 0, this.master, 150); }
  espresso() { this.noise(1.4, 0.2, 2200); this.tone(180, 1.2, 'sawtooth', 0.02); }
  purr() { for (let i = 0; i < 8; i++) this.noise(0.18, 0.18, 120, i * 0.22); }
  /** The Duomo strikes the hours. */
  bells(n) { for (let i = 0; i < n; i++) { this.tone(392, 2.2, 'sine', 0.16, i * 1.3); this.tone(784, 1.4, 'sine', 0.05, i * 1.3); this.tone(588, 1.8, 'sine', 0.04, i * 1.3); } }
  siren(on) {
    if (!this.ctx) return;
    if (on && !this.sir) {
      const c = this.ctx, o = c.createOscillator(), g = c.createGain(), lfo = c.createOscillator(), lg = c.createGain();
      o.type = 'square'; o.frequency.value = 660;
      lfo.type = 'square'; lfo.frequency.value = 1.1; lg.gain.value = 110;
      lfo.connect(lg).connect(o.frequency);
      g.gain.value = 0.025;
      o.connect(g).connect(this.master);
      o.start(); lfo.start();
      this.sir = { o, lfo, g };
    } else if (!on && this.sir) {
      this.sir.o.stop(); this.sir.lfo.stop();
      this.sir = null;
    }
  }
  room(type) { this.inside = type; }

  /* -------------------------------------------------------------- Radio Stirone */
  nextStation() {
    this.station = (this.station + 1) % this.stations.length;
    return this.stations[this.station];
  }
  /** Schedules music a little ahead; called every frame. */
  tick(playing) {
    if (!this.ctx) return;
    const on = playing && this.station < 3;
    this.music.gain.setTargetAtTime(on ? 0.5 : 0, this.ctx.currentTime, 0.3);
    if (!on) { this.next = this.ctx.currentTime + 0.1; return; }
    const c = this.ctx;
    const st = this.station;
    const bpm = [132, 118, 84][st];
    const step = 60 / bpm / 2;
    // chord progressions: I–V–vi–IV in a few keys
    const roots = [[220, 330, 370, 294], [196, 294, 330, 262], [174, 233, 262, 196]][st];
    while (this.next < c.currentTime + 0.3) {
      const b = this.beat++;
      const bar = Math.floor(b / 8) % 4, r = roots[bar];
      const t = this.next - c.currentTime;
      if (st === 0) {
        // liscio: oom-pa-pa on an accordion-like square and a walking melody
        if (b % 2 === 0) this.tone(r / 2, step * 0.9, 'triangle', 0.12, t, this.music);
        else { this.tone(r * 1.5, step * 0.5, 'square', 0.03, t, this.music); this.tone(r * 1.25, step * 0.5, 'square', 0.03, t, this.music); }
        const scale = [1, 1.125, 1.25, 1.5, 1.667, 2];
        if (b % 2 === 0 || Math.random() < 0.3) this.tone(r * 2 * scale[(b * 3 + bar) % 6], step * 0.9, 'sawtooth', 0.02, t, this.music);
      } else if (st === 1) {
        // italo: four on the floor, octave bass, arpeggio
        if (b % 2 === 0) this.tone(110, 0.12, 'sine', 0.25, t, this.music, 45);
        if (b % 2 === 1) this.noise(0.05, 0.05, 6000, t);
        this.tone((b % 2 ? r / 2 : r / 4), step * 0.8, 'sawtooth', 0.05, t, this.music);
        this.tone(r * [1, 1.25, 1.5, 2][b % 4], step * 0.6, 'square', 0.025, t, this.music);
      } else {
        // notte: slow pads and a soft bell
        if (b % 8 === 0) { this.tone(r, step * 8, 'sine', 0.05, t, this.music); this.tone(r * 1.5, step * 8, 'sine', 0.035, t, this.music); this.tone(r * 1.2, step * 8, 'sine', 0.03, t, this.music); }
        if (b % 3 === 0) this.tone(r * 4 * [1, 1.125, 1.5, 1.333][b % 4], 0.6, 'triangle', 0.025, t, this.music);
      }
      this.next += step;
    }
  }
}
