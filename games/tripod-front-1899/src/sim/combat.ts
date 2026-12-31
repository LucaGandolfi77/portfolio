import type { SimBridge, SimEntity, SimVfxEvent } from './types.ts';

export function canTarget(attacker: SimEntity, victim: SimEntity): boolean {
  if (victim.hp <= 0 || attacker.team === victim.team) return false;
  const isAir = victim.movement === 'air';
  if (attacker.targets === 'ground') return !isAir;
  if (attacker.targets === 'air') return isAir;
  if (attacker.targets === 'building') return Boolean(victim.isTower || victim.category === 'building');
  return true; // 'all'
}

export function acquireTarget(attacker: SimEntity, entities: readonly SimEntity[]): SimEntity | null {
  let best: SimEntity | null = null;
  let bestScore = Infinity;

  for (let i = 0; i < entities.length; i++) {
    const candidate = entities[i];
    if (!canTarget(attacker, candidate)) continue;
    const dist = Math.hypot(candidate.x - attacker.x, candidate.y - attacker.y) - candidate.radius;
    // Prefer closer enemies; slightly prioritize non-tower threats when close
    const towerPenalty = candidate.isTower ? 1.5 : 0;
    const score = dist + towerPenalty;
    if (score < bestScore) {
      bestScore = score;
      best = candidate;
    }
  }
  return best;
}

export interface CombatContext {
  entities: SimEntity[];
  bridges: SimBridge[];
  emitVfx: (vfx: Omit<SimVfxEvent, 'uid'>) => void;
  onInfantryKilledNear: (victim: SimEntity) => void;
  onEclipseShieldCheck: (target: SimEntity) => number;
  onDamageDealt?: (attacker: SimEntity, dmg: number) => void;
}

export function applyDamageToBridge(bridge: SimBridge, dmg: number, emitVfx: CombatContext['emitVfx']): void {
  if (bridge.destroyed) return;
  bridge.hp = Math.max(0, bridge.hp - dmg);
  if (bridge.hp <= 0) {
    bridge.destroyed = true;
    bridge.rebuildTimer = bridge.rebuildSec;
    emitVfx({
      kind: 'bridge_collapse',
      x1: bridge.x,
      y1: bridge.y,
      x2: bridge.x,
      y2: bridge.y,
      team: 'enemy',
      ttl: 1.2,
    });
  }
}

export function stepEntityCombat(
  attacker: SimEntity,
  target: SimEntity | null,
  ctx: CombatContext,
  dt: number,
): void {
  if (attacker.hp <= 0 || attacker.stunTimer > 0) return;
  if (attacker.damage <= 0) return;

  const rateMult = attacker.buffTimer > 0 ? 1.3 : 1.0;
  attacker.attackCooldown = Math.max(0, attacker.attackCooldown - dt * rateMult);

  if (!target) {
    attacker.prismTargetUid = 0;
    attacker.prismStacks = 0;
    return;
  }

  const dist = Math.hypot(target.x - attacker.x, target.y - attacker.y) - target.radius;
  if (dist > attacker.range) {
    attacker.prismTargetUid = 0;
    attacker.prismStacks = 0;
    return;
  }

  if (attacker.attackCooldown > 0) return;
  attacker.attackCooldown = attacker.attackInterval;

  let dmg = attacker.damage;

  // Steam Lancers charge bonus
  if (attacker.special === 'charge' && attacker.chargeReady) {
    dmg *= 2.0;
    attacker.chargeReady = false;
    attacker.sprintTimer = 0;
  }

  // Prism Mirror Pylon ramp-up on sustained lock
  if (attacker.special === 'prism_ramp') {
    if (attacker.prismTargetUid === target.uid) {
      attacker.prismStacks = Math.min(6, attacker.prismStacks + 1);
    } else {
      attacker.prismTargetUid = target.uid;
      attacker.prismStacks = 0;
    }
    dmg *= 1 + attacker.prismStacks * 0.28;
  }

  const dealHit = (victim: SimEntity, rawDmg: number) => {
    const shieldMult = attacker.range > 1.5 ? ctx.onEclipseShieldCheck(victim) : 1.0;
    const finalDmg = Math.max(1, rawDmg * shieldMult);
    const wasAlive = victim.hp > 0;
    const dealt = Math.min(victim.hp, finalDmg);
    victim.hp = Math.max(0, victim.hp - finalDmg);
    if (dealt > 0) {
      ctx.onDamageDealt?.(attacker, dealt);
    }
    if (wasAlive && victim.hp <= 0 && victim.movement === 'infantry') {
      ctx.onInfantryKilledNear(victim);
    }
  };

  // Tesla Arc Tower chains to up to 3 targets + brief stun
  if (attacker.special === 'tesla_chain') {
    const chained: SimEntity[] = [target];
    for (let i = 0; i < ctx.entities.length && chained.length < 3; i++) {
      const e = ctx.entities[i];
      if (e.uid === target.uid || !canTarget(attacker, e)) continue;
      if (Math.hypot(e.x - target.x, e.y - target.y) <= 3.6) {
        chained.push(e);
      }
    }
    for (const v of chained) {
      dealHit(v, dmg);
      v.stunTimer = Math.max(v.stunTimer, 0.4);
      ctx.emitVfx({
        kind: 'tesla',
        x1: attacker.x,
        y1: attacker.y,
        x2: v.x,
        y2: v.y,
        team: attacker.team,
        ttl: 0.25,
      });
    }
    return;
  }

  // Splash or single-target
  if (attacker.splashRadius > 0) {
    for (let i = 0; i < ctx.entities.length; i++) {
      const e = ctx.entities[i];
      if (!canTarget(attacker, e)) continue;
      if (Math.hypot(e.x - target.x, e.y - target.y) <= attacker.splashRadius + e.radius) {
        dealHit(e, dmg);
      }
    }
    // Heavy siege / Heat-Ray / Mortar also damages nearby bridges
    if (attacker.special === 'mortar_lob' || attacker.special === 'heat_ray') {
      for (const b of ctx.bridges) {
        if (!b.destroyed && Math.hypot(b.x - target.x, b.y - target.y) <= attacker.splashRadius + 1.5) {
          applyDamageToBridge(b, dmg * 0.45, ctx.emitVfx);
        }
      }
    }
  } else {
    dealHit(target, dmg);
  }

  ctx.emitVfx({
    kind: attacker.special === 'heat_ray' || attacker.special === 'prism_ramp' ? 'heat_ray' : 'cannon',
    x1: attacker.x,
    y1: attacker.y,
    x2: target.x,
    y2: target.y,
    team: attacker.team,
    ttl: attacker.special === 'heat_ray' ? 0.35 : 0.2,
  });
}
