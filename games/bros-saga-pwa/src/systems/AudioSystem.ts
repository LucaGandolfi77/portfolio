import { DEFAULT_THEME, THEMES, type MusicTheme } from '../data/music';

export class AudioSystem {
  private ctx: AudioContext | null = null;
  private musicBus!: GainNode;
  private sfxBus!: GainNode;
  private noise: AudioBuffer | null = null;
  private musicOn = false;
  private themeName = DEFAULT_THEME;
  private theme: MusicTheme = THEMES[DEFAULT_THEME];
  private step = 0;
  private nextTime = 0;
  musicVolume = 0.7;
  sfxVolume = 0.8;
  enraged = false;

  private timer: ReturnType<typeof setInterval> | null = null;
  private hidden = false;

  /** Unlock audio on the first real gesture (iOS needs touchend/click, not pointerdown). */
  installUnlock(target: EventTarget = window) {
    const unlock = () => {
      this.ensure();
      if (!this.ctx) return;
      // A silent one-sample buffer started inside the gesture unlocks iOS Safari.
      const src = this.ctx.createBufferSource();
      src.buffer = this.ctx.createBuffer(1, 1, 22050);
      src.connect(this.ctx.destination);
      src.start(0);
      if (this.ctx.state === 'running') {
        for (const ev of ['touchend', 'click', 'keydown']) target.removeEventListener(ev, unlock);
      }
    };
    for (const ev of ['touchend', 'click', 'keydown']) target.addEventListener(ev, unlock, { passive: true });
  }

  /** Background: stop all sound. */
  suspend() {
    this.hidden = true;
    if (this.timer) { clearInterval(this.timer); this.timer = null; }
    if (this.ctx && this.ctx.state === 'running') void this.ctx.suspend();
  }

  /** Foreground again. */
  resumeContext() {
    this.hidden = false;
    if (this.ctx && !this.timer) this.timer = setInterval(() => this.pump(), 25);
    if (this.ctx && this.ctx.state === 'suspended') void this.ctx.resume();
    this.nextTime = 0;
  }

  ensure() {
    if (this.ctx) { if (this.ctx.state === 'suspended' && !this.hidden) void this.ctx.resume(); return; }
    try {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      this.ctx = new Ctor({ latencyHint: 'interactive' });
      // Music is scheduled from a timer with lookahead, so long frames never starve it.
      this.timer = setInterval(() => this.pump(), 25);
      const master = this.ctx.createGain();
      master.gain.value = 1;
      this.musicBus = this.ctx.createGain();
      this.sfxBus = this.ctx.createGain();
      this.musicBus.gain.value = this.musicVolume * 0.62;
      this.sfxBus.gain.value = this.sfxVolume * 0.9;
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

  private clamp01(v: number): number { return Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0)); }

  setMusicVolume(v: number) {
    this.musicVolume = this.clamp01(v);
    if (this.musicBus) this.musicBus.gain.value = this.musicVolume * 0.62;
  }

  setSfxVolume(v: number) {
    this.sfxVolume = this.clamp01(v);
    if (this.sfxBus) this.sfxBus.gain.value = this.sfxVolume * 0.9;
  }

  /** Legacy single-volume setter: applies to both music and effects. */
  setVolume(v: number) { this.setMusicVolume(v); this.setSfxVolume(v); }

  /** Boss phase 2: speeds up the score and adds an extra drive layer. */
  setEnraged(on: boolean) {
    if (this.enraged === on) return;
    this.enraged = on;
  }

