import type { SpeakerId } from '../data/types';
import { t } from '../i18n';
import type { Lang } from '../i18n';

interface VoicePreset {
  rate: number;
  pitch: number;
  volume: number;
}

const PRESETS: Record<SpeakerId, VoicePreset> = {
  ASTOLFO: { rate: 1.14, pitch: 1.28, volume: 0.95 },
  GIOVANNI: { rate: 0.86, pitch: 0.7, volume: 0.95 },
  INDICE: { rate: 0.96, pitch: 1.36, volume: 0.92 },
  ORLANDO: { rate: 0.76, pitch: 0.55, volume: 1.0 },
  PASTORE: { rate: 0.8, pitch: 0.62, volume: 0.95 },
  CORO: { rate: 0.9, pitch: 1.15, volume: 0.7 },
  DIMENTICATORE: { rate: 0.55, pitch: 0.3, volume: 0.95 },
};

export class VoiceSynth {
  private enabled = true;
  private volume = 0.8;
  private muted = false;
  private current: SpeechSynthesisUtterance | null = null;
  private voices: SpeechSynthesisVoice[] = [];
  private available = false;
  private selectedVoice: SpeechSynthesisVoice | null = null;
  private lang: Lang = 'it';

  constructor() {
    this.refresh();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.addEventListener?.('voiceschanged', () => this.refresh());
      window.setTimeout(() => this.refresh(), 500);
    }
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) this.cancel();
  }

  setVolume(volume: number): void {
    this.volume = Math.min(1, Math.max(0, volume));
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (muted) this.cancel();
  }

  setLanguage(lang: Lang): void {
    if (this.lang === lang) return;
    this.lang = lang;
    this.cancel();
    this.refresh();
  }

  get isAvailable(): boolean {
    return this.available;
  }

  get status(): string {
    if (!this.available) return t('voice.unavailable');
    if (!this.enabled) return t('voice.disabled');
    return this.selectedVoice ? t('voice.selected', { name: this.selectedVoice.name }) : t('voice.system');
  }

  speak(text: string, speaker: SpeakerId): boolean {
    if (speaker === 'CORO') return false; // the chorus is carried by music & crowd sound
    if (!this.enabled || this.muted || !this.available || typeof window === 'undefined') {
      return false;
    }
    if (!('speechSynthesis' in window)) return false;
    this.cancel();

    const preset = PRESETS[speaker];
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = this.lang === 'it' ? 'it-IT' : 'en-US';
    utterance.rate = preset.rate;
    utterance.pitch = preset.pitch;
    utterance.volume = Math.min(1, preset.volume * this.volume);
    if (this.selectedVoice) utterance.voice = this.selectedVoice;

    utterance.onend = () => {
      if (this.current === utterance) this.current = null;
    };
    utterance.onerror = () => {
      if (this.current === utterance) this.current = null;
    };

    this.current = utterance;
    try {
      window.speechSynthesis.speak(utterance);
      return true;
    } catch {
      this.current = null;
      return false;
    }
  }

  cancel(): void {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Speech synthesis can throw in some embedded browsers.
    }
    this.current = null;
  }

  private refresh(): void {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      this.available = false;
      return;
    }

    const voices = window.speechSynthesis.getVoices() ?? [];
    this.voices = voices;
    this.available = voices.length > 0;

    const matching = voices.filter((voice) => voice.lang.toLowerCase().startsWith(this.lang));
    this.selectedVoice = matching.length
      ? (matching.find((voice) => voice.localService) ?? matching[0] ?? null)
      : null;
  }
}
