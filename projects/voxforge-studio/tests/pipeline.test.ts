import { describe, expect, it } from 'vitest';
import {
  concatChunksWithPauses,
  encodeWavBlob,
  normalizeAndLimit,
  resampleLinear,
} from '../src/audio/dsp';
import { encodePcmToMp3 } from '../src/audio/mp3Encoder';
import { MP3_PRESETS } from '../src/audio/mp3Presets';
import {
  cleanTextForSpeech,
  splitIntoSpeechChunks,
  stripMarkdownToSpeech,
} from '../src/parsers/chunker';
import { parseMarkdownText } from '../src/parsers/documentParser';
import { parseWavToFloat32 } from '../src/tts/voices';

describe('VoxForge Studio — Document Parsing, DSP Mastering & Multi-Compression MP3', () => {
  it('cleans PDF line hyphenation, strips Markdown code blocks, and splits sections cleanly', () => {
    expect(cleanTextForSpeech('inter-\nnational text — with https://example.com link')).toBe(
      'international text, with link',
    );

    const md = `# Chapter One\nHello **world**! See [docs](https://a.b).\n\n\`\`\`js\nconsole.log('skip');\n\`\`\`\n\n## Chapter Two\nSecond sentence here. Another sentence follows.`;
    const doc = parseMarkdownText(md, 'Test Book');
    expect(doc.sections.length).toBe(2);
    expect(doc.sections[0].title).toBe('Chapter One');
    expect(stripMarkdownToSpeech(md)).not.toContain('console.log');

    const chunks = splitIntoSpeechChunks(doc.sections, 80, 700);
    expect(chunks.length).toBeGreaterThanOrEqual(2);
    for (const c of chunks) {
      expect(c.text.length).toBeLessThanOrEqual(85);
    }
  });

  it('masters PCM audio, round-trips WAV parsing, and encodes valid MP3 across multiple bitrates & sizes', async () => {
    const sampleRate = 24000;
    const durationSec = 2.0;
    const pcm = new Float32Array(sampleRate * durationSec);
    for (let i = 0; i < pcm.length; i++) {
      pcm[i] = Math.sin((2 * Math.PI * 320 * i) / sampleRate) * 0.25;
    }

    const merged = concatChunksWithPauses([{ pcm, pauseAfterMs: 250 }], sampleRate, false);
    expect(merged.length).toBe(pcm.length);

    const mastered = normalizeAndLimit(merged, -16, 0.94);
    let peak = 0;
    for (let i = 0; i < mastered.length; i++) peak = Math.max(peak, Math.abs(mastered[i]));
    expect(peak).toBeGreaterThan(0.15);
    expect(peak).toBeLessThanOrEqual(0.95);

    const resampled = resampleLinear(mastered, 24000, 16000);
    expect(resampled.length).toBeCloseTo(16000 * durationSec, -1);

    const wavBlob = encodeWavBlob(mastered, sampleRate);
    const parsedWav = parseWavToFloat32(await wavBlob.arrayBuffer());
    expect(parsedWav.sampleRate).toBe(sampleRate);
    expect(parsedWav.pcm.length).toBe(mastered.length);

    const ultra = encodePcmToMp3(mastered, sampleRate, MP3_PRESETS[0], false); // 32 kbps
    const pocket = encodePcmToMp3(mastered, sampleRate, MP3_PRESETS[1], false); // 64 kbps
    const master = encodePcmToMp3(mastered, sampleRate, MP3_PRESETS[4], false); // 192 kbps

    expect(ultra.bytes).toBeGreaterThan(2000);
    expect(ultra.bytes).toBeLessThan(pocket.bytes);
    expect(pocket.bytes).toBeLessThan(master.bytes);
    expect(ultra.compressionRatio).toBeGreaterThan(5);
  }, 30000);
});
