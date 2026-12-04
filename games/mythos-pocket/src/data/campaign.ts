import type { PantheonId } from './pantheons.ts';

export type AiPersonaId = 'acolyte' | 'strategos' | 'oracle';

export interface AiPersona {
  id: AiPersonaId;
  name: { en: string; it: string };
  title: { en: string; it: string };
  lookaheadDepth: 1 | 2 | 3;
  surgeAggression: number; // 0..1
}

export const AI_PERSONAS: Record<AiPersonaId, AiPersona> = {
  acolyte: {
    id: 'acolyte',
    name: { en: 'Temple Acolyte', it: 'Accolito del Tempio' },
    title: { en: 'Novice Challenger', it: 'Sfidante Novizio' },
    lookaheadDepth: 1,
    surgeAggression: 0.15,
  },
  strategos: {
    id: 'strategos',
    name: { en: 'Bronze Strategos', it: 'Stratego di Bronzo' },
    title: { en: 'Tactician of Three Lanes', it: 'Tattico dei Tre Luoghi' },
    lookaheadDepth: 2,
    surgeAggression: 0.45,
  },
  oracle: {
    id: 'oracle',
    name: { en: 'Grand Oracle', it: 'Grande Oracolo' },
    title: { en: 'Seer of Fate & Surge', it: 'Veggente del Destino' },
    lookaheadDepth: 3,
    surgeAggression: 0.72,
  },
};

export interface CampaignStage {
  id: string;
  order: number;
  pantheon: PantheonId;
  persona: AiPersonaId;
  name: { en: string; it: string };
  bossName: { en: string; it: string };
  deckIds: string[];
  fixedLocation?: string;
}

