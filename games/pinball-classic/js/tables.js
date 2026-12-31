/* Pinball Classic 3D — table layouts, rules metadata and missions */

export const TABLE_W = 100;
export const TABLE_H = 166.67;
export const BALL_R = 2.2;

export const SLINGSHOTS = Object.freeze([
  { id: 'slingL', x: 22, y: 118, r: 4.8, points: 75, color: '#ffd166' },
  { id: 'slingR', x: 78, y: 118, r: 4.8, points: 75, color: '#ffd166' }
]);

export const TABLES = Object.freeze([
  {
    id: 'orbital',
    name: 'Orbital Cadet',
    nameIt: 'Orbital Cadet',
    taglineKey: 'tableOrbitalTag',
    accent: '#6ee7ff',
    accent2: '#ff7d92',
    model: 'models/orbital.glb',
    preview: 'assets/orbital.webp',
    difficulty: 1,
    bpm: 108,
    specialKey: 'moveOverdrive',
    specialDescKey: 'moveOverdriveDesc',
    layout: {
      bumpers: [
        { id: 'b0', x: 30, y: 58, r: 6.2, points: 150 },
        { id: 'b1', x: 58, y: 52, r: 6.2, points: 150 },
        { id: 'b2', x: 44, y: 38, r: 6.2, points: 250 }
      ],
      targets: [
        { id: 't0', x: 18, y: 88, r: 4.4, points: 100, label: 'ORBIT' },
        { id: 't1', x: 74, y: 96, r: 4.4, points: 100, label: 'WARP' }
      ],
      sensors: [
        { id: 'laneC', kind: 'lane', x: 30, y: 25, r: 4.5, label: 'C' },
        { id: 'laneD', kind: 'lane', x: 50, y: 17, r: 4.5, label: 'D' },
        { id: 'laneT', kind: 'lane', x: 70, y: 25, r: 4.5, label: 'T' },
        { id: 'orbitL', kind: 'orbit', x: 12, y: 42, r: 5.5 },
        { id: 'orbitR', kind: 'orbit', x: 82, y: 42, r: 5.5 },
        { id: 'spinner', kind: 'spinner', x: 50, y: 86, r: 5.2 },
        { id: 'saucer', kind: 'saucer', x: 50, y: 112, r: 5.4, captures: true },
        { id: 'skill', kind: 'skill', x: 12, y: 30, r: 6.0 },
        { id: 'kickback', kind: 'kickback', x: 10, y: 130, r: 5.2 },
        { id: 'outlaneL', kind: 'outlane', x: 6, y: 146, r: 4.2 },
        { id: 'outlaneR', kind: 'outlane', x: 86, y: 146, r: 4.2 }
      ]
    },
    missions: [
      { id: 'orbital-cdt', type: 'lanes', target: 1, points: 5000, key: 'missionOrbital1' },
      { id: 'orbital-orbits', type: 'orbits', target: 3, points: 7500, key: 'missionOrbital2' },
      { id: 'orbital-multiball', type: 'multiball', target: 1, points: 12000, key: 'missionOrbital3' }
    ]
  },
  {
    id: 'clockwork',
    name: 'Clockwork Alchemist',
    nameIt: 'Clockwork Alchemist',
    taglineKey: 'tableClockworkTag',
    accent: '#ffd166',
    accent2: '#b886ff',
    model: 'models/clockwork.glb',
    preview: 'assets/clockwork.webp',
    difficulty: 2,
    bpm: 96,
    specialKey: 'moveTimeDilation',
    specialDescKey: 'moveTimeDilationDesc',
    layout: {
      bumpers: [
        { id: 'b0', x: 28, y: 56, r: 6.4, points: 180 },
        { id: 'b1', x: 62, y: 48, r: 6.4, points: 180 },
        { id: 'b2', x: 46, y: 34, r: 6.4, points: 300 }
      ],
      targets: [
        { id: 'ignis', x: 22, y: 92, r: 4.4, points: 200, label: 'IGNIS' },
        { id: 'aqua', x: 42, y: 88, r: 4.4, points: 200, label: 'AQUA' },
        { id: 'aer', x: 62, y: 92, r: 4.4, points: 200, label: 'AER' }
      ],
      sensors: [
        { id: 'gearSeq', kind: 'gear', x: 50, y: 58, r: 5.2 },
        { id: 'spinner', kind: 'spinner', x: 50, y: 76, r: 5.4 },
        { id: 'bell', kind: 'saucer', x: 76, y: 68, r: 5.4, captures: true },
        { id: 'divert', kind: 'diverter', x: 78, y: 46, r: 5.4 },
        { id: 'skill', kind: 'skill', x: 12, y: 30, r: 6.0 },
        { id: 'kickback', kind: 'kickback', x: 84, y: 130, r: 5.2 },
        { id: 'outlaneL', kind: 'outlane', x: 10, y: 146, r: 4.2 },
        { id: 'outlaneR', kind: 'outlane', x: 82, y: 146, r: 4.2 }
      ]
    },
    missions: [
      { id: 'clockwork-gears', type: 'gears', target: 3, points: 6000, key: 'missionClockwork1' },
      { id: 'clockwork-transmute', type: 'transmutations', target: 1, points: 9000, key: 'missionClockwork2' },
      { id: 'clockwork-bell', type: 'bells', target: 2, points: 12000, key: 'missionClockwork3' }
    ]
  },
  {
    id: 'abyssal',
    name: 'Abyssal Pearl',
    nameIt: 'Abyssal Pearl',
    taglineKey: 'tableAbyssalTag',
    accent: '#62f5b5',
    accent2: '#3aa8ff',
    model: 'models/abyssal.glb',
    preview: 'assets/abyssal.webp',
    difficulty: 2,
    bpm: 88,
    specialKey: 'moveTideSurge',
    specialDescKey: 'moveTideSurgeDesc',
    layout: {
      bumpers: [
        { id: 'b0', x: 26, y: 54, r: 6.2, points: 160 },
        { id: 'b1', x: 52, y: 44, r: 6.2, points: 160 },
        { id: 'b2', x: 74, y: 56, r: 6.2, points: 160 }
      ],
      targets: [
        { id: 'pearl0', x: 22, y: 88, r: 4.3, points: 220, label: 'PEARL' },
        { id: 'pearl1', x: 38, y: 82, r: 4.3, points: 220, label: 'PEARL' },
        { id: 'pearl2', x: 56, y: 82, r: 4.3, points: 220, label: 'PEARL' },
        { id: 'pearl3', x: 72, y: 88, r: 4.3, points: 220, label: 'PEARL' }
      ],
      sensors: [
        { id: 'tideL', kind: 'tide', x: 30, y: 24, r: 4.5 },
        { id: 'tideR', kind: 'tide', x: 70, y: 24, r: 4.5 },
        { id: 'spinner', kind: 'spinner', x: 50, y: 64, r: 5.4 },
        { id: 'clam', kind: 'saucer', x: 50, y: 112, r: 5.4, captures: true },
        { id: 'cannon', kind: 'cannon', x: 78, y: 102, r: 5.4, captures: true },
        { id: 'kraken', kind: 'kraken', x: 83, y: 62, r: 6.0 },
        { id: 'skill', kind: 'skill', x: 12, y: 30, r: 6.0 },
        { id: 'kickback', kind: 'kickback', x: 10, y: 130, r: 5.2 },
        { id: 'outlaneL', kind: 'outlane', x: 6, y: 146, r: 4.2 },
        { id: 'outlaneR', kind: 'outlane', x: 86, y: 146, r: 4.2 }
      ]
    },
    missions: [
      { id: 'abyssal-pearls', type: 'pearlBanks', target: 1, points: 6000, key: 'missionAbyssal1' },
      { id: 'abyssal-cannon', type: 'cannonShots', target: 2, points: 9000, key: 'missionAbyssal2' },
      { id: 'abyssal-kraken', type: 'krakenMultiballs', target: 1, points: 14000, key: 'missionAbyssal3' }
    ]
  },
  {
    id: 'vinyl',
    name: 'Vinyl Rush',
    nameIt: 'Vinyl Rush',
    taglineKey: 'tableVinylTag',
    accent: '#ff8fc4',
    accent2: '#ffd166',
    model: 'models/vinyl.glb',
    preview: 'assets/vinyl.webp',
    difficulty: 3,
    bpm: 124,
    specialKey: 'moveScratchBurst',
    specialDescKey: 'moveScratchBurstDesc',
    layout: {
      bumpers: [
        { id: 'b0', x: 26, y: 54, r: 6.2, points: 170 },
        { id: 'b1', x: 52, y: 44, r: 6.2, points: 170 },
        { id: 'b2', x: 74, y: 54, r: 6.2, points: 170 }
      ],
      targets: [
        { id: 'trackA', x: 20, y: 86, r: 4.3, points: 250, label: 'A' },
        { id: 'trackB', x: 38, y: 80, r: 4.3, points: 250, label: 'B' },
        { id: 'trackC', x: 58, y: 80, r: 4.3, points: 250, label: 'C' },
        { id: 'trackD', x: 76, y: 86, r: 4.3, points: 250, label: 'D' }
      ],
      sensors: [
        { id: 'vinyl', kind: 'spinner', x: 50, y: 62, r: 5.8 },
        { id: 'jukebox', kind: 'saucer', x: 50, y: 112, r: 5.4, captures: true },
        { id: 'skill', kind: 'skill', x: 12, y: 30, r: 6.0 },
        { id: 'kickback', kind: 'kickback', x: 10, y: 130, r: 5.2 },
        { id: 'outlaneL', kind: 'outlane', x: 6, y: 146, r: 4.2 },
        { id: 'outlaneR', kind: 'outlane', x: 86, y: 146, r: 4.2 }
      ]
    },
    missions: [
      { id: 'vinyl-beats', type: 'beatHits', target: 6, points: 6000, key: 'missionVinyl1' },
      { id: 'vinyl-tracks', type: 'tracks', target: 4, points: 9000, key: 'missionVinyl2' },
      { id: 'vinyl-bass', type: 'bassDrops', target: 1, points: 15000, key: 'missionVinyl3' }
    ]
  }
]);

export function getTable(id) {
  return TABLES.find((table) => table.id === id) || TABLES[0];
}

export function tableLayout(table) {
  const base = {
    slings: [...SLINGSHOTS],
    bumpers: table.layout.bumpers,
    targets: table.layout.targets,
    sensors: table.layout.sensors
  };
  return base;
}
