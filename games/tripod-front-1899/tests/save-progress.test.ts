import { describe, expect, it } from 'vitest';
import { getDefaultDeck } from '../src/data/units.ts';
import { normalizeSave } from '../src/ui/save-progress.ts';

const EMPTY = {
  starsBySector: {},
  decks: { coalition: getDefaultDeck('coalition'), martians: getDefaultDeck('martians') },
  bestSurvivalWave: 0,
  bestSurvivalSec: 0,
  tutorialDone: false,
};

describe('Save normalization', () => {
  it('returns a complete default save for missing or malformed data', () => {
    for (const raw of [null, undefined, 'x', 7, [], {}, { decks: null, starsBySector: 'x' }]) {
      expect(normalizeSave(raw)).toEqual(EMPTY);
    }
  });

  it('keeps a valid save unchanged', () => {
    const save = {
      starsBySector: { horsell_common: 3, woking_railyard: 1 },
      decks: {
        coalition: ['rifle_fusiliers', 'tesla_tower', 'sapper_mortar', 'aether_valkyries'],
        martians: getDefaultDeck('martians'),
      },
      bestSurvivalWave: 9,
      bestSurvivalSec: 120,
      tutorialDone: true,
    };
    expect(normalizeSave(JSON.parse(JSON.stringify(save)))).toEqual(save);
  });

  it('keeps earned stars when only the decks are missing', () => {
    expect(normalizeSave({ starsBySector: { horsell_common: 2 } })).toEqual({
      ...EMPTY,
      starsBySector: { horsell_common: 2 },
      tutorialDone: true,
    });
  });

  it('drops unknown, duplicate and wrong-faction cards, and out-of-range numbers', () => {
    const save = normalizeSave({
      starsBySector: { horsell_common: 99, atlantis: 3, woking_railyard: -1 },
      decks: {
        coalition: [
          'rifle_fusiliers', 'rifle_fusiliers', 'apex_tripod', 'toString', 5,
          'tesla_tower', 'steam_lancers', 'mark4_landship',
        ],
        martians: ['probe_mites', 'nope'],
      },
      bestSurvivalWave: Number.NaN,
      bestSurvivalSec: 'x',
    });
    expect(save.starsBySector).toEqual({ horsell_common: 3 });
    expect(save.decks.coalition).toEqual(['rifle_fusiliers', 'tesla_tower', 'steam_lancers', 'mark4_landship']);
    expect(save.decks.martians).toEqual(getDefaultDeck('martians'));
    expect(save.bestSurvivalWave).toBe(0);
    expect(save.bestSurvivalSec).toBe(0);
  });
});
