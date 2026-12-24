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

  it('stop arrows with shields side by side, and only then', () => {
    const world = land('rome');
    const lost = (friends: number) => {
      const x = 20 + friends * 8;
      const unit = world.placeStartingUnit(0, 'militia', x, 20)!;
      for (let i = 0; i < friends; i++) world.placeStartingUnit(0, 'militia', x + 0.7 * (i ? -1 : 1), 20);
      world.update(TICK_DT);
      const before = unit.hp;
      world.damageUnit(unit, 10, 1, null, 'arrow');
      return before - unit.hp;
    };
    expect(lost(2)).toBeLessThan(lost(0) * 0.6);
  });

  it('withdraw into the shell when it gets bad', () => {
    const world = land('snails');
    const unit = world.placeStartingUnit(0, 'militia', 20, 20)!;
    const hit = () => {
      const before = unit.hp;
      world.damageUnit(unit, 4, 1, null, 'melee');
      return before - unit.hp;
    };
    const fresh = hit();
    unit.hp = unit.maxHp * 0.4;
    expect(hit()).toBeLessThan(fresh * 0.7);
  });

  it('dodge some of the blows, never all', () => {
    const world = land('emus');
    let missed = 0;
    for (let i = 0; i < 400; i++) {
      const unit = world.placeStartingUnit(0, 'militia', 20, 20)!;
      world.damageUnit(unit, 5, 1, null, 'melee');
      if (unit.hp === unit.maxHp) missed++;
      world.units.splice(world.units.indexOf(unit), 1);
    }
    expect(missed).toBeGreaterThan(50);
    expect(missed).toBeLessThan(120);
  });

  it('plunder the fallen, and invite some of them to dance', () => {
    const spoils = (civ: CivId) => {
      const world = land(civ);
      for (let i = 0; i < 6; i++) world.placeStartingBuilding(0, 'house');
      const { food } = world.getBank(0);
      const troops = world.getMilitary(0).length;
      for (let i = 0; i < 40; i++) world.damageUnit(world.placeStartingUnit(1, 'militia', 30 + (i % 8), 30)!, 999, 0, null, 'melee');
      world.update(TICK_DT);
      return [world.getBank(0).food - food, world.getMilitary(0).length - troops] as const;
    };
    expect(spoils('vikings')[0]).toBeGreaterThan(100);
    expect(spoils('danse')[1]).toBeGreaterThan(2);
    expect(spoils('crown')).toEqual([0, 0]);
  });

  it('fight better at home, and work faster with every Age', () => {
    const home = land('parma');
    const { x, z } = home.getPlayerStart();
    const lost = (px: number, pz: number) => {
      const unit = home.placeStartingUnit(0, 'militia', px, pz)!;
      home.update(TICK_DT);
      const before = unit.hp;
      home.damageUnit(unit, 10, 1, null, 'melee');
      return before - unit.hp;
    };
    expect(lost(x + 4, z + 4)).toBeLessThan(lost(32, 32));
    const world = land('automata');
    const slow = world.getTrainTime('militia', 0);
    world.setStartingAge(0, 3);
    expect(world.getTrainTime('militia', 0)).toBeLessThan(slow * 0.85);
  });

  it('build faster under the eyes of the onlookers', () => {
    const time = (watchers: number) => {
      const world = land('umarells');
      const { x, z } = world.getPlayerStart();
      const spot = world.findBuildSpot(0, 'house', x + 7, z, 14)!;
      const mason = world.placeStartingUnit(0, 'villager', spot.tx - 1, spot.tz)!;
      for (let i = 0; i < watchers; i++) world.placeStartingUnit(0, 'villager', spot.tx + i, spot.tz - 1.5);
      const { building } = world.placeBuilding(0, 'house', spot.tx, spot.tz, [mason.id], false) as unknown as { building?: { complete: boolean } };
      const house = building ?? world.buildings.at(-1)!;
      const from = world.time;
      while (!house.complete && world.time < from + 120) world.update(TICK_DT);
      return world.time - from;
    };
    expect(time(4)).toBeLessThan(time(0) * 0.8);
  });

  it('call their soldiers by name', () => {
    for (const kind of Object.keys(UNIT_DEFS) as UnitKind[]) expect(land('cats').unitLabel(kind)).toBe(`u.cats.${kind}`);
  });
});