export const CAMPAIGN_STAGES: CampaignStage[] = [
  // OLYMPUS (1-4)
  {
    id: 'stage_01',
    order: 1,
    pantheon: 'olympus',
    persona: 'acolyte',
    name: { en: '1. Olive Grove', it: '1. Uliveto Sacro' },
    bossName: { en: 'Hermes, Herald', it: 'Ermes, Araldo' },
    deckIds: ['oly_hermes', 'oly_iris', 'oly_pan', 'oly_medusa', 'oly_achilles', 'oly_orpheus', 'oly_athena', 'oly_apollo', 'oly_artemis', 'oly_poseidon', 'oly_hephaestus', 'oly_heracles'],
  },
  {
    id: 'stage_02',
    order: 2,
    pantheon: 'olympus',
    persona: 'acolyte',
    name: { en: '2. Bronze Agora', it: '2. Agorà di Bronzo' },
    bossName: { en: 'Athena, Strategist', it: 'Atena, Stratega' },
    deckIds: ['oly_hermes', 'oly_iris', 'oly_pan', 'oly_medusa', 'oly_orpheus', 'oly_athena', 'oly_apollo', 'oly_artemis', 'oly_ares', 'oly_hephaestus', 'oly_poseidon', 'oly_heracles'],
  },
  {
    id: 'stage_03',
    order: 3,
    pantheon: 'olympus',
    persona: 'strategos',
    name: { en: '3. Aegean Tempest', it: '3. Tempesta Egea' },
    bossName: { en: 'Poseidon, Earth-Shaker', it: 'Poseidone, Scuotitore' },
    deckIds: ['oly_hermes', 'oly_pan', 'oly_medusa', 'oly_achilles', 'oly_orpheus', 'oly_athena', 'oly_artemis', 'oly_poseidon', 'oly_hephaestus', 'oly_ares', 'oly_hades', 'oly_heracles'],
  },
  {
    id: 'stage_04',
    order: 4,
    pantheon: 'olympus',
    persona: 'oracle',
    name: { en: '4. Cloud Throne', it: '4. Trono delle Nuvole' },
    bossName: { en: 'Zeus, Thunder King', it: 'Zeus, Re del Fulmine' },
    deckIds: ['oly_hermes', 'oly_iris', 'oly_medusa', 'oly_orpheus', 'oly_athena', 'oly_apollo', 'oly_artemis', 'oly_poseidon', 'oly_hephaestus', 'oly_ares', 'oly_hades', 'oly_zeus'],
  },

  // ASGARD (5-8)
  {
    id: 'stage_05',
    order: 5,
    pantheon: 'asgard',
    persona: 'acolyte',
    name: { en: '5. Frost Fjord', it: '5. Fiordo del Gelo' },
    bossName: { en: 'Skadi, Winter Archer', it: 'Skadi, Arciera' },
    deckIds: ['asg_huginn', 'asg_skadi', 'asg_ymir_spawn', 'asg_valkyrie', 'asg_fenrir', 'asg_ratatoskr', 'asg_loki', 'asg_freya', 'asg_heimdall', 'asg_tyr', 'asg_sif', 'asg_jormungandr'],
  },
  {
    id: 'stage_06',
    order: 6,
    pantheon: 'asgard',
    persona: 'strategos',
    name: { en: '6. Bifrost Span', it: '6. Ponte Bifrost' },
    bossName: { en: 'Heimdall, Watchman', it: 'Heimdall, Custode' },
    deckIds: ['asg_huginn', 'asg_skadi', 'asg_ymir_spawn', 'asg_valkyrie', 'asg_ratatoskr', 'asg_loki', 'asg_freya', 'asg_heimdall', 'asg_thor', 'asg_sif', 'asg_baldur', 'asg_jormungandr'],
  },
  {
    id: 'stage_07',
    order: 7,
    pantheon: 'asgard',
    persona: 'strategos',
    name: { en: '7. Thunder Anvil', it: '7. Incudine del Tuono' },
    bossName: { en: 'Thor, Storm-Striker', it: 'Thor, Signore del Tuono' },
    deckIds: ['asg_huginn', 'asg_skadi', 'asg_valkyrie', 'asg_fenrir', 'asg_ratatoskr', 'asg_loki', 'asg_freya', 'asg_heimdall', 'asg_thor', 'asg_tyr', 'asg_baldur', 'asg_jormungandr'],
  },
  {
    id: 'stage_08',
    order: 8,
    pantheon: 'asgard',
    persona: 'oracle',
    name: { en: '8. Yggdrasil Crown', it: '8. Corona di Yggdrasil' },
    bossName: { en: 'Odin, Allfather', it: 'Odino, Padre delle Rune' },
    deckIds: ['asg_huginn', 'asg_skadi', 'asg_valkyrie', 'asg_fenrir', 'asg_loki', 'asg_freya', 'asg_heimdall', 'asg_thor', 'asg_sif', 'asg_baldur', 'asg_jormungandr', 'asg_odin'],
  },

  // DUAT (9-12)
  {
    id: 'stage_09',
    order: 9,
    pantheon: 'duat',
    persona: 'acolyte',
    name: { en: '9. Nile Reedbed', it: '9. Canneti del Nilo' },
    bossName: { en: 'Bastet, Sentinel', it: 'Bastet, Sentinella' },
    deckIds: ['dua_scarab', 'dua_medjed', 'dua_sobek_cub', 'dua_bastet', 'dua_sekhmet', 'dua_maat', 'dua_thoth', 'dua_isis', 'dua_sobek', 'dua_horus', 'dua_osiris', 'dua_apophis'],
  },
  {
    id: 'stage_10',
    order: 10,
    pantheon: 'duat',
    persona: 'strategos',
    name: { en: '10. Hall of Scales', it: '10. Sala della Bilancia' },
    bossName: { en: 'Anubis, Psychopomp', it: 'Anubi, Psicopompo' },
    deckIds: ['dua_scarab', 'dua_medjed', 'dua_bastet', 'dua_sekhmet', 'dua_maat', 'dua_thoth', 'dua_isis', 'dua_anubis', 'dua_horus', 'dua_osiris', 'dua_set', 'dua_apophis'],
  },
  {
    id: 'stage_11',
    order: 11,
    pantheon: 'duat',
    persona: 'strategos',
    name: { en: '11. Red Dune Storm', it: '11. Tempesta delle Dune' },
    bossName: { en: 'Set, Desert Storm', it: 'Set, Tempesta Rossa' },
    deckIds: ['dua_scarab', 'dua_medjed', 'dua_sobek_cub', 'dua_sekhmet', 'dua_thoth', 'dua_isis', 'dua_sobek', 'dua_anubis', 'dua_horus', 'dua_osiris', 'dua_set', 'dua_apophis'],
  },
  {
    id: 'stage_12',
    order: 12,
    pantheon: 'duat',
    persona: 'oracle',
    name: { en: '12. Solar Barque', it: '12. Barca Solare' },
    bossName: { en: 'Ra, Noon Sovereign', it: 'Ra, Sovrano Solare' },
    deckIds: ['dua_scarab', 'dua_medjed', 'dua_bastet', 'dua_sekhmet', 'dua_thoth', 'dua_isis', 'dua_anubis', 'dua_horus', 'dua_osiris', 'dua_set', 'dua_apophis', 'dua_ra'],
  },

  // CELESTIAL JADE (13-16)
  {
    id: 'stage_13',
    order: 13,
    pantheon: 'jade',
    persona: 'acolyte',
    name: { en: '13. Bamboo Mist', it: '13. Nebbia di Bambù' },
    bossName: { en: 'Ne Zha, Lotus Prince', it: 'Ne Zha, Principe Loto' },
    deckIds: ['jad_rabbit', 'jad_carp', 'jad_terracotta', 'jad_nezha', 'jad_chang_e', 'jad_kitsune', 'jad_ninetail', 'jad_guanyin', 'jad_zhu_bajie', 'jad_amaterasu', 'jad_erlang', 'jad_xuanwu'],
  },
  {
    id: 'stage_14',
    order: 14,
    pantheon: 'jade',
    persona: 'strategos',
    name: { en: '14. Moon Pavilion', it: '14. Padiglione Lunare' },
    bossName: { en: 'Nine-Tailed Fox', it: 'Volpe a Nove Code' },
    deckIds: ['jad_rabbit', 'jad_carp', 'jad_terracotta', 'jad_nezha', 'jad_chang_e', 'jad_kitsune', 'jad_ninetail', 'jad_guanyin', 'jad_wukong', 'jad_amaterasu', 'jad_azure_dragon', 'jad_xuanwu'],
  },
  {
    id: 'stage_15',
    order: 15,
    pantheon: 'jade',
    persona: 'oracle',
    name: { en: '15. Cloud Mountain', it: '15. Montagna delle Nuvole' },
    bossName: { en: 'Sun Wukong, Great Sage', it: 'Sun Wukong, Grande Saggio' },
    deckIds: ['jad_rabbit', 'jad_carp', 'jad_nezha', 'jad_chang_e', 'jad_kitsune', 'jad_ninetail', 'jad_guanyin', 'jad_wukong', 'jad_amaterasu', 'jad_erlang', 'jad_azure_dragon', 'jad_xuanwu'],
  },
  {
    id: 'stage_16',
    order: 16,
    pantheon: 'jade',
    persona: 'oracle',
    name: { en: '16. Celestial Court', it: '16. Corte Celeste' },
    bossName: { en: 'Jade Sovereign', it: 'Sovrano di Giada' },
    deckIds: ['jad_rabbit', 'jad_carp', 'jad_terracotta', 'jad_nezha', 'jad_chang_e', 'jad_kitsune', 'jad_ninetail', 'jad_wukong', 'jad_amaterasu', 'jad_azure_dragon', 'jad_xuanwu', 'jad_sovereign'],
  },
];
