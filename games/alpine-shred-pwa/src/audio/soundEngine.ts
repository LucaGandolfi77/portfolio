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

  // Procedural alpine soundtrack layer (pad + plucks + bass)
  private musicGain: GainNode | null = null;
  private musicFilter: BiquadFilterNode | null = null;
  private musicNextTime = 0;
  private musicStep = 0;
  private musicActive = false;
  private musicSpeedNorm = 0;
  private musicBoosting = false;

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

    this.initMusic();
    this.unlocked = true;
  }

  /** Soft alpine soundtrack: warm pad, bell plucks and a subtle bass pulse. */
  private initMusic(): void {
    if (!this.ctx || !this.masterGain) return;
    this.musicFilter = this.ctx.createBiquadFilter();
    this.musicFilter.type = 'lowpass';
    this.musicFilter.frequency.value = 1100;
    this.musicFilter.Q.value = 0.4;
    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.value = 0.85;
    this.musicGain.connect(this.musicFilter).connect(this.masterGain);
    this.musicNextTime = this.ctx.currentTime + 0.12;
    window.setInterval(() => this.pumpMusic(), 90);
  }

  private pumpMusic(): void {
    const ctx = this.ctx;
    if (!ctx || !this.musicGain || ctx.state !== 'running') return;
    const horizon = ctx.currentTime + 0.28;
    if (this.musicNextTime < ctx.currentTime - 0.5) this.musicNextTime = ctx.currentTime + 0.06;
    while (this.musicNextTime < horizon) {
      this.scheduleMusicStep(this.musicStep, this.musicNextTime);
      this.musicNextTime += 0.15;
      this.musicStep = (this.musicStep + 1) % 64;
    }
  }

  private scheduleMusicStep(step: number, time: number): void {
    const ctx = this.ctx;
    const out = this.musicGain;
    if (!ctx || !out) return;
    // Four-bar progression: Am7 · Fmaj7 · Cmaj7 · G6
    const chords: number[][] = [
      [220.0, 261.63, 329.63, 392.0],
      [174.61, 220.0, 261.63, 329.63],
      [261.63, 329.63, 392.0, 493.88],
      [196.0, 246.94, 293.66, 329.63]
    ];
    const chord = chords[Math.floor(step / 16) % chords.length]!;
    const inBar = step % 16;
    const intensity = this.musicActive ? 0.65 + this.musicSpeedNorm * 0.35 + (this.musicBoosting ? 0.25 : 0) : 0.45;

    // Warm pad at each bar start
    if (inBar === 0) {
      for (const freq of chord) this.musicPad(freq, time, 2.45, 0.022);
    }
    // Bass pulse on beats 1 and 3
    if (inBar === 0 || inBar === 8) {
      this.musicBass(chord[0]! * 0.5, time, 0.52, 0.075 * intensity);
    }
    // Bell/pluck arpeggio: sparser in the menu, denser at speed
    const pattern = this.musicActive
      ? [0, 2, 4, 6, 7, 8, 10, 12, 14]
      : [0, 4, 8, 12];
    if (pattern.includes(inBar) && (this.musicActive || inBar % 4 === 0)) {
      const idx = (inBar / 2 + Math.floor(step / 16)) % chord.length;
      const octave = inBar % 8 === 0 ? 2 : 2;
      const freq = chord[Math.floor(idx)]! * octave;
      this.musicPluck(freq, time, 0.052 * intensity);
      if (this.musicActive && inBar % 8 === 4) {
        this.musicPluck(chord[(Math.floor(idx) + 2) % chord.length]! * 2, time + 0.075, 0.032 * intensity);
      }
    }
  }

  private musicPad(freq: number, time: number, dur: number, gain: number): void {
    const ctx = this.ctx;
    const out = this.musicGain;
    if (!ctx || !out) return;
    for (const [detune, wave] of [[-5, 'triangle'], [5, 'sine']] as const) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = wave;
      osc.frequency.setValueAtTime(freq, time);
      osc.detune.setValueAtTime(detune, time);
      g.gain.setValueAtTime(0, time);
      g.gain.linearRampToValueAtTime(gain, time + 0.35);
      g.gain.exponentialRampToValueAtTime(0.0008, time + dur);
      osc.connect(g).connect(out);
      osc.start(time);
      osc.stop(time + dur + 0.05);
    }
  }

  private musicPluck(freq: number, time: number, gain: number): void {
    const ctx = this.ctx;
    const out = this.musicGain;
    if (!ctx || !out) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, time);
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(gain, time + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0006, time + 0.42);
    osc.connect(g).connect(out);
    osc.start(time);
    osc.stop(time + 0.45);
  }

  private musicBass(freq: number, time: number, dur: number, gain: number): void {
    const ctx = this.ctx;
    const out = this.musicGain;
    if (!ctx || !out) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, time);
    g.gain.setValueAtTime(0, time);
    g.gain.linearRampToValueAtTime(gain, time + 0.05);
    g.gain.exponentialRampToValueAtTime(0.0006, time + dur);
    osc.connect(g).connect(out);
    osc.start(time);
    osc.stop(time + dur + 0.05);
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.72, this.ctx.currentTime, 0.04);
    }
  }

  public updateContinuous(snap: RiderSnapshot, active: boolean): void {
    this.musicActive = active && snap.state !== 'finished';
    this.musicSpeedNorm = Math.max(0, Math.min(1, snap.speed / 36));
    this.musicBoosting = snap.boosting;
    if (this.ctx && this.musicFilter && this.musicGain) {
      const targetCutoff = this.musicActive
        ? 950 + this.musicSpeedNorm * 1500 + (snap.boosting ? 1600 : 0)
        : 780;
      this.musicFilter.frequency.setTargetAtTime(this.muted ? 780 : targetCutoff, this.ctx.currentTime, 0.18);
      this.musicGain.gain.setTargetAtTime(this.musicActive ? 0.95 : 0.8, this.ctx.currentTime, 0.2);
    }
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
