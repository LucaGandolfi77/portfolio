import { describe, expect, it } from 'vitest';
import { hasKey } from '../src/core/i18n';
import { ScenarioRunner, objectiveText } from '../src/campaign/ScenarioRunner';
import { CAMPAIGN_KEY, loadProgress, recordMissionWin } from '../src/campaign/progress';
import { ALL_SCENARIOS, CAMPAIGN, MISSIONS, TALES, TUTORIAL, taleOf, createScenarioWorld, findScenario, nextMission } from '../src/campaign/scenarios';
import type { ScenarioContext } from '../src/campaign/types';
import { TestPathing, makeWorld, run } from './helpers';
import type { UnitKind } from '../src/core/types';

const ctx = (kinds: UnitKind[] = [], filledGroups = 0): ScenarioContext => ({ selectedKinds: new Set(kinds), filledGroups });

function memoryStorage() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
}

describe('scenario definitions', () => {
  it('have unique ids, briefings and at least one required objective', () => {
    expect(new Set(ALL_SCENARIOS.map((s) => s.id)).size).toBe(ALL_SCENARIOS.length);
    for (const s of ALL_SCENARIOS) {
      for (const part of ['', '.1', '.2', '.end']) expect(hasKey(`s.${s.id}${part}`), s.id + part).toBe(true);
      for (const o of s.objectives) expect(objectiveText(o)).not.toMatch(/^o\.|\{|undefined/);
      expect(s.objectives.some((o) => !o.optional)).toBe(true);
      expect(findScenario(s.id)).toBe(s);
    }
    expect(findScenario('nope')).toBeNull();
    for (const tale of TALES) {
      const missions = MISSIONS[tale];
      expect(nextMission(missions[0]!.id)).toBe(missions[1]);
      expect(nextMission(missions.at(-1)!.id)).toBeNull();
      for (const m of missions) expect(taleOf(m.id)).toBe(tale);
    }
    expect(taleOf('tutorial')).toBeNull();
    expect(new Set(MISSIONS.recipe.map((m) => m.civs![0])).size).toBe(MISSIONS.recipe.length);
    for (const m of MISSIONS.recipe) expect(hasKey(`lore.${m.id}`) && m.civs!.length === 2, m.id).toBe(true);
  });

  it('every tutorial step carries a hint', () => {
    for (const o of TUTORIAL.objectives) expect(o.hint && hasKey(o.hint), o.kind).toBeTruthy();
  });

  it('builds a valid world for every scenario and none starts already won', () => {
    for (const s of ALL_SCENARIOS) {
      const w = createScenarioWorld(s, new TestPathing());
      expect(w.scenarioId).toBe(s.id);
      expect(w.difficulty).toBe(s.difficulty);
      expect(w.countBuildings(0, 'towncenter', true)).toBe(1);
      const status = new ScenarioRunner(s).evaluate(w, ctx());
      expect(status.complete, s.id).toBe(false);
      for (const b of s.start.buildings ?? []) expect(w.countBuildings(0, b, true), `${s.id}:${b}`).toBeGreaterThanOrEqual(1);
      const theirs = (kind: string) => w.buildings.filter((b) => b.owner === 1 && b.kind === kind).length;
      for (const b of new Set(s.start.enemyBuildings ?? [])) expect(theirs(b), `${s.id}: rival ${b}`).toBeGreaterThanOrEqual(s.start.enemyBuildings!.filter((x) => x === b).length);
      for (const o of s.objectives) if (o.kind === 'raze') expect(theirs(o.building), `${s.id}: to raze`).toBeGreaterThanOrEqual(o.count);
      for (const u of s.start.units ?? []) expect(w.getUnits(0).filter((x) => x.kind === u.kind).length).toBeGreaterThanOrEqual(u.count);
      if (s.start.age) expect(w.getBank(0).age).toBe(s.start.age);
      for (const [r, n] of Object.entries(s.start.resources ?? {})) expect(w.getBank(0)[r as 'food']).toBe(n);
    }
  });
});

describe('scenario runner', () => {
  it('derives tutorial progress from real play', async () => {
    const w = createScenarioWorld(TUTORIAL, new TestPathing());
    const runner = new ScenarioRunner(TUTORIAL);
    expect(runner.evaluate(w, ctx()).activeIndex).toBe(0);
    expect(runner.evaluate(w, ctx(['villager'])).activeIndex).toBe(1);

    const tc = w.getCompletedBuildings(0, 'towncenter')[0]!;
    const tree = w.findNearestResource(0, 'wood', tc.x, tc.z, 30)!;
    w.orderGather(w.getVillagers(0).map((v) => v.id), tree.id);
    await run(w, 2);
    expect(runner.evaluate(w, ctx(['villager'])).objectives[1]!.done).toBe(true);
    await run(w, 90);
    const status = runner.evaluate(w, ctx());
    expect(status.objectives[0]!.done).toBe(true); // sticky even though nothing is selected now
    expect(status.objectives[2]!.done).toBe(true);
    expect(status.complete).toBe(false);
  });

  it('survive, destroyTownCenter and kills objectives follow the world', () => {
    const watch = CAMPAIGN.find((s) => s.id === 'border-watch')!;
    const w = createScenarioWorld(watch, new TestPathing());
    const r = new ScenarioRunner(watch);
    expect(r.evaluate(w, ctx()).complete).toBe(false);
    w.time = 421;
    const s = r.evaluate(w, ctx());
    expect(s.complete).toBe(true); // optional kills not required
    expect(s.objectives[1]!.done).toBe(false);

    const raid = CAMPAIGN.find((x) => x.id === 'banner-raid')!;
    const w2 = createScenarioWorld(raid, new TestPathing());
    const r2 = new ScenarioRunner(raid);
    expect(r2.evaluate(w2, ctx()).complete).toBe(false);
    for (const b of w2.buildings) if (b.owner === 1 && b.kind === 'towncenter') b.destroyedAt = 3;
    expect(r2.evaluate(w2, ctx()).complete).toBe(true);
  });

  it('the garden and the flour can be won by doing what they ask', async () => {
    const garden = findScenario('r-garden')!;
    const w = createScenarioWorld(garden, new TestPathing());
    w.silenceAi();
    const r = new ScenarioRunner(garden);
    const fell = async (kind: 'mill' | 'house') => {
      const target = w.buildings.find((b) => b.owner === 1 && b.kind === kind && b.destroyedAt < 0)!;
      target.hp = 1;
      const ram = w.placeStartingUnit(0, 'ram', target.x - 3, target.z + 3)!;
      w.orderAttack([ram.id], target.id);
      for (let i = 0; i < 40 && target.destroyedAt < 0; i++) await run(w, 1);
      expect(target.destroyedAt, kind).toBeGreaterThanOrEqual(0);
      w.units.splice(w.units.indexOf(ram), 1); // before it looks for something else to knock down
    };
    await fell('mill');
    expect(r.evaluate(w, ctx()).complete).toBe(false);
    while ((w.stats[0].razed.house ?? 0) < 2) await fell('house'); // a ram may take the one next door as well
    expect(r.evaluate(w, ctx()).complete).toBe(true);
    expect(w.gameOver).toBe(false);

    const flour = findScenario('r-flour')!;
    const w2 = createScenarioWorld(flour, new TestPathing());
    const r2 = new ScenarioRunner(flour);
    for (let i = 0; i < 6; i++) expect(w2.placeStartingBuilding(0, 'farm'), 'room for the fields').toBeTruthy();
    expect(r2.evaluate(w2, ctx()).complete).toBe(false);
    w2.getBank(0).food = 1500;
    expect(r2.evaluate(w2, ctx()).complete).toBe(true);
  });

  it('reports a timeout once the limit passes without completion', () => {
    const raid = CAMPAIGN.find((x) => x.id === 'banner-raid')!;
    const w = createScenarioWorld(raid, new TestPathing());
    const r = new ScenarioRunner(raid);
    w.time = raid.timeLimit! - 5;
    expect(r.evaluate(w, ctx()).timedOut).toBe(false);
    w.time = raid.timeLimit! + 1;
    expect(r.evaluate(w, ctx()).timedOut).toBe(true);
  });

  it('declaring victory ends the match with an objective reason', () => {
    const w = makeWorld();
    w.declareVictory(0, 'objective');
    expect(w.gameOver).toBe(true);
    expect(w.winner).toBe(0);
    expect(w.summary?.reason).toBe('objective');
  });

  it('a mission and its grace period survive a save round trip', () => {
    const s = CAMPAIGN[1]!;
    const w = createScenarioWorld(s, new TestPathing());
    const copy = createScenarioWorld(s, new TestPathing());
    copy.restore(JSON.parse(JSON.stringify(w.serialize())));
    expect(copy.scenarioId).toBe(s.id);
    expect(copy.aiGrace).toBe(s.aiGrace);
  });

  it('the AI honours the grace period: no wave before it ends', async () => {
    const w = createScenarioWorld(TUTORIAL, new TestPathing());
    await run(w, 400);
    expect(w.aiController.wavesSent).toBe(0);
    expect(w.getMilitary(1).length).toBeGreaterThanOrEqual(0);
  });
});

describe('tutorial is completable', () => {
  it('a scripted player finishes every step', async () => {
    const w = createScenarioWorld(TUTORIAL, new TestPathing());
    const runner = new ScenarioRunner(TUTORIAL);
    const tc = w.getCompletedBuildings(0, 'towncenter')[0]!;
    const tree = w.findNearestResource(0, 'wood', tc.x, tc.z, 30)!;
    const [v1, v2, v3] = w.getVillagers(0);
    w.orderGather([v1!.id, v2!.id], tree.id);
    expect(w.queueUnit(tc.id, 'villager')).toBe(true);
    expect(w.queueUnit(tc.id, 'villager')).toBe(true);
    const houseSpot = w.findBuildSpot(0, 'house', tc.x, tc.z, 10)!;
    w.placeBuilding(0, 'house', houseSpot.tx, houseSpot.tz, [v3!.id], false);
    runner.evaluate(w, ctx(['villager']));
    await run(w, 45);
    const barracksSpot = w.findBuildSpot(0, 'barracks', tc.x - 4, tc.z + 4, 12)!;
    const barracks = w.placeBuilding(0, 'barracks', barracksSpot.tx, barracksSpot.tz, [v3!.id, v2!.id], false)!;
    expect(barracks).toBeTruthy();
    await run(w, 80);
    const done = w.getCompletedBuildings(0, 'barracks')[0]!;
    expect(done).toBeTruthy();
    w.queueUnit(done.id, 'militia');
    w.queueUnit(done.id, 'spearman');
    await run(w, 40);
    w.addResource(0, 'food', 600); // stands in for farming/berries
    expect(w.researchAge(tc.id)).toBe(true);
    await run(w, 120);
    const status = runner.evaluate(w, ctx(['villager'], 1));
    const open = status.objectives.filter((o) => !o.done).map((o) => o.text);
    expect(open).toEqual([]);
    expect(status.complete).toBe(true);
  });
});

describe('gathering regression', () => {
  it('a villager sent to a tree buried in the forest gathers from another one instead of freezing', async () => {
    // On this map the 2nd and 3rd nearest trees are unreachable interior trees.
    const probe = createScenarioWorld(TUTORIAL, new TestPathing());
    const v0 = probe.getVillagers(0)[0]!;
    const trees = [...probe.nodes.values()]
      .filter((n) => n.resource === 'wood')
      .sort((a, b) => Math.hypot(a.x - v0.x, a.z - v0.z) - Math.hypot(b.x - v0.x, b.z - v0.z))
      .slice(0, 6);
    for (const tree of trees) {
      const w = createScenarioWorld(TUTORIAL, new TestPathing());
      w.orderGather([w.getVillagers(0)[0]!.id], tree.id);
      await run(w, 75);
      expect(w.stats[0].gathered.wood, `tree ${tree.id}`).toBeGreaterThan(0);
    }
  });
});

describe('campaign progress', () => {
  it('records wins, keeps the best time and tolerates corrupt data', () => {
    const store = memoryStorage();
    expect(loadProgress(store)).toEqual({});
    recordMissionWin('a', 500, store, 1);
    recordMissionWin('a', 700, store, 2);
    recordMissionWin('a', 450, store, 3);
    expect(loadProgress(store).a).toEqual({ bestTime: 450, completedAt: 3, stars: 1 });
    store.setItem(CAMPAIGN_KEY, '[1,2');
    expect(loadProgress(store)).toEqual({});
    store.setItem(CAMPAIGN_KEY, JSON.stringify({ x: { bestTime: 'soon' }, y: { bestTime: 90 } }));
    expect(Object.keys(loadProgress(store))).toEqual(['y']);
    expect(loadProgress(null)).toEqual({});
  });
});

describe('mission start populations', () => {
  it('never start above their population cap', () => {
    for (const s of ALL_SCENARIOS) {
      const w = createScenarioWorld(s, new TestPathing());
      expect(w.population(0), s.id).toBeLessThanOrEqual(w.popCap(0));
    }
  });
});

describe('mission persistence', () => {
  it('objectives already met stay met after snapshot and load into a new runner', () => {
    const w = createScenarioWorld(TUTORIAL, new TestPathing());
    const a = new ScenarioRunner(TUTORIAL);
    a.evaluate(w, ctx(['villager'], 1));
    const flags = JSON.parse(JSON.stringify(a.snapshot()));
    const b = new ScenarioRunner(TUTORIAL);
    b.load(flags);
    const status = b.evaluate(w, ctx());
    expect(status.objectives[0]!.done).toBe(true);
    expect(status.activeIndex).toBe(1);
    b.load([true]); // wrong length is ignored
    b.load('garbage');
    expect(b.evaluate(w, ctx()).objectives[0]!.done).toBe(true);
  });
});

describe('mission playability', () => {
  it('Border Watch: the AI really attacks a passive player, who survives the first minutes', async () => {
    const watch = CAMPAIGN.find((s) => s.id === 'border-watch')!;
    const w = createScenarioWorld(watch, new TestPathing());
    await run(w, 300);
    expect(w.aiController.wavesSent).toBeGreaterThanOrEqual(1);
    expect(w.gameOver).toBe(false);
    expect(w.getMilitary(0).length + w.getVillagers(0).length).toBeGreaterThan(0);
  });

  it('Banner Raid: a player who keeps reinforcing the attack can take the enemy Town Center in time', async () => {
    const raid = CAMPAIGN.find((s) => s.id === 'banner-raid')!;
    const w = createScenarioWorld(raid, new TestPathing());
    const runner = new ScenarioRunner(raid);
    const enemyTc = w.buildings.find((b) => b.owner === 1 && b.kind === 'towncenter')!;
    const sent = new Set<number>();
    const attack = () => {
      const fresh = w.getMilitary(0).filter((u) => !sent.has(u.id)).map((u) => u.id);
      fresh.forEach((id) => sent.add(id));
      if (fresh.length) w.orderMove(fresh, enemyTc.x - 3, enemyTc.z, true);
    };
    attack();
    let status = runner.evaluate(w, ctx());
    for (let t = 0; t < raid.timeLimit! && !status.complete && !w.gameOver; t += 10) {
      await run(w, 10);
      for (const [kind, unit] of [['barracks', 'militia'], ['barracks', 'spearman'], ['archery', 'archer']] as const) {
        const b = w.getCompletedBuildings(0, kind)[0];
        if (b && b.queue.length < 2) w.queueUnit(b.id, unit);
      }
      attack();
      status = runner.evaluate(w, ctx());
    }
    expect(w.gameOver && w.winner === 1, 'player was wiped out').toBe(false);
    expect(status.complete, `TC alive at ${Math.floor(w.time)}s`).toBe(true);
  });
});

describe('mission start layout', () => {
  it('no starting unit is boxed in by the starting buildings', async () => {
    const { findPath } = await import('../src/worker/pathfinder');
    for (const s of ALL_SCENARIOS) {
      const w = createScenarioWorld(s, new TestPathing());
      const blocked = (w as unknown as { walkBlocked: Uint8Array }).walkBlocked;
      for (const u of w.getUnits(0)) {
        const path = findPath(blocked, 64, u.x, u.z, 32, 32, { maxNodes: 64 * 64 * 2 });
        expect(path.length, `${s.id} ${u.kind} at ${u.x.toFixed(1)},${u.z.toFixed(1)}`).toBeGreaterThan(0);
      }
    }
  });
});
