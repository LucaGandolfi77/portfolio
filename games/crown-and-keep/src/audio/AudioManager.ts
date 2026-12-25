import type { SfxName } from '../core/types';
import type { Weather } from '../core/weather';
import { Music } from './Music';

interface Voice {
  gain: GainNode;
  stopAt: number;
}

const RATE_LIMITS: Partial<Record<SfxName, number>> = {
  chop: 0.09,
  mine: 0.095,
  hammer: 0.1,
  buildDone: 0.25,
  power: 0.5,
  bow: 0.075,
  sword: 0.085,
  spear: 0.08,
  horn: 0.4,
  alert: 1.4,
  ack: 0.25,
  click: 0.04,
  ageUp: 0.5,
  victory: 1,
  defeat: 1,
  deposit: 0.14,
  place: 0.08,
  placeError: 0.2,
};

/**
 * Tiny procedural Web Audio sound bank. Every effect is synthesized, so the
 * PWA ships no audio files. A compressor plus per-sound cooldowns and a voice
 * cap keep 80-unit battles from clipping or spawning thousands of nodes.
 */
export class AudioManager {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicOut: GainNode | null = null;
  private music: Music | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private sound = 0.75;
  private musicVolume = 0.5;
  private lastPlayed = new Map<SfxName, number>();
  private lastGlobalAt = 0;
  private globalBurst = 0;
  private voices: Voice[] = [];
  private listenerX = 32;
  private listenerZ = 32;
  private asleep = false;
  private rain: GainNode | null = null;
  private weather: Weather = 'clear';

  /** Browsers only allow sound after a touch: called on every one until it works. */
  async unlock(): Promise<void> {
    try {
      if (!this.ctx) {
        this.ctx = new AudioContext();
        const limiter = this.ctx.createDynamicsCompressor();
        limiter.threshold.value = -18;
        limiter.knee.value = 18;
        limiter.ratio.value = 5;
        limiter.attack.value = 0.004;
        limiter.release.value = 0.22;
        limiter.connect(this.ctx.destination);
        this.master = this.ctx.createGain();
        this.master.connect(limiter);
        this.musicOut = this.ctx.createGain();
        this.musicOut.connect(limiter);
        this.noiseBuffer = this.createNoiseBuffer();
        this.music = new Music(this.ctx, this.musicOut);
        this.startAmbience();
        this.setVolumes(this.sound, this.musicVolume);
      }
      if (this.ctx.state !== 'running' && !this.asleep) await this.ctx.resume();
    } catch {
      // No sound on this device: the game goes on without it.
    }
  }

  /** The page is hidden: silence, and no work for the processor. */
  sleep(): void {
    this.asleep = true;
    void this.ctx?.suspend().catch(() => undefined);
  }

  async wake(): Promise<void> {
    this.asleep = false;
    // iOS may leave the context "interrupted" after a call: the next touch tries again.
    await this.ctx?.resume().catch(() => undefined);
  }

  get running(): boolean {
    return this.ctx?.state === 'running';
  }

  setVolumes(sound: number, music: number): void {
    this.sound = sound;
    this.musicVolume = music;
    if (!this.ctx) return;
    this.master!.gain.setTargetAtTime(sound, this.ctx.currentTime, 0.05);
    this.musicOut!.gain.setTargetAtTime(music * 0.9, this.ctx.currentTime, 0.1);
  }

  /** Once per frame. `tension`: 0 calm, 1 battle. */
  update(tension: number): void {
    if (!this.music || !this.running || this.musicVolume <= 0) return;
    this.music.tension += (tension - this.music.tension) * 0.02;
    this.music.update();
  }

  setListener(x: number, z: number): void {
    this.listenerX = x;
    this.listenerZ = z;
  }

