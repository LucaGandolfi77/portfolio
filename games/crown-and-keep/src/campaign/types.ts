import type { AIDifficulty } from '../core/difficulty';
import type { Age, BuildingKind, ResourceType, TechId, UnitKind } from '../core/types';

/** What the UI knows about the player right now; objectives never read the DOM. */
export interface ScenarioContext {
  selectedKinds: ReadonlySet<UnitKind>;
  filledGroups: number;
}

export type ObjectiveSpec = { text: string; hint?: string; optional?: boolean } & (
  | { kind: 'selectKind'; unit: UnitKind }
  | { kind: 'working'; count: number }
  | { kind: 'gather'; resource: ResourceType; amount: number }
  | { kind: 'units'; unit: UnitKind; count: number }
  | { kind: 'army'; count: number }
  | { kind: 'population'; count: number }
  | { kind: 'buildings'; building: BuildingKind; count: number }
  | { kind: 'age'; age: Age }
  | { kind: 'research'; tech: TechId }
  | { kind: 'kills'; count: number }
  | { kind: 'survive'; seconds: number }
  | { kind: 'destroyTownCenter' }
  | { kind: 'groupAssigned' }
);

export interface ScenarioStart {
  resources?: Partial<Record<ResourceType, number>>;
  age?: Age;
  /** Extra completed buildings, placed near the Town Center. */
  buildings?: BuildingKind[];
  /** Extra units for the player. */
  units?: Array<{ kind: UnitKind; count: number }>;
  /** Extra units for the Iron Banner at the start. */
  enemyUnits?: Array<{ kind: UnitKind; count: number }>;
  enemyResources?: Partial<Record<ResourceType, number>>;
  techs?: TechId[];
}

export interface Scenario {
  id: string;
  title: string;
  tagline: string;
  /** Short original briefing, shown when the mission starts. */
  brief: string[];
  seed: number;
  difficulty: AIDifficulty;
  /** Seconds in which the Iron Banner will not launch attack waves. */
  aiGrace: number;
  timeLimit?: number;
  start: ScenarioStart;
  objectives: ObjectiveSpec[];
  /** Tutorial missions show step-by-step hints and are not part of the campaign list. */
  tutorial?: boolean;
}

export interface ObjectiveState {
  text: string;
  hint?: string;
  optional: boolean;
  /** Show a current/target counter next to the text. */
  showCount: boolean;
  done: boolean;
  current: number;
  target: number;
}

export interface ScenarioStatus {
  objectives: ObjectiveState[];
  /** Index of the first unfinished required objective, or -1 when all are done. */
  activeIndex: number;
  complete: boolean;
  timedOut: boolean;
  timeLeft: number | null;
}