  music(on: boolean) {
    this.musicOn = on;
    this.nextTime = 0;
    if (!on) { this.step = 0; this.enraged = false; }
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

  /** One-shot filtered noise burst on the SFX bus (separate from the music scheduler). */
  private sfxNoise(dur: number, vol: number, freq: number, filterType: BiquadFilterType = 'bandpass', delay = 0) {
    if (!this.ctx || !this.noise) return;
    const t = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(freq, t);
    filter.Q.value = 1.1;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter); filter.connect(g); g.connect(this.sfxBus);
    src.start(t); src.stop(t + dur + 0.02);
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
    if (this.enraged) {
      if (lead !== null) {
        const freq = this.degreeFreq(lead) * Math.pow(2, (theme.leadOctave ?? 0) / 12) * 2;
        this.toneAt(freq, stepDur * 0.45, 'square', theme.leadVol * 0.32, time + stepDur * 0.5);
      }
      if (step % 2 === 0) this.noiseHit(time, 0.03, 0.045, 5200);
    }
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
      case 'ok': this.tone(600, 0.05, 'square', 0.08); break;
      case 'miss': this.tone(160, 0.12, 'triangle', 0.1); break;
      case 'counter': this.tone(720, 0.1, 'square', 0.14); this.tone(980, 0.12, 'square', 0.1, undefined, 0.07); break;
      case 'hurt': this.tone(200, 0.16, 'sawtooth', 0.12); break;
      case 'warn': this.tone(330, 0.18, 'triangle', 0.11); break;
      case 'coin': this.tone(880, 0.08, 'square', 0.12); this.tone(1180, 0.14, 'square', 0.1, undefined, 0.07); break;
      case 'victory': [523, 659, 784, 1046, 1318].forEach((f, i) => this.tone(f, 0.22, 'square', 0.11, undefined, i * 0.1)); break;
      case 'fire': this.sfxNoise(0.24, 0.16, 900, 'bandpass'); this.tone(170, 0.22, 'sawtooth', 0.1); this.tone(340, 0.16, 'triangle', 0.08, undefined, 0.04); break;
      case 'thunder': this.sfxNoise(0.16, 0.18, 3200, 'highpass'); this.tone(1240, 0.05, 'square', 0.1); this.tone(92, 0.22, 'sawtooth', 0.12, undefined, 0.02); this.tone(1760, 0.07, 'square', 0.08, undefined, 0.06); break;
      case 'cogs': this.tone(520, 0.05, 'square', 0.1); this.tone(392, 0.05, 'square', 0.1, undefined, 0.05); this.tone(660, 0.06, 'square', 0.09, undefined, 0.1); this.sfxNoise(0.08, 0.08, 2400, 'bandpass', 0.03); break;
      case 'spark': [660, 880, 1174, 1568].forEach((f, i) => this.tone(f, 0.1, 'triangle', 0.1, undefined, i * 0.045)); this.sfxNoise(0.2, 0.09, 5200, 'highpass'); break;
      case 'shield': this.tone(300, 0.18, 'sine', 0.12); this.tone(450, 0.22, 'sine', 0.09, undefined, 0.04); this.sfxNoise(0.18, 0.06, 1200, 'bandpass'); break;
      case 'heal': [523, 659, 784].forEach((f, i) => this.tone(f, 0.12, 'sine', 0.1, undefined, i * 0.06)); break;
      case 'parry': this.tone(1046, 0.08, 'square', 0.14); this.tone(1568, 0.12, 'triangle', 0.1, undefined, 0.02); this.sfxNoise(0.06, 0.1, 4200, 'highpass'); break;
      case 'dodge': this.sfxNoise(0.14, 0.1, 1400, 'bandpass'); this.tone(520, 0.08, 'sine', 0.07, undefined, 0.03); break;
      case 'enrage': this.tone(110, 0.35, 'sawtooth', 0.14); this.tone(82, 0.4, 'square', 0.1, undefined, 0.08); this.sfxNoise(0.3, 0.12, 320, 'lowpass'); break;
      default: break;
    }
  }

  update(_dt: number) { this.pump(); }

  private pump() {
    if (!this.ctx || !this.musicOn || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    if (this.nextTime < now) this.nextTime = now + 0.03;
    const tempo = this.enraged ? 1.14 : 1;
    const stepDur = 60 / (this.theme.bpm * tempo) / 4;
    while (this.nextTime < now + 0.2) {
      this.scheduleStep(this.step, this.nextTime, stepDur);
      this.step = (this.step + 1) % this.theme.lead.length;
      this.nextTime += stepDur;
    }
  }
}
