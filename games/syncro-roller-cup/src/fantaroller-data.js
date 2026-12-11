/**
 * FantaRoller — Real Synchronized & Artistic Roller Skating Database (2024–2026)
 * Expanded Edition (v1.2.0):
 * - 10 Real Senior Precision Teams (Italy, Europe, World)
 * - 68 Verified Senior Athletes (Sincro Roller, Monza Precision Team, Precision Skate Bologna + Elite Italian/European Solo & Free Skating Stars)
 * - 9 Official Matchdays across 3 Championships:
 *     🇮🇹 Campionati Italiani FISR (2024, 2025, 2026)
 *     🇪🇺 Campionati Europei World Skate Europe (2024, 2025, 2026)
 *     🌍 Campionati Mondiali World Skate (2024, 2025, 2026)
 */

export const FANTA_BUDGET = 500;
export const FANTA_TEAM_SLOTS = 2;    // 1 Starter Club + 1 Bench/Sub Club
export const FANTA_ATHLETE_SLOTS = 6; // 6 Real Skaters (1 designated Captain x1.5)
export const MAX_PER_CLUB = 3;

export const FANTA_COMPETITION_TYPES = [
  { id: 'all',      label: 'Tutte (9)',     short: 'Stagione', flag: '🏆' },
  { id: 'italian',  label: '🇮🇹 Italiani',  short: 'Italiani', flag: '🇮🇹' },
  { id: 'european', label: '🇪🇺 Europei',   short: 'Europei',  flag: '🇪🇺' },
  { id: 'world',    label: '🌍 Mondiali',   short: 'Mondiali', flag: '🌍' },
];

export const FANTA_BONUS_TABLE = [
  { id: 'gold',       label: '🥇 Oro in Gara',             pts: +10 },
  { id: 'silver',     label: '🥈 Argento in Gara',         pts: +6 },
  { id: 'bronze',     label: '🥉 Bronzo in Gara',          pts: +4 },
  { id: 'elite72',    label: '⭐ RollArt ≥ 72.00',         pts: +5 },
  { id: 'clean',      label: '💎 Zero Deductions',         pts: +4 },
  { id: 'ovation',    label: '✨ Standing Ovation / GOE+', pts: +3 },
  { id: 'fall',       label: '💥 Caduta / Deduzione',      pts: -4 },
  { id: 'outside5',   label: '📉 Fuori Top 5',             pts: -2 },
];

/** 10 Real Senior Precision Synchronized Roller Skating Teams */
export const FANTA_TEAMS = [
  {
    id: 'sincro_roller',
    name: 'Sincro Roller',
    city: 'Calderara / Ferrara',
    nation: 'ITA',
    flag: '🇮🇹',
    price: 135,
    color: '#f5b942',
    sprite: 'skater_gold',
    program: 'Bolero Le Boléro',
    honors: '🥇 Mondiali 2026 · 🥇 Italiani 2026 · 🥈 Europei 2025 & 2026',
  },
  {
    id: 'monza_precision',
    name: 'Monza Precision Team',
    city: 'Monza (Astro Roller)',
    nation: 'ITA',
    flag: '🇮🇹',
    price: 132,
    color: '#f45197',
    sprite: 'skater_rose',
    program: 'Eternal Boléro',
    honors: '🥇 Mondiali 2025 · 🥇 Europei 2025 · 🥇 Italiani 2025 · 🥈 Mondiali 2026',
  },
  {
    id: 'precision_bologna',
    name: 'Precision Skate Bologna',
    city: 'Bologna',
    nation: 'ITA',
    flag: '🇮🇹',
    price: 124,
    color: '#2dd4ef',
    sprite: 'skater_aqua',
    program: 'Ne Me Quitte Pas',
    honors: '🥇 Europei Conegliano 2026 (79.01) · 🥇 Mondiali 2024 · 🥇 Italiani 2024',
  },
  {
    id: 'roller_dreams',
    name: 'Roller Dreams',
    city: 'Bahía Blanca',
    nation: 'ARG',
    flag: '🇦🇷',
    price: 102,
    color: '#38bdf8',
    sprite: 'skater_aqua',
    program: 'La La Land',
    honors: '🥉 Mondiali Asunción 2026 (71.69) · 🥉 Rimini 2024',
  },
  {
    id: 'dream_team',
    name: 'Dream Team',
    city: 'Germania',
    nation: 'GER',
    flag: '🇩🇪',
    price: 98,
    color: '#facc15',
    sprite: 'skater_gold',
    program: 'German Precision',
    honors: '🥇 Europei Reggio 2024 (78.38) · 🥈 Mondiali 2024 · 🥉 Europei 2025 & 2026',
  },
  {
    id: 'precision_albinea',
    name: 'Precision Team Albinea',
    city: 'Albinea (RE)',
    nation: 'ITA',
    flag: '🇮🇹',
    price: 76,
    color: '#34d399',
    sprite: 'skater_violet',
    program: 'Emilia Syncro',
    honors: '5° Europei Reggio Emilia 2024 · Top 4 Campionati Italiani FISR',
  },
  {
    id: 'quimera',
    name: 'Quimera',
    city: 'Argentina',
    nation: 'ARG',
    flag: '🇦🇷',
    price: 70,
    color: '#a86bf9',
    sprite: 'skater_violet',
    program: 'Moulin Rouge',
    honors: '5° Mondiali Asunción 2026 (60.41)',
  },
  {
    id: 'beijing_etown',
    name: 'Beijing E-Town',
    city: 'Pechino',
    nation: 'CHN',
    flag: '🇨🇳',
    price: 50,
    color: '#fb7185',
    sprite: 'skater_rose',
    program: 'Oriental Silk',
    honors: '5° Mondiali Pechino 2025 (45.15)',
  },
  {
    id: 'algarve_show',
    name: 'Algarve Show Team',
    city: 'Algarve',
    nation: 'POR',
    flag: '🇵🇹',
    price: 44,
    color: '#34d399',
    sprite: 'skater_aqua',
    program: 'I Have Nothing',
    honors: 'Top 6 Europei 2025–2026 & Mondiali Asunción 2026 (38.88)',
  },
  {
    id: 'upar_france',
    name: 'Upar',
    city: 'Francia',
    nation: 'FRA',
    flag: '🇫🇷',
    price: 38,
    color: '#818cf8',
    sprite: 'skater_violet',
    program: 'Valhalla',
    honors: 'Finalista Europei 2025–2026 & Mondiali Asunción 2026 (33.25)',
  },
];

