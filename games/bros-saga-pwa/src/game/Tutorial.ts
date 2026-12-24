import type { BattlePhase } from './types';

export type TutorialStep = 'none' | 'choose-jump' | 'jump-cue' | 'defend' | 'choose-hammer' | 'hammer-cue' | 'done';

export interface TutorialView {
  phase: BattlePhase;
}

const TIPS: Record<Exclude<TutorialStep, 'none'>, string> = {
  'choose-jump': 'TUTORIAL 1/4 · Nib\'s turn: pick SPRING KICK — every move is a timed cue.',
  'jump-cue': 'TUTORIAL 1/4 · Press A when the cursor hits the yellow window — the white core is PERFECT!',
  'defend': 'TUTORIAL 2/4 · Enemy attacks fly right → left: answer the cue! (A to dodge, B to parry)',
  'choose-hammer': 'TUTORIAL 3/4 · Tock\'s turn: Nib left the enemy STAGGERED. Pick MAGNET PULL to LINK!',
  'hammer-cue': 'TUTORIAL 3/4 · Press B in the yellow window — hitting a marked enemy is a LINK!',
  'done': 'TUTORIAL COMPLETE · LINK: one twin marks, the other cashes in for ×1.5 damage and +2 LINK. Spend LINK on Twin Arts!'
};

/**
 * Guided first-battle tutorial: gate the command menu to the right move and
 * follow the battle phase through SPRING KICK → defence → MAGNET PULL.
 */
export class TutorialDirector {
  step: TutorialStep = 'none';

  start() { this.step = 'choose-jump'; }
  dismiss() { this.step = 'none'; }
  complete() { if (this.step !== 'none') this.step = 'done'; }

  get active(): boolean { return this.step !== 'none'; }

  /** Command id the player must pick right now, or null when commands are free. */
  get gate(): 'kick' | 'pull' | null {
    if (this.step === 'choose-jump') return 'kick';
    if (this.step === 'choose-hammer') return 'pull';
    return null;
  }

  get tipText(): string | null {
    return this.step === 'none' ? null : TIPS[this.step];
  }

  /** Returns true when the command is allowed in the current step. */
  onCommand(id: string): boolean {
    if (this.step === 'choose-jump') {
      if (id !== 'kick') return false;
      this.step = 'jump-cue';
      return true;
    }
    if (this.step === 'choose-hammer') {
      if (id !== 'pull') return false;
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
