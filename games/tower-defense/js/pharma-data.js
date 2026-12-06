/* Modalità Pharma — dati puri (nessuna dipendenza): torri-farmaco, patogeni, mappe, abilità.
   Tutti i nomi sono di fantasia e non corrispondono a prodotti reali. È un gioco: nessun consiglio medico. */

/* Ordine degli sprite nell'atlante generato da blender/build_pharma.py (assets/pharma-atlas.json). */
export const SPRITE_NAMES = [
  't_murolisina', 't_replicostat', 't_termolene', 't_mnemovax', 't_fagocita', 't_ergolisi',
  't_lucegerm', 'e_coccus', 'e_bacillus', 'e_diplo', 'e_virion', 'e_biofilm',
  'e_spore', 'e_fungus', 'e_boss_mdr', 'e_boss_variant', 'd_rbc', 'a_washout',
  'a_inflam', 'a_booster', 'a_autoclave'
];
export const ATLAS = { src: 'assets/pharma-atlas.png', cell: 160, cols: 6, rows: 4 };

/* Famiglie di patogeni: determinano quali farmaci funzionano. */
export const KINDS = ['bacteria', 'virus', 'fungus', 'spore', 'biofilm'];

/* Classi di farmaco che sviluppano resistenza se usate troppo. */
export const DRUG_CLASSES = ['antibiotic', 'antiviral', 'antifungal'];
export const DRUG_COLORS = { antibiotic: '#4ade80', antiviral: '#38bdf8', antifungal: '#2dd4bf' };
export const DRUG_ICONS = { antibiotic: '💊', antiviral: '🧬', antifungal: '🍄' };

export const PHARMA_TOWER_ORDER = [
  'rx_muro', 'rx_replico', 'rx_termo', 'rx_mnemo', 'rx_fago', 'rx_ergo', 'rx_luce'
];

export const PHARMA_TOWERS = {
  rx_muro: {
    id: 'rx_muro', cost: 60, range: 122, damage: 21, rate: 600,
    color: '#4ade80', accent: '#dcfce7', projectileSpeed: 600,
    glyph: '💊', kind: 'bullet', unlockWave: 0, drug: 'antibiotic', pharma: true, sprite: 't_murolisina'
  },
  rx_replico: {
    id: 'rx_replico', cost: 110, range: 128, damage: 14, rate: 700,
    color: '#38bdf8', accent: '#e0f2fe', projectileSpeed: 540,
    glyph: '🧬', kind: 'slow', slowFactor: 0.5, slowTime: 1200, unlockWave: 2,
    drug: 'antiviral', pharma: true, sprite: 't_replicostat'
  },
  rx_termo: {
    id: 'rx_termo', cost: 170, range: 120, damage: 32, rate: 1400,
    color: '#fb923c', accent: '#ffedd5', projectileSpeed: 440,
    glyph: '🌡️', kind: 'splash', splash: 66, unlockWave: 3, drug: null, pharma: true, sprite: 't_termolene'
  },
  rx_mnemo: {
    id: 'rx_mnemo', cost: 150, range: 112, damage: 0, rate: 0,
    color: '#c084fc', accent: '#f3e8ff', projectileSpeed: 0,
    glyph: '💉', kind: 'zone', unlockWave: 5, drug: null, pharma: true, sprite: 't_mnemovax',
    vulnBase: 0.24, vulnPerLevel: 0.04
  },
  rx_fago: {
    id: 'rx_fago', cost: 200, range: 108, damage: 36, rate: 880,
    color: '#f1f5f9', accent: '#ffffff', projectileSpeed: 520,
    glyph: '⚪', kind: 'bullet', unlockWave: 4, drug: null, pharma: true, sprite: 't_fagocita'
  },
  rx_ergo: {
    id: 'rx_ergo', cost: 125, range: 122, damage: 42, rate: 1100,
    color: '#2dd4bf', accent: '#ccfbf1', projectileSpeed: 560,
    glyph: '🍄', kind: 'bullet', unlockWave: 5, drug: 'antifungal', pharma: true, sprite: 't_ergolisi'
  },
  rx_luce: {
    id: 'rx_luce', cost: 235, range: 112, damage: 85, rate: 0,
    color: '#a78bfa', accent: '#ede9fe', projectileSpeed: 0,
    glyph: '☀', kind: 'beam', unlockWave: 7, drug: null, pharma: true, sprite: 't_lucegerm'
  }
};

