/**
 * Ember Meridian — unified game data.
 * Ids are kept stable because saves store them; only display names are shown.
 */

// Sector coordinates below are authored on a 3600x2600 grid and stretched by MAP_SCALE.
export const MAP_SCALE = 2;
export const WORLD = {
  WIDTH: 3600 * MAP_SCALE,
  HEIGHT: 2600 * MAP_SCALE,
};
/** Travel speed grew with the maps, so crossing a sector does not take longer. */
export const SPEED_SCALE = 1.5;

export const FACTIONS = {
  mmo: { id: 'mmo', name: 'KHF', full: 'Kharon Foundry', color: '#ef4444', home: '1-1' },
  eic: { id: 'eic', name: 'TDL', full: 'Tidal League', color: '#38bdf8', home: '2-1' },
  vru: { id: 'vru', name: 'VDA', full: 'Verdant Accord', color: '#22c55e', home: '3-1' },
};

export const SHIPS = [
  { id: 'phoenix',   name: 'Wren',   hp: 4000,   speed: 110, cargo: 100,  laserSlots: 1, genSlots: 2, cost: 0,      cur: 'credits', level: 1, model: 'phoenix',   ability: null, activeName: 'Shield Surge', descEn: 'Agile starter interceptor.', descIt: 'Intercettore iniziale agile.' },
  { id: 'liberator', name: 'Twinfork', hp: 8000,   speed: 108, cargo: 160,  laserSlots: 2, genSlots: 3, cost: 25000,  cur: 'credits', level: 2, model: 'liberator', ability: null, activeName: 'Shield Surge', descEn: 'Balanced twin-boom fighter.', descIt: 'Caccia bilanciato a doppia fusoliera.' },
  { id: 'piranha',   name: 'Sicklewing',   hp: 10000,  speed: 122, cargo: 180,  laserSlots: 3, genSlots: 4, cost: 65000,  cur: 'credits', level: 3, model: 'piranha',   ability: null, activeName: 'Afterburner', descEn: 'Swept-wing fast hunter.', descIt: 'Cacciatore veloce ad ala inversa.' },
  { id: 'vengeance', name: 'Nightshrike', hp: 14000,  speed: 135, cargo: 220,  laserSlots: 4, genSlots: 5, cost: 140000, cur: 'credits', level: 4, model: 'vengeance', ability: 'speed+10', activeName: 'Slipstream (+45% SPD)', descEn: 'Stealth interceptor (+10% speed).', descIt: 'Intercettore stealth (+10% velocità).' },
  { id: 'bigboy',    name: 'Oxhaul',    hp: 22000,  speed: 95,  cargo: 320,  laserSlots: 4, genSlots: 6, cost: 220000, cur: 'credits', level: 5, model: 'bigboy',    ability: null, activeName: 'Fortify', descEn: 'Heavy dual-hull bruiser.', descIt: 'Incrociatore pesante a doppio scafo.' },
  { id: 'hecate',    name: 'Basalt',    hp: 30000,  speed: 92,  cargo: 360,  laserSlots: 5, genSlots: 7, cost: 380000, cur: 'credits', level: 6, model: 'hecate',    ability: 'alienRes35', activeName: 'Particle Beam', descEn: 'Armored cruiser (-35% alien damage).', descIt: 'Incrociatore corazzato (-35% danno alieno).' },
  { id: 'spearhead', name: 'Quillon', hp: 20000,  speed: 144, cargo: 240,  laserSlots: 4, genSlots: 6, cost: 12000,  cur: 'uridium', level: 6, model: 'spearhead', ability: 'speed+10',   activeName: 'Signal Scour', descEn: 'Ultra-fast stealth recon (Signal Scour breaks enemy shields/cloaks).', descIt: 'Ricognitore stealth ultra-veloce (Signal Scour disattiva scudi/occultamento).' },
  { id: 'goliath',   name: 'Halberdier',   hp: 42000,  speed: 108, cargo: 480,  laserSlots: 6, genSlots: 8, cost: 15000,  cur: 'uridium', level: 7, model: 'goliath',   ability: 'reward+15',  activeName: 'Gravity Maul', descEn: 'Heavy flagship (+15% combat rewards).', descIt: 'Ammiraglia pesante (+15% ricompense).' },
  { id: 'aegis',     name: 'Lantern',     hp: 46000,  speed: 104, cargo: 520,  laserSlots: 5, genSlots: 8, cost: 22000,  cur: 'uridium', level: 7, model: 'aegis',     ability: 'alienRes35', activeName: 'Repair Pod Buoy', descEn: 'Support cruiser (deploys 3D orbital Repair Buoy).', descIt: 'Incrociatore di supporto (schiera Boa di Riparazione 3D).' },
  { id: 'citadel',   name: 'Monolith',   hp: 68000,  speed: 90,  cargo: 750,  laserSlots: 7, genSlots: 10,cost: 35000,  cur: 'uridium', level: 9, model: 'citadel',   ability: 'alienRes50', activeName: 'Fortress Shield', descEn: 'Dreadnought fortress (-50% alien damage).', descIt: 'Fortezza dreadnought (-50% danno alieno).' },
];

export const LASERS = [
  { id: 'lf1', name: 'Lance Mk1', dmg: 65,  rate: 2.2, range: 330, cost: 0,      cur: 'credits', color: '#ef4444' },
  { id: 'lf2', name: 'Lance Mk2', dmg: 110, rate: 2.5, range: 355, cost: 18000,  cur: 'credits', color: '#fb923c' },
  { id: 'lf3', name: 'Lance Mk3', dmg: 165, rate: 2.8, range: 380, cost: 75000,  cur: 'credits', color: '#38bdf8' },
  { id: 'lf4', name: 'Lance Mk4', dmg: 240, rate: 3.1, range: 415, cost: 6000,   cur: 'uridium', color: '#a855f7' },
];

export const SHIELDS = [
  { id: 'sg1', name: 'Veil 20', shield: 2000,  regen: 80,  absorb: 0.65, cost: 0,      cur: 'credits' },
  { id: 'sg2', name: 'Veil 45', shield: 4500,  regen: 150, absorb: 0.72, cost: 20000,  cur: 'credits' },
  { id: 'sg3', name: 'Veil 85', shield: 8500,  regen: 260, absorb: 0.78, cost: 85000,  cur: 'credits' },
  { id: 'sg4', name: 'Veil 140', shield: 14000, regen: 420, absorb: 0.85, cost: 5000,   cur: 'uridium' },
];

export const ENGINES = [
  { id: 'g3n1', name: 'Drift 10', speed: 10, cost: 0,      cur: 'credits' },
  { id: 'g3n2', name: 'Drift 20', speed: 20, cost: 15000,  cur: 'credits' },
  { id: 'g3n3', name: 'Drift 32', speed: 32, cost: 60000,  cur: 'credits' },
  { id: 'g3n4', name: 'Drift 48', speed: 48, cost: 4000,   cur: 'uridium' },
];

export const AMMO = [
  { id: 'lcb10',  name: 'Cinder',  mult: 1, color: '#ef4444', pack: 250, cost: 500,   cur: 'credits', leech: 0 },
  { id: 'mcb25',  name: 'Tide',  mult: 2, color: '#38bdf8', pack: 200, cost: 1800,  cur: 'credits', leech: 0 },
  { id: 'mcb50',  name: 'Thorn',  mult: 3, color: '#22c55e', pack: 150, cost: 4200,  cur: 'credits', leech: 0 },
  { id: 'ucb100', name: 'Halo', mult: 4, color: '#f8fafc', pack: 100, cost: 350,   cur: 'uridium', leech: 0 },
  { id: 'sab50',  name: 'Siphon',  mult: 1, color: '#a855f7', pack: 120, cost: 250,   cur: 'uridium', leech: 0.65 },
  { id: 'rsb75',  name: 'Flare',  mult: 6, color: '#fb7185', pack: 80,  cost: 600,   cur: 'uridium', leech: 0, cd: 3.0 },
];

export const ROCKETS = {
  plt2026: { id: 'plt2026', name: 'Dart', dmg: 1200, cd: 3.5, pack: 25, cost: 2500, cur: 'credits', color: '#f59e0b' },
  plt2021: { id: 'plt2021', name: 'Harpoon', dmg: 2600, cd: 3.5, pack: 20, cost: 300,  cur: 'uridium', color: '#f43f5e' },
};

export const LAUNCHER_ROCKETS = {
  hstrm01: { id: 'hstrm01', name: 'Hailstorm (5× Salvo)', dmg: 950,  shieldDrain: 0,    pack: 25, cost: 350, cur: 'uridium', color: '#fb923c' },
  sar02:   { id: 'sar02',   name: 'Shieldbreaker (5× Shield)',  dmg: 450,  shieldDrain: 1100, pack: 25, cost: 300, cur: 'uridium', color: '#38bdf8' },
};

