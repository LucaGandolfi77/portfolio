import type {
  AmbienceId,
  CompiledDialogue,
  CompiledFilm,
  CompiledSfx,
} from '../data/types';
import type { Settings } from '../utils/storage';
import type { Lang } from '../i18n';
import captionsEn from '../subtitles/captions.en.json';
import { generateScore } from './Music';
import type { MusicEvent } from './Music';
import { SfxPlayer } from './Sfx';
import {
  createArchitecture,
  createNoiseBuffer,
  playTone,
} from './Synth';
import { VoiceSynth } from './VoiceSynth';

type Architecture = ReturnType<typeof createArchitecture>;

interface AmbientLayer {
  gain: GainNode;
  sources: AudioScheduledSourceNode[];
}

interface AmbiencePreset {
  wind: number;
  city: number;
  crickets: number;
  water: number;
  hum: number;
  air: number;
}

/** Room size per ambience: [music reverb return, sfx send]. Open air is dry, the archive rings. */
const ROOMS: Record<AmbienceId, [number, number]> = {
  valleyStorm: [0.2, 0.06],
  nightSky: [0.34, 0.1],
  chariotFire: [0.26, 0.08],
  lunarArchive: [0.42, 0.26],
  lunarWind: [0.3, 0.12],
  oblivionShore: [0.3, 0.14],
  oblivionSea: [0.4, 0.2],
  carnivalNight: [0.24, 0.1],
  dawnCalm: [0.18, 0.05],
  silence: [0.3, 0.1],
};

const PRESETS: Record<AmbienceId, AmbiencePreset> = {
  valleyStorm: { wind: 1.2, city: 0.85, crickets: 0.05, water: 0.1, hum: 0.7, air: 0.35 },
  nightSky: { wind: 0.55, city: 0.05, crickets: 0.12, water: 0, hum: 0.45, air: 0.6 },
  chariotFire: { wind: 0.8, city: 0.35, crickets: 0, water: 0, hum: 0.55, air: 0.5 },
  lunarArchive: { wind: 0.3, city: 0.12, crickets: 0.4, water: 0.05, hum: 0.5, air: 0.3 },
  lunarWind: { wind: 0.8, city: 0.05, crickets: 0.15, water: 0, hum: 0.35, air: 0.45 },
  oblivionShore: { wind: 0.6, city: 0.05, crickets: 0, water: 0.95, hum: 0.35, air: 0.22 },
  oblivionSea: { wind: 0.45, city: 0.02, crickets: 0, water: 1.05, hum: 0.55, air: 0.16 },
  carnivalNight: { wind: 0.25, city: 0.55, crickets: 0.25, water: 0, hum: 0.45, air: 0.42 },
  dawnCalm: { wind: 0.45, city: 0.05, crickets: 0.15, water: 0.1, hum: 0.1, air: 0.3 },
  silence: { wind: 0.08, city: 0, crickets: 0, water: 0, hum: 0, air: 0.04 },
};

export class AudioManager {
  private readonly film: CompiledFilm;
  private readonly score: MusicEvent[];
  private readonly voices = new VoiceSynth();
  private context: AudioContext | null = null;
  private architecture: Architecture | null = null;
  private sfx: SfxPlayer | null = null;
  private layers: Record<'wind' | 'city' | 'crickets' | 'water' | 'hum' | 'air', AmbientLayer> | null =
    null;
  private musicIndex = 0;
  private sfxIndex = 0;
  private filmTime = 0;
  private currentAmbience: AmbienceId | null = null;
  private playing = false;
  private volume = 0.8;
  private muted = false;
  private voicesEnabled = true;
  private initialized = false;
  private activeMusic = new Set<AudioScheduledSourceNode>();
  private speed = 1;
  private ducked: boolean | null = null;
  private lang: Lang = 'it';
  /** English text of each line, by dialogue id (captions follow the dialogue one to one). */
  private readonly english = new Map<string, string>();
  private dialogueIndex = 0;

