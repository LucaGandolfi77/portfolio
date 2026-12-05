import type { CardDef } from '../data/cards.ts';
import type { LocationRuleId } from '../data/locations.ts';
import type { Rng } from './rng.ts';

export type PlayerId = 'player' | 'ai';

export interface CardInstance {
  uid: string;
  def: CardDef;
  owner: PlayerId;
  lane: number; // 0, 1, 2
  powerMod: number;
  revealed: boolean;
  turnPlayed: number;
  playOrder: number;
  /** Display-only name for summoned tokens (Storm-Hammer, Shade, Hair-Clone…). */
  displayName?: { en: string; it: string };
}

export interface LaneState {
  index: number;
  locationId: LocationRuleId;
  effectiveLocationId: LocationRuleId;
  revealed: boolean;
  pillarsUsed: boolean;
  firstPlayedThisTurn: Record<PlayerId, boolean>;
  playedThisTurnCount: Record<PlayerId, number>;
  cards: Record<PlayerId, CardInstance[]>;
}

export interface PlayerBattleState {
  id: PlayerId;
  deck: CardDef[];
  hand: CardDef[];
  energy: number;
  bonusEnergyNextTurn: number;
  nextCardBuff: number;
  sacrificedCount: number;
  movedCount: number;
  hasSurged: boolean;
}

export interface StagedPlay {
  cardId: string;
  lane: number;
}

export type BattlePhase = 'planning' | 'awaiting_surge_response' | 'finished';

export interface BattleResult {
  winner: PlayerId | 'draw';
  retreatedBy?: PlayerId;
  sealsDelta: number; // positive for player win, negative for player loss
  playerLanesWon: number;
  aiLanesWon: number;
  playerTotalPower: number;
  aiTotalPower: number;
}

export interface BattleLogEntry {
  turn: number;
  key: string;
  vars?: Record<string, string | number>;
}

export interface BattleState {
  seed: string | number;
  rng: Rng;
  turn: number; // 1..6
  maxTurns: 6;
  phase: BattlePhase;
  stakes: 1 | 2 | 4 | 8;
  pendingSurgeBy: PlayerId | null;
  initiative: PlayerId;
  nextUid: number;
  nextPlayOrder: number;
  lanes: [LaneState, LaneState, LaneState];
  players: Record<PlayerId, PlayerBattleState>;
  staged: Record<PlayerId, StagedPlay[]>;
  log: BattleLogEntry[];
  result: BattleResult | null;
}
