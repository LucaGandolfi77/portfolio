import type { SfxName } from '../data/types';
import { playNoise, playTone } from './Synth';

export class SfxPlayer {
  private readonly context: AudioContext;
  private readonly destination: AudioNode;
  private readonly noise: AudioBuffer;
  private readonly active = new Set<AudioScheduledSourceNode>();

  constructor(context: AudioContext, destination: AudioNode, noise: AudioBuffer) {
    this.context = context;
    this.destination = destination;
    this.noise = noise;
  }

  stopAll(): void {
    for (const source of this.active) {
      try {
        source.stop();
      } catch {
        // already stopped
      }
    }
    this.active.clear();
  }

  private track<T extends AudioScheduledSourceNode>(source: T): T {
    this.active.add(source);
    source.addEventListener('ended', () => this.active.delete(source));
    return source;
  }

  private tone(
    when: number,
    frequency: number,
    duration: number,
    gain: number,
    type: OscillatorType = 'sine',
    attack = 0.01,
    release?: number,
    pan = 0,
  ): void {
    this.track(
      playTone(this.context, this.destination, {
        time: when,
        frequency,
        duration,
        gain,
        type,
        attack,
        release: release ?? Math.max(0.08, duration * 1.2),
        pan,
      }),
    );
  }

  private noiseBurst(
    when: number,
    duration: number,
    gain: number,
    filter: 'lowpass' | 'highpass' | 'bandpass' = 'bandpass',
    frequency = 1000,
    q = 1,
    pan = 0,
    playbackRate = 1,
  ): void {
    this.track(
      playNoise(this.context, this.destination, this.noise, {
        time: when,
        duration,
        gain,
        filter,
        frequency,
        q,
        pan,
        playbackRate,
      }),
    );
  }