export const DRONE_DESIGNS = {
  none:     { id: 'none',     name: 'Standard', dmgMult: 1.0,  shdMult: 1.0,  color: null,      cost: 0 },
  havoc:    { id: 'havoc',    name: 'Fang',    dmgMult: 1.12, shdMult: 1.0,  color: '#ef4444', cost: 8000 },
  hercules: { id: 'hercules', name: 'Carapace', dmgMult: 1.0,  shdMult: 1.18, color: '#38bdf8', cost: 8000 },
};

export const PILOT_SKILLS = [
  { id: 'fatLaser',     nameEn: 'Fat Lasers (+8% DMG & 3D Beams)',   nameIt: 'Laser Potenziati (+8% DMG & 3D)', max: 5, costDisks: 2 },
  { id: 'shieldBubble', nameEn: 'Shield Energy (+10% Max Shield)',   nameIt: 'Energia Scudo (+10% Scudo Max)',  max: 5, costDisks: 2 },
  { id: 'alienHunter',  nameEn: 'Alien Hunter (+12% PvE DMG)',       nameIt: 'Cacciatore Alieni (+12% PvE)',    max: 5, costDisks: 2 },
  { id: 'mineExpert',   nameEn: 'Explosives (+20% Mines & Bomb)',    nameIt: 'Esplosivi (+20% Mine & Bomba)',   max: 5, costDisks: 2 },
];

export const PET_GEARS = [
  { id: 'guard',    nameEn: 'Guard Mode',  nameIt: 'Modalità Guardia', descEn: 'Fires at enemies attacking you.', descIt: 'Spara ai nemici che ti attaccano.' },
  { id: 'looter',   nameEn: 'Auto-Looter', nameIt: 'Auto-Raccoglitore',descEn: 'Automatically collects nearby boxes.', descIt: 'Raccoglie automaticamente i box vicini.' },
  { id: 'kamikaze', nameEn: 'Kamikaze',    nameIt: 'Kamikaze AOE',     descEn: 'Charges target & explodes for massive AOE.', descIt: 'Carica il bersaglio ed esplode in AOE.' },
];

export const GALAXY_GATES = {
  alpha:   { id: 'alpha',   name: 'Spark Crucible',   parts: 34, scale: 1.0, rewardCr: 80000,  rewardUri: 800,  disks: 3,  unlockDesign: null,       waveSet: 'classic', color: '#38bdf8' },
  beta:    { id: 'beta',    name: 'Kiln Crucible',    parts: 48, scale: 1.6, rewardCr: 160000, rewardUri: 1600, disks: 6,  unlockDesign: null,       waveSet: 'classic', color: '#60a5fa' },
  gamma:   { id: 'gamma',   name: 'Anvil Crucible',   parts: 82, scale: 2.3, rewardCr: 300000, rewardUri: 3000, disks: 10, unlockDesign: null,       waveSet: 'classic', color: '#818cf8' },
  delta:   { id: 'delta',   name: 'Corsair Crucible',   parts: 64, scale: 2.0, rewardCr: 260000, rewardUri: 2800, disks: 8,  unlockDesign: null,       waveSet: 'pirate',  color: '#f43f5e' },
  epsilon: { id: 'epsilon', name: 'Tempest Crucible', parts: 55, scale: 2.4, rewardCr: 360000, rewardUri: 3800, disks: 12, unlockDesign: 'hercules', waveSet: 'pirate',  color: '#22d3ee' },
  zeta:    { id: 'zeta',    name: 'Furnace Crucible',    parts: 60, scale: 2.8, rewardCr: 450000, rewardUri: 5000, disks: 15, unlockDesign: 'havoc',    waveSet: 'classic', color: '#f97316' },
  kronos:  { id: 'kronos',  name: 'Eclipse Crucible',  parts: 45, scale: 3.2, rewardCr: 750000, rewardUri: 9000, disks: 25, unlockDesign: null,       waveSet: 'kronos',  color: '#facc15' },
};

export const AI_ROLES = ['ACE', 'HUNTER', 'SNIPER', 'TANK'];

export const DRONE_DEF = { max: 4, baseCost: 1500, cur: 'uridium', dmg: 90, rate: 1.8, range: 330 };

export const DRONE_FORMATIONS = {
  standard: { id: 'standard', nameEn: 'Standard', nameIt: 'Standard', dmgMult: 1.0,  shdMult: 1.0,  spdMult: 1.0,  shdRegen: 0,  bypass: 0,    cost: 0 },
  arrow:    { id: 'arrow',    nameEn: 'Wedge',    nameIt: 'Cuneo',  dmgMult: 1.20, shdMult: 0.90, spdMult: 1.0,  shdRegen: 0,  bypass: 0,    cost: 4000 },
  turtle:   { id: 'turtle',   nameEn: 'Shell',   nameIt: 'Guscio',dmgMult: 0.92, shdMult: 1.35, spdMult: 0.90, shdRegen: 0,  bypass: 0,    cost: 4500 },
  diamond:  { id: 'diamond',  nameEn: 'Prism',  nameIt: 'Prisma', dmgMult: 1.0,  shdMult: 0.85, spdMult: 1.0,  shdRegen: 90, bypass: 0,    cost: 6000 },
  moth:     { id: 'moth',     nameEn: 'Needle',     nameIt: 'Ago',   dmgMult: 1.05, shdMult: 0.85, spdMult: 1.05, shdRegen: 0,  bypass: 0.25, cost: 7500 },
};

export const SHIP_SKINS = {
  default:   { id: 'default',   name: 'Standard',  primary: null,      accent: null,      cost: 0 },
  enforcer:  { id: 'enforcer',  name: 'Vermilion',  primary: '#f8fafc', accent: '#ef4444', cost: 2500 },
  bastion:   { id: 'bastion',   name: 'Cobalt',   primary: '#1e3a8a', accent: '#38bdf8', cost: 2500 },
  venom:     { id: 'venom',     name: 'Jade',     primary: '#14532d', accent: '#4ade80', cost: 3500 },
  lightning: { id: 'lightning', name: 'Volt', primary: '#312e81', accent: '#facc15', cost: 4500 },
};

export const AUCTION_ITEMS = [
  { id: 'auc_lf4',     kind: 'lasers',  itemId: 'lf4',     name: 'Lance Mk4 Cannon',   startBid: 250000 },
  { id: 'auc_sg4',     kind: 'shields', itemId: 'sg4',     name: 'Veil 140 Shield',     startBid: 220000 },
  { id: 'auc_g3n4',    kind: 'engines', itemId: 'g3n4',    name: 'Drift 48 Thruster',   startBid: 180000 },
  { id: 'auc_goliath', kind: 'ship',    itemId: 'goliath', name: 'Halberdier Flagship',    startBid: 900000 },
  { id: 'auc_drone',   kind: 'drone',   itemId: 'iris',    name: 'Wisp Combat Drone',   startBid: 350000 },
];

export const REDEEM_CODES = {
  INFINITY: { credits: 1_000_000_000, uridium: 1_000_000_000, label: 'INFINITY (1B Credits + 1B Lumen)' },
  IMMORTAL: { immortal: true, label: 'IMMORTAL (Never Die — Instant Full Restore at ≤1 HP)' },
  EXP:      { xp: 1_000_000, label: 'EXP (+1,000,000 Experience)' },
};

export const RIVAL_CALLSIGNS = [
  'ShadowViper', 'KorvaX', 'NovaStrike', 'AshPrime', 'Valkyrie', 'ColdZero',
  'HyperionAce', 'OrionFury', 'SolarFlare', 'VegaGhost', 'CobaltWolf', 'RiftWalker',
  'DarkReaper', 'StarSailor', 'Kestrel', 'PhantomX', 'VoidHunter', 'ApexPredator',
  'CyberHawk', 'NebulaKing', 'RustComet', 'FrostBite', 'Helios', 'Spectre07',
  'VortexPro', 'IronClad', 'NightBlade', 'PulseRider',
];

