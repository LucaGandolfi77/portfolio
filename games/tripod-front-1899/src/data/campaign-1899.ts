import type { SimObjective, SimReinforcement } from '../sim/types.ts';
import type { FactionId } from './factions.ts';

export type WeatherMode = 'noon' | 'fog' | 'dusk';
export type AiDifficulty = 'cadet' | 'colonel' | 'warmaster';

export interface CampaignSector {
  id: string;
  index: number;
  act: 1 | 2;
  nameEn: string;
  nameIt: string;
  briefEn: string;
  briefIt: string;
  playerFaction: FactionId;
  aiDifficulty: AiDifficulty;
  weather: WeatherMode;
  mapX: number; // 0..100 % on Southern England SVG map
  mapY: number; // 0..100 %
  bridgesStartBroken?: boolean;
  doubleOverdrive?: boolean;
  /** Overrides the enemy faction's default deck to match the sector's story */
  enemyDeck?: string[];
  /** Defaults to a classic siege */
  objective?: SimObjective;
  /** Free scripted garrisons and waves for either side */
  reinforcements?: SimReinforcement[];
  bridgeRebuildSec?: number;
}

/** First landings: no heavy fighting-machines yet */
const MARTIAN_VANGUARD_DECK = [
  'probe_mites',
  'plasma_skimmer',
  'red_weed_node',
  'black_smoke',
  'scout_tristrider',
  'prism_pylon',
  'harvester_walker',
  'meteor_cylinder',
];

/** Final assault: Apex Fighting-Machines marching under an Eclipse Monolith */
const MARTIAN_ECLIPSE_DECK = [
  'probe_mites',
  'plasma_skimmer',
  'black_smoke',
  'scout_tristrider',
  'harvester_walker',
  'meteor_cylinder',
  'eclipse_monolith',
  'apex_tripod',
];

