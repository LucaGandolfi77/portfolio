import type { SfxName } from '../core/types';

interface Voice {
  gain: GainNode;
  stopAt: number;
}

const RATE_LIMITS: Partial<Record<SfxName, number>> = {
  chop: 0.09,
  mine: 0.095,
  hammer: 0.1,
  buildDone: 0.25,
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
  private compressor: DynamicsCompressorNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private enabled = true;
  private volume = 0.75;
  private lastPlayed = new Map<SfxName, number>();
  private lastGlobalAt = 0;
  private globalBurst = 0;
  private voices: Voice[] = [];
  private listenerX = 32;
  private listenerZ = 32;
  private ambienceStarted = false;
  private ambienceGain: GainNode | null = null;

  get available(): boolean {
    return typeof window !== 'undefined' && ('AudioContext' in window || 'webkitAudioContext' in window);
  }

  async unlock(): Promise<void> {
    if (!this.available) return;
    if (!this.ctx) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.enabled ? this.volume : 0;
      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -18;
      this.compressor.knee.value = 18;
      this.compressor.ratio.value = 5;
      this.compressor.attack.value = 0.004;
      this.compressor.release.value = 0.22;
      this.master.connect(this.compressor);
      this.compressor.connect(this.ctx.destination);
      this.noiseBuffer = this.createNoiseBuffer();
      this.startAmbience();
    }
    if (this.ctx.state === 'suspended') await this.ctx.resume();
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(enabled ? this.volume : 0, this.ctx.currentTime, 0.04);
    }
    if (this.ambienceGain && this.ctx) {
      this.ambienceGain.gain.setTargetAtTime(enabled ? 0.04 : 0, this.ctx.currentTime, 0.2);
    }
  }

  setVolume(volume: number): void {
    this.volume = Math.max(0, Math.min(1, volume));
    if (this.master && this.ctx && this.enabled) {
      this.master.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.04);
    }
  }

  setListener(x: number, z: number): void {
    this.listenerX = x;
    this.listenerZ = z;
  }

  play(name: SfxName, options: { x?: number; z?: number; volume?: number } = {}): void {
    if (!this.ctx || !this.master || !this.enabled) return;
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
    const pan = 0;
    void pan;
  }

  private createNoiseBuffer(): AudioBuffer | null {
    if (!this.ctx) return null;
    const length = this.ctx.sampleRate;
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  private startAmbience(): void {
    if (!this.ctx || !this.master || this.ambienceStarted || !this.noiseBuffer) return;
    this.ambienceStarted = true;
    const source = this.ctx.createBufferSource();
    source.buffer = this.noiseBuffer;
    source.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 380;
    filter.Q.value = 0.5;
    const gain = this.ctx.createGain();
    gain.gain.value = this.enabled ? 0.04 : 0;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    source.start();
    this.ambienceGain = gain;
    // A very quiet wind gust LFO.
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.frequency.value = 0.07;
    lfoGain.gain.value = 90;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    lfo.start();
  }
}