export const ALIENS = {
  streuner:    { id: 'streuner',    name: 'Skitterling',    hp: 900,    shield: 150,   speed: 38,  dmg: 45,  size: 22, credits: 900,    uridium: 4,   xp: 120,  honor: 25,  model: 'streuner' },
  lordakia:    { id: 'lordakia',    name: 'Lanternjaw',    hp: 1600,   shield: 400,   speed: 48,  dmg: 75,  size: 25, credits: 1800,   uridium: 8,   xp: 240,  honor: 50,  model: 'lordakia' },
  saimon:      { id: 'saimon',      name: 'Glassray',      hp: 3200,   shield: 1000,  speed: 52,  dmg: 125, size: 28, credits: 3800,   uridium: 16,  xp: 520,  honor: 110, model: 'saimon' },
  mordon:      { id: 'mordon',      name: 'Ironmaw',      hp: 5800,   shield: 2200,  speed: 42,  dmg: 180, size: 32, credits: 7200,   uridium: 28,  xp: 980,  honor: 220, model: 'mordon' },
  devolarium:  { id: 'devolarium',  name: 'Thornback',  hp: 11000,  shield: 4800,  speed: 45,  dmg: 260, size: 36, credits: 14500,  uridium: 55,  xp: 2100, honor: 450, model: 'devolarium' },
  sibelon:     { id: 'sibelon',     name: 'Gravehulk',     hp: 19000,  shield: 8500,  speed: 39,  dmg: 360, size: 42, credits: 26000,  uridium: 95,  xp: 3800, honor: 800, model: 'sibelon' },
  kristallin:  { id: 'kristallin',  name: 'Needlewing',  hp: 14000,  shield: 7000,  speed: 62,  dmg: 310, size: 30, credits: 21000,  uridium: 80,  xp: 3100, honor: 650, model: 'kristallin' },
  kristallon:  { id: 'kristallon',  name: 'Spinneret',  hp: 36000,  shield: 18000, speed: 44,  dmg: 520, size: 46, credits: 52000,  uridium: 190, xp: 7500, honor: 1600,model: 'kristallon' },
  cubikon:     { id: 'cubikon',     name: 'Brood Spire',     hp: 70000,  shield: 36000, speed: 18,  dmg: 680, size: 54, credits: 110000, uridium: 420, xp: 16000,honor: 3400,model: 'cubikon' },
  protegit:    { id: 'protegit',    name: 'Broodling',    hp: 2400,   shield: 800,   speed: 88,  dmg: 140, size: 18, credits: 2500,   uridium: 15,  xp: 350,  honor: 75,  model: 'protegit' },
  singularitas:{ id: 'singularitas',name: 'Hollow Regent',        hp: 95000,  shield: 45000, speed: 48,  dmg: 780, size: 58, credits: 160000, uridium: 750, xp: 24000,honor: 5500,model: 'singularitas', isBoss: true },
  interceptor: { id: 'interceptor', name: '☠ Cutlass',       hp: 4200,   shield: 1600,  speed: 78,  dmg: 165, size: 22, credits: 6500,   uridium: 28,  xp: 700,  honor: 160, model: 'interceptor', isPirate: true },
  barracuda:   { id: 'barracuda',   name: '☠ Ramhook',         hp: 9500,   shield: 3800,  speed: 62,  dmg: 260, size: 26, credits: 14000,  uridium: 65,  xp: 1600, honor: 380, model: 'barracuda',   isPirate: true, kamikaze: true },
  saboteur:    { id: 'saboteur',    name: '☠ Snarejack',          hp: 15000,  shield: 7500,  speed: 54,  dmg: 310, size: 30, credits: 22000,  uridium: 95,  xp: 2600, honor: 620, model: 'saboteur',    isPirate: true, slows: true },
  annihilator: { id: 'annihilator', name: '☠ Blackmast',       hp: 38000,  shield: 22000, speed: 42,  dmg: 540, size: 42, credits: 58000,  uridium: 240, xp: 8200, honor: 1900,model: 'annihilator', isPirate: true },
  battleray:   { id: 'battleray',   name: '☠ Corsair Carrack', hp: 82000,  shield: 44000, speed: 24,  dmg: 620, size: 54, credits: 135000, uridium: 520, xp: 19000,honor: 4200,model: 'battleray',   isPirate: true },
  uber_saimon:     { id: 'uber_saimon',     name: '★ Prime Glassray',       hp: 16000,  shield: 7000,  speed: 58, dmg: 260, size: 34, credits: 26000,  uridium: 110, xp: 3400,  honor: 720,  model: 'saimon', tint: '#e8b64a', tint2: '#8a1f2d', isUber: true },
  uber_sibelon:    { id: 'uber_sibelon',    name: '★ Prime Gravehulk',      hp: 48000,  shield: 24000, speed: 44, dmg: 520, size: 46, credits: 76000,  uridium: 310, xp: 11000, honor: 2400, model: 'sibelon', tint: '#e8b64a', tint2: '#8a1f2d', isUber: true },
  uber_kristallon: { id: 'uber_kristallon', name: '★ Prime Spinneret',   hp: 88000,  shield: 48000, speed: 48, dmg: 720, size: 52, credits: 145000, uridium: 620, xp: 22000, honor: 4800, model: 'kristallon', tint: '#e8b64a', tint2: '#8a1f2d', isUber: true },
  impulse2:        { id: 'impulse2',        name: '◈ Umbral Stalker',        hp: 26000,  shield: 18000, speed: 60, dmg: 420, size: 34, credits: 42000,  uridium: 180, xp: 5800,  honor: 1300, model: 'umbral_stalker', isUmbral: true },
  invoke16:        { id: 'invoke16',        name: '◈ Umbral Herald',        hp: 76000,  shield: 46000, speed: 42, dmg: 640, size: 48, credits: 130000, uridium: 540, xp: 19000, honor: 4200, model: 'blacklight_invoke', isUmbral: true, shockwave: true },
  mindfire:        { id: 'mindfire',        name: '◈ Umbral Colossus', hp: 165000, shield: 95000, speed: 34, dmg: 840, size: 58, credits: 290000, uridium: 1350,xp: 42000, honor: 9200, model: 'umbral_colossus', isUmbral: true, isBoss: true, shockwave: true },
  ice_meteoroid:   { id: 'ice_meteoroid',   name: '❄️ Rimeheart',     hp: 62000,  shield: 28000, speed: 24, dmg: 480, size: 50, credits: 95000,  uridium: 420, xp: 14000, honor: 3000, model: 'ice_meteoroid', splitsIcy: true },
  // Story bosses: smaller hulls and softer blows than their endgame relatives
  slag_colossus:   { id: 'slag_colossus',   name: 'Slag Colossus',   hp: 30000, shield: 9000,  speed: 32, dmg: 170, size: 50, credits: 30000, uridium: 250, xp: 3000, honor: 1500, model: 'umbral_colossus', tint: '#7a3b22', tint2: '#ff8a3d', isBoss: true },
  hollow_herald:   { id: 'hollow_herald',   name: 'Hollow Herald',   hp: 28000, shield: 11000, speed: 40, dmg: 165, size: 46, credits: 30000, uridium: 250, xp: 3000, honor: 1500, model: 'singularitas', tint: '#1f3a5c', tint2: '#7dd3fc', isBoss: true },
  blighted_matron: { id: 'blighted_matron', name: 'Blighted Matron', hp: 32000, shield: 7000,  speed: 36, dmg: 160, size: 50, credits: 30000, uridium: 250, xp: 3000, honor: 1500, model: 'emperor_kristallon', tint: '#5d6358', tint2: '#b9c77a', isBoss: true },
  icy:             { id: 'icy',             name: '❄️ Rimeshard',               hp: 3800,   shield: 1600,  speed: 74, dmg: 165, size: 22, credits: 5500,   uridium: 28,  xp: 650,   honor: 140,  model: 'rimeshard', slows: true },
  emperor_kristallon: { id: 'emperor_kristallon', name: '👑 Spinneret Empress', hp: 185000, shield: 110000, speed: 40, dmg: 880, size: 62, credits: 360000, uridium: 1800, xp: 52000, honor: 11500, model: 'emperor_kristallon', isBoss: true, shockwave: true },
};

