import { SfxName } from '../types/rts';

/**
 * Procedural Web Audio API SFX synthesizer + mobile haptic feedback.
 * Zero external audio file dependencies required for instant offline playback,
 * with per-sound rate-limiting and active voice capping to prevent clipping
 * during large 80-unit medieval battles.
 */
export class AudioManager {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  public soundEnabled = true;
  public hapticsEnabled = true;

  private lastPlayed = new Map<SfxName, number>();
  private activeVoices = 0;
  private readonly maxVoices = 12;

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.noiseBuffer = this.createNoiseBuffer(this.ctx);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * 0.4);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  public vibrate(pattern: 'light' | 'build' | 'alert' | 'fanfare'): void {
    if (!this.hapticsEnabled || typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') {
      return;
    }
    try {
      switch (pattern) {
        case 'light':
          navigator.vibrate(10);
          break;
        case 'build':
          navigator.vibrate([18, 25, 22]);
          break;
        case 'alert':
          navigator.vibrate([45, 40, 45]);
          break;
        case 'fanfare':
          navigator.vibrate([30, 35, 30, 35, 70]);
          break;
      }
    } catch {
      // Ignore on unsupported browsers
    }
  }

  public play(sound: SfxName): void {
    if (!this.soundEnabled) return;
    if (!this.ctx || this.ctx.state !== 'running') return;
    if (this.activeVoices >= this.maxVoices) return;

    const nowMs = performance.now();
    const minCooldownMs: Record<SfxName, number> = {
      chop: 160,
      mine: 180,
      hammer: 180,
      bow: 90,
      sword: 110,
      age_up: 1200,
      under_attack: 1500,
      ack_villager: 140,
      ack_military: 140,
      ui_click: 50,
      build_complete: 300,
      error: 220,
      unit_death: 180
    };

    const last = this.lastPlayed.get(sound) ?? 0;
    if (nowMs - last < minCooldownMs[sound]) return;
    this.lastPlayed.set(sound, nowMs);

    const ctx = this.ctx;
    const t = ctx.currentTime;

    switch (sound) {
      case 'ui_click':
        this.playTone(ctx, t, 640, 820, 0.055, 'triangle', 0.09);
        break;
      case 'error':
        this.playTone(ctx, t, 220, 150, 0.14, 'sawtooth', 0.11);
        break;
      case 'chop':
        this.playNoiseHit(ctx, t, 480, 0.065, 0.11);
        this.playTone(ctx, t, 170, 95, 0.06, 'triangle', 0.1);
        break;
      case 'mine':
        this.playTone(ctx, t, 1680 + Math.random() * 240, 1180, 0.09, 'sine', 0.08);
        this.playTone(ctx, t, 2450, 1900, 0.05, 'triangle', 0.05);
        break;
      case 'hammer':
        this.playTone(ctx, t, 260, 130, 0.08, 'square', 0.08);
        this.playNoiseHit(ctx, t, 900, 0.045, 0.08);
        break;
      case 'bow':
        this.playTone(ctx, t, 310 + Math.random() * 40, 145, 0.11, 'triangle', 0.08);
        this.playNoiseHit(ctx, t, 2200, 0.05, 0.06);
        break;
      case 'sword':
        this.playNoiseHit(ctx, t, 2800, 0.08, 0.1);
        this.playTone(ctx, t, 1120 + Math.random() * 260, 620, 0.09, 'sawtooth', 0.06);
        break;
      case 'ack_villager':
        this.playTone(ctx, t, 523.25, 659.25, 0.09, 'sine', 0.09);
        break;
      case 'ack_military':
        this.playTone(ctx, t, 392, 523.25, 0.08, 'triangle', 0.11);
        this.playTone(ctx, t + 0.06, 523.25, 587.33, 0.09, 'triangle', 0.09);
        break;
      case 'build_complete':
        this.playTone(ctx, t, 440, 440, 0.1, 'triangle', 0.1);
        this.playTone(ctx, t + 0.09, 554.37, 554.37, 0.1, 'triangle', 0.1);
        this.playTone(ctx, t + 0.18, 659.25, 659.25, 0.18, 'triangle', 0.11);
        break;
      case 'age_up':
        // Brass medieval fanfare chord progression
        this.playHorn(ctx, t, 293.66, 0.28, 0.15); // D4
        this.playHorn(ctx, t + 0.22, 369.99, 0.26, 0.15); // F#4
        this.playHorn(ctx, t + 0.44, 440.0, 0.3, 0.16); // A4
        this.playHorn(ctx, t + 0.68, 587.33, 0.62, 0.18); // D5
        break;
      case 'under_attack':
        // Deep urgent war horn blast
        this.playHorn(ctx, t, 185, 0.32, 0.18);
        this.playHorn(ctx, t + 0.3, 146.83, 0.45, 0.2);
        break;
      case 'unit_death':
        this.playTone(ctx, t, 210, 85, 0.18, 'sawtooth', 0.08);
        break;
    }
  }

  private playTone(
    ctx: AudioContext,
    startTime: number,
    startFreq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType,
    gainPeak: number
  ): void {
    this.activeVoices++;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, startTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), startTime + duration);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(gainPeak, startTime + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
    osc.onended = () => {
      this.activeVoices = Math.max(0, this.activeVoices - 1);
      osc.disconnect();
      gain.disconnect();
    };
  }

  private playHorn(
    ctx: AudioContext,
    startTime: number,
    freq: number,
    duration: number,
    gainPeak: number
  ): void {
    this.activeVoices++;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, startTime);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(freq * 3.2, startTime);
    filter.frequency.exponentialRampToValueAtTime(freq * 1.4, startTime + duration);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(gainPeak, startTime + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.03);
    osc.onended = () => {
      this.activeVoices = Math.max(0, this.activeVoices - 1);
      osc.disconnect();
      filter.disconnect();
      gain.disconnect();
    };
  }

  private playNoiseHit(
    ctx: AudioContext,
    startTime: number,
    filterFreq: number,
    duration: number,
    gainPeak: number
  ): void {
    if (!this.noiseBuffer) return;
    this.activeVoices++;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, startTime);
    filter.Q.setValueAtTime(1.5, startTime);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(gainPeak, startTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(startTime);
    src.stop(startTime + duration + 0.02);
    src.onended = () => {
      this.activeVoices = Math.max(0, this.activeVoices - 1);
      src.disconnect();
      filter.disconnect();
      gain.disconnect();
    };
  }
}
