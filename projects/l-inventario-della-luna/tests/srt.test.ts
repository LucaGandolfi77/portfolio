import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { captionsToSrt, formatSrtTime } from '../src/subtitles/srt';
import type { Caption } from '../src/data/types';

const root = path.resolve(__dirname, '..');

const captions: Caption[] = [
  {
    start: 1.2,
    end: 3.45,
    speaker: 'ASTOLFO',
    text: 'Mi chiamo Astolfo.',
    scene: 'valley',
    actId: 'atto1',
    beatId: 'a1_05_astolfo_monologo_1',
  },
  {
    start: 4,
    end: 6.001,
    speaker: 'GIOVANNI',
    text: 'La Luna non è un posto, Astolfo. È un magazzino.',
    scene: 'ascent',
    actId: 'atto2',
    beatId: 'a2_02_lezione',
  },
];

describe('esportazione SRT', () => {
  it('formatta i tempi con millisecondi', () => {
    expect(formatSrtTime(0)).toBe('00:00:00,000');
    expect(formatSrtTime(61.234)).toBe('00:01:01,234');
    expect(formatSrtTime(3661.99)).toBe('01:01:01,990');
  });

  it('genera un file SRT valido con speaker e testo', () => {
    const srt = captionsToSrt(captions);
    expect(srt).toContain('1\n00:00:01,200 --> 00:00:03,450\nASTOLFO: Mi chiamo Astolfo.');
    expect(srt).toContain(
      '2\n00:00:04,000 --> 00:00:06,001\nGIOVANNI: La Luna non è un posto, Astolfo. È un magazzino.',
    );
    expect(srt.trim().endsWith('È un magazzino.')).toBe(true);
  });

  it('il file statico pubblico italiano esiste ed è coerente col film', () => {
    const srt = readFileSync(path.join(root, 'public/assets/captions.it.srt'), 'utf8');
    expect(srt.startsWith('1\n00:00:')).toBe(true);
    expect(srt).toContain('ASTOLFO: Astolfo, piacere.');
    expect(srt).toContain('DIMENTICATORE: ...non rema...');
    expect(srt).toContain('DIMENTICATORE: Lume...');
    expect(srt).toContain('ORLANDO: Sei ancora matto?');
    expect(srt).toContain('ASTOLFO: Sempre.');
    expect(srt).toContain('ORLANDO: Meno male.');
    expect(srt).toContain('ASTOLFO: Buongiorno, Terra. Buongiorno, Luna. A domani.');
  });

  it('il file statico pubblico inglese esiste ed è coerente col film', () => {
    const srt = readFileSync(path.join(root, 'public/assets/captions.en.srt'), 'utf8');
    expect(srt.startsWith('1\n00:00:')).toBe(true);
    expect(srt).toContain("ASTOLFO: Astolfo, pleased to meet you. Don't get up");
    expect(srt).toContain('ORLANDO: Are you still mad?');
    expect(srt).toContain('ASTOLFO: Always.');
    expect(srt).toContain('ORLANDO: Thank goodness.');
    expect(srt).toContain('ASTOLFO: Good morning, Earth. Good morning, Moon. See you tomorrow.');
    expect(srt.split('\n\n').filter((block) => block.trim()).length).toBe(218);
  });
});