export const MAPS = {
  // === LOWERS (X-1 – X-4): Safe zones near bases & portals for home-company ships ===
  // MMO (Mars) Lowers
  '1-1': {
    id: '1-1', name: '1-1 · Khar Home Base', tier: 'lower', reqLevel: 1, faction: 'mmo', hasSafeZone: true, planet: 'planet_mars',
    station: { x: 420, y: 2180 },
    aliens: ['streuner', 'lordakia', 'saimon'], alienCount: 14,
    bgTint: 0x1a0b0e,
    portals: [
      { id: 'p-11-12', x: 3180, y: 420, to: '1-2', label: '1-2' },
    ],
  },
  '1-2': {
    id: '1-2', name: '1-2 · Khar Frontier', tier: 'lower', reqLevel: 1, faction: 'mmo', hasSafeZone: true, planet: 'planet_mars',
    station: null,
    aliens: ['streuner', 'lordakia', 'saimon', 'mordon'], alienCount: 16,
    bgTint: 0x1c0c10,
    portals: [
      { id: 'p-12-11', x: 360,  y: 2220, to: '1-1', label: '1-1' },
      { id: 'p-12-13', x: 3240, y: 380,  to: '1-3', label: '1-3' },
      { id: 'p-12-14', x: 3240, y: 2220, to: '1-4', label: '1-4' },
    ],
  },
  '1-3': {
    id: '1-3', name: '1-3 · Khar Ridge', tier: 'lower', reqLevel: 2, faction: 'mmo', hasSafeZone: true, planet: 'planet_mars',
    station: null,
    aliens: ['saimon', 'mordon', 'devolarium'], alienCount: 16,
    bgTint: 0x1f0d12,
    portals: [
      { id: 'p-13-12', x: 360,  y: 2220, to: '1-2', label: '1-2' },
      { id: 'p-13-14', x: 3240, y: 2220, to: '1-4', label: '1-4' },
      { id: 'p-13-23', x: 3240, y: 380,  to: '2-3', label: '2-3 ⚔️' },
    ],
  },
  '1-4': {
    id: '1-4', name: '1-4 · Khar Border', tier: 'lower', reqLevel: 3, faction: 'mmo', hasSafeZone: true, planet: 'planet_mars',
    station: null,
    aliens: ['mordon', 'devolarium', 'sibelon', 'kristallin'], alienCount: 16,
    bgTint: 0x220c14,
    portals: [
      { id: 'p-14-12', x: 360,  y: 2220, to: '1-2', label: '1-2' },
      { id: 'p-14-13', x: 360,  y: 380,  to: '1-3', label: '1-3' },
      { id: 'p-14-41', x: 3240, y: 380,  to: '4-1', label: '4-1 ⚔️' },
      { id: 'p-14-34', x: 3240, y: 2220, to: '3-4', label: '3-4 ⚔️' },
    ],
  },

  // EIC (Earth) Lowers
  '2-1': {
    id: '2-1', name: '2-1 · Tethra Home Base', tier: 'lower', reqLevel: 1, faction: 'eic', hasSafeZone: true, planet: 'planet_earth',
    station: { x: 420, y: 2180 },
    aliens: ['streuner', 'lordakia', 'saimon'], alienCount: 14,
    bgTint: 0x091628,
    portals: [
      { id: 'p-21-22', x: 3180, y: 420, to: '2-2', label: '2-2' },
    ],
  },
  '2-2': {
    id: '2-2', name: '2-2 · Tethra Frontier', tier: 'lower', reqLevel: 1, faction: 'eic', hasSafeZone: true, planet: 'planet_earth',
    station: null,
    aliens: ['streuner', 'lordakia', 'saimon', 'mordon'], alienCount: 16,
    bgTint: 0x09182c,
    portals: [
      { id: 'p-22-21', x: 360,  y: 2220, to: '2-1', label: '2-1' },
      { id: 'p-22-23', x: 3240, y: 380,  to: '2-3', label: '2-3' },
      { id: 'p-22-24', x: 3240, y: 2220, to: '2-4', label: '2-4' },
    ],
  },
  '2-3': {
    id: '2-3', name: '2-3 · Tethra Orbit', tier: 'lower', reqLevel: 2, faction: 'eic', hasSafeZone: true, planet: 'planet_earth',
    station: null,
    aliens: ['saimon', 'mordon', 'devolarium'], alienCount: 16,
    bgTint: 0x081b32,
    portals: [
      { id: 'p-23-22', x: 360,  y: 2220, to: '2-2', label: '2-2' },
      { id: 'p-23-24', x: 3240, y: 2220, to: '2-4', label: '2-4' },
      { id: 'p-23-13', x: 360,  y: 380,  to: '1-3', label: '1-3 ⚔️' },
    ],
  },
  '2-4': {
    id: '2-4', name: '2-4 · Tethra Border', tier: 'lower', reqLevel: 3, faction: 'eic', hasSafeZone: true, planet: 'planet_earth',
    station: null,
    aliens: ['mordon', 'devolarium', 'sibelon', 'kristallin'], alienCount: 16,
    bgTint: 0x071e38,
    portals: [
      { id: 'p-24-22', x: 360,  y: 2220, to: '2-2', label: '2-2' },
      { id: 'p-24-23', x: 360,  y: 380,  to: '2-3', label: '2-3' },
      { id: 'p-24-42', x: 3240, y: 380,  to: '4-2', label: '4-2 ⚔️' },
      { id: 'p-24-33', x: 3240, y: 2220, to: '3-3', label: '3-3 ⚔️' },
    ],
  },

  // VRU (Venus) Lowers
  '3-1': {
    id: '3-1', name: '3-1 · Viridia Home Base', tier: 'lower', reqLevel: 1, faction: 'vru', hasSafeZone: true, planet: 'planet_venus',
    station: { x: 420, y: 2180 },
    aliens: ['streuner', 'lordakia', 'saimon'], alienCount: 14,
    bgTint: 0x091e14,
    portals: [
      { id: 'p-31-32', x: 3180, y: 420, to: '3-2', label: '3-2' },
    ],
  },
  '3-2': {
    id: '3-2', name: '3-2 · Viridia Frontier', tier: 'lower', reqLevel: 1, faction: 'vru', hasSafeZone: true, planet: 'planet_venus',
    station: null,
    aliens: ['streuner', 'lordakia', 'saimon', 'mordon'], alienCount: 16,
    bgTint: 0x092116,
    portals: [
      { id: 'p-32-31', x: 360,  y: 2220, to: '3-1', label: '3-1' },
      { id: 'p-32-33', x: 3240, y: 380,  to: '3-3', label: '3-3' },
      { id: 'p-32-34', x: 3240, y: 2220, to: '3-4', label: '3-4' },
    ],
  },
  '3-3': {
    id: '3-3', name: '3-3 · Viridia Expanse', tier: 'lower', reqLevel: 2, faction: 'vru', hasSafeZone: true, planet: 'planet_venus',
    station: null,
    aliens: ['saimon', 'mordon', 'devolarium'], alienCount: 16,
    bgTint: 0x092418,
    portals: [
      { id: 'p-33-32', x: 360,  y: 2220, to: '3-2', label: '3-2' },
      { id: 'p-33-34', x: 3240, y: 2220, to: '3-4', label: '3-4' },
      { id: 'p-33-24', x: 360,  y: 380,  to: '2-4', label: '2-4 ⚔️' },
    ],
  },
  '3-4': {
    id: '3-4', name: '3-4 · Viridia Border', tier: 'lower', reqLevel: 3, faction: 'vru', hasSafeZone: true, planet: 'planet_venus',
    station: null,
    aliens: ['mordon', 'devolarium', 'sibelon', 'kristallin'], alienCount: 16,
    bgTint: 0x08281a,
    portals: [
      { id: 'p-34-32', x: 360,  y: 2220, to: '3-2', label: '3-2' },
      { id: 'p-34-33', x: 360,  y: 380,  to: '3-3', label: '3-3' },
      { id: 'p-34-43', x: 3240, y: 380,  to: '4-3', label: '4-3 ⚔️' },
      { id: 'p-34-14', x: 3240, y: 2220, to: '1-4', label: '1-4 ⚔️' },
    ],
  },

  // === UPPERS (X-5 – X-8): Stronger aliens, higher levels, NO safe zones (constant PvP risk!) ===
  // MMO Uppers
  '1-5': {
    id: '1-5', name: '1-5 · Khar Upper Reach ⚔️', tier: 'upper', reqLevel: 4, faction: 'mmo', hasSafeZone: false, planet: 'planet_mars',
    station: null,
    aliens: ['devolarium', 'sibelon', 'kristallin'], alienCount: 16,
    bgTint: 0x260b10,
    portals: [
      { id: 'p-15-44', x: 360,  y: 2220, to: '4-4', label: '4-4 ⚔️' },
      { id: 'p-15-16', x: 3240, y: 380,  to: '1-6', label: '1-6' },
      { id: 'p-15-17', x: 3240, y: 2220, to: '1-7', label: '1-7' },
    ],
  },
  '1-6': {
    id: '1-6', name: '1-6 · Khar Brood Belt ⚔️', tier: 'upper', reqLevel: 5, faction: 'mmo', hasSafeZone: false, planet: 'planet_mars',
    station: null,
    aliens: ['kristallin', 'kristallon'], alienCount: 14,
    cubikonSpots: [{ x: 1050, y: 780 }, { x: 2550, y: 1820 }],
    bgTint: 0x290c14,
    portals: [
      { id: 'p-16-15', x: 360,  y: 2220, to: '1-5', label: '1-5' },
      { id: 'p-16-18', x: 3240, y: 380,  to: '1-8', label: '1-8' },
    ],
  },
  '1-7': {
    id: '1-7', name: '1-7 · Khar Spinneret Rift ⚔️', tier: 'upper', reqLevel: 6, faction: 'mmo', hasSafeZone: false, planet: 'planet_mars',
    station: null,
    aliens: ['kristallin', 'kristallon', 'uber_sibelon'], alienCount: 16,
    bgTint: 0x2c0d16,
    portals: [
      { id: 'p-17-15', x: 360,  y: 380,  to: '1-5', label: '1-5' },
      { id: 'p-17-18', x: 3240, y: 380,  to: '1-8', label: '1-8' },
    ],
  },
  '1-8': {
    id: '1-8', name: '1-8 · Khar Upper Outpost ⚔️', tier: 'upper', reqLevel: 7, faction: 'mmo', hasSafeZone: false, planet: 'planet_mars',
    station: { x: 2920, y: 1300 },
    aliens: ['kristallon', 'uber_kristallon'], alienCount: 14,
    bgTint: 0x300e18,
    portals: [
      { id: 'p-18-16', x: 360,  y: 380,  to: '1-6',  label: '1-6' },
      { id: 'p-18-17', x: 360,  y: 2220, to: '1-7',  label: '1-7' },
      { id: 'p-18-1bl',x: 3240, y: 380,  to: '1-BL', label: '1-BL ⚡' },
    ],
  },

  // EIC Uppers
  '2-5': {
    id: '2-5', name: '2-5 · Tethra Upper Reach ⚔️', tier: 'upper', reqLevel: 4, faction: 'eic', hasSafeZone: false, planet: 'planet_earth',
    station: null,
    aliens: ['devolarium', 'sibelon', 'kristallin'], alienCount: 16,
    bgTint: 0x071a38,
    portals: [
      { id: 'p-25-44', x: 360,  y: 2220, to: '4-4', label: '4-4 ⚔️' },
      { id: 'p-25-26', x: 3240, y: 380,  to: '2-6', label: '2-6' },
      { id: 'p-25-27', x: 3240, y: 2220, to: '2-7', label: '2-7' },
    ],
  },
  '2-6': {
    id: '2-6', name: '2-6 · Tethra Brood Belt ⚔️', tier: 'upper', reqLevel: 5, faction: 'eic', hasSafeZone: false, planet: 'planet_earth',
    station: null,
    aliens: ['kristallin', 'kristallon'], alienCount: 14,
    cubikonSpots: [{ x: 1050, y: 780 }, { x: 2550, y: 1820 }],
    bgTint: 0x061d40,
    portals: [
      { id: 'p-26-25', x: 360,  y: 2220, to: '2-5', label: '2-5' },
      { id: 'p-26-28', x: 3240, y: 380,  to: '2-8', label: '2-8' },
    ],
  },
  '2-7': {
    id: '2-7', name: '2-7 · Tethra Spinneret Rift ⚔️', tier: 'upper', reqLevel: 6, faction: 'eic', hasSafeZone: false, planet: 'planet_earth',
    station: null,
    aliens: ['kristallin', 'kristallon', 'uber_sibelon'], alienCount: 16,
    bgTint: 0x062048,
    portals: [
      { id: 'p-27-25', x: 360,  y: 380,  to: '2-5', label: '2-5' },
      { id: 'p-27-28', x: 3240, y: 380,  to: '2-8', label: '2-8' },
    ],
  },
  '2-8': {
    id: '2-8', name: '2-8 · Tethra Upper Outpost ⚔️', tier: 'upper', reqLevel: 7, faction: 'eic', hasSafeZone: false, planet: 'planet_earth',
    station: { x: 2920, y: 1300 },
    aliens: ['kristallon', 'uber_kristallon'], alienCount: 14,
    bgTint: 0x052450,
    portals: [
      { id: 'p-28-26', x: 360,  y: 380,  to: '2-6',  label: '2-6' },
      { id: 'p-28-27', x: 360,  y: 2220, to: '2-7',  label: '2-7' },
      { id: 'p-28-2bl',x: 3240, y: 380,  to: '2-BL', label: '2-BL ⚡' },
    ],
  },

  // VRU Uppers
  '3-5': {
    id: '3-5', name: '3-5 · Viridia Upper Reach ⚔️', tier: 'upper', reqLevel: 4, faction: 'vru', hasSafeZone: false, planet: 'planet_venus',
    station: null,
    aliens: ['devolarium', 'sibelon', 'kristallin'], alienCount: 16,
    bgTint: 0x082a18,
    portals: [
      { id: 'p-35-44', x: 360,  y: 2220, to: '4-4', label: '4-4 ⚔️' },
      { id: 'p-35-36', x: 3240, y: 380,  to: '3-6', label: '3-6' },
      { id: 'p-35-37', x: 3240, y: 2220, to: '3-7', label: '3-7' },
    ],
  },
  '3-6': {
    id: '3-6', name: '3-6 · Viridia Brood Belt ⚔️', tier: 'upper', reqLevel: 5, faction: 'vru', hasSafeZone: false, planet: 'planet_venus',
    station: null,
    aliens: ['kristallin', 'kristallon'], alienCount: 14,
    cubikonSpots: [{ x: 1050, y: 780 }, { x: 2550, y: 1820 }],
    bgTint: 0x072e1a,
    portals: [
      { id: 'p-36-35', x: 360,  y: 2220, to: '3-5', label: '3-5' },
      { id: 'p-36-38', x: 3240, y: 380,  to: '3-8', label: '3-8' },
    ],
  },
  '3-7': {
    id: '3-7', name: '3-7 · Viridia Spinneret Rift ⚔️', tier: 'upper', reqLevel: 6, faction: 'vru', hasSafeZone: false, planet: 'planet_venus',
    station: null,
    aliens: ['kristallin', 'kristallon', 'uber_sibelon'], alienCount: 16,
    bgTint: 0x06321c,
    portals: [
      { id: 'p-37-35', x: 360,  y: 380,  to: '3-5', label: '3-5' },
      { id: 'p-37-38', x: 3240, y: 380,  to: '3-8', label: '3-8' },
    ],
  },
  '3-8': {
    id: '3-8', name: '3-8 · Viridia Upper Outpost ⚔️', tier: 'upper', reqLevel: 7, faction: 'vru', hasSafeZone: false, planet: 'planet_venus',
    station: { x: 2920, y: 1300 },
    aliens: ['kristallon', 'uber_kristallon'], alienCount: 14,
    bgTint: 0x05361e,
    portals: [
      { id: 'p-38-36', x: 360,  y: 380,  to: '3-6',  label: '3-6' },
      { id: 'p-38-37', x: 360,  y: 2220, to: '3-7',  label: '3-7' },
      { id: 'p-38-3bl',x: 3240, y: 380,  to: '3-BL', label: '3-BL ⚡' },
    ],
  },

  // === BATTLE MAPS (4-1 – 4-5): Open PvP, NO safe zones ===
  '4-1': {
    id: '4-1', name: '4-1 · Foundry Battleground ⚔️', tier: 'battle', reqLevel: 3, faction: null, hasSafeZone: false, pvpBoxes: true, planet: 'planet_mars',
    station: null,
    aliens: ['saimon', 'mordon', 'uber_saimon'], alienCount: 15,
    bgTint: 0x20090d,
    portals: [
      { id: 'p-41-14', x: 360,  y: 2220, to: '1-4', label: '1-4' },
      { id: 'p-41-42', x: 360,  y: 380,  to: '4-2', label: '4-2 ⚔️' },
      { id: 'p-41-43', x: 3240, y: 2220, to: '4-3', label: '4-3 ⚔️' },
      { id: 'p-41-44', x: 3240, y: 380,  to: '4-4', label: '4-4 ⚔️' },
    ],
  },
  '4-2': {
    id: '4-2', name: '4-2 · League Battleground ⚔️', tier: 'battle', reqLevel: 3, faction: null, hasSafeZone: false, pvpBoxes: true, planet: 'planet_earth',
    station: null,
    aliens: ['devolarium', 'sibelon', 'uber_sibelon'], alienCount: 15,
    bgTint: 0x07152e,
    portals: [
      { id: 'p-42-24', x: 360,  y: 380,  to: '2-4', label: '2-4' },
      { id: 'p-42-41', x: 360,  y: 2220, to: '4-1', label: '4-1 ⚔️' },
      { id: 'p-42-43', x: 3240, y: 2220, to: '4-3', label: '4-3 ⚔️' },
      { id: 'p-42-44', x: 3240, y: 380,  to: '4-4', label: '4-4 ⚔️' },
    ],
  },
  '4-3': {
    id: '4-3', name: '4-3 · Accord Battleground ⚔️', tier: 'battle', reqLevel: 3, faction: null, hasSafeZone: false, pvpBoxes: true, planet: 'planet_venus',
    station: null,
    aliens: ['kristallin', 'kristallon', 'uber_kristallon'], alienCount: 15,
    bgTint: 0x082216,
    portals: [
      { id: 'p-43-34', x: 3240, y: 2220, to: '3-4', label: '3-4' },
      { id: 'p-43-41', x: 360,  y: 2220, to: '4-1', label: '4-1 ⚔️' },
      { id: 'p-43-42', x: 360,  y: 380,  to: '4-2', label: '4-2 ⚔️' },
      { id: 'p-43-44', x: 3240, y: 380,  to: '4-4', label: '4-4 ⚔️' },
    ],
  },
  '4-4': {
    id: '4-4', name: '4-4 · Central Battleground ⚔️', tier: 'battle', reqLevel: 4, faction: null, hasSafeZone: false, pvpBoxes: true, planet: 'planet_nebula',
    station: null,
    blackHole: { x: 1800, y: 1300, horizon: 135, pull: 92000, falloff: 760, richRadius: 480 },
    aliens: ['sibelon', 'kristallin', 'kristallon', 'uber_kristallon'], alienCount: 16,
    cubikonSpots: [{ x: 750, y: 650 }, { x: 2850, y: 1950 }],
    beacons: [
      { id: 'b44_a', name: 'West Beacon',  x: 920,  y: 1300 },
      { id: 'b44_b', name: 'East Beacon',  x: 2680, y: 1300 },
      { id: 'b44_c', name: 'North Beacon', x: 1800, y: 480  },
    ],
    bgTint: 0x160926,
    portals: [
      { id: 'p-44-41', x: 360,  y: 380,  to: '4-1', label: '4-1 ⚔️' },
      { id: 'p-44-42', x: 360,  y: 1300, to: '4-2', label: '4-2 ⚔️' },
      { id: 'p-44-43', x: 360,  y: 2220, to: '4-3', label: '4-3 ⚔️' },
      { id: 'p-44-45', x: 1800, y: 260,  to: '4-5', label: '4-5 👑' },
      { id: 'p-44-arena', x: 1800, y: 2340, to: 'jackpot', label: 'ARENA 🏆' },
      { id: 'p-44-15', x: 3240, y: 380,  to: '1-5', label: '1-5' },
      { id: 'p-44-25', x: 3240, y: 1300, to: '2-5', label: '2-5' },
      { id: 'p-44-35', x: 3240, y: 2220, to: '3-5', label: '3-5' },
    ],
  },
  '4-5': {
    id: '4-5', name: '4-5 · Prime Nexus & Boss Hub 👑', tier: 'battle', reqLevel: 5, faction: null, hasSafeZone: false, pvpBoxes: true, planet: 'planet_nebula',
    station: null,
    aliens: ['uber_saimon', 'uber_sibelon', 'uber_kristallon'], alienCount: 14,
    emperorSpot: { x: 1850, y: 1250 },
    bgTint: 0x180726,
    portals: [
      { id: 'p-45-44', x: 360,  y: 2220, to: '4-4',  label: '4-4 ⚔️' },
      { id: 'p-45-cg1',x: 1800, y: 260,  to: 'CG-1', label: 'CG-1 HIVE' },
      { id: 'p-45-51', x: 360,  y: 380,  to: '5-1',  label: '5-1 ☠' },
      { id: 'p-45-x9', x: 3240, y: 380,  to: 'X-9',  label: 'X-9 TITAN' },
      { id: 'p-45-b1', x: 3240, y: 2220, to: 'B-1',  label: 'B-1 ❄️' },
      { id: 'p-45-m1', x: 1800, y: 2340, to: 'M-1',  label: 'M-1 ✦' },
      { id: 'p-45-w1', x: 2560, y: 2340, to: 'W-1',  label: 'W-1 🐉' },
    ],
  },

  // === PIRATE MAPS (5-1 – 5-3): Pirate Aliens & Halcite Collection ===
  '5-1': {
    id: '5-1', name: '5-1 · Pirate Outskirts ☠', tier: 'pirate', reqLevel: 5, faction: null, hasSafeZone: false, planet: 'planet_mars',
    station: null,
    aliens: ['interceptor', 'barracuda', 'saboteur'], alienCount: 16,
    bgTint: 0x1c0b09,
    portals: [
      { id: 'p-51-45', x: 360,  y: 2220, to: '4-5', label: '4-5 👑' },
      { id: 'p-51-52', x: 3240, y: 380,  to: '5-2', label: '5-2 ☠' },
    ],
  },
  '5-2': {
    id: '5-2', name: '5-2 · Pirate Haven (Halcite Exchange) ☠', tier: 'pirate', reqLevel: 5, faction: null, hasSafeZone: false, palladiumExchange: true, planet: 'planet_mars',
    station: { x: 1800, y: 1300 },
    aliens: ['interceptor', 'barracuda', 'saboteur'], alienCount: 12,
    bgTint: 0x200c14,
    portals: [
      { id: 'p-52-51', x: 360,  y: 2220, to: '5-1', label: '5-1 ☠' },
      { id: 'p-52-53', x: 3240, y: 380,  to: '5-3', label: '5-3 💎' },
    ],
  },
  '5-3': {
    id: '5-3', name: '5-3 · Pirate Fortress & Halcite Fog 💎', tier: 'pirate', reqLevel: 6, faction: null, hasSafeZone: false, palladiumField: true, planet: 'planet_nebula',
    station: null,
    aliens: ['interceptor', 'barracuda', 'saboteur', 'annihilator'], alienCount: 14,
    battleraySpots: [{ x: 1100, y: 800 }, { x: 2500, y: 1800 }],
    bgTint: 0x220810,
    portals: [
      { id: 'p-53-52', x: 360,  y: 2220, to: '5-2', label: '5-2 ☠' },
      { id: 'p-53-x9', x: 3240, y: 380,  to: 'X-9', label: 'X-9 TITAN' },
    ],
  },

  // === UMBRAL MAPS (1-BL, 2-BL, 3-BL): Endgame Equipped Pilots ===
  '1-BL': {
    id: '1-BL', name: '1-BL · Foundry Umbral Rift ⚡', tier: 'blacklight', reqLevel: 8, faction: 'mmo', hasSafeZone: false, planet: 'planet_nebula',
    station: null,
    aliens: ['impulse2', 'invoke16'], alienCount: 14,
    mindfireSpot: { x: 1850, y: 1250 },
    bgTint: 0x051526,
    portals: [
      { id: 'p-1bl-18',  x: 360,  y: 2220, to: '1-8',  label: '1-8' },
      { id: 'p-1bl-2bl', x: 3240, y: 380,  to: '2-BL', label: '2-BL ⚡' },
      { id: 'p-1bl-3bl', x: 3240, y: 2220, to: '3-BL', label: '3-BL ⚡' },
    ],
  },
  '2-BL': {
    id: '2-BL', name: '2-BL · League Umbral Rift ⚡', tier: 'blacklight', reqLevel: 8, faction: 'eic', hasSafeZone: false, planet: 'planet_nebula',
    station: null,
    aliens: ['impulse2', 'invoke16'], alienCount: 14,
    mindfireSpot: { x: 1850, y: 1250 },
    bgTint: 0x051a2e,
    portals: [
      { id: 'p-2bl-28',  x: 360,  y: 2220, to: '2-8',  label: '2-8' },
      { id: 'p-2bl-1bl', x: 3240, y: 380,  to: '1-BL', label: '1-BL ⚡' },
      { id: 'p-2bl-3bl', x: 3240, y: 2220, to: '3-BL', label: '3-BL ⚡' },
    ],
  },
  '3-BL': {
    id: '3-BL', name: '3-BL · Accord Umbral Rift ⚡', tier: 'blacklight', reqLevel: 8, faction: 'vru', hasSafeZone: false, planet: 'planet_nebula',
    station: null,
    aliens: ['impulse2', 'invoke16'], alienCount: 14,
    mindfireSpot: { x: 1850, y: 1250 },
    bgTint: 0x041f28,
    portals: [
      { id: 'p-3bl-38',  x: 360,  y: 2220, to: '3-8',  label: '3-8' },
      { id: 'p-3bl-1bl', x: 3240, y: 380,  to: '1-BL', label: '1-BL ⚡' },
      { id: 'p-3bl-2bl', x: 3240, y: 2220, to: '2-BL', label: '2-BL ⚡' },
    ],
  },

  // === SPECIAL & EVENT MAPS ===
  'CG-1': {
    id: 'CG-1', name: 'CG-1 · Brood Graveyard ☠', tier: 'special', reqLevel: 6, faction: null, hasSafeZone: false, planet: 'planet_nebula',
    station: null,
    aliens: ['kristallin', 'kristallon'], alienCount: 10,
    cubikonSpots: [
      { x: 850, y: 650 }, { x: 2750, y: 650 },
      { x: 1800, y: 1300 },
      { x: 850, y: 1950 }, { x: 2750, y: 1950 },
    ],
    bgTint: 0x1e0924,
    portals: [
      { id: 'p-cg1-45', x: 360,  y: 2220, to: '4-5', label: '4-5 👑' },
      { id: 'p-cg1-qq', x: 3240, y: 380,  to: '???', label: '???' },
    ],
  },
  'X-9': {
    id: 'X-9', name: 'X-9 · Titan Graveyard', tier: 'special', reqLevel: 6, faction: null, hasSafeZone: false, planet: 'planet_venus',
    station: null,
    dreadnought: { name: 'MOTHERSHIP AETHER-TITAN', x: 1800, y: 1250, hp: 260000, nodeHp: 24000, nodeShield: 10000 },
    aliens: ['interceptor', 'kristallin'], alienCount: 8,
    bgTint: 0x100b1e,
    portals: [
      { id: 'p-x9-45', x: 360,  y: 2220, to: '4-5', label: '4-5 👑' },
      { id: 'p-x9-53', x: 360,  y: 380,  to: '5-3', label: '5-3 💎' },
      { id: 'p-x9-v0', x: 3240, y: 380,  to: 'V-0', label: 'V-0 RIFT' },
    ],
  },
  'M-1': {
    id: 'M-1', name: 'M-1 · Mirror Nebula Event ✦', tier: 'special', reqLevel: 5, faction: null, hasSafeZone: false, planet: 'planet_earth',
    station: null,
    vortices: [{ x: 1050, y: 900, pull: 34000, r: 420 }, { x: 2550, y: 1700, pull: 34000, r: 420 }, { x: 1800, y: 1300, pull: -26000, r: 380 }],
    aliens: ['kristallin', 'kristallon', 'sibelon'], alienCount: 16,
    cubikonSpots: [{ x: 1800, y: 650 }],
    bgTint: 0x061b29,
    portals: [
      { id: 'p-m1-45', x: 360,  y: 2220, to: '4-5', label: '4-5 👑' },
      { id: 'p-m1-b1', x: 3240, y: 2220, to: 'B-1', label: 'B-1 ❄️' },
    ],
  },
  'B-1': {
    id: 'B-1', name: 'B-1 · Rimeheart Frost Event ❄️', tier: 'special', reqLevel: 5, faction: null, hasSafeZone: false, planet: 'planet_earth',
    station: null,
    aliens: ['ice_meteoroid', 'icy', 'kristallin'], alienCount: 12,
    bgTint: 0x071a2d,
    portals: [
      { id: 'p-b1-m1', x: 360,  y: 2220, to: 'M-1', label: 'M-1 ✦' },
      { id: 'p-b1-45', x: 3240, y: 380,  to: '4-5', label: '4-5 👑' },
    ],
  },
  'V-0': {
    id: 'V-0', name: 'V-0 · Chronos Rift Event ✦', tier: 'special', reqLevel: 7, faction: null, hasSafeZone: false, planet: 'planet_nebula',
    station: null,
    dreadnought: { name: 'VOID LEVIATHAN', x: 1850, y: 1250, hp: 340000, nodeHp: 32000, nodeShield: 14000 },
    aliens: ['kristallon', 'annihilator'], alienCount: 10,
    bgTint: 0x1a0628,
    portals: [
      { id: 'p-v0-x9', x: 360,  y: 2220, to: 'X-9', label: 'X-9' },
      { id: 'p-v0-w1', x: 3240, y: 380,  to: 'W-1', label: 'W-1 🐉' },
    ],
  },
  'W-1': {
    id: 'W-1', name: 'W-1 · Leviathan Abyss Event 🐉', tier: 'special', reqLevel: 7, faction: null, hasSafeZone: false, planet: 'planet_nebula',
    station: null,
    leviathan: { name: 'ECLIPSE LEVIATHAN', x: 1850, y: 1250, headHp: 220000, headShield: 65000, segCount: 6, segHp: 28000 },
    aliens: ['kristallin', 'barracuda'], alienCount: 8,
    bgTint: 0x12041f,
    portals: [
      { id: 'p-w1-45', x: 360,  y: 380,  to: '4-5', label: '4-5 👑' },
      { id: 'p-w1-v0', x: 360,  y: 2220, to: 'V-0', label: 'V-0' },
      { id: 'p-w1-qq', x: 3240, y: 2220, to: '???', label: '???' },
    ],
  },
  '???': {
    id: '???', name: '??? · Rift Anomaly', tier: 'special', reqLevel: 8, faction: null, hasSafeZone: false, planet: 'planet_nebula',
    station: null,
    aliens: ['kristallin', 'kristallon', 'uber_kristallon'], alienCount: 14,
    cubikonSpots: [
      { x: 780, y: 620 }, { x: 2820, y: 620 },
      { x: 780, y: 1980 }, { x: 2820, y: 1980 },
    ],
    bgTint: 0x1b0b22,
    portals: [
      { id: 'p-qq-cg1', x: 360,  y: 2220, to: 'CG-1', label: 'CG-1' },
      { id: 'p-qq-w1',  x: 3240, y: 380,  to: 'W-1',  label: 'W-1 🐉' },
    ],
  },
  'gg-alpha': {
    id: 'gg-alpha', name: 'Crucible Instance', tier: 'gate', reqLevel: 4, faction: null, hasSafeZone: false, isGate: true, planet: 'planet_nebula',
    station: null,
    aliens: [], alienCount: 0,
    bgTint: 0x05091a,
    portals: [{ id: 'p-gg-exit', x: 360, y: 2220, to: '4-4', label: 'EXIT' }],
  },
  'jackpot': {
    id: 'jackpot', name: 'Last Banner Arena', tier: 'event', reqLevel: 1, faction: null, hasSafeZone: false, isJackpot: true,
    width: 6400, height: 4800, planet: 'planet_nebula',
    station: null,
    aliens: [], alienCount: 0,
    bgTint: 0x0b071c,
    portals: [],
  },
};

