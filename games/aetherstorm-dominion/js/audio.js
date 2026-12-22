// Original synthesized sound and procedural music (WebAudio, no samples).
const SCALE = [0, 2, 3, 5, 7, 9, 10]; // dorian
const ROOT = 50; // D3
const PROG = [[0, 3, 7], [5, 9, 12], [7, 10, 14], [3, 7, 10]]; // Dm, G, Am, F (dorian colour)
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

export class Sound {
  constructor() {
    this.ctx = null;
    this.vol = { master: 0.8, music: 0.6, sfx: 0.9 };
    this.intensity = 0;
    this.musicOn = false;
    this.step = 0;
    this.nextT = 0;
  }

  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const c = (this.ctx = new AC());
    this.master = c.createGain();
    this.comp = c.createDynamicsCompressor();
    this.master.connect(this.comp).connect(c.destination);
    this.musicBus = c.createGain(); this.musicBus.connect(this.master);
    this.sfxBus = c.createGain(); this.sfxBus.connect(this.master);
    // shared reverb-ish delay for space
    this.delay = c.createDelay(1); this.delay.delayTime.value = 0.28;
    this.fb = c.createGain(); this.fb.gain.value = 0.32;
    this.delayOut = c.createGain(); this.delayOut.gain.value = 0.25;
    this.delay.connect(this.fb).connect(this.delay);
    this.delay.connect(this.delayOut).connect(this.master);
    const len = c.sampleRate * 1.5;
    this.noiseBuf = c.createBuffer(1, len, c.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    // wire hum: always running, gain follows the number of live wires
    this.hum = c.createOscillator(); this.hum.type = 'sawtooth'; this.hum.frequency.value = 73.4;
    this.hum2 = c.createOscillator(); this.hum2.type = 'square'; this.hum2.frequency.value = 110.3;
    this.humF = c.createBiquadFilter(); this.humF.type = 'lowpass'; this.humF.frequency.value = 500;
    this.humG = c.createGain(); this.humG.gain.value = 0;
    this.hum.connect(this.humF); this.hum2.connect(this.humF);
    this.humF.connect(this.humG).connect(this.sfxBus);
    this.hum.start(); this.hum2.start();
    this.applyVolumes();
    this.nextT = c.currentTime + 0.1;
    this.timer = setInterval(() => this.schedule(), 60);
  }

  setVolumes(v) { Object.assign(this.vol, v); this.applyVolumes(); }
  applyVolumes() {
    if (!this.ctx) return;
    this.master.gain.value = this.vol.master;
    this.musicBus.gain.value = this.vol.music * 0.5;
    this.sfxBus.gain.value = this.vol.sfx;
  }

