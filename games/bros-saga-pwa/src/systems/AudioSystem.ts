import { DEFAULT_THEME, THEMES, type MusicTheme } from '../data/music';
import { BAR, degreeMidi, midiFreq, type Note } from '../audio/composer';

/** Layer level each theme starts at (0 calm, 1 with lead, 2 full). */
const BASE_LAYER: Record<string, number> = { battle: 2, boss: 2, final: 2, minigame: 2 };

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
  /** Adaptive layer level 0..2 requested by the game. */
  private layer = 1;
  /** Both mice low on HP: adds a heartbeat pulse. */
  private danger = false;
  private pendingTheme: string | null = null;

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
      this.musicBus.gain.value = this.musicVolume * 0.9;
      this.sfxBus.gain.value = this.sfxVolume * 0.9;
      this.musicBus.connect(master);
      this.sfxBus.connect(master);
      // A gentle limiter keeps layered music and effects from clipping on phone speakers.
      const limiter = this.ctx.createDynamicsCompressor();
      limiter.threshold.value = -12; limiter.knee.value = 8; limiter.ratio.value = 6;
      limiter.attack.value = 0.004; limiter.release.value = 0.18;
      master.connect(limiter);
      limiter.connect(this.ctx.destination);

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
    if (this.musicBus) this.musicBus.gain.value = this.musicVolume * 0.9;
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

  /** Switch the looping score on the next beat. Unknown names fall back to the plains theme. */
  setTheme(name: string) {
    if (this.themeName === name && !this.pendingTheme) return;
    if (!this.musicOn || this.nextTime === 0) { this.applyTheme(name); return; }
    this.pendingTheme = name;
  }

  private applyTheme(name: string) {
    this.pendingTheme = null;
    this.themeName = name;
    this.theme = THEMES[name] ?? THEMES[DEFAULT_THEME];
    this.layer = BASE_LAYER[name] ?? 1;
    this.danger = false;
    this.step = 0;
  }

  get currentTheme(): string { return this.pendingTheme ?? this.themeName; }

  /** Adaptive layers: 0 pad+bass, 1 + lead, 2 + arpeggio and full drums. */
  setLayer(level: number) { this.layer = Math.max(0, Math.min(2, Math.round(level))); }
  setDanger(on: boolean) { this.danger = on; }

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

  private freq(deg: number, octave = 0): number {
    return midiFreq(degreeMidi(this.theme.root, this.theme.scale, deg) + octave);
  }

  private pad(time: number, chord: number, dur: number) {
    if (!this.ctx) return;
    const vol = this.theme.def.bassVol * 0.22;
    for (const d of [0, 2, 4]) {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(this.freq(chord + d), time);
      g.gain.setValueAtTime(0.0001, time);
      g.gain.linearRampToValueAtTime(vol, time + dur * 0.25);
      g.gain.linearRampToValueAtTime(vol * 0.7, time + dur * 0.8);
      g.gain.linearRampToValueAtTime(0.0001, time + dur);
      o.connect(g); g.connect(this.musicBus);
      o.start(time); o.stop(time + dur + 0.02);
    }
  }

  private scheduleStep(step: number, time: number, stepDur: number) {
    const sc = this.theme;
    const def = sc.def;
    const layer = this.layer;
    if (step % BAR === 0) this.pad(time, sc.chord[step], stepDur * BAR);
    const bass: Note | null = sc.bass[step];
    if (bass) this.toneAt(this.freq(bass.deg, -12), stepDur * (bass.len + 0.6), def.bassWave, def.bassVol, time);
    const lead: Note | null = layer >= 1 ? sc.lead[step] : null;
    if (lead) {
      const f = this.freq(lead.deg, def.leadOctave ?? 0);
      this.toneAt(f, stepDur * (lead.len * 0.92 + 0.1), def.leadWave, def.leadVol, time);
      if (def.echo > 0) this.toneAt(f, stepDur * 0.7, def.leadWave, def.leadVol * def.echo * 0.6, time + stepDur * 3);
    }
    const arp: Note | null = layer >= 2 ? sc.arp[step] : null;
    if (arp) this.toneAt(this.freq(arp.deg), stepDur * 0.6, 'square', def.leadVol * 0.28, time);
    const drum = (layer >= 1 ? sc.drums : sc.drumsLight)[step];
    if (drum === 'k') this.kick(time);
    else if (drum === 's') this.noiseHit(time, 0.12, layer >= 1 ? 0.07 : 0.04, 1200);
    else if (drum === 'h') this.noiseHit(time, 0.035, layer >= 2 ? 0.032 : 0.022, 6000);
    if (step === 0 && layer >= 2) this.noiseHit(time, 0.5, 0.035, 3500);
    if (this.enraged) {
      if (lead) this.toneAt(this.freq(lead.deg, (def.leadOctave ?? 0) + 12), stepDur * 0.45, 'square', def.leadVol * 0.3, time + stepDur * 0.5);
      if (step % 2 === 0) this.noiseHit(time, 0.03, 0.045, 5200);
    }
    if (this.danger && step % 8 === 0) { this.kick(time); this.kick(time + stepDur * 1.5); }
  }

  play(name: string) {
    if (!this.ctx) return;
    switch (name) {
      case 'select': this.tone(660, 0.06, 'square', 0.1); break;
      case 'kick': this.tone(440, 0.12, 'sine', 0.12); this.tone(660, 0.12, 'sine', 0.08, undefined, 0.06); break;
      case 'pull': this.tone(180, 0.14, 'square', 0.12); break;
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
      case 'link': [523, 784, 1046].forEach((f, i) => this.tone(f, 0.09, 'square', 0.1, undefined, i * 0.04)); this.tone(1568, 0.22, 'triangle', 0.09, undefined, 0.12); this.sfxNoise(0.12, 0.07, 3000, 'bandpass', 0.1); break;
      case 'enrage': this.tone(110, 0.35, 'sawtooth', 0.14); this.tone(82, 0.4, 'square', 0.1, undefined, 0.08); this.sfxNoise(0.3, 0.12, 320, 'lowpass'); break;
      default: break;
    }
  }

  update(_dt: number) { this.pump(); }

  private pump() {
    if (!this.ctx || !this.musicOn || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    if (this.nextTime < now) this.nextTime = now + 0.03;
    while (this.nextTime < now + 0.2) {
      // Theme changes land on a beat so the switch never cuts a note in half.
      if (this.pendingTheme && this.step % 4 === 0) this.applyTheme(this.pendingTheme);
      const tempo = this.enraged ? 1.12 : 1;
      const stepDur = 60 / (this.theme.bpm * tempo) / 4;
      this.scheduleStep(this.step, this.nextTime, stepDur);
      this.step = (this.step + 1) % this.theme.steps;
      this.nextTime += stepDur;
    }
  }
}
