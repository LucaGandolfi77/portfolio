/**
 * Procedural Web Audio Synthesizer & Haptics Engine
 * Zero external audio files required — works 100% offline with instant boot.
 * - Reactive jet turbine & afterburner roar (pitch/filter modulated by throttle)
 * - Classic Sidewinder IR missile lock-on growl (low buzz -> high steady lock tone)
 * - Proximity-modulated RWR incoming missile alarm
 * - Rotary cannon bursts, missile whoosh, flare pop, repair chime, explosions
 * - Safe navigator.vibrate haptic feedback patterns
 */
export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  // Continuous jet engine nodes
  private engineOsc: OscillatorNode | null = null;
  private engineOscGain: GainNode | null = null;
  private engineNoiseGain: GainNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;

  // Continuous IR missile seeker tone nodes
  private lockOsc: OscillatorNode | null = null;
  private lockGain: GainNode | null = null;

  // Timers for discrete pulsing alarms
  private rwrTimer = 0;
  private muted = false;
  private initialized = false;

  public unlock(): void {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    // Play a 1-sample silent buffer immediately to unlock iOS Safari Web Audio!
    try {
      const silent = this.ctx.createBuffer(1, 1, 22050);
      const src = this.ctx.createBufferSource();
      src.buffer = silent;
      src.connect(this.ctx.destination);
      src.start(0);
    } catch {
      // Ignore
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }

    // Auto-resume on iOS when returning from Control Center / app switcher
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
    });

    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : 0.45;
    this.masterGain.connect(this.ctx.destination);

    // Pre-generate 2 seconds of reusable white/pink noise buffer
    const sampleRate = this.ctx.sampleRate;
    this.noiseBuffer = this.ctx.createBuffer(1, sampleRate * 2, sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    let b0 = 0;
    for (let i = 0; i < data.length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.96 * b0 + white * 0.04;
      data[i] = (b0 * 2.2 + white * 0.35) * 0.65;
    }

    // 1. Jet engine noise roar
    const noiseSrc = this.ctx.createBufferSource();
    noiseSrc.buffer = this.noiseBuffer;
    noiseSrc.loop = true;

    this.engineFilter = this.ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 340;
    this.engineFilter.Q.value = 1.4;

    this.engineNoiseGain = this.ctx.createGain();
    this.engineNoiseGain.gain.value = 0.0;

    noiseSrc.connect(this.engineFilter);
    this.engineFilter.connect(this.engineNoiseGain);
    this.engineNoiseGain.connect(this.masterGain);
    noiseSrc.start();

    // 2. Jet turbine whine oscillator
    this.engineOsc = this.ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineOsc.frequency.value = 95;
    const oscFilter = this.ctx.createBiquadFilter();
    oscFilter.type = 'bandpass';
    oscFilter.frequency.value = 420;
    this.engineOscGain = this.ctx.createGain();
    this.engineOscGain.gain.value = 0.0;
    this.engineOsc.connect(oscFilter);
    oscFilter.connect(this.engineOscGain);
    this.engineOscGain.connect(this.masterGain);
    this.engineOsc.start();

    // 3. IR Seeker Lock-On tone (low growl when tracking, high crisp tone at lock)
    this.lockOsc = this.ctx.createOscillator();
    this.lockOsc.type = 'sawtooth';
    this.lockOsc.frequency.value = 230;
    const lockFilter = this.ctx.createBiquadFilter();
    lockFilter.type = 'bandpass';
    lockFilter.frequency.value = 1100;
    lockFilter.Q.value = 2.0;
    this.lockGain = this.ctx.createGain();
    this.lockGain.gain.value = 0.0;
    this.lockOsc.connect(lockFilter);
    lockFilter.connect(this.lockGain);
    this.lockGain.connect(this.masterGain);
    this.lockOsc.start();

    this.initialized = true;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.45, this.ctx.currentTime, 0.04);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  /** Continuously modulates jet/prop/heli/airship/rocket engine, IR lock tone, and proximity RWR warning */
  public updateContinuous(
    dt: number,
    playing: boolean,
    throttle: number,
    afterburner: boolean,
    lockProgress: number,
    incomingMissileDist: number | null,
    propulsion: 'jet' | 'prop' | 'pusher_drone' | 'heli' | 'airship' | 'rocket' = 'jet'
  ): void {
    if (!this.initialized || !this.ctx || !this.engineFilter || !this.engineNoiseGain || !this.engineOsc || !this.engineOscGain || !this.lockOsc || !this.lockGain) {
      return;
    }

    const now = this.ctx.currentTime;
    if (!playing) {
      this.engineNoiseGain.gain.setTargetAtTime(0, now, 0.08);
      this.engineOscGain.gain.setTargetAtTime(0, now, 0.08);
      this.lockGain.gain.setTargetAtTime(0, now, 0.04);
      return;
    }

    // Distinct acoustic signature per propulsion class (Jet, WWII Prop, Drone, Heli Rotor, Airship, Space Shuttle Rocket!)
    const isProp = propulsion === 'prop';
    const isDrone = propulsion === 'pusher_drone';
    const isHeli = propulsion === 'heli';
    const isAirship = propulsion === 'airship';
    const isRocket = propulsion === 'rocket';

    let targetCutoff = afterburner ? 1350 : 280 + throttle * 520;
    let targetNoiseVol = afterburner ? 0.38 : 0.12 + throttle * 0.14;
    let targetPitch = afterburner ? 165 : 85 + throttle * 58;
    let targetOscVol = afterburner ? 0.095 : 0.045 + throttle * 0.03;

    if (isProp) {
      targetCutoff = afterburner ? 620 : 210 + throttle * 260;
      targetNoiseVol = afterburner ? 0.22 : 0.09 + throttle * 0.10;
      targetPitch = afterburner ? 92 : 48 + throttle * 34;
      targetOscVol = afterburner ? 0.14 : 0.08 + throttle * 0.04;
    } else if (isDrone) {
      targetCutoff = afterburner ? 540 : 240 + throttle * 220;
      targetNoiseVol = 0.06 + throttle * 0.07;
      targetPitch = afterburner ? 142 : 95 + throttle * 36;
      targetOscVol = 0.055 + throttle * 0.03;
    } else if (isHeli) {
      // Rhythmic helicopter rotor thump!
      const chop = 0.5 + 0.5 * Math.sin(now * (afterburner ? 52 : 36));
      targetCutoff = 260 + chop * 260;
      targetNoiseVol = 0.14 + chop * 0.14;
      targetPitch = 36 + throttle * 16;
      targetOscVol = 0.11 + chop * 0.06;
    } else if (isAirship) {
      targetCutoff = 190 + throttle * 140;
      targetNoiseVol = 0.06 + throttle * 0.05;
      targetPitch = 42 + throttle * 18;
      targetOscVol = 0.07 + throttle * 0.03;
    } else if (isRocket) {
      targetCutoff = afterburner ? 1800 : 480 + throttle * 650;
      targetNoiseVol = afterburner ? 0.48 : 0.18 + throttle * 0.18;
      targetPitch = afterburner ? 130 : 72 + throttle * 44;
      targetOscVol = afterburner ? 0.12 : 0.06 + throttle * 0.04;
    }

    this.engineFilter.frequency.setTargetAtTime(targetCutoff, now, 0.08);
    this.engineNoiseGain.gain.setTargetAtTime(targetNoiseVol, now, 0.08);
    this.engineOsc.frequency.setTargetAtTime(targetPitch, now, 0.08);
    this.engineOscGain.gain.setTargetAtTime(targetOscVol, now, 0.08);

    // IR Missile Lock tone (gritty low growl while acquiring -> high steady lock tone)
    if (lockProgress >= 0.99) {
      this.lockOsc.frequency.setTargetAtTime(1180, now, 0.02);
      this.lockGain.gain.setTargetAtTime(0.085, now, 0.03);
    } else if (lockProgress > 0.06) {
      const freq = 220 + lockProgress * 260;
      this.lockOsc.frequency.setTargetAtTime(freq, now, 0.03);
      this.lockGain.gain.setTargetAtTime(0.055, now, 0.03);
    } else {
      this.lockGain.gain.setTargetAtTime(0, now, 0.04);
    }

    // RWR Incoming Missile Beep Alarm (faster beep cadence as missile gets closer!)
    if (incomingMissileDist !== null) {
      const interval = Math.max(0.1, Math.min(0.42, incomingMissileDist / 1900));
      this.rwrTimer -= dt;
      if (this.rwrTimer <= 0) {
        this.rwrTimer = interval;
        this.playRwrBeep(incomingMissileDist < 380);
      }
    } else {
      this.rwrTimer = 0;
    }
  }

  private playRwrBeep(critical: boolean): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(critical ? 1560 : 1220, now);
    osc.frequency.setValueAtTime(critical ? 1120 : 940, now + 0.04);

    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  public playCannonShot(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;

    // Metallic rotary thump
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(175 + Math.random() * 25, now);
    osc.frequency.exponentialRampToValueAtTime(58, now + 0.055);
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.065);

    // High muzzle snap
    const n = this.ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 1800;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.14, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    n.connect(f);
    f.connect(ng);
    ng.connect(this.masterGain);
    n.start(now, Math.random() * 1.2, 0.05);
  }

  public playMissileLaunch(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;
    const n = this.ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(950, now);
    f.frequency.exponentialRampToValueAtTime(2400, now + 0.14);
    f.frequency.exponentialRampToValueAtTime(320, now + 0.52);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.32, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.55);

    n.connect(f);
    f.connect(g);
    g.connect(this.masterGain);
    n.start(now, 0, 0.56);
    this.vibrate([32]);
  }

  public playFlarePop(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;
    for (let i = 0; i < 3; i++) {
      const t = now + i * 0.055;
      const n = this.ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const f = this.ctx.createBiquadFilter();
      f.type = 'highpass';
      f.frequency.value = 1600;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.22, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
      n.connect(f);
      f.connect(g);
      g.connect(this.masterGain);
      n.start(t, Math.random(), 0.07);
    }
    this.vibrate([18, 22, 18]);
  }

  public playExplosion(distance: number): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const atten = Math.max(0.08, 1 - distance / 1400);
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const og = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(92, now);
    osc.frequency.exponentialRampToValueAtTime(24, now + 0.45);
    og.gain.setValueAtTime(0.45 * atten, now);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
    osc.connect(og);
    og.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.5);

    const n = this.ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(750, now);
    f.frequency.exponentialRampToValueAtTime(140, now + 0.65);
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.38 * atten, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.68);
    n.connect(f);
    f.connect(ng);
    ng.connect(this.masterGain);
    n.start(now, 0, 0.7);
  }

  public playHitMarker(killed = false): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(killed ? 980 : 1480, now);
    osc.frequency.exponentialRampToValueAtTime(killed ? 1560 : 880, now + (killed ? 0.14 : 0.045));
    g.gain.setValueAtTime(killed ? 0.22 : 0.12, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + (killed ? 0.16 : 0.05));
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.17);
    if (killed) this.vibrate([28, 30, 52]);
  }

  public playRepairChime(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      if (!this.ctx || !this.masterGain) return;
      const t = now + i * 0.06;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      g.gain.setValueAtTime(0.14, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.24);
    });
    this.vibrate([25, 25, 25]);
  }

  public vibrate(pattern: number | number[]): void {
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(pattern);
      }
    } catch {
      // Silently ignore on iOS Safari or restricted contexts
    }
  }
}