  setHum(links, over) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.humG.gain.setTargetAtTime(Math.min(0.06, links * 0.009), t, 0.08);
    this.humF.frequency.setTargetAtTime(over ? 1400 : 420 + links * 60, t, 0.1);
    this.hum2.frequency.setTargetAtTime(110 + Math.random() * 2, t, 0.05);
  }

  env(node, t, a, peak, dec) {
    node.gain.setValueAtTime(0.0001, t);
    node.gain.exponentialRampToValueAtTime(peak, t + a);
    node.gain.exponentialRampToValueAtTime(0.0001, t + a + dec);
  }

  tone(freq, { type = 'sine', t = 0, a = 0.005, peak = 0.2, dec = 0.3, bus = 'sfx', slide = 0, echo = false } = {}) {
    if (!this.ctx) return;
    const c = this.ctx, now = c.currentTime + t;
    const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, now);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq * slide), now + a + dec);
    const g = c.createGain(); this.env(g, now, a, peak, dec);
    o.connect(g).connect(bus === 'music' ? this.musicBus : this.sfxBus);
    if (echo) g.connect(this.delay);
    o.start(now); o.stop(now + a + dec + 0.05);
  }

  noise({ t = 0, a = 0.002, peak = 0.3, dec = 0.3, f = 1200, q = 0.7, type = 'lowpass', sweep = 0, bus = 'sfx' } = {}) {
    if (!this.ctx) return;
    const c = this.ctx, now = c.currentTime + t;
    const s = c.createBufferSource(); s.buffer = this.noiseBuf;
    const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f, now); fl.Q.value = q;
    if (sweep) fl.frequency.exponentialRampToValueAtTime(Math.max(40, f * sweep), now + a + dec);
    const g = c.createGain(); this.env(g, now, a, peak, dec);
    s.connect(fl).connect(g).connect(bus === 'music' ? this.musicBus : this.sfxBus);
    s.start(now, Math.random() * 0.5); s.stop(now + a + dec + 0.05);
  }

  play(name, k = 0) {
    if (!this.ctx) return;
    switch (name) {
      case 'thunder': this.noise({ peak: 0.5, dec: 0.7, f: 900, sweep: 0.12 }); this.tone(55, { peak: 0.35, dec: 0.5, slide: 0.6 }); break;
      case 'strike':
        this.noise({ peak: 0.45, dec: 0.12, f: 6000, type: 'highpass' });
        this.noise({ t: 0.03, peak: 0.6, dec: 1.2, f: 700, sweep: 0.08 });
        this.tone(48, { t: 0.02, peak: 0.45, dec: 0.9, slide: 0.5 });
        break;
      case 'aim': this.tone(1320, { peak: 0.05, dec: 0.25, slide: 0.5 }); break;
      case 'kill': {
        const n = SCALE[(k * 3 + Math.floor(Math.random() * 7)) % 7];
        this.tone(mtof(ROOT + 24 + n), { type: 'triangle', peak: 0.09, dec: 0.4, echo: true });
        break;
      }
      case 'lift': this.noise({ peak: 0.12, a: 0.05, dec: 0.2, f: 600, type: 'bandpass', sweep: 3 }); break;
      case 'hit': this.tone(98, { peak: 0.4, dec: 1.4 }); this.tone(147, { peak: 0.2, dec: 1.0 }); this.tone(233, { peak: 0.12, dec: 0.8 }); break;
      case 'pulse': this.tone(73, { peak: 0.5, dec: 2.2, slide: 0.7 }); this.tone(110, { peak: 0.2, dec: 1.6 }); break;
      case 'over': this.tone(440, { type: 'sawtooth', peak: 0.06, a: 0.1, dec: 0.5, slide: 2 }); break;
      case 'leech': this.tone(180, { type: 'square', peak: 0.05, dec: 0.3, slide: 0.5 }); break;
      case 'split': this.tone(700, { type: 'triangle', peak: 0.06, dec: 0.15, slide: 1.5 }); break;
      case 'deny': this.tone(140, { type: 'square', peak: 0.06, dec: 0.15 }); break;
      case 'ui': this.tone(880, { type: 'triangle', peak: 0.05, dec: 0.08 }); break;
      case 'glyph': [0, 4, 7, 11].forEach((s, i) => this.tone(mtof(ROOT + 24 + s), { type: 'triangle', t: i * 0.06, peak: 0.08, dec: 0.6, echo: true })); break;
      case 'wave': this.tone(mtof(ROOT + 12), { type: 'sawtooth', peak: 0.05, a: 0.3, dec: 0.8 }); this.noise({ peak: 0.1, a: 0.4, dec: 0.6, f: 400, sweep: 4 }); break;
      case 'cleared': [0, 3, 7, 12].forEach((s, i) => this.tone(mtof(ROOT + 12 + s), { type: 'triangle', t: i * 0.08, peak: 0.08, dec: 0.5, echo: true })); break;
      case 'win': [0, 2, 3, 7, 9, 12, 14].forEach((s, i) => this.tone(mtof(ROOT + 12 + s), { type: 'triangle', t: i * 0.11, peak: 0.1, dec: 0.9, echo: true })); break;
      case 'lose': [12, 10, 7, 3, 0].forEach((s, i) => this.tone(mtof(ROOT + s), { t: i * 0.18, peak: 0.14, dec: 1.0 })); break;
      case 'boss': this.tone(mtof(ROOT - 12), { type: 'sawtooth', peak: 0.12, a: 0.5, dec: 2 }); this.tone(mtof(ROOT - 6), { type: 'sawtooth', peak: 0.08, a: 0.5, dec: 2 }); break;
      case 'steal': this.tone(600, { type: 'sine', peak: 0.12, dec: 0.8, slide: 0.2 }); break;
    }
  }

  setMusic(on, intensity = 0) { this.musicOn = on; this.intensity = intensity; }

  schedule() {
    if (!this.ctx || !this.musicOn) { if (this.ctx) this.nextT = Math.max(this.nextT, this.ctx.currentTime + 0.05); return; }
    const beat = 60 / (78 + this.intensity * 34) / 2; // eighth notes
    while (this.nextT < this.ctx.currentTime + 0.25) {
      const s = this.step++;
      const bar = Math.floor(s / 16) % PROG.length;
      const chord = PROG[bar];
      const t = this.nextT - this.ctx.currentTime;
      if (s % 16 === 0) chord.forEach((n) => this.tone(mtof(ROOT + n), { type: 'sine', t, a: 0.8, peak: 0.05, dec: beat * 15, bus: 'music' }));
      if (s % 8 === 0) this.tone(mtof(ROOT - 12 + chord[0]), { type: 'triangle', t, peak: 0.12, dec: beat * 6, bus: 'music' });
      const arpOn = this.intensity > 0.15 ? true : s % 2 === 0;
      if (arpOn) {
        const pat = [0, 1, 2, 1, 2, 0, 1, 2];
        const n = chord[pat[s % 8]] + 12 + (s % 16 > 11 ? 12 : 0);
        this.tone(mtof(ROOT + n), { type: 'triangle', t, peak: 0.035 + this.intensity * 0.03, dec: beat * 1.6, bus: 'music', echo: true });
      }
      if (this.intensity > 0.4 && s % 4 === 2) this.noise({ t, peak: 0.03 * this.intensity, dec: 0.05, f: 7000, type: 'highpass', bus: 'music' });
      if (this.intensity > 0.6 && s % 8 === 0) this.tone(60, { t, peak: 0.18 * this.intensity, dec: 0.25, slide: 0.5, bus: 'music' });
      this.nextT += beat;
    }
  }
}
