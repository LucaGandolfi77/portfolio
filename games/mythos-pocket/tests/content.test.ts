import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { CARDS } from '../src/data/cards.ts';
import { ABILITY_BEHAVIOR_IDS, ABILITY_TRIGGERS } from '../src/core/abilities.ts';
import { CARD_CODEX } from '../src/data/codex.ts';
import { LOCATIONS } from '../src/data/locations.ts';
import { AI_PERSONAS } from '../src/data/campaign.ts';
import { KEEPER_LINES, RIVAL_LINES } from '../src/data/voices.ts';
import { EN_DICT } from '../src/i18n/en.ts';
import { IT_DICT } from '../src/i18n/it.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function flatten(value: unknown, prefix = ''): string[] {
  if (value === null || typeof value !== 'object') return [prefix];
  return Object.entries(value as Record<string, unknown>).flatMap(([key, child]) =>
    flatten(child, prefix ? `${prefix}.${key}` : key)
  );
}

function isNonEmpty(value: unknown): boolean {
  return typeof value === 'string' && value.trim().length > 0;
}

function sentences(value: string): number {
  return (value.match(/[.!?]+(?:\s|$)/g) ?? []).length;
}

describe('mythos content', () => {
  it('keeps the expanded 92-card / 18-location set', () => {
    expect(CARDS).toHaveLength(92);
    expect(new Set(CARDS.map((c) => c.id)).size).toBe(92);
    expect(LOCATIONS).toHaveLength(18);
    expect(new Set(LOCATIONS.map((l) => l.id)).size).toBe(18);
    for (const pantheon of ['olympus', 'asgard', 'duat', 'jade']) {
      expect(CARDS.filter((c) => c.pantheon === pantheon)).toHaveLength(23);
    }
    for (const id of ['oly_demeter', 'oly_dionysus', 'asg_idun', 'asg_freyr', 'dua_ptah', 'dua_neith', 'jad_mengpo', 'jad_shennong']) {
      expect(CARDS.some((c) => c.id === id), id).toBe(true);
    }
  });

  it('keeps the Lost Folios expansion localised and playable', () => {
    const extra = ['oly_demeter', 'oly_dionysus', 'asg_idun', 'asg_freyr', 'dua_ptah', 'dua_neith', 'jad_mengpo', 'jad_shennong'];
    for (const id of extra) {
      const card = CARDS.find((c) => c.id === id)!;
      expect(card.artSeed, id).toBeGreaterThanOrEqual(501);
      expect(card.cost, id).toBeGreaterThanOrEqual(1);
      expect(card.power, id).toBeGreaterThanOrEqual(2);
      expect(card.title.it, id).not.toBe(card.title.en);
      expect(CARD_CODEX[id], id).toBeTruthy();
    }
    const vanilla = CARDS.filter((c) => c.abilityId === 'vanilla');
    expect(vanilla.length).toBeGreaterThanOrEqual(3);
  });

  it('adds the Moonlit Archive expansion (12 cards, three per pantheon)', () => {
    const moonlit = ['oly_hebe', 'oly_persephone', 'oly_nike', 'asg_njord', 'asg_bragi', 'asg_hel',
      'dua_khonsu', 'dua_nephthys', 'dua_amun', 'jad_mazu', 'jad_houyi', 'jad_nuwa'];
    for (const id of moonlit) {
      const card = CARDS.find((c) => c.id === id);
      expect(card, id).toBeTruthy();
      expect(card!.artSeed, id).toBeGreaterThanOrEqual(601);
      expect(card!.cost, id).toBeGreaterThanOrEqual(1);
      expect(card!.power, id).toBeGreaterThanOrEqual(2);
      expect(CARD_CODEX[id], `codex ${id}`).toBeTruthy();
      expect(card!.lore.it, `${id} lore IT`).not.toBe(card!.lore.en);
    }
    for (const pantheon of ['olympus', 'asgard', 'duat', 'jade']) {
      expect(moonlit.filter((id) => CARDS.find((c) => c.id === id)!.pantheon === pantheon)).toHaveLength(3);
    }
    expect(CARDS.filter((c) => c.rarity === 'mythic')).toHaveLength(4);
    expect(CARDS.filter((c) => c.rarity === 'bronze').length).toBeGreaterThanOrEqual(20);
  });

  it('adds the Amber Reliquary expansion (12 cards, three per pantheon)', () => {
    const amber = ['oly_hestia', 'oly_eros', 'oly_hera', 'asg_sol', 'asg_eir', 'asg_frigg',
      'dua_khepri', 'dua_wepwawet', 'dua_hathor', 'jad_jingwei', 'jad_bai_suzhen', 'jad_susanoo'];
    for (const id of amber) {
      const card = CARDS.find((c) => c.id === id);
      expect(card, id).toBeTruthy();
      expect(card!.artSeed, id).toBeGreaterThanOrEqual(701);
      expect(card!.cost, id).toBeGreaterThanOrEqual(1);
      expect(card!.power, id).toBeGreaterThanOrEqual(2);
      expect(CARD_CODEX[id], `codex ${id}`).toBeTruthy();
      expect(card!.lore.it, `${id} lore IT`).not.toBe(card!.lore.en);
      expect(card!.abilityId, `${id} ability`).not.toBe('vanilla');
      expect(card!.trigger, `${id} trigger`).not.toBe('none');
      expect(card!.title.it, `${id} title IT`).not.toBe(card!.title.en);
    }
    for (const pantheon of ['olympus', 'asgard', 'duat', 'jade']) {
      expect(amber.filter((id) => CARDS.find((c) => c.id === id)!.pantheon === pantheon)).toHaveLength(3);
    }
    expect(CARDS).toHaveLength(92);
    for (const pantheon of ['olympus', 'asgard', 'duat', 'jade']) {
      expect(CARDS.filter((c) => c.pantheon === pantheon)).toHaveLength(23);
    }
    expect(new Set(CARDS.map((c) => c.artSeed)).size).toBe(92);
  });

  it('has complete EN/IT card copy and no placeholders', () => {
    for (const card of CARDS) {
      for (const field of ['name', 'title', 'abilityText', 'lore'] as const) {
        expect(isNonEmpty(card[field].en), `${card.id}.${field}.en`).toBe(true);
        expect(isNonEmpty(card[field].it), `${card.id}.${field}.it`).toBe(true);
        expect(card[field].en).not.toMatch(/TODO|lorem|placeholder|coming soon/i);
        expect(card[field].it).not.toMatch(/TODO|lorem|placeholder|coming soon/i);
      }
      expect(card.abilityId.length).toBeGreaterThan(0);
      expect(card.artSeed).toBeGreaterThan(0);
    }
  });

  it('gives every card a full codex entry with a two-sentence myth', () => {
    expect(Object.keys(CARD_CODEX).sort()).toEqual(CARDS.map((c) => c.id).sort());
    for (const card of CARDS) {
      const entry = CARD_CODEX[card.id];
      expect(entry, card.id).toBeTruthy();
      for (const field of ['domain', 'symbol'] as const) {
        expect(isNonEmpty(entry[field].en), `${card.id}.${field}.en`).toBe(true);
        expect(isNonEmpty(entry[field].it), `${card.id}.${field}.it`).toBe(true);
      }
      for (const lang of ['en', 'it'] as const) {
        expect(isNonEmpty(entry.myth[lang]), `${card.id}.myth.${lang}`).toBe(true);
        expect(sentences(entry.myth[lang]), `${card.id}.myth.${lang}`).toBeGreaterThanOrEqual(2);
        expect(entry.myth[lang]).not.toMatch(/TODO|lorem|placeholder/i);
      }
    }
  });

  it('has complete location rules and flavour in both languages', () => {
    for (const location of LOCATIONS) {
      for (const field of ['name', 'description', 'flavor'] as const) {
        expect(isNonEmpty(location[field].en), `${location.id}.${field}.en`).toBe(true);
        expect(isNonEmpty(location[field].it), `${location.id}.${field}.it`).toBe(true);
      }
      expect(location.accentHex).toMatch(/^#[0-9a-f]{6}$/i);
      expect(location.flavor.en).not.toMatch(/TODO|lorem|placeholder/i);
    }
  });

  it('keeps EN and IT dictionary keys in sync', () => {
    const en = flatten(EN_DICT).sort();
    const it = flatten(IT_DICT).sort();
    expect(it).toEqual(en);
    for (const key of en) {
      const value = key.split('.').reduce<unknown>((node, part) => {
        if (node && typeof node === 'object') return (node as Record<string, unknown>)[part];
        return undefined;
      }, EN_DICT);
      const valueIt = key.split('.').reduce<unknown>((node, part) => {
        if (node && typeof node === 'object') return (node as Record<string, unknown>)[part];
        return undefined;
      }, IT_DICT);
      expect(isNonEmpty(value), `EN ${key}`).toBe(true);
      expect(isNonEmpty(valueIt), `IT ${key}`).toBe(true);
    }
  });

  it('localises every keeper and rival line', () => {
    for (const [moment, lines] of Object.entries(KEEPER_LINES)) {
      expect(lines.length, moment).toBeGreaterThan(0);
      for (const line of lines) {
        expect(isNonEmpty(line.en)).toBe(true);
        expect(isNonEmpty(line.it)).toBe(true);
      }
    }
    for (const persona of Object.keys(AI_PERSONAS)) {
      const voice = RIVAL_LINES[persona as keyof typeof RIVAL_LINES];
      expect(voice).toBeTruthy();
      for (const mood of ['intro', 'playerWin', 'playerLoss'] as const) {
        expect(voice[mood].length, `${persona}.${mood}`).toBeGreaterThan(0);
        for (const line of voice[mood]) {
          expect(isNonEmpty(line.en)).toBe(true);
          expect(isNonEmpty(line.it)).toBe(true);
        }
      }
    }
  });

  it('matches ability copy to trigger keywords', () => {
    const expected: Record<string, { en: RegExp; it: RegExp }> = {
      onReveal: { en: /^On Reveal:/, it: /^Rivela:/ },
      ongoing: { en: /^Ongoing:/, it: /^Continuo:/ },
      endTurn: { en: /^End of turn/, it: /^Fine turno/ },
      onMove: { en: /^When moved:/, it: /^Quando si sposta:/ },
    };
    for (const card of CARDS) {
      const pattern = expected[card.trigger];
      if (!pattern) continue;
      expect(card.abilityText.en, card.id).toMatch(pattern.en);
      expect(card.abilityText.it, card.id).toMatch(pattern.it);
    }
  });

  it('aligns known ability descriptions with the engine', () => {
    const byId = new Map(CARDS.map((c) => [c.id, c]));
    expect(byId.get('oly_iris')!.abilityText.en).toContain('next card');
    expect(byId.get('oly_hephaestus')!.abilityText.en).toContain('next card');
    expect(byId.get('oly_orpheus')!.abilityText.en).toContain('Other friendly');
    expect(byId.get('jad_guanyin')!.abilityText.en).toContain('other allies');
    expect(byId.get('dua_anubis')!.abilityText.en).toContain('anywhere');
  });

  it('documents every trigger keyword in the EN/IT glossary', () => {
    for (const trigger of ['none', 'onReveal', 'ongoing', 'onMove', 'endTurn', 'onSacrifice'] as const) {
      expect(isNonEmpty(EN_DICT.glossary[trigger]), `EN glossary ${trigger}`).toBe(true);
      expect(isNonEmpty(IT_DICT.glossary[trigger]), `IT glossary ${trigger}`).toBe(true);
      expect(isNonEmpty(EN_DICT.glossary.triggers[trigger]), `EN trigger ${trigger}`).toBe(true);
      expect(isNonEmpty(IT_DICT.glossary.triggers[trigger]), `IT trigger ${trigger}`).toBe(true);
    }
    for (const card of CARDS) {
      expect(EN_DICT.glossary[card.trigger], card.id).toBeTruthy();
      expect(IT_DICT.glossary.triggers[card.trigger], card.id).toBeTruthy();
    }
  });

  it('has a typed, implemented ability registry and matching triggers for every card', () => {
    for (const card of CARDS) {
      expect(ABILITY_TRIGGERS[card.abilityId], `${card.id}: ${card.abilityId}`).toBeTruthy();
      expect(ABILITY_TRIGGERS[card.abilityId], `${card.id} trigger`).toBe(card.trigger);
      if (card.abilityId === 'vanilla') continue;
      expect(ABILITY_BEHAVIOR_IDS.has(card.abilityId), `${card.id}: ${card.abilityId}`).toBe(true);
    }
    expect(ABILITY_BEHAVIOR_IDS.has('vanilla')).toBe(false);
    expect(ABILITY_TRIGGERS.vanilla).toBe('none');
    const usedIds = new Set(CARDS.map((c) => c.abilityId));
    for (const id of usedIds) {
      expect(ABILITY_BEHAVIOR_IDS.has(id) || id === 'vanilla', `used ability ${id}`).toBe(true);
    }
  });

  it('does not leave hardcoded English in the UI source', () => {
    const banned = [
      '✓ Accept (×2)',
      '✓ IN DECK',
      'Toggle Sound',
      'Toggle Language',
      'Draft Complete! Enter 5-Match Gauntlet',
      '60 ancient gods',
    ];
    const files = readdirSync(path.join(ROOT, 'src/ui'))
      .filter((file) => file.endsWith('.ts'))
      .map((file) => path.join(ROOT, 'src/ui', file));
    for (const file of files) {
      const source = readFileSync(file, 'utf8');
      for (const phrase of banned) {
        expect(source.includes(phrase), `${path.basename(file)} contains "${phrase}"`).toBe(false);
      }
    }
  });
});
