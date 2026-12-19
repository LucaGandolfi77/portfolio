import type { Age, BuildingKind, MatchSummary } from './types';

export type GameState = 'loading' | 'menu' | 'playing' | 'paused' | 'matchover';
export type CommandMode = 'none' | 'attackMove' | 'garrison' | 'rally';

export interface PlacementInfo {
  kind: BuildingKind;
  tx: number;
  tz: number;
  valid: boolean;
}

export interface SaveInfo {
  time: number;
  age: Age;
  savedAt: number;
}

export interface HudGame {
  state: GameState;
  world: import('../sim/World').World;
  selection: { units: Set<number>; buildings: Set<number> };
  settings: import('../engine/persistence').Settings;
  placement: PlacementInfo | null;
  commandMode: CommandMode;
  marqueeMode: boolean;
  hasSave: boolean;
  saveInfo: SaveInfo | null;
  summary: MatchSummary | null;
  readonly cameraRig: import('../render/CameraRig').CameraRig;

  togglePause(): void;
  resume(): void;
  setQuality(quality: 'low' | 'medium' | 'high'): void;
  setDifficulty(difficulty: import('./difficulty').AIDifficulty): void;
  scenario: import('../campaign/ScenarioRunner').ScenarioRunner | null;
  scenarioStatus: import('../campaign/types').ScenarioStatus | null;
  campaignProgress: import('../campaign/progress').CampaignProgress;
  startMission(id: string): void;
  nextMissionId(): string | null;
  toggleAudio(): void;
  toggleHaptics(): void;
  setVolume(value: number): void;
  cycleIdleVillager(): void;
  selectAllMilitary(): void;
  assignGroup(slot: number, add?: boolean): void;
  recallGroup(slot: number): void;
  groupSize(slot: number): number;
  toggleAttackMove(): void;
  toggleMarquee(): void;
  stopSelected(): void;
  clearSelection(): void;
  startPlacement(kind: BuildingKind): void;
  confirmPlacement(): void;
  cancelPlacement(): void;
  cancelCommandMode(): void;
  train(kind: import('./types').UnitKind): void;
  research(tech: import('./types').TechId): void;
  advanceAge(): void;
  setStance(stance: import('./types').Stance): void;
  beginGarrison(): void;
  ungarrisonSelected(): void;
  beginRally(): void;
  cancelQueue(index: number): void;
  newGame(): void;
  continueGame(): void;
  restart(): void;
  surrender(): void;
  returnToMenu(): void;
  focusOnTownCenter(): void;
}