  play(name: SfxName, options: { x?: number; z?: number; volume?: number } = {}): void {
    if (!this.ctx || !this.master || !this.running || this.sound <= 0) return;
    const now = this.ctx.currentTime;
    const limit = RATE_LIMITS[name] ?? 0.06;
    const last = this.lastPlayed.get(name) ?? -99;
    if (now - last < limit) return;
    if (now - this.lastGlobalAt < 0.045) {
      this.globalBurst++;
      if (this.globalBurst > 4) return;
    } else {
      this.globalBurst = 0;
      this.lastGlobalAt = now;
    }
    this.lastPlayed.set(name, now);
    if (this.voices.length > 18) {
      const oldest = this.voices.shift();
      try {
        oldest?.gain.disconnect();
      } catch {
        // Already finished.
      }
    }

    let pan = 0;
    let distanceVolume = 1;
    if (options.x !== undefined && options.z !== undefined) {
      pan = Math.max(-0.85, Math.min(0.85, (options.x - this.listenerX) / 26));
      const distance = Math.hypot(options.x - this.listenerX, options.z - this.listenerZ);
      distanceVolume = Math.max(0.25, 1 - distance / 70);
    }
    const gain = this.ctx.createGain();
    gain.gain.value = Math.min(1.4, (options.volume ?? 0.6) * distanceVolume);
    const panner = this.ctx.createStereoPanner();
    panner.pan.value = pan;
    gain.connect(panner);
    panner.connect(this.master);
    const stopAt = this.renderSound(name, gain, now);
    const voice: Voice = { gain, stopAt };
    this.voices.push(voice);
    window.setTimeout(() => {
      try {
        gain.disconnect();
        panner.disconnect();
      } catch {
        // Nodes may already be collected.
      }
      this.voices = this.voices.filter((item) => item !== voice);
    }, Math.max(80, (stopAt - now + 0.1) * 1000));
  }

