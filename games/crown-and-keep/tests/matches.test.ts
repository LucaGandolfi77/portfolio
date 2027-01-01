/** Whole matches played by a script. Long, so it only runs on request: `npm run matches`. */
import { describe, expect, it } from 'vitest';
import { BEGINNER, Bot, CASUAL } from '../dev/bot';
import { type CampaignLevel, atLevel } from '../src/campaign/level';
import { ScenarioRunner } from '../src/campaign/ScenarioRunner';
import { MISSIONS, createScenarioWorld } from '../src/campaign/scenarios';
import { TICK_DT } from '../src/core/config';
import { AI_PROFILES, type AIDifficulty, type Temper } from '../src/core/difficulty';
import type { MapType, Owner } from '../src/core/types';
import { MAP_TYPES, parseMapSize } from '../src/core/map';
import { CIV_IDS, parseCiv } from '../src/core/civs';
import { World } from '../src/sim/World';
import { TestPathing } from './helpers';

const on = process.env.MATCHES ?? '';
const LIMIT = Number(process.env.LIMIT ?? 45) * 60;
/** `PLAIN=1`: without powers and without places to hold, as before 0.6. */
const extras = { powers: !process.env.PLAIN, sites: !process.env.PLAIN };
const line = (w: World) =>
  w.sides.map((o) => `${o ? 'rival' : 'player'} age ${w.getBank(o).age} people ${w.fallen.has(o) ? 'OUT' : w.population(o)} killed ${w.stats[o].unitsKilled}`).join(' | ');

const w0 = (world: World): readonly Owner[] => world.sides;

async function play(world: World, bot: Bot | null, each: () => boolean, limit = LIMIT): Promise<string> {
  const ages: Record<string, string> = {};
  while (!world.gameOver && world.time < limit) {
    world.update(TICK_DT);
    bot?.update(TICK_DT);
    world.events.length = 0;
    await Promise.resolve();
    await Promise.resolve();
    for (const o of w0(world)) ages[`${o}.${world.getBank(o).age}`] ??= (world.time / 60).toFixed(1);
    if (each()) break;
  }
  return Object.entries(ages).filter(([k]) => !k.endsWith('.1')).map(([k, v]) => `${k}@${v}`).join(' ');
}

/** `LEVEL=legend`: every mission at that level. `BOT=beginner` or `BOT=casual`: who plays it. */
const HANDS = { beginner: BEGINNER, casual: CASUAL } as Record<string, typeof CASUAL>;
describe.runIf(on.includes('campaign'))('campaign', () => {
  for (const written of (process.env.TALES ?? 'crown,recipe').split(',').flatMap((tale) => MISSIONS[tale as 'crown']).filter((m) => !process.env.ONLY || process.env.ONLY.split(',').includes(m.id)))
    for (const skilled of process.env.BOT || process.env.LEVEL ? [true] : [true, false])
      it(`${written.id} ${skilled ? 'played' : 'ignored'}`, async () => {
        const scenario = atLevel(written, (process.env.LEVEL ?? 'story') as CampaignLevel);
        const world = createScenarioWorld(scenario, new TestPathing());
        const runner = new ScenarioRunner(scenario);
        let clock = 0;
        let how = '';
        const ages = await play(world, skilled ? new Bot(world, HANDS[process.env.BOT ?? ''] ?? ((process.env.BOT as AIDifficulty) || 'brutal'), scenario) : null, () => {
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

/** `SIZE=128 PLAYERS=4 TEMPERS=guardian,warlike,warlike`: larger lands and more sides. `BOT=casual`: a player as slow as a person. */
const lands = { size: parseMapSize(Number(process.env.SIZE)), players: Number(process.env.PLAYERS ?? 2), tempers: ['warlike', ...(process.env.TEMPERS?.split(',') ?? [])] as Temper[] };
/** `TUNE='{"waveDelay":0.7}'`: tries other numbers for the levels being played, to tune them. */
if (process.env.TUNE) for (const level of (process.env.LEVELS ?? '').split(',') as AIDifficulty[]) Object.assign(AI_PROFILES[level], JSON.parse(process.env.TUNE));
describe.runIf(on.includes('skirmish'))('skirmish', () => {
  for (const map of (process.env.MAPS?.split(',') ?? MAP_TYPES) as readonly MapType[])
    for (const level of (process.env.LEVELS ?? 'easy,normal,hard').split(',') as AIDifficulty[])
      for (const seed of (process.env.SEEDS ?? '11,12').split(',').map(Number))
        it(`${map} ${level} ${seed}`, async () => {
          const world = new World(seed * 97 + map.length, new TestPathing(), { difficulty: level, mapType: map, ...lands, ...extras });
          // Warbands sent at each side, and when each rival fell.
          const hunts = [0, 0, 0, 0];
          const last: Array<Owner | null> = [null, null, null, null];
          const out: string[] = [];
          let most = 0;
          const began = performance.now();
          const ages = await play(world, new Bot(world, HANDS[process.env.BOT ?? ''] ?? ((process.env.BOT as AIDifficulty) ?? 'hard')), () => {
            for (const o of world.sides) {
              const now = world.mindOf(o)?.hunting ?? null;
              if (now !== null && now !== last[o]) hunts[now]!++;
              last[o] = now;
              if (world.fallen.has(o) && !out.some((f) => f.startsWith(`${o}@`))) out.push(`${o}@${(world.time / 60).toFixed(0)}`);
            }
            most = Math.max(most, world.units.length);
            return false;
          });
          console.log(`MATCH ${map} ${level} ${world.gameOver ? (world.winner === 0 ? 'player' : 'rival ') : 'NOBODY'} ${world.summary?.reason ?? ''} ${(world.time / 60).toFixed(1)} min  ${line(world)}  ${ages} hunts ${hunts} fell ${out} most ${most} ms/tick ${((performance.now() - began) / world.tick).toFixed(2)}`);
        }, 600000);
});

/** Every people against the Azure Crown, from both sides, or against whoever VERSUS names. */
describe.runIf(on.includes('peoples'))('peoples', () => {
  const other = parseCiv(process.env.VERSUS);
  for (const civ of (process.env.CIVS?.split(',') ?? CIV_IDS).map(parseCiv))
    for (const side of [0, 1] as const)
      for (const seed of (process.env.SEEDS ?? '1,2,3').split(',').map(Number))
        it(`${civ} ${side} ${seed}`, async () => {
          const world = new World(seed * 131, new TestPathing(), { difficulty: 'hard', mapType: MAP_TYPES[seed % MAP_TYPES.length]!, civs: side ? [other, civ] : [civ, other], ...extras });
          const ages = await play(world, new Bot(world, 'hard'), () => false);
          const how = !world.gameOver ? 'DRAW' : world.winner === side ? 'WON' : 'lost';
          console.log(`PEOPLES ${civ} ${side} ${seed} ${how} ${world.summary?.reason ?? ''} ${(world.time / 60).toFixed(1)} ${line(world)} ${ages}`);
        }, 600000);
});
