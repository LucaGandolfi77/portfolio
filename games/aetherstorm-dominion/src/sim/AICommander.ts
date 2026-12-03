import { BUILDINGS, FACTIONS } from '../data/factions';
import { SimWorld } from './SimWorld';

export class AICommander {
  private readonly cooldownByPlayer = new Map<number, number>();

  step(world: SimWorld, dt: number): void {
    for (const p of world.players) {
      if (!p.isAI || world.winnerId !== null) continue;
      const cd = (this.cooldownByPlayer.get(p.id) ?? 0) - dt;
      if (cd > 0) {
        this.cooldownByPlayer.set(p.id, cd);
        continue;
      }
      const interval = p.aiDifficulty === 'scout' ? 3.2 : p.aiDifficulty === 'veteran' ? 1.8 : 1.1;
      this.cooldownByPlayer.set(p.id, interval);
      this.evaluatePlayer(world, p.id);
    }
  }

  private evaluatePlayer(world: SimWorld, playerId: number): void {
    const p = world.getPlayer(playerId);
    const fMeta = FACTIONS[p.faction];
    const hq = world.buildings.find((b) => b.playerId === playerId && BUILDINGS[b.templateId].role === 'hq');
    if (!hq) return;

    const dir = hq.x < 0 ? 1 : -1;

    // 1. Build Barracks & Generators
    const hasBarracks = world.buildings.some((b) => b.playerId === playerId && BUILDINGS[b.templateId].role === 'barracks');
    if (!hasBarracks && p.req >= 180) {
      world.buildStructure(playerId, fMeta.buildingIds[1], hq.x + dir * 6.5, hq.z - 5.0);
    }

    const genCount = world.buildings.filter((b) => b.playerId === playerId && BUILDINGS[b.templateId].role === 'generator').length;
    if (genCount < 2 && p.req >= 145) {
      world.buildStructure(playerId, fMeta.buildingIds[2], hq.x - dir * 2.5, hq.z + (genCount === 0 ? 6.5 : -6.5));
    }

    // 2. Tech Tier Upgrade
    if (p.techTier < 2 && world.elapsed > 45 && p.req >= 200 && p.pwr >= 100) {
      world.upgradeTechTier(playerId);
    }

    // 3. Upgrade captured Strategic Points with Listening Posts
    for (const pt of world.points) {
      if (pt.ownerId === playerId && !pt.hasListeningPost && p.req >= 120) {
        world.upgradeListeningPost(playerId, pt.id);
        break;
      }
    }

    // 4. Train Army (Infantry, Hero, Walker, Air)
    const barracks = world.buildings.find((b) => b.playerId === playerId && BUILDINGS[b.templateId].role === 'barracks' && b.buildProgress >= 1);
    const mySquads = world.squads.filter((s) => s.playerId === playerId);

    if (barracks && barracks.queue.length < 2) {
      if (p.techTier >= 2 && mySquads.length >= 3 && p.req >= 240 && p.pwr >= 125) {
        const unitPick = world.rand() < 0.55 ? fMeta.unitIds[3] : fMeta.unitIds[4];
        world.trainUnit(playerId, barracks.id, unitPick);
      } else {
        const infPick = mySquads.length % 2 === 0 ? fMeta.unitIds[0] : fMeta.unitIds[1];
        world.trainUnit(playerId, barracks.id, infPick);
      }
    }
    if (hq.queue.length === 0 && !mySquads.some((s) => s.templateId === fMeta.unitIds[2]) && p.req >= 230 && p.pwr >= 65) {
      world.trainUnit(playerId, hq.id, fMeta.unitIds[2]);
    }

    // 5. Reinforce damaged squads
    for (const sq of mySquads) {
      if (sq.members.length < 3) world.reinforceSquad(playerId, sq.id);
    }

    // 6. Tactical Orders: capture unowned points, or push enemy HQ
    const enemyHq = world.buildings.find((b) => !world.areAllies(playerId, b.playerId) && BUILDINGS[b.templateId].role === 'hq');
    const idleSquads = mySquads.filter((s) => s.order.kind === 'idle');

    if (idleSquads.length > 0) {
      const unowned = world.points
        .filter((pt) => pt.ownerId === null || !world.areAllies(playerId, pt.ownerId))
        .sort((a, b) => Math.hypot(a.x - hq.x, a.z - hq.z) - Math.hypot(b.x - hq.x, b.z - hq.z));

      if (unowned.length > 0 && mySquads.length < 4) {
        world.capturePoint(playerId, [idleSquads[0].id], unowned[0].id);
      } else if (enemyHq && mySquads.length >= 3) {
        world.moveSquads(playerId, idleSquads.map((s) => s.id), enemyHq.x, enemyHq.z, true);
      } else if (unowned.length > 0) {
        world.capturePoint(playerId, idleSquads.map((s) => s.id), unowned[0].id);
      }
    }
  }
}
