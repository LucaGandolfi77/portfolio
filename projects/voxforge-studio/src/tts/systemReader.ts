import type { SpeechChunk } from '../parsers/chunker';

/**
 * "Leggi subito": reads aloud with the voices already installed on the device.
 * Nothing to download, but the Web Speech API gives no access to the audio, so there is no MP3.
 */

/** WebKit sometimes drops an utterance spoken right after cancel(): leave it a moment. */
const CANCEL_SETTLE_MS = 200;

export type ReaderState = 'idle' | 'playing' | 'paused';

export interface ReaderDeps {
  synth: Pick<SpeechSynthesis, 'speak' | 'cancel' | 'getVoices'>;
  createUtterance: (text: string) => SpeechSynthesisUtterance;
}

// Apple's old Eloquence voices: installed everywhere, but robotic. Offer them last.
const ROBOTIC = /^(eddy|flo|grandma|grandpa|reed|rocko|sandy|shelley)\b/i;
// Everyday narrators. Anything else may be a macOS novelty voice (Bells, Bubbles...), whose names are localised.
const NARRATOR = /^(alice|federica|emma|paola|luca|samantha|alex|daniel|karen|moira|tessa|rishi|serena|microsoft|google)\b/i;
const HIGH_QUALITY = /siri|premium|enhanced|natural|neural|ottimizzata/i;

function voiceRank(v: SpeechSynthesisVoice): number {
  if (HIGH_QUALITY.test(`${v.name} ${v.voiceURI}`)) return 0;
  if (NARRATOR.test(v.name)) return 1;
  return ROBOTIC.test(v.name) ? 3 : 2;
}

/** On-device voices for a language, best first. Remote voices would send the book to a server. */
export function localVoicesFor(voices: SpeechSynthesisVoice[], lang: string): SpeechSynthesisVoice[] {
  const base = lang.toLowerCase().split(/[-_]/)[0];
  const seen = new Set<string>();
  return voices
    .filter((v) => v.localService === true && v.lang.toLowerCase().split(/[-_]/)[0] === base)
    .filter((v) => !seen.has(v.voiceURI) && seen.add(v.voiceURI))
    .sort((a, b) => voiceRank(a) - voiceRank(b));
}

export class SystemReader {
  state: ReaderState = 'idle';
  index = 0;
  error = '';
  rate = 1;
  onChange: () => void = () => {};

  private chunks: SpeechChunk[] = [];
  private voice: SpeechSynthesisVoice | null = null;
  private run = 0; // events from a cancelled utterance carry an old run number and are ignored
  private cancelledAt = -Infinity;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private current: SpeechSynthesisUtterance | null = null; // Chrome drops events of collected utterances

  constructor(private deps: ReaderDeps) {}

  get total(): number {
    return this.chunks.length;
  }

  get sectionTitle(): string {
    return this.chunks[this.index]?.sectionTitle ?? '';
  }

  start(chunks: SpeechChunk[], voice: SpeechSynthesisVoice): void {
    // Checked again here: the book must never reach a remote voice.
    if (!voice.localService || chunks.length === 0) return;
    this.halt();
    this.chunks = chunks;
    this.voice = voice;
    this.index = 0;
    this.error = '';
    this.state = 'playing';
    this.speakWhenSettled();
  }

  /** Android treats speechSynthesis.pause() as a stop, so pause cancels and resume restarts the sentence. */
  pause(): void {
    if (this.state !== 'playing') return;
    this.halt();
    this.state = 'paused';
    this.onChange();
  }

  resume(): void {
    if (this.state !== 'paused') return;
    this.state = 'playing';
    this.speakWhenSettled();
  }

  stop(): void {
    if (this.state === 'idle') return;
    this.halt();
    this.state = 'idle';
    this.index = 0;
    this.onChange();
  }

  setVoice(voice: SpeechSynthesisVoice): void {
    if (!voice.localService) return;
    this.voice = voice;
    if (this.state !== 'playing') return;
    this.halt();
    this.speakWhenSettled();
  }

  private halt(): void {
    this.run++;
    clearTimeout(this.timer);
    if (this.current) {
      this.deps.synth.cancel();
      this.cancelledAt = Date.now();
    }
    this.current = null;
  }

  private speakWhenSettled(): void {
    const wait = this.cancelledAt + CANCEL_SETTLE_MS - Date.now();
    if (wait <= 0) return this.speakCurrent(); // first play stays inside the tap, as iOS requires
    this.timer = setTimeout(() => this.speakCurrent(), wait);
    this.onChange();
  }

  private speakCurrent(): void {
    const run = this.run;
    const chunk = this.chunks[this.index];
    const u = this.deps.createUtterance(chunk.text);
    u.voice = this.voice;
    u.lang = this.voice!.lang;
    u.rate = this.rate;
    u.onend = () => {
      if (run !== this.run) return;
      this.current = null;
      if (this.index + 1 >= this.chunks.length) {
        this.stop();
        return;
      }
      this.index++;
      this.onChange();
      this.timer = setTimeout(() => this.speakCurrent(), chunk.pauseAfterMs);
    };
    u.onerror = (e) => {
      if (run !== this.run) return;
      this.error = e.error;
      this.stop();
    };
    this.current = u;
    this.deps.synth.speak(u);
    this.onChange();
  }
}
