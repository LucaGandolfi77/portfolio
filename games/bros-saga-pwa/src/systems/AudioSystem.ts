import { DEFAULT_THEME, THEMES, type MusicTheme } from '../data/music';

export class AudioSystem {
  private ctx: AudioContext | null = null;
  private musicBus!: GainNode;
  private sfxBus!: GainNode;
  private master: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private musicOn = false;
  private themeName = DEFAULT_THEME;
  private theme: MusicTheme = THEMES[DEFAULT_THEME];
  private step = 0;
  private nextTime = 0;
  volume = 0.8;

  ensure() {
    if (this.ctx) { if (this.ctx.state === 'suspended') void this.ctx.resume(); return; }
    try {
      this.ctx = new AudioContext();
      const master = this.ctx.createGain();
      master.gain.value = this.volume;
      this.master = master;
      this.musicBus = this.ctx.createGain();
      this.sfxBus = this.ctx.createGain();
      this.musicBus.gain.value = 0.5;
      this.sfxBus.gain.value = 0.8;
      this.musicBus.connect(master);
      this.sfxBus.connect(master);
      master.connect(this.ctx.destination);

      const length = Math.floor(this.ctx.sampleRate * 0.2);
      this.noise = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
      const data = this.noise.getChannelData(0);
      for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;

      this.nextTime = 0;
    } catch { /* audio unavailable */ }
  }

  setVolume(v: number) { this.volume = v; if (this.master) this.master.gain.value = v; }
  music(on: boolean) {
    this.musicOn = on;
    this.nextTime = 0;
    if (!on) this.step = 0;
  }

  /** Switch the looping score. Unknown names fall back to the plains theme. */
  setTheme(name: string) {
    if (this.themeName === name) return;
    this.themeName = name;
    this.theme = THEMES[name] ?? THEMES[DEFAULT_THEME];
    this.step = 0;
    this.nextTime = 0;
  }

  private tone(freq: number, dur: number, type: OscillatorType, vol: number, bus?: GainNode, delay = 0) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(bus ?? this.sfxBus);
    o.start(t); o.stop(t + dur + 0.02);
  }

  private toneAt(freq: number, dur: number, type: OscillatorType, vol: number, time: number) {
    if (!this.ctx) return;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, time);
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(vol, time + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    o.connect(g); g.connect(this.musicBus);
    o.start(time); o.stop(time + dur + 0.02);
  }

  private kick(time: number) {
    if (!this.ctx) return;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(140, time);
    o.frequency.exponentialRampToValueAtTime(45, time + 0.12);
    g.gain.setValueAtTime(0.13, time);
    g.gain.exponentialRampToValueAtTime(0.0001, time + 0.16);
    o.connect(g); g.connect(this.musicBus);
    o.start(time); o.stop(time + 0.18);
  }

  private noiseHit(time: number, dur: number, vol: number, highpass: number) {
    if (!this.ctx || !this.noise) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = highpass;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, time);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    src.connect(filter); filter.connect(g); g.connect(this.musicBus);
    src.start(time); src.stop(time + dur + 0.02);
  }

  private degreeFreq(degree: number): number {
    const scale = this.theme.scale;
    const n = scale.length;
    const octave = Math.floor(degree / n);
    const index = ((degree % n) + n) % n;
    const midi = this.theme.root + octave * 12 + scale[index];
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  private scheduleStep(step: number, time: number, stepDur: number) {
    const theme = this.theme;
    const lead = theme.lead[step % theme.lead.length];
    if (lead !== null) {
      const freq = this.degreeFreq(lead) * Math.pow(2, (theme.leadOctave ?? 0) / 12);
      this.toneAt(freq, stepDur * 0.85, theme.leadWave, theme.leadVol, time);
      if (theme.echo > 0) {
        this.toneAt(freq, stepDur * 0.6, theme.leadWave, theme.leadVol * theme.echo, time + stepDur * 2);
      }
    }
    const bass = theme.bass[step % theme.bass.length];
    if (bass !== null) {
      this.toneAt(this.degreeFreq(bass) / 2, stepDur * 1.8, theme.bassWave, theme.bassVol, time);
    }
    const drum = theme.drums[step % theme.drums.length];
    if (drum === 'k') this.kick(time);
    else if (drum === 's') this.noiseHit(time, 0.12, 0.075, 1200);
    else if (drum === 'h') this.noiseHit(time, 0.035, 0.03, 6000);
  }

  play(name: string) {
    if (!this.ctx) return;
    switch (name) {
      case 'select': this.tone(660, 0.06, 'square', 0.1); break;
      case 'jump': this.tone(440, 0.12, 'sine', 0.12); this.tone(660, 0.12, 'sine', 0.08, undefined, 0.06); break;
      case 'hammer': this.tone(180, 0.14, 'square', 0.12); break;
      case 'hit': this.tone(260, 0.1, 'square', 0.14); break;
      case 'heavy': this.tone(120, 0.2, 'sawtooth', 0.18); break;
      case 'timing': this.tone(880, 0.08, 'square', 0.14); break;
      case 'good': this.tone(740, 0.06, 'square', 0.1); break;
      case 'miss': this.tone(160, 0.12, 'triangle', 0.1); break;
      case 'counter': this.tone(720, 0.1, 'square', 0.14); this.tone(980, 0.12, 'square', 0.1, undefined, 0.07); break;
      case 'hurt': this.tone(200, 0.16, 'sawtooth', 0.12); break;
      case 'warn': this.tone(330, 0.18, 'triangle', 0.11); break;
      case 'coin': this.tone(880, 0.08, 'square', 0.12); this.tone(1180, 0.14, 'square', 0.1, undefined, 0.07); break;
      case 'victory': [523, 659, 784, 1046, 1318].forEach((f, i) => this.tone(f, 0.22, 'square', 0.11, undefined, i * 0.1)); break;
      default: break;
    }
  }

  update(_dt: number) {
    if (!this.ctx || !this.musicOn) return;
    const now = this.ctx.currentTime;
    if (this.nextTime < now) this.nextTime = now + 0.03;
    const stepDur = 60 / this.theme.bpm / 4;
    while (this.nextTime < now + 0.12) {
      this.scheduleStep(this.step, this.nextTime, stepDur);
      this.step = (this.step + 1) % this.theme.lead.length;
      this.nextTime += stepDur;
    }
  }
}
