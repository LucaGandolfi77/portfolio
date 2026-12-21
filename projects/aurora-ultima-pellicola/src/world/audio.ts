type AudioContextCtor = typeof AudioContext;

/** Scala calda per il motivo del Cinema Aurora (La minore con nona). */
const MOTIF = [220.0, 261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25];

/** Ninnananna di Liliana: poche note, sempre le stesse, come un rullo consumato. */
const LULLABY = [659.25, 587.33, 523.25, 587.33, 659.25, 659.25, 659.25, 587.33, 587.33, 587.33, 659.25, 783.99, 783.99];
const LULLABY_BASS = [130.81, 146.83, 164.81, 130.81, 146.83, 164.81];

const VOICE_PITCH: Record<string, number> = {
  ada: 660,
  ettore: 280,
  nino: 470,
  pia: 560,
  mimo: 240,
  narrator: 0
};

type AmbientKind = "booth" | "square" | "hall" | "storm" | "finale";

interface ChapterMood {
  motif: number;
  rate: number;
  ambient: AmbientKind;
  projector: number;
}

const CHAPTER_MOOD: Record<string, ChapterMood> = {
  cabina: { motif: 1.0, rate: 3.1, ambient: "booth", projector: 0.85 },
  paese: { motif: 1.12, rate: 4.2, ambient: "square", projector: 0.0 },
  biglietto: { motif: 0.94, rate: 3.6, ambient: "hall", projector: 0.32 },
  brucia: { motif: 0.88, rate: 4.4, ambient: "storm", projector: 0.7 },
  luce: { motif: 1.0, rate: 2.9, ambient: "finale", projector: 0.8 }
};

export interface AudioVolumes {
  master: number;
  music: number;
  ambience: number;
  sfx: number;
}

export type SoundEvent = "thunder" | "bell";

