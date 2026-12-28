import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { compileScreenplay } from '../src/data/compileScreenplay';
import type { CameraCuesData, ScreenplayData } from '../src/data/types';

const root = path.resolve(__dirname, '..');
const readJson = (relative: string) =>
  JSON.parse(readFileSync(path.join(root, relative), 'utf8'));

const screenplay = readJson('src/data/screenplay.json') as ScreenplayData;
const cues = readJson('src/data/camera-cues.json') as CameraCuesData;
interface CaptionsFixture {
  language: string;
  title: string;
  duration: number;
  captions: Array<{
    start: number;
    end: number;
    speaker: string;
    text: string;
    beatId: string;
    actId: string;
  }>;
}
const captionsFile = readJson('src/subtitles/captions.it.json') as CaptionsFixture;
const captionsEn = readJson('src/subtitles/captions.en.json') as CaptionsFixture;

const film = compileScreenplay(screenplay, cues);

describe('file captions generato', () => {
  it('è in italiano e allineato al film', () => {
    expect(captionsFile.language).toBe('it');
    expect(captionsFile.title).toBe("L'INVENTARIO DELLA LUNA");
    expect(captionsFile.duration).toBeCloseTo(film.duration, 2);
    expect(captionsFile.captions).toHaveLength(film.captions.length);
  });

  it('corrisponde esattamente alla sceneggiatura compilata', () => {
    captionsFile.captions.forEach((caption, index) => {
      const source = film.captions[index];
      expect(caption.speaker).toBe(source.speaker);
      expect(caption.text).toBe(source.text);
      expect(caption.start).toBeCloseTo(source.start, 3);
      expect(caption.end).toBeCloseTo(source.end, 3);
    });
  });

  it('non contiene testi vuoti e usa solo speaker del copione', () => {
    const known = new Set([
      'ASTOLFO',
      'GIOVANNI',
      'INDICE',
      'ORLANDO',
      'PASTORE',
      'CORO',
      'DIMENTICATORE',
    ]);
    for (const caption of captionsFile.captions) {
      expect(caption.text.trim().length).toBeGreaterThan(0);
      expect(caption.end).toBeGreaterThan(caption.start);
      expect(known.has(caption.speaker)).toBe(true);
    }
  });

  it('include i monologhi e la canzone del carnevale', () => {
    const corpus = captionsFile.captions.map((c) => c.text).join('\n');
    expect(corpus).toContain('Non si alzi: tanto io sono già per terra');
    expect(corpus).toContain('Catalogo tutto');
    expect(corpus).toContain('Ho perso l\'ombrello in mezzo al mare');
    expect(corpus).toContain('La Luna l\'ha messo via!');
    expect(corpus).toContain('Guardatevi le mani');
  });
});

describe('sottotitoli inglesi', () => {
  it('hanno la stessa struttura, timing e parlanti della versione italiana', () => {
    expect(captionsEn.language).toBe('en');
    expect(captionsEn.title).toBe("L'INVENTARIO DELLA LUNA");
    expect(captionsEn.duration).toBeCloseTo(film.duration, 2);
    expect(captionsEn.captions).toHaveLength(film.captions.length);
    captionsEn.captions.forEach((caption, index) => {
      const source = film.captions[index];
      expect(caption.speaker).toBe(source.speaker);
      expect(caption.actId).toBe(source.actId);
      expect(caption.beatId).toBe(source.beatId);
      expect(caption.start).toBeCloseTo(source.start, 3);
      expect(caption.end).toBeCloseTo(source.end, 3);
      expect(caption.text.trim().length).toBeGreaterThan(0);
      // la traduzione è stata fatta su questa battuta del copione, non su una vecchia
      expect((caption as { source?: string }).source, `sottotitolo ${index}`).toBe(source.text);
    });
  });

  it('traduce i passaggi chiave del film', () => {
    const corpus = captionsEn.captions.map((c) => c.text).join('\n');
    expect(corpus).toContain("Don't get up: I'm already on the ground anyway");
    expect(corpus).toContain('I catalogue everything');
    expect(corpus).toContain('I lost my umbrella in the middle of the sea');
    expect(corpus).toContain('but the Moon put it away!');
    expect(corpus).toContain('Look at your hands');
  });

  it('non lascia intere battute in italiano', () => {
    let identical = 0;
    captionsFile.captions.forEach((caption, index) => {
      if (captionsEn.captions[index]!.text === caption.text) identical += 1;
    });
    // Solo nomi propri / esclamazioni corte restano identici.
    expect(identical).toBeLessThan(12);
  });
});
