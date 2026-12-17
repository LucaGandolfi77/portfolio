type AudioContextCtor = typeof AudioContext;

const PENTATONIC = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0];

const VOICE_PITCH: Record<string, number> = {
  mei: 620, nainai: 380, hao7: 880, chen: 300, feng: 520, shen: 460, zhou: 340, narrator: 0
};

const CHAPTER_MOOD: Record<string, { motif: number; rate: number; ambient: "birds" | "crowd" | "water" | "crickets" | "drips" }> = {
  alba: { motif: 1.0, rate: 3.4, ambient: "birds" },
  piazza: { motif: 1.12, rate: 2.6, ambient: "crowd" },
  giardino: { motif: 0.94, rate: 3.8, ambient: "water" },
  pioggia: { motif: 0.88, rate: 4.4, ambient: "drips" },
  lanterne: { motif: 1.06, rate: 3.0, ambient: "crickets" }
};

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private music: GainNode | null = null;
  private ambience: GainNode | null = null;
  private sfx: GainNode | null = null;
  private rainGain: GainNode | null = null;
  private rainSource: AudioBufferSourceNode | null = null;
  private padOscillators: OscillatorNode[] = [];
  private timer: number | null = null;
  private enabled = true;
  private started = false;
  private booting = false;
  private weather: "clear" | "rain" | "night" = "clear";
  private noiseBuffer: AudioBuffer | null = null;
  private ambientTimer: number | null = null;
  private ambient: "birds" | "crowd" | "water" | "crickets" | "drips" = "birds";
  private motif: number[] = PENTATONIC;
  private motifRate = 3.0;
  private stepTimer = 0;

  get isStarted(): boolean {
    return this.started;
  }

  /** iOS/background: sospende il contesto audio senza perdere i nodi. */
  suspend(): void {
    try {
      void this.ctx?.suspend();
    } catch {
      /* ignore */
    }
  }

  /** Riprende dopo un ritorno in primo piano o un gesto utente. */
  resume(): void {
    if (!this.ctx || !this.started) return;
    try {
      void this.ctx.resume();
    } catch {
      /* ignore */
    }
  }

  async start(): Promise<void> {
    if (this.started) {
      this.resume();
      return;
    }
    if (this.booting) return;
    const Ctor =
      (window.AudioContext as AudioContextCtor | undefined) ??
      ((window as unknown as { webkitAudioContext?: AudioContextCtor }).webkitAudioContext);
    if (!Ctor) return;
    this.booting = true;
    try {
      this.ctx = new Ctor();
      await this.ctx.resume();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.enabled ? 0.6 : 0;
      this.master.connect(this.ctx.destination);
      this.music = this.ctx.createGain();
      this.music.gain.value = 0.42;
      this.music.connect(this.master);
      this.ambience = this.ctx.createGain();
      this.ambience.gain.value = 0.3;
      this.ambience.connect(this.master);
      this.sfx = this.ctx.createGain();
      this.sfx.gain.value = 0.55;
      this.sfx.connect(this.master);
      this.buildNoise();
      this.buildPad();
      this.buildRain();
      this.setWeather(this.weather);
      this.started = true;
      this.scheduleNextPluck(1.2);
      this.scheduleAmbient(1.5);
    } finally {
      this.booting = false;
    }
  }

  /** Rumore filtrato riusato da passi, pioggia e ambienti. */
  private buildNoise(): void {
    if (!this.ctx) return;
    const length = this.ctx.sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let index = 0; index < length; index += 1) {
      const white = Math.random() * 2 - 1;
      last = last * 0.72 + white * 0.28;
      data[index] = last * 0.6;
    }
    this.noiseBuffer = buffer;
  }

  private noise(destination: AudioNode, filterType: BiquadFilterType, frequency: number, q: number,
                attack: number, hold: number, volume: number): void {
    if (!this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const source = this.ctx.createBufferSource();
    source.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.value = frequency;
    filter.Q.value = q;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + attack + hold);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(destination);
    source.start(now);
    source.stop(now + attack + hold + 0.05);
  }

  /** Passo: brembo basso + fruscio, più bagnato sotto la pioggia. */
  footstep(wet = false): void {
    if (!this.ctx || !this.sfx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(wet ? 120 : 95, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.09);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(wet ? 0.045 : 0.03, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
    osc.connect(gain);
    gain.connect(this.sfx);
    osc.start(now);
    osc.stop(now + 0.13);
    this.noise(this.sfx, wet ? "bandpass" : "highpass", wet ? 900 : 2400, 0.7, 0.004, 0.07, wet ? 0.02 : 0.012);
  }

  /** Cadenza dei passi: chiamata ogni frame con dt e se Mei si muove. */
  tick(dt: number, moving: boolean): void {
    if (!moving) {
      this.stepTimer = 0;
      return;
    }
    this.stepTimer += dt;
    if (this.stepTimer >= 0.34) {
      this.stepTimer = 0;
      this.footstep(this.weather === "rain");
    }
  }

  /** Voce del personaggio che parla: due blip brevi con timbro per personaggio. */
  voice(speaker: string): void {
    const base = VOICE_PITCH[speaker] || 0;
    if (!this.ctx || !this.sfx || !base || !this.enabled) return;
    const now = this.ctx.currentTime;
    for (let index = 0; index < 2; index += 1) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const t = now + index * 0.075;
      osc.type = "triangle";
      osc.frequency.setValueAtTime(base * (1 + index * 0.08), t);
      osc.frequency.exponentialRampToValueAtTime(base * 0.82, t + 0.06);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.018, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
      osc.connect(gain);
      gain.connect(this.sfx);
      osc.start(t);
      osc.stop(t + 0.09);
    }
  }

  /** Entra in un capitolo: motivo musicale, ritmo dei pluck e ambiente. */
  enterChapter(chapterId: string, weather: "clear" | "rain" | "night"): void {
    const mood = CHAPTER_MOOD[chapterId] || CHAPTER_MOOD.alba;
    this.motif = PENTATONIC.map((frequency) => frequency * mood.motif);
    this.motifRate = mood.rate;
    this.ambient = mood.ambient;
    this.setWeather(weather);
    this.chapter();
  }

  private scheduleAmbient(delay: number): void {
    this.ambientTimer = window.setTimeout(() => {
      this.playAmbient();
      this.scheduleAmbient(2.2 + Math.random() * 3.4);
    }, delay * 1000);
  }

  private playAmbient(): void {
    if (!this.ctx || !this.ambience || !this.enabled) return;
    switch (this.ambient) {
      case "birds": {
        const pitch = 1100 + Math.random() * 500;
        this.pluck(pitch, 0.012, this.ambience);
        window.setTimeout(() => this.pluck(pitch * 1.18, 0.01, this.ambience!), 90);
        break;
      }
      case "crowd":
        this.noise(this.ambience, "bandpass", 420 + Math.random() * 220, 0.6, 0.4, 1.4, 0.01);
        break;
      case "water":
        this.noise(this.ambience, "lowpass", 520, 0.5, 0.3, 1.1, 0.014);
        break;
      case "drips":
        this.pluck(900 + Math.random() * 600, 0.008, this.ambience);
        this.noise(this.ambience, "lowpass", 600, 0.5, 0.25, 0.9, 0.012);
        break;
      case "crickets":
        for (let index = 0; index < 3; index += 1) {
          window.setTimeout(() => this.pluck(2200 + Math.random() * 300, 0.006, this.ambience!), index * 110);
        }
        break;
    }
  }

  private buildPad(): void {
    if (!this.ctx || !this.music) return;
    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 720;
    filter.Q.value = 0.7;
    filter.connect(this.music);
    const frequencies = [130.81, 196.0, 261.63, 329.63];
    frequencies.forEach((frequency, index) => {
      const osc = this.ctx!.createOscillator();
      osc.type = index % 2 ? "sine" : "triangle";
      osc.frequency.value = frequency;
      const gain = this.ctx!.createGain();
      gain.gain.value = 0.045 / (1 + index * 0.4);
      osc.connect(gain);
      gain.connect(filter);
      osc.start();
      this.padOscillators.push(osc);
    });
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.frequency.value = 0.07;
    lfoGain.gain.value = 140;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    lfo.start();
    this.padOscillators.push(lfo);
  }

  private buildRain(): void {
    if (!this.ctx || !this.ambience) return;
    const length = this.ctx.sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let index = 0; index < length; index += 1) {
      const white = Math.random() * 2 - 1;
      last = last * 0.7 + white * 0.3;
      data[index] = last * 0.5;
    }
    this.rainSource = this.ctx.createBufferSource();
    this.rainSource.buffer = buffer;
    this.rainSource.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = 1400;
    filter.Q.value = 0.35;
    this.rainGain = this.ctx.createGain();
    this.rainGain.gain.value = 0;
    this.rainSource.connect(filter);
    filter.connect(this.rainGain);
    this.rainGain.connect(this.ambience);
    this.rainSource.start();
  }

  private scheduleNextPluck(delay: number): void {
    this.timer = window.setTimeout(() => {
      if (!this.ctx || !this.music) return;
      const note = this.motif[Math.floor(Math.random() * this.motif.length)];
      this.pluck(note, 0.045, this.music!);
      if (Math.random() < 0.3) {
        window.setTimeout(() => this.pluck(note * 1.5, 0.025, this.music!), 260);
      }
      this.scheduleNextPluck(this.motifRate * (0.7 + Math.random()));
    }, delay * 1000);
  }

  private pluck(frequency: number, volume: number, destination: AudioNode): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(frequency, now);
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(2800, now);
    filter.frequency.exponentialRampToValueAtTime(700, now + 0.8);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.1);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(destination);
    osc.start(now);
    osc.stop(now + 1.2);
  }

  setWeather(weather: "clear" | "rain" | "night"): void {
    this.weather = weather;
    if (!this.ctx || !this.rainGain) return;
    const target = weather === "rain" ? 0.22 : 0.015;
    this.rainGain.gain.cancelScheduledValues(this.ctx.currentTime);
    this.rainGain.gain.linearRampToValueAtTime(target, this.ctx.currentTime + 1.2);
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!this.ctx || !this.master) return;
    this.master.gain.cancelScheduledValues(this.ctx.currentTime);
    this.master.gain.linearRampToValueAtTime(enabled ? 0.6 : 0, this.ctx.currentTime + 0.35);
  }

  interact(): void {
    if (!this.ctx || !this.sfx) return;
    this.pluck(523.25, 0.06, this.sfx!);
    window.setTimeout(() => this.pluck(659.25, 0.04, this.sfx!), 70);
  }

  rewind(): void {
    if (!this.ctx || !this.sfx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(780, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.75);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.08, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.8);
    osc.connect(gain);
    gain.connect(this.sfx);
    osc.start(now);
    osc.stop(now + 0.85);
    this.pluck(196, 0.05, this.sfx!);
  }

  chapter(): void {
    if (!this.ctx || !this.sfx) return;
    [261.63, 329.63, 392.0, 523.25].forEach((frequency, index) => {
      window.setTimeout(() => this.pluck(frequency, 0.05, this.sfx!), index * 180);
    });
  }

  dispose(): void {
    if (this.timer !== null) window.clearTimeout(this.timer);
    this.timer = null;
    if (this.ambientTimer !== null) window.clearTimeout(this.ambientTimer);
    this.ambientTimer = null;
    this.padOscillators.forEach((osc) => {
      try {
        osc.stop();
        osc.disconnect();
      } catch {
        /* already stopped */
      }
    });
    this.padOscillators = [];
    try {
      this.rainSource?.stop();
      this.rainSource?.disconnect();
    } catch {
      /* already stopped */
    }
    this.rainSource = null;
    this.ctx?.close();
    this.ctx = null;
    this.started = false;
  }
}