/** Sector codes on screen; the ids stay as they are in saves and portal links. */
const CODE_PREFIX = { 1: 'K', 2: 'T', 3: 'V', 4: 'C', 5: 'P' };
export function mapCode(id) {
  if (id === 'CG-1') return 'H-1';
  if (id === 'V-0') return 'R-0';
  const m = /^([1-5])-(\d|BL)$/.exec(id || '');
  return m ? `${CODE_PREFIX[m[1]]}-${m[2] === 'BL' ? '9' : m[2]}` : id;
}
for (const m of Object.values(MAPS)) {
  if (m.name.startsWith(m.id)) m.name = mapCode(m.id) + m.name.slice(m.id.length);
  for (const pt of m.portals || []) {
    if (pt.label.startsWith(pt.to)) pt.label = mapCode(pt.to) + pt.label.slice(pt.to.length);
  }
}

const ALL_ITEMS = () => [...SHIPS, ...LASERS, ...SHIELDS, ...ENGINES, ...AMMO, ...Object.values(DRONE_DESIGNS)];
/** Display name of a ship, module, ammo or drone design. */
export const itemName = (id) => ALL_ITEMS().find((x) => x.id === id)?.name || id;
export const factionName = (id) => FACTIONS[id]?.name || '—';
export const gateShort = (g) => g.name.split(' ')[0].toUpperCase();