  private renderSound(name: SfxName, destination: GainNode, now: number): number {
    switch (name) {
      case 'chop':
        this.noise(destination, now, 0.13, 0.85, 1300, 0.8, 'bandpass');
        this.tone(destination, now, 115, 0.12, 0.36, 'triangle', 0.07);
        return now + 0.2;
      case 'mine':
        this.tone(destination, now, 1560, 0.16, 0.16, 'square', 0.015);
        this.tone(destination, now + 0.015, 2080, 0.1, 0.1, 'sine', 0.012);
        this.noise(destination, now, 0.09, 0.32, 3200, 1.5, 'highpass');
        return now + 0.2;
      case 'hammer':
        this.tone(destination, now, 150, 0.14, 0.3, 'triangle', 0.08);
        this.noise(destination, now, 0.055, 0.55, 1800, 0.8, 'bandpass');
        return now + 0.22;
      case 'buildDone':
        this.tone(destination, now, 392, 0.3, 0.22, 'triangle', 0.04);
        this.tone(destination, now + 0.12, 523.25, 0.35, 0.2, 'triangle', 0.04);
        this.tone(destination, now + 0.24, 659.25, 0.45, 0.18, 'sine', 0.03);
        return now + 0.8;
      case 'bow':
        this.noise(destination, now, 0.12, 0.45, 900, 2.4, 'bandpass');
        this.tone(destination, now + 0.01, 310, 0.16, 0.14, 'sawtooth', 0.02);
        return now + 0.2;
      case 'sword':
        this.noise(destination, now, 0.13, 0.4, 2600, 1.8, 'highpass');
        this.tone(destination, now, 780, 0.16, 0.11, 'square', 0.01);
        this.tone(destination, now + 0.02, 1180, 0.11, 0.06, 'triangle', 0.01);
        return now + 0.22;
      case 'spear':
        this.noise(destination, now, 0.18, 0.5, 1600, 1.2, 'bandpass');
        return now + 0.25;
      case 'horn': {
        const frequencies = [220, 277.18, 329.63];
        for (const [index, frequency] of frequencies.entries()) {
          this.tone(destination, now + index * 0.035, frequency, 1.25, 0.11, 'sawtooth', 0.02);
          this.tone(destination, now + index * 0.035, frequency * 0.5, 1.25, 0.06, 'triangle', 0.02);
        }
        return now + 1.5;
      }
      case 'alert':
        this.tone(destination, now, 233, 0.36, 0.25, 'sawtooth', 0.03);
        this.tone(destination, now + 0.32, 311, 0.42, 0.24, 'sawtooth', 0.03);
        return now + 0.9;
      case 'ageUp':
        this.tone(destination, now, 196, 0.7, 0.16, 'triangle', 0.03);
        this.tone(destination, now + 0.18, 261.63, 0.8, 0.16, 'triangle', 0.02);
        this.tone(destination, now + 0.36, 329.63, 0.9, 0.14, 'sawtooth', 0.02);
        this.tone(destination, now + 0.54, 392, 1.2, 0.15, 'sawtooth', 0.02);
        return now + 1.9;
      case 'victory':
        [261.63, 329.63, 392, 523.25].forEach((frequency, index) =>
          this.tone(destination, now + index * 0.16, frequency, 0.8, 0.14, 'triangle', 0.04),
        );
        return now + 1.8;
      case 'defeat':
        [196, 174.61, 146.83, 130.81].forEach((frequency, index) =>
          this.tone(destination, now + index * 0.28, frequency, 0.9, 0.12, 'sawtooth', 0.03),
        );
        return now + 2.0;
      case 'ack':
        this.tone(destination, now, 523.25, 0.18, 0.1, 'sine', 0.05);
        this.tone(destination, now + 0.06, 659.25, 0.2, 0.08, 'sine', 0.04);
        return now + 0.3;
      case 'click':
        this.tone(destination, now, 1200, 0.035, 0.06, 'sine', 0.005);
        return now + 0.06;
      case 'deposit':
        this.tone(destination, now, 880, 0.11, 0.09, 'sine', 0.01);
        this.tone(destination, now + 0.055, 1318.5, 0.12, 0.07, 'sine', 0.008);
        return now + 0.2;
      case 'place':
        this.tone(destination, now, 130, 0.2, 0.28, 'triangle', 0.06);
        this.noise(destination, now, 0.08, 0.28, 900, 1.1, 'lowpass');
        return now + 0.26;
      case 'placeError':
        this.tone(destination, now, 145, 0.22, 0.2, 'square', 0.02);
        this.tone(destination, now + 0.1, 120, 0.24, 0.18, 'square', 0.02);
        return now + 0.4;
      case 'reap':
        this.noise(destination, now, 0.16, 0.3, 4200, 1.4, 'bandpass');
        this.noise(destination, now + 0.05, 0.12, 0.18, 2400, 1, 'bandpass');
        return now + 0.25;
      case 'pick':
        this.noise(destination, now, 0.07, 0.2, 2800, 1.2, 'bandpass');
        this.tone(destination, now + 0.02, 520, 0.05, 0.05, 'sine', 0.01);
        return now + 0.12;
      case 'timber':
        for (let i = 0; i < 5; i++) this.noise(destination, now + i * i * 0.045, 0.06, 0.5, 700 + i * 160, 2.5, 'bandpass');
        this.noise(destination, now + 0.75, 0.6, 0.55, 900, 0.5, 'lowpass');
        this.tone(destination, now + 0.95, 62, 0.4, 0.5, 'sine', 0.02);
        return now + 1.6;
      case 'ram':
        this.tone(destination, now, 58, 0.45, 0.8, 'sine', 0.01);
        this.noise(destination, now, 0.2, 0.8, 520, 0.8, 'lowpass');
        this.noise(destination, now + 0.05, 0.25, 0.3, 1700, 1.2, 'bandpass');
        return now + 0.6;
      case 'collapse':
        this.noise(destination, now, 1.7, 0.9, 420, 0.5, 'lowpass');
        for (let i = 0; i < 9; i++) this.noise(destination, now + 0.08 + i * 0.13 + (i % 3) * 0.04, 0.12, 0.5 - i * 0.04, 600 + ((i * 377) % 900), 1.5, 'bandpass');
        this.tone(destination, now + 0.15, 48, 1.1, 0.6, 'sine', 0.03);
        return now + 2;
      case 'arrowHit':
        this.noise(destination, now, 0.05, 0.5, 1500, 1.5, 'bandpass');
        this.tone(destination, now, 210, 0.07, 0.18, 'triangle', 0.005);
        return now + 0.12;
      case 'death':
        this.noise(destination, now + 0.1, 0.16, 0.35, 380, 0.8, 'lowpass');
        this.tone(destination, now + 0.1, 85, 0.16, 0.3, 'sine', 0.01);
        return now + 0.35;
      case 'horse':
        for (let i = 0; i < 4; i++) this.noise(destination, now + i * 0.09, 0.05, 0.3, 500, 1.2, 'lowpass');
        return now + 0.45;
      case 'coin':
        this.tone(destination, now, 2100, 0.12, 0.1, 'sine', 0.004);
        this.tone(destination, now + 0.05, 2800, 0.16, 0.08, 'sine', 0.004);
        return now + 0.3;
      case 'bell':
        for (let i = 0; i < 2; i++)
          for (const [ratio, level] of [[1, 0.22], [2.01, 0.1], [2.76, 0.07], [5.4, 0.03]] as const) this.tone(destination, now + i * 0.42, 392 * ratio, 1.1 / ratio ** 0.4, level, 'sine', 0.004);
        return now + 1.7;
      case 'power':
        this.noise(destination, now, 0.7, 0.35, 700, 0.7, 'bandpass');
        [196, 293.66, 392, 587.33].forEach((f, i) => this.tone(destination, now + i * 0.05, f, 0.9, 0.12, i ? 'triangle' : 'sawtooth', 0.02));
        return now + 1.2;
      case 'achievement':
        [587.33, 880, 1174.66].forEach((f, i) => this.tone(destination, now + i * 0.09, f, 0.5, 0.12, 'triangle', 0.01));
        return now + 0.9;
      default:
        this.tone(destination, now, 440, 0.08, 0.08, 'sine', 0.01);
        return now + 0.12;
    }
  }

