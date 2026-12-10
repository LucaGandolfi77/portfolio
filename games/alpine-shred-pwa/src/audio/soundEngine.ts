import { RiderSnapshot } from '../types';

/**
 * Procedural Web Audio API Alpine Soundscape & Haptics Controller.
 * Zero external audio downloads — 100% real-time synthesized for offline PWA instant start.
 */
export class AlpineAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  // Continuous loop nodes
  private carveGain: GainNode | null = null;
  private carveFilter: BiquadFilterNode | null = null;

  private windGain: GainNode | null = null;
  private windFilter: BiquadFilterNode | null = null;

  private grindGain: GainNode | null = null;
  private grindOsc: OscillatorNode | null = null;
  private grindFilter: BiquadFilterNode | null = null;

  public muted = false;
  private unlocked = false;
  private lastRumbleAt = 0;

  public unlock(): void {
    if (this.unlocked) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : 0.72;
    this.masterGain.connect(this.ctx.destination);

    // Pre-generate 2-second white noise buffer
    const sampleRate = this.ctx.sampleRate;
    const len = sampleRate * 2;
    this.noiseBuffer = this.ctx.createBuffer(1, len, sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    // 1. Snow Carving Band-Pass Noise
    const carveSrc = this.ctx.createBufferSource();
    carveSrc.buffer = this.noiseBuffer;
    carveSrc.loop = true;
    this.carveFilter = this.ctx.createBiquadFilter();
    this.carveFilter.type = 'bandpass';
    this.carveFilter.frequency.value = 950;
    this.carveFilter.Q.value = 1.1;
    this.carveGain = this.ctx.createGain();
    this.carveGain.gain.value = 0;
    carveSrc.connect(this.carveFilter).connect(this.carveGain).connect(this.masterGain);
    carveSrc.start();

    // 2. Alpine Wind Rush
    const windSrc = this.ctx.createBufferSource();
    windSrc.buffer = this.noiseBuffer;
    windSrc.loop = true;
    this.windFilter = this.ctx.createBiquadFilter();
    this.windFilter.type = 'bandpass';
    this.windFilter.frequency.value = 260;
    this.windFilter.Q.value = 0.65;
    this.windGain = this.ctx.createGain();
    this.windGain.gain.value = 0;
    windSrc.connect(this.windFilter).connect(this.windGain).connect(this.masterGain);
    windSrc.start();

    // 3. Resonant Metal Rail Grind Hum
    this.grindOsc = this.ctx.createOscillator();
    this.grindOsc.type = 'sawtooth';
    this.grindOsc.frequency.value = 185;
    const grindNoise = this.ctx.createBufferSource();
    grindNoise.buffer = this.noiseBuffer;
    grindNoise.loop = true;
    this.grindFilter = this.ctx.createBiquadFilter();
    this.grindFilter.type = 'bandpass';
    this.grindFilter.frequency.value = 1480;
    this.grindFilter.Q.value = 6.5;
    this.grindGain = this.ctx.createGain();
    this.grindGain.gain.value = 0;
    this.grindOsc.connect(this.grindFilter);
    grindNoise.connect(this.grindFilter);
    this.grindFilter.connect(this.grindGain).connect(this.masterGain);
    this.grindOsc.start();
    grindNoise.start();

    this.unlocked = true;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.72, this.ctx.currentTime, 0.04);
    }
  }

  public updateContinuous(snap: RiderSnapshot, active: boolean): void {
    if (!this.ctx || !this.carveGain || !this.carveFilter || !this.windGain || !this.windFilter || !this.grindGain) {
      return;
    }
    const now = this.ctx.currentTime;
    if (!active || this.muted || snap.state === 'finished') {
      this.carveGain.gain.setTargetAtTime(0, now, 0.08);
      this.windGain.gain.setTargetAtTime(0, now, 0.1);
      this.grindGain.gain.setTargetAtTime(0, now, 0.05);
      return;
    }

    const speedNorm = Math.max(0, Math.min(1.2, snap.speed / 35));

    // Snow carving sound scales with speed + edge-carve angle
    if (snap.state === 'grounded') {
      const carveVol = (0.045 + snap.edgeIntensity * 0.24) * Math.min(1, speedNorm);
      const carveFreq = 580 + snap.edgeIntensity * 1450 + speedNorm * 420;
      this.carveGain.gain.setTargetAtTime(carveVol, now, 0.045);
      this.carveFilter.frequency.setTargetAtTime(carveFreq, now, 0.05);

      // Subtle tactile rumble during aggressive carving
      if (snap.edgeIntensity > 0.72) {
        this.vibrateThrottled(12, 130);
      }
    } else {
      this.carveGain.gain.setTargetAtTime(0, now, 0.04);
    }

    // Wind rush increases with airspeed, extra swell when airborne or boosting
    const airBoost = snap.state === 'airborne' ? 0.07 : 0;
    const turboBoost = snap.boosting ? 0.08 : 0;
    const windVol = Math.min(0.28, speedNorm * 0.14 + airBoost + turboBoost);
    const windFreq = 220 + speedNorm * 580 + (snap.state === 'airborne' ? 180 : 0);
    this.windGain.gain.setTargetAtTime(windVol, now, 0.06);
    this.windFilter.frequency.setTargetAtTime(windFreq, now, 0.07);

    // Metallic resonant rail hum while grinding
    if (snap.state === 'grinding') {
      this.grindGain.gain.setTargetAtTime(0.16, now, 0.025);
      if (this.grindOsc) {
        this.grindOsc.frequency.setTargetAtTime(160 + snap.speed * 4.5, now, 0.04);
      }
      this.vibrateThrottled(16, 110);
    } else {
      this.grindGain.gain.setTargetAtTime(0, now, 0.035);
    }
  }

  public playOlliePop(power: number, isKicker: boolean): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(isKicker ? 170 : 130, now);
    osc.frequency.exponentialRampToValueAtTime(isKicker ? 520 : 320 + power * 140, now + 0.16);
    g.gain.setValueAtTime(0.2, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
    osc.connect(g).connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.2);
    this.vibrate(14);
  }

  public playSpinWhoosh(intensity: number): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = 2.4;
    f.frequency.setValueAtTime(360, now);
    f.frequency.exponentialRampToValueAtTime(1450 + intensity * 600, now + 0.11);
    f.frequency.exponentialRampToValueAtTime(420, now + 0.24);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.14 * Math.max(0.4, intensity), now + 0.08);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    src.connect(f).connect(g).connect(this.masterGain);
    src.start(now);
    src.stop(now + 0.26);
  }

  public playRailClank(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const freqs = [620, 1185, 1940];
    for (const freq of freqs) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.72, now + 0.12);
      g.gain.setValueAtTime(0.08, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      osc.connect(g).connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.15);
    }
    this.vibrate(20);
  }

  public playComboChime(multiplier: number): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    // Ascending alpine pentatonic scale
    const scale = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51, 1567.98];
    const freq = scale[Math.min(scale.length - 1, Math.max(0, multiplier - 1))]!;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.015, now + 0.18);
    g.gain.setValueAtTime(0.16, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(g).connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.29);
  }

  public playStompLanding(bankedPoints: number): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;
    // Crisp snow compression thump
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 520;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    src.connect(lp).connect(g).connect(this.masterGain);
    src.start(now);
    src.stop(now + 0.16);

    // Triumphant harmonic chord when banking a trick combo
    if (bankedPoints > 0) {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((n, idx) => {
        if (!this.ctx || !this.masterGain) return;
        const osc = this.ctx.createOscillator();
        const ng = this.ctx.createGain();
        osc.type = 'triangle';
        const t0 = now + idx * 0.032;
        osc.frequency.setValueAtTime(n, t0);
        ng.gain.setValueAtTime(0.12, t0);
        ng.gain.exponentialRampToValueAtTime(0.001, t0 + 0.34);
        osc.connect(ng).connect(this.masterGain);
        osc.start(t0);
        osc.stop(t0 + 0.36);
      });
    }
    this.vibrate(24);
  }

  public playWipeout(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;
    // Muffled low-end snow thud + pitch drop
    const osc = this.ctx.createOscillator();
    const og = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(125, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.28);
    og.gain.setValueAtTime(0.35, now);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
    osc.connect(og).connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.34);

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 340;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.32, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    src.connect(lp).connect(ng).connect(this.masterGain);
    src.start(now);
    src.stop(now + 0.38);

    this.vibrate([55, 35, 85]);
  }

  public playBoost(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(180, now);
    osc.frequency.exponentialRampToValueAtTime(640, now + 0.25);
    g.gain.setValueAtTime(0.12, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    osc.connect(g).connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.32);
    this.vibrate([18, 20, 28]);
  }

  private vibrate(pattern: number | number[]): void {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(pattern);
      } catch {
        // Ignore browsers blocking vibration without gesture
      }
    }
  }

  private vibrateThrottled(ms: number, cooldownMs: number): void {
    const now = performance.now();
    if (now - this.lastRumbleAt < cooldownMs) return;
    this.lastRumbleAt = now;
    this.vibrate(ms);
  }
}
