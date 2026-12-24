/* Original sound: everything is synthesized with WebAudio at runtime (no samples, no downloads). */

export class Audio {
  constructor() { this.ctx = null; this.sfxVol = 0.8; this.musicVol = 0.5; this.music = null; this.noiseBuf = null; }

  init() {
    try {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
        this.ctx = new AC();
        this.master = this.ctx.createGain(); this.master.connect(this.ctx.destination);
        this.sfxBus = this.ctx.createGain(); this.sfxBus.connect(this.master);
        this.musicBus = this.ctx.createGain(); this.musicBus.connect(this.master);
        const len = this.ctx.sampleRate * 1.0; this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const d = this.noiseBuf.getChannelData(0); let s = 12345;
        for (let i = 0; i < len; i++) { s = (s * 16807) % 2147483647; d[i] = (s / 2147483647) * 2 - 1; }
        this.setVolumes(this.sfxVol, this.musicVol);
      }
      if (this.ctx.state === 'suspended') this.ctx.resume();
    } catch { /* audio is optional */ }
  }

  setVolumes(sfx, music) {
    this.sfxVol = sfx; this.musicVol = music;
    if (!this.ctx) return;
    this.sfxBus.gain.value = sfx * 0.9; this.musicBus.gain.value = music * 0.35;
  }

  ok() { return this.ctx && this.ctx.state === 'running'; }

  tone(freq, dur, { type = 'sine', gain = 0.2, to = null, delay = 0, bus = this.sfxBus } = {}) {
    if (!this.ok()) return;
    const t = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator(), a = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    a.gain.setValueAtTime(0.0001, t); a.gain.exponentialRampToValueAtTime(gain, t + 0.01); a.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(a); a.connect(bus); o.start(t); o.stop(t + dur + 0.02);
  }

  noise(dur, { gain = 0.2, freq = 1200, q = 1, type = 'bandpass', delay = 0, bus = this.sfxBus } = {}) {
    if (!this.ok()) return;
    const t = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource(); src.buffer = this.noiseBuf;
    const f = this.ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const a = this.ctx.createGain(); a.gain.setValueAtTime(gain, t); a.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(a); a.connect(bus); src.start(t, Math.random() * 0.5); src.stop(t + dur + 0.02);
  }

  bounce() { this.tone(140, 0.09, { type: 'sine', gain: 0.25, to: 70 }); }
  swish() { this.noise(0.35, { freq: 3200, q: 0.7, gain: 0.25 }); }
  rim() { this.tone(520, 0.18, { type: 'triangle', gain: 0.12, to: 380 }); this.tone(780, 0.12, { type: 'square', gain: 0.03 }); }
  deploy() { this.tone(300, 0.12, { type: 'triangle', gain: 0.15, to: 600 }); }
  tactic() { [0, 1, 2].forEach(i => this.tone(440 * (1 + i * 0.25), 0.1, { type: 'square', gain: 0.05, delay: i * 0.05 })); }
  steal() { this.tone(900, 0.08, { type: 'square', gain: 0.07, to: 500 }); this.noise(0.1, { freq: 2000, gain: 0.08 }); }
  block() { this.tone(110, 0.2, { type: 'sawtooth', gain: 0.12, to: 60 }); }
  invalid() { this.tone(180, 0.12, { type: 'square', gain: 0.06 }); }
  click() { this.tone(660, 0.05, { type: 'triangle', gain: 0.08 }); }
  cheer(big = false) { this.noise(big ? 1.4 : 0.8, { freq: 900, q: 0.4, gain: big ? 0.22 : 0.12, type: 'lowpass' }); }
  score(pts, fire) {
    this.swish(); this.cheer(pts >= 3 || fire);
    const notes = pts >= 3 ? [523, 659, 784, 1046] : [523, 659, 784];
    notes.forEach((n, i) => this.tone(n, 0.14, { type: 'triangle', gain: 0.07, delay: 0.08 + i * 0.07 }));
    if (fire) this.tone(200, 0.6, { type: 'sawtooth', gain: 0.06, to: 800, delay: 0.1 });
  }
  buzzer() { this.tone(220, 0.8, { type: 'sawtooth', gain: 0.12 }); this.tone(233, 0.8, { type: 'square', gain: 0.05 }); }
  win() { [523, 659, 784, 1046, 1318].forEach((n, i) => this.tone(n, 0.22, { type: 'triangle', gain: 0.1, delay: i * 0.11 })); }
  lose() { [392, 349, 311, 262].forEach((n, i) => this.tone(n, 0.25, { type: 'triangle', gain: 0.08, delay: i * 0.14 })); }
  coin() { this.tone(988, 0.07, { type: 'square', gain: 0.05 }); this.tone(1318, 0.12, { type: 'square', gain: 0.05, delay: 0.06 }); }

  /* Simple original groove: bass + hats + chord stabs, tempo up in the final half-minute. */
  startMusic(intense = false) {
    if (!this.ok()) return;
    this.stopMusic();
    const ctx = this.ctx; const bpm = intense ? 112 : 96; const beat = 60 / bpm;
    const bass = [0, 0, 7, 5, 3, 3, 5, 7]; const root = 55 * Math.pow(2, 3 / 12);
    let i = 0; let next = ctx.currentTime + 0.1;
    const tick = () => {
      while (next < ctx.currentTime + 0.25) {
        const step = i % 16, bar = Math.floor(i / 16) % 8;
        if (step % 4 === 0) this.tone(root * Math.pow(2, bass[bar] / 12), beat * 0.9, { type: 'triangle', gain: 0.35, delay: next - ctx.currentTime, bus: this.musicBus });
        if (step % 2 === 1) this.noise(0.04, { freq: 8000, gain: 0.05, type: 'highpass', delay: next - ctx.currentTime, bus: this.musicBus });
        if (step === 4 || step === 12) this.noise(0.12, { freq: 1500, gain: 0.12, q: 0.8, delay: next - ctx.currentTime, bus: this.musicBus });
        if (step === 6 || step === 14) [0, 4, 7].forEach(k => this.tone(root * 4 * Math.pow(2, (bass[bar] + k) / 12), beat * 0.3, { type: 'square', gain: 0.025, delay: next - ctx.currentTime, bus: this.musicBus }));
        next += beat / 4; i++;
      }
    };
    this.music = setInterval(tick, 60); tick();
  }
  stopMusic() { if (this.music) clearInterval(this.music); this.music = null; }
}