// Only positions are stretched: ranges and radii stay the same, so fights keep their scale.
for (const m of Object.values(MAPS)) {
  if (m.width) continue; // authored at full size
  if (m.isGate) { m.width = 3600; m.height = 2600; continue; } // gates stay tight arenas
  const spots = [
    m.station, m.blackHole, m.mindfireSpot, m.emperorSpot, m.dreadnought, m.leviathan,
    ...(m.portals || []), ...(m.cubikonSpots || []), ...(m.battleraySpots || []),
    ...(m.beacons || []), ...(m.vortices || []),
  ];
  for (const o of spots) {
    if (!o) continue;
    o.x *= MAP_SCALE;
    o.y *= MAP_SCALE;
  }
  m.alienCount = Math.round(m.alienCount * 1.6);
}

export const SKYLAB = [
  { level: 1, name: 'Orbital Works Mk I',   cost: 5000,   rate: 25,  reqLevel: 1 },
  { level: 2, name: 'Orbital Works Mk II',  cost: 22000,  rate: 60,  reqLevel: 3 },
  { level: 3, name: 'Orbital Works Mk III', cost: 75000,  rate: 130, reqLevel: 5 },
  { level: 4, name: 'Orbital Works Mk IV',  cost: 180000, rate: 240, reqLevel: 8 },
  { level: 5, name: 'Orbital Works Mk V',   cost: 400000, rate: 420, reqLevel: 11 },
];

