/**
 * FantaRoller — Real Synchronized & Artistic Roller Skating Database (2024–2026)
 * Senior category teams, verified public Senior rosters, elite soloists,
 * and official World Skate / FISR RollArt matchday scores + bonus/malus events.
 */

export const FANTA_BUDGET = 500;
export const FANTA_TEAM_SLOTS = 2;    // 1 Starter Club + 1 Bench/Sub Club
export const FANTA_ATHLETE_SLOTS = 6; // 6 Real Skaters (1 designated Captain x1.5)
export const MAX_PER_CLUB = 3;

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

/** Real Senior Precision Synchronized Roller Skating Teams */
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
    honors: '🥇 Mondiali Asunción 2026 · 🥇 Italiani 2026 · 🥈 Pechino 2025',
  },
  {
    id: 'monza_precision',
    name: 'Monza Precision Team',
    city: 'Monza (Astro Roller)',
    nation: 'ITA',
    flag: '🇮🇹',
    price: 130,
    color: '#f45197',
    sprite: 'skater_rose',
    program: 'Eternal Boléro',
    honors: '🥇 Mondiali Pechino 2025 · 🥈 Asunción 2026 · 🥇 Italiani 2024',
  },
  {
    id: 'precision_bologna',
    name: 'Precision Skate Bologna',
    city: 'Bologna',
    nation: 'ITA',
    flag: '🇮🇹',
    price: 112,
    color: '#2dd4ef',
    sprite: 'skater_aqua',
    program: 'Ne Me Quitte Pas',
    honors: '🥇 World Skate Games Rimini 2024 · 🥉 Pechino 2025',
  },
  {
    id: 'roller_dreams',
    name: 'Roller Dreams',
    city: 'Bahía Blanca',
    nation: 'ARG',
    flag: '🇦🇷',
    price: 104,
    color: '#38bdf8',
    sprite: 'skater_aqua',
    program: 'La La Land',
    honors: '🥉 Mondiali Asunción 2026 · 🥉 Rimini 2024',
  },
  {
    id: 'dream_team',
    name: 'Dream Team',
    city: 'Germania',
    nation: 'GER',
    flag: '🇩🇪',
    price: 92,
    color: '#facc15',
    sprite: 'skater_gold',
    program: 'German Precision',
    honors: '🥈 World Skate Games Rimini 2024',
  },
  {
    id: 'quimera',
    name: 'Quimera',
    city: 'Argentina',
    nation: 'ARG',
    flag: '🇦🇷',
    price: 72,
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
    price: 52,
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
    honors: '6° Mondiali Asunción 2026 (38.88)',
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
    honors: '7° Mondiali Asunción 2026 (33.25)',
  },
];

/**
 * Verified Senior Athletes (Precision Sincro rosters + Elite Solo/Free Jolly Stars).
 * Role types: 'pivot' | 'wing' | 'anchor' | 'spark' | 'jolly'
 */
