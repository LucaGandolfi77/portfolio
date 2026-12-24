import { describe, expect, it } from 'vitest';
import { PIPER_VOICES } from '../src/tts/voices';
import { cleanTextForSpeech, splitIntoSpeechChunks } from '../src/parsers/chunker';
import {
  guessLanguage,
  italianCardinal,
  italianOrdinal,
  normalizeItalian,
  romanToInt,
} from '../src/parsers/italianNormalizer';

describe('Italian text cleaning', () => {
  it('turns dialogue and aside dashes into pauses, never the English word "to"', () => {
    const out = cleanTextForSpeech('Il papà – scusate, il nonno – sorrise.\n— Ancora? — rispose lei.');
    expect(out).not.toMatch(/\bto\b/);
    expect(out).toBe('Il papà, scusate, il nonno, sorrise.\nAncora? rispose lei.');
    expect(cleanTextForSpeech('pagine 10–12')).toBe('pagine 10-12');
  });

  it('joins PDF line-break hyphens next to accented letters', () => {
    expect(cleanTextForSpeech('cit-\ntà e perch-\né')).toBe('città e perché');
    expect(cleanTextForSpeech('Bian-\nchi')).toBe('Bianchi');
    // a capital after the break is a real compound, keep the hyphen
    expect(cleanTextForSpeech('Emilia-\nRomagna')).toBe('Emilia-\nRomagna');
  });
});

describe('Italian normaliser', () => {
  it('builds cardinals and ordinals', () => {
    expect(italianCardinal(21)).toBe('ventuno');
    expect(italianCardinal(23)).toBe('ventitré');
    expect(italianCardinal(188)).toBe('centottantotto');
    expect(italianCardinal(2026)).toBe('duemilaventisei');
    expect(italianOrdinal(1)).toBe('primo');
    expect(italianOrdinal(14)).toBe('quattordicesimo');
    expect(italianOrdinal(19)).toBe('diciannovesimo');
    expect(italianOrdinal(23)).toBe('ventitreesimo');
    expect(italianOrdinal(26)).toBe('ventiseiesimo');
    expect(romanToInt('XIX')).toBe(19);
    expect(romanToInt('IIII')).toBeNull();
  });

  it('expands dates, times, money, abbreviations and Roman numerals', () => {
    expect(normalizeItalian('Il treno parte il 21/06/2026 alle 7:45.')).toBe(
      'Il treno parte il 21 giugno 2026 alle 7 e 45.',
    );
    expect(normalizeItalian('Il 1/3/2025 alle 18:00')).toBe('Il primo marzo 2025 alle 18');
    expect(normalizeItalian('un caffè da 1,50 € e un tè a 3,20 euro, totale € 4,70')).toBe(
      'un caffè da un euro e 50 e un tè a 3 euro e 20, totale 4 euro e 70',
    );
    expect(normalizeItalian('Il dott. Rossi e la sig.ra Bianchi, pag. 3, art. 21')).toBe(
      'Il dottor Rossi e la signora Bianchi, pagina 3, articolo 21',
    );
    expect(normalizeItalian('mele, pere ecc. Poi basta, ecc., davvero')).toBe(
      'mele, pere eccetera. Poi basta, eccetera, davvero',
    );
    expect(normalizeItalian('Capitolo I. Lesse il cap. XIV.')).toBe('Capitolo primo. Lesse il capitolo quattordicesimo.');
    expect(normalizeItalian('Nel XIX secolo Luigi XIV e Giovanni XXIII')).toBe(
      'Nel diciannovesimo secolo Luigi quattordicesimo e Giovanni ventitreesimo',
    );
    // the plural article "I" and ordinary capitals stay as they are
    expect(normalizeItalian('I ragazzi lessero il libro. Marco DI')).toBe('I ragazzi lessero il libro. Marco DI');
  });

  it('applies the Italian rules only for Italian voices', () => {
    const sections = [{ id: 's', title: 'T', text: 'Il dott. Rossi arrivò il 21/06/2026.', wordCount: 6, enabled: true }];
    expect(splitIntoSpeechChunks(sections, 240, 700, 'it-IT')[0].text).toBe('Il dottor Rossi arrivò il 21 giugno 2026.');
    expect(splitIntoSpeechChunks(sections, 240, 700, 'en-US')[0].text).toContain('dott.');
  });

  it('guesses Italian vs English', () => {
    expect(guessLanguage('Era una sera di pioggia e il nonno non sapeva che la campana suonava per tutti.')).toBe('it');
    expect(guessLanguage('It was a rainy evening and the old man did not know that the bell was ringing for him.')).toBe('en');
    expect(guessLanguage('Ok.')).toBe('unknown');
  });
});

describe('Italian voices', () => {
  it('offers Paola first, so Italian books pick the clearer voice', () => {
    const italian = PIPER_VOICES.filter((v) => v.lang.startsWith('it')).map((v) => v.id);
    expect(italian).toEqual(['it_IT-paola-medium', 'it_IT-riccardo-x_low']);
  });
});

describe('guessLanguage on short text', () => {
  it('recognises the English sample shown at start-up', () => {
    expect(guessLanguage('Drop any file to generate natural speech right inside your browser, completely free and private. Export files at multiple bitrates and sizes.')).toBe('en');
  });
});

describe('dialogue dashes after a full stop or question mark', () => {
  it('leaves no stray comma', () => {
    expect(cleanTextForSpeech('Ancora? — rispose lei. — Sì — disse.')).toBe('Ancora? rispose lei. Sì, disse.');
  });
});
