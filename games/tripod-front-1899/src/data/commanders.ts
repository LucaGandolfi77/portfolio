import type { FactionId } from './factions.ts';

export interface CommanderDef {
  id: string;
  faction: FactionId;
  nameEn: string;
  nameIt: string;
  titleEn: string;
  titleIt: string;
  abilityNameEn: string;
  abilityNameIt: string;
  abilityDescEn: string;
  abilityDescIt: string;
  cooldownSec: number;
  radius: number;
}

export const COMMANDERS: Record<FactionId, CommanderDef> = {
  coalition: {
    id: 'ada_sterling',
    faction: 'coalition',
    nameEn: 'Brigadier Ada Sterling',
    nameIt: 'Brigadiere Ada Sterling',
    titleEn: 'Royal Engineering Corps',
    titleIt: 'Corpo Reale del Genio',
    abilityNameEn: 'Aegis Overcharge',
    abilityNameIt: 'Sovraccarico Egida',
    abilityDescEn: '+30% fire-rate & brass shield for 5s, plus repairs bridges.',
    abilityDescIt: '+30% cadenza e scudo d’ottone per 5s; ripara i ponti.',
    cooldownSec: 35,
    radius: 5.5,
  },
  martians: {
    id: 'xylar_prime',
    faction: 'martians',
    nameEn: 'Overseer Xylar-Prime',
    nameIt: 'Sovrintendente Xylar-Prime',
    titleEn: 'First Cylinder Vanguard',
    titleIt: 'Avanguardia del Primo Cilindro',
    abilityNameEn: 'Orbital Heat-Pulse',
    abilityNameIt: 'Impulso Termico Orbitale',
    abilityDescEn: 'Sweeping thermal lens strike melting foes across the target zone.',
    abilityDescIt: 'Impulso termico devastante che fonde i nemici nell’area.',
    cooldownSec: 35,
    radius: 4.5,
  },
};
