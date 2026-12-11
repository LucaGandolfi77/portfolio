import * as THREE from 'three';
import { Fighter } from '../aircraft/Fighter';
import { getDifficultyProfile } from './RivalGenerator';
import { CaptureZoneState, FlightInput } from '../types/game';
import { WorldMap } from '../world/WorldMap';
import { RepairRings } from '../world/RepairRings';
import { WeaponSystem } from '../combat/WeaponSystem';

/**
 * Per-Rival Tactical AI Engine
 * Combines each rival's individually assigned:
 *  - Difficulty Tier (Rookie / Regular / Veteran / Ace)
 *  - Intelligence Archetype (Aggressor / Sniper / Evasive / Flanker / Swarm)
 *  - Aircraft Flight Envelope (Jets, WWII Warbirds, Armed/Stealth Drones)
 *  - Objective Awareness (Air Superiority Zones, Repair Rings, Terrain Masking)
 */
export class BotAI {
  private map: WorldMap;
  private repairRings: RepairRings;
  private readonly tmpForward = new THREE.Vector3();
  private readonly tmpRight = new THREE.Vector3();
  private readonly tmpUp = new THREE.Vector3();
  private readonly tmpGoal = new THREE.Vector3();
  private readonly tmpDir = new THREE.Vector3();
  private readonly tmpProbe = new THREE.Vector3();

  private readonly flareReactionTimers = new Map<string, number>();

  constructor(
    map: WorldMap,
    repairRings: RepairRings,
    private readonly weapons: WeaponSystem
  ) {
    this.map = map;
    this.repairRings = repairRings;
  }

  public setWorld(map: WorldMap, repairRings: RepairRings): void {
    this.map = map;
    this.repairRings = repairRings;
    this.flareReactionTimers.clear();
  }

