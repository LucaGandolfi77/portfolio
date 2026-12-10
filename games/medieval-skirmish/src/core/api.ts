import type { EventBus } from './events';
import type {
  Building,
  BuildingType,
  Command,
  Entity,
  GameEventMap,
  GameEventName,
  GridMap,
  MatchSummary,
  PlayerState,
  ResourceNode,
  SaveData,
  Team,
  Unit,
} from './types';

/**
 * The only surface the renderer, HUD and AI are allowed to use.
 * Simulation owns all authoritative state; nothing else mutates entities.
 */
export interface ISimulation {
  readonly events: EventBus;
  readonly grid: GridMap;
  readonly tick: number;
  readonly time: number;
  readonly seed: number;
  readonly gameOver: MatchSummary | null;
  /** 0 = hidden, 1 = shrouded, 2 = visible, per tile. */
  readonly visible: Uint8Array;
  readonly explored: Uint8Array;

  step(): void;
  /** Queue a player/AI command. Returns false for illegal commands. */
  command(team: Team, ids: number[], command: Command): boolean;
  entity(id: number): Entity | undefined;
  entities(): Iterable<Entity>;
  units(): Iterable<Unit>;
  buildings(): Iterable<Building>;
  nodes(): Iterable<ResourceNode>;
  player(team: Team): PlayerState;
  /** Nearest entity of a type from a point, with optional team filter. */
  nearest(x: number, z: number, kind: Entity['kind'], team?: Team): Entity | undefined;
  /** True if a building footprint can be placed here (also used by the ghost). */
  canPlace(type: BuildingType, x: number, z: number, team: Team): boolean;
  /** Snap a world point to the footprint's legal centre (odd = tile centre). */
  snapPlacement(type: BuildingType, x: number, z: number): { x: number; z: number };
  canAfford(team: Team, cost: Partial<Record<string, number>>): boolean;
  isVisible(x: number, z: number, team: Team): boolean;
  serialize(): SaveData;
  restore(save: SaveData): void;
  summary(): MatchSummary;
  on<K extends GameEventName>(name: K, fn: (payload: GameEventMap[K]) => void): () => void;
}
