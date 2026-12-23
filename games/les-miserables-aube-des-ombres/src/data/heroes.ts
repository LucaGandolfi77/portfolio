import { L, type HeroDef, type HeroId } from './types';

/** I quattro Lumières giocabili (Valjean e Cosette subito, gli altri col procedere della storia). */
export const HEROES: Record<HeroId, HeroDef> = {
  valjean: {
    id: 'valjean',
    name: L('Jean Valjean', 'Jean Valjean'),
    epithet: L('Il forzato redento', 'The redeemed convict'),
    weapon: L('Candelabro', 'Candlestick'),
    attack: 'melee',
    damage: 19,
    cooldown: 0.45,
    hp: 120,
    speed: 6.2,
    range: 2.9,
    projectileSpeed: 0,
    projectileCount: 0,
    color: 0xe3b45c,
    cloak: 0x5a3a2a,
    blurb: L(
      'Colpi ampi col candelabro del vescovo: potenti e vicini, spingono indietro i demoni.',
      "Wide candlestick swings: heavy and close, knocking demons back.",
    ),
    unlock: 'start',
  },
  cosette: {
    id: 'cosette',
    name: L('Cosette', 'Cosette'),
    epithet: L('Il filo d’oro', 'The golden thread'),
    weapon: L('Filo d’oro', 'Golden thread'),
    attack: 'ranged',
    damage: 12,
    cooldown: 0.3,
    hp: 95,
    speed: 6.5,
    range: 15,
    projectileSpeed: 19,
    projectileCount: 1,
    color: 0xf4d58a,
    cloak: 0x4a5a7a,
    blurb: L(
      'Lancia il filo d’oro che attraversa i nemici e si infonde nelle luci che incontra.',
      'Casts the golden thread that pierces foes and absorbs the lights it crosses.',
    ),
    unlock: 'start',
  },
  marius: {
    id: 'marius',
    name: L('Marius Pontmercy', 'Marius Pontmercy'),
    epithet: L('La penna e la polvere', 'The pen and the powder'),
    weapon: L('Plume de lumière', 'Plume of light'),
    attack: 'ranged',
    damage: 14,
    cooldown: 0.42,
    hp: 100,
    speed: 6.1,
    range: 13,
    projectileSpeed: 17,
    projectileCount: 3,
    color: 0xc9b8ff,
    cloak: 0x33415e,
    blurb: L(
      'Tre piume di luce a ventaglio: coprono un cono ampio ma sono più lente.',
      'Three light plumes in a fan: wide cone, slower shots.',
    ),
    unlock: 'paris',
  },
  enjolras: {
    id: 'enjolras',
    name: L('Enjolras', 'Enjolras'),
    epithet: L('La voce della barricata', 'The voice of the barricade'),
    weapon: L('Voce', 'Voice'),
    attack: 'pulse',
    damage: 13,
    cooldown: 0.54,
    hp: 110,
    speed: 6.3,
    range: 3.4,
    projectileSpeed: 0,
    projectileCount: 0,
    color: 0xf06a5a,
    cloak: 0x6b2f2c,
    blurb: L(
      'Un’onda di voce che colpisce tutti intorno a lui e respinge le ombre.',
      'A ringing pulse that strikes everyone around him and pushes shades back.',
    ),
    unlock: 'barricade',
  },
};

export const HERO_LIST: HeroDef[] = Object.values(HEROES);
export const HERO_IDS: HeroId[] = ['valjean', 'cosette', 'marius', 'enjolras'];

export function heroUnlocked(state: { unlockedHeroes: HeroId[] }, id: HeroId): boolean {
  return state.unlockedHeroes.includes(id);
}
