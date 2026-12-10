import { AI, NEUTRAL } from '../core/types';
import type { Sfx, Team } from '../core/types';

/** Small self-contained Web Audio synth - no asset loading, no dependencies. */
const GLOBAL_MIN_MS = 90;
const PER_SFX_MIN_MS = 160;

type AudioContextCtor = new (options?: AudioContextOptions) => AudioContext;

export class AudioManager {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private noise: AudioBuffer | null = null;
  private volume = 0.7;
  private isMuted = false;
  private lastAny = -Infinity;
  private lastByName = new Map<Sfx, number>();
  private disposed = false;

  constructor() {
    // AudioContext is created lazily in resume(), on the first user gesture.
  }

  /** Call from the first pointerdown. Safe to call repeatedly. */
  resume(): void {
    if (this.disposed) return;
    if (!this.ctx) {
      try {
        const Ctor =
          window.AudioContext ??
          (window as unknown as { webkitAudioContext?: AudioContextCtor }).webkitAudioContext;
        if (!Ctor) return;
        const ctx = new (Ctor as AudioContextCtor)();

        const compressor = ctx.createDynamicsCompressor();
        compressor.threshold.value = -18;
        compressor.knee.value = 22;
        compressor.ratio.value = 6;
        compressor.attack.value = 0.003;
        compressor.release.value = 0.18;

        const master = ctx.createGain();
        master.gain.value = this.isMuted ? 0 : this.volume;
        master.connect(compressor);
        compressor.connect(ctx.destination);

        const noise = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.5), ctx.sampleRate);
        const data = noise.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

        this.ctx = ctx;
        this.master = master;
        this.compressor = compressor;
        this.noise = noise;
      } catch {
        this.ctx = null;
        this.master = null;
        this.compressor = null;
        this.noise = null;
        return;
      }
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => undefined);
    }
  }

  play(sfx: Sfx, team?: Team): void {
    if (this.disposed || this.isMuted || !this.ctx || !this.master) return;
    const now = performance.now();
    if (now - this.lastAny < GLOBAL_MIN_MS) return;
    if (now - (this.lastByName.get(sfx) ?? -Infinity) < PER_SFX_MIN_MS) return;
    this.lastAny = now;
    this.lastByName.set(sfx, now);

    // Slight pitch offset keeps repeated sounds from sounding identical.
    const pitch = team === AI ? 0.94 : team === NEUTRAL ? 1.06 : 1;
    const p = (f: number): number => f * pitch;

    switch (sfx) {
      case 'chop':
        this.burst(0.075, 'bandpass', 880, 0.42);
        this.tone(p(190), 95, 0.08, 'triangle', 0.22);
        break;
      case 'mine':
        this.tone(p(1050), p(1500), 0.18, 'sine', 0.28);
        this.tone(p(1580), p(2050), 0.12, 'sine', 0.11, 0.012);
        break;
      case 'hammer':
        this.tone(p(140), 70, 0.13, 'sine', 0.46);
        this.burst(0.06, 'lowpass', 430, 0.26);
        break;
      case 'bow':
        this.tone(p(640), 185, 0.17, 'triangle', 0.32);
        this.burst(0.07, 'highpass', 1300, 0.1);
        break;
      case 'sword':
        this.tone(p(1500), 880, 0.1, 'square', 0.14);
        this.burst(0.05, 'highpass', 2300, 0.18);
        break;
      case 'horn':
        this.fanfare([220, 330, 440], 0.19, 0.13, 'sawtooth', 0.16, 1100);
        break;
      case 'ageUp':
        this.fanfare([262, 330, 392, 523], 0.24, 0.16, 'sawtooth', 0.17, 1500);
        this.tone(131, 131, 0.7, 'sine', 0.08, 0.02);
        break;
      case 'select':
        this.tone(p(760), p(1120), 0.12, 'sine', 0.18);
        break;
      case 'command':
        this.tone(520, 790, 0.12, 'sine', 0.16);
        break;
      case 'alert':
        this.tone(740, 740, 0.085, 'square', 0.14);
        this.tone(980, 980, 0.085, 'square', 0.14, 0.12);
        this.tone(740, 740, 0.085, 'square', 0.14, 0.24);
        break;
      case 'death':
        this.tone(p(330), 70, 0.34, 'sawtooth', 0.2, 0, 850);
        break;
      case 'build':
        this.tone(155, 90, 0.13, 'sine', 0.38);
        this.burst(0.09, 'bandpass', 700, 0.22);
        this.tone(430, 540, 0.1, 'triangle', 0.1, 0.075);
        break;
      case 'deny':
        this.tone(185, 145, 0.17, 'square', 0.17, 0, 520);
        break;
      case 'train':
        this.tone(520, 680, 0.11, 'sine', 0.18);
        this.tone(780, 980, 0.13, 'sine', 0.16, 0.1);
        break;
    }
  }

  setMuted(m: boolean): void {
    this.isMuted = m;
    this.applyGain();
  }

  get muted(): boolean {
    return this.isMuted;
  }

  setVolume(v: number): void {
    this.volume = Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0.7));
    this.applyGain();
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.lastByName.clear();
    const ctx = this.ctx;
    this.master?.disconnect();
    this.compressor?.disconnect();
    this.ctx = null;
    this.master = null;
    this.compressor = null;
    this.noise = null;
    if (ctx && ctx.state !== 'closed') void ctx.close().catch(() => undefined);
  }

  private applyGain(): void {
    if (!this.ctx || !this.master) return;
    const target = this.isMuted ? 0 : this.volume;
    const t = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(t);
    this.master.gain.setTargetAtTime(target, t, 0.012);
  }

  private tone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType,
    amp: number,
    delay = 0,
    lowpass?: number,
  ): void {
    const ctx = this.ctx;
    const master = this.master;
    if (!ctx || !master) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(1, freq), t0);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(1, endFreq), t0 + duration);
    }
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, amp), t0 + Math.min(0.014, duration * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

    let tail: AudioNode = osc;
    let filter: BiquadFilterNode | null = null;
    if (lowpass) {
      filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = lowpass;
      osc.connect(filter);
      tail = filter;
    }
    tail.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
    osc.onended = () => {
      osc.disconnect();
      filter?.disconnect();
      gain.disconnect();
    };
  }

  private burst(duration: number, filterType: BiquadFilterType, freq: number, amp: number, delay = 0): void {
    const ctx = this.ctx;
    const master = this.master;
    if (!ctx || !master || !this.noise) return;
    const t0 = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.playbackRate.value = 0.85 + Math.random() * 0.3;
    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.value = freq;
    filter.Q.value = filterType === 'bandpass' ? 1.4 : 0.7;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(Math.max(0.0002, amp), t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start(t0, Math.random() * 0.2);
    src.stop(t0 + duration + 0.01);
    src.onended = () => {
      src.disconnect();
      filter.disconnect();
      gain.disconnect();
    };
  }

  private fanfare(
    notes: number[],
    noteLength: number,
    step: number,
    type: OscillatorType,
    amp: number,
    lowpass: number,
  ): void {
    notes.forEach((note, i) => {
      this.tone(note, note, noteLength, type, amp, i * step, lowpass);
      this.tone(note * 2, note * 2, noteLength * 0.7, 'sine', amp * 0.35, i * step + 0.01);
    });
  }
}
