import { getAircraftPoolByFilter, AIRCRAFT_CATALOG } from '../aircraft/AircraftCatalog';
import {
  AIArchetype,
  AIDifficulty,
  AircraftId,
  EraFilter,
  GameModeId,
  RivalSlotConfig,
  Team
} from '../types/game';

const BLUE_CALLSIGNS = [
  'FALCON-2', 'RAPTOR-3', 'SPECTRE-4', 'VALKYRIE-5',
  'TRIDENT-6', 'PEGASUS-7', 'PALADIN-8', 'AERO-9'
];

const RED_CALLSIGNS = [
  'BANDIT-1', 'COBRA-2', 'HYDRA-3', 'WRAITH-4',
  'BARON-5', 'MANTIS-6', 'TEMPEST-7', 'SHADOW-8',
  'VIPER-9', 'REAPER-10', 'PHANTOM-11', 'KRAKEN-12'
];

const ARCHETYPES: AIArchetype[] = ['aggressor', 'sniper', 'evasive', 'flanker', 'swarm'];

function pickRandom<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

/** Picks a smart tactical personality suited to the rival's aircraft class while preserving variety */
function pickArchetypeForAircraft(aircraftId: AircraftId): AIArchetype {
  const spec = AIRCRAFT_CATALOG[aircraftId];
  const r = Math.random();
  if (spec.era === 'drone') {
    if (aircraftId === 'mq9_reaper') return r < 0.45 ? 'sniper' : r < 0.8 ? 'swarm' : 'evasive';
    return r < 0.4 ? 'swarm' : r < 0.72 ? 'flanker' : 'evasive';
  }
  if (spec.era === 'vintage' && spec.propulsion === 'prop') {
    return r < 0.5 ? 'aggressor' : r < 0.8 ? 'evasive' : 'flanker';
  }
  if (aircraftId === 'mig21_fishbed') {
    return r < 0.45 ? 'aggressor' : r < 0.75 ? 'flanker' : 'sniper';
  }
  if (spec.era === 'special') {
    if (aircraftId === 'zeppelin_dirigible') return r < 0.6 ? 'sniper' : 'evasive';
    if (aircraftId === 'apache_heli') return r < 0.5 ? 'aggressor' : 'flanker';
    return r < 0.5 ? 'sniper' : 'flanker';
  }
  return pickRandom(ARCHETYPES);
}

/** Weighted difficulty picker so each match has a thrilling mix of Rookies, Regulars, Veterans, and Aces */
function pickDifficulty(index: number, total: number, waveNumber = 1): AIDifficulty {
  if (waveNumber >= 4) {
    const r = Math.random();
    return r < 0.45 ? 'ace' : r < 0.85 ? 'veteran' : 'regular';
  }
  if (waveNumber === 3) {
    const r = Math.random();
    return r < 0.25 ? 'ace' : r < 0.7 ? 'veteran' : 'regular';
  }
  if (waveNumber === 2) {
    const r = Math.random();
    return r < 0.35 ? 'veteran' : r < 0.8 ? 'regular' : 'rookie';
  }

  // Standard match: guarantee at least one Ace rival and varied squadron skill tiers
  if (index === 0) return 'ace';
  if (index === total - 1 && total >= 4) return 'rookie';
  const r = Math.random();
  if (r < 0.20) return 'rookie';
  if (r < 0.55) return 'regular';
  if (r < 0.85) return 'veteran';
  return 'ace';
}

export interface GeneratedRoster {
  allies: RivalSlotConfig[];
  enemies: RivalSlotConfig[];
}

/**
 * Dynamically generates every rival & wingman for a match, individually selecting:
 *  - Aircraft (Modern Jets, WWII/Cold War Warbirds, Armed/Stealth Drones)
 *  - AI Difficulty Tier (Rookie / Regular / Veteran / Ace)
 *  - AI Intelligence Archetype (Aggressor / Sniper / Evasive / Flanker / Swarm)
 */