/* Moltiplicatore di efficacia: torre -> famiglia del patogeno. 0 = nessun effetto (non spara). */
export const AFFINITY = {
  rx_muro:    { bacteria: 1,    virus: 0,   fungus: 0,   spore: 0.2, biofilm: 0.4 },
  rx_replico: { bacteria: 0,    virus: 1.5, fungus: 0,   spore: 0,   biofilm: 0 },
  rx_termo:   { bacteria: 0.75, virus: 0.75, fungus: 0.75, spore: 0.4, biofilm: 0.6 },
  rx_mnemo:   { bacteria: 1,    virus: 1,   fungus: 1,   spore: 1,   biofilm: 1 },
  rx_fago:    { bacteria: 1,    virus: 1,   fungus: 0.8, spore: 0.5, biofilm: 1.2 },
  rx_ergo:    { bacteria: 0,    virus: 0,   fungus: 2.2, spore: 1.5, biofilm: 0.5 },
  rx_luce:    { bacteria: 1,    virus: 1,   fungus: 1,   spore: 1.4, biofilm: 1.1 }
};

export const PHARMA_ENEMIES = {
  rx_coccus: {
    hp: 26, speed: 54, reward: 8, radius: 11, color: '#7ddc6a', shape: 'circle', cost: 1, armor: 0,
    kind: 'bacteria', sprite: 'e_coccus', pharma: true
  },
  rx_bacillus: {
    hp: 20, speed: 96, reward: 10, radius: 9, color: '#e6d85c', shape: 'circle', cost: 2, armor: 0,
    kind: 'bacteria', sprite: 'e_bacillus', sizeMul: 1.1, pharma: true
  },
  rx_diplo: {
    hp: 46, speed: 50, reward: 14, radius: 11, color: '#5ec4a8', shape: 'circle', cost: 3, armor: 0,
    kind: 'bacteria', sprite: 'e_diplo', divide: { every: 5200, max: 2 }, pharma: true
  },
  rx_virion: {
    hp: 30, speed: 70, reward: 12, radius: 10, color: '#f0605a', shape: 'circle', cost: 2, armor: 0,
    kind: 'virus', sprite: 'e_virion', sizeMul: 1.15, adaptAt: 0.38, spin: true, pharma: true
  },
  rx_biofilm: {
    hp: 140, speed: 30, reward: 26, radius: 16, color: '#d9a441', shape: 'circle', cost: 5, armor: 0.05,
    kind: 'biofilm', sprite: 'e_biofilm', sizeMul: 1.05, aura: { radius: 92, guard: 0.35 }, pharma: true
  },
  rx_spore: {
    hp: 42, speed: 42, reward: 14, radius: 10, color: '#6b7a4b', shape: 'circle', cost: 3, armor: 0.35,
    kind: 'spore', sprite: 'e_spore', germinate: 'rx_fungus', germinateAt: 0.34, pharma: true
  },
  rx_fungus: {
    hp: 118, speed: 50, reward: 24, radius: 14, color: '#c7a6e6', shape: 'circle', cost: 5, armor: 0,
    kind: 'fungus', sprite: 'e_fungus', sizeMul: 1.1, pharma: true
  },
  rx_boss_mdr: {
    hp: 640, speed: 26, reward: 150, radius: 24, color: '#7a2e3a', shape: 'circle', cost: 0, armor: 0.12,
    kind: 'bacteria', sprite: 'e_boss_mdr', sizeMul: 1.25, boss: true,
    resists: { antibiotic: 0.7 }, aura: { radius: 84, guard: 0.2 }, shed: { every: 7000, type: 'rx_coccus' },
    pharma: true
  },
  rx_boss_variant: {
    hp: 540, speed: 30, reward: 150, radius: 23, color: '#6d28d9', shape: 'circle', cost: 0, armor: 0.05,
    kind: 'virus', sprite: 'e_boss_variant', sizeMul: 1.2, boss: true, adaptAt: 0.16, spin: true, pharma: true
  }
};

/* Comparsa: ondata minima in cui il patogeno può apparire. */
export const PHARMA_UNLOCKS = [
  { key: 'rx_coccus', wave: 1 }, { key: 'rx_bacillus', wave: 2 }, { key: 'rx_diplo', wave: 3 },
  { key: 'rx_virion', wave: 4 }, { key: 'rx_spore', wave: 6 }, { key: 'rx_biofilm', wave: 7 },
  { key: 'rx_fungus', wave: 9 }
];

/* Ogni ondata ha un "focolaio" che privilegia una famiglia: costringe a variare i farmaci. */
export const WAVE_THEMES = ['bacteria', 'virus', 'mixed', 'fungal'];

