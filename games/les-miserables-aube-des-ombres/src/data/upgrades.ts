import { L, type HubSpotDef, type HubSpotId, type UpgradeDef, type UpgradeId } from './types';

export const UPGRADES: Record<UpgradeId, UpgradeDef> = {
  force: {
    id: 'force',
    name: L('Luce più forte', 'Stronger light'),
    desc: L('+15% di danno con ogni livello.', '+15% damage per level.'),
    maxLevel: 5,
    baseCost: 55,
    costStep: 35,
  },
  vitalite: {
    id: 'vitalite',
    name: L('Fiato più lungo', 'Longer breath'),
    desc: L('+25 punti vita massimi per livello.', '+25 maximum health per level.'),
    maxLevel: 4,
    baseCost: 65,
    costStep: 40,
  },
  aube: {
    id: 'aube',
    name: L('Seme dell’alba', 'Seed of dawn'),
    desc: L('+15% di Aube guadagnata per livello.', '+15% Aube gained per level.'),
    maxLevel: 3,
    baseCost: 60,
    costStep: 45,
  },
  priere: {
    id: 'priere',
    name: L('Preghiera paziente', 'Patient prayer'),
    desc: L('Riduce del 15% il recupero della Preghiera per livello.', 'Reduces Prayer cooldown by 15% per level.'),
    maxLevel: 3,
    baseCost: 70,
    costStep: 45,
  },
};

export const UPGRADE_LIST: UpgradeDef[] = Object.values(UPGRADES);

export function upgradeCost(id: UpgradeId, currentLevel: number): number {
  const def = UPGRADES[id];
  return def.baseCost + def.costStep * currentLevel;
}

export const HUB_SPOTS: Record<HubSpotId, HubSpotDef> = {
  atelier: {
    id: 'atelier',
    name: L('L’Atelier des Lumières', 'The Workshop of Lights'),
    desc: L('Spendi gli Éclats per rafforzare le luci dei tuoi eroi.', 'Spend Sparks to strengthen your heroes’ lights.'),
    icon: '✦',
  },
  compagnons: {
    id: 'compagnons',
    name: L('Les Compagnons', 'Companions'),
    desc: L('Scegli chi guida la luce: Valjean, Cosette, Marius, Enjolras.', 'Choose who carries the light: Valjean, Cosette, Marius, Enjolras.'),
    icon: '❖',
  },
  chapitres: {
    id: 'chapitres',
    name: L('La Porte de Paris', 'The Gate of Paris'),
    desc: L('Parti per il prossimo rullo o torna a uno già vissuto.', 'Set out for the next reel or return to one already lived.'),
    icon: '◈',
  },
  bibliotheque: {
    id: 'bibliotheque',
    name: L('La Bibliothèque', 'The Library'),
    desc: L('Le lettere ritrovate e la memoria della notte.', 'The letters you found and the memory of the night.'),
    icon: '✉',
  },
  theatre: {
    id: 'theatre',
    name: L('Le Théâtre des Ombres', 'The Theatre of Shadows'),
    desc: L('Rivedi le scene e il filo della storia.', 'Replay the scenes and the thread of the story.'),
    icon: '✧',
  },
  jardin: {
    id: 'jardin',
    name: L('Le Jardin de l’Aube', 'The Garden of Dawn'),
    desc: L('Le persone salvate e la speranza accumulata.', 'The people you saved and the hope you gathered.'),
    icon: '☼',
  },
};

export const HUB_SPOT_LIST: HubSpotDef[] = Object.values(HUB_SPOTS);

/** Posizione delle sei postazioni nel diorama del sanctuaire. */
export const HUB_SPOT_POSITIONS: Record<HubSpotId, [number, number]> = {
  atelier: [-6.2, -2.4],
  compagnons: [-4.2, 2.8],
  chapitres: [0, -5.2],
  bibliotheque: [4.2, 2.8],
  theatre: [6.2, -2.4],
  jardin: [0, 4.6],
};

export const HUB_RADIUS = 9.2;
