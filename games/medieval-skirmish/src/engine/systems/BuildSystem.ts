import type { Simulation } from '../Simulation';
import type { Building, Team, TechId, Unit, UnitType } from '../../core/types';
import {
  AGE_COST,
  BUILDING_STATS,
  GARRISON_CAP,
  MAX_POP,
  RESEARCH_SECONDS,
  TECHS,
  TRAIN_SECONDS,
  UNIT_COST,
  UNIT_STATS,
} from '../../core/constants';
import { SIM_DT } from '../../core/constants';

/** Construction completion, training, research, age progression and garrison. */
export class BuildSystem {
  private readonly finalized = new Set<number>();
  private readonly garrisonData = new Map<number, { type: UnitType; hp: number; maxHp: number }>();

  constructor(private readonly sim: Simulation) {
    // Buildings that start complete (e.g. the initial town centre) are already
    // accounted for; never grant their pop cap twice.
    for (const b of sim.world.buildings) if (b.progress >= 1) this.finalized.add(b.id);
  }

  /** Export garrisoned units so a save can restore their type and HP. */
  exportGarrison(): Record<string, { type: UnitType; hp: number; maxHp: number }> {
    return Object.fromEntries(this.garrisonData.entries());
  }

  importGarrison(data: Record<string, { type: UnitType; hp: number; maxHp: number }> | undefined): void {
    this.garrisonData.clear();
    if (!data) return;
    for (const [id, payload] of Object.entries(data)) {
      const key = Number(id);
      if (Number.isFinite(key)) this.garrisonData.set(key, payload);
    }
  }

  /** Restored buildings must not be "finalized" again (it would add pop cap). */
  seedFinalized(): void {
    this.finalized.clear();
    for (const b of this.sim.world.buildings) {
      if (b.progress >= 1) this.finalized.add(b.id);
    }
  }

  reset(): void {
    this.finalized.clear();
    this.garrisonData.clear();
    for (const b of this.sim.world.buildings) if (b.progress >= 1) this.finalized.add(b.id);
  }

  private ownedComplete(team: Team, type: Building['type']): boolean {
    for (const b of this.sim.world.buildings) {
      if (b.alive && b.team === team && b.progress >= 1 && b.type === type) return true;
    }
    return false;
  }

  private queuedCount(team: Team): number {
    let n = 0;
    for (const b of this.sim.world.buildings) {
      if (b.alive && b.team === team) n += b.queue.length;
    }
    return n;
  }

  queueTrain(b: Building, type: UnitType): boolean {
    const sim = this.sim;
    const player = sim.player(b.team);
    const stats = UNIT_STATS[type];
    if (!b.alive || b.progress < 1 || player.age < stats.minAge) return false;
    if (stats.requiredBuilding && b.type !== stats.requiredBuilding) return false;
    if (player.pop + this.queuedCount(b.team) >= Math.min(MAX_POP, player.popCap)) return false;
    if (!sim.canAfford(b.team, UNIT_COST[type])) return false;
    sim.spend(b.team, UNIT_COST[type]);
    b.queue.push({ type, progress: 0, duration: TRAIN_SECONDS[type] });
    sim.emitSfx('command', b.team);
    return true;
  }

  startResearch(team: Team, tech: TechId): boolean {
    const sim = this.sim;
    const info = TECHS[tech];
    const player = sim.player(team);
    if (player.researching || player.age < info.age) return false;
    if (!this.ownedComplete(team, info.building)) return false;
    if (!sim.canAfford(team, info.cost)) return false;
    sim.spend(team, info.cost);
    player.researching = tech;
    player.researchProgress = 0;
    sim.emitSfx('command', team);
    return true;
  }

  advanceAge(team: Team): boolean {
    const sim = this.sim;
    const player = sim.player(team);
    if (player.age >= 2 || player.defeated) return false;
    const next = (player.age + 1) as 1 | 2;
    if (!sim.canAfford(team, AGE_COST[next]!)) return false;
    if (next === 1 && !this.ownedComplete(team, 'barracks')) return false;
    if (next === 2 && (!this.ownedComplete(team, 'barracks') || !this.ownedComplete(team, 'archeryRange'))) {
      return false;
    }
    sim.spend(team, AGE_COST[next]!);
    player.age = next;
    if (next === 1) player.feudalAt = sim.time;
    else player.castleAt = sim.time;
    sim.events.emit('ageUp', { team, age: next });
    sim.emitSfx('horn', team);
    sim.events.emit('toast', { text: `Age advanced to ${next === 1 ? 'Feudal' : 'Castle'} Age` });
    return true;
  }

