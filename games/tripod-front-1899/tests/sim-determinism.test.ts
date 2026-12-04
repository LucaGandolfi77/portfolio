import { describe, expect, it } from 'vitest';
import { getDefaultDeck } from '../src/data/units.ts';
import { BRIDGE_LEFT_X, RELAY_X, RELAY_Y } from '../src/sim/arena-map.ts';
import { ECLIPSE_START_SEC, SimWorld } from '../src/sim/sim-world.ts';
import type { SimConfig } from '../src/sim/types.ts';

function makeConfig(seed = 1899): SimConfig {
  return {
    seed,
    mode: 'skirmish',
    playerFaction: 'coalition',
    enemyFaction: 'martians',
    playerDeck: getDefaultDeck('coalition'),
    enemyDeck: getDefaultDeck('martians'),
    aiDifficulty: 'colonel',
    weather: 'noon',
  };
}

describe('Deterministic 20 Hz Simulation', () => {
  it('produces bit-identical state digests across two runs with the same seed and commands', () => {
    const a = new SimWorld(makeConfig(4242));
    const b = new SimWorld(makeConfig(4242));

    for (let t = 0; t < 1200; t++) {
      if (t === 40) {
        a.enqueueCommand({ type: 'deploy_card', team: 'player', cardId: 'rifle_fusiliers', x: BRIDGE_LEFT_X, y: 10 });
        b.enqueueCommand({ type: 'deploy_card', team: 'player', cardId: 'rifle_fusiliers', x: BRIDGE_LEFT_X, y: 10 });
      }
      if (t === 220) {
        a.enqueueCommand({ type: 'commander_ability', team: 'player', x: BRIDGE_LEFT_X, y: 12 });
        b.enqueueCommand({ type: 'commander_ability', team: 'player', x: BRIDGE_LEFT_X, y: 12 });
      }
      a.step();
      b.step();
    }

    expect(a.getStateDigest()).toBe(b.getStateDigest());
    expect(a.tick).toBe(1200);
  });

  it('activates Crimson Eclipse 2x overdrive at 120s', () => {
    const world = new SimWorld(makeConfig(101));
    for (let t = 0; t < ECLIPSE_START_SEC * 20 - 1; t++) {
      world.step({ runEnemyAi: false, runPlayerAi: false });
    }
    expect(world.isEclipse).toBe(false);
    world.step({ runEnemyAi: false, runPlayerAi: false });
    expect(world.isEclipse).toBe(true);
  });

  it('grants Relay Island ownership when units hold the central island', () => {
    const world = new SimWorld(makeConfig(99));
    world.playerResource = 10;
    world.enqueueCommand({ type: 'deploy_card', team: 'player', cardId: 'howitzer_barrage', x: RELAY_X, y: RELAY_Y });
    // Spawn a unit near relay
    world.entities.push({
      uid: 999,
      cardId: 'rifle_fusiliers',
      meshKey: 'fusilier',
      team: 'player',
      faction: 'coalition',
      category: 'unit',
      movement: 'infantry',
      targets: 'all',
      x: RELAY_X,
      y: RELAY_Y,
      vx: 0,
      vy: 0,
      facing: 0,
      hp: 100,
      maxHp: 100,
      damage: 0,
      attackInterval: 1,
      attackCooldown: 0,
      range: 1,
      speed: 0,
      splashRadius: 0,
      radius: 0.35,
      stunTimer: 0,
      buffTimer: 0,
      slowTimer: 0,
      sprintTimer: 0,
      chargeReady: false,
      prismTargetUid: 0,
      prismStacks: 0,
      harvesterKills: 0,
      inRiver: false,
      targetUid: 0,
    });
    world.step({ runEnemyAi: false, runPlayerAi: false });
    expect(world.relayOwner).toBe('player');
  });
});
