export const POWERUP_TYPES = [
  {
    id: 'frenzy',
    icon: '🔥',
    color: 0xff3b6b,
    hex: '#ff3b6b',
    duration: 10,
    name: { en: 'Bio-Frenzy', it: 'Bio-Frenesia' },
    desc: { en: '2x Tentacle DPS & +35% Speed', it: '2x Danno Tentacoli & +35% Velocità' }
  },
  {
    id: 'shield',
    icon: '🛡️',
    color: 0x00e5ff,
    hex: '#00e5ff',
    duration: 12,
    name: { en: 'Chitin Shield', it: 'Scudo Chitina' },
    desc: { en: 'Blocks 75% incoming damage', it: 'Blocca il 75% dei danni' }
  },
  {
    id: 'magnet',
    icon: '🧲',
    color: 0xc084fc,
    hex: '#c084fc',
    duration: 12,
    name: { en: 'Void Magnet', it: 'Magnete Vuoto' },
    desc: { en: '+4m Hunt Radius & Vacuum Pickups', it: '+4m Raggio & Risucchio Risorse' }
  },
  {
    id: 'double',
    icon: '💎',
    color: 0xf59e0b,
    hex: '#f59e0b',
    duration: 14,
    name: { en: '2x Biomass', it: '2x Biomassa' },
    desc: { en: 'Double Meat & DNA from kills', it: 'Carne e DNA raddoppiati' }
  }
];