  garrison(b: Building, ids: number[]): boolean {
    const sim = this.sim;
    if (!b.alive || b.progress < 1 || b.garrison.length + ids.length > GARRISON_CAP) return false;
    for (const id of ids) {
      const u = sim.world.get(id);
      if (!u || u.kind !== 'unit' || u.team !== b.team || !u.alive) return false;
    }
    for (const id of ids) {
      const u = sim.world.get(id) as Unit;
      sim.clearPath(u);
      u.selected = false;
      u.alive = false;
      this.garrisonData.set(id, { type: u.type, hp: u.hp, maxHp: u.maxHp });
      sim.world.remove(id);
      b.garrison.push(id);
    }
    sim.emitSfx('command', b.team);
    return true;
  }

  ungarrison(b: Building, count: number): Unit[] {
    const sim = this.sim;
    const spawned: Unit[] = [];
    const n = Math.min(count, b.garrison.length, GARRISON_CAP);
    for (let i = 0; i < n; i++) {
      const id = b.garrison.pop()!;
      const a = (id * 2.399963) % (Math.PI * 2);
      const data = this.garrisonData.get(id);
      const type = data?.type ?? 'villager';
      const u = sim.world.spawnUnit(
        type,
        b.x + Math.cos(a) * (b.radius + 0.6),
        b.z + Math.sin(a) * (b.radius + 0.6),
        b.team,
      );
      if (data && data.maxHp > 0) u.hp = Math.max(1, (data.hp / data.maxHp) * u.maxHp);
      u.homeId = b.id;
      u.task = { kind: 'idle' };
      this.garrisonData.delete(id);
      spawned.push(u);
    }
    if (spawned.length > 0) sim.emitSfx('command', b.team);
    return spawned;
  }

  step(dt: number = SIM_DT): void {
    const sim = this.sim;
    for (const b of sim.world.buildings) {
      if (!b.alive) continue;
      // Finalise a foundation that just reached 100%.
      if (b.progress >= 1 && !this.finalized.has(b.id)) {
        this.finalized.add(b.id);
        b.hp = b.maxHp;
        const p = sim.player(b.team);
        p.popCap = Math.min(MAX_POP, p.popCap + BUILDING_STATS[b.type].pop);
        p.score += 25;
        sim.events.emit('buildComplete', { id: b.id, team: b.team });
        sim.emitSfx('build', b.team);
      }

      if (b.progress < 1 || b.queue.length === 0) continue;
      const order = b.queue[0]!;
      order.progress += dt;
      if (order.progress < order.duration) continue;
      b.queue.shift();
      const player = sim.player(b.team);
      if (player.pop + 1 <= Math.min(MAX_POP, player.popCap)) {
        const x = b.rally?.x ?? b.x + Math.cos(idAngle(b.id)) * (b.radius + 1);
        const z = b.rally?.z ?? b.z + Math.sin(idAngle(b.id)) * (b.radius + 1);
        const u = sim.world.spawnUnit(order.type, x, z, b.team);
        u.homeId = b.id;
        player.pop++;
        if (sim.hasTech(b.team, 'loom') && order.type === 'villager') {
          u.maxHp += 15;
          u.hp += 15;
        }
        if (b.rally) {
          u.task = { kind: 'move', x: b.rally.x, z: b.rally.z };
          sim.requestPath(u, b.rally.x, b.rally.z);
        }
        sim.emitSfx('train', b.team);
      } else {
        // Population cap was reached while training: refund the order.
        sim.refund(b.team, UNIT_COST[order.type]);
      }
    }

    for (let team = 0; team < 3; team++) {
      const player = sim.player(team as Team);
      if (!player.researching) continue;
      player.researchProgress += dt;
      if (player.researchProgress < RESEARCH_SECONDS) continue;
      const tech = player.researching as TechId;
      sim.addTech(team as Team, tech);
      player.researching = null;
      player.researchProgress = 0;
      if (tech === 'loom') {
        for (const u of sim.world.units) {
          if (u.alive && u.team === team && u.type === 'villager') {
            u.maxHp += 15;
            u.hp += 15;
          }
        }
      }
      sim.emitSfx('train', team as Team);
      sim.events.emit('toast', { text: `${TECHS[tech].name} researched` });
    }
  }
}

function idAngle(id: number): number {
  return (id * 2.399963) % (Math.PI * 2);
}
