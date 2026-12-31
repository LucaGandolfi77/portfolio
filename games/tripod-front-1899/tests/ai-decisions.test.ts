import { describe, expect, it } from 'vitest';
import { CAMPAIGN_SECTORS } from '../src/data/campaign-1899.ts';
import { CARD_BY_ID, getDefaultDeck } from '../src/data/units.ts';
import { BRIDGE_LEFT_X } from '../src/sim/arena-map.ts';
import { SeededRng } from '../src/sim/rng.ts';
import { evaluateUtilityAi } from '../src/sim/utility-ai.ts';
import { aiWorld } from './support-ai-match.ts';

function decide(world: ReturnType<typeof aiWorld>, hand: string[], resource: number, commanderCd = 99) {
  return evaluateUtilityAi(
    'player', 'warmaster', resource, hand, commanderCd, world.entities, new SeededRng(1), { decisionTimer: 0 }, 0.05, world.bridges,
  );
}
const fresh = () => aiWorld(1, ['coalition', 'warmaster'], ['martians', 'warmaster']);

describe('AI decisions', () => {
  it('saves up for a heavy card instead of spending at once, then plays it', () => {
    const hand = ['rifle_fusiliers', 'mark4_landship', 'tesla_tower', 'clockwork_hounds'];
    expect(decide(fresh(), hand, 4)).toBeNull();
    expect(decide(fresh(), hand, 9)).toMatchObject({ type: 'deploy_card', cardId: 'mark4_landship' });
  });

  it('answers an air raid only with cards that can hit air', () => {
    const world = fresh();
    world.spawnCardEffect('enemy', CARD_BY_ID['plasma_skimmer'], BRIDGE_LEFT_X, 11);
    const cmd = decide(world, ['clockwork_hounds', 'steam_lancers', 'rifle_fusiliers', 'mark4_landship'], 10);
    expect(cmd).toMatchObject({ type: 'deploy_card', cardId: 'rifle_fusiliers' });
  });

  it('casts Aegis Overcharge on its own fighting troops, not on distant enemies', () => {
    const world = fresh();
    world.spawnCardEffect('enemy', CARD_BY_ID['probe_mites'], 14, 28);
    expect(decide(world, [], 0, 0)).toBeNull();

    world.spawnCardEffect('player', CARD_BY_ID['rifle_fusiliers'], 4.5, 12);
    world.spawnCardEffect('enemy', CARD_BY_ID['scout_tristrider'], 4.5, 14);
    const cmd = decide(world, [], 0, 0);
    expect(cmd?.type).toBe('commander_ability');
    expect(Math.hypot(cmd!.x - 4.5, cmd!.y - 12)).toBeLessThan(1);
  });

  it('actually fields both signature heavies during AI matches', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 6; i++) {
      const world = aiWorld(300 + i, ['coalition', 'colonel'], ['martians', 'colonel']);
      while (!world.finished) {
        world.step({ runEnemyAi: true, runPlayerAi: true });
        for (const e of world.entities) seen.add(e.cardId);
      }
    }
    expect(seen).toContain('apex_tripod');
    expect(seen).toContain('mark4_landship');
  });
});

describe('Decks', () => {
  it('gives every default and campaign deck 8 distinct cards of the right faction', () => {
    const decks: [string, string[]][] = [
      ['coalition', getDefaultDeck('coalition')],
      ['martians', getDefaultDeck('martians')],
      ...CAMPAIGN_SECTORS.filter((s) => s.enemyDeck).map((s): [string, string[]] => [
        s.playerFaction === 'coalition' ? 'martians' : 'coalition',
        s.enemyDeck!,
      ]),
    ];
    for (const [faction, deck] of decks) {
      expect(new Set(deck).size).toBe(8);
      for (const id of deck) expect(CARD_BY_ID[id]?.faction).toBe(faction);
    }
  });

  it('includes the signature heavies in the default decks', () => {
    expect(getDefaultDeck('coalition')).toContain('hms_thunder_child');
    expect(getDefaultDeck('martians')).toContain('apex_tripod');
  });
});