/* Mappe (coordinate normalizzate, ingresso fuori schermo a sinistra). Larghezza strada = PATH_WIDTH. */
export const PHARMA_MAPS = {
  blood: {
    id: 'blood',
    path: [
      { x: -0.02, y: 0.30 }, { x: 0.16, y: 0.30 }, { x: 0.16, y: 0.72 }, { x: 0.34, y: 0.72 },
      { x: 0.34, y: 0.24 }, { x: 0.52, y: 0.24 }, { x: 0.52, y: 0.78 }, { x: 0.70, y: 0.78 },
      { x: 0.70, y: 0.30 }, { x: 0.88, y: 0.30 }, { x: 0.88, y: 0.62 }, { x: 1.02, y: 0.62 }
    ],
    tissue: ['#2a0c18', '#3b1122', '#240a14'], lumen: '#5a1a2c', wall: 'rgba(255,140,160,0.30)', glow: 'rgba(251,113,133,0.12)',
    flow: 1
  },
  lung: {
    id: 'lung',
    path: [
      { x: -0.02, y: 0.80 }, { x: 0.90, y: 0.80 }, { x: 0.90, y: 0.20 }, { x: 0.10, y: 0.20 },
      { x: 0.10, y: 0.62 }, { x: 0.72, y: 0.62 }, { x: 0.72, y: 0.38 }, { x: 0.34, y: 0.38 },
      { x: 0.34, y: 0.50 }
    ],
    tissue: ['#0e2230', '#122c3c', '#0b1b28'], lumen: '#1c4a5c', wall: 'rgba(125,230,255,0.28)', glow: 'rgba(94,234,212,0.10)',
    flow: 1
  },
  gut: {
    id: 'gut',
    path: [
      { x: -0.02, y: 0.20 }, { x: 0.85, y: 0.20 }, { x: 0.85, y: 0.50 }, { x: 0.15, y: 0.50 },
      { x: 0.15, y: 0.80 }, { x: 1.02, y: 0.80 }
    ],
    tissue: ['#2a1a0a', '#3a230c', '#22140a'], lumen: '#5c3a16', wall: 'rgba(255,196,120,0.30)', glow: 'rgba(251,191,36,0.10)',
    flow: 1
  }
};
export const MAP_IDS = Object.keys(PHARMA_MAPS);

export const PHARMA_MODES = {
  pharma_blood: {
    id: 'pharma_blood', theme: 'pharma', map: 'blood', lives: 20, money: 190, hpScale: 1, hpGrowth: 0.22,
    rewardScale: 1, waveCap: 20, bossEvery: 5, unlimitedMoney: false, noLose: false,
    speedScale: 1, spawnScale: 1, bias: {}
  },
  pharma_lung: {
    id: 'pharma_lung', theme: 'pharma', map: 'lung', lives: 18, money: 200, hpScale: 1.1, hpGrowth: 0.27,
    rewardScale: 1.05, waveCap: 22, bossEvery: 5, unlimitedMoney: false, noLose: false,
    speedScale: 1.03, spawnScale: 0.95, bias: { virus: 1.8 }
  },
  pharma_gut: {
    id: 'pharma_gut', theme: 'pharma', map: 'gut', lives: 16, money: 230, hpScale: 1.05, hpGrowth: 0.21,
    rewardScale: 1.05, waveCap: 25, bossEvery: 5, unlimitedMoney: false, noLose: false,
    speedScale: 1.04, spawnScale: 0.92, bias: { biofilm: 1.8, fungus: 1.5, spore: 1.5 }
  },
  pharma_epidemic: {
    id: 'pharma_epidemic', theme: 'pharma', map: 'random', lives: 15, money: 190, hpScale: 1, hpGrowth: 0.25,
    rewardScale: 1.1, waveCap: 0, bossEvery: 5, unlimitedMoney: false, noLose: false,
    speedScale: 1.06, spawnScale: 0.9, bias: {}
  }
};
export const PHARMA_MODE_ORDER = ['pharma_blood', 'pharma_lung', 'pharma_gut', 'pharma_epidemic'];

/* Abilità speciali ricaricabili (tempi in ms di gioco). */
export const ABILITIES = {
  washout: { id: 'washout', key: 'q', cooldown: 50000, sprite: 'a_washout', color: '#38bdf8' },
  inflam: { id: 'inflam', key: 'w', cooldown: 38000, sprite: 'a_inflam', color: '#f97316', duration: 5000, slow: 0.5, vuln: 0.2 },
  booster: { id: 'booster', key: 'e', cooldown: 45000, sprite: 'a_booster', color: '#facc15', duration: 7000, haste: 1.7 },
  autoclave: { id: 'autoclave', key: 'r', cooldown: 70000, sprite: 'a_autoclave', color: '#cbd5e1', frac: 0.3, bossFrac: 0.1 }
};
export const ABILITY_ORDER = ['washout', 'inflam', 'booster', 'autoclave'];

/* Parametri della resistenza ai farmaci */
export const RESIST = { gain: 0.00016, decayPerSec: 0.0045, cap: 0.7, enemyResist: 0.65 };