export function generateMatchRoster(
  mode: GameModeId,
  squadSize: 4 | 6 | 8,
  eraFilter: EraFilter,
  waveNumber = 1
): GeneratedRoster {
  const pool = getAircraftPoolByFilter(eraFilter);

  const allies: RivalSlotConfig[] = [];
  const enemies: RivalSlotConfig[] = [];

  if (mode === 'solo_run') {
    // Pure Solo Ring Run scenic tour: zero enemies!
    return { allies, enemies };
  }

  if (mode === 'ace_duel') {
    // Free-For-All Ace Furball: 0 allies, 6..10 distinct rivals!
    const rivalCount = squadSize === 4 ? 6 : squadSize === 6 ? 8 : 10;
    for (let i = 0; i < rivalCount; i++) {
      const aircraftId = pickRandom(pool);
      enemies.push({
        id: `red_${i}`,
        callsign: RED_CALLSIGNS[i % RED_CALLSIGNS.length],
        team: 'red',
        aircraftId,
        difficulty: pickDifficulty(i, rivalCount, 1),
        archetype: pickArchetypeForAircraft(aircraftId),
        isBoss: i === 0
      });
    }
    return { allies, enemies };
  }

  if (mode === 'survival') {
    // 1 trusted wingman + escalating enemy wave!
    const wingAir = pickRandom(pool);
    allies.push({
      id: 'blue_1',
      callsign: 'WINGMAN-2',
      team: 'blue',
      aircraftId: wingAir,
      difficulty: 'veteran',
      archetype: 'flanker'
    });

    const waveEnemyCount = Math.min(10, 3 + waveNumber * 2);
    // Wave era escalation when filter is mixed
    const wavePool: AircraftId[] =
      eraFilter !== 'mixed'
        ? pool
        : waveNumber === 1
          ? ['spitfire_mk9', 'p51_mustang', 'mq9_reaper']
          : waveNumber === 2
            ? ['mig21_fishbed', 'p51_mustang', 'mq9_reaper', 'x47b_ucav']
            : ['f22_raptor', 'eurofighter', 'mig21_fishbed', 'x47b_ucav', 'mq9_reaper'];

    for (let i = 0; i < waveEnemyCount; i++) {
      const aircraftId = pickRandom(wavePool);
      const isBoss = i === 0 && waveNumber >= 2;
      enemies.push({
        id: `wave${waveNumber}_red_${i}`,
        callsign: isBoss ? `ACE BOSS-${waveNumber}` : `${RED_CALLSIGNS[i % RED_CALLSIGNS.length]}`,
        team: 'red',
        aircraftId,
        difficulty: isBoss ? 'ace' : pickDifficulty(i, waveEnemyCount, waveNumber),
        archetype: pickArchetypeForAircraft(aircraftId),
        isBoss
      });
    }
    return { allies, enemies };
  }

  // Team Deathmatch / Air Superiority (4v4, 6v6, or 8v8)
  const allyCount = squadSize - 1;
  const enemyCount = squadSize;

  for (let i = 0; i < allyCount; i++) {
    const aircraftId = pickRandom(pool);
    allies.push({
      id: `blue_${i + 1}`,
      callsign: BLUE_CALLSIGNS[i % BLUE_CALLSIGNS.length],
      team: 'blue',
      aircraftId,
      difficulty: pickDifficulty(i + 1, allyCount + 1, 1),
      archetype: pickArchetypeForAircraft(aircraftId)
    });
  }

  for (let i = 0; i < enemyCount; i++) {
    const aircraftId = pickRandom(pool);
    enemies.push({
      id: `red_${i}`,
      callsign: RED_CALLSIGNS[i % RED_CALLSIGNS.length],
      team: 'red',
      aircraftId,
      difficulty: pickDifficulty(i, enemyCount, 1),
      archetype: pickArchetypeForAircraft(aircraftId),
      isBoss: i === 0
    });
  }

  return { allies, enemies };
}

export function getDifficultyProfile(difficulty: AIDifficulty): {
  aimJitter: number;
  flareChance: number;
  flareReactionSec: number;
  turnAggression: number;
  missileTriggerMinDist: number;
  hpMultiplier: number;
  usesTerrainMasking: boolean;
  label: string;
} {
  switch (difficulty) {
    case 'rookie':
      return {
        aimJitter: 0.065,
        flareChance: 0.30,
        flareReactionSec: 0.85,
        turnAggression: 0.72,
        missileTriggerMinDist: 360,
        hpMultiplier: 0.85,
        usesTerrainMasking: false,
        label: 'ROOKIE'
      };
    case 'regular':
      return {
        aimJitter: 0.038,
        flareChance: 0.58,
        flareReactionSec: 0.55,
        turnAggression: 0.90,
        missileTriggerMinDist: 280,
        hpMultiplier: 1.0,
        usesTerrainMasking: false,
        label: 'REGULAR'
      };
    case 'veteran':
      return {
        aimJitter: 0.018,
        flareChance: 0.82,
        flareReactionSec: 0.32,
        turnAggression: 1.08,
        missileTriggerMinDist: 220,
        hpMultiplier: 1.12,
        usesTerrainMasking: true,
        label: 'VETERAN'
      };
    case 'ace':
      return {
        aimJitter: 0.006,
        flareChance: 0.94,
        flareReactionSec: 0.18,
        turnAggression: 1.24,
        missileTriggerMinDist: 190,
        hpMultiplier: 1.28,
        usesTerrainMasking: true,
        label: 'ACE'
      };
  }
}

export function getTeamColorHex(team: Team): number {
  return team === 'blue' ? 0x00e5ff : 0xff3b5c;
}
