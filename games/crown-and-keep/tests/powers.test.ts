import { describe, expect, it } from 'vitest';
import { CIV_IDS, type CivId } from '../src/core/civs';
import { TICK_DT } from '../src/core/config';
import { hasKey } from '../src/core/i18n';
import { MAP_TYPES } from '../src/core/map';
import { FIRST_USE, POWERS } from '../src/core/powers';
import { DOMINION, SITE_YARD } from '../src/core/sites';
import type { Owner } from '../src/core/types';
import { World } from '../src/sim/World';
import { findPath } from '../src/worker/pathfinder';
import { TestPathing } from './helpers';

const land = (a: CivId = 'crown', b: CivId = 'crown', sites = false) => {
  const world = new World(5, new TestPathing(), { mapType: 'meadow', wealth: 4, civs: [a, b], powers: true, sites });
  world.silenceAi();
  return world;
};
const run = (world: World, seconds: number) => {
  for (let i = 0; i < seconds / TICK_DT; i++) world.update(TICK_DT);
};
const ready = (world: World) => (world.powerAt = [0, 0]);
const again = (world: World) => {
  const save = JSON.parse(JSON.stringify(world.serialize()));
  const copy = new World(save.seed, new TestPathing(), { mapType: save.mapType });
  copy.restore(save);
  return copy;
};
/** Troops of both sides on the spot, too far apart in rank to fight before the power falls. */
const field = (world: World) => {
  const put = (owner: Owner) => [0, 1, 2, 3].map((i) => world.placeStartingUnit(owner, 'spearman', 20 + i * 0.8, 20 + owner * 1.4)!);
  return [put(0), put(1)] as const;
};

describe('powers', () => {
  it('do something for every people, and rest afterwards', () => {
    for (const id of CIV_IDS) {
      expect(hasKey(`pow.${id}`) && hasKey(`powd.${id}`), id).toBe(true);
      const world = land(id);
      expect(world.usePower(0, 20, 20), id).toBe(false);
      ready(world);
      const [ours, theirs] = field(world);
      for (const unit of ours) unit.hp = 20;
      if (POWERS[id].raise) for (const unit of theirs) world.damageUnit(unit, 999, 0, null);
      const hall = world.buildings.find((b) => b.owner === 0)!;
      world.queueUnit(hall.id, 'villager');
      const look = () => JSON.stringify([world.units, world.clouds, world.buildings.map((b) => [b.hp, b.queue]), world.powerAt![0] > 0 ? 0 : 1].slice(0, 3));
      const before = look();
      expect(world.usePower(0, 21, 20.6), id).toBe(true);
      expect(look(), id).not.toBe(before);
      expect(world.usePower(0, 21, 20.6), id).toBe(false);
      expect(world.powerWait(0), id).toBe(POWERS[id].rest);
    }
  });

  it('hold, wake, frighten and heal as told', () => {
    const cats = land('cats');
    ready(cats);
    const [, asleep] = field(cats);
    cats.usePower(0, 21, 21);
    const at = asleep.map((u) => u.x);
    cats.update(TICK_DT);
    expect(asleep.every((u, i) => u.holdUntil > cats.time && u.x === at[i])).toBe(true);
    cats.damageUnit(asleep[0]!, 1, 0, null);
    expect(asleep[0]!.holdUntil).toBe(0);
    const geese = land('geese');
    ready(geese);
    const [, scared] = field(geese);
    geese.usePower(0, 21, 20);
    run(geese, 3);
    expect(scared.every((u) => Math.hypot(u.x - 21, u.z - 20) > 3.5)).toBe(true);
    const anolini = land('anolini');
    ready(anolini);
    const [ours] = field(anolini);
    ours[0]!.hp = 5;
    anolini.usePower(0, 21, 20);
    expect(ours[0]!.hp).toBeGreaterThan(30);
  });

  it('call guests who take no room and leave again', () => {
    const world = land('fidenza');
    ready(world);
    const people = world.population(0);
    const soldiers = world.getMilitary(0).length;
    world.usePower(0, 20, 20);
    expect(world.getMilitary(0).length).toBe(soldiers + POWERS.fidenza.call!.count);
    expect(world.population(0)).toBe(people);
    const copy = again(world);
    for (const w of [world, copy]) {
      run(w, POWERS.fidenza.lasts! + 2);
      expect(w.getMilitary(0).length).toBe(soldiers);
      expect(w.stats[0].unitsLost).toBe(0);
    }
  });

  it('survive a save in the middle, and older saves have none', () => {
    const world = land('salso');
    ready(world);
    const [ours] = field(world);
    world.usePower(0, 21, 20);
    const copy = again(world);
    expect(copy.powerWait(0)).toBeCloseTo(world.powerWait(0));
    expect(copy.clouds).toEqual(world.clouds);
    expect(copy.getUnit(ours[0]!.id)!.boonUntil).toBe(ours[0]!.boonUntil);
    const save = JSON.parse(JSON.stringify(world.serialize()));
    delete save.powers;
    copy.restore(save);
    expect(copy.usePower(0, 20, 20)).toBe(false);
    expect(land().powerWait(0)).toBe(FIRST_USE);
  });
});

describe('places in the middle', () => {
  it('can be reached from both sides on every kind of land', () => {
    for (const mapType of MAP_TYPES)
      for (let seed = 1; seed < 9; seed++) {
        const world = new World(seed * 977, new TestPathing(), { mapType, sites: true });
        expect(world.sites.length, mapType).toBeGreaterThan(1);
        const grid = world.walkBlocked.slice();
        for (const site of world.sites) {
          const { x, z } = site;
          expect(world.canPlace(0, 'house', x + SITE_YARD - 2, z, false)).toBe(false);
          for (const from of [world.getPlayerStart(), world.getAiStart()]) {
            const end = findPath(grid, 64, from.x + 4 * Math.sign(32 - from.x), from.z, x, z + 1.5, { partial: true }).at(-1)!;
            expect(Math.hypot(end.x - x, end.z - z), `${mapType} ${seed} ${site.kind}`).toBeLessThan(3);
          }
        }
      }
  });

  it('go to whoever stands there, give something, and survive a save', () => {
    const world = land('crown', 'crown', true);
    const mill = world.sites.find((s) => s.kind === 'mill')!;
    const post = (owner: Owner, n: number) => Array.from({ length: n }, (_, i) => world.placeStartingUnit(owner, 'militia', mill.x - 1.8 + i, mill.z + 1.8)!);
    const ours = post(0, 3);
    run(world, 4);
    expect(mill.holder).toBe(-1);
    expect(again(world).sites).toEqual(world.sites);
    run(world, 6);
    expect(mill.holder).toBe(0);
    const { food } = world.getBank(0);
    run(world, 10);
    expect(world.getBank(0).food).toBeGreaterThan(food + 7);
    for (const unit of ours) world.damageUnit(unit, 999, 1, null);
    post(1, 3);
    run(world, 16);
    expect(mill.holder).toBe(1);
  });

  it('win the match when all are held long enough', () => {
    const world = land('crown', 'crown', true);
    for (const site of world.sites) Object.assign(site, { holder: 0, sway: 1 });
    run(world, 2);
    expect(world.dominion?.owner).toBe(0);
    const copy = again(world);
    copy.silenceAi();
    run(copy, DOMINION + 1);
    expect(copy.winner).toBe(0);
    world.sites[0]!.holder = -1;
    run(world, 1);
    expect(world.dominion).toBeNull();
  });

  it('are absent unless asked for', () => {
    expect(new World(5, new TestPathing()).sites).toEqual([]);
  });
});