  private tone(
    destination: AudioNode,
    start: number,
    frequency: number,
    duration: number,
    gainValue: number,
    type: OscillatorType,
    attack = 0.01,
  ): void {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, start);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, frequency * 0.985), start + duration);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, gainValue), start + Math.min(attack, duration * 0.3));
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain);
    gain.connect(destination);
    osc.start(start);
    osc.stop(start + duration + 0.03);
    osc.onended = () => {
      try {
        gain.disconnect();
      } catch {
        // Ignore.
      }
    };
  }

  private noise(
    destination: AudioNode,
    start: number,
    duration: number,
    gainValue: number,
    frequency: number,
    q: number,
    type: BiquadFilterType,
  ): void {
    if (!this.ctx || !this.noiseBuffer) return;
    const source = this.ctx.createBufferSource();
    source.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = frequency;
    filter.Q.value = q;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(Math.max(0.0002, gainValue), start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(destination);
    source.start(start);
    source.stop(start + duration);
  }

  private createNoiseBuffer(): AudioBuffer | null {
    if (!this.ctx) return null;
    const length = this.ctx.sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  /** Wind, rising and falling. */
  /** Rain is heard, snow muffles the wind. */
  setWeather(weather: Weather): void {
    this.weather = weather;
    if (this.ctx && this.rain) this.rain.gain.setTargetAtTime(weather === 'rain' ? 0.075 : 0, this.ctx.currentTime, 0.8);
  }

  private startAmbience(): void {
    const { ctx } = this;
    if (!ctx || !this.noiseBuffer) return;
    const source = ctx.createBufferSource();
    source.buffer = this.noiseBuffer;
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 380;
    const gain = ctx.createGain();
    gain.gain.value = 0.035;
    source.connect(filter).connect(gain).connect(this.master!);
    source.start();
    const gust = ctx.createOscillator();
    const depth = ctx.createGain();
    gust.frequency.value = 0.07;
    depth.gain.value = 90;
    gust.connect(depth).connect(filter.frequency);
    gust.start();
    const drops = ctx.createBiquadFilter();
    drops.type = 'highpass';
    drops.frequency.value = 1500;
    this.rain = ctx.createGain();
    this.rain.gain.value = 0;
    source.connect(drops).connect(this.rain).connect(this.master!);
    this.setWeather(this.weather);
  }
}