export const CAMPAIGN_CHAPTERS = [
  {
    id: 1,
    unlockLevel: 1,
    floorColor: 0x0b1222,
    gridColor: 0x16324f,
    accentColor: 0x00e5ff,
    name: { en: 'Ch.1: Orbital Station Alpha', it: 'Cap.1: Stazione Orbitale Alpha' },
    subtitle: { en: 'Cargo Bay · Bio-Reactor · Command Deck', it: 'Baia Carico · Bio-Reattore · Ponte Comando' },
    bossKind: 'BossMech',
    bossName: { en: 'COMMANDER VANCE — EXO-MECH', it: 'COMANDANTE VANCE — EXO-MECH' },
    rewardMeat: 300,
    rewardDna: 60,
    rewardEp: 2,
    bounds: { minX: -22, maxX: 104, minZ: -22, maxZ: 22 },
    sectors: [
      { id: 1, minX: -22, maxX: 24, unlockLevel: 1, name: { en: 'Cargo Bay', it: 'Baia Carico' } },
      { id: 2, minX: 24,  maxX: 64, unlockLevel: 2, name: { en: 'Bio-Reactor', it: 'Bio-Reattore' } },
      { id: 3, minX: 64,  maxX: 104, unlockLevel: 4, name: { en: 'Command Deck', it: 'Ponte Comando' } }
    ],
    gates: [
      { id: 'gate2', x: 24, unlockLevel: 2, label: 'LVL 2' },
      { id: 'gate3', x: 64, unlockLevel: 4, label: 'LVL 4' }
    ],
    obstacles: [
      { type: 'Crate', x: -10, z: -8, hx: 0.9, hz: 0.9 },
      { type: 'Crate', x: -10, z: -6.2, hx: 0.9, hz: 0.9 },
      { type: 'Crate', x: 9, z: 9, hx: 0.9, hz: 0.9 },
      { type: 'Crate', x: 10.8, z: 9, hx: 0.9, hz: 0.9 },
      { type: 'Pillar', x: -12, z: 10, hx: 0.75, hz: 0.75 },
      { type: 'Pillar', x: 12, z: -10, hx: 0.75, hz: 0.75 },
      { type: 'Pillar', x: 24, z: -14, hx: 1.0, hz: 8.0 },
      { type: 'Pillar', x: 24, z: 14, hx: 1.0, hz: 8.0 },
      { type: 'CryoTube', x: 36, z: -9, hx: 0.7, hz: 0.7 },
      { type: 'CryoTube', x: 36, z: 9, hx: 0.7, hz: 0.7 },
      { type: 'CryoTube', x: 50, z: -9, hx: 0.7, hz: 0.7 },
      { type: 'CryoTube', x: 50, z: 9, hx: 0.7, hz: 0.7 },
      { type: 'Crate', x: 43, z: 0, hx: 0.9, hz: 0.9 },
      { type: 'Pillar', x: 64, z: -14, hx: 1.0, hz: 8.0 },
      { type: 'Pillar', x: 64, z: 14, hx: 1.0, hz: 8.0 },
      { type: 'Pillar', x: 76, z: -10, hx: 0.8, hz: 0.8 },
      { type: 'Pillar', x: 76, z: 10, hx: 0.8, hz: 0.8 },
      { type: 'Crate', x: 84, z: -12, hx: 0.9, hz: 0.9 },
      { type: 'Crate', x: 84, z: 12, hx: 0.9, hz: 0.9 }
    ],
    spawns: [
      { kind: 'Scientist', sector: 1, count: 8, minX: -19, maxX: 20, minZ: -18, maxZ: 18 },
      { kind: 'Guard',     sector: 1, count: 2, minX: 10,  maxX: 21, minZ: -15, maxZ: 15 },
      { kind: 'Hazmat',    sector: 2, count: 6, minX: 27,  maxX: 60, minZ: -18, maxZ: 18 },
      { kind: 'Guard',     sector: 2, count: 4, minX: 30,  maxX: 60, minZ: -16, maxZ: 16 },
      { kind: 'EliteSniper', sector: 3, count: 4, minX: 68, maxX: 98, minZ: -17, maxZ: 17 },
      { kind: 'BossMech',    sector: 3, count: 1, minX: 92, maxX: 92, minZ: 0,   maxZ: 0 }
    ]
  },
  {
    id: 2,
    unlockLevel: 4,
    floorColor: 0x0b1824,
    gridColor: 0x184e68,
    accentColor: 0x38bdf8,
    name: { en: 'Ch.2: Cryo-Mining Colony', it: 'Cap.2: Colonia Mineraria Cryo' },
    subtitle: { en: 'Frozen Vaults · Thermal Core · Drill Rig', it: 'Caveau Ghiacciati · Nucleo Termico · Trivella' },
    bossKind: 'CryoWarden',
    bossName: { en: 'WARDEN KRYOS — CRYO JUGGERNAUT', it: 'GUARDIANO KRYOS — JUGGERNAUT CRYO' },
    rewardMeat: 750,
    rewardDna: 140,
    rewardEp: 3,
    bounds: { minX: -22, maxX: 112, minZ: -24, maxZ: 24 },
    sectors: [
      { id: 1, minX: -22, maxX: 28, unlockLevel: 1, name: { en: 'Frozen Airlock', it: 'Chiusa Ghiacciata' } },
      { id: 2, minX: 28,  maxX: 70, unlockLevel: 5, name: { en: 'Cryo Vaults', it: 'Caveau Cryo' } },
      { id: 3, minX: 70,  maxX: 112, unlockLevel: 6, name: { en: 'Thermal Core', it: 'Nucleo Termico' } }
    ],
    gates: [
      { id: 'c2g2', x: 28, unlockLevel: 5, label: 'LVL 5' },
      { id: 'c2g3', x: 70, unlockLevel: 6, label: 'LVL 6' }
    ],
    obstacles: [
      { type: 'CryoTube', x: -11, z: -9, hx: 0.7, hz: 0.7 },
      { type: 'CryoTube', x: -11, z: 9, hx: 0.7, hz: 0.7 },
      { type: 'Crate', x: 12, z: -7, hx: 0.9, hz: 0.9 },
      { type: 'Crate', x: 12, z: 7, hx: 0.9, hz: 0.9 },
      { type: 'Pillar', x: 28, z: -15, hx: 1.0, hz: 9.0 },
      { type: 'Pillar', x: 28, z: 15, hx: 1.0, hz: 9.0 },
      { type: 'CryoTube', x: 42, z: -10, hx: 0.7, hz: 0.7 },
      { type: 'CryoTube', x: 42, z: 10, hx: 0.7, hz: 0.7 },
      { type: 'Pillar', x: 56, z: 0, hx: 0.9, hz: 0.9 },
      { type: 'Pillar', x: 70, z: -15, hx: 1.0, hz: 9.0 },
      { type: 'Pillar', x: 70, z: 15, hx: 1.0, hz: 9.0 },
      { type: 'Crate', x: 84, z: -10, hx: 0.9, hz: 0.9 },
      { type: 'Crate', x: 84, z: 10, hx: 0.9, hz: 0.9 }
    ],
    spawns: [
      { kind: 'Hazmat',      sector: 1, count: 7, minX: -18, maxX: 24, minZ: -18, maxZ: 18 },
      { kind: 'Guard',       sector: 1, count: 3, minX: 10,  maxX: 25, minZ: -16, maxZ: 16 },
      { kind: 'EliteSniper', sector: 2, count: 5, minX: 32,  maxX: 66, minZ: -18, maxZ: 18 },
      { kind: 'Hazmat',      sector: 2, count: 5, minX: 32,  maxX: 66, minZ: -18, maxZ: 18 },
      { kind: 'EliteSniper', sector: 3, count: 5, minX: 74,  maxX: 104, minZ: -19, maxZ: 19 },
      { kind: 'CryoWarden',  sector: 3, count: 1, minX: 98,  maxX: 98, minZ: 0,   maxZ: 0 }
    ]
  },
  {
    id: 3,
    unlockLevel: 6,
    floorColor: 0x160b1c,
    gridColor: 0x4b1d52,
    accentColor: 0xc084fc,
    name: { en: 'Ch.3: Xeno-Research Citadel', it: 'Cap.3: Cittadella Xeno-Ricerca' },
    subtitle: { en: 'Containment Wing · Gene Spire · Omega Reactor', it: 'Ala Contenimento · Guglia Genica · Reattore Omega' },
    bossKind: 'OmegaSentinel',
    bossName: { en: 'OMEGA SENTINEL — APEX WALKING FORTRESS', it: 'SENTINELLA OMEGA — FORTEZZA APEX' },
    rewardMeat: 1500,
    rewardDna: 280,
    rewardEp: 4,
    bounds: { minX: -22, maxX: 118, minZ: -24, maxZ: 24 },
    sectors: [
      { id: 1, minX: -22, maxX: 30, unlockLevel: 1, name: { en: 'Containment Wing', it: 'Ala Contenimento' } },
      { id: 2, minX: 30,  maxX: 74, unlockLevel: 7, name: { en: 'Gene Spire', it: 'Guglia Genica' } },
      { id: 3, minX: 74,  maxX: 118, unlockLevel: 8, name: { en: 'Omega Reactor', it: 'Reattore Omega' } }
    ],
    gates: [
      { id: 'c3g2', x: 30, unlockLevel: 7, label: 'LVL 7' },
      { id: 'c3g3', x: 74, unlockLevel: 8, label: 'LVL 8' }
    ],
    obstacles: [
      { type: 'Pillar', x: -10, z: -10, hx: 0.8, hz: 0.8 },
      { type: 'Pillar', x: -10, z: 10, hx: 0.8, hz: 0.8 },
      { type: 'CryoTube', x: 14, z: -8, hx: 0.7, hz: 0.7 },
      { type: 'CryoTube', x: 14, z: 8, hx: 0.7, hz: 0.7 },
      { type: 'Pillar', x: 30, z: -15, hx: 1.0, hz: 9.0 },
      { type: 'Pillar', x: 30, z: 15, hx: 1.0, hz: 9.0 },
      { type: 'Crate', x: 48, z: -10, hx: 0.9, hz: 0.9 },
      { type: 'Crate', x: 48, z: 10, hx: 0.9, hz: 0.9 },
      { type: 'Pillar', x: 74, z: -15, hx: 1.0, hz: 9.0 },
      { type: 'Pillar', x: 74, z: 15, hx: 1.0, hz: 9.0 },
      { type: 'CryoTube', x: 90, z: -12, hx: 0.7, hz: 0.7 },
      { type: 'CryoTube', x: 90, z: 12, hx: 0.7, hz: 0.7 }
    ],
    spawns: [
      { kind: 'Guard',         sector: 1, count: 6, minX: -18, maxX: 26, minZ: -18, maxZ: 18 },
      { kind: 'Hazmat',        sector: 1, count: 5, minX: -18, maxX: 26, minZ: -18, maxZ: 18 },
      { kind: 'EliteSniper',   sector: 2, count: 7, minX: 34,  maxX: 70, minZ: -19, maxZ: 19 },
      { kind: 'CryoWarden',    sector: 2, count: 1, minX: 54,  maxX: 54, minZ: 0,   maxZ: 0 },
      { kind: 'EliteSniper',   sector: 3, count: 6, minX: 78,  maxX: 112, minZ: -19, maxZ: 19 },
      { kind: 'OmegaSentinel', sector: 3, count: 1, minX: 104, maxX: 104, minZ: 0,  maxZ: 0 }
    ]
  }
];
