import type { BattleMove } from '../game/types';

export const MOVES: BattleMove[] = [
  {
    id: 'jump', name: 'JUMP', kind: 'jump', power: 9, targets: 'one',
    description: 'Two timed bounces (A). A perfect double bounce packs a punch.',
    cues: [
      { button: 'a', label: 'SPRING!', kind: 'tap', speed: 1.05 },
      { button: 'a', label: 'BOUNCE!', kind: 'tap', speed: 0.92, window: 0.88 }
    ]
  },
  {
    id: 'hammer', name: 'HAMMER', kind: 'hammer', power: 14,
    description: 'Heavy timed swing (B). Perfect hits crack armour and stun.',
    cues: [{ button: 'b', label: 'HAMMER!', kind: 'tap', speed: 0.9, window: 0.94 }],
    status: 'stun',
    targets: 'one'
  },
  {
    id: 'hand_fire', name: 'CINDER HAND', kind: 'hand', power: 15, owner: 'nib',
    description: 'Nib\'s forge-palm (A). Strong against cold enemies.',
    cues: [{ button: 'a', label: 'CINDER!', kind: 'tap', speed: 1.0 }],
    targets: 'one'
  },
  {
    id: 'hand_thunder', name: 'ARC HAND', kind: 'hand', power: 15, owner: 'tock',
    description: 'Tock\'s spark-palm (A). Strong against flying enemies.',
    cues: [{ button: 'a', label: 'ZAP!', kind: 'tap', speed: 1.0 }],
    status: 'shock',
    targets: 'one'
  },
  {
    id: 'bros_blitz', name: 'COG COMBO', kind: 'bros', power: 28, bp: 3,
    description: 'Twin Art: Nib springs (A), Tock swings (B). 3 BP.',
    targets: 'one',
    cues: [
      { button: 'a', label: 'SPRING!', kind: 'tap', speed: 1.05 },
      { button: 'b', label: 'CLANG!', kind: 'tap', speed: 1.0 }
    ]
  },
  {
    id: 'twin_cyclone', name: 'GEARSTORM', kind: 'bros', power: 36, bp: 5,
    description: 'Twin Art: three-beat gear spin (A, B, A) that hits every enemy. 5 BP.',
    targets: 'all',
    cues: [
      { button: 'a', label: 'WIND UP!', kind: 'tap', speed: 1.0 },
      { button: 'b', label: 'SPIN!', kind: 'tap', speed: 0.95 },
      { button: 'a', label: 'LAUNCH!', kind: 'tap', speed: 0.9, window: 0.9 }
    ]
  },
  {
    id: 'star_combo', name: 'CLOCKSTAR RUSH', kind: 'bros', power: 50, bp: 8,
    description: 'Final Twin Art: chain A, B, B then hold-release A to drop the clockstar on all foes. 8 BP.',
    targets: 'all',
    cues: [
      { button: 'a', label: 'SPRING!', kind: 'tap', speed: 1.05 },
      { button: 'b', label: 'CLANG!', kind: 'tap', speed: 1.0 },
      { button: 'b', label: 'SMASH!', kind: 'tap', speed: 0.94 },
      { button: 'a', label: 'CLOCKSTAR!', kind: 'hold', speed: 0.82, window: 1.15 }
    ]
  },
  {
    id: 'spin_jump', name: 'SPRING STORM', kind: 'power', power: 20, bp: 3, unlockLevel: 5,
    description: 'Three springy bounces (A, A, A). 3 BP.',
    cues: [
      { button: 'a', label: 'BOING!', kind: 'tap', speed: 1.05 },
      { button: 'a', label: 'BOING!', kind: 'tap', speed: 0.97 },
      { button: 'a', label: 'BOUNCE!', kind: 'tap', speed: 0.9, window: 0.9 }
    ],
    status: 'stun',
    targets: 'one'
  },
  {
    id: 'ultra_hammer', name: 'ANVIL DROP', kind: 'power', power: 26, bp: 2, unlockLevel: 2,
    description: 'Leap (A) then hold-release the hammer (B) to quake every enemy and stun them. 2 BP.',
    targets: 'all',
    cues: [
      { button: 'a', label: 'LEAP!', kind: 'tap', speed: 1.1 },
      { button: 'b', label: 'SLAM!', kind: 'hold', speed: 0.85, window: 1.12 }
    ],
    status: 'stun'
  },
  {
    id: 'firestorm', name: 'FORGE RUSH', kind: 'power', power: 26, bp: 3, unlockLevel: 3, owner: 'nib',
    description: 'Nib\'s three-gate forge dash (A, A, A) that burns the target. 3 BP.',
    cues: [
      { button: 'a', label: 'DASH!', kind: 'tap', speed: 1.08 },
      { button: 'a', label: 'STOKE!', kind: 'tap', speed: 0.98 },
      { button: 'a', label: 'BURST!', kind: 'tap', speed: 0.9 }
    ],
    status: 'burn',
    targets: 'one'
  },
  {
    id: 'thunderbolt', name: 'ARC TETHER', kind: 'power', power: 26, bp: 3, unlockLevel: 3, owner: 'tock',
    description: 'Tock charges (hold B), then releases an arc that shocks every enemy. 3 BP.',
    targets: 'all',
    cues: [{ button: 'b', label: 'CHARGE!', kind: 'hold', speed: 0.9, window: 1.15 }],
    status: 'shock'
  },
  {
    id: 'bro_shield', name: 'LINK GUARD', kind: 'power', power: 0, bp: 4, unlockLevel: 4,
    description: 'Timed guard (B): perfect timing counters the next enemy attack for free. 4 BP.',
    cues: [{ button: 'b', label: 'GUARD!', kind: 'tap', speed: 0.9 }],
    targets: 'one'
  },
  {
    id: 'spark_burst', name: 'SPARK BURST', kind: 'spark', power: 46, bp: 0, sparkCost: 100,
    description: 'Spend a full Spark meter: A, B, B, then hold-release A to blast all enemies.',
    targets: 'all',
    cues: [
      { button: 'a', label: 'SPARK!', kind: 'tap', speed: 1.1 },
      { button: 'b', label: 'SPARK!', kind: 'tap', speed: 1.04 },
      { button: 'b', label: 'SPARK!', kind: 'tap', speed: 0.98 },
      { button: 'a', label: 'OVERLOAD!', kind: 'hold', speed: 0.82, window: 1.2 }
    ]
  }
];

export const MOVE_BY_ID = Object.fromEntries(MOVES.map((m) => [m.id, m])) as Record<string, BattleMove>;

export function unlockedBros(level: number): BattleMove[] {
  return MOVES.filter((m) => m.kind === 'bros' && (m.id === 'bros_blitz' || (m.id === 'twin_cyclone' && level >= 3) || (m.id === 'star_combo' && level >= 5)));
}

export function powerMovesForLevel(level: number): BattleMove[] {
  return MOVES.filter((m) => m.kind === 'power' && (m.unlockLevel ?? 99) <= level);
}