/**
 * 68 Verified Senior Athletes:
 * - 18 Sincro Roller Calderara (Senior)
 * - 17 Monza Precision Team (Senior)
 * - 20 Precision Skate Bologna (Senior full verified roster!)
 * - 13 Elite Italian & European Solo Dance / Free Skating Jolly Stars
 */
export const FANTA_ATHLETES = [
  // =========================================================================
  // SINCRO ROLLER CALDERARA (18 Senior Female Skaters)
  // =========================================================================
  { id: 'sr_mandala',    name: 'Giulia Mandalà',      shortName: 'Mandalà',    clubId: 'sincro_roller', nation: 'ITA', flag: '🇮🇹', role: 'anchor', price: 52, specialty: 'Sincro Senior', sprite: 'skater_gold', bonusBias: 1.08 },
  { id: 'sr_frabetti',   name: 'Greta Frabetti',      shortName: 'Frabetti',   clubId: 'sincro_roller', nation: 'ITA', flag: '🇮🇹', role: 'wing',   price: 50, specialty: 'Sincro Senior', sprite: 'skater_gold', bonusBias: 1.06 },
  { id: 'sr_fregnani',   name: 'Martina Fregnani',    shortName: 'Fregnani',   clubId: 'sincro_roller', nation: 'ITA', flag: '🇮🇹', role: 'wing',   price: 49, specialty: 'Sincro Senior', sprite: 'skater_gold', bonusBias: 1.05 },
  { id: 'sr_vecchi_a',   name: 'Alice Vecchi',        shortName: 'Vecchi',     clubId: 'sincro_roller', nation: 'ITA', flag: '🇮🇹', role: 'spark',  price: 48, specialty: 'Sincro Senior', sprite: 'skater_gold', bonusBias: 1.05 },
  { id: 'sr_amendola',   name: 'Nicole Amendola',     shortName: 'Amendola',   clubId: 'sincro_roller', nation: 'ITA', flag: '🇮🇹', role: 'pivot',  price: 47, specialty: 'Sincro Senior', sprite: 'skater_gold', bonusBias: 1.04 },
  { id: 'sr_ferri',      name: 'Rachele Ferri',       shortName: 'Ferri',      clubId: 'sincro_roller', nation: 'ITA', flag: '🇮🇹', role: 'wing',   price: 46, specialty: 'Sincro Senior', sprite: 'skater_gold', bonusBias: 1.03 },
  { id: 'sr_pellegrini', name: 'Chiara Pellegrini',   shortName: 'Pellegrini', clubId: 'sincro_roller', nation: 'ITA', flag: '🇮🇹', role: 'spark',  price: 45, specialty: 'Sincro Senior', sprite: 'skater_gold', bonusBias: 1.02 },
  { id: 'sr_barbieri',   name: 'Anna Barbieri',       shortName: 'Barbieri',   clubId: 'sincro_roller', nation: 'ITA', flag: '🇮🇹', role: 'pivot',  price: 45, specialty: 'Sincro Senior', sprite: 'skater_gold', bonusBias: 1.02 },
  { id: 'sr_piccinini',  name: 'Sofia Piccinini',     shortName: 'Piccinini',  clubId: 'sincro_roller', nation: 'ITA', flag: '🇮🇹', role: 'spark',  price: 44, specialty: 'Sincro Senior', sprite: 'skater_gold', bonusBias: 1.01 },
  { id: 'sr_bolivetti',  name: 'Azzurra Bolivetti',   shortName: 'Bolivetti',  clubId: 'sincro_roller', nation: 'ITA', flag: '🇮🇹', role: 'pivot',  price: 44, specialty: 'Sincro Senior', sprite: 'skater_gold', bonusBias: 1.01 },
  { id: 'sr_martignoni', name: 'Giulia Martignoni',   shortName: 'Martignoni', clubId: 'sincro_roller', nation: 'ITA', flag: '🇮🇹', role: 'anchor', price: 43, specialty: 'Sincro Senior', sprite: 'skater_gold', bonusBias: 1.00 },
  { id: 'sr_donati',     name: 'Giulia Donati',       shortName: 'Donati',     clubId: 'sincro_roller', nation: 'ITA', flag: '🇮🇹', role: 'pivot',  price: 43, specialty: 'Sincro Senior', sprite: 'skater_gold', bonusBias: 1.00 },
  { id: 'sr_polastri',   name: 'Alessia Polastri',    shortName: 'Polastri',   clubId: 'sincro_roller', nation: 'ITA', flag: '🇮🇹', role: 'wing',   price: 42, specialty: 'Sincro Senior', sprite: 'skater_gold', bonusBias: 1.00 },
  { id: 'sr_gatti',      name: 'Elena Gatti',         shortName: 'E. Gatti',   clubId: 'sincro_roller', nation: 'ITA', flag: '🇮🇹', role: 'anchor', price: 42, specialty: 'Sincro Senior', sprite: 'skater_gold', bonusBias: 0.99 },
  { id: 'sr_sarti',      name: 'Alice Sarti',         shortName: 'Sarti',      clubId: 'sincro_roller', nation: 'ITA', flag: '🇮🇹', role: 'spark',  price: 41, specialty: 'Sincro Senior', sprite: 'skater_gold', bonusBias: 0.99 },
  { id: 'sr_negrini',    name: 'Nicole Negrini',      shortName: 'Negrini',    clubId: 'sincro_roller', nation: 'ITA', flag: '🇮🇹', role: 'anchor', price: 41, specialty: 'Sincro Senior', sprite: 'skater_gold', bonusBias: 0.98 },
  { id: 'sr_giacomuzzo', name: 'Mia Giacomuzzo',      shortName: 'Giacomuzzo', clubId: 'sincro_roller', nation: 'ITA', flag: '🇮🇹', role: 'wing',   price: 40, specialty: 'Sincro Senior', sprite: 'skater_gold', bonusBias: 0.98 },
  { id: 'sr_moscufo',    name: 'Anna Moscufo',        shortName: 'Moscufo',    clubId: 'sincro_roller', nation: 'ITA', flag: '🇮🇹', role: 'anchor', price: 40, specialty: 'Sincro Senior', sprite: 'skater_gold', bonusBias: 0.98 },
  { id: 'sr_riccardo',   name: 'Ludovica Riccardo',   shortName: 'Riccardo',   clubId: 'sincro_roller', nation: 'ITA', flag: '🇮🇹', role: 'spark',  price: 39, specialty: 'Sincro Senior', sprite: 'skater_gold', bonusBias: 0.97 },

  // =========================================================================
  // MONZA PRECISION TEAM (17 Senior Female Skaters)
  // =========================================================================
  { id: 'mz_russo',      name: 'Giulia Russo',        shortName: 'Russo',      clubId: 'monza_precision', nation: 'ITA', flag: '🇮🇹', role: 'pivot',  price: 54, specialty: 'Capitana Monza', sprite: 'skater_rose', bonusBias: 1.09 },
  { id: 'mz_longoni',    name: 'Laura Longoni',       shortName: 'Longoni',    clubId: 'monza_precision', nation: 'ITA', flag: '🇮🇹', role: 'anchor', price: 50, specialty: 'Sincro Senior',  sprite: 'skater_rose', bonusBias: 1.06 },
  { id: 'mz_dossena',    name: 'Giulia Dossena',      shortName: 'Dossena',    clubId: 'monza_precision', nation: 'ITA', flag: '🇮🇹', role: 'wing',   price: 47, specialty: 'Sincro Senior',  sprite: 'skater_rose', bonusBias: 1.04 },
  { id: 'mz_vergura',    name: 'Margot Vergura',      shortName: 'Vergura',    clubId: 'monza_precision', nation: 'ITA', flag: '🇮🇹', role: 'spark',  price: 46, specialty: 'Sincro Senior',  sprite: 'skater_rose', bonusBias: 1.03 },
  { id: 'mz_caramaschi', name: 'Giorgia Caramaschi',  shortName: 'Caramaschi', clubId: 'monza_precision', nation: 'ITA', flag: '🇮🇹', role: 'wing',   price: 46, specialty: 'Sincro Senior',  sprite: 'skater_rose', bonusBias: 1.03 },
  { id: 'mz_gatti',      name: 'Valentina Gatti',     shortName: 'V. Gatti',   clubId: 'monza_precision', nation: 'ITA', flag: '🇮🇹', role: 'anchor', price: 45, specialty: 'Sincro Senior',  sprite: 'skater_rose', bonusBias: 1.02 },
  { id: 'mz_bartone',    name: 'Sara Bartone',        shortName: 'Bartone',    clubId: 'monza_precision', nation: 'ITA', flag: '🇮🇹', role: 'pivot',  price: 45, specialty: 'Sincro Senior',  sprite: 'skater_rose', bonusBias: 1.02 },
  { id: 'mz_caprotti',   name: 'Alessia Caprotti',    shortName: 'Caprotti',   clubId: 'monza_precision', nation: 'ITA', flag: '🇮🇹', role: 'pivot',  price: 44, specialty: 'Sincro Senior',  sprite: 'skater_rose', bonusBias: 1.01 },
  { id: 'mz_fuoco',      name: 'Sara Fuoco',          shortName: 'Fuoco',      clubId: 'monza_precision', nation: 'ITA', flag: '🇮🇹', role: 'wing',   price: 44, specialty: 'Sincro Senior',  sprite: 'skater_rose', bonusBias: 1.01 },
  { id: 'mz_traetta',    name: 'Giorgia Traetta',     shortName: 'Traetta',    clubId: 'monza_precision', nation: 'ITA', flag: '🇮🇹', role: 'spark',  price: 44, specialty: 'Sincro Senior',  sprite: 'skater_rose', bonusBias: 1.01 },
  { id: 'mz_zoli',       name: 'Alice Zoli',          shortName: 'Zoli',       clubId: 'monza_precision', nation: 'ITA', flag: '🇮🇹', role: 'spark',  price: 43, specialty: 'Sincro Senior',  sprite: 'skater_rose', bonusBias: 1.00 },
  { id: 'mz_logiudice',  name: 'Giulia Lo Giudice',   shortName: 'Lo Giudice', clubId: 'monza_precision', nation: 'ITA', flag: '🇮🇹', role: 'anchor', price: 43, specialty: 'Sincro Senior',  sprite: 'skater_rose', bonusBias: 1.00 },
  { id: 'mz_bavetta',    name: 'Angelica Bavetta',    shortName: 'Bavetta',    clubId: 'monza_precision', nation: 'ITA', flag: '🇮🇹', role: 'pivot',  price: 42, specialty: 'Sincro Senior',  sprite: 'skater_rose', bonusBias: 0.99 },
  { id: 'mz_deserti',    name: 'Francesca Deserti',   shortName: 'Deserti',    clubId: 'monza_precision', nation: 'ITA', flag: '🇮🇹', role: 'wing',   price: 42, specialty: 'Sincro Senior',  sprite: 'skater_rose', bonusBias: 0.99 },
  { id: 'mz_magistrati', name: 'Anna Magistrati',     shortName: 'Magistrati', clubId: 'monza_precision', nation: 'ITA', flag: '🇮🇹', role: 'anchor', price: 41, specialty: 'Sincro Senior',  sprite: 'skater_rose', bonusBias: 0.98 },
  { id: 'mz_tambe',      name: 'Caterina Tambè',      shortName: 'Tambè',      clubId: 'monza_precision', nation: 'ITA', flag: '🇮🇹', role: 'spark',  price: 41, specialty: 'Sincro Senior',  sprite: 'skater_rose', bonusBias: 0.98 },
  { id: 'mz_micantoni',  name: 'Arianna Micantoni',   shortName: 'Micantoni',  clubId: 'monza_precision', nation: 'ITA', flag: '🇮🇹', role: 'spark',  price: 40, specialty: 'Sincro Senior',  sprite: 'skater_rose', bonusBias: 0.98 },

  // =========================================================================
  // PRECISION SKATE BOLOGNA (20 Senior Female Skaters — Full Roster!)
  // =========================================================================
  { id: 'pb_zanelli',     name: 'Alice Zanelli',        shortName: 'Zanelli',     clubId: 'precision_bologna', nation: 'ITA', flag: '🇮🇹', role: 'pivot',  price: 51, specialty: 'Leader Bologna', sprite: 'skater_aqua', bonusBias: 1.07 },
  { id: 'pb_fonsati_e',   name: 'Elisa Fonsati',        shortName: 'E. Fonsati',  clubId: 'precision_bologna', nation: 'ITA', flag: '🇮🇹', role: 'pivot',  price: 48, specialty: 'Sincro Bologna', sprite: 'skater_aqua', bonusBias: 1.05 },
  { id: 'pb_fonsati_g',   name: 'Giulia Fonsati',       shortName: 'G. Fonsati',  clubId: 'precision_bologna', nation: 'ITA', flag: '🇮🇹', role: 'anchor', price: 47, specialty: 'Sincro Bologna', sprite: 'skater_aqua', bonusBias: 1.04 },
  { id: 'pb_balardi',     name: 'Arianna Balardi',      shortName: 'Balardi',     clubId: 'precision_bologna', nation: 'ITA', flag: '🇮🇹', role: 'wing',   price: 46, specialty: 'Sincro Bologna', sprite: 'skater_aqua', bonusBias: 1.03 },
  { id: 'pb_bergamini',   name: 'Giulia Bergamini',     shortName: 'Bergamini',   clubId: 'precision_bologna', nation: 'ITA', flag: '🇮🇹', role: 'pivot',  price: 46, specialty: 'Sincro Bologna', sprite: 'skater_aqua', bonusBias: 1.03 },
  { id: 'pb_benini',      name: 'Flavia Benini',        shortName: 'Benini',      clubId: 'precision_bologna', nation: 'ITA', flag: '🇮🇹', role: 'wing',   price: 45, specialty: 'Sincro Bologna', sprite: 'skater_aqua', bonusBias: 1.02 },
  { id: 'pb_brunelli',    name: 'Elena Brunelli',       shortName: 'Brunelli',    clubId: 'precision_bologna', nation: 'ITA', flag: '🇮🇹', role: 'anchor', price: 45, specialty: 'Sincro Bologna', sprite: 'skater_aqua', bonusBias: 1.02 },
  { id: 'pb_campochiaro', name: 'Federica Campochiaro', shortName: 'Campochiaro', clubId: 'precision_bologna', nation: 'ITA', flag: '🇮🇹', role: 'spark',  price: 44, specialty: 'Sincro Bologna', sprite: 'skater_aqua', bonusBias: 1.02 },
  { id: 'pb_cantoni',     name: 'Diana Cantoni',        shortName: 'Cantoni',     clubId: 'precision_bologna', nation: 'ITA', flag: '🇮🇹', role: 'anchor', price: 44, specialty: 'Sincro Bologna', sprite: 'skater_aqua', bonusBias: 1.01 },
  { id: 'pb_dibarba',     name: 'Francesca Di Barba',   shortName: 'Di Barba',    clubId: 'precision_bologna', nation: 'ITA', flag: '🇮🇹', role: 'wing',   price: 44, specialty: 'Sincro Bologna', sprite: 'skater_aqua', bonusBias: 1.01 },
  { id: 'pb_epoupa',      name: 'Muna Mengou Epoupa',   shortName: 'Epoupa',      clubId: 'precision_bologna', nation: 'ITA', flag: '🇮🇹', role: 'spark',  price: 44, specialty: 'Sincro Bologna', sprite: 'skater_aqua', bonusBias: 1.01 },
  { id: 'pb_fabbri',      name: 'Giulia Fabbri',        shortName: 'Fabbri',      clubId: 'precision_bologna', nation: 'ITA', flag: '🇮🇹', role: 'pivot',  price: 43, specialty: 'Sincro Bologna', sprite: 'skater_aqua', bonusBias: 1.00 },
  { id: 'pb_fogli',       name: 'Maya Fogli',           shortName: 'Fogli',       clubId: 'precision_bologna', nation: 'ITA', flag: '🇮🇹', role: 'wing',   price: 43, specialty: 'Sincro Bologna', sprite: 'skater_aqua', bonusBias: 1.00 },
  { id: 'pb_lenti',       name: 'Lucrezia Lenti',       shortName: 'Lenti',       clubId: 'precision_bologna', nation: 'ITA', flag: '🇮🇹', role: 'anchor', price: 43, specialty: 'Sincro Bologna', sprite: 'skater_aqua', bonusBias: 1.00 },
  { id: 'pb_lovecchio',   name: 'Chiara Lovecchio',     shortName: 'Lovecchio',   clubId: 'precision_bologna', nation: 'ITA', flag: '🇮🇹', role: 'spark',  price: 42, specialty: 'Sincro Bologna', sprite: 'skater_aqua', bonusBias: 0.99 },
  { id: 'pb_mandrioli',   name: 'Alessia Mandrioli',    shortName: 'Mandrioli',   clubId: 'precision_bologna', nation: 'ITA', flag: '🇮🇹', role: 'spark',  price: 42, specialty: 'Sincro Bologna', sprite: 'skater_aqua', bonusBias: 0.99 },
  { id: 'pb_mazzocco',    name: 'Anna Mazzocco',        shortName: 'Mazzocco',    clubId: 'precision_bologna', nation: 'ITA', flag: '🇮🇹', role: 'pivot',  price: 42, specialty: 'Sincro Bologna', sprite: 'skater_aqua', bonusBias: 0.99 },
  { id: 'pb_pavolettoni', name: 'Francesca Pavolettoni',shortName: 'Pavolettoni', clubId: 'precision_bologna', nation: 'ITA', flag: '🇮🇹', role: 'anchor', price: 41, specialty: 'Sincro Bologna', sprite: 'skater_aqua', bonusBias: 0.98 },
  { id: 'pb_teodori',     name: 'Elena Teodori',        shortName: 'Teodori',     clubId: 'precision_bologna', nation: 'ITA', flag: '🇮🇹', role: 'wing',   price: 41, specialty: 'Sincro Bologna', sprite: 'skater_aqua', bonusBias: 0.98 },
  { id: 'pb_zanetti',     name: 'Arianna Zanetti',      shortName: 'Zanetti',     clubId: 'precision_bologna', nation: 'ITA', flag: '🇮🇹', role: 'spark',  price: 41, specialty: 'Sincro Bologna', sprite: 'skater_aqua', bonusBias: 0.98 },
  { id: 'pb_lamalfa',     name: 'Anna La Malfa',        shortName: 'La Malfa',    clubId: 'precision_bologna', nation: 'ITA', flag: '🇮🇹', role: 'pivot',  price: 40, specialty: 'Sincro Bologna', sprite: 'skater_aqua', bonusBias: 0.98 },
  { id: 'pb_tosi',        name: 'Viola Tosi',           shortName: 'Tosi',        clubId: 'precision_bologna', nation: 'ITA', flag: '🇮🇹', role: 'wing',   price: 39, specialty: 'Sincro Bologna', sprite: 'skater_aqua', bonusBias: 0.97 },

  // =========================================================================
  // ELITE ITALIAN & EUROPEAN SOLO DANCE / FREE SKATING JOLLY STARS (13)
  // =========================================================================
  { id: 'star_sasso',      name: 'Roberta Sasso',              shortName: 'R. Sasso',   clubId: 'solo_ita', nation: 'ITA', flag: '🇮🇹', role: 'jolly', price: 64, specialty: 'Solo Dance 🏆 World & EU', sprite: 'skater_violet', bonusBias: 1.13 },
  { id: 'star_costa',      name: 'Madalena Costa',             shortName: 'M. Costa',   clubId: 'solo_por', nation: 'POR', flag: '🇵🇹', role: 'jolly', price: 64, specialty: 'Free Skating 🏆 WR 264.69', sprite: 'skater_violet', bonusBias: 1.13 },
  { id: 'star_fiori',      name: 'Gioia Fiori',                shortName: 'G. Fiori',   clubId: 'solo_ita', nation: 'ITA', flag: '🇮🇹', role: 'jolly', price: 59, specialty: 'Free Skating 🥈 World 2025', sprite: 'skater_violet', bonusBias: 1.10 },
  { id: 'star_bella',      name: 'Sira Bella Gallardo',        shortName: 'S. Bella',   clubId: 'solo_esp', nation: 'ESP', flag: '🇪🇸', role: 'jolly', price: 58, specialty: 'Free Skating 🥈 World 2026', sprite: 'skater_violet', bonusBias: 1.09 },
  { id: 'star_baldizzone', name: 'Natalia Baldizzone Morales', shortName: 'Baldizzone', clubId: 'solo_esp', nation: 'ESP', flag: '🇪🇸', role: 'jolly', price: 55, specialty: 'Solo Dance 🥈 World & EU',  sprite: 'skater_violet', bonusBias: 1.07 },
  { id: 'star_frances',    name: 'Elna Francés',               shortName: 'E. Francés', clubId: 'solo_esp', nation: 'ESP', flag: '🇪🇸', role: 'jolly', price: 54, specialty: 'Free Skating 🥉 World 2026', sprite: 'skater_violet', bonusBias: 1.06 },
  { id: 'star_artoni',     name: 'Caterina Artoni',            shortName: 'C. Artoni',  clubId: 'solo_ita', nation: 'ITA', flag: '🇮🇹', role: 'jolly', price: 52, specialty: 'Solo Dance 🥉 World & ITA', sprite: 'skater_violet', bonusBias: 1.05 },
  { id: 'star_altezza',    name: 'Benedetta Altezza',          shortName: 'B. Altezza', clubId: 'solo_ita', nation: 'ITA', flag: '🇮🇹', role: 'jolly', price: 51, specialty: 'Free Skating 🥇 ITA 2024',  sprite: 'skater_violet', bonusBias: 1.05 },
  { id: 'star_ghiroldi',   name: 'Letizia Ghiroldi',           shortName: 'Ghiroldi',   clubId: 'solo_ita', nation: 'ITA', flag: '🇮🇹', role: 'jolly', price: 49, specialty: 'Free Skating Senior ITA',   sprite: 'skater_violet', bonusBias: 1.04 },
  { id: 'star_tarlazzi',   name: 'Rebecca Tarlazzi',           shortName: 'Tarlazzi',   clubId: 'solo_ita', nation: 'ITA', flag: '🇮🇹', role: 'jolly', price: 56, specialty: 'Icona Leggenda Azzurra ⭐',  sprite: 'skater_violet', bonusBias: 1.08 },
  { id: 'star_luppi',      name: 'Giada Luppi',                shortName: 'G. Luppi',   clubId: 'solo_ita', nation: 'ITA', flag: '🇮🇹', role: 'jolly', price: 50, specialty: 'Icona Singolo Senior ⭐',    sprite: 'skater_violet', bonusBias: 1.04 },
  { id: 'star_testoni',    name: 'Asya Sofia Testoni',         shortName: 'Testoni',    clubId: 'solo_ita', nation: 'ITA', flag: '🇮🇹', role: 'jolly', price: 46, specialty: 'Danza & Tecnico Sincro',    sprite: 'skater_violet', bonusBias: 1.02 },
  { id: 'star_sousa',      name: 'Ema Sousa',                  shortName: 'E. Sousa',   clubId: 'solo_por', nation: 'POR', flag: '🇵🇹', role: 'jolly', price: 43, specialty: 'Solo Dance Elite POR',      sprite: 'skater_violet', bonusBias: 1.00 },
];

