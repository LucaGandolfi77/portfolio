import { morseEvents, testToneTiming, type ToneEvent } from "./morse-audio";

export interface PlayHandle {
  cancel(): void;
  finished: Promise<"done" | "cancelled">;
}

export interface PlayOptions {
  wpm: number;
  farnsworth?: number;
  tone: number;
  volume: number;
  lightsOnly: boolean;
  onTone?: (active: boolean, element?: "." | "-") => void;
  onToken?: (index: number) => void;
}

interface AudioSettings {
  volume: number;
  tone: number;
  lightsOnly: boolean;
}

type AnyWindow = Window & {
  webkitAudioContext?: typeof AudioContext;
  AudioContext?: typeof AudioContext;
};

/**
 * Fully procedural soundscape for Punto · Linea:
 * - Morse oscillator with click-free envelopes and synchronised lamp events
 * - wind / radio static / stove ambience
 * - a melancholic music-box theme that hides the Morse rhythm A · R · I · A
 * - UI relay ticks and soft feedback chimes
 * No audio files are loaded.
 */
export class StationAudio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private ambienceGain: GainNode | null = null;
  private ambienceStarted = false;
  private musicTimer: number | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private settings: AudioSettings = { volume: 0.8, tone: 640, lightsOnly: false };
  private activeHandles = new Set<PlayHandle>();
  private disposed = false;

  get available(): boolean {
    if (typeof window === "undefined") return false;
    const w = window as AnyWindow;
    return Boolean(w.AudioContext || w.webkitAudioContext);
  }

  get context(): AudioContext | null {
    return this.ctx;
  }

  /** Creates or resumes the context. Must be called from a user gesture. */
  async unlock(): Promise<boolean> {
    if (!this.available || this.disposed) return false;
    try {
      if (!this.ctx) {
        const w = window as AnyWindow;
        const Ctor = (w.AudioContext || w.webkitAudioContext) as typeof AudioContext;
        this.ctx = new Ctor();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.settings.volume;
        this.master.connect(this.ctx.destination);
        this.musicGain = this.ctx.createGain();
        this.musicGain.gain.value = 0.0;
        this.musicGain.connect(this.master);
        this.ambienceGain = this.ctx.createGain();
        this.ambienceGain.gain.value = 0.0;
        this.ambienceGain.connect(this.master);
        this.noiseBuffer = this.makeNoise(3.2);
      }
      if (this.ctx.state === "suspended") await this.ctx.resume();
      return this.ctx.state === "running";
    } catch {
      return false;
    }
  }

  setSettings(next: Partial<AudioSettings>): void {
    this.settings = { ...this.settings, ...next };
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.settings.volume, this.ctx.currentTime, 0.03);
    }
  }

  private makeNoise(seconds: number): AudioBuffer | null {
    if (!this.ctx) return null;
    const length = Math.floor(this.ctx.sampleRate * seconds);
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i += 1) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.045 * white) / 1.045; // brownish wind
      data[i] = last * 3.2;
    }
    return buffer;
  }

  /** Plays a list of Morse events with audio and/or lamp callbacks. */
  playEvents(events: ToneEvent[], options: PlayOptions): PlayHandle {
    let cancelled = false;
    let timers: number[] = [];
    const runAudio = !options.lightsOnly && this.available && this.ctx && this.ctx.state === "running";
    const startAt = runAudio ? this.ctx!.currentTime + 0.06 : 0;
    const speedScale = 1; // events are already timed

    if (runAudio && this.ctx && this.master) {
      for (const ev of events) {
        if (ev.kind !== "tone" || !ev.element) continue;
        const freq = options.tone;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = "sine";
        osc.frequency.value = freq;
        const t0 = startAt + ev.start * speedScale;
        const t1 = t0 + ev.duration;
        gain.gain.setValueAtTime(0.0001, t0);
        gain.gain.exponentialRampToValueAtTime(Math.max(0.02, 0.34), t0 + 0.008);
        gain.gain.setValueAtTime(Math.max(0.02, 0.34), Math.max(t0 + 0.008, t1 - 0.012));
        gain.gain.exponentialRampToValueAtTime(0.0001, t1);
        osc.connect(gain).connect(this.master);
        osc.start(t0);
        osc.stop(t1 + 0.02);
        // Soft octave partial for a valve-radio warmth.
        const harm = this.ctx.createOscillator();
        const hg = this.ctx.createGain();
        harm.type = "triangle";
        harm.frequency.value = freq * 2;
        hg.gain.setValueAtTime(0.0001, t0);
        hg.gain.exponentialRampToValueAtTime(0.06, t0 + 0.01);
        hg.gain.exponentialRampToValueAtTime(0.0001, t1);
        harm.connect(hg).connect(this.master);
        harm.start(t0);
        harm.stop(t1 + 0.03);
      }
    }

    // Lamp / UI callbacks use wall-clock timers so they also work in lights-only mode.
    const startWall = performance.now() + (runAudio ? 60 : 20);
    for (const ev of events) {
      if (ev.kind === "tone" && ev.element) {
        const onDelay = Math.max(0, startWall + ev.start * 1000 - performance.now());
        const offDelay = Math.max(0, startWall + (ev.start + ev.duration) * 1000 - performance.now());
        timers.push(
          window.setTimeout(() => {
            if (!cancelled) options.onToken?.(ev.tokenIndex);
          }, Math.max(0, onDelay - 30))
        );
        timers.push(
          window.setTimeout(() => {
            if (!cancelled) options.onTone?.(true, ev.element);
          }, onDelay)
        );
        timers.push(
          window.setTimeout(() => {
            if (!cancelled) options.onTone?.(false, ev.element);
          }, offDelay)
        );
      }
    }

    let resolveFinished: (value: "done" | "cancelled") => void = () => {};
    const finished = new Promise<"done" | "cancelled">((resolve) => {
      resolveFinished = resolve;
    });
    const total = events.reduce((max, ev) => Math.max(max, ev.start + ev.duration), 0);
    const endDelay = Math.max(0, startWall + total * 1000 + 80 - performance.now());
    timers.push(
      window.setTimeout(() => {
        if (cancelled) return;
        options.onTone?.(false);
        options.onTone?.(false);
        resolveFinished("done");
      }, endDelay)
    );

    const handle: PlayHandle = {
      cancel: () => {
        if (cancelled) return;
        cancelled = true;
        for (const id of timers) window.clearTimeout(id);
        timers = [];
        options.onTone?.(false);
        resolveFinished("cancelled");
        this.activeHandles.delete(handle);
      },
      finished
    };
    this.activeHandles.add(handle);
    void finished.then(() => this.activeHandles.delete(handle));
    return handle;
  }

  /** Convenience: encodes a Morse code string and plays it. */
  playCode(code: string, options: PlayOptions): PlayHandle {
    const events = morseEvents(code, testToneTiming(options.wpm, options.farnsworth));
    return this.playEvents(events, options);
  }

  stopAllSignals(): void {
    for (const handle of [...this.activeHandles]) handle.cancel();
  }

  /** Short relay click for UI presses and telegraph key taps. */
  click(strength = 1): void {
    if (this.settings.lightsOnly) return;
    const ctx = this.ctx;
    if (!ctx || ctx.state !== "running" || !this.master) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "square";
    osc.frequency.setValueAtTime(180 + Math.random() * 30, now);
    osc.frequency.exponentialRampToValueAtTime(70, now + 0.035);
    gain.gain.setValueAtTime(0.08 * strength, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);
    osc.connect(gain).connect(this.master);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  /** Soft valve-radio chime for correct / wrong / complete feedback. */
  chime(kind: "correct" | "wrong" | "complete" | "ui"): void {
    if (this.settings.lightsOnly) return;
    const ctx = this.ctx;
    if (!ctx || ctx.state !== "running" || !this.master) return;
    const now = ctx.currentTime;
    const master = this.master;
    const notes =
      kind === "correct" ? [659.25, 880] :
      kind === "wrong" ? [220, 196] :
      kind === "complete" ? [523.25, 659.25, 783.99, 1046.5] :
      [587.33];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = kind === "wrong" ? "sine" : "triangle";
      osc.frequency.value = freq;
      const t = now + i * (kind === "complete" ? 0.11 : 0.06);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(kind === "wrong" ? 0.12 : 0.15, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);
      osc.connect(gain).connect(master);
      osc.start(t);
      osc.stop(t + 0.5);
    });
  }

  /** Soft purr for petting Briciola in the diorama. */
  purr(): void {
    if (this.settings.lightsOnly) return;
    const ctx = this.ctx;
    const master = this.master;
    if (!ctx || ctx.state !== "running" || !master) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(52, now);
    osc.frequency.linearRampToValueAtTime(42, now + 0.95);
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 210;
    lp.Q.value = 0.7;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.2, now + 0.12);
    gain.gain.setValueAtTime(0.2, now + 0.65);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.0);
    // Tremolo around 24 Hz gives the purr its soft rattle.
    const lfo = ctx.createOscillator();
    lfo.type = "sine";
    lfo.frequency.value = 24;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.07;
    lfo.connect(lfoGain).connect(gain.gain);
    osc.connect(lp).connect(gain).connect(master);
    osc.start(now);
    lfo.start(now);
    osc.stop(now + 1.05);
    lfo.stop(now + 1.05);
  }

  /** Short burst of valve-radio static when tuning the radio. */
  staticBurst(): void {
    if (this.settings.lightsOnly) return;
    const ctx = this.ctx;
    const master = this.master;
    if (!ctx || ctx.state !== "running" || !master || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.playbackRate.value = 1.6;
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(1400, now);
    bp.frequency.exponentialRampToValueAtTime(2400, now + 0.38);
    bp.Q.value = 0.8;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.11, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
    src.connect(bp).connect(gain).connect(master);
    src.start(now);
    src.stop(now + 0.45);
  }

  /** Starts looping wind, stove crackle and the melancholic radar-static bed. */
  async startAmbience(): Promise<void> {
    if (this.ambienceStarted || !this.available) return;
    const ok = await this.unlock();
    if (!ok || !this.ctx || !this.ambienceGain || !this.noiseBuffer) return;
    this.ambienceStarted = true;
    const ctx = this.ctx;
    // Wind: looping brown noise through a slowly wandering low-pass.
    const wind = ctx.createBufferSource();
    wind.buffer = this.noiseBuffer;
    wind.loop = true;
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 420;
    lp.Q.value = 0.6;
    const windGain = ctx.createGain();
    windGain.gain.value = 0.34;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.08;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 180;
    lfo.connect(lfoGain).connect(lp.frequency);
    wind.connect(lp).connect(windGain).connect(this.ambienceGain);
    wind.start();
    lfo.start();
    // Radio static: very quiet band-passed hiss.
    const hiss = ctx.createBufferSource();
    hiss.buffer = this.noiseBuffer;
    hiss.loop = true;
    hiss.playbackRate.value = 1.7;
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 1700;
    bp.Q.value = 0.7;
    const hissGain = ctx.createGain();
    hissGain.gain.value = 0.045;
    hiss.connect(bp).connect(hissGain).connect(this.ambienceGain);
    hiss.start();
    this.ambienceGain.gain.setTargetAtTime(0.5, ctx.currentTime, 1.2);
    this.startMusic();
  }

  private startMusic(): void {
    if (this.musicTimer !== null || !this.ctx || !this.musicGain) return;
    if (this.musicGain) this.musicGain.gain.setTargetAtTime(1, this.ctx.currentTime, 2.0);
    const phrase = (): void => {
      if (!this.ctx || !this.musicGain || this.settings.lightsOnly || this.ctx.state !== "running") return;
      const ctx = this.ctx;
      const t0 = ctx.currentTime + 0.05;
      // Melancholic music-box theme in A minor: A3 C4 E4 G4 F4 E4 D4 E4 A3 ...
      const notes: Array<[number, number, number]> = [
        [220, 0.0, 2.6], [261.63, 1.1, 2.2], [329.63, 2.2, 2.6], [392.0, 3.5, 2.4],
        [349.23, 4.8, 2.6], [329.63, 6.0, 2.2], [293.66, 7.2, 2.6], [329.63, 8.6, 2.4],
        [261.63, 10.0, 2.6], [329.63, 11.2, 2.4], [440.0, 12.4, 2.8]
      ];
      for (const [freq, at, len] of notes) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.value = freq;
        const t = t0 + at;
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.exponentialRampToValueAtTime(0.055, t + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + len);
        osc.connect(gain).connect(this.musicGain);
        osc.start(t);
        osc.stop(t + len + 0.1);
        const warm = ctx.createOscillator();
        const wg = ctx.createGain();
        warm.type = "triangle";
        warm.frequency.value = freq / 2;
        wg.gain.setValueAtTime(0.0001, t);
        wg.gain.exponentialRampToValueAtTime(0.025, t + 0.12);
        wg.gain.exponentialRampToValueAtTime(0.0001, t + len);
        warm.connect(wg).connect(this.musicGain);
        warm.start(t);
        warm.stop(t + len + 0.1);
      }
      // Hidden Morse motif A ·- R ·-. I .. A ·- pulsing under the pad.
      const wpm = 11;
      const unit = 1.2 / wpm;
      const pattern = ".- .-. .. .-";
      const events = morseEvents(pattern, testToneTiming(wpm, 11));
      for (const ev of events) {
        if (ev.kind !== "tone") continue;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.value = 659.25;
        const t = t0 + 0.4 + ev.start;
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.exponentialRampToValueAtTime(0.018, t + 0.008);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + ev.duration + unit * 0.1);
        osc.connect(gain).connect(this.musicGain);
        osc.start(t);
        osc.stop(t + ev.duration + unit);
      }
    };
    phrase();
    this.musicTimer = window.setInterval(phrase, 14800);
  }

  setMusicEnabled(enabled: boolean): void {
    if (!this.musicGain || !this.ctx) return;
    const target = enabled && !this.settings.lightsOnly ? 1 : 0;
    this.musicGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.4);
  }

  stopAmbience(): void {
    if (this.ambienceGain && this.ctx) this.ambienceGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.3);
  }

  dispose(): void {
    this.disposed = true;
    this.stopAllSignals();
    if (this.musicTimer !== null) window.clearInterval(this.musicTimer);
    this.musicTimer = null;
    try {
      void this.ctx?.close();
    } catch {
      /* ignore */
    }
    this.ctx = null;
  }
}

export const stationAudio = new StationAudio();