  public computeInput(
    bot: Fighter,
    fighters: Fighter[],
    captureZones: CaptureZoneState[],
    ffaMode: boolean,
    dt: number,
    elapsed: number
  ): FlightInput {
    const input: FlightInput = {
      pitch: 0,
      roll: 0,
      yaw: 0,
      afterburner: false,
      airbrake: false,
      fireCannon: false,
      fireMissile: false,
      deployFlare: false,
      targetTrackCam: false
    };

    if (!bot.alive) return input;

    const diff = getDifficultyProfile(bot.difficulty);

    // 1. Incoming Missile Defense (Difficulty-scaled reaction time, flare probability & Terrain Masking break!)
    const incoming = this.weapons.getIncomingMissile(bot);
    let defensiveBreak = false;
    if (incoming) {
      const dist = incoming.position.distanceTo(bot.position);
      const timer = (this.flareReactionTimers.get(bot.id) ?? 0) + dt;
      this.flareReactionTimers.set(bot.id, timer);
      if (dist < 440 && timer >= diff.flareReactionSec) {
        if (Math.random() <= diff.flareChance) {
          input.deployFlare = true;
        }
        this.flareReactionTimers.set(bot.id, 0);
      }
      if (diff.usesTerrainMasking || bot.archetype === 'evasive') {
        defensiveBreak = dist < 680;
      }
    } else {
      this.flareReactionTimers.set(bot.id, 0);
    }

    // 2. Target Acquisition (Archetype-influenced selection)
    if (!bot.lockedTarget || !bot.lockedTarget.alive || Math.random() < dt * 0.14) {
      bot.lockedTarget = this.selectBestTarget(bot, fighters, ffaMode);
    }

    // 3. Tactical Navigation Goal
    let chasingEnemy = false;
    const hpThreshold = bot.archetype === 'evasive' ? 0.58 : bot.difficulty === 'ace' ? 0.48 : 0.36;
    const seekRepair = bot.hp < bot.maxHp * hpThreshold && this.findNearestActiveRing(bot.position, this.tmpGoal);

    // Contest Air Superiority zones when uncaptured (especially Flankers & Regular+ bots)
    const zoneContestChance = bot.archetype === 'flanker' ? 0.65 : 0.35;
    let contestingZone = false;
    if (!seekRepair && !defensiveBreak && captureZones.length > 0 && Math.sin(elapsed * 0.15 + bot.id.length) < zoneContestChance) {
      contestingZone = this.findUnownedZone(bot, captureZones, this.tmpGoal);
    }

    if (defensiveBreak && incoming) {
      // High-G perpendicular break + dive toward valley floor for Terrain Masking!
      bot.getRight(this.tmpRight);
      const side = (bot.id.charCodeAt(bot.id.length - 1) % 2 === 0 ? 1 : -1) * 260;
      this.tmpGoal.copy(bot.position).addScaledVector(this.tmpRight, side);
      const floor = Math.max(25, this.map.getTerrainHeight(this.tmpGoal.x, this.tmpGoal.z) + 52);
      this.tmpGoal.y = floor;
    } else if (!seekRepair && !contestingZone && bot.lockedTarget && bot.lockedTarget.alive) {
      chasingEnemy = true;
      const dist = bot.position.distanceTo(bot.lockedTarget.position);

      if (bot.archetype === 'sniper' && dist < 520) {
        // Sniper pulls up & extends to maintain missile envelope
        this.tmpDir.subVectors(bot.position, bot.lockedTarget.position).normalize();
        this.tmpGoal.copy(bot.position).addScaledVector(this.tmpDir, 420);
        this.tmpGoal.y = Math.min(this.map.maxCeiling - 120, bot.lockedTarget.position.y + 150);
      } else if (bot.archetype === 'flanker' && dist > 480) {
        // Flanker approaches from an off-axis lateral offset
        const angle = elapsed * 0.4 + bot.id.length;
        this.tmpGoal.copy(bot.lockedTarget.position);
        this.tmpGoal.x += Math.cos(angle) * 240;
        this.tmpGoal.z += Math.sin(angle) * 240;
        this.tmpGoal.y += 65;
      } else if (bot.archetype === 'swarm') {
        // Autonomous Drone Swarm tight weaving intercept
        this.weapons.computeLeadPoint(bot, bot.lockedTarget, this.tmpGoal);
        const phase = elapsed * 1.4 + bot.id.charCodeAt(bot.id.length - 1);
        this.tmpGoal.x += Math.cos(phase) * 75;
        this.tmpGoal.z += Math.sin(phase) * 75;
      } else if (dist < 880) {
        this.weapons.computeLeadPoint(bot, bot.lockedTarget, this.tmpGoal);
      } else {
        this.tmpGoal.copy(bot.lockedTarget.position);
      }

      const goalFloor = Math.max(32, this.map.getTerrainHeight(this.tmpGoal.x, this.tmpGoal.z) + 58);
      this.tmpGoal.y = Math.max(this.tmpGoal.y, goalFloor);
    } else if (!seekRepair && !contestingZone) {
      const angle = elapsed * 0.25 + (bot.id.charCodeAt(bot.id.length - 1) % 9);
      this.tmpGoal.set(Math.cos(angle) * 620, 210, Math.sin(angle) * 620);
    }

    // 4. Proactive Terrain & Mountain Collision Avoidance (Alps / Apennines / Canyon)
    bot.getForward(this.tmpForward);
    let terrainPanic = false;
    for (const lookAhead of [140, 285]) {
      this.tmpProbe.copy(bot.position).addScaledVector(this.tmpForward, lookAhead);
      const groundH = Math.max(0, this.map.getTerrainHeight(this.tmpProbe.x, this.tmpProbe.z));
      if (this.tmpProbe.y < groundH + 68 || this.map.checkCollision(this.tmpProbe, 26)) {
        terrainPanic = true;
        this.tmpGoal.set(this.tmpProbe.x, groundH + 185, this.tmpProbe.z);
        break;
      }
    }

    // 5. Steer local axes smoothly with Difficulty-scaled aggressiveness
    bot.getRight(this.tmpRight);
    bot.getUp(this.tmpUp);

    this.tmpDir.subVectors(this.tmpGoal, bot.position).normalize();
    const localX = this.tmpDir.dot(this.tmpRight);
    const localY = this.tmpDir.dot(this.tmpUp);
    const localZ = this.tmpDir.dot(this.tmpForward);

    if (terrainPanic) {
      input.roll = THREE.MathUtils.clamp(this.tmpRight.y * 2.4, -1, 1);
      input.pitch = 0.96;
      input.afterburner = true;
    } else {
      const aggr = diff.turnAggression;
      input.roll = THREE.MathUtils.clamp(localX * 2.2 * aggr, -1, 1);
      input.pitch = THREE.MathUtils.clamp((localY * 2.1 + (localZ < 0.2 ? 0.55 : 0)) * aggr, -0.85, 0.98);
      input.yaw = THREE.MathUtils.clamp(localX * 0.7, -0.5, 0.5);
    }

    // 6. Energy Management & Weapons Firing
    if (chasingEnemy && bot.lockedTarget && !terrainPanic) {
      const dist = bot.position.distanceTo(bot.lockedTarget.position);
      const wantsClose = bot.archetype === 'aggressor' || bot.spec.propulsion === 'prop';
      input.afterburner = (wantsClose ? dist > 520 : dist > 780) && bot.afterburnerFuel > 30;
      input.airbrake = dist < 350 && bot.speed > bot.cornerSpeedMin && bot.difficulty !== 'rookie';

      const hasLoS = this.map.hasLineOfSight(bot.position, bot.lockedTarget.position);
      const gunCosThreshold = bot.difficulty === 'ace' ? 0.955 : bot.difficulty === 'veteran' ? 0.962 : 0.972;

      if (hasLoS && dist < 720 && localZ > gunCosThreshold && !bot.cannonOverheated) {
        input.fireCannon = true;
      }

      if (
        hasLoS &&
        bot.lockProgress >= 0.99 &&
        dist > diff.missileTriggerMinDist &&
        dist < bot.missileMaxRange
      ) {
        input.fireMissile = true;
      }
    }

    return input;
  }