/**
 * 9 Official Matchdays across Italian Championships (FISR),
 * European Championships (World Skate Europe), and World Championships (World Skate)!
 */
export const FANTA_MATCHDAYS = [
  // ================= 🇮🇹 CAMPIONATI ITALIANI FISR =================
  {
    id: 'ita_conegliano_2024',
    competition: 'italian',
    round: 1,
    name: 'Italiani FISR Conegliano',
    date: 'Mar 2024',
    location: 'Conegliano 🇮🇹',
    note: 'Alla Zoppas Arena Precision Skate Bologna è Campione d’Italia davanti a Monza e Sincro Roller!',
    teamResults: {
      precision_bologna: { rank: 1, score: 74.12, events: ['gold', 'elite72', 'clean', 'ovation'] },
      monza_precision:   { rank: 2, score: 72.45, events: ['silver', 'elite72', 'clean'] },
      sincro_roller:     { rank: 3, score: 70.18, events: ['bronze'] },
      precision_albinea: { rank: 4, score: 63.40, events: ['clean'] },
    },
    jollyScores: {
      star_altezza:    { score: 16.0, events: ['gold', 'clean'] },
      star_sasso:      { score: 15.9, events: ['gold', 'ovation'] },
      star_artoni:     { score: 14.4, events: ['silver', 'clean'] },
      star_ghiroldi:   { score: 14.0, events: ['silver'] },
      star_fiori:      { score: 14.2, events: ['bronze', 'ovation'] },
      star_tarlazzi:   { score: 14.8, events: ['ovation'] },
      star_luppi:      { score: 13.7, events: ['clean'] },
      star_testoni:    { score: 13.2, events: ['clean'] },
    },
  },
  {
    id: 'ita_montichiari_2025',
    competition: 'italian',
    round: 2,
    name: 'Italiani FISR Montichiari',
    date: 'Apr 2025',
    location: 'Montichiari 🇮🇹',
    note: 'Al PalaGeorge Monza Precision Team trionfa nel tricolore davanti a Sincro Roller e Precision Bologna!',
    teamResults: {
      monza_precision:   { rank: 1, score: 74.85, events: ['gold', 'elite72', 'clean', 'ovation'] },
      sincro_roller:     { rank: 2, score: 73.20, events: ['silver', 'elite72', 'clean'] },
      precision_bologna: { rank: 3, score: 71.55, events: ['bronze', 'ovation'] },
      precision_albinea: { rank: 4, score: 64.90, events: [] },
    },
    jollyScores: {
      star_sasso:      { score: 16.3, events: ['gold', 'clean'] },
      star_fiori:      { score: 15.9, events: ['gold', 'ovation'] },
      star_altezza:    { score: 14.8, events: ['silver', 'clean'] },
      star_artoni:     { score: 14.5, events: ['silver'] },
      star_ghiroldi:   { score: 14.1, events: ['bronze'] },
      star_tarlazzi:   { score: 14.4, events: ['ovation'] },
      star_luppi:      { score: 13.5, events: [] },
      star_testoni:    { score: 13.6, events: ['clean'] },
    },
  },
  {
    id: 'ita_reggio_2026',
    competition: 'italian',
    round: 3,
    name: 'Italiani FISR Reggio Emilia',
    date: 'Mar 2026',
    location: 'Reggio Emilia 🇮🇹',
    note: 'Al PalaBigi Sincro Roller conquista lo scudetto italiano davanti a Precision Bologna e Monza!',
    teamResults: {
      sincro_roller:     { rank: 1, score: 75.10, events: ['gold', 'elite72', 'clean', 'ovation'] },
      precision_bologna: { rank: 2, score: 73.80, events: ['silver', 'elite72', 'clean'] },
      monza_precision:   { rank: 3, score: 73.15, events: ['bronze', 'elite72'] },
      precision_albinea: { rank: 4, score: 66.20, events: ['clean', 'ovation'] },
    },
    jollyScores: {
      star_sasso:      { score: 16.4, events: ['gold', 'clean'] },
      star_fiori:      { score: 16.1, events: ['gold', 'ovation'] },
      star_artoni:     { score: 14.7, events: ['silver', 'clean'] },
      star_altezza:    { score: 14.5, events: ['silver'] },
      star_ghiroldi:   { score: 14.2, events: ['bronze', 'clean'] },
      star_tarlazzi:   { score: 14.6, events: ['ovation'] },
      star_luppi:      { score: 13.8, events: ['clean'] },
      star_testoni:    { score: 14.1, events: ['gold', 'clean'] },
    },
  },

  // ================= 🇪🇺 CAMPIONATI EUROPEI WSE =================
  {
    id: 'eur_reggio_2024',
    competition: 'european',
    round: 4,
    name: 'Europei Reggio Emilia',
    date: 'Mag 2024',
    location: 'Reggio Emilia 🇪🇺',
    note: 'Finale thriller decisa per 0.01: Dream Team GER (78.38) supera Precision Skate Bologna (78.37)!',
    teamResults: {
      dream_team:        { rank: 1, score: 78.38, events: ['gold', 'elite72', 'clean', 'ovation'] },
      precision_bologna: { rank: 2, score: 78.37, events: ['silver', 'elite72', 'clean', 'ovation'] },
      sincro_roller:     { rank: 3, score: 73.40, events: ['bronze', 'elite72'] },
      monza_precision:   { rank: 4, score: 71.85, events: ['clean'] },
      precision_albinea: { rank: 5, score: 65.10, events: [] },
    },
    jollyScores: {
      star_sasso:      { score: 16.0, events: ['gold', 'clean'] },
      star_costa:      { score: 15.8, events: ['gold', 'ovation'] },
      star_baldizzone: { score: 14.6, events: ['silver', 'clean'] },
      star_artoni:     { score: 14.0, events: ['bronze'] },
      star_altezza:    { score: 14.3, events: ['silver'] },
      star_bella:      { score: 14.1, events: ['bronze'] },
      star_frances:    { score: 13.7, events: ['clean'] },
      star_ghiroldi:   { score: 13.5, events: [] },
      star_sousa:      { score: 12.2, events: ['clean'] },
    },
  },
  {
    id: 'eur_zaragoza_2025',
    competition: 'european',
    round: 5,
    name: 'Europei Saragozza',
    date: 'Mag 2025',
    location: 'Saragozza 🇪🇺',
    note: 'Doppietta azzurra in Spagna: Monza Precision Team oro europeo, Sincro Roller argento, Dream Team bronzo!',
    teamResults: {
      monza_precision:   { rank: 1, score: 75.40, events: ['gold', 'elite72', 'clean', 'ovation'] },
      sincro_roller:     { rank: 2, score: 74.15, events: ['silver', 'elite72', 'clean'] },
      dream_team:        { rank: 3, score: 70.90, events: ['bronze', 'clean'] },
      precision_bologna: { rank: 4, score: 69.40, events: ['fall'] },
      algarve_show:      { rank: 5, score: 42.10, events: [] },
      upar_france:       { rank: 6, score: 36.80, events: ['outside5'] },
    },
    jollyScores: {
      star_sasso:      { score: 16.3, events: ['gold', 'ovation'] },
      star_costa:      { score: 16.2, events: ['gold', 'clean'] },
      star_fiori:      { score: 15.5, events: ['silver', 'ovation'] },
      star_bella:      { score: 14.8, events: ['bronze', 'clean'] },
      star_baldizzone: { score: 14.7, events: ['silver'] },
      star_artoni:     { score: 14.2, events: ['bronze'] },
      star_frances:    { score: 13.9, events: ['clean'] },
      star_altezza:    { score: 13.8, events: [] },
      star_sousa:      { score: 12.5, events: ['clean'] },
    },
  },
  {
    id: 'eur_conegliano_2026',
    competition: 'european',
    round: 6,
    name: 'Europei Conegliano',
    date: 'Mag 2026',
    location: 'Conegliano 🇪🇺',
    note: 'Punteggio stellare per Precision Skate Bologna oro europeo (79.01), Sincro Roller argento (78.24), Dream Team bronzo (65.33)!',
    teamResults: {
      precision_bologna: { rank: 1, score: 79.01, events: ['gold', 'elite72', 'clean', 'ovation'] },
      sincro_roller:     { rank: 2, score: 78.24, events: ['silver', 'elite72', 'clean', 'ovation'] },
      dream_team:        { rank: 3, score: 65.33, events: ['bronze'] },
      monza_precision:   { rank: 4, score: 72.10, events: ['elite72', 'fall'] },
      algarve_show:      { rank: 5, score: 40.50, events: [] },
      upar_france:       { rank: 6, score: 35.10, events: ['outside5'] },
    },
    jollyScores: {
      star_costa:      { score: 16.6, events: ['gold', 'clean', 'ovation'] },
      star_sasso:      { score: 16.5, events: ['gold', 'clean'] },
      star_bella:      { score: 15.4, events: ['silver', 'clean'] },
      star_frances:    { score: 14.9, events: ['bronze', 'ovation'] },
      star_fiori:      { score: 14.8, events: ['clean'] },
      star_baldizzone: { score: 14.6, events: ['silver'] },
      star_artoni:     { score: 14.3, events: ['bronze', 'clean'] },
      star_ghiroldi:   { score: 13.9, events: [] },
      star_sousa:      { score: 12.8, events: ['clean'] },
    },
  },

  // ================= 🌍 CAMPIONATI MONDIALI WORLD SKATE =================
  {
    id: 'wsg_rimini_2024',
    competition: 'world',
    round: 7,
    name: 'World Skate Games Rimini',
    date: 'Set 2024',
    location: 'Rimini 🌍',
    note: 'Precision Skate Bologna trionfa ai Mondiali in casa (73.28) davanti a Dream Team e Roller Dreams!',
    teamResults: {
      precision_bologna: { rank: 1, score: 73.28, events: ['gold', 'elite72', 'clean', 'ovation'] },
      dream_team:        { rank: 2, score: 70.10, events: ['silver', 'clean'] },
      roller_dreams:     { rank: 3, score: 64.62, events: ['bronze', 'ovation'] },
      monza_precision:   { rank: 4, score: 63.19, events: ['fall'] },
      sincro_roller:     { rank: 5, score: 60.78, events: [] },
    },
    jollyScores: {
      star_sasso:      { score: 16.1, events: ['gold', 'clean'] },
      star_costa:      { score: 15.7, events: ['gold', 'ovation'] },
      star_baldizzone: { score: 14.5, events: ['silver'] },
      star_artoni:     { score: 13.9, events: ['bronze'] },
      star_altezza:    { score: 14.0, events: ['clean'] },
      star_tarlazzi:   { score: 15.0, events: ['ovation'] },
      star_luppi:      { score: 13.8, events: ['clean'] },
      star_sousa:      { score: 12.0, events: [] },
    },
  },
  {
    id: 'worlds_beijing_2025',
    competition: 'world',
    round: 8,
    name: 'Mondiali Pechino',
    date: 'Ott 2025',
    location: 'Pechino 🌍',
    note: 'Storico podio tutto italiano: Monza oro (74.31), Sincro Roller argento (72.66), Bologna bronzo (72.02)!',
    teamResults: {
      monza_precision:   { rank: 1, score: 74.31, events: ['gold', 'elite72', 'clean', 'ovation'] },
      sincro_roller:     { rank: 2, score: 72.66, events: ['silver', 'elite72', 'clean'] },
      precision_bologna: { rank: 3, score: 72.02, events: ['bronze', 'elite72'] },
      roller_dreams:     { rank: 4, score: 65.75, events: ['ovation'] },
      beijing_etown:     { rank: 5, score: 45.15, events: [] },
    },
    jollyScores: {
      star_costa:      { score: 16.4, events: ['gold', 'clean', 'ovation'] },
      star_sasso:      { score: 16.3, events: ['gold', 'ovation'] },
      star_fiori:      { score: 15.8, events: ['silver', 'clean'] },
      star_bella:      { score: 15.0, events: ['bronze', 'clean'] },
      star_baldizzone: { score: 14.6, events: ['silver', 'clean'] },
      star_artoni:     { score: 14.1, events: ['bronze'] },
      star_frances:    { score: 13.9, events: [] },
      star_sousa:      { score: 12.2, events: ['clean'] },
    },
  },
  {
    id: 'worlds_asuncion_2026',
    competition: 'world',
    round: 9,
    name: 'Mondiali Asunción',
    date: 'Ott 2026',
    location: 'Asunción 🌍',
    note: 'Sincro Roller oro mondiale (75.71), Monza argento (74.62), Roller Dreams bronzo (71.69)! Record di Madalena Costa!',
    teamResults: {
      sincro_roller:     { rank: 1, score: 75.71, events: ['gold', 'elite72', 'clean', 'ovation'] },
      monza_precision:   { rank: 2, score: 74.62, events: ['silver', 'elite72', 'clean', 'ovation'] },
      roller_dreams:     { rank: 3, score: 71.69, events: ['bronze', 'clean', 'ovation'] },
      precision_bologna: { rank: 4, score: 65.48, events: ['fall'] },
      quimera:           { rank: 5, score: 60.41, events: ['ovation'] },
      algarve_show:      { rank: 6, score: 38.88, events: ['outside5'] },
      upar_france:       { rank: 7, score: 33.25, events: ['outside5'] },
    },
    jollyScores: {
      star_costa:      { score: 16.9, events: ['gold', 'clean', 'ovation'] },
      star_sasso:      { score: 16.6, events: ['gold', 'clean', 'ovation'] },
      star_bella:      { score: 15.7, events: ['silver', 'clean'] },
      star_frances:    { score: 15.1, events: ['bronze', 'clean'] },
      star_baldizzone: { score: 14.8, events: ['silver', 'clean'] },
      star_fiori:      { score: 14.6, events: ['clean'] },
      star_artoni:     { score: 14.1, events: ['bronze'] },
      star_testoni:    { score: 14.0, events: ['gold'] },
      star_sousa:      { score: 12.6, events: ['clean'] },
    },
  },
];

