/** Whole matches played by a script. Long, so it only runs on request: `npm run matches`. */
import { describe, expect, it } from 'vitest';
import { Bot } from '../dev/bot';
import { ScenarioRunner } from '../src/campaign/ScenarioRunner';
import { MISSIONS, createScenarioWorld } from '../src/campaign/scenarios';
import { TICK_DT } from '../src/core/config';
import { MAP_TYPES } from '../src/core/map';
import type { AIDifficulty } from '../src/core/difficulty';
import { CIV_IDS, parseCiv } from '../src/core/civs';
import { World } from '../src/sim/World';
import { TestPathing } from './helpers';

const on = process.env.MATCHES ?? '';
const LIMIT = Number(process.env.LIMIT ?? 45) * 60;
/** `PLAIN=1`: without powers and without places to hold, as before 0.6. */
const extras = { powers: !process.env.PLAIN, sites: !process.env.PLAIN };
const line = (w: World) =>
  [0, 1].map((o) => `${o ? 'rival' : 'player'} age ${w.getBank(o as 0 | 1).age} people ${w.population(o as 0 | 1)} killed ${w.stats[o as 0 | 1].unitsKilled}`).join(' | ');

async function play(world: World, bot: Bot | null, each: () => boolean, limit = LIMIT): Promise<string> {
  const ages: Record<string, string> = {};
  while (!world.gameOver && world.time < limit) {
    world.update(TICK_DT);
    bot?.update(TICK_DT);
    world.events.length = 0;
    await Promise.resolve();
    await Promise.resolve();
    for (const o of [0, 1] as const) ages[`${o}.${world.getBank(o).age}`] ??= (world.time / 60).toFixed(1);
    if (each()) break;
  }
  return Object.entries(ages).filter(([k]) => !k.endsWith('.1')).map(([k, v]) => `${k}@${v}`).join(' ');
}

describe.runIf(on.includes('campaign'))('campaign', () => {
  for (const scenario of (process.env.TALES ?? 'crown,recipe').split(',').flatMap((tale) => MISSIONS[tale as 'crown']).filter((m) => !process.env.ONLY || process.env.ONLY.split(',').includes(m.id)))
    for (const skilled of [true, false])
      it(`${scenario.id} ${skilled ? 'played' : 'ignored'}`, async () => {
        const world = createScenarioWorld(scenario, new TestPathing());
        const runner = new ScenarioRunner(scenario);
        let clock = 0;
        let how = '';
        const ages = await play(world, skilled ? new Bot(world, 'hard', scenario) : null, () => {
          if ((clock += TICK_DT) < 0.5) return false;
          clock = 0;
          const s = runner.evaluate(world, { selectedKinds: new Set(), filledGroups: 0 });
          how = s.complete ? 'WON' : s.timedOut ? 'lost: time' : s.bereft ? 'lost: villagers' : '';
          return !!how;
        }, scenario.timeLimit ? scenario.timeLimit + 10 : LIMIT);
        const s = runner.evaluate(world, { selectedKinds: new Set(), filledGroups: 0 });
        console.log(`${scenario.id} ${skilled ? 'played ' : 'ignored'} ${how || (world.gameOver ? (world.winner === 0 ? 'WON' : 'lost') : 'undecided')} ${(world.time / 60).toFixed(1)} min  ${line(world)}  ${s.objectives.map((o) => `${o.current}/${o.target}${o.optional ? '*' : ''}`).join(' ')} ${ages}`);
        if (skilled) expect(how === 'WON' || world.winner === 0).toBe(true);
      }, 600000);
});

describe.runIf(on.includes('skirmish'))('skirmish', () => {
  for (const map of MAP_TYPES)
    for (const level of (process.env.LEVELS ?? 'easy,normal,hard').split(',') as AIDifficulty[])
      for (const seed of [11, 12])
        it(`${map} ${level} ${seed}`, async () => {
          const world = new World(seed * 97 + map.length, new TestPathing(), { difficulty: level, mapType: map, ...extras });
          const ages = await play(world, new Bot(world, (process.env.BOT as AIDifficulty) ?? 'normal'), () => false);
          console.log(`${map} ${level} ${world.gameOver ? (world.winner === 0 ? 'player' : 'rival ') : 'NOBODY'} ${(world.time / 60).toFixed(1)} min  ${line(world)}  ${ages}`);
        }, 600000);
});

/** Every people against the Azure Crown, from both sides, or against whoever VERSUS names. */
describe.runIf(on.includes('peoples'))('peoples', () => {
  const other = parseCiv(process.env.VERSUS);
  for (const civ of (process.env.CIVS?.split(',') ?? CIV_IDS).map(parseCiv))
    for (const side of [0, 1] as const)
      for (const seed of (process.env.SEEDS ?? '1,2,3').split(',').map(Number))
        it(`${civ} ${side} ${seed}`, async () => {
          const world = new World(seed * 131, new TestPathing(), { difficulty: 'normal', mapType: MAP_TYPES[seed % MAP_TYPES.length]!, civs: side ? [other, civ] : [civ, other], ...extras });
          const ages = await play(world, new Bot(world, 'normal'), () => false);
          const how = !world.gameOver ? 'DRAW' : world.winner === side ? 'WON' : 'lost';
          console.log(`PEOPLES ${civ} ${side} ${seed} ${how} ${world.summary?.reason ?? ''} ${(world.time / 60).toFixed(1)} ${line(world)} ${ages}`);
        }, 600000);
});