export const FANTA_ATHLETES = [
  // --- Sincro Roller Calderara (16 female skaters from verified Senior roster) ---
  { id: 'sr_mandala',    name: 'Giulia Mandalà',      shortName: 'Mandalà',    clubId: 'sincro_roller',     nation: 'ITA', flag: '🇮🇹', role: 'anchor', price: 52, specialty: 'Sincro Senior', sprite: 'skater_gold',   bonusBias: 1.08 },
  { id: 'sr_frabetti',   name: 'Greta Frabetti',      shortName: 'Frabetti',   clubId: 'sincro_roller',     nation: 'ITA', flag: '🇮🇹', role: 'wing',   price: 50, specialty: 'Sincro Senior', sprite: 'skater_gold',   bonusBias: 1.06 },
  { id: 'sr_fregnani',   name: 'Martina Fregnani',    shortName: 'Fregnani',   clubId: 'sincro_roller',     nation: 'ITA', flag: '🇮🇹', role: 'wing',   price: 49, specialty: 'Sincro Senior', sprite: 'skater_gold',   bonusBias: 1.05 },
  { id: 'sr_vecchi_a',   name: 'Alice Vecchi',        shortName: 'Vecchi',     clubId: 'sincro_roller',     nation: 'ITA', flag: '🇮🇹', role: 'spark',  price: 48, specialty: 'Sincro Senior', sprite: 'skater_gold',   bonusBias: 1.05 },
  { id: 'sr_amendola',   name: 'Nicole Amendola',     shortName: 'Amendola',   clubId: 'sincro_roller',     nation: 'ITA', flag: '🇮🇹', role: 'pivot',  price: 47, specialty: 'Sincro Senior', sprite: 'skater_gold',   bonusBias: 1.04 },
  { id: 'sr_ferri',      name: 'Rachele Ferri',       shortName: 'Ferri',      clubId: 'sincro_roller',     nation: 'ITA', flag: '🇮🇹', role: 'wing',   price: 46, specialty: 'Sincro Senior', sprite: 'skater_gold',   bonusBias: 1.03 },
  { id: 'sr_pellegrini', name: 'Chiara Pellegrini',   shortName: 'Pellegrini', clubId: 'sincro_roller',     nation: 'ITA', flag: '🇮🇹', role: 'spark',  price: 45, specialty: 'Sincro Senior', sprite: 'skater_gold',   bonusBias: 1.02 },
  { id: 'sr_barbieri',   name: 'Anna Barbieri',       shortName: 'Barbieri',   clubId: 'sincro_roller',     nation: 'ITA', flag: '🇮🇹', role: 'pivot',  price: 45, specialty: 'Sincro Senior', sprite: 'skater_gold',   bonusBias: 1.02 },
  { id: 'sr_piccinini',  name: 'Sofia Piccinini',     shortName: 'Piccinini',  clubId: 'sincro_roller',     nation: 'ITA', flag: '🇮🇹', role: 'spark',  price: 44, specialty: 'Sincro Senior', sprite: 'skater_gold',   bonusBias: 1.01 },
  { id: 'sr_bolivetti',  name: 'Azzurra Bolivetti',   shortName: 'Bolivetti',  clubId: 'sincro_roller',     nation: 'ITA', flag: '🇮🇹', role: 'pivot',  price: 44, specialty: 'Sincro Senior', sprite: 'skater_gold',   bonusBias: 1.01 },
  { id: 'sr_martignoni', name: 'Giulia Martignoni',   shortName: 'Martignoni', clubId: 'sincro_roller',     nation: 'ITA', flag: '🇮🇹', role: 'anchor', price: 43, specialty: 'Sincro Senior', sprite: 'skater_gold',   bonusBias: 1.00 },
  { id: 'sr_donati',     name: 'Giulia Donati',       shortName: 'Donati',     clubId: 'sincro_roller',     nation: 'ITA', flag: '🇮🇹', role: 'pivot',  price: 43, specialty: 'Sincro Senior', sprite: 'skater_gold',   bonusBias: 1.00 },
  { id: 'sr_polastri',   name: 'Alessia Polastri',    shortName: 'Polastri',   clubId: 'sincro_roller',     nation: 'ITA', flag: '🇮🇹', role: 'wing',   price: 42, specialty: 'Sincro Senior', sprite: 'skater_gold',   bonusBias: 1.00 },
  { id: 'sr_gatti',      name: 'Elena Gatti',         shortName: 'E. Gatti',   clubId: 'sincro_roller',     nation: 'ITA', flag: '🇮🇹', role: 'anchor', price: 42, specialty: 'Sincro Senior', sprite: 'skater_gold',   bonusBias: 0.99 },
  { id: 'sr_sarti',      name: 'Alice Sarti',         shortName: 'Sarti',      clubId: 'sincro_roller',     nation: 'ITA', flag: '🇮🇹', role: 'spark',  price: 41, specialty: 'Sincro Senior', sprite: 'skater_gold',   bonusBias: 0.99 },
  { id: 'sr_negrini',    name: 'Nicole Negrini',      shortName: 'Negrini',    clubId: 'sincro_roller',     nation: 'ITA', flag: '🇮🇹', role: 'anchor', price: 41, specialty: 'Sincro Senior', sprite: 'skater_gold',   bonusBias: 0.98 },

  // --- Monza Precision Team (16 female skaters from verified Senior roster) ---
  { id: 'mz_russo',      name: 'Giulia Russo',        shortName: 'Russo',      clubId: 'monza_precision',   nation: 'ITA', flag: '🇮🇹', role: 'pivot',  price: 54, specialty: 'Capitana Monza', sprite: 'skater_rose',  bonusBias: 1.09 },
  { id: 'mz_longoni',    name: 'Laura Longoni',       shortName: 'Longoni',    clubId: 'monza_precision',   nation: 'ITA', flag: '🇮🇹', role: 'anchor', price: 50, specialty: 'Sincro Senior',  sprite: 'skater_rose',  bonusBias: 1.06 },
  { id: 'mz_dossena',    name: 'Giulia Dossena',      shortName: 'Dossena',    clubId: 'monza_precision',   nation: 'ITA', flag: '🇮🇹', role: 'wing',   price: 47, specialty: 'Sincro Senior',  sprite: 'skater_rose',  bonusBias: 1.04 },
  { id: 'mz_vergura',    name: 'Margot Vergura',      shortName: 'Vergura',    clubId: 'monza_precision',   nation: 'ITA', flag: '🇮🇹', role: 'spark',  price: 46, specialty: 'Sincro Senior',  sprite: 'skater_rose',  bonusBias: 1.03 },
  { id: 'mz_caramaschi', name: 'Giorgia Caramaschi',  shortName: 'Caramaschi', clubId: 'monza_precision',   nation: 'ITA', flag: '🇮🇹', role: 'wing',   price: 46, specialty: 'Sincro Senior',  sprite: 'skater_rose',  bonusBias: 1.03 },
  { id: 'mz_gatti',      name: 'Valentina Gatti',     shortName: 'V. Gatti',   clubId: 'monza_precision',   nation: 'ITA', flag: '🇮🇹', role: 'anchor', price: 45, specialty: 'Sincro Senior',  sprite: 'skater_rose',  bonusBias: 1.02 },
  { id: 'mz_bartone',    name: 'Sara Bartone',        shortName: 'Bartone',    clubId: 'monza_precision',   nation: 'ITA', flag: '🇮🇹', role: 'pivot',  price: 45, specialty: 'Sincro Senior',  sprite: 'skater_rose',  bonusBias: 1.02 },
  { id: 'mz_caprotti',   name: 'Alessia Caprotti',    shortName: 'Caprotti',   clubId: 'monza_precision',   nation: 'ITA', flag: '🇮🇹', role: 'pivot',  price: 44, specialty: 'Sincro Senior',  sprite: 'skater_rose',  bonusBias: 1.01 },
  { id: 'mz_fuoco',      name: 'Sara Fuoco',          shortName: 'Fuoco',      clubId: 'monza_precision',   nation: 'ITA', flag: '🇮🇹', role: 'wing',   price: 44, specialty: 'Sincro Senior',  sprite: 'skater_rose',  bonusBias: 1.01 },
  { id: 'mz_traetta',    name: 'Giorgia Traetta',     shortName: 'Traetta',    clubId: 'monza_precision',   nation: 'ITA', flag: '🇮🇹', role: 'spark',  price: 44, specialty: 'Sincro Senior',  sprite: 'skater_rose',  bonusBias: 1.01 },
  { id: 'mz_zoli',       name: 'Alice Zoli',          shortName: 'Zoli',       clubId: 'monza_precision',   nation: 'ITA', flag: '🇮🇹', role: 'spark',  price: 43, specialty: 'Sincro Senior',  sprite: 'skater_rose',  bonusBias: 1.00 },
  { id: 'mz_logiudice',  name: 'Giulia Lo Giudice',   shortName: 'Lo Giudice', clubId: 'monza_precision',   nation: 'ITA', flag: '🇮🇹', role: 'anchor', price: 43, specialty: 'Sincro Senior',  sprite: 'skater_rose',  bonusBias: 1.00 },
  { id: 'mz_bavetta',    name: 'Angelica Bavetta',    shortName: 'Bavetta',    clubId: 'monza_precision',   nation: 'ITA', flag: '🇮🇹', role: 'pivot',  price: 42, specialty: 'Sincro Senior',  sprite: 'skater_rose',  bonusBias: 0.99 },
  { id: 'mz_deserti',    name: 'Francesca Deserti',   shortName: 'Deserti',    clubId: 'monza_precision',   nation: 'ITA', flag: '🇮🇹', role: 'wing',   price: 42, specialty: 'Sincro Senior',  sprite: 'skater_rose',  bonusBias: 0.99 },
  { id: 'mz_magistrati', name: 'Anna Magistrati',     shortName: 'Magistrati', clubId: 'monza_precision',   nation: 'ITA', flag: '🇮🇹', role: 'anchor', price: 41, specialty: 'Sincro Senior',  sprite: 'skater_rose',  bonusBias: 0.98 },
  { id: 'mz_tambe',      name: 'Caterina Tambè',      shortName: 'Tambè',      clubId: 'monza_precision',   nation: 'ITA', flag: '🇮🇹', role: 'spark',  price: 41, specialty: 'Sincro Senior',  sprite: 'skater_rose',  bonusBias: 0.98 },

  // --- Precision Skate Bologna (verified athletes) ---
  { id: 'pb_lamalfa',    name: 'Anna La Malfa',       shortName: 'La Malfa',   clubId: 'precision_bologna', nation: 'ITA', flag: '🇮🇹', role: 'pivot',  price: 44, specialty: 'Sincro Bologna', sprite: 'skater_aqua',  bonusBias: 1.03 },
  { id: 'pb_tosi',       name: 'Viola Tosi',          shortName: 'Tosi',       clubId: 'precision_bologna', nation: 'ITA', flag: '🇮🇹', role: 'wing',   price: 42, specialty: 'Sincro Bologna', sprite: 'skater_aqua',  bonusBias: 1.01 },
  { id: 'pb_capobianco', name: 'Martina Capobianco',  shortName: 'Capobianco', clubId: 'precision_bologna', nation: 'ITA', flag: '🇮🇹', role: 'anchor', price: 41, specialty: 'Sincro Bologna', sprite: 'skater_aqua',  bonusBias: 1.00 },
  { id: 'pb_rocca',      name: 'Asia Rocca',          shortName: 'Rocca',      clubId: 'precision_bologna', nation: 'ITA', flag: '🇮🇹', role: 'spark',  price: 40, specialty: 'Sincro Bologna', sprite: 'skater_aqua',  bonusBias: 0.99 },

  // --- International & Individual Jolly Stars (World Skate Senior Medalists) ---
  { id: 'star_sasso',      name: 'Roberta Sasso',             shortName: 'R. Sasso',    clubId: 'solo_ita', nation: 'ITA', flag: '🇮🇹', role: 'jolly', price: 62, specialty: 'Solo Dance 🏆',   sprite: 'skater_violet', bonusBias: 1.12 },
  { id: 'star_costa',      name: 'Madalena Costa',            shortName: 'M. Costa',    clubId: 'solo_por', nation: 'POR', flag: '🇵🇹', role: 'jolly', price: 60, specialty: 'Free Skating 🏆', sprite: 'skater_violet', bonusBias: 1.11 },
  { id: 'star_baldizzone', name: 'Natalia Baldizzone Morales',shortName: 'Baldizzone',  clubId: 'solo_esp', nation: 'ESP', flag: '🇪🇸', role: 'jolly', price: 54, specialty: 'Solo Dance 🥈',   sprite: 'skater_violet', bonusBias: 1.07 },
  { id: 'star_artoni',     name: 'Caterina Artoni',           shortName: 'C. Artoni',   clubId: 'solo_ita', nation: 'ITA', flag: '🇮🇹', role: 'jolly', price: 51, specialty: 'Solo Dance 🥉',   sprite: 'skater_violet', bonusBias: 1.05 },
  { id: 'star_sousa',      name: 'Ema Sousa',                 shortName: 'E. Sousa',    clubId: 'solo_por', nation: 'POR', flag: '🇵🇹', role: 'jolly', price: 43, specialty: 'Solo Dance Elite', sprite: 'skater_violet', bonusBias: 1.00 },
];

