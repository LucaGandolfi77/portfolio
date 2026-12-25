import type { CivId } from '../core/civs';
import type { AIDifficulty } from '../core/difficulty';
import type { Age, BuildingKind, MapType, ResourceType, TechId, UnitKind } from '../core/types';

/** What the interface knows about the player right now; objectives never read the DOM. */
export interface ScenarioContext {
  selectedKinds: ReadonlySet<UnitKind>;
  filledGroups: number;
}

/** `hint` is a key of the dictionary. The text of an objective comes from its kind and numbers. */
export type ObjectiveSpec = { hint?: string; optional?: boolean } & (
  | { kind: 'selectKind'; unit: UnitKind }
  | { kind: 'working'; count: number }
  | { kind: 'gather'; resource: ResourceType; amount: number }
  | { kind: 'bank'; resource: ResourceType; amount: number }
  | { kind: 'units'; unit: UnitKind; count: number }
  | { kind: 'army'; count: number }
  | { kind: 'population'; count: number }
  | { kind: 'buildings'; building: BuildingKind; count: number }
  | { kind: 'age'; age: Age }
  | { kind: 'research'; tech: TechId }
  | { kind: 'kills'; count: number }
  | { kind: 'survive'; seconds: number }
  | { kind: 'raze'; building: BuildingKind; count: number }
  | { kind: 'destroyTownCenter' }
  | { kind: 'groupAssigned' }
);

export interface ScenarioStart {
  resources?: Partial<Record<ResourceType, number>>;
  age?: Age;
  /** Extra completed buildings, placed near the Great Hall. */
  buildings?: BuildingKind[];
  units?: Array<{ kind: UnitKind; count: number }>;
  enemyAge?: Age;
  enemyBuildings?: BuildingKind[];
  enemyUnits?: Array<{ kind: UnitKind; count: number }>;
  enemyResources?: Partial<Record<ResourceType, number>>;
  techs?: TechId[];
}

/** Title, briefing and ending live in the dictionary under `s.<id>`, `s.<id>.1`, `s.<id>.2`, `s.<id>.end`. */
export interface Scenario {
  id: string;
  /** The player's people and the rival's. The Azure Crown against itself when absent. */
  civs?: readonly [CivId, CivId];
  seed: number;
  map: MapType;
  difficulty: AIDifficulty;
  /** Seconds in which the Iron Banner will not launch attack waves. */
  aiGrace: number;
  timeLimit?: number;
  /** Lost when fewer villagers than this are alive. */
  keepVillagers?: number;
  /** Time (seconds) that earns the third star. */
  par: number;
  start: ScenarioStart;
  objectives: ObjectiveSpec[];
  /** The lesson shows step-by-step hints and is not part of the campaign list. */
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
  /** Too few villagers are left. */
  bereft: boolean;
  timeLeft: number | null;
}