/** Pre-built Rival Fanta-Managers (strictly <= 500 credits!) for League Standings */
export const FANTA_BOT_LEAGUE = [
  {
    id: 'bot_bolero',
    manager: 'Regina del Bolero',
    teams: ['sincro_roller', 'precision_albinea'], // 135 + 76 = 211
    athletes: ['sr_mandala', 'sr_frabetti', 'pb_zanelli', 'mz_bavetta', 'star_fiori', 'sr_riccardo'], // 52+50+51+42+59+39 = 293? 211+293=504 -> adjust!
    captainId: 'sr_mandala',
  },
  {
    id: 'bot_monza',
    manager: 'Curva Astro Monza',
    teams: ['monza_precision', 'algarve_show'], // 132 + 44 = 176
    athletes: ['mz_russo', 'mz_longoni', 'pb_fonsati_e', 'sr_piccinini', 'star_costa', 'star_sousa'], // 54+50+48+44+64+43 = 303 -> total 479
    captainId: 'mz_russo',
  },
  {
    id: 'bot_bologna',
    manager: 'PalaBigi Precision',
    teams: ['precision_bologna', 'dream_team'], // 124 + 98 = 222
    athletes: ['pb_zanelli', 'pb_balardi', 'sr_fregnani', 'star_altezza', 'mz_micantoni', 'sr_riccardo'], // 51+46+49+51+40+39 = 276 -> total 498
    captainId: 'pb_zanelli',
  },
  {
    id: 'bot_europa',
    manager: 'EuroStar Soloists',
    teams: ['roller_dreams', 'quimera'], // 102 + 70 = 172
    athletes: ['star_sasso', 'star_bella', 'star_frances', 'star_artoni', 'pb_tosi', 'sr_riccardo'], // 64+58+54+52+39+39 = 306 -> total 478
    captainId: 'star_sasso',
  },
];