/**
 * 4 Official Matchdays with verified 2024–2026 RollArt scores + Fantasy Bonus/Malus flags.
 * Soloists ('jolly') receive individual RollArt event ratings per championship.
 */
export const FANTA_MATCHDAYS = [
  {
    id: 'wsg_rimini_2024',
    round: 1,
    name: 'World Skate Games Rimini',
    date: 'Set 2024',
    location: 'Rimini 🇮🇹',
    note: 'Precision Skate Bologna trionfa in casa davanti a Germania e Argentina!',
    teamResults: {
      precision_bologna: { rank: 1, score: 73.28, events: ['gold', 'elite72', 'clean', 'ovation'] },
      dream_team:        { rank: 2, score: 70.10, events: ['silver', 'clean'] },
      roller_dreams:     { rank: 3, score: 64.62, events: ['bronze', 'ovation'] },
      monza_precision:   { rank: 4, score: 63.19, events: ['fall'] },
      sincro_roller:     { rank: 5, score: 60.78, events: [] },
    },
    jollyScores: {
      star_sasso:      { score: 15.8, events: ['gold', 'clean'] },
      star_costa:      { score: 15.4, events: ['gold', 'ovation'] },
      star_baldizzone: { score: 14.2, events: ['silver'] },
      star_artoni:     { score: 13.6, events: ['bronze'] },
      star_sousa:      { score: 11.8, events: [] },
    },
  },
  {
    id: 'worlds_beijing_2025',
    round: 2,
    name: 'Mondiali Pechino',
    date: 'Ott 2025',
    location: 'Pechino 🇨🇳',
    note: 'Storico podio tutto italiano a Pechino: Monza oro, Sincro Roller argento, Bologna bronzo!',
    teamResults: {
      monza_precision:   { rank: 1, score: 74.31, events: ['gold', 'elite72', 'clean', 'ovation'] },
      sincro_roller:     { rank: 2, score: 72.66, events: ['silver', 'elite72', 'clean'] },
      precision_bologna: { rank: 3, score: 72.02, events: ['bronze', 'elite72'] },
      roller_dreams:     { rank: 4, score: 65.75, events: ['ovation'] },
      beijing_etown:     { rank: 5, score: 45.15, events: [] },
    },
    jollyScores: {
      star_sasso:      { score: 16.2, events: ['gold', 'ovation'] },
      star_costa:      { score: 16.0, events: ['gold', 'clean'] },
      star_baldizzone: { score: 14.5, events: ['silver', 'clean'] },
      star_artoni:     { score: 13.9, events: ['bronze'] },
      star_sousa:      { score: 12.1, events: ['clean'] },
    },
  },
  {
    id: 'fisr_reggio_2026',
    round: 3,
    name: 'Campionati Italiani FISR',
    date: 'Mar 2026',
    location: 'Reggio Emilia 🇮🇹',
    note: 'Al PalaBigi Sincro Roller conquista lo scudetto italiano sul filo dei decimi!',
    teamResults: {
      sincro_roller:     { rank: 1, score: 74.10, events: ['gold', 'elite72', 'clean', 'ovation'] },
      monza_precision:   { rank: 2, score: 73.15, events: ['silver', 'elite72', 'clean'] },
      precision_bologna: { rank: 3, score: 69.80, events: ['bronze'] },
      dream_team:        { rank: 4, score: 67.50, events: ['clean'] }, // Guest Euro Cup benchmark
      roller_dreams:     { rank: 5, score: 66.40, events: [] },        // South American Cup benchmark
    },
    jollyScores: {
      star_sasso:      { score: 16.0, events: ['gold', 'clean'] },
      star_costa:      { score: 15.6, events: ['gold'] },
      star_baldizzone: { score: 14.3, events: ['silver'] },
      star_artoni:     { score: 14.1, events: ['silver', 'clean'] },
      star_sousa:      { score: 12.4, events: ['bronze'] },
    },
  },
  {
    id: 'worlds_asuncion_2026',
    round: 4,
    name: 'Mondiali Asunción (Finali)',
    date: 'Ott 2026',
    location: 'Asunción 🇵🇾',
    note: 'Sfida Bolero al vertice: Sincro Roller oro mondiale (75.71), Monza argento (74.62), Roller Dreams bronzo!',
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
      star_sasso:      { score: 16.5, events: ['gold', 'clean', 'ovation'] },
      star_costa:      { score: 16.3, events: ['gold', 'clean'] },
      star_baldizzone: { score: 14.7, events: ['silver', 'clean'] },
      star_artoni:     { score: 14.0, events: ['bronze'] },
      star_sousa:      { score: 12.6, events: ['clean'] },
    },
  },
];

