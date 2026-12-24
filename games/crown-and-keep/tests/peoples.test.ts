import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CIVS, CIV_GROUPS, CIV_IDS, type CivId, parseCiv, parseCivChoice } from '../src/core/civs';
import { TICK_DT, UNIT_DEFS } from '../src/core/config';
import { hasKey } from '../src/core/i18n';
import type { UnitKind } from '../src/core/types';
import { World } from '../src/sim/World';
import { TestPathing } from './helpers';

const land = (a: CivId, b: CivId = 'crown') => {
  const world = new World(5, new TestPathing(), { mapType: 'meadow', wealth: 4, civs: [a, b] });
  world.silenceAi();
  return world;
};
const run = (world: World, seconds: number) => {
  for (let i = 0; i < seconds / TICK_DT; i++) world.update(TICK_DT);
};

describe('peoples', () => {
  it('are complete: words, models, and a gift paid for with a weakness', () => {
    expect(CIV_IDS.length).toBe(20);
    expect(new Set(CIV_IDS.map((id) => CIVS[id].group))).toEqual(new Set(CIV_GROUPS));
    for (const id of CIV_IDS) {
      for (const key of ['', '.short', '.about', '.gift', '.flaw']) expect(hasKey(`civ.${id}${key}`), id + key).toBe(true);
      expect(hasKey(`mon.${id}`) && hasKey(`mond.${id}`) && hasKey(`lore.${id}`), id).toBe(true);
      expect(existsSync(`public/models/folk_${id}.ckp`), id).toBe(true);
      expect(Object.keys(CIVS[id].monument).length, id).toBeGreaterThan(0);
      if (id === 'crown') expect(CIVS[id].rules).toEqual({});
      else for (const kind of Object.keys(UNIT_DEFS)) expect(hasKey(`u.${id}.${kind}`), `${id} ${kind}`).toBe(true);
    }
    expect(parseCiv('martians')).toBe('crown');
    expect(parseCivChoice('random', 'crown')).toBe('random');
    expect(parseCivChoice(3, 'random')).toBe('random');
  });

  it('change prices and strength of their own side only', () => {
    const world = land('geese', 'anolini');
    expect(world.getTrainCost('militia', 0).food!).toBeLessThan(UNIT_DEFS.militia.cost.food!);
    expect(world.getTrainCost('militia', 1).gold).toBeUndefined();
    expect(land('dwarves').getUnitArmor(0, 'militia')).toBe(land('dwarves').getUnitArmor(1, 'militia') + 1);
    expect(land('elves').getUnitRange(0, 'archer')).toBe(land('elves').getUnitRange(1, 'archer') + 1);
    expect(land('nonne').getUnitAttack(0, 'villager')).toBeGreaterThan(UNIT_DEFS.villager.attack * 2);
  });

  it('gives back no more than was paid', () => {
    for (const id of CIV_IDS) {
      const world = land(id);
      world.setStartingAge(0, 2);
      const barracks = world.placeStartingBuilding(0, 'barracks')!;
      const total = () => (['food', 'wood', 'gold', 'stone'] as const).reduce((sum, r) => sum + world.getBank(0)[r], 0);
      const before = total();
      expect(world.queueUnit(barracks.id, 'militia'), id).toBe(true);
      world.cancelQueue(barracks.id, 0);
      expect(total(), id).toBeLessThanOrEqual(before);
    }
  });

  it('raise one monument, and its power lasts as long as it stands', () => {
    const world = land('crown');
    const { x, z } = world.getPlayerStart();
    const plain = world.getUnitAttack(0, 'militia');
    expect(world.findBuildSpot(0, 'monument', x + 6, z, 14)).toBeNull();
    world.setStartingAge(0, 2);
    const monument = world.placeStartingBuilding(0, 'monument')!;
    run(world, 1.2);
    expect(world.getUnitAttack(0, 'militia')).toBe(plain + 1);
    const next = world.findBuildSpot(0, 'monument', x + 6, z, 14);
    expect(next).toBeNull();
    world.demolish(monument.id);
    run(world, 1.2);
    expect(world.getUnitAttack(0, 'militia')).toBe(plain);
  });

  it('close wounds at the baths, but not under blows', () => {
    const world = land('salso');
    const hall = world.buildings.find((b) => b.owner === 0)!;
    const near = world.placeStartingUnit(0, 'militia', hall.x + 3, hall.z + 3)!;
    near.hp = 10;
    near.lastDamageAt = -99;
    run(world, 4);
    expect(near.hp).toBeGreaterThan(16);
  });

  it('hold up whoever has forms to fill in', () => {
    const world = land('crown', 'bureau');
    const unit = world.placeStartingUnit(0, 'militia', 20, 20)!;
    const pace = world.getUnitSpeed(unit);
    unit.slowUntil = world.time + 2;
    expect(world.getUnitSpeed(unit)).toBeLessThan(pace * 0.7);
  });

  it('survive a save, and older saves are human', () => {
    const world = land('cats', 'fidenza');
    world.placeStartingBuilding(0, 'house');
    const save = JSON.parse(JSON.stringify(world.serialize()));
    const again = new World(save.seed, new TestPathing(), { mapType: save.mapType });
    again.restore(save);
    expect(again.civs).toEqual(['cats', 'fidenza']);
    delete save.civs;
    const old = new World(save.seed, new TestPathing(), { mapType: save.mapType });
    old.restore(save);
    expect(old.civs).toEqual(['crown', 'crown']);
  });

  it('call their soldiers by name', () => {
    for (const kind of Object.keys(UNIT_DEFS) as UnitKind[]) expect(land('cats').unitLabel(kind)).toBe(`u.cats.${kind}`);
  });
});
