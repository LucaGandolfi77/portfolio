import type { SpeakerId } from '../data/types';
import { t } from '../i18n';
import type { Lang } from '../i18n';

import { VOICE_PROFILES } from '../data/voices';

const PRESETS = VOICE_PROFILES;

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

    const matching = voices.filter(
      (voice) => voice.lang.toLowerCase().startsWith(this.lang) && !NOVELTY.test(voice.name),
    );
    this.selectedVoice = pickVoice(matching, this.lang);
  }
}

/** macOS joke and robot voices: alphabetically first in English, never right for a film. */
const NOVELTY =
  /^(Albert|Bad News|Bahh|Bells|Boing|Bubbles|Cellos|Good News|Jester|Organ|Superstar|Trinoids|Whisper|Wobble|Zarvox|Junior|Ralph|Fred|Kathy|Eddy|Flo|Grandma|Grandpa|Reed|Rocko|Sandy|Shelley)\b/i;

const PREFERRED: Record<Lang, readonly string[]> = {
  it: ['Alice', 'Federica', 'Luca', 'Paola', 'Google italiano', 'Elsa', 'Isabella', 'Cosimo'],
  en: ['Daniel', 'Samantha', 'Karen', 'Moira', 'Serena', 'Alex', 'Google UK English', 'Google US English', 'Aria', 'Jenny', 'Guy'],
};

/** Best natural voice: enhanced/premium first, then known good names, then local ones. */
export function pickVoice(voices: readonly SpeechSynthesisVoice[], lang: Lang): SpeechSynthesisVoice | null {
  if (voices.length === 0) return null;
  const score = (voice: SpeechSynthesisVoice): number => {
    const rank = PREFERRED[lang].findIndex((name) => voice.name.includes(name));
    return (/(Enhanced|Premium|Natural|Neural)/i.test(voice.name) ? 100 : 0)
      + (rank >= 0 ? 50 - rank : 0)
      + (voice.localService ? 5 : 0);
  };
  return [...voices].sort((x, y) => score(y) - score(x))[0] ?? null;
}