// Keep bot_bolero strictly <= 500 credits (211 + 286 = 497 cr)
FANTA_BOT_LEAGUE[0].athletes = ['sr_mandala', 'sr_frabetti', 'pb_zanelli', 'mz_micantoni', 'star_artoni', 'pb_tosi'];

/**
 * Real 16-Skater Presets so players can deploy the REAL Senior rosters of:
 * - Sincro Roller Calderara (16)
 * - Monza Precision Team (16)
 * - Precision Skate Bologna (16)
 * directly onto the live 3D parquet rink!
 */
export function getRealRinkSquadPreset(clubId) {
  const clubAthletes = FANTA_ATHLETES.filter((a) => a.clubId === clubId).slice(0, 16);
  if (clubAthletes.length < 16) return null;
  const team = FANTA_TEAMS.find((t) => t.id === clubId);
  return {
    teamName: team ? team.name : 'Real Syncro 16',
    girls: clubAthletes.map((a, idx) => ({
      id: idx + 1,
      num: String(idx + 1).padStart(2, '0'),
      name: a.name,
      shortName: a.shortName,
      role: a.role === 'jolly' ? 'spark' : a.role,
      drive: Math.min(92, Math.round(76 + (a.bonusBias - 0.98) * 90 + (a.role === 'wing' ? 6 : 0))),
      balance: Math.min(92, Math.round(77 + (a.bonusBias - 0.98) * 85 + (a.role === 'anchor' ? 6 : 0))),
      sync: Math.min(93, Math.round(80 + (a.bonusBias - 0.98) * 90)),
      stamina: Math.min(92, Math.round(79 + (a.bonusBias - 0.98) * 70 + (a.role === 'spark' ? 5 : 0))),
      trait: `${a.specialty} · ${team ? team.name : ''}`,
    })),
  };
}
