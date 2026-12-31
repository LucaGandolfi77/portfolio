import { describe, expect, it } from 'vitest';
import { CAMPAIGN_SECTORS } from '../src/data/campaign-1899.ts';
import { CARD_BY_ID } from '../src/data/units.ts';
import { ARENA_HEIGHT, ARENA_WIDTH, RELAY_X, RELAY_Y } from '../src/sim/arena-map.ts';
import type { SimWorld } from '../src/sim/sim-world.ts';
import type { SimConfig } from '../src/sim/types.ts';
import { aiWorld } from './support-ai-match.ts';

const quiet = (overrides: Partial<SimConfig>) =>
  aiWorld(1, ['coalition', 'cadet'], ['martians', 'cadet'], overrides);
const run = (world: SimWorld, seconds: number) => {
  for (let i = 0; i < seconds * 20 && !world.finished; i++) world.step({ runEnemyAi: false });
};
const killBastions = (world: SimWorld, team: 'player' | 'enemy', count: number) =>
  world.entities.filter((e) => e.team === team && e.towerRole?.startsWith('bastion')).slice(0, count).forEach((e) => (e.hp = 0));

describe('Mission objectives', () => {
  it('hold: wins when time runs out, with fewer stars per Bastion lost', () => {
    const world = quiet({ objective: { kind: 'hold', seconds: 10 } });
    run(world, 9);
    expect(world.finished).toBe(false);
    run(world, 2);
    expect(world.result).toMatchObject({ winner: 'player', stars: 3, durationSec: 10 });

    const damaged = quiet({ objective: { kind: 'hold', seconds: 10 } });
    killBastions(damaged, 'player', 1);
    run(damaged, 11);
    expect(damaged.result).toMatchObject({ winner: 'player', stars: 2 });
  });

  it('hold: fails as soon as both Bastions are lost', () => {
    const world = quiet({ objective: { kind: 'hold', seconds: 60 } });
    killBastions(world, 'player', 2);
    run(world, 1);
    expect(world.result).toMatchObject({ winner: 'enemy', stars: 0 });
  });

  it('relay: counts only the time the player owns it', () => {
    const world = quiet({ objective: { kind: 'relay', seconds: 5 } });
    run(world, 6);
    expect(world.relayHeldSec).toBe(0);
    world.spawnCardEffect('player', CARD_BY_ID['zeppelin_gunboat'], RELAY_X, RELAY_Y);
    run(world, 4);
    expect(world.finished).toBe(false);
    run(world, 2);
    expect(world.result).toMatchObject({ winner: 'player', stars: 3 });
  });

  it('spawns scripted units on time and for free', () => {
    const world = quiet({ reinforcements: [{ atSec: 3, team: 'enemy', cardId: 'apex_tripod', x: 9, y: 22 }] });
    const has = () => world.entities.some((e) => e.cardId === 'apex_tripod');
    run(world, 2.8);
    expect(has()).toBe(false);
    run(world, 0.4);
    expect(has()).toBe(true);
  });

  it('keeps bridges down for the sector’s own rebuild time', () => {
    const world = quiet({ bridgesStartBroken: true, bridgeRebuildSec: 45 });
    run(world, 40);
    expect(world.bridges.every((b) => b.destroyed)).toBe(true);
    run(world, 6);
    expect(world.bridges.some((b) => b.destroyed)).toBe(false);
  });

  it('uses only valid cards and positions in the campaign scripts', () => {
    for (const sector of CAMPAIGN_SECTORS) {
      for (const r of sector.reinforcements ?? []) {
        const own = r.team === 'player';
        expect(CARD_BY_ID[r.cardId]?.faction === sector.playerFaction, `${sector.id} ${r.cardId}`).toBe(own);
        expect(r.x > 0 && r.x < ARENA_WIDTH && r.y > 0 && r.y < ARENA_HEIGHT).toBe(true);
        expect(own ? r.y < RELAY_Y : r.y > RELAY_Y).toBe(true);
      }
    }
  });
});
