export type BroId = 'nib' | 'tock';
export type Element = 'fire' | 'thunder' | 'none';
export type MoveKind = 'jump' | 'hammer' | 'hand' | 'bros' | 'power' | 'spark';
export type StatusKind = 'stun' | 'burn' | 'shock' | 'defdown';
export type CueButton = 'a' | 'b';
export type CueKind = 'tap' | 'hold';
export type EnemyTelegraph = 'jump' | 'hammer' | 'blast';
export type DefendResult = 'none' | 'dodge' | 'parry' | 'hit';
/** Accuracy of a single timing press. */
export type CueGrade = 'ok' | 'good' | 'perfect';
/** Accuracy of a resolved move (or counter) used for hit effects. */
export type HitGrade = 'miss' | CueGrade;
/** Special behaviours some enemies bring into battle. */
export type EnemyTrait = 'spiky' | 'healer' | 'bomber' | 'shielded' | 'thief';

/** Every enemy owns one distinct signature attack animation. */
export type EnemyAttackKind =
  | 'bounce' | 'bite' | 'dive' | 'ember' | 'spore' | 'roll' | 'gust' | 'mimic' | 'ram'
  | 'cloud' | 'starfall' | 'burrow' | 'icicle' | 'sonic' | 'sandquake' | 'frostbreath'
  | 'thunderdive' | 'prism' | 'magma' | 'tide' | 'void' | 'beacon' | 'gear' | 'tempest' | 'eclipse';

export interface EnemyAttackDef {
  name: string;
  kind: EnemyAttackKind;
  /** Defence cues the protagonists must answer when this attack lands. */
  cues: CueSpec[];
  /** Boss phase 2 (enraged, below 50% HP) cue chain; faster and longer. */
  enragedCues?: CueSpec[];
  /** Dual-target attacks: extra cues answered by the partner cogmouse after the main chain. */
  partnerCues?: CueSpec[];
}

export interface CueSpec {
  button: CueButton;
  label: string;
  kind: CueKind;
  /** Time-scale multiplier: > 1 is slower and more forgiving, < 1 is faster. */
  speed?: number;
  /** Window-size multiplier. */
  window?: number;
  /** Which cogmouse must answer a defence cue. Defaults to the active defender. */
  target?: 'active' | 'partner';
}

export interface BroColors {
  fur: string;
  belly: string;
  accent: string;
  cloth: string;
  metal: string;
  eye: string;
}

export interface BroDef {
  id: BroId;
  name: string;
  role: string;
  colors: BroColors;
  element: Element;
}

export interface EnemyDef {
  id: string;
  name: string;
  hp: number;
  attack: number;
  defense: number;
  speed: number;
  xp: number;
  weak: MoveKind | Element | null;
  resist: MoveKind | Element | null;
  boss: boolean;
  colors: { body: string; accent: string; eye: string };
  telegraph: EnemyTelegraph;
  attackMove: EnemyAttackDef;
  traits?: EnemyTrait[];
  escort?: string[];
  dialogue: string;
  /** Boss phase-2 battle quote shown when the boss turns ENRAGED. */
  enragedLine?: string;
}

export interface AreaDef {
  id: string;
  name: string;
  subtitle: string;
  seed: number;
  size: [number, number];
  enemies: string[];
  boss?: string;
  ground: string;
  wall: string;
  accent: string;
  sky: string;
}

export interface ItemDef {
  id: string;
  name: string;
  description: string;
  kind: 'heal' | 'boost' | 'revive' | 'bp';
  value: number;
}

export interface BroState {
  id: BroId;
  level: number;
  xp: number;
  hp: number;
  maxHp: number;
  power: number;
  defense: number;
  speed: number;
  fainted: boolean;
}

export interface MoveRank {
  bp: number;
  power: number;
  cues: CueSpec[];
}

export interface BattleMove {
  id: string;
  name: string;
  kind: MoveKind;
  power: number;
  bp?: number;
  owner?: BroId;
  description: string;
  status?: StatusKind;
  unlockLevel?: number;
  cues?: CueSpec[];
  /** Harder, stronger versions of a Twin Art unlocked by repeated use. */
  ranks?: MoveRank[];
  targets?: 'one' | 'all';
  sparkCost?: number;
}

export interface BadgeEffects {
  power?: number;
  defense?: number;
  speed?: number;
  maxHp?: number;
  timing?: number;
  loot?: number;
  perfect?: number;
  /** Extra BP at the start of every battle. */
  bpStart?: number;
}

export interface BadgeDef {
  id: string;
  name: string;
  description: string;
  cost: number;
  effects: BadgeEffects;
}

export interface PowerDef {
  id: string;
  name: string;
  description: string;
  unlockLevel: number;
  bp: number;
  moveId?: string;
}

export type MinigameId = 'coinrush' | 'hammertoss' | 'jumprope' | 'recipedash' | 'cardmatch';

export interface MinigameDef {
  id: MinigameId;
  name: string;
  description: string;
  instruction: string;
  seconds: number;
  reward: { coins: number; bp: number; badge?: string; item?: string };
}

export interface MinigameView {
  id: MinigameId;
  phase: 'ready' | 'play' | 'result';
  time: number;
  score: number;
  target: number;
  cursor: number;
  hits: number;
  missed: number;
  message: string;
  rewardCoins: number;
  rewardBp: number;
}

export type BattlePhase = 'intro' | 'command' | 'timing' | 'resolve' | 'enemy' | 'defend' | 'victory' | 'defeat';
