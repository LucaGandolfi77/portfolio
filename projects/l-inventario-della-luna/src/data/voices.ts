import type { SpeakerId } from './types';

/**
 * Voice profiles shared by the screenplay compiler (caption timing) and the
 * speech synthesiser, so a slow voice always gets a longer caption window and
 * is never cut off by the next line.
 *
 * `rate`/`pitch` feed SpeechSynthesisUtterance. The timing model below was
 * fitted on all 211 spoken lines rendered offline by the macOS Italian system
 * voice (Alice) at each speaker's rate: Italian TTS paces by syllable, and a
 * sentence end or a comma adds a pause that stretches with a slower rate.
 */
export interface VoiceProfile {
  rate: number;
  pitch: number;
  volume: number;
}

/** Seconds per syllable at rate 1 (fitted). */
export const SYLLABLE_SECONDS = 0.142;
/** Pause after . ! ? … at rate 1 (fitted). */
export const STOP_SECONDS = 0.36;
/** Pause after , ; : — « » at rate 1 (fitted). */
export const COMMA_SECONDS = 0.34;
/** Headroom so ~95% of lines end inside their window even before the gap to the next line. */
export const LINE_MARGIN = 0.3;

export const VOICE_PROFILES: Record<SpeakerId, VoiceProfile> = {
  // quick, bright, always half a step ahead of himself
  ASTOLFO: { rate: 1.08, pitch: 1.22, volume: 0.95 },
  // old, dry, unhurried
  GIOVANNI: { rate: 0.9, pitch: 0.72, volume: 0.95 },
  // clipped, precise, high
  INDICE: { rate: 1.0, pitch: 1.34, volume: 0.92 },
  // heavy, broken
  ORLANDO: { rate: 0.86, pitch: 0.58, volume: 1.0 },
  // plain, rural, steady
  PASTORE: { rate: 0.92, pitch: 0.66, volume: 0.95 },
  // carried by the music and crowd: never spoken by the synthesiser
  CORO: { rate: 1.0, pitch: 1.15, volume: 0.7 },
  // vast and slow
  DIMENTICATORE: { rate: 0.7, pitch: 0.3, volume: 0.95 },
};

export function estimateSpokenDuration(text: string, speaker?: SpeakerId): number {
  const clean = text.trim();
  if (!clean) return 0.9;
  const rate = speaker ? VOICE_PROFILES[speaker].rate : 1;
  const syllables = (clean.match(/[aeiouàèéìíòóùú]+/gi) ?? []).length;
  const stops = (clean.match(/[.!?…]+/g) ?? []).length;
  const commas = (clean.match(/[,;:—«»]/g) ?? []).length;
  const seconds = (syllables * SYLLABLE_SECONDS + stops * STOP_SECONDS + commas * COMMA_SECONDS) / rate + LINE_MARGIN;
  return Math.round(Math.max(0.85, seconds) * 1000) / 1000;
}