  constructor(film: CompiledFilm, settings: Settings) {
    this.film = film;
    this.score = generateScore(film);
    this.volume = settings.volume;
    this.muted = settings.muted;
    this.voicesEnabled = settings.voices;
    this.voices.setVolume(settings.volume);
    this.voices.setEnabled(settings.voices);
    this.voices.setMuted(settings.muted);
    this.voices.setLanguage(settings.language);
    this.lang = settings.language;
    const english = (captionsEn as { captions: Array<{ start: number; text: string }> }).captions;
    film.dialogue.forEach((line, index) => {
      const caption = english[index];
      if (caption && Math.abs(caption.start - line.start) < 0.01) this.english.set(line.id, caption.text);
    });
  }

  init(): boolean {
    if (this.initialized) return Boolean(this.context);
    this.initialized = true;

    try {
      const AudioContextCtor =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioContextCtor) return false;
      const context = new AudioContextCtor();
      this.context = context;
      this.architecture = createArchitecture(context);
      const noise = createNoiseBuffer(context, 2.2, 19);
      this.sfx = new SfxPlayer(context, this.architecture.sfx, noise);
      this.layers = this.createAmbienceLayers(context, noise);
      this.applyVolume();
      return true;
    } catch {
      this.context = null;
      this.architecture = null;
      return false;
    }
  }

  start(time: number): void {
    if (!this.init() || !this.context) return;
    void this.context.resume();
    this.seek(time);
    this.playing = true;
  }

  resume(): void {
    if (!this.context) return;
    void this.context.resume();
    this.playing = true;
    this.seek(this.filmTime);
  }

  pause(): void {
    this.playing = false;
    this.voices.cancel();
    this.stopActiveSources();
    if (this.context && this.context.state === 'running') {
      void this.context.suspend();
    }
  }

  seek(time: number): void {
    this.filmTime = Math.max(0, time);
    this.stopActiveSources();
    this.voices.cancel();
    this.ducked = null;
    this.dialogueIndex = 0;
    this.musicIndex = this.firstIndexAtOrAfter(this.score, this.filmTime);
    this.sfxIndex = this.firstIndexAtOrAfter(this.film.sfx, this.filmTime);
    if (this.context && this.currentAmbience) {
      this.setAmbience(this.currentAmbience, true);
    }
  }

  update(time: number, playing: boolean, speed = 1): void {
    this.filmTime = time;
    this.speed = speed;
    this.playing = playing;

    if (!this.context || !this.architecture) return;

    const ambience = this.ambienceAt(time);
    if (ambience !== this.currentAmbience) this.setAmbience(ambience, false);
    this.updateDucking(time);

    if (!playing || this.context.state !== 'running') return;

    const now = this.context.currentTime;
    const horizon = time + 0.45 * Math.max(0.75, speed);

    while (
      this.musicIndex < this.score.length &&
      this.score[this.musicIndex].time < time - 0.12
    ) {
      this.musicIndex += 1;
    }

    while (
      this.musicIndex < this.score.length &&
      this.score[this.musicIndex].time <= horizon
    ) {
      const event = this.score[this.musicIndex];
      this.musicIndex += 1;
      const delay = (event.time - time) / Math.max(0.5, speed);
      if (delay < -0.05) continue;
      const source = playTone(this.context, this.architecture.music, {
        time: now + Math.max(0.012, delay),
        frequency: event.frequency,
        duration: event.duration,
        gain: event.gain,
        type: event.type,
        attack: event.attack,
        release: event.release,
        pan: event.pan,
      });
      this.trackMusic(source);
    }

    while (
      this.sfxIndex < this.film.sfx.length &&
      this.film.sfx[this.sfxIndex].time < time - 0.12
    ) {
      this.sfxIndex += 1;
    }

    while (this.sfxIndex < this.film.sfx.length && this.film.sfx[this.sfxIndex].time <= horizon) {
      const event = this.film.sfx[this.sfxIndex];
      this.sfxIndex += 1;
      const delay = (event.time - time) / Math.max(0.5, speed);
      if (delay < -0.05) continue;
      this.sfx?.play(event.name, event.gain, now + Math.max(0.01, delay));
    }
  }

  speak(line: CompiledDialogue): void {
    if (!this.playing) return;
    // ducking follows the screenplay in updateDucking(), so it also covers silent voices
    const text = this.lang === 'en' ? (this.english.get(line.id) ?? line.text) : line.text;
    this.voices.speak(text, line.speaker);
  }

  cancelVoice(): void {
    this.voices.cancel();
  }

  setLanguage(lang: Lang): void {
    this.lang = lang;
    this.voices.setLanguage(lang);
  }

  setVolume(volume: number): void {
    this.volume = Math.min(1, Math.max(0, volume));
    this.voices.setVolume(this.volume);
    this.applyVolume();
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    this.voices.setMuted(muted);
    this.applyVolume();
  }

  setVoicesEnabled(enabled: boolean): void {
    this.voicesEnabled = enabled;
    this.voices.setEnabled(enabled);
  }

  get voiceStatus(): string {
    return this.voices.status;
  }

  get voiceAvailable(): boolean {
    return this.voices.isAvailable;
  }

  getState(): {
    initialized: boolean;
    contextState: string;
    ambience: string | null;
    voiceStatus: string;
    voiceAvailable: boolean;
    ducked: boolean;
  } {
    return {
      initialized: this.initialized,
      contextState: this.context?.state ?? 'unavailable',
      ambience: this.currentAmbience,
      voiceStatus: this.voices.status,
      voiceAvailable: this.voices.isAvailable,
      ducked: this.ducked === true,
    };
  }

  finish(): void {
    this.playing = false;
    this.voices.cancel();
    this.stopActiveSources();
    if (this.context && this.currentAmbience) this.setAmbience('silence', false);
  }

  /** Spoken (non-chorus) line around `time`, with a little pre-roll and release. */
  private isSpeechAt(time: number): boolean {
    const lines = this.film.dialogue;
    if (!lines.length) return false;
    let i = Math.min(this.dialogueIndex, lines.length - 1);
    while (i > 0 && lines[i].start > time) i -= 1;
    while (i < lines.length - 1 && lines[i + 1].start <= time + 0.2) i += 1;
    this.dialogueIndex = i;
    for (let k = Math.max(0, i - 1); k <= Math.min(lines.length - 1, i + 1); k += 1) {
      const line = lines[k];
      if (line.speaker === 'CORO') continue;
      if (time >= line.start - 0.2 && time <= line.end + 0.3) return true;
    }
    return false;
  }

  /** Music dips ~7 dB and loses presence under speech; ambience dips ~4 dB. */
  private updateDucking(time: number): void {
    if (!this.context || !this.architecture) return;
    const speech = this.voicesEnabled && this.isSpeechAt(time);
    if (speech === this.ducked) return;
    this.ducked = speech;
    const now = this.context.currentTime;
    const tc = speech ? 0.08 : 0.5;
    const a = this.architecture;
    a.musicDuck.gain.setTargetAtTime(speech ? 0.45 : 1, now, tc);
    a.ambienceDuck.gain.setTargetAtTime(speech ? 0.62 : 1, now, tc);
    a.speechPocket.gain.setTargetAtTime(speech ? -6 : 0, now, tc);
  }

  private applyVolume(): void {
    if (!this.context || !this.architecture) return;
    const value = this.muted ? 0 : this.volume;
    this.architecture.master.gain.setTargetAtTime(value, this.context.currentTime, 0.08);
  }

  private ambienceAt(time: number): AmbienceId {
    let current: AmbienceId = 'silence';
    for (const event of this.film.ambiences) {
      if (event.time <= time) current = event.ambience;
      else break;
    }
    return current;
  }

  private setAmbience(ambience: AmbienceId, immediate: boolean): void {
    this.currentAmbience = ambience;
    if (!this.context || !this.layers) return;
    const preset = PRESETS[ambience] ?? PRESETS.silence;
    const now = this.context.currentTime;
    const timeConstant = immediate ? 0.04 : 0.9;

    const set = (layer: AmbientLayer, value: number) => {
      layer.gain.gain.setTargetAtTime(Math.max(0, value), now, timeConstant);
    };

    const room = ROOMS[ambience] ?? ROOMS.silence;
    if (this.architecture) {
      this.architecture.reverbGain.gain.setTargetAtTime(room[0], now, timeConstant * 1.5);
      this.architecture.sfxSend.gain.setTargetAtTime(room[1], now, timeConstant * 1.5);
    }

    set(this.layers.wind, preset.wind * 0.05);
    set(this.layers.city, preset.city * 0.055);
    set(this.layers.crickets, preset.crickets * 0.022);
    set(this.layers.water, preset.water * 0.028);
    set(this.layers.hum, preset.hum * 0.018);
    set(this.layers.air, preset.air * 0.022);
  }

  private createAmbienceLayers(
    context: AudioContext,
    noise: AudioBuffer,
  ): Record<'wind' | 'city' | 'crickets' | 'water' | 'hum' | 'air', AmbientLayer> {
    const ambience = this.architecture!.ambience;

    const makeNoiseLayer = (
      filterType: BiquadFilterType,
      frequency: number,
      q: number,
      pan: number,
    ): AmbientLayer => {
      const source = context.createBufferSource();
      source.buffer = noise;
      source.loop = true;
      const filter = context.createBiquadFilter();
      filter.type = filterType;
      filter.frequency.value = frequency;
      filter.Q.value = q;
      const gain = context.createGain();
      gain.gain.value = 0;
      const panner = context.createStereoPanner();
      panner.pan.value = pan;
      source.connect(filter);
      filter.connect(gain);
      gain.connect(panner);
      panner.connect(ambience);
      source.start();
      return { gain, sources: [source] };
    };

    const wind = makeNoiseLayer('bandpass', 430, 0.55, -0.2);
    const city = makeNoiseLayer('lowpass', 240, 0.8, 0.15);
    const water = makeNoiseLayer('bandpass', 950, 0.7, -0.35);
    const air = makeNoiseLayer('highpass', 1600, 0.5, 0.25);

    const humGain = context.createGain();
    humGain.gain.value = 0;
    const hum = context.createOscillator();
    hum.type = 'sine';
    hum.frequency.value = 55;
    const humSecond = context.createOscillator();
    humSecond.type = 'sine';
    humSecond.frequency.value = 82.5;
    const humSecondGain = context.createGain();
    humSecondGain.gain.value = 0.35;
    hum.connect(humGain);
    humSecond.connect(humSecondGain);
    humSecondGain.connect(humGain);
    humGain.connect(ambience);
    hum.start();
    humSecond.start();

    const cricketGain = context.createGain();
    cricketGain.gain.value = 0;
    const cricketBus = context.createGain();
    cricketBus.gain.value = 0.5;
    const cricketTremolo = context.createOscillator();
    cricketTremolo.type = 'sine';
    cricketTremolo.frequency.value = 13.5;
    const tremoloGain = context.createGain();
    tremoloGain.gain.value = 0.45;
    cricketTremolo.connect(tremoloGain);
    tremoloGain.connect(cricketBus.gain);
    cricketTremolo.start();

    const cricketOscillators: AudioScheduledSourceNode[] = [cricketTremolo];
    for (const [frequency, pan] of [
      [4280, -0.4],
      [4620, 0.35],
      [3890, 0.1],
    ] as const) {
      const oscillator = context.createOscillator();
      oscillator.type = 'triangle';
      oscillator.frequency.value = frequency;
      const oscGain = context.createGain();
      oscGain.gain.value = 0.16;
      const panner = context.createStereoPanner();
      panner.pan.value = pan;
      oscillator.connect(oscGain);
      oscGain.connect(panner);
      panner.connect(cricketBus);
      oscillator.start();
      cricketOscillators.push(oscillator);
    }

    cricketBus.connect(cricketGain);
    cricketGain.connect(ambience);

    return {
      wind,
      city,
      water,
      air,
      hum: { gain: humGain, sources: [hum, humSecond] },
      crickets: { gain: cricketGain, sources: cricketOscillators },
    };
  }

  private trackMusic(source: AudioScheduledSourceNode): void {
    this.activeMusic.add(source);
    source.addEventListener('ended', () => this.activeMusic.delete(source));
  }

  private stopActiveSources(): void {
    for (const source of this.activeMusic) {
      try {
        source.stop();
      } catch {
        // Already stopped.
      }
    }
    this.activeMusic.clear();
    this.sfx?.stopAll();
  }

  private firstIndexAtOrAfter<T extends { time: number }>(items: T[], time: number): number {
    let low = 0;
    let high = items.length;
    while (low < high) {
      const middle = (low + high) >> 1;
      if (items[middle].time < time) low = middle + 1;
      else high = middle;
    }
    return low;
  }
}
