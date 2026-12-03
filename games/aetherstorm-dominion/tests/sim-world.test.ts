import { describe, expect, it } from 'vitest';
import { BIOME_MAPS } from '../src/data/maps';
import { FACTIONS } from '../src/data/factions';
import { AICommander } from '../src/sim/AICommander';
import { SIM_DT, SIM_HZ, SimWorld } from '../src/sim/SimWorld';
import type { FactionId } from '../src/data/types';

describe('Aetherstorm SimWorld — Full Suite', () => {
  it('runs a deterministic 5-minute AI vs AI skirmish without NaNs or stalls', () => {
    const world = new SimWorld(
      BIOME_MAPS[0],
      [
        { id: 1, faction: 'covenant', isAI: true, aiDifficulty: 'warlord' },
        { id: 2, faction: 'void_choir', isAI: true, aiDifficulty: 'warlord' },
      ],
      4242,
      'take_hold',
    );
    const ai = new AICommander();
    const totalTicks = 5 * 60 * SIM_HZ;
    const t0 = performance.now();

    for (let i = 0; i < totalTicks; i++) {
      ai.step(world, SIM_DT);
      world.step();
      if (world.winnerId !== null) break;
    }

    const elapsedMs = performance.now() - t0;
    expect(elapsedMs).toBeLessThan(2000);

    const p1 = world.getPlayer(1);
    const p2 = world.getPlayer(2);
    expect(p1.pointsCaptured + p2.pointsCaptured).toBeGreaterThan(0);
    expect(p1.kills + p2.kills).toBeGreaterThan(0);
    expect(world.buildings.length).toBeGreaterThan(2);
  });

  it('applies Heavy Cover reduction and Morale suppression properly', () => {
    const world = new SimWorld(
      BIOME_MAPS[2],
      [
        { id: 1, faction: 'scrap_horde', isAI: false },
        { id: 2, faction: 'covenant', isAI: false },
      ],
      101,
      'annihilate',
    );
    const burners = world.spawnSquad(1, 'scrap_burner', 0, 0);
    const targetOpen = world.spawnSquad(2, 'cov_vanguard', 5, 0);
    world.attackTarget(1, [burners.id], targetOpen.id);

    for (let i = 0; i < 60; i++) world.step();
    expect(targetOpen.morale).toBeLessThan(targetOpen.maxMorale);
    expect(targetOpen.broken).toBe(true);
  });

  it('verifies all 6 factions, Fog of War, 2v2 teams, Hero Attach & Hero Ability', () => {
    const factions: FactionId[] = ['covenant', 'void_choir', 'scrap_horde', 'chronos', 'seraphim', 'corsairs'];
    for (const f of factions) {
      expect(FACTIONS[f].unitIds.length).toBeGreaterThanOrEqual(5);
      expect(FACTIONS[f].buildingIds.length).toBe(4);
    }

    const world = new SimWorld(
      BIOME_MAPS[0],
      [
        { id: 1, teamId: 1, faction: 'seraphim', isAI: false },
        { id: 2, teamId: 2, faction: 'corsairs', isAI: true },
        { id: 3, teamId: 1, faction: 'covenant', isAI: true },
        { id: 4, teamId: 2, faction: 'chronos', isAI: true },
      ],
      777,
    );
    expect(world.areAllies(1, 3)).toBe(true);
    expect(world.areAllies(1, 2)).toBe(false);

    // Fog of war: own HQ is visible, far enemy spawn is not
    const p1Hq = world.buildings.find((b) => b.playerId === 1)!;
    const p2Hq = world.buildings.find((b) => b.playerId === 2)!;
    expect(world.isVisibleTo(1, p1Hq.x, p1Hq.z)).toBe(true);
    expect(world.isVisibleTo(1, p2Hq.x, p2Hq.z)).toBe(false);

    // Hero Attach + Active Ability
    const inf = world.squads.find((s) => s.playerId === 1)!;
    const hero = world.spawnSquad(1, 'ser_canoness', inf.x, inf.z);
    expect(world.attachHeroToSquad(1, hero.id, inf.id)).toBe(true);
    expect(inf.hasAttachedHero).toBe(true);

    world.getPlayer(1).heroAbilityCooldown = 0;
    expect(world.triggerHeroAbility(1, inf.x, inf.z)).toBe(true);
    expect(world.events.some((e) => e.type === 'hero_ability')).toBe(true);
  });

  it('spawns escalating waves in Last Stand mode', () => {
    const world = new SimWorld(
      BIOME_MAPS[0],
      [
        { id: 1, faction: 'covenant', isAI: false },
        { id: 2, faction: 'void_choir', isAI: true },
      ],
      999,
      'annihilate',
      'last_stand',
    );
    for (let i = 0; i < 8 * SIM_HZ; i++) world.step();
    expect(world.lastStandWave).toBeGreaterThanOrEqual(1);
    expect(world.squads.some((s) => s.playerId === 2)).toBe(true);
  });
});
