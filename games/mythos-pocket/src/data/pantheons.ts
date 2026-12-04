export type PantheonId = 'olympus' | 'asgard' | 'duat' | 'jade';

export interface PantheonDef {
  id: PantheonId;
  name: { en: string; it: string };
  realm: { en: string; it: string };
  archetype: { en: string; it: string };
  primaryHex: string;
  accentHex: string;
  darkHex: string;
  emblemGlyph: string;
}

export const PANTHEONS: Record<PantheonId, PantheonDef> = {
  olympus: {
    id: 'olympus',
    name: { en: 'Olympus', it: 'Olimpo' },
    realm: { en: 'Greek Sky Citadel', it: 'Cittadella Celeste Greca' },
    archetype: { en: 'On-Reveal & Lightning Bolts', it: 'Rivela & Folgori' },
    primaryHex: '#3b82f6',
    accentHex: '#fbbf24',
    darkHex: '#101d3b',
    emblemGlyph: '⚡',
  },
  asgard: {
    id: 'asgard',
    name: { en: 'Asgard', it: 'Asgard' },
    realm: { en: 'Norse Bifrost Realm', it: 'Regno Norreno del Bifrost' },
    archetype: { en: 'Bifrost Movement & Valor', it: 'Movimento Bifrost & Valore' },
    primaryHex: '#06b6d4',
    accentHex: '#e2e8f0',
    darkHex: '#0c2233',
    emblemGlyph: 'ᛟ',
  },
  duat: {
    id: 'duat',
    name: { en: 'Duat', it: 'Duat' },
    realm: { en: 'Egyptian Solar Underworld', it: 'Oltretomba Solare Egizio' },
    archetype: { en: 'Sacrifice & Soul Scales', it: 'Sacrificio & Bilancia dell’Anima' },
    primaryHex: '#d97706',
    accentHex: '#fef08a',
    darkHex: '#1f160c',
    emblemGlyph: '☥',
  },
  jade: {
    id: 'jade',
    name: { en: 'Celestial Jade', it: 'Giada Celeste' },
    realm: { en: 'Eastern Cloud Peaks', it: 'Vette Nuvolose d’Oriente' },
    archetype: { en: 'Clone Trickery & Harmony', it: 'Cloni & Armonia' },
    primaryHex: '#10b981',
    accentHex: '#f43f5e',
    darkHex: '#09261d',
    emblemGlyph: '☯',
  },
};

export const PANTHEON_LIST: PantheonDef[] = [
  PANTHEONS.olympus,
  PANTHEONS.asgard,
  PANTHEONS.duat,
  PANTHEONS.jade,
];
