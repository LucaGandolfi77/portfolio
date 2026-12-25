import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SpeechChunk } from '../src/parsers/chunker';
import { SystemReader, localVoicesFor } from '../src/tts/systemReader';

const voice = (name: string, lang = 'it-IT', localService = true) =>
  ({ name, lang, localService, voiceURI: `${name}-${lang}`, default: false }) as SpeechSynthesisVoice;
const chunk = (index: number): SpeechChunk => ({ index, text: `Frase ${index}.`, pauseAfterMs: 100, sectionTitle: 'Uno' });

describe('localVoicesFor', () => {
  it('never offers remote voices and puts the robotic ones last', () => {
    const list = [voice('Google italiano', 'it-IT', false), voice('Eddy'), voice('Alice'), voice('Alice'), voice('Federica (Premium)', 'it_IT'), voice('Samantha', 'en-US')];
    expect(localVoicesFor(list, 'it').map((v) => v.name)).toEqual(['Federica (Premium)', 'Alice', 'Eddy']);
  });

  it('prefers a normal narrator to the macOS novelty voices', () => {
    const list = [voice('Albert', 'en-US'), voice('Bollicine', 'en-US'), voice('Samantha', 'en-US')];
    expect(localVoicesFor(list, 'en-GB')[0].name).toBe('Samantha');
  });
});

describe('SystemReader', () => {
  let spoken: SpeechSynthesisUtterance[];
  let cancel: ReturnType<typeof vi.fn>;
  let reader: SystemReader;
  const end = (i: number) => spoken[i].onend!({} as SpeechSynthesisEvent);

  beforeEach(() => {
    vi.useFakeTimers();
    spoken = [];
    cancel = vi.fn();
    reader = new SystemReader({
      synth: { speak: (u: SpeechSynthesisUtterance) => void spoken.push(u), cancel: cancel as unknown as () => void, getVoices: () => [] },
      createUtterance: (text) => ({ text }) as SpeechSynthesisUtterance,
    });
  });
  afterEach(() => vi.useRealTimers());

  it('reads every sentence in order, then goes back to idle', () => {
    reader.start([chunk(0), chunk(1)], voice('Alice'));
    end(0);
    vi.advanceTimersByTime(100);
    expect(spoken.map((u) => u.text)).toEqual(['Frase 0.', 'Frase 1.']);
    end(1);
    expect(reader.state).toBe('idle');
  });

  it('resumes from the paused sentence and ignores late events of the cancelled one', () => {
    reader.start([chunk(0), chunk(1), chunk(2)], voice('Alice'));
    end(0);
    vi.advanceTimersByTime(100);
    reader.pause();
    end(1);
    vi.advanceTimersByTime(1000);
    expect(reader.state).toBe('paused');
    expect(spoken).toHaveLength(2);
    reader.resume();
    vi.advanceTimersByTime(200);
    expect(spoken[2].text).toBe('Frase 1.');
  });

  it('waits a moment after a cancel before speaking with the new voice', () => {
    reader.start([chunk(0)], voice('Alice'));
    reader.setVoice(voice('Federica'));
    expect(spoken).toHaveLength(1);
    vi.advanceTimersByTime(200);
    expect(spoken[1].voice!.name).toBe('Federica');
  });

  it('stays silent when paused in the gap between two sentences', () => {
    reader.start([chunk(0), chunk(1)], voice('Alice'));
    end(0);
    reader.pause();
    vi.advanceTimersByTime(1000);
    expect(spoken).toHaveLength(1);
  });

  it('refuses a remote voice', () => {
    reader.start([chunk(0)], voice('Google italiano', 'it-IT', false));
    expect(spoken).toHaveLength(0);
    expect(reader.state).toBe('idle');
  });

  it('reports a speech error and stops', () => {
    reader.start([chunk(0)], voice('Alice'));
    spoken[0].onerror!({ error: 'synthesis-failed' } as SpeechSynthesisErrorEvent);
    expect(reader.state).toBe('idle');
    expect(reader.error).toBe('synthesis-failed');
  });
});
