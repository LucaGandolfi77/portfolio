import type { BattlePhase } from './types';

export type TutorialStep = 'none' | 'choose-jump' | 'jump-cue' | 'defend' | 'choose-hammer' | 'hammer-cue' | 'done';

export interface TutorialView {
  phase: BattlePhase;
}

const TIPS: Record<Exclude<TutorialStep, 'none'>, string> = {
  'choose-jump': 'TUTORIAL 1/4 · Pick JUMP — every move is a timed A/B cue.',
  'jump-cue': 'TUTORIAL 1/4 · Press A when the cursor hits the yellow window — the white core is PERFECT!',
  'defend': 'TUTORIAL 2/4 · Enemy attacks fly right → left: answer the cue! (A to dodge, B to parry)',
  'choose-hammer': 'TUTORIAL 3/4 · Now pick HAMMER — a good hit stuns the enemy.',
  'hammer-cue': 'TUTORIAL 3/4 · Press B when the cursor hits the yellow window!',
  'done': 'TUTORIAL COMPLETE · TARGET/SWAP manage up to 3 enemies. Fill the Spark bar for SPARK BURST!'
};

/**
 * Guided first-battle tutorial: gate the command menu to the right move and
 * follow the battle phase through JUMP → defence → HAMMER.
 */
export class TutorialDirector {
  step: TutorialStep = 'none';

  start() { this.step = 'choose-jump'; }
  dismiss() { this.step = 'none'; }
  complete() { if (this.step !== 'none') this.step = 'done'; }

  get active(): boolean { return this.step !== 'none'; }

  /** Command id the player must pick right now, or null when commands are free. */
  get gate(): 'jump' | 'hammer' | null {
    if (this.step === 'choose-jump') return 'jump';
    if (this.step === 'choose-hammer') return 'hammer';
    return null;
  }

  get tipText(): string | null {
    return this.step === 'none' ? null : TIPS[this.step];
  }

  /** Returns true when the command is allowed in the current step. */
  onCommand(id: string): boolean {
    if (this.step === 'choose-jump') {
      if (id !== 'jump') return false;
      this.step = 'jump-cue';
      return true;
    }
    if (this.step === 'choose-hammer') {
      if (id !== 'hammer') return false;
      this.step = 'hammer-cue';
      return true;
    }
    return true;
  }

  /** Follows the battle phase to advance the guided steps. */
  sync(view: TutorialView) {
    if (this.step === 'none' || this.step === 'done') return;
    if (view.phase === 'victory' || view.phase === 'defeat') {
      this.step = 'done';
      return;
    }
    if (this.step === 'jump-cue' && view.phase !== 'command' && view.phase !== 'timing') {
      this.step = 'defend';
    } else if (this.step === 'defend' && view.phase === 'command') {
      this.step = 'choose-hammer';
    } else if (this.step === 'hammer-cue' && view.phase === 'resolve') {
      this.step = 'done';
    }
  }
}