  /** Pitch gliding tone from f0 to f1. */
  private glide(
    when: number,
    f0: number,
    f1: number,
    duration: number,
    gain: number,
    type: OscillatorType = 'sine',
    pan = 0,
  ): void {
    const osc = this.context.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, when);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), when + duration);
    const g = this.context.createGain();
    const attack = Math.min(0.25, duration * 0.25);
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), when + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, when + duration);
    let tail: AudioNode = g;
    if (typeof this.context.createStereoPanner === 'function') {
      const p = this.context.createStereoPanner();
      p.pan.value = pan;
      g.connect(p);
      tail = p;
    }
    osc.connect(g);
    tail.connect(this.destination);
    osc.start(when);
    osc.stop(when + duration + 0.05);
    this.track(osc);
  }

  play(name: SfxName, gain: number, when = this.context.currentTime): void {
    const g = Math.max(0, gain);
    if (g <= 0.0001) return;
    const t = Math.max(when, this.context.currentTime);
    const jitter = (): number => (Math.random() - 0.5) * 0.2;

    switch (name) {
      case 'footstep':
        this.tone(t, 86 + jitter() * 40, 0.07, 0.032 * g, 'sine', 0.004, 0.05, jitter());
        this.noiseBurst(t, 0.08, 0.022 * g, 'lowpass', 480, 0.7, jitter());
        break;
      case 'thunder':
        this.noiseBurst(t, 2.2, 0.2 * g, 'lowpass', 130, 0.8, -0.2);
        this.tone(t, 44, 1.7, 0.13 * g, 'sine', 0.04, 2.2, 0);
        this.noiseBurst(t + 0.05, 0.4, 0.09 * g, 'bandpass', 700, 0.8, 0.25);
        this.noiseBurst(t + 0.5, 1.4, 0.09 * g, 'lowpass', 220, 0.7, 0.15);
        break;
      case 'letter_whoosh':
        this.noiseBurst(t, 0.75, 0.07 * g, 'bandpass', 1300, 1.1, -0.35);
        this.noiseBurst(t + 0.18, 0.5, 0.045 * g, 'bandpass', 2400, 1.4, 0.4);
        break;
      case 'letter_burst':
        for (let i = 0; i < 4; i += 1) {
          this.noiseBurst(t + i * 0.05, 0.2, 0.055 * g, 'bandpass', 1600 + i * 520, 1.6, jitter() * 2);
        }
        this.tone(t, 740, 0.16, 0.03 * g, 'triangle', 0.005, 0.2);
        break;
      case 'crash':
        this.noiseBurst(t, 0.9, 0.26 * g, 'lowpass', 190, 0.8, 0);
        this.tone(t, 62, 0.5, 0.2 * g, 'sine', 0.005, 0.6);
        this.noiseBurst(t + 0.02, 0.3, 0.08 * g, 'bandpass', 2400, 1.2, 0.25);
        this.tone(t + 0.06, 190, 0.2, 0.05 * g, 'square', 0.004, 0.2, -0.3);
        break;
      case 'impact':
        this.tone(t, 70, 0.22, 0.14 * g, 'sine', 0.004, 0.3);
        this.noiseBurst(t, 0.16, 0.08 * g, 'lowpass', 260, 0.7, 0);
        break;
      case 'thud':
        this.tone(t, 64, 0.2, 0.16 * g, 'sine', 0.004, 0.25);
        this.noiseBurst(t, 0.12, 0.07 * g, 'lowpass', 220, 0.8, 0);
        break;
      case 'whoosh':
        this.noiseBurst(t, 0.75, 0.09 * g, 'bandpass', 700, 0.7, -0.4);
        this.noiseBurst(t + 0.15, 0.55, 0.07 * g, 'bandpass', 1500, 0.8, 0.35);
        break;
      case 'comet_ignite':
        this.noiseBurst(t, 1.0, 0.1 * g, 'highpass', 700, 0.6, 0.1);
        [110, 146.8, 196, 261.6, 329.6].forEach((f, i) => {
          this.tone(t + i * 0.07, f, 0.2, 0.06 * g, 'triangle', 0.01, 0.4, (i - 2) * 0.12);
        });
        break;
      case 'chariot_roll':
        this.noiseBurst(t, 1.3, 0.11 * g, 'lowpass', 190, 0.8, -0.1);
        this.tone(t, 54, 0.7, 0.09 * g, 'triangle', 0.03, 1.0, 0);
        this.noiseBurst(t + 0.12, 0.25, 0.05 * g, 'bandpass', 320, 2, 0.2);
        break;
      case 'wind_gust':
        this.noiseBurst(t, 1.8, 0.11 * g, 'bandpass', 480, 0.5, -0.25);
        this.noiseBurst(t + 0.35, 1.3, 0.07 * g, 'bandpass', 760, 0.6, 0.3);
        break;
      case 'paper_flutter':
        for (let i = 0; i < 5; i += 1) {
          this.noiseBurst(t + i * 0.085, 0.12, 0.045 * g, 'bandpass', 2500 + (i % 3) * 520, 1.8, jitter() * 2);
        }
        break;
      case 'chime':
        [880, 1108.7, 1318.5].forEach((f, i) =>
          this.tone(t + i * 0.08, f, 0.8, 0.035 * g, 'sine', 0.008, 1.2, (i - 1) * 0.3),
        );
        break;
      case 'bell':
        this.tone(t, 523.25, 1.2, 0.055 * g, 'sine', 0.01, 1.8, -0.15);
        this.tone(t, 1046.5, 0.9, 0.03 * g, 'sine', 0.01, 1.6, 0.2);
        this.tone(t + 0.02, 783.99, 0.8, 0.02 * g, 'triangle', 0.01, 1.2, 0);
        break;
      case 'bottle_clink':
        this.tone(t, 1480 + jitter() * 120, 0.16, 0.04 * g, 'triangle', 0.004, 0.25, -0.2);
        this.tone(t + 0.04, 2210, 0.12, 0.024 * g, 'sine', 0.004, 0.22, 0.25);
        break;
      case 'quill':
        for (let i = 0; i < 4; i += 1) {
          this.noiseBurst(t + i * 0.11, 0.08, 0.03 * g, 'highpass', 3200, 0.8, jitter());
        }
        break;
      case 'stamp':
        this.noiseBurst(t, 0.12, 0.13 * g, 'lowpass', 230, 0.8, 0);
        this.tone(t, 92, 0.11, 0.11 * g, 'sine', 0.004, 0.14);
        break;
      case 'sea_surf':
        this.noiseBurst(t, 2.6, 0.12 * g, 'lowpass', 440, 0.7, -0.2);
        this.noiseBurst(t + 0.6, 1.2, 0.045 * g, 'bandpass', 820, 0.7, 0.25);
        break;
      case 'whale_song':
        this.glide(t, 146.8, 110, 2.4, 0.085 * g, 'sine', -0.25);
        this.glide(t + 0.8, 174.6, 130.8, 2.0, 0.06 * g, 'sine', 0.2);
        this.glide(t + 1.7, 110, 82.4, 2.6, 0.075 * g, 'sine', 0);
        this.noiseBurst(t, 2.6, 0.035 * g, 'lowpass', 180, 0.7, 0);
        break;
      case 'whale_groan':
        this.glide(t, 62, 41, 2.7, 0.11 * g, 'triangle', -0.1);
        this.glide(t + 0.2, 92, 61, 2.2, 0.05 * g, 'sine', 0.2);
        this.noiseBurst(t, 2.2, 0.05 * g, 'lowpass', 140, 0.8, 0);
        break;
      case 'splash':
        this.noiseBurst(t, 0.65, 0.12 * g, 'lowpass', 900, 0.8, 0.1);
        this.noiseBurst(t + 0.05, 0.3, 0.05 * g, 'highpass', 1900, 0.8, -0.25);
        break;
      case 'row':
        this.noiseBurst(t, 0.4, 0.06 * g, 'bandpass', 380, 1.4, jitter());
        this.tone(t, 92, 0.22, 0.04 * g, 'sine', 0.02, 0.3, jitter());
        break;
      case 'lantern_light':
        this.tone(t, 659.3, 0.6, 0.035 * g, 'sine', 0.01, 0.9, -0.2);
        this.tone(t + 0.08, 987.8, 0.5, 0.025 * g, 'sine', 0.01, 0.8, 0.2);
        this.noiseBurst(t, 0.25, 0.02 * g, 'highpass', 2400, 0.7, 0);
        break;
      case 'sparkle':
        [1568, 1975.5, 2349.3, 2637, 3136].forEach((f, i) =>
          this.tone(t + i * 0.06, f, 0.25, 0.024 * g, 'sine', 0.006, 0.4, (i % 2 === 0 ? -1 : 1) * 0.3),
        );
        break;
      case 'magic_gliss':
        [392, 493.9, 587.3, 784, 987.8, 1174.7, 1568].forEach((f, i) =>
          this.tone(t + i * 0.075, f, 0.45, 0.032 * g, 'triangle', 0.008, 0.6, (i - 3) * 0.12),
        );
        break;
      case 'crowd_cheer':
        this.noiseBurst(t, 2.3, 0.09 * g, 'bandpass', 900, 0.45, -0.2);
        this.noiseBurst(t + 0.3, 1.8, 0.06 * g, 'bandpass', 1500, 0.5, 0.3);
        for (let i = 0; i < 4; i += 1) {
          this.tone(t + 0.2 + i * 0.28, 440 + (i % 2) * 220, 0.3, 0.02 * g, 'triangle', 0.03, 0.3, jitter() * 2);
        }
        break;
      case 'carnival_horn':
        this.tone(t, 196, 0.55, 0.055 * g, 'sawtooth', 0.02, 0.25, -0.15);
        this.tone(t + 0.16, 246.9, 0.55, 0.05 * g, 'sawtooth', 0.02, 0.25, 0.15);
        this.tone(t + 0.32, 293.7, 0.65, 0.045 * g, 'sawtooth', 0.02, 0.35, 0);
        break;
      case 'confetti_pop':
        this.noiseBurst(t, 0.16, 0.09 * g, 'highpass', 2400, 0.7, 0.1);
        this.tone(t, 1100, 0.1, 0.035 * g, 'triangle', 0.004, 0.14, -0.2);
        break;
      case 'laugh_small':
        [700, 620, 660, 560, 590, 520].forEach((f, i) =>
          this.tone(t + i * 0.11, f, 0.07, 0.04 * g, 'triangle', 0.008, 0.1, (i % 2 === 0 ? -1 : 1) * 0.15),
        );
        break;
      case 'sniff':
        this.noiseBurst(t, 0.2, 0.07 * g, 'bandpass', 1400, 1.6, 0);
        this.noiseBurst(t + 0.26, 0.16, 0.05 * g, 'bandpass', 1800, 1.6, 0);
        break;
      case 'pour':
        this.noiseBurst(t, 1.0, 0.05 * g, 'bandpass', 1700, 2.2, 0.1);
        this.noiseBurst(t + 0.45, 0.6, 0.03 * g, 'bandpass', 2500, 2.4, -0.15);
        break;
      case 'heartbeat':
        this.tone(t, 58, 0.14, 0.13 * g, 'sine', 0.01, 0.18, 0);
        this.tone(t + 0.24, 52, 0.16, 0.1 * g, 'sine', 0.01, 0.22, 0);
        break;
      case 'applause':
        for (let i = 0; i < 14; i += 1) {
          this.noiseBurst(t + i * 0.09 + jitter() * 0.03, 0.07, 0.03 * g, 'bandpass', 1800 + (i % 3) * 350, 1.3, jitter() * 2);
        }
        break;
      case 'swallow_flock':
        for (let i = 0; i < 7; i += 1) {
          this.tone(t + i * 0.12, 2700 + (i % 3) * 340, 0.08, 0.022 * g, 'triangle', 0.01, 0.08, jitter() * 2);
        }
        this.noiseBurst(t, 0.8, 0.025 * g, 'highpass', 2800, 0.7, 0);
        break;
      case 'gate_rumble':
        this.tone(t, 42, 1.9, 0.13 * g, 'sine', 0.15, 2.0, 0);
        this.noiseBurst(t, 1.8, 0.09 * g, 'lowpass', 110, 0.8, 0);
        break;
      case 'glass_ting':
        this.tone(t, 2093, 0.5, 0.035 * g, 'sine', 0.004, 0.8, -0.15);
        this.tone(t + 0.03, 3136, 0.3, 0.02 * g, 'sine', 0.004, 0.5, 0.2);
        break;
      case 'bottle_open':
        this.noiseBurst(t, 0.1, 0.07 * g, 'bandpass', 900, 1.2, 0);
        this.tone(t, 260, 0.12, 0.045 * g, 'sine', 0.006, 0.14, 0);
        this.tone(t + 0.05, 780, 0.1, 0.035 * g, 'triangle', 0.004, 0.14, 0.1);
        break;
      case 'deep_drone':
        this.tone(t, 46, 3.2, 0.11 * g, 'sine', 0.5, 3.4, 0);
        this.tone(t, 69, 2.6, 0.055 * g, 'sine', 0.4, 2.8, 0.2);
        break;
      case 'tear_drop':
        this.tone(t, 1320, 0.35, 0.045 * g, 'sine', 0.008, 0.5, -0.15);
        this.tone(t + 0.18, 990, 0.4, 0.032 * g, 'sine', 0.008, 0.6, 0.15);
        break;
      case 'crackle':
        for (let i = 0; i < 6; i += 1) {
          this.noiseBurst(t + i * 0.08 + jitter() * 0.03, 0.05, 0.035 * g, 'highpass', 2000, 0.8, jitter() * 2);
        }
        break;
      default:
        break;
    }
  }
}
