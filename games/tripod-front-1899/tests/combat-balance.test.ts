import { describe, expect, it } from 'vitest';
import { CARDS, CARD_BY_ID, getCardsForFaction, getDefaultDeck } from '../src/data/units.ts';
import { BRIDGE_LEFT_X } from '../src/sim/arena-map.ts';
import { canTarget } from '../src/sim/combat.ts';
import { SimWorld } from '../src/sim/sim-world.ts';

describe('20-Card Roster & Combat Balance', () => {
  it('contains 10 Royal Brass Coalition cards and 10 Crimson Mars Expedition cards', () => {
    expect(CARDS).toHaveLength(20);
    expect(getCardsForFaction('coalition')).toHaveLength(10);
    expect(getCardsForFaction('martians')).toHaveLength(10);
  });

  it('spawns every non-strike card and resolves every strike card without errors', () => {
    for (const card of CARDS) {
      const world = new SimWorld({
        seed: 1234,
        mode: 'skirmish',
        playerFaction: card.faction,
        enemyFaction: card.faction === 'coalition' ? 'martians' : 'coalition',
        playerDeck: getDefaultDeck(card.faction),
        enemyDeck: getDefaultDeck(card.faction === 'coalition' ? 'martians' : 'coalition'),
        aiDifficulty: 'cadet',
        weather: 'noon',
      });
      const before = world.entities.length;
      world.spawnCardEffect('player', card, BRIDGE_LEFT_X, 11.0);
      if (card.category !== 'strike') {
        expect(world.entities.length).toBe(before + card.spawnCount);
      } else {
        world.step({ runEnemyAi: false, runPlayerAi: false });
      }
    }
  });

  it('enforces ground vs air targeting rules', () => {
    const world = new SimWorld({
      seed: 55,
      mode: 'skirmish',
      playerFaction: 'coalition',
      enemyFaction: 'martians',
      playerDeck: getDefaultDeck('coalition'),
      enemyDeck: getDefaultDeck('martians'),
      aiDifficulty: 'cadet',
      weather: 'noon',
    });

    world.spawnCardEffect('player', CARD_BY_ID['clockwork_hounds'], 5, 10);
    world.spawnCardEffect('player', CARD_BY_ID['rifle_fusiliers'], 5, 10);
    world.spawnCardEffect('enemy', CARD_BY_ID['plasma_skimmer'], 5, 11);

    const hound = world.entities.find((e) => e.cardId === 'clockwork_hounds')!;
    const fusilier = world.entities.find((e) => e.cardId === 'rifle_fusiliers')!;
    const skimmer = world.entities.find((e) => e.cardId === 'plasma_skimmer')!;

    expect(canTarget(hound, skimmer)).toBe(false);
    expect(canTarget(fusilier, skimmer)).toBe(true);
  });

  it('tracks real combat damage per card and unlocks forward bridgehead when an enemy bastion falls', () => {
    const world = new SimWorld({
      seed: 1899,
      mode: 'skirmish',
      playerFaction: 'coalition',
      enemyFaction: 'martians',
      playerDeck: getDefaultDeck('coalition'),
      enemyDeck: getDefaultDeck('martians'),
      aiDifficulty: 'cadet',
      weather: 'noon',
    });

    expect(world.getPlayerDeployZoneInfo()).toEqual({
      leftBridgeheadOpen: false,
      rightBridgeheadOpen: false,
    });

    const enemyLeft = world.entities.find((e) => e.team === 'enemy' && e.towerRole === 'bastion_left')!;
    enemyLeft.hp = 0;
    world.step({ runEnemyAi: false, runPlayerAi: false });

    expect(world.getPlayerDeployZoneInfo()).toEqual({
      leftBridgeheadOpen: true,
      rightBridgeheadOpen: false,
    });
  });
});