const clampVolume = (value: number): number => Math.min(1, Math.max(0, Number.isFinite(value) ? value : 1));

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private music: GainNode | null = null;
  private ambience: GainNode | null = null;
  private sfx: GainNode | null = null;
  private projectorGain: GainNode | null = null;
  private rainGain: GainNode | null = null;
  private rainSource: AudioBufferSourceNode | null = null;
  private padOscillators: OscillatorNode[] = [];
  private timer: number | null = null;
  private projectorTimer: number | null = null;
  private ambientTimer: number | null = null;
  private lullabyTimer: number | null = null;
  private enabled = true;
  private started = false;
  private booting = false;
  private weather: "clear" | "rain" | "night" = "clear";
  private noiseBuffer: AudioBuffer | null = null;
  private ambient: AmbientKind = "booth";
  private motif: number[] = MOTIF;
  private motifRate = 3.2;
  private projectorLevel = 0.8;
  private stepTimer = 0;
  private volumes: AudioVolumes = { master: 1, music: 1, ambience: 1, sfx: 1 };
  private soundListener: ((event: SoundEvent) => void) | null = null;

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
      this.master.gain.value = this.enabled ? 0.62 * this.volumes.master : 0;
      this.master.connect(this.ctx.destination);
      this.music = this.ctx.createGain();
      this.music.gain.value = 0.4 * this.volumes.music;
      this.music.connect(this.master);
      this.ambience = this.ctx.createGain();
      this.ambience.gain.value = 0.3 * this.volumes.ambience;
      this.ambience.connect(this.master);
      this.sfx = this.ctx.createGain();
      this.sfx.gain.value = 0.55 * this.volumes.sfx;
      this.sfx.connect(this.master);
      this.projectorGain = this.ctx.createGain();
      this.projectorGain.gain.value = this.projectorLevel * 0.5;
      this.projectorGain.connect(this.ambience);
      this.buildNoise();
      this.buildPad();
      this.buildRain();
      this.started = true;
      this.setWeather(this.weather);
      this.scheduleNextPluck(1.4);
      this.scheduleAmbient(1.2);
      this.scheduleLullaby(5.5);
      this.scheduleProjector();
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

  private noise(
    destination: AudioNode,
    filterType: BiquadFilterType,
    frequency: number,
    q: number,
    attack: number,
    hold: number,
    volume: number,
    when = 0
  ): void {
    if (!this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime + when;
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

  /** Passo: tacco basso + fruscio, più ovattato sotto la pioggia. */
  footstep(wet = false): void {
    if (!this.ctx || !this.sfx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(wet ? 118 : 92, now);
    osc.frequency.exponentialRampToValueAtTime(46, now + 0.09);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(wet ? 0.045 : 0.03, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
    osc.connect(gain);
    gain.connect(this.sfx);
    osc.start(now);
    osc.stop(now + 0.13);
    this.noise(this.sfx, wet ? "bandpass" : "highpass", wet ? 900 : 2400, 0.7, 0.004, 0.07, wet ? 0.022 : 0.012);
  }

  /** Cadenza dei passi: chiamata ogni frame con dt e se Ada si muove. */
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
      gain.gain.exponentialRampToValueAtTime(0.016, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
      osc.connect(gain);
      gain.connect(this.sfx);
      osc.start(t);
      osc.stop(t + 0.09);
    }
  }

  /** Entra in un rullo: motivo, ambienti, pioggia e ticchettio del proiettore. */
  enterChapter(chapterId: string, weather: "clear" | "rain" | "night"): void {
    const mood = CHAPTER_MOOD[chapterId] || CHAPTER_MOOD.cabina;
    this.motif = MOTIF.map((frequency) => frequency * mood.motif);
    this.motifRate = mood.rate;
    this.ambient = mood.ambient;
    this.projectorLevel = mood.projector;
    this.setWeather(weather);
    if (this.ctx && this.projectorGain) {
      this.projectorGain.gain.cancelScheduledValues(this.ctx.currentTime);
      this.projectorGain.gain.linearRampToValueAtTime(mood.projector * 0.5, this.ctx.currentTime + 0.8);
    }
    this.chapter();
  }

  /** Ticchettio meccanico del proiettore: due colpi per giro, cadenza 24 fps. */
  private scheduleProjector(): void {
    this.projectorTimer = window.setTimeout(() => {
      if (!this.ctx || !this.projectorGain) return;
      if (this.enabled && this.projectorLevel > 0.01) {
        const now = this.ctx.currentTime;
        const thump = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        thump.type = "square";
        thump.frequency.setValueAtTime(74 + Math.random() * 6, now);
        thump.frequency.exponentialRampToValueAtTime(40, now + 0.04);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.exponentialRampToValueAtTime(0.014, now + 0.004);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);
        thump.connect(gain);
        gain.connect(this.projectorGain);
        thump.start(now);
        thump.stop(now + 0.07);
        this.noise(this.projectorGain, "bandpass", 1800 + Math.random() * 400, 1.2, 0.002, 0.03, 0.028);
      }
      this.scheduleProjector();
    }, 135 + Math.random() * 12);
  }

  private scheduleAmbient(delay: number): void {
    this.ambientTimer = window.setTimeout(() => {
      this.playAmbient();
      this.scheduleAmbient(2.4 + Math.random() * 3.6);
    }, delay * 1000);
  }

  private playAmbient(): void {
    if (!this.ctx || !this.ambience || !this.enabled) return;
    switch (this.ambient) {
      case "booth": {
        // Fruscio di pellicola nel corridoio e ogni tanto un colpo sordo.
        this.noise(this.ambience, "bandpass", 2600 + Math.random() * 900, 1.1, 0.25, 0.5, 0.008);
        if (Math.random() < 0.4) this.pluck(130.81 + Math.random() * 40, 0.018, this.ambience, "sine");
        break;
      }
      case "square": {
        if (Math.random() < 0.35) this.bell(392, 0.03);
        this.noise(this.ambience, "lowpass", 480, 0.4, 0.8, 1.5, 0.01);
        if (Math.random() < 0.5) this.pluck(1800 + Math.random() * 500, 0.006, this.ambience, "triangle");
        break;
      }
      case "hall": {
        this.noise(this.ambience, "bandpass", 380 + Math.random() * 160, 0.5, 0.7, 1.8, 0.012);
        if (Math.random() < 0.3) this.pluck(523.25, 0.012, this.ambience, "sine");
        break;
      }
      case "storm": {
        this.noise(this.ambience, "lowpass", 520, 0.5, 0.2, 0.9, 0.02);
        if (Math.random() < 0.28) this.thunder();
        break;
      }
      case "finale": {
        this.noise(this.ambience, "bandpass", 600, 0.4, 0.6, 1.4, 0.008);
        if (Math.random() < 0.35) this.bell(523.25, 0.018);
        break;
      }
    }
  }

  /** Campana di paese: due parziali in decadimento. */
  bell(base = 392, volume = 0.04): void {
    if (!this.ctx || !this.ambience || !this.enabled) return;
    this.soundListener?.("bell");
    const ctx = this.ctx;
    const dest = this.ambience;
    const now = ctx.currentTime;
    [1, 2.02, 2.76].forEach((ratio, index) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = base * ratio;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(volume / (1 + index * 0.9), now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.2 / (1 + index * 0.4));
      osc.connect(gain);
      gain.connect(dest);
      osc.start(now);
      osc.stop(now + 2.4);
    });
  }

  thunder(): void {
    if (!this.ctx || !this.ambience || !this.enabled) return;
    this.soundListener?.("thunder");
    const dest = this.ambience;
    this.noise(dest, "lowpass", 120, 0.4, 0.06, 1.8, 0.09);
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(64, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 1.4);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.07, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.6);
    osc.connect(gain);
    gain.connect(dest);
    osc.start(now);
    osc.stop(now + 1.7);
  }

  private buildPad(): void {
    if (!this.ctx || !this.music) return;
    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 640;
    filter.Q.value = 0.7;
    filter.connect(this.music);
    const frequencies = [110.0, 164.81, 220.0, 261.63];
    frequencies.forEach((frequency, index) => {
      const osc = this.ctx!.createOscillator();
      osc.type = index % 2 ? "sine" : "triangle";
      osc.frequency.value = frequency;
      const gain = this.ctx!.createGain();
      gain.gain.value = 0.04 / (1 + index * 0.4);
      osc.connect(gain);
      gain.connect(filter);
      osc.start();
      this.padOscillators.push(osc);
    });
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.frequency.value = 0.06;
    lfoGain.gain.value = 110;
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
    filter.frequency.value = 1250;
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
      this.pluck(note, 0.04, this.music, "triangle");
      if (Math.random() < 0.28) {
        window.setTimeout(() => this.pluck(note * 1.5, 0.022, this.music!, "sine"), 260);
      }
      this.scheduleNextPluck(this.motifRate * (0.7 + Math.random()));
    }, delay * 1000);
  }

  /** La ninnananna della pellicola rossa, suonata come un carillon. */
  lullaby(volume = 0.04): void {
    if (!this.ctx || !this.music || !this.enabled) return;
    const dest = this.music;
    LULLABY.forEach((frequency, index) => {
      window.setTimeout(() => {
        if (this.ctx && this.music && this.enabled) this.pluck(frequency, volume, dest, "sine");
      }, index * 340);
    });
    const bass = LULLABY_BASS[Math.floor(Math.random() * LULLABY_BASS.length)];
    this.pluck(bass, volume * 0.9, dest, "triangle");
  }

  private scheduleLullaby(delay: number): void {
    this.lullabyTimer = window.setTimeout(() => {
      this.lullaby(0.032);
      this.scheduleLullaby(18 + Math.random() * 10);
    }, delay * 1000);
  }

  /** La pellicola prende fuoco: crepitio, fruscio e motore che si ferma. */
  burn(): void {
    if (!this.ctx || !this.sfx || !this.enabled) return;
    this.noise(this.sfx, "highpass", 2400, 0.6, 0.04, 1.6, 0.06);
    this.noise(this.sfx, "bandpass", 720, 0.7, 0.25, 2.2, 0.055);
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(36, now + 1.8);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.05, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.0);
    osc.connect(gain);
    gain.connect(this.sfx);
    osc.start(now);
    osc.stop(now + 2.1);
  }

  private pluck(frequency: number, volume: number, destination: AudioNode, type: OscillatorType = "triangle"): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, now);
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(2600, now);
    filter.frequency.exponentialRampToValueAtTime(680, now + 0.85);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.15);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(destination);
    osc.start(now);
    osc.stop(now + 1.25);
  }

  setWeather(weather: "clear" | "rain" | "night"): void {
    this.weather = weather;
    if (!this.ctx || !this.rainGain) return;
    const target = weather === "rain" ? 0.24 : weather === "night" ? 0.03 : 0.012;
    this.rainGain.gain.cancelScheduledValues(this.ctx.currentTime);
    this.rainGain.gain.linearRampToValueAtTime(target, this.ctx.currentTime + 1.2);
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!this.ctx || !this.master) return;
    this.master.gain.cancelScheduledValues(this.ctx.currentTime);
    this.master.gain.linearRampToValueAtTime(enabled ? 0.62 * this.volumes.master : 0, this.ctx.currentTime + 0.35);
  }

  /** Volume separato per generale, musica, ambiente ed effetti (0..1). */
  setVolumes(volumes: Partial<AudioVolumes>): void {
    this.volumes = {
      master: clampVolume(volumes.master ?? this.volumes.master),
      music: clampVolume(volumes.music ?? this.volumes.music),
      ambience: clampVolume(volumes.ambience ?? this.volumes.ambience),
      sfx: clampVolume(volumes.sfx ?? this.volumes.sfx)
    };
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const ramp = (node: GainNode | null, value: number, time = 0.2): void => {
      if (!node) return;
      node.gain.cancelScheduledValues(now);
      node.gain.linearRampToValueAtTime(value, now + time);
    };
    ramp(this.master, this.enabled ? 0.62 * this.volumes.master : 0, 0.25);
    ramp(this.music, 0.4 * this.volumes.music);
    ramp(this.ambience, 0.3 * this.volumes.ambience);
    ramp(this.sfx, 0.55 * this.volumes.sfx);
  }

  getVolumes(): AudioVolumes {
    return { ...this.volumes };
  }

  /** Ascoltatore per le didascalie dei suoni (tuoni, campana). */
  setSoundListener(listener: ((event: SoundEvent) => void) | null): void {
    this.soundListener = listener;
  }

  /** Interazione: clic del proiettore e due note. */
  interact(): void {
    if (!this.ctx || !this.sfx) return;
    this.noise(this.sfx, "bandpass", 1400, 1.4, 0.004, 0.04, 0.03);
    this.pluck(523.25, 0.05, this.sfx, "triangle");
    window.setTimeout(() => this.pluck(659.25, 0.035, this.sfx!, "sine"), 80);
  }

  /** Riavvolgimento: fruscio rovesciato e motore che sale di tono. */
  rewind(): void {
    if (!this.ctx || !this.sfx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(96, now);
    osc.frequency.exponentialRampToValueAtTime(860, now + 0.72);
    const wobble = this.ctx.createOscillator();
    const wobbleGain = this.ctx.createGain();
    wobble.frequency.value = 18;
    wobbleGain.gain.value = 26;
    wobble.connect(wobbleGain);
    wobbleGain.connect(osc.frequency);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.07, now + 0.06);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.82);
    osc.connect(gain);
    gain.connect(this.sfx);
    osc.start(now);
    wobble.start(now);
    osc.stop(now + 0.86);
    wobble.stop(now + 0.86);
    this.noise(this.sfx, "bandpass", 2200, 0.8, 0.5, 0.3, 0.05);
    this.noise(this.sfx, "lowpass", 300, 0.6, 0.02, 0.2, 0.05, 0.72);
    this.pluck(196, 0.045, this.sfx, "sine");
  }

  chapter(): void {
    if (!this.ctx || !this.sfx) return;
    [130.81, 196.0, 261.63, 329.63].forEach((frequency, index) => {
      window.setTimeout(() => this.pluck(frequency, 0.05, this.sfx!, index % 2 ? "sine" : "triangle"), index * 170);
    });
  }

  /** Campanello della bicicletta di Nino (per il rullo del paese). */
  bicycleBell(): void {
    if (!this.ctx || !this.sfx) return;
    this.pluck(1760, 0.04, this.sfx, "sine");
    window.setTimeout(() => this.pluck(1760, 0.03, this.sfx!, "sine"), 110);
    window.setTimeout(() => this.pluck(2093, 0.025, this.sfx!, "sine"), 200);
  }

  dispose(): void {
    [this.timer, this.projectorTimer, this.ambientTimer, this.lullabyTimer].forEach((timer) => {
      if (timer !== null) window.clearTimeout(timer);
    });
    this.timer = null;
    this.projectorTimer = null;
    this.ambientTimer = null;
    this.lullabyTimer = null;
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
