import type { FactionId } from '../data/factions.ts';
import type { MovementClass, TargetMask, UnitCategory } from '../data/units.ts';
import type { AiDifficulty, WeatherMode } from '../data/campaign-1899.ts';

export type TeamId = 'player' | 'enemy';

export type MutatorId = 'none' | 'overdrive' | 'brokenBridges' | 'airArmada';

export interface SimBridge {
  id: 'left' | 'right';
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  destroyed: boolean;
  rebuildTimer: number;
}

export interface SimEntity {
  uid: number;
  cardId: string;
  meshKey: string;
  team: TeamId;
  faction: FactionId;
  category: UnitCategory;
  movement: MovementClass;
  targets: TargetMask;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: number; // radians
  hp: number;
  maxHp: number;
  damage: number;
  attackInterval: number;
  attackCooldown: number;
  range: number;
  speed: number;
  splashRadius: number;
  radius: number;
  isTower?: boolean;
  towerRole?: 'bastion_left' | 'bastion_right' | 'citadel';
  special?: string;
  lifeTimer?: number; // for temporary buildings
  stunTimer: number;
  buffTimer: number; // Aegis Overcharge (+30% fire rate & shield)
  slowTimer: number; // Red Weed (-30% speed)
  sprintTimer: number; // Steam Lancers charge buildup
  chargeReady: boolean;
  prismTargetUid: number;
  prismStacks: number;
  harvesterKills: number;
  inRiver: boolean;
  targetUid: number;
}

export interface SimZoneEffect {
  uid: number;
  kind: 'black_smoke' | 'meteor_pod' | 'orbital_pulse';
  team: TeamId;
  x: number;
  y: number;
  radius: number;
  damagePerTick: number;
  timer: number;
  tickTimer: number;
  resolved?: boolean;
}

export interface SimVfxEvent {
  uid: number;
  kind: 'heat_ray' | 'tesla' | 'cannon' | 'smoke_puff' | 'meteor' | 'thunder_child' | 'aegis' | 'bridge_collapse';
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  team: TeamId;
  ttl: number;
}

export type SimCommand =
  | {
      type: 'deploy_card';
      team: TeamId;
      cardId: string;
      x: number;
      y: number;
    }
  | {
      type: 'commander_ability';
      team: TeamId;
      x: number;
      y: number;
    };

export interface SimConfig {
  seed: number;
  mode: 'campaign' | 'skirmish' | 'survival' | 'daily';
  playerFaction: FactionId;
  enemyFaction: FactionId;
  playerDeck: string[];
  enemyDeck: string[];
  aiDifficulty: AiDifficulty;
  weather: WeatherMode;
  mutator?: MutatorId;
  bridgesStartBroken?: boolean;
  doubleOverdrive?: boolean;
}

export interface SimMatchResult {
  winner: TeamId | 'draw';
  playerCrowns: number;
  enemyCrowns: number;
  stars: number;
  durationSec: number;
  unitsDeployed: number;
  mvpCardId: string;
  survivalWave: number;
}