export const CAMPAIGN_SECTORS: CampaignSector[] = [
  {
    id: 'horsell_common',
    enemyDeck: MARTIAN_VANGUARD_DECK,
    index: 1,
    act: 1,
    nameEn: 'Horsell Common',
    nameIt: 'Brughiera di Horsell',
    briefEn: 'The first cylinder cools in the sand-pits. Contain the Probe Mites.',
    briefIt: 'Il primo cilindro si raffredda nella sabbia. Contieni gli Acari.',
    playerFaction: 'coalition',
    aiDifficulty: 'cadet',
    weather: 'noon',
    mapX: 28,
    mapY: 64,
  },
  {
    id: 'woking_railyard',
    objective: { kind: 'hold', seconds: 120 },
    reinforcements: [
      { atSec: 12, team: 'enemy', cardId: 'probe_mites', x: 4.5, y: 20 },
      { atSec: 35, team: 'enemy', cardId: 'scout_tristrider', x: 13.5, y: 20 },
      { atSec: 60, team: 'enemy', cardId: 'probe_mites', x: 4.5, y: 20 },
      { atSec: 60, team: 'enemy', cardId: 'probe_mites', x: 13.5, y: 20 },
      { atSec: 85, team: 'enemy', cardId: 'harvester_walker', x: 4.5, y: 20 },
    ],
    enemyDeck: MARTIAN_VANGUARD_DECK,
    index: 2,
    act: 1,
    nameEn: 'Woking Rail Yard',
    nameIt: 'Scalo di Woking',
    briefEn: 'Defend the armored locomotive depots across both spans.',
    briefIt: 'Difendi i depositi ferroviari corazzati su entrambi i ponti.',
    playerFaction: 'coalition',
    aiDifficulty: 'cadet',
    weather: 'noon',
    mapX: 33,
    mapY: 59,
  },
  {
    id: 'chobham_ridge',
    reinforcements: [
      { atSec: 0, team: 'player', cardId: 'sapper_mortar', x: 4.5, y: 11 },
      { atSec: 0, team: 'player', cardId: 'sapper_mortar', x: 13.5, y: 11 },
      { atSec: 15, team: 'enemy', cardId: 'scout_tristrider', x: 4.5, y: 21 },
      { atSec: 45, team: 'enemy', cardId: 'scout_tristrider', x: 13.5, y: 21 },
      { atSec: 90, team: 'enemy', cardId: 'scout_tristrider', x: 4.5, y: 21 },
    ],
    enemyDeck: MARTIAN_VANGUARD_DECK,
    index: 3,
    act: 1,
    nameEn: 'Chobham Ridge',
    nameIt: 'Cresta di Chobham',
    briefEn: 'Scout Tri-Striders test our field artillery along the ridge.',
    briefIt: 'I Tri-Camminatori mettono alla prova i nostri obici.',
    playerFaction: 'coalition',
    aiDifficulty: 'cadet',
    weather: 'fog',
    mapX: 25,
    mapY: 53,
  },
  {
    id: 'weybridge_crossing',
    objective: { kind: 'relay', seconds: 100 },
    reinforcements: [
      { atSec: 14, team: 'enemy', cardId: 'plasma_skimmer', x: 9, y: 20 },
      { atSec: 34, team: 'enemy', cardId: 'scout_tristrider', x: 9, y: 20 },
      { atSec: 58, team: 'enemy', cardId: 'plasma_skimmer', x: 9, y: 20 },
      { atSec: 80, team: 'enemy', cardId: 'scout_tristrider', x: 9, y: 20 },
      { atSec: 105, team: 'enemy', cardId: 'plasma_skimmer', x: 9, y: 20 },
      { atSec: 130, team: 'enemy', cardId: 'scout_tristrider', x: 9, y: 20 },
    ],
    index: 4,
    act: 1,
    nameEn: 'Weybridge Crossing',
    nameIt: 'Guado di Weybridge',
    briefEn: 'River fog thickens; hold the central Telegraph Relay.',
    briefIt: 'La nebbia si infittisce; presidia il Relè Telegrafico.',
    playerFaction: 'coalition',
    aiDifficulty: 'colonel',
    weather: 'fog',
    mapX: 40,
    mapY: 55,
  },
  {
    id: 'shepperton_ferry',
    bridgeRebuildSec: 45,
    index: 5,
    act: 1,
    nameEn: 'Shepperton Ferry',
    nameIt: 'Traghetto di Shepperton',
    briefEn: 'Bridges shattered! Deploy HMS Thunder Child to break the crossing.',
    briefIt: 'Ponti distrutti! Schiera la HMS Thunder Child sul Tamigi.',
    playerFaction: 'coalition',
    aiDifficulty: 'colonel',
    weather: 'fog',
    mapX: 46,
    mapY: 50,
    bridgesStartBroken: true,
  },
  {
    id: 'kingston_redoubt',
    reinforcements: [
      { atSec: 0, team: 'player', cardId: 'mark4_landship', x: 4.5, y: 10 },
      { atSec: 0, team: 'player', cardId: 'mark4_landship', x: 13.5, y: 10 },
      { atSec: 110, team: 'enemy', cardId: 'apex_tripod', x: 4.5, y: 22 },
    ],
    index: 6,
    act: 1,
    nameEn: 'Kingston Redoubt',
    nameIt: 'Ridotta di Kingston',
    briefEn: 'Apex Fighting-Machines advance under crimson twilight.',
    briefIt: 'Le Macchine Apice avanzano sotto il crepuscolo cremisi.',
    playerFaction: 'coalition',
    aiDifficulty: 'colonel',
    weather: 'dusk',
    mapX: 55,
    mapY: 48,
  },
  {
    id: 'westminster_bridge',
    objective: { kind: 'hold', seconds: 150 },
    index: 7,
    act: 2,
    nameEn: 'Westminster Bridge',
    nameIt: 'Ponte di Westminster',
    briefEn: 'Hold the heart of London as Crimson Eclipse doubles steam flow.',
    briefIt: 'Difendi il cuore di Londra mentre l’Eclissi raddoppia il vapore.',
    playerFaction: 'coalition',
    aiDifficulty: 'colonel',
    weather: 'dusk',
    mapX: 66,
    mapY: 42,
    doubleOverdrive: true,
  },
  {
    id: 'blackfriars_embankment',
    reinforcements: [
      { atSec: 0, team: 'player', cardId: 'plasma_skimmer', x: 4.5, y: 12 },
    ],
    index: 8,
    act: 2,
    nameEn: 'Blackfriars Embankment',
    nameIt: 'Lungofiume Blackfriars',
    briefEn: 'Command the Crimson Mars Expedition in a swift Thames flanking strike.',
    briefIt: 'Guida la Spedizione Marte Cremisi in un attacco sul Tamigi.',
    playerFaction: 'martians',
    aiDifficulty: 'colonel',
    weather: 'dusk',
    mapX: 73,
    mapY: 40,
  },
  {
    id: 'woolwich_arsenal',
    reinforcements: [
      { atSec: 0, team: 'enemy', cardId: 'tesla_tower', x: 4.5, y: 20.5 },
      { atSec: 0, team: 'enemy', cardId: 'tesla_tower', x: 13.5, y: 20.5 },
      { atSec: 30, team: 'player', cardId: 'harvester_walker', x: 13.5, y: 11 },
      { atSec: 110, team: 'enemy', cardId: 'mark4_landship', x: 4.5, y: 22 },
    ],
    index: 9,
    act: 2,
    nameEn: 'Woolwich Arsenal',
    nameIt: 'Arsenale di Woolwich',
    briefEn: 'Break the Royal Coalition’s heavy Landship foundry.',
    briefIt: 'Sfonda la fonderia delle Corazzate Terrestri della Coalizione.',
    playerFaction: 'martians',
    aiDifficulty: 'warmaster',
    weather: 'fog',
    mapX: 83,
    mapY: 45,
  },
  {
    id: 'chelmsford_wire',
    objective: { kind: 'relay', seconds: 125 },
    reinforcements: [
      { atSec: 0, team: 'player', cardId: 'tesla_tower', x: 9, y: 12.5 },
      { atSec: 12, team: 'enemy', cardId: 'scout_tristrider', x: 9, y: 20 },
      { atSec: 32, team: 'enemy', cardId: 'plasma_skimmer', x: 9, y: 20 },
      { atSec: 55, team: 'enemy', cardId: 'harvester_walker', x: 9, y: 20 },
      { atSec: 80, team: 'enemy', cardId: 'scout_tristrider', x: 9, y: 20 },
      { atSec: 105, team: 'enemy', cardId: 'plasma_skimmer', x: 9, y: 20 },
      { atSec: 130, team: 'enemy', cardId: 'harvester_walker', x: 9, y: 20 },
    ],
    index: 10,
    act: 2,
    nameEn: 'Chelmsford Telegraph',
    nameIt: 'Telegrafo di Chelmsford',
    briefEn: 'High-tempo Coalition counter-offensive with Tesla towers.',
    briefIt: 'Controffensiva rapida della Coalizione con torri Tesla.',
    playerFaction: 'coalition',
    aiDifficulty: 'warmaster',
    weather: 'noon',
    mapX: 84,
    mapY: 25,
  },
  {
    id: 'hampstead_heights',
    bridgeRebuildSec: 45,
    reinforcements: [
      { atSec: 0, team: 'player', cardId: 'zeppelin_gunboat', x: 9, y: 11 },
    ],
    enemyDeck: MARTIAN_ECLIPSE_DECK,
    index: 11,
    act: 2,
    nameEn: 'Hampstead Heights',
    nameIt: 'Alture di Hampstead',
    briefEn: 'Final ring before Primrose Hill; shattered spans test your air fleet.',
    briefIt: 'Ultimo anello prima di Primrose Hill; ponti crollati.',
    playerFaction: 'coalition',
    aiDifficulty: 'warmaster',
    weather: 'dusk',
    mapX: 63,
    mapY: 31,
    bridgesStartBroken: true,
  },
  {
    id: 'primrose_red_crater',
    reinforcements: [
      { atSec: 0, team: 'player', cardId: 'mark4_landship', x: 4.5, y: 11 },
      { atSec: 0, team: 'player', cardId: 'mark4_landship', x: 13.5, y: 11 },
      { atSec: 75, team: 'enemy', cardId: 'eclipse_monolith', x: 9, y: 23 },
    ],
    enemyDeck: MARTIAN_ECLIPSE_DECK,
    index: 12,
    act: 2,
    nameEn: 'Primrose Red Crater',
    nameIt: 'Cratere Rosso di Primrose',
    briefEn: 'Storm the Martian Citadel at Primrose Hill under full Eclipse!',
    briefIt: 'Assalta la Cittadella Marziana a Primrose Hill sotto l’Eclissi!',
    playerFaction: 'coalition',
    aiDifficulty: 'warmaster',
    weather: 'dusk',
    mapX: 67,
    mapY: 35,
    doubleOverdrive: true,
  },
];
