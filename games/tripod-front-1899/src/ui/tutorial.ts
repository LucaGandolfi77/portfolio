import { RIVER_Y_MIN } from '../sim/arena-map.ts';
import type { SimWorld } from '../sim/sim-world.ts';

export type TutorialStepId = 'deploy' | 'resource' | 'bridges' | 'relay' | 'commander' | 'goal';

interface TutorialStep {
  id: TutorialStepId;
  /** CSS selector of the HUD element to highlight */
  target?: string;
  /** Keeps the enemy AI idle so the player can act without pressure */
  holdEnemy?: boolean;
  isDone: (world: SimWorld, secondsInStep: number) => boolean;
}

/** Steps that depend on luck or timing also end on their own, so the tutorial can never get stuck. */
const STEPS: readonly TutorialStep[] = [
  { id: 'deploy', target: '#hand-cards', holdEnemy: true, isDone: (w) => w.playerCardsPlayed >= 1 },
  { id: 'resource', target: '.resource-bar-wrap', holdEnemy: true, isDone: (w) => w.playerCardsPlayed >= 2 },
  {
    id: 'bridges',
    target: '#hud-bridges',
    isDone: (w, sec) =>
      sec >= 20 || (sec >= 5 && w.entities.some((e) => e.team === 'player' && !e.isTower && e.y > RIVER_Y_MIN)),
  },
  { id: 'relay', target: '#hud-status', isDone: (w, sec) => sec >= 14 || (sec >= 5 && w.relayOwner === 'player') },
  { id: 'commander', target: '#btn-commander', isDone: (w, sec) => sec >= 30 || w.playerCommanderCd > 0 },
  { id: 'goal', target: '#hud-crowns', isDone: (_w, sec) => sec >= 9 },
];

/** Walks a new player through the first battle, advancing as they actually do each thing. */
export class Tutorial {
  static readonly stepCount = STEPS.length;
  private index = 0;
  private stepStartSec = 0;

  get step(): TutorialStep | null {
    return STEPS[this.index] ?? null;
  }

  get stepNumber(): number {
    return this.index + 1;
  }

  get holdsEnemy(): boolean {
    return Boolean(this.step?.holdEnemy);
  }

  /** Returns true when the visible step changed. */
  update(world: SimWorld): boolean {
    const step = this.step;
    if (!step || !step.isDone(world, world.elapsedSec - this.stepStartSec)) return false;
    this.index++;
    this.stepStartSec = world.elapsedSec;
    return true;
  }

  skip(): void {
    this.index = STEPS.length;
  }
}
