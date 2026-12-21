export type MusicMood = 'off' | 'title' | 'hub' | 'dark' | 'city' | 'forest' | 'battle' | 'abyss' | 'boss' | 'hope' | 'ending';

/**
 * Motore audio procedurale (Web Audio API): organo gotico, campane, archi,
 * pioggia e impatti. Nessun campione o brano esterno: melodia e accordi sono
 * originali e generati a runtime.
 */
export class SoundEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private mood: MusicMood = 'off';
  private step = 0;
  private timer: number | null = null;
  private musicOn = true;
  private sfxOn = true;
  private readonly unlockBound = (): void => this.unlock();
  private padNodes: OscillatorNode[] = [];

  constructor() {
    if (typeof window !== 'undefined') {
      window.addEventListener('pointerdown', this.unlockBound, { once: true, passive: true });
      window.addEventListener('keydown', this.unlockBound, { once: true, passive: true });
    }
  }

  private unlock(): void {
    const ctx = this.ensure();
    if (ctx && ctx.state === 'suspended') void ctx.resume();
  }

  private ensure(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const Ctor =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      try {
        this.ctx = new Ctor();
      } catch {
        return null;
      }
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.7;
      this.master.connect(this.ctx.destination);
      this.musicBus = this.ctx.createGain();
      this.musicBus.gain.value = this.musicOn ? 0.34 : 0;
      this.musicBus.connect(this.master);
      this.sfxBus = this.ctx.createGain();
      this.sfxBus.gain.value = this.sfxOn ? 0.62 : 0;
      this.sfxBus.connect(this.master);
      this.buildPad();
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    return this.ctx;
  }

  setAudio(music: boolean, sfx: boolean): void {
    this.musicOn = music;
    this.sfxOn = sfx;
    if (!this.ctx || !this.musicBus || !this.sfxBus) return;
    const now = this.ctx.currentTime;
    this.musicBus.gain.cancelScheduledValues(now);
    this.musicBus.gain.linearRampToValueAtTime(music ? 0.34 : 0, now + 0.2);
    this.sfxBus.gain.cancelScheduledValues(now);
    this.sfxBus.gain.linearRampToValueAtTime(sfx ? 0.62 : 0, now + 0.15);
  }

  private buildPad(): void {
    if (!this.ctx || !this.musicBus) return;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 520;
    filter.Q.value = 0.6;
    filter.connect(this.musicBus);
    [73.42, 110, 146.83, 174.61].forEach((frequency, index) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      osc.type = index % 2 ? 'triangle' : 'sine';
      osc.frequency.value = frequency;
      const gain = this.ctx.createGain();
      gain.gain.value = 0.04 / (1 + index * 0.5);
      osc.connect(gain);
      gain.connect(filter);
      osc.start();
      this.padNodes.push(osc);
    });
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.frequency.value = 0.05;
    lfoGain.gain.value = 80;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    lfo.start();
    this.padNodes.push(lfo);
  }

  private tone(
    frequency: number,
    endFrequency: number,
    duration: number,
    type: OscillatorType,
    gainPeak: number,
    when = 0,
    bus: 'music' | 'sfx' = 'sfx',
  ): void {
    const ctx = this.ensure();
    if (!ctx) return;
    const dest = bus === 'music' ? this.musicBus : this.sfxBus;
    if (!dest) return;
    const now = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, frequency), now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFrequency), now + duration);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + Math.min(0.03, duration * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(dest);
    osc.start(now);
    osc.stop(now + duration + 0.04);
  }

  private noise(duration: number, volume: number, filterFreq = 900, when = 0): void {
    const ctx = this.ensure();
    if (!ctx || !this.sfxBus) return;
    const length = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 0.7;
    const gain = ctx.createGain();
    gain.gain.value = volume;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxBus);
    source.start(ctx.currentTime + when);
  }

  /** Cambia il tema musicale adattivo (loop di note e basso, senza campioni). */
  setMusic(mood: MusicMood): void {
    if (this.mood === mood) return;
    this.mood = mood;
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
    if (mood === 'off' || typeof window === 'undefined') return;
    const profiles: Record<Exclude<MusicMood, 'off'>, { ms: number; notes: number[]; bass: number[]; lead: OscillatorType; gain: number }> = {
      title: { ms: 640, notes: [220, 261.63, 293.66, 329.63, 293.66, 261.63], bass: [110, 110, 98, 98], lead: 'sine', gain: 0.035 },
      hub: { ms: 420, notes: [261.63, 329.63, 392, 440, 392, 329.63, 293.66, 329.63], bass: [130.81, 146.83, 164.81, 130.81], lead: 'triangle', gain: 0.042 },
      dark: { ms: 560, notes: [146.83, 174.61, 220, 196, 146.83, 174.61], bass: [73.42, 73.42, 65.41, 65.41], lead: 'sine', gain: 0.036 },
      city: { ms: 470, notes: [196, 233.08, 261.63, 293.66, 261.63, 233.08, 220, 196], bass: [98, 110, 123.47, 98], lead: 'triangle', gain: 0.04 },
      forest: { ms: 520, notes: [174.61, 207.65, 261.63, 233.08, 207.65, 174.61], bass: [87.31, 87.31, 98, 98], lead: 'sine', gain: 0.034 },
      battle: { ms: 260, notes: [220, 261.63, 329.63, 293.66, 246.94, 293.66, 220, 349.23], bass: [110, 98, 110, 82.41], lead: 'triangle', gain: 0.05 },
      abyss: { ms: 500, notes: [130.81, 155.56, 196, 174.61, 130.81, 116.54], bass: [65.41, 58.27, 65.41, 49], lead: 'sine', gain: 0.04 },
      boss: { ms: 220, notes: [110, 130.81, 146.83, 110, 164.81, 146.83, 98, 130.81], bass: [55, 49, 55, 43.65], lead: 'sawtooth', gain: 0.048 },
      hope: { ms: 440, notes: [261.63, 329.63, 392, 523.25, 440, 392, 329.63, 392], bass: [130.81, 164.81, 196, 130.81], lead: 'triangle', gain: 0.048 },
      ending: { ms: 520, notes: [220, 261.63, 329.63, 392, 523.25, 392, 329.63, 293.66], bass: [110, 130.81, 146.83, 110], lead: 'sine', gain: 0.046 },
    };
    const profile = profiles[mood];
    this.timer = window.setInterval(() => {
      if (!this.musicOn || !this.ctx) return;
      const idx = this.step;
      const note = profile.notes[idx % profile.notes.length];
      const bass = profile.bass[idx % profile.bass.length];
      if (mood === 'title' || mood === 'dark' || mood === 'forest' || mood === 'abyss') {
        this.tone(note, note, profile.ms / 1000 * 1.5, profile.lead, profile.gain, 0, 'music');
        if (idx % 4 === 0) this.tone(bass, bass * 0.99, 1.4, 'sine', 0.05, 0, 'music');
      } else if (mood === 'battle' || mood === 'boss') {
        this.tone(note, note * 0.985, 0.16, profile.lead, profile.gain, 0, 'music');
        this.tone(bass, bass * 0.95, 0.12, 'square', 0.035, 0, 'music');
      } else {
        this.tone(note, note, 0.24, profile.lead, profile.gain, 0, 'music');
        if (idx % 2 === 0) this.tone(bass, bass, 0.5, 'sine', 0.04, 0, 'music');
        if (mood === 'hope' || mood === 'ending') this.tone(note * 1.5, note * 1.5, 0.3, 'sine', 0.025, 0.14, 'music');
      }
      this.step += 1;
    }, profile.ms);
  }

  playHurt(): void {
    this.tone(210, 90, 0.18, 'sawtooth', 0.12);
    this.noise(0.12, 0.08, 500);
  }

  playAttack(): void {
    this.tone(520, 190, 0.12, 'triangle', 0.08);
    this.noise(0.05, 0.04, 1800);
  }

  playShoot(): void {
    this.tone(720, 420, 0.1, 'sine', 0.07);
  }

  playPulse(): void {
    this.tone(330, 660, 0.22, 'triangle', 0.1);
  }

  playDash(): void {
    this.tone(600, 210, 0.13, 'sine', 0.08);
  }

  playHit(): void {
    this.tone(260, 150, 0.07, 'triangle', 0.07);
  }

  playWeak(): void {
    this.tone(880, 1320, 0.12, 'triangle', 0.1);
  }

  playSigilBreak(): void {
    this.tone(1040, 1560, 0.14, 'sine', 0.11);
    this.noise(0.18, 0.06, 2600);
  }

  playDemonDie(): void {
    this.tone(300, 70, 0.3, 'sawtooth', 0.09);
    this.noise(0.25, 0.05, 900);
  }

  playBossRoar(): void {
    this.tone(92, 42, 0.7, 'sawtooth', 0.13);
    this.tone(138, 60, 0.6, 'square', 0.06);
  }

  playPickup(): void {
    this.tone(740, 1180, 0.14, 'triangle', 0.09);
  }

  playRescue(): void {
    this.tone(523.25, 523.25, 0.2, 'sine', 0.09);
    this.tone(659.25, 659.25, 0.24, 'sine', 0.08, 0.12);
    this.tone(783.99, 783.99, 0.3, 'triangle', 0.07, 0.24);
  }

  playLetter(): void {
    this.tone(880, 1320, 0.18, 'sine', 0.08);
    this.tone(1174.66, 1174.66, 0.22, 'triangle', 0.05, 0.1);
  }

  playSpecial(): void {
    this.tone(392, 1174.66, 0.34, 'triangle', 0.1);
    this.noise(0.22, 0.04, 2200);
  }

  playCutscene(mood: 'dark' | 'hope' | 'fire'): void {
    if (mood === 'hope') {
      this.tone(392, 392, 0.5, 'sine', 0.06);
      this.tone(523.25, 523.25, 0.6, 'triangle', 0.05, 0.18);
    } else if (mood === 'fire') {
      this.tone(110, 55, 0.6, 'sawtooth', 0.09);
    } else {
      this.tone(146.83, 110, 0.7, 'sine', 0.06);
    }
  }

  playSelect(): void {
    this.tone(660, 880, 0.07, 'triangle', 0.06);
  }

  playDeny(): void {
    this.tone(180, 140, 0.12, 'square', 0.05);
  }

  playVictory(): void {
    [523.25, 659.25, 783.99, 1046.5].forEach((note, index) => {
      this.tone(note, note, 0.42, index % 2 ? 'sine' : 'triangle', 0.08, index * 0.13);
    });
  }

  playEnding(): void {
    [261.63, 329.63, 392, 523.25, 659.25].forEach((note, index) => {
      this.tone(note, note, 1.1, 'sine', 0.07, index * 0.22, 'music');
    });
  }

  dispose(): void {
    if (this.timer !== null) window.clearInterval(this.timer);
    this.timer = null;
    for (const osc of this.padNodes) {
      try {
        osc.stop();
        osc.disconnect();
      } catch {
        /* already stopped */
      }
    }
    this.padNodes = [];
    try {
      void this.ctx?.close();
    } catch {
      /* ignore */
    }
    this.ctx = null;
  }
}
