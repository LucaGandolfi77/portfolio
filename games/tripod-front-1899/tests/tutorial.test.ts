import { describe, expect, it } from 'vitest';
import { EN } from '../src/i18n/en.ts';
import { IT } from '../src/i18n/it.ts';
import { Tutorial, type TutorialStepId } from '../src/ui/tutorial.ts';
import { aiWorld } from './support-ai-match.ts';

const newWorld = () => aiWorld(1, ['coalition', 'cadet'], ['martians', 'cadet']);
const play = (world: ReturnType<typeof newWorld>, tutorial: Tutorial, seconds: number) => {
  for (let i = 0; i < seconds * 20; i++) {
    world.step({ runEnemyAi: !tutorial.holdsEnemy });
    tutorial.update(world);
  }
};

describe('Tutorial', () => {
  it('waits for the player, with the enemy held back, until two cards are played', () => {
    const world = newWorld();
    const tutorial = new Tutorial();
    play(world, tutorial, 40);
    expect(tutorial.step?.id).toBe('deploy');
    expect(world.entities.some((e) => e.team === 'enemy' && !e.isTower)).toBe(false);

    for (const next of ['resource', 'bridges']) {
      world.enqueueCommand({ type: 'deploy_card', team: 'player', cardId: world.playerHand[0], x: 4.5, y: 10 });
      play(world, tutorial, 0.1);
      expect(tutorial.step?.id).toBe(next);
    }
    expect(tutorial.holdsEnemy).toBe(false);
  });

  it('always finishes after that, and advances early on the commander ability', () => {
    const world = newWorld();
    const tutorial = new Tutorial();
    world.playerCardsPlayed = 2;
    const seen = new Set<TutorialStepId>();
    for (let i = 0; i < 80 && tutorial.step; i++) {
      seen.add(tutorial.step.id);
      if (tutorial.step.id === 'commander') {
        world.enqueueCommand({ type: 'commander_ability', team: 'player', x: 9, y: 8 });
        play(world, tutorial, 0.1);
        expect(tutorial.step?.id).toBe('goal');
      }
      play(world, tutorial, 1);
    }
    expect(tutorial.step).toBeNull();
    for (const id of seen) for (const dict of [EN, IT]) expect(dict.tutorial[id].length).toBeGreaterThan(20);
  });

  it('can be skipped', () => {
    const tutorial = new Tutorial();
    tutorial.skip();
    expect(tutorial.step).toBeNull();
    expect(tutorial.holdsEnemy).toBe(false);
  });
});