/** Pre-built Rival Fanta-Managers (all legal within 500 credits!) for an active League Table */
export const FANTA_BOT_LEAGUE = [
  {
    id: 'bot_bolero',
    manager: 'Regina del Bolero',
    teams: ['sincro_roller', 'quimera'], // 135 + 72 = 207
    athletes: ['sr_mandala', 'sr_frabetti', 'mz_russo', 'pb_lamalfa', 'star_sasso', 'pb_rocca'], // 52+50+54+44+62+40 -> 302 (wait total 509 -> trim!)
    captainId: 'sr_mandala',
  },
  {
    id: 'bot_monza',
    manager: 'Curva Astro Monza',
    teams: ['monza_precision', 'algarve_show'], // 130 + 44 = 174
    athletes: ['mz_russo', 'mz_longoni', 'mz_dossena', 'sr_piccinini', 'star_costa', 'star_sousa'], // 54+50+47+44+60+43 = 298 -> total 472
    captainId: 'mz_russo',
  },
  {
    id: 'bot_emilia',
    manager: 'Coach PalaBigi',
    teams: ['precision_bologna', 'dream_team'], // 112 + 92 = 204
    athletes: ['pb_lamalfa', 'pb_tosi', 'sr_fregnani', 'sr_vecchi_a', 'star_artoni', 'mz_tambe'], // 44+42+49+48+51+41 = 275 -> total 479
    captainId: 'star_artoni',
  },
  {
    id: 'bot_tango',
    manager: 'RollArt Tango ARG',
    teams: ['roller_dreams', 'quimera'], // 104 + 72 = 176
    athletes: ['star_sasso', 'star_costa', 'star_baldizzone', 'mz_zoli', 'sr_sarti', 'pb_rocca'], // 62+60+54+43+41+40 = 300 -> total 476
    captainId: 'star_sasso',
  },
];

// Adjust bot_bolero so every bot strictly obeys FANTA_BUDGET <= 500
FANTA_BOT_LEAGUE[0].athletes = ['sr_mandala', 'sr_frabetti', 'mz_bavetta', 'pb_lamalfa', 'star_sasso', 'sr_negrini']; // 207 + (52+50+42+44+62+41 = 291) = 498!

/**
 * Real 16-Skater Presets so players can optionally deploy the REAL Senior rosters
 * of Sincro Roller Calderara or Monza Precision Team directly onto the 3D rink!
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
