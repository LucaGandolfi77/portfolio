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
  act?: 1 | 2;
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

  // ===================== ACT II — THE RELIQUARIES (17-24) =====================
  {
    id: 'stage_17',
    order: 17,
    act: 2,
    pantheon: 'olympus',
    persona: 'acolyte',
    name: { en: '17. Hearthlight Atrium', it: '17. Atrio del Focolare' },
    bossName: { en: 'Hestia, Hearthkeeper', it: 'Estia, Custode del Focolare' },
    deckIds: ['oly_hestia', 'oly_eros', 'oly_hebe', 'oly_demeter', 'oly_dionysus', 'oly_nike', 'oly_iris', 'oly_orpheus', 'oly_artemis', 'oly_hephaestus', 'oly_athena', 'oly_heracles'],
  },
  {
    id: 'stage_18',
    order: 18,
    act: 2,
    pantheon: 'olympus',
    persona: 'oracle',
    name: { en: '18. Amber Throne', it: '18. Trono d’Ambra' },
    bossName: { en: 'Hera, Queen of Heaven', it: 'Era, Regina del Cielo' },
    deckIds: ['oly_hera', 'oly_hestia', 'oly_eros', 'oly_persephone', 'oly_nike', 'oly_zeus', 'oly_poseidon', 'oly_hades', 'oly_apollo', 'oly_athena', 'oly_hephaestus', 'oly_ares'],
  },
  {
    id: 'stage_19',
    order: 19,
    act: 2,
    pantheon: 'asgard',
    persona: 'acolyte',
    name: { en: '19. Dawn Chariot', it: '19. Carro dell’Alba' },
    bossName: { en: 'Sól, Sun-Charioteer', it: 'Sol, Auriga del Sole' },
    deckIds: ['asg_sol', 'asg_eir', 'asg_njord', 'asg_idun', 'asg_bragi', 'asg_valkyrie', 'asg_fenrir', 'asg_freya', 'asg_skadi', 'asg_huginn', 'asg_ratatoskr', 'asg_tyr'],
  },
  {
    id: 'stage_20',
    order: 20,
    act: 2,
    pantheon: 'asgard',
    persona: 'oracle',
    name: { en: '20. Spinning Hall', it: '20. Sala della Conocchia' },
    bossName: { en: 'Frigg, Queen of the Aesir', it: 'Frigg, Regina degli Aesir' },
    deckIds: ['asg_frigg', 'asg_sol', 'asg_eir', 'asg_hel', 'asg_odin', 'asg_baldur', 'asg_thor', 'asg_loki', 'asg_heimdall', 'asg_freyr', 'asg_sif', 'asg_idun'],
  },
  {
    id: 'stage_21',
    order: 21,
    act: 2,
    pantheon: 'duat',
    persona: 'acolyte',
    name: { en: '21. First Light Dune', it: '21. Duna della Prima Luce' },
    bossName: { en: 'Khepri, Dawn Scarab', it: 'Khepri, Scarabeo dell’Alba' },
    deckIds: ['dua_khepri', 'dua_wepwawet', 'dua_khonsu', 'dua_nephthys', 'dua_ptah', 'dua_neith', 'dua_scarab', 'dua_bastet', 'dua_maat', 'dua_thoth', 'dua_isis', 'dua_osiris'],
  },
  {
    id: 'stage_22',
    order: 22,
    act: 2,
    pantheon: 'duat',
    persona: 'oracle',
    name: { en: '22. Golden Feast', it: '22. Banchetto Dorato' },
    bossName: { en: 'Hathor, Lady of Joy', it: 'Hathor, Signora della Gioia' },
    deckIds: ['dua_hathor', 'dua_amun', 'dua_khepri', 'dua_wepwawet', 'dua_ra', 'dua_anubis', 'dua_horus', 'dua_set', 'dua_sekhmet', 'dua_osiris', 'dua_isis', 'dua_apophis'],
  },
  {
    id: 'stage_23',
    order: 23,
    act: 2,
    pantheon: 'jade',
    persona: 'strategos',
    name: { en: '23. Sea of Pebbles', it: '23. Mare di Sassolini' },
    bossName: { en: 'Jingwei, Sea-Filling Bird', it: 'Jingwei, l’Uccello che Colma il Mare' },
    deckIds: ['jad_jingwei', 'jad_bai_suzhen', 'jad_mazu', 'jad_houyi', 'jad_nuwa', 'jad_nezha', 'jad_chang_e', 'jad_kitsune', 'jad_rabbit', 'jad_guanyin', 'jad_erlang', 'jad_xuanwu'],
  },
  {
    id: 'stage_24',
    order: 24,
    act: 2,
    pantheon: 'jade',
    persona: 'oracle',
    name: { en: '24. Storm Over the Strait', it: '24. Tempesta sullo Stretto' },
    bossName: { en: 'Susanoo, Storm-Blade', it: 'Susanoo, Lama della Tempesta' },
    deckIds: ['jad_susanoo', 'jad_bai_suzhen', 'jad_jingwei', 'jad_nuwa', 'jad_sovereign', 'jad_amaterasu', 'jad_wukong', 'jad_azure_dragon', 'jad_kitsune', 'jad_ninetail', 'jad_mazu', 'jad_guanyin'],
  },
];
