import type { World } from '../sim/World';
import { clockText, t } from '../core/i18n';
import type { CivId } from '../core/civs';
import type { ObjectiveSpec, ObjectiveState, Scenario, ScenarioContext, ScenarioStatus } from './types';

function progress(spec: ObjectiveSpec, world: World, ctx: ScenarioContext): { current: number; target: number } {
  switch (spec.kind) {
    case 'selectKind':
      return { current: ctx.selectedKinds.has(spec.unit) ? 1 : 0, target: 1 };
    case 'working': {
      const n = world.getVillagers(0).filter((u) => u.task?.type === 'gather' || u.task?.type === 'build').length;
      return { current: Math.min(n, spec.count), target: spec.count };
    }
    case 'gather':
      return { current: Math.min(world.stats[0].gathered[spec.resource], spec.amount), target: spec.amount };
    case 'bank':
      return { current: Math.min(Math.floor(world.getBank(0)[spec.resource]), spec.amount), target: spec.amount };
    case 'raze':
      return { current: Math.min(world.stats[0].razed[spec.building] ?? 0, spec.count), target: spec.count };
    case 'units':
      return {
        current: Math.min(world.getUnits(0).filter((u) => u.kind === spec.unit).length, spec.count),
        target: spec.count,
      };
    case 'army':
      return { current: Math.min(world.getMilitary(0).length, spec.count), target: spec.count };
    case 'population':
      return { current: Math.min(world.population(0), spec.count), target: spec.count };
    case 'buildings':
      return { current: Math.min(world.countBuildings(0, spec.building, true), spec.count), target: spec.count };
    case 'age':
      return { current: Math.min(world.getBank(0).age, spec.age), target: spec.age };
    case 'research':
      return { current: world.hasTech(0, spec.tech) ? 1 : 0, target: 1 };
    case 'kills':
      return { current: Math.min(world.stats[0].unitsKilled, spec.count), target: spec.count };
    case 'survive':
      return { current: Math.min(Math.floor(world.time), spec.seconds), target: spec.seconds };
    case 'destroyTownCenter': {
      const alive = world.buildings.some((b) => b.owner === 1 && b.kind === 'towncenter' && b.destroyedAt < 0);
      return { current: alive ? 0 : 1, target: 1 };
    }
    case 'groupAssigned':
      return { current: Math.min(ctx.filledGroups, 1), target: 1 };
  }
}

/** What to do, in the words of the people who has to do it. */
export function objectiveText(spec: ObjectiveSpec, civ: CivId = 'crown'): string {
  const key = `o.${spec.kind}`;
  switch (spec.kind) {
    case 'selectKind':
      return t(key, { unit: `$u.${spec.unit}` });
    case 'gather':
    case 'bank':
      return t(key, { n: spec.amount, res: t(`res.${spec.resource}`).toLowerCase() });
    case 'units':
      return t(key, { n: spec.count, unit: civ === 'crown' ? `$u.${spec.unit}` : `$u.${civ}.${spec.unit}` });
    case 'buildings':
      if (spec.building === 'monument') return t('o.monument', { building: `$mon.${civ}` });
      return t(key, { n: spec.count, building: `$b.${spec.building}` });
    case 'raze':
      return t(key, { n: spec.count, building: `$b.${spec.building}` });
    case 'age':
      return t(key, { age: `$age.${spec.age}` });
    case 'research':
      return t(key, { tech: `$t.${spec.tech}` });
    case 'survive':
      return t(key, { time: clockText(spec.seconds) });
    case 'destroyTownCenter':
    case 'groupAssigned':
      return t(key);
    default:
      return t(key, { n: spec.count });
  }
}

/**
 * Evaluates a scenario's objectives from world state alone, so a mission that is
 * saved and restored mid-way resumes with the correct progress.
 * Objectives are sticky: once met they stay met (e.g. a house later destroyed).
 */
export class ScenarioRunner {
  readonly scenario: Scenario;
  private readonly met: boolean[];

  constructor(scenario: Scenario) {
    this.scenario = scenario;
    this.met = scenario.objectives.map(() => false);
  }

  /** Which objectives have been met so far (for the autosave). */
  snapshot(): boolean[] {
    return [...this.met];
  }

  /** Restore met flags from a save; ignores anything that does not match this scenario. */
  load(flags: unknown): void {
    if (!Array.isArray(flags) || flags.length !== this.met.length) return;
    flags.forEach((value, index) => {
      this.met[index] = value === true;
    });
  }

  /** One star for winning, one for every extra objective, one for being quick. */
  stars(time: number): number {
    const extras = this.scenario.objectives.every((spec, i) => !spec.optional || this.met[i]);
    return 1 + (extras ? 1 : 0) + (time <= this.scenario.par ? 1 : 0);
  }

  evaluate(world: World, ctx: ScenarioContext): ScenarioStatus {
    const specs = this.scenario.objectives;
    const objectives: ObjectiveState[] = specs.map((spec, index) => {
      const { current, target } = progress(spec, world, ctx);
      if (current >= target) this.met[index] = true;
      return {
        text: objectiveText(spec, world.civs[0]),
        hint: spec.hint && t(spec.hint),
        optional: !!spec.optional,
        showCount: target > 1 && spec.kind !== 'age' && spec.kind !== 'survive',
        done: this.met[index]!,
        current: this.met[index] ? target : current,
        target,
      };
    });
    const required = objectives.filter((o) => !o.optional);
    const complete = required.length > 0 && required.every((o) => o.done);
    const activeIndex = objectives.findIndex((o) => !o.optional && !o.done);
    const limit = this.scenario.timeLimit;
    const timeLeft = limit ? Math.max(0, limit - world.time) : null;
    const bereft = !complete && world.getVillagers(0).length < (this.scenario.keepVillagers ?? 0);
    return { objectives, activeIndex, complete, bereft, timedOut: !complete && timeLeft === 0, timeLeft };
  }
}
