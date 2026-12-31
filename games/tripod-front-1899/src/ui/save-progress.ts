import { CAMPAIGN_SECTORS } from '../data/campaign-1899.ts';
import type { FactionId } from '../data/factions.ts';
import { CARD_BY_ID, getDefaultDeck } from '../data/units.ts';

export const MIN_DECK_SIZE = 4;
export const MAX_DECK_SIZE = 8;

export interface SaveProgress {
  starsBySector: Record<string, number>;
  decks: Record<FactionId, string[]>;
  bestSurvivalWave: number;
  bestSurvivalSec: number;
  tutorialDone: boolean;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function toCount(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
}

function normalizeDeck(value: unknown, faction: FactionId): string[] {
  if (!Array.isArray(value)) return getDefaultDeck(faction);
  const known = value.filter(
    (id): id is string => typeof id === 'string' && Object.hasOwn(CARD_BY_ID, id) && CARD_BY_ID[id].faction === faction,
  );
  const deck = [...new Set(known)].slice(0, MAX_DECK_SIZE);
  return deck.length >= MIN_DECK_SIZE ? deck : getDefaultDeck(faction);
}

/** Rebuilds a complete save from whatever was stored, keeping every part that is still valid. */
export function normalizeSave(raw: unknown): SaveProgress {
  const src = isRecord(raw) ? raw : {};
  const stars = isRecord(src.starsBySector) ? src.starsBySector : {};
  const decks = isRecord(src.decks) ? src.decks : {};

  const starsBySector: Record<string, number> = {};
  for (const sector of CAMPAIGN_SECTORS) {
    const earned = Math.min(3, toCount(stars[sector.id]));
    if (earned > 0) starsBySector[sector.id] = earned;
  }

  return {
    starsBySector,
    decks: {
      coalition: normalizeDeck(decks.coalition, 'coalition'),
      martians: normalizeDeck(decks.martians, 'martians'),
    },
    bestSurvivalWave: toCount(src.bestSurvivalWave),
    bestSurvivalSec: toCount(src.bestSurvivalSec),
    // Anyone who already won a sector knows the basics
    tutorialDone: src.tutorialDone === true || Object.keys(starsBySector).length > 0,
  };
}