export const BOOSTERS = [
  { id: 'dmg',   nameEn: 'Damage Booster (+25%)',   nameIt: 'Booster Danno (+25%)',    uridium: 300, durMs: 3600 * 1000, color: '#ef4444' },
  { id: 'shd',   nameEn: 'Shield Booster (+35%)',   nameIt: 'Booster Scudo (+35%)',    uridium: 250, durMs: 3600 * 1000, color: '#38bdf8' },
  { id: 'spd',   nameEn: 'Speed Booster (+20%)',    nameIt: 'Booster Velocità (+20%)', uridium: 200, durMs: 3600 * 1000, color: '#22c55e' },
];

export const STARMAP_LAYOUT = {
  // MMO Lowers (top-left)
  '1-1': { x: 40,  y: 48  }, '1-2': { x: 102, y: 48  }, '1-3': { x: 164, y: 32  }, '1-4': { x: 164, y: 84  },
  // EIC Lowers (mid-left)
  '2-1': { x: 40,  y: 192 }, '2-2': { x: 102, y: 192 }, '2-3': { x: 164, y: 162 }, '2-4': { x: 164, y: 218 },
  // VRU Lowers (bottom-left)
  '3-1': { x: 40,  y: 336 }, '3-2': { x: 102, y: 336 }, '3-3': { x: 164, y: 304 }, '3-4': { x: 164, y: 360 },
  // Battle Maps (center)
  '4-1': { x: 248, y: 92  }, '4-2': { x: 248, y: 192 }, '4-3': { x: 248, y: 292 },
  '4-4': { x: 332, y: 192 }, '4-5': { x: 418, y: 192 },
  // Pirate Chain (top-center)
  '5-1': { x: 356, y: 42  }, '5-2': { x: 428, y: 42  }, '5-3': { x: 500, y: 42  },
  // Special & Event Maps (bottom-center & center-top)
  'CG-1': { x: 418, y: 112 }, 'M-1': { x: 356, y: 318 }, 'B-1': { x: 428, y: 318 },
  'X-9':  { x: 500, y: 112 }, 'V-0': { x: 500, y: 272 }, 'W-1': { x: 500, y: 348 }, '???': { x: 428, y: 392 },
  // MMO Uppers + Umbral (top-right)
  '1-5': { x: 590, y: 66  }, '1-6': { x: 656, y: 38  }, '1-7': { x: 656, y: 94  }, '1-8': { x: 722, y: 66  }, '1-BL': { x: 796, y: 66  },
  // EIC Uppers + Umbral (mid-right)
  '2-5': { x: 590, y: 192 }, '2-6': { x: 656, y: 164 }, '2-7': { x: 656, y: 220 }, '2-8': { x: 722, y: 192 }, '2-BL': { x: 796, y: 192 },
  // VRU Uppers + Umbral (bottom-right)
  '3-5': { x: 590, y: 318 }, '3-6': { x: 656, y: 290 }, '3-7': { x: 656, y: 346 }, '3-8': { x: 722, y: 318 }, '3-BL': { x: 796, y: 318 },
};

