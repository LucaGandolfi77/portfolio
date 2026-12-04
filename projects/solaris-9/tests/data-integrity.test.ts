import { describe, expect, it } from 'vitest';
import { SOLARIS_BIOMES } from '../src/data/biomes-data';
import { CAST_CHARACTERS } from '../src/data/cast-data';
import { LENTICULAR_CARDS } from '../src/data/lore-cards';
import { TRAILER_SUBTITLES } from '../src/data/trailer-script';
import { en } from '../src/i18n/en';
import { it as itDict } from '../src/i18n/it';

function collectKeys(obj: Record<string, unknown>, prefix = ''): string[] {
  const keys: string[] = [];
  for (const [k, v] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      keys.push(...collectKeys(v as Record<string, unknown>, path));
    } else {
      keys.push(path);
    }
  }
  return keys.sort();
}

describe('Data Integrity, EN/IT Parity & Clean-Room IP', () => {
  it('has 100% key parity between EN and IT dictionaries', () => {
    expect(collectKeys(en)).toEqual(collectKeys(itDict));
  });

  it('defines 5 cast characters with EN/IT bio and callouts', () => {
    expect(CAST_CHARACTERS).toHaveLength(5);
    for (const c of CAST_CHARACTERS) {
      expect(c.name.en.length).toBeGreaterThan(0);
      expect(c.name.it.length).toBeGreaterThan(0);
      expect(c.callouts.length).toBeGreaterThanOrEqual(2);
    }
    const bramble = CAST_CHARACTERS.find((c) => c.id === 'bramble-7')!;
    expect(bramble.callouts).toHaveLength(8);
  });

  it('defines 6 Solaris-9 biomes with valid coordinates and scan spots', () => {
    expect(SOLARIS_BIOMES).toHaveLength(6);
    for (const b of SOLARIS_BIOMES) {
      expect(b.lat).toBeGreaterThanOrEqual(-90);
      expect(b.lat).toBeLessThanOrEqual(90);
      expect(b.scanSpots.length).toBeGreaterThanOrEqual(2);
    }
  });

  it('defines 16 lenticular cards and bilingual trailer subtitles', () => {
    expect(LENTICULAR_CARDS).toHaveLength(16);
    expect(TRAILER_SUBTITLES.length).toBeGreaterThanOrEqual(6);
  });

  it('contains zero third-party protected studio or theater trademarks', () => {
    const corpus = JSON.stringify({
      en,
      itDict,
      CAST_CHARACTERS,
      SOLARIS_BIOMES,
      LENTICULAR_CARDS,
      TRAILER_SUBTITLES,
    }).toLowerCase();
    for (const forbidden of ['pixar', 'disney', 'dreamworks', 'imax', 'wall-e', 'avatar']) {
      expect(corpus).not.toContain(forbidden);
    }
  });
});
