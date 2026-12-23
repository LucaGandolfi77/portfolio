/**
 * Tiny synthesized soundscape with Web Audio: wind bed, a warm glass pad,
 * chimes on shake and a soft thunder rumble with lightning. No audio files.
 */
export class GlobeAudio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private started = false;
  private on = false;

  get enabled(): boolean {
    return this.on;
  }

  async setEnabled(on: boolean): Promise<boolean> {
    this.on = on;
    try {
      if (on) {
        if (!this.ctx) {
          const Ctor =
            window.AudioContext ||
            (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
          if (!Ctor) return false;
          this.ctx = new Ctor();
          this.master = this.ctx.createGain();
          this.master.gain.value = 0;
          this.master.connect(this.ctx.destination);
        }
        await this.ctx.resume();
        if (!this.started) this.startAmbience();
        this.master!.gain.setTargetAtTime(0.6, this.ctx.currentTime, 0.25);
        return true;
      }
      if (this.ctx && this.master) {
        this.master.gain.setTargetAtTime(0, this.ctx.currentTime, 0.12);
      }
      return false;
    } catch {
      this.on = false;
      return false;
    }
  }

  private noiseBuffer(seconds: number): AudioBuffer {
    const ctx = this.ctx!;
    const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  private startAmbience(): void {
    const ctx = this.ctx!;
    this.started = true;

    // Wind: filtered noise with a slow breathing LFO.
    const wind = ctx.createBufferSource();
    wind.buffer = this.noiseBuffer(4);
    wind.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'lowpass';
    windFilter.frequency.value = 480;
    windFilter.Q.value = 0.7;
    const windGain = ctx.createGain();
    windGain.gain.value = 0.055;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.11;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.025;
    lfo.connect(lfoGain).connect(windGain.gain);
    wind.connect(windFilter).connect(windGain).connect(this.master!);
    wind.start();
    lfo.start();

    // Warm glass-harmonica pad: a low fifth with slow beating.
    const padGain = ctx.createGain();
    padGain.gain.value = 0.028;
    const padFilter = ctx.createBiquadFilter();
    padFilter.type = 'lowpass';
    padFilter.frequency.value = 700;
    padGain.connect(padFilter).connect(this.master!);
    const freqs = [174.61, 261.63, 349.23];
    freqs.forEach((f, i) => {
      const osc = ctx.createOscillator();
      osc.type = i === 0 ? 'sine' : 'triangle';
      osc.frequency.value = f;
      const g = ctx.createGain();
      g.gain.value = i === 0 ? 0.55 : 0.22;
      const detune = ctx.createOscillator();
      detune.frequency.value = 0.07 + i * 0.02;
      const detuneGain = ctx.createGain();
      detuneGain.gain.value = 2.2 + i;
      detune.connect(detuneGain).connect(osc.detune);
      osc.connect(g).connect(padGain);
      osc.start();
      detune.start();
    });
  }

  /** Shake: tiny glass chimes plus a puff of swirling air. */
  shake(): void {
    if (!this.on || !this.ctx || !this.master) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    const whoosh = ctx.createBufferSource();
    whoosh.buffer = this.noiseBuffer(0.6);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 0.9;
    bp.frequency.setValueAtTime(420, now);
    bp.frequency.exponentialRampToValueAtTime(1500, now + 0.32);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.075, now + 0.08);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.5);
    whoosh.connect(bp).connect(g).connect(this.master);
    whoosh.start(now);
    whoosh.stop(now + 0.55);

    [1318.5, 1760, 2217.5].forEach((f, i) => {
      const t = now + 0.06 + i * 0.055;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = f;
      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, t);
      env.gain.exponentialRampToValueAtTime(0.045, t + 0.01);
      env.gain.exponentialRampToValueAtTime(0.0001, t + 0.7);
      osc.connect(env).connect(this.master!);
      osc.start(t);
      osc.stop(t + 0.75);
    });
  }

  /** Lightning: low rolling thunder. */
  thunder(intensity = 1): void {
    if (!this.on || !this.ctx || !this.master) return;
    const ctx = this.ctx;
    const now = ctx.currentTime + 0.08;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer(1.4);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(240, now);
    lp.frequency.exponentialRampToValueAtTime(70, now + 1.1);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.24 * intensity, now + 0.06);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 1.2);
    src.connect(lp).connect(g).connect(this.master);
    src.start(now);
    src.stop(now + 1.3);

    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(58, now);
    sub.frequency.exponentialRampToValueAtTime(30, now + 0.8);
    const subGain = ctx.createGain();
    subGain.gain.setValueAtTime(0.0001, now);
    subGain.gain.exponentialRampToValueAtTime(0.16 * intensity, now + 0.05);
    subGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.9);
    sub.connect(subGain).connect(this.master);
    sub.start(now);
    sub.stop(now + 1.0);
  }

  dispose(): void {
    try {
      void this.ctx?.close();
    } catch {
      // already closed
    }
    this.ctx = null;
  }
}
