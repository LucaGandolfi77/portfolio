import { describe, expect, it } from 'vitest';
import { pickVoice } from '../src/audio/VoiceSynth';

const voice = (name: string, lang: string, localService = true) =>
  ({ name, lang, localService, default: false, voiceURI: name }) as SpeechSynthesisVoice;

describe('scelta della voce di sistema', () => {
  it('preferisce una voce naturale a quella che viene prima in ordine alfabetico', () => {
    const en = [voice('Aaron', 'en-US'), voice('Daniel', 'en-GB'), voice('Samantha', 'en-US')];
    expect(pickVoice(en, 'en')?.name).toBe('Daniel');
  });

  it('mette davanti le voci migliorate e funziona senza nomi noti', () => {
    expect(pickVoice([voice('Alice', 'it-IT'), voice('Federica (Enhanced)', 'it-IT')], 'it')?.name).toBe('Federica (Enhanced)');
    expect(pickVoice([voice('Sconosciuta', 'it-IT', false), voice('Locale', 'it-IT')], 'it')?.name).toBe('Locale');
    expect(pickVoice([], 'it')).toBeNull();
  });
});