  private selectBestTarget(bot: Fighter, fighters: Fighter[], ffaMode: boolean): Fighter | null {
    let best: Fighter | null = null;
    let bestScore = Infinity;
    for (let i = 0; i < fighters.length; i++) {
      const f = fighters[i];
      if (!f.alive || !bot.isHostileTo(f, ffaMode)) continue;
      const dist = bot.position.distanceTo(f.position);
      let weight = 1.0;
      if (bot.archetype === 'flanker') weight = 0.55 + 0.45 * (f.hp / f.maxHp); // Hunts wounded prey
      else if (bot.archetype === 'sniper') weight = Math.abs(dist - 850) / 850 + 0.4;
      else weight = 0.75 + 0.25 * (f.hp / f.maxHp);
      const score = dist * weight;
      if (score < bestScore) {
        bestScore = score;
        best = f;
      }
    }
    return best;
  }

  private findNearestActiveRing(pos: THREE.Vector3, out: THREE.Vector3): boolean {
    let found = false;
    let bestDistSq = 1050 * 1050;
    for (let i = 0; i < this.repairRings.rings.length; i++) {
      const ring = this.repairRings.rings[i];
      if (!ring.active) continue;
      const dSq = pos.distanceToSquared(ring.position);
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        out.copy(ring.position);
        found = true;
      }
    }
    return found;
  }

  private findUnownedZone(bot: Fighter, zones: CaptureZoneState[], out: THREE.Vector3): boolean {
    let best: CaptureZoneState | null = null;
    let bestDistSq = Infinity;
    for (let i = 0; i < zones.length; i++) {
      const z = zones[i];
      if (z.owner === bot.team) continue;
      const dSq = bot.position.distanceToSquared(z.position);
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        best = z;
      }
    }
    if (best) {
      out.copy(best.position);
      return true;
    }
    return false;
  }
}
