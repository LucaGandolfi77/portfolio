import type { BattleMove } from '../game/types';

export const MOVES: BattleMove[] = [
  {
    id: 'kick', name: 'SPRING KICK', kind: 'kick', power: 9, targets: 'one',
    description: 'Nib: two timed spring bounces (A, A). Leaves the target STAGGERED for a Tock LINK.',
    cues: [
      { button: 'a', label: 'SPRING!', kind: 'tap', speed: 1.05 },
      { button: 'a', label: 'BOUNCE!', kind: 'tap', speed: 0.92, window: 0.88 }
    ]
  },
  {
    id: 'pull', name: 'MAGNET PULL', kind: 'pull', power: 14,
    description: 'Tock: timed magnetic yank (B). Tears shields, stuns, leaves the target CHARGED for a Nib LINK.',
    cues: [{ button: 'b', label: 'HAMMER!', kind: 'tap', speed: 0.9, window: 0.94 }],
    status: 'stun',
    targets: 'one'
  },
  {
    id: 'ember_kick', name: 'EMBER KICK', kind: 'hand', power: 15, owner: 'nib',
    description: 'Nib: heated spring kick (A). Strong against cold enemies.',
    cues: [{ button: 'a', label: 'CINDER!', kind: 'tap', speed: 1.0 }],
    targets: 'one'
  },
  {
    id: 'static_pull', name: 'STATIC PULL', kind: 'hand', power: 15, owner: 'tock',
    description: 'Tock: charged magnet snap (A). Shocks; strong against flying enemies.',
    cues: [{ button: 'a', label: 'ZAP!', kind: 'tap', speed: 1.0 }],
    status: 'shock',
    targets: 'one'
  },
  {
    id: 'cog_combo', name: 'COG COMBO', kind: 'twin', power: 28, bp: 3,
    description: 'Twin Art: Nib kicks (A), Tock pulls (B). 3 LINK.',
    targets: 'one',
    cues: [
      { button: 'a', label: 'SPRING!', kind: 'tap', speed: 1.05 },
      { button: 'b', label: 'CLANG!', kind: 'tap', speed: 1.0 }
    ],
    ranks: [
      {
        bp: 4, power: 36,
        cues: [
          { button: 'a', label: 'SPRING!', kind: 'tap', speed: 1.06 },
          { button: 'b', label: 'CLANG!', kind: 'tap', speed: 1.0 },
          { button: 'a', label: 'BONK!', kind: 'tap', speed: 0.94, window: 0.92 }
        ]
      },
      {
        bp: 6, power: 45,
        cues: [
          { button: 'a', label: 'SPRING!', kind: 'tap', speed: 1.08 },
          { button: 'b', label: 'CLANG!', kind: 'tap', speed: 1.02 },
          { button: 'a', label: 'BONK!', kind: 'tap', speed: 0.96, window: 0.94 },
          { button: 'b', label: 'CLASH!', kind: 'tap', speed: 0.9, window: 0.9 }
        ]
      }
    ]
  },
  {
    id: 'gearstorm', name: 'GEARSTORM', kind: 'twin', power: 36, bp: 5,
    description: 'Twin Art: three-beat gear spin (A, B, A) that hits every enemy. 5 LINK.',
    targets: 'all',
    cues: [
      { button: 'a', label: 'WIND UP!', kind: 'tap', speed: 1.0 },
      { button: 'b', label: 'SPIN!', kind: 'tap', speed: 0.95 },
      { button: 'a', label: 'LAUNCH!', kind: 'tap', speed: 0.9, window: 0.9 }
    ],
    ranks: [
      {
        bp: 7, power: 44,
        cues: [
          { button: 'a', label: 'WIND UP!', kind: 'tap', speed: 1.02 },
          { button: 'b', label: 'SPIN!', kind: 'tap', speed: 0.97 },
          { button: 'a', label: 'LAUNCH!', kind: 'tap', speed: 0.92, window: 0.92 },
          { button: 'b', label: 'REV!', kind: 'tap', speed: 0.88, window: 0.9 }
        ]
      },
      {
        bp: 9, power: 54,
        cues: [
          { button: 'a', label: 'WIND UP!', kind: 'tap', speed: 1.04 },
          { button: 'b', label: 'SPIN!', kind: 'tap', speed: 0.99 },
          { button: 'a', label: 'LAUNCH!', kind: 'tap', speed: 0.94, window: 0.94 },
          { button: 'b', label: 'REV!', kind: 'tap', speed: 0.9, window: 0.92 },
          { button: 'a', label: 'BOOST!', kind: 'tap', speed: 0.86, window: 0.9 }
        ]
      }
    ]
  },
  {
    id: 'clockstar_rush', name: 'CLOCKSTAR RUSH', kind: 'twin', power: 50, bp: 8,
    description: 'Final Twin Art: chain A, B, B then hold-release A to drop the clockstar on all foes. 8 LINK.',
    targets: 'all',
    cues: [
      { button: 'a', label: 'SPRING!', kind: 'tap', speed: 1.05 },
      { button: 'b', label: 'CLANG!', kind: 'tap', speed: 1.0 },
      { button: 'b', label: 'SMASH!', kind: 'tap', speed: 0.94 },
      { button: 'a', label: 'CLOCKSTAR!', kind: 'hold', speed: 0.82, window: 1.15 }
    ],
    ranks: [
      {
        bp: 9, power: 58,
        cues: [
          { button: 'a', label: 'SPRING!', kind: 'tap', speed: 1.06 },
          { button: 'b', label: 'CLANG!', kind: 'tap', speed: 1.02 },
          { button: 'b', label: 'SMASH!', kind: 'tap', speed: 0.96 },
          { button: 'a', label: 'SPIN!', kind: 'tap', speed: 0.92, window: 0.94 },
          { button: 'a', label: 'CLOCKSTAR!', kind: 'hold', speed: 0.86, window: 1.15 }
        ]
      },
      {
        bp: 10, power: 68,
        cues: [
          { button: 'a', label: 'SPRING!', kind: 'tap', speed: 1.08 },
          { button: 'b', label: 'CLANG!', kind: 'tap', speed: 1.04 },
          { button: 'b', label: 'SMASH!', kind: 'tap', speed: 0.98 },
          { button: 'a', label: 'SPIN!', kind: 'tap', speed: 0.94, window: 0.95 },
          { button: 'b', label: 'CRASH!', kind: 'tap', speed: 0.9, window: 0.92 },
          { button: 'a', label: 'CLOCKSTAR!', kind: 'hold', speed: 0.88, window: 1.15 }
        ]
      }
    ]
  },
  {
    id: 'spring_storm', name: 'SPRING STORM', kind: 'power', power: 20, bp: 3, unlockLevel: 5,
    description: 'Three springy bounces (A, A, A). 3 LINK.',
    cues: [
      { button: 'a', label: 'BOING!', kind: 'tap', speed: 1.05 },
      { button: 'a', label: 'BOING!', kind: 'tap', speed: 0.97 },
      { button: 'a', label: 'BOUNCE!', kind: 'tap', speed: 0.9, window: 0.9 }
    ],
    status: 'stun',
    targets: 'one'
  },
  {
    id: 'anvil_drop', name: 'ANVIL DROP', kind: 'power', power: 26, bp: 2, unlockLevel: 2,
    description: 'Leap (A) then hold-release a magnet slam (B) to quake every enemy and stun them. 2 LINK.',
    targets: 'all',
    cues: [
      { button: 'a', label: 'LEAP!', kind: 'tap', speed: 1.1 },
      { button: 'b', label: 'SLAM!', kind: 'hold', speed: 0.85, window: 1.12 }
    ],
    status: 'stun'
  },
  {
    id: 'forge_rush', name: 'FORGE RUSH', kind: 'power', power: 26, bp: 3, unlockLevel: 3, owner: 'nib',
    description: 'Nib\'s three-gate forge dash (A, A, A) that burns the target. 3 LINK.',
    cues: [
      { button: 'a', label: 'DASH!', kind: 'tap', speed: 1.08 },
      { button: 'a', label: 'STOKE!', kind: 'tap', speed: 0.98 },
      { button: 'a', label: 'BURST!', kind: 'tap', speed: 0.9 }
    ],
    status: 'burn',
    targets: 'one'
  },
  {
    id: 'arc_tether', name: 'ARC TETHER', kind: 'power', power: 26, bp: 3, unlockLevel: 3, owner: 'tock',
    description: 'Tock charges (hold B), then releases an arc that shocks every enemy. 3 LINK.',
    targets: 'all',
    cues: [{ button: 'b', label: 'CHARGE!', kind: 'hold', speed: 0.9, window: 1.15 }],
    status: 'shock'
  },
  {
    id: 'link_guard', name: 'LINK GUARD', kind: 'power', power: 0, bp: 4, unlockLevel: 4,
    description: 'Timed guard (B): perfect timing counters the next enemy attack for free. 4 LINK.',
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
  return MOVES.filter((m) => m.kind === 'twin' && (m.id === 'cog_combo' || (m.id === 'gearstorm' && level >= 3) || (m.id === 'clockstar_rush' && level >= 5)));
}

/** Rank I (0 uses), Rank II (2+ uses), Rank III (5+ uses) for Twin Arts. */
export function twinRankForUses(uses: number): 1 | 2 | 3 {
  if (uses >= 5) return 3;
  if (uses >= 2) return 2;
  return 1;
}

export const RANK_LABEL: Record<number, string> = { 1: 'I', 2: 'II', 3: 'III' };

/** Returns a copy of a Twin Art at the requested rank (1 = base, 2 = HARD, 3 = SUPER). */
export function moveAtRank(move: BattleMove, rank: 1 | 2 | 3): BattleMove {
  if (rank === 1 || !move.ranks?.length) return move;
  const picked = move.ranks[Math.min(rank - 2, move.ranks.length - 1)];
  return { ...move, bp: picked.bp, power: picked.power, cues: picked.cues };
}

export function powerMovesForLevel(level: number): BattleMove[] {
  return MOVES.filter((m) => m.kind === 'power' && (m.unlockLevel ?? 99) <= level);
}
