// Synthesised, spatialised sound (Web Audio) and haptics. No audio files.
export type SoundKind = 'cannon' | 'launch' | 'explosion' | 'hit' | 'splash' | 'flares' | 'ciws' | 'rock';

export class Sound {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private noise!: AudioBuffer;
  private engine: { osc: OscillatorNode; gain: GainNode; filter: BiquadFilterNode } | null = null;
  private lastAt = new Map<SoundKind, number>();
  private lx = 0;
  private lz = 0;
  enabled = true;
  haptics = true;
  /** Count of sounds actually started, handy for tests. */
  played = 0;

  /** Must be called from a user gesture the first time. */
  unlock(): void {
    if (!this.ctx) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      this.ctx = new Ctor();
      const limiter = this.ctx.createDynamicsCompressor();
      limiter.connect(this.ctx.destination);
      this.master = this.ctx.createGain();
      this.master.gain.value = this.enabled ? 0.8 : 0;
      this.master.connect(limiter);
      this.noise = this.ctx.createBuffer(1, this.ctx.sampleRate * 2, this.ctx.sampleRate);
      const data = this.noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  setEnabled(on: boolean): void {
    this.enabled = on;
    if (this.ctx) this.master.gain.value = on ? 0.8 : 0;
  }

  suspend(): void { void this.ctx?.suspend(); }
  resume(): void { void this.ctx?.resume(); }

  /** The ears sit at the camera and face the way it looks. */
  listen(x: number, y: number, z: number, yaw: number): void {
    const ctx = this.ctx;
    if (!ctx) return;
    this.lx = x;
    this.lz = z;
    const l = ctx.listener;
    if (l.positionX) {
      l.positionX.value = x; l.positionY.value = y; l.positionZ.value = z;
      l.forwardX.value = Math.sin(yaw); l.forwardY.value = 0; l.forwardZ.value = Math.cos(yaw);
      l.upX.value = 0; l.upY.value = 1; l.upZ.value = 0;
    } else {
      l.setPosition(x, y, z);
      l.setOrientation(Math.sin(yaw), 0, Math.cos(yaw), 0, 1, 0);
    }
  }

  private panner(x: number, y: number, z: number): PannerNode {
    const p = this.ctx!.createPanner();
    p.panningModel = 'equalpower';
    p.distanceModel = 'inverse';
    p.refDistance = 70;
    p.rolloffFactor = 1.1;
    p.positionX.value = x;
    p.positionY.value = y;
    p.positionZ.value = z;
    p.connect(this.master);
    return p;
  }

  private burst(out: AudioNode, at: number, length: number, from: number, to: number, volume: number, type: BiquadFilterType = 'lowpass'): void {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(from, at);
    filter.frequency.exponentialRampToValueAtTime(to, at + length);
    const g = ctx.createGain();
    g.gain.setValueAtTime(volume, at);
    g.gain.exponentialRampToValueAtTime(0.001, at + length);
    src.connect(filter).connect(g).connect(out);
    src.start(at, Math.random());
    src.stop(at + length);
  }

  private tone(out: AudioNode, at: number, length: number, from: number, to: number, volume: number, type: OscillatorType = 'sine'): void {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(from, at);
    osc.frequency.exponentialRampToValueAtTime(to, at + length);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, at);
    g.gain.exponentialRampToValueAtTime(volume, at + 0.008);
    g.gain.exponentialRampToValueAtTime(0.001, at + length);
    osc.connect(g).connect(out);
    osc.start(at);
    osc.stop(at + length + 0.02);
  }

  play(kind: SoundKind, x: number, y: number, z: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.enabled || ctx.state !== 'running') return;
    const t = ctx.currentTime;
    if (t - (this.lastAt.get(kind) ?? -1) < 0.05) return; // avoid stacking
    if (Math.hypot(x - this.lx, z - this.lz) > 700) return;
    this.lastAt.set(kind, t);
    this.played++;
    const out = this.panner(x, y, z);
    switch (kind) {
      case 'cannon':
        this.burst(out, t, 0.45, 1800, 90, 1.1);
        this.tone(out, t, 0.35, 140, 38, 1.0);
        break;
      case 'launch':
        this.burst(out, t, 1.3, 500, 3200, 0.55, 'bandpass');
        this.burst(out, t, 0.9, 900, 120, 0.6);
        break;
      case 'explosion':
        this.burst(out, t, 1.2, 1100, 55, 1.5);
        this.tone(out, t, 0.7, 90, 28, 1.1, 'triangle');
        break;
      case 'hit':
        this.burst(out, t, 0.35, 2600, 200, 0.9);
        this.tone(out, t, 0.25, 320, 80, 0.5, 'square');
        break;
      case 'splash':
        this.burst(out, t, 0.7, 2400, 500, 0.4, 'bandpass');
        break;
      case 'flares':
        for (let i = 0; i < 5; i++) this.burst(out, t + i * 0.07, 0.18, 4200, 1400, 0.4, 'bandpass');
        break;
      case 'ciws':
        for (let i = 0; i < 12; i++) this.burst(out, t + i * 0.028, 0.03, 3000, 900, 0.5);
        break;
      case 'rock':
        this.burst(out, t, 0.5, 700, 90, 0.8);
        break;
    }
    setTimeout(() => out.disconnect(), 1700);
  }

  /** Sonar ping: rises in pitch as the lock closes. */
  sonar(pitch = 1): void {
    if (!this.ctx || !this.enabled || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;
    this.tone(this.master, t, 0.5, 1150 * pitch, 1080 * pitch, 0.12);
    this.tone(this.master, t + 0.13, 0.4, 1150 * pitch, 1100 * pitch, 0.035);
  }

  alarm(): void {
    if (!this.ctx || !this.enabled || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;
    this.tone(this.master, t, 0.14, 880, 880, 0.12, 'square');
    this.tone(this.master, t + 0.18, 0.14, 660, 660, 0.12, 'square');
  }

  /** Low engine rumble that follows the throttle. */
  setEngine(amount: number): void {
    const ctx = this.ctx;
    if (!ctx) return;
    if (!this.engine) {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 140;
      const gain = ctx.createGain();
      gain.gain.value = 0;
      osc.connect(filter).connect(gain).connect(this.master);
      osc.start();
      this.engine = { osc, gain, filter };
    }
    const t = ctx.currentTime;
    this.engine.osc.frequency.setTargetAtTime(34 + amount * 30, t, 0.3);
    this.engine.gain.gain.setTargetAtTime(amount < 0 ? 0 : 0.05 + amount * 0.09, t, 0.3);
  }

  stopEngine(): void {
    this.engine?.gain.gain.setTargetAtTime(0, this.ctx!.currentTime, 0.1);
  }

  buzz(pattern: number | number[]): void {
    if (!this.haptics) return;
    try {
      navigator.vibrate?.(pattern);
    } catch {
      // not supported
    }
  }
}