export const QUESTS = [
  { id: 'q1', type: 'kill', target: 'streuner',    goal: 4, reward: { credits: 5000,   uridium: 40,   xp: 600 },   titleEn: 'First Flight: Hunt 4 Skitterlings',        titleIt: 'Primo Volo: Elimina 4 Skitterling' },
  { id: 'q2', type: 'kill', target: 'interceptor', goal: 6, reward: { credits: 12000,  uridium: 90,   xp: 1400 },  titleEn: 'Pirate Sweep: Destroy 6 Cutlasses',  titleIt: 'Caccia Pirata: Distruggi 6 Cutlass' },
  { id: 'q3', type: 'box',  target: null,          goal: 4, reward: { credits: 8000,   uridium: 80,   xp: 900 },   titleEn: 'Salvage Run: Collect 4 Supply Pods',    titleIt: 'Recupero: Raccogli 4 Supply Pod' },
  { id: 'q4', type: 'kill', target: 'lordakia',    goal: 5, reward: { credits: 14000,  uridium: 120,  xp: 1500 },  titleEn: 'Sector Patrol: Eliminate 5 Lanternjaw',   titleIt: 'Pattuglia: Elimina 5 Lanternjaw' },
  { id: 'q5', type: 'kill', target: 'saimon',      goal: 5, reward: { credits: 28000,  uridium: 220,  xp: 3200 },  titleEn: 'Crossroads Sweep: Destroy 5 Glassray',    titleIt: 'Crocevia: Distruggi 5 Glassray' },
  { id: 'q6', type: 'gate', target: null,          goal: 1, reward: { credits: 80000,  uridium: 600,  xp: 9000 },  titleEn: 'Conquer Spark Crucible',             titleIt: 'Completa il Spark Crucible' },
  { id: 'q7', type: 'kill', target: 'cubikon',     goal: 1, reward: { credits: 150000, uridium: 1000, xp: 18000 }, titleEn: 'Hive Breaker: Destroy 1 Brood Spire',       titleIt: 'Cacciatore di Brood Spire: Distruggi 1 Brood Spire' },
];

export const RANKS = [
  { honor: 0,      en: 'Space Pilot',     it: 'Pilota Spaziale' },
  { honor: 500,    en: 'Chief Pilot',     it: 'Capo Pilota' },
  { honor: 2500,   en: 'Lieutenant',      it: 'Tenente' },
  { honor: 10000,  en: 'Captain',         it: 'Capitano' },
  { honor: 35000,  en: 'Major',           it: 'Maggiore' },
  { honor: 100000, en: 'Colonel',         it: 'Colonnello' },
  { honor: 250000, en: 'General',         it: 'Generale' },
];

export const GATE_WAVES = [
  { wave: 1, spawns: [{ type: 'streuner', count: 5 }, { type: 'lordakia', count: 3 }] },
  { wave: 2, spawns: [{ type: 'saimon', count: 5 }, { type: 'mordon', count: 3 }] },
  { wave: 3, spawns: [{ type: 'devolarium', count: 4 }, { type: 'kristallin', count: 3 }] },
  { wave: 4, spawns: [{ type: 'sibelon', count: 3 }, { type: 'kristallon', count: 2 }] },
  { wave: 5, spawns: [{ type: 'singularitas', count: 1 }, { type: 'kristallin', count: 2 }] },
];

export const GATE_WAVE_SETS = {
  classic: GATE_WAVES,
  pirate: [
    { wave: 1, spawns: [{ type: 'interceptor', count: 6 }] },
    { wave: 2, spawns: [{ type: 'barracuda', count: 5 }, { type: 'interceptor', count: 3 }] },
    { wave: 3, spawns: [{ type: 'saboteur', count: 4 }, { type: 'barracuda', count: 3 }] },
    { wave: 4, spawns: [{ type: 'annihilator', count: 3 }, { type: 'saboteur', count: 2 }] },
    { wave: 5, spawns: [{ type: 'battleray', count: 1 }, { type: 'annihilator', count: 2 }] },
  ],
  kronos: [
    { wave: 1, spawns: [{ type: 'devolarium', count: 4 }, { type: 'saboteur', count: 3 }] },
    { wave: 2, spawns: [{ type: 'kristallon', count: 3 }, { type: 'annihilator', count: 2 }] },
    { wave: 3, spawns: [{ type: 'cubikon', count: 1 }, { type: 'protegit', count: 5 }] },
    { wave: 4, spawns: [{ type: 'battleray', count: 1 }, { type: 'singularitas', count: 1 }] },
    { wave: 5, spawns: [{ type: 'kristallin', count: 2 }], spawnLeviathan: true },
  ],
};

export const UPGRADE_COSTS = {
  hull:   { credits: 6000, uridium: 30,  max: 10, bonusPerLvl: 0.08 },
  shield: { credits: 6000, uridium: 30,  max: 10, bonusPerLvl: 0.08 },
  dmg:    { credits: 8000, uridium: 40,  max: 10, bonusPerLvl: 0.06 },
};

export function xpForLevel(level) {
  return Math.floor(400 * Math.pow(level, 1.8));
}

export function rankForHonor(honor) {
  let out = RANKS[0];
  for (const r of RANKS) {
    if (honor >= r.honor) out = r;
  }
  return out;
}
