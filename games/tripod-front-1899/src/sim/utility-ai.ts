import type { AiDifficulty } from '../data/campaign-1899.ts';
import { COMMANDERS } from '../data/commanders.ts';
import { CARD_BY_ID, type CardDef } from '../data/units.ts';
import { ARENA_HEIGHT, ARENA_WIDTH, BRIDGE_LEFT_X, BRIDGE_RIGHT_X, RIVER_Y_CENTER, RIVER_Y_MIN } from './arena-map.ts';
import type { SeededRng } from './rng.ts';
import type { SimBridge, SimCommand, SimEntity, TeamId } from './types.ts';

export interface AiBrainState {
  decisionTimer: number;
}

interface AiProfile {
  /** Seconds between decisions */
  interval: number;
  /** Random score added to every card: higher means less reasoned picks */
  noise: number;
  /** Chance of playing a random affordable card in a random lane */
  blunder: number;
  /** Considers cards it cannot afford yet and saves up for them */
  plansAhead: boolean;
  /** Resource to bank before opening an unprovoked push */
  pushReserve: number;
  /** Minimum enemy value a strike must destroy, as a fraction of its cost */
  strikeValue: number;
  /** Units that must be clustered before the Commander ability is used (Infinity = never) */
  commanderCluster: number;
}

const PROFILES: Record<AiDifficulty, AiProfile> = {
  cadet: { interval: 3.4, noise: 3.0, blunder: 0.45, plansAhead: false, pushReserve: 0, strikeValue: 0, commanderCluster: Infinity },
  colonel: { interval: 1.7, noise: 1.4, blunder: 0.12, plansAhead: true, pushReserve: 6, strikeValue: 0.45, commanderCluster: 3 },
  warmaster: { interval: 0.8, noise: 0.4, blunder: 0, plansAhead: true, pushReserve: 8, strikeValue: 0.7, commanderCluster: 2 },
};

const LANE_SPLIT_X = ARENA_WIDTH * 0.5;
const HEAVY_HP = 900;
/** Score below which holding resource beats playing the card */
const MIN_PLAY_SCORE = 0;

/** Resource value of one fielded unit (a squad's cost is split between its members). */
function unitValue(e: SimEntity): number {
  const card = CARD_BY_ID[e.cardId];
  return card ? card.cost / card.spawnCount : 0;
}

function densestCluster(units: readonly SimEntity[], radius: number): { x: number; y: number; count: number } | null {
  let best: { x: number; y: number; count: number } | null = null;
  for (const a of units) {
    let count = 0;
    for (const b of units) {
      if (Math.hypot(a.x - b.x, a.y - b.y) <= radius) count++;
    }
    if (!best || count > best.count) best = { x: a.x, y: a.y, count };
  }
  return best;
}

function canHit(card: CardDef, foe: SimEntity): boolean {
  if (card.targets === 'all') return true;
  return card.targets === 'air' ? foe.movement === 'air' : foe.movement !== 'air';
}

/** Expected value destroyed by a strike at its best aim point. */
function planStrike(card: CardDef, foes: readonly SimEntity[]): { x: number; y: number; value: number } | null {
  let best: { x: number; y: number; value: number } | null = null;
  const isSmoke = card.special === 'black_smoke';
  const isRiverSweep = card.special === 'thunder_child';
  // Smoke ticks twice a second, but moving units leave the cloud before it ends
  const damage = isSmoke ? card.damage * 4 : card.damage;

  for (const aim of foes) {
    let value = card.special === 'meteor_drop' ? card.cost * 0.55 : 0; // the pod also deploys troops
    for (const foe of foes) {
      if (isRiverSweep) {
        if (Math.abs(foe.y - RIVER_Y_CENTER) > 5.5) continue;
      } else {
        if (!canHit(card, foe) || (isSmoke && foe.category === 'building')) continue;
        if (Math.hypot(foe.x - aim.x, foe.y - aim.y) > card.splashRadius + foe.radius) continue;
      }
      if (foe.isTower) {
        // Chip damage is worth little; finishing a tower is worth a lot
        value += foe.hp <= damage ? 6 : (damage / foe.maxHp) * 4;
      } else {
        value += (Math.min(foe.hp, damage) / foe.maxHp) * unitValue(foe);
      }
    }
    if (!best || value > best.value) best = { x: aim.x, y: aim.y, value };
  }
  return best;
}

function pickCommanderTarget(
  team: TeamId,
  profile: AiProfile,
  entities: readonly SimEntity[],
  foes: readonly SimEntity[],
): { x: number; y: number } | null {
  const faction = entities.find((e) => e.team === team && e.isTower)?.faction;
  if (!faction) return null;
  const { radius } = COMMANDERS[faction];
  // Aegis Overcharge strengthens our own troops, so it only pays off once they are fighting.
  const candidates =
    faction === 'coalition'
      ? entities.filter(
          (e) =>
            e.team === team &&
            !e.isTower &&
            e.hp > 0 &&
            foes.some((f) => Math.hypot(f.x - e.x, f.y - e.y) <= e.range + f.radius + 1),
        )
      : foes;
  const cluster = densestCluster(candidates, radius);
  return cluster && cluster.count >= profile.commanderCluster ? cluster : null;
}

/**
 * Reactive Tactical Utility AI:
 * - Defends against the most dangerous intruder with a card that can actually hit it
 * - Otherwise banks resource, then pushes the weaker enemy lane behind its own front line
 * - Spends strikes only when they destroy enough value
 * - Skill comes from the difficulty profile, never from extra resource
 * - 100% deterministic via SeededRng
 */
export function evaluateUtilityAi(
  team: TeamId,
  difficulty: AiDifficulty,
  resource: number,
  hand: readonly string[],
  commanderCd: number,
  entities: readonly SimEntity[],
  rng: SeededRng,
  brain: AiBrainState,
  dt: number,
  bridges?: readonly SimBridge[],
): SimCommand | null {
  brain.decisionTimer -= dt;
  if (brain.decisionTimer > 0) return null;
  const profile = PROFILES[difficulty];
  brain.decisionTimer = profile.interval;

  // Depth = distance from our own edge, so both teams share the same reasoning
  const toDepth = (y: number): number => (team === 'enemy' ? ARENA_HEIGHT - y : y);
  const foesAndTowers = entities.filter((e) => e.team !== team && e.hp > 0);
  const foes = foesAndTowers.filter((e) => !e.isTower);

  if (commanderCd <= 0) {
    const aim = pickCommanderTarget(team, profile, entities, foes);
    if (aim) return { type: 'commander_ability', team, x: aim.x, y: aim.y };
  }

  const cards = hand.map((id) => CARD_BY_ID[id]).filter(Boolean);
  const affordable = cards.filter((c) => c.cost <= resource);
  if (affordable.length === 0) return null;

  const deploy = (card: CardDef, x: number, depth: number): SimCommand => {
    const safeDepth = Math.max(1.6, Math.min(RIVER_Y_MIN - 0.5, depth));
    return {
      type: 'deploy_card',
      team,
      cardId: card.id,
      x: Math.max(1.5, Math.min(ARENA_WIDTH - 1.5, x)),
      y: team === 'enemy' ? ARENA_HEIGHT - safeDepth : safeDepth,
    };
  };

  if (rng.next() < profile.blunder) {
    const card = rng.pick(affordable);
    if (card.category === 'strike') {
      const aim = foes.length > 0 ? rng.pick(foes) : null;
      return aim ? { type: 'deploy_card', team, cardId: card.id, x: aim.x, y: aim.y } : null;
    }
    return deploy(card, rng.next() < 0.5 ? BRIDGE_LEFT_X : BRIDGE_RIGHT_X, rng.range(6, 13));
  }

  // --- Read the battlefield ---
  let intruder: SimEntity | null = null;
  let worstDanger = 0;
  let intruderValue = 0;
  for (const f of foes) {
    const depth = toDepth(f.y);
    if (depth > RIVER_Y_CENTER + 3 || f.speed <= 0) continue;
    intruderValue += unitValue(f);
    const danger = unitValue(f) + (RIVER_Y_CENTER + 3 - depth) * 0.35;
    if (danger > worstDanger) {
      worstDanger = danger;
      intruder = f;
    }
  }
  const threat = intruder;
  const escorts = threat ? foes.filter((f) => Math.hypot(f.x - threat.x, f.y - threat.y) <= 3).length : 0;

  const laneOf = (x: number): 0 | 1 => (x < LANE_SPLIT_X ? 0 : 1);
  const pushValue = [0, 0];
  const frontDepth = [0, 0];
  for (const e of entities) {
    if (e.team !== team || e.isTower || e.speed <= 0 || e.hp <= 0) continue;
    const lane = laneOf(e.x);
    pushValue[lane] += unitValue(e);
    frontDepth[lane] = Math.max(frontDepth[lane], toDepth(e.y));
  }
  const bastionHealth = [0, 0];
  for (const f of foesAndTowers) {
    if (f.towerRole === 'bastion_left') bastionHealth[0] = f.hp / f.maxHp;
    if (f.towerRole === 'bastion_right') bastionHealth[1] = f.hp / f.maxHp;
  }
  // Reinforce our strongest push; break ties toward the weaker standing bastion
  const laneAppeal = (lane: 0 | 1): number =>
    pushValue[lane] * 0.3 + (bastionHealth[lane] > 0 ? (1 - bastionHealth[lane]) * 3 : 1) + rng.range(0, profile.noise);
  const pushLane: 0 | 1 = laneAppeal(0) >= laneAppeal(1) ? 0 : 1;
  const bridgesDown = Boolean(bridges?.length && bridges.every((b) => b.destroyed));

  // --- Score every card in hand ---
  const strikePlans = new Map<string, { x: number; y: number }>();
  const scoreCard = (card: CardDef): number => {
    const jitter = rng.range(0, profile.noise);
    if (card.category === 'strike') {
      const plan = planStrike(card, foesAndTowers);
      if (!plan || plan.value < card.cost * profile.strikeValue) return -Infinity;
      strikePlans.set(card.id, plan);
      return 2 + (plan.value - card.cost * 0.6) * 1.2 + jitter;
    }

    const dps = (card.damage * card.spawnCount) / card.attackInterval;
    if (threat) {
      if (!canHit(card, threat) || card.damage <= 0) return -4 + jitter;
      let score = 2 + Math.min(2.5, dps / card.cost / 18);
      if (escorts >= 3 && (card.splashRadius > 0 || card.special === 'tesla_chain')) score += 1.8;
      if (escorts >= 3 && card.spawnCount === 1 && card.splashRadius === 0) score -= 0.8;
      if (threat.maxHp >= HEAVY_HP && (card.special === 'prism_ramp' || dps >= 90)) score += 1.6;
      if (card.category === 'building') score += 0.6;
      // Do not answer a cheap probe with the whole bank
      score -= Math.max(0, card.cost - intruderValue - 1.5) * 0.5;
      return score + jitter;
    }

    if (card.category === 'building') return -2 + jitter;
    let score = 1 + card.cost * 0.4;
    if (pushValue[pushLane] >= 4 && card.range >= 3) score += 1.2; // ranged support behind a front line
    if (bridgesDown) score += card.movement === 'walker' || card.movement === 'air' ? 2 : -2.5;
    return score + jitter;
  };

  let best: CardDef | null = null;
  let bestScore = MIN_PLAY_SCORE;
  let bestNow: CardDef | null = null;
  let bestNowScore = MIN_PLAY_SCORE;
  for (const card of profile.plansAhead ? cards : affordable) {
    const score = scoreCard(card);
    if (score > bestScore) {
      best = card;
      bestScore = score;
    }
    if (card.cost <= resource && score > bestNowScore) {
      bestNow = card;
      bestNowScore = score;
    }
  }

  const full = resource >= 9.5;
  const urgent = Boolean(threat && toDepth(threat.y) < RIVER_Y_MIN);
  if (best && best.cost > resource && !urgent && !full) return null; // save up for the better card
  const card = bestNow;
  if (!card) return null;

  const plan = strikePlans.get(card.id);
  if (plan) return { type: 'deploy_card', team, cardId: card.id, x: plan.x, y: plan.y };

  if (threat) {
    // Meet the intruder between it and our Citadel
    return deploy(card, threat.x + rng.range(-0.8, 0.8), toDepth(threat.y) - Math.max(1.5, card.range * 0.8));
  }

  const supporting = pushValue[pushLane] >= 3;
  if (!supporting && !full && resource < Math.max(profile.pushReserve, card.cost)) return null;

  let laneX = pushLane === 0 ? BRIDGE_LEFT_X : BRIDGE_RIGHT_X;
  if (bridges && (card.movement === 'infantry' || card.movement === 'wheeled')) {
    const [left, right] = bridges;
    if (left?.destroyed && !right?.destroyed) laneX = BRIDGE_RIGHT_X;
    else if (right?.destroyed && !left?.destroyed) laneX = BRIDGE_LEFT_X;
  }
  // Heavies start further back so support can catch up; support joins just behind the front
  const depth = supporting ? frontDepth[pushLane] - 1.5 : card.hp >= HEAVY_HP ? 8.5 : 12;
  return deploy(card, laneX + rng.range(-0.9, 0.9), depth);
}
