import * as THREE from 'three';
import { Fighter } from '../aircraft/Fighter';
import { FlightInput } from '../types/game';
import { CanyonMap } from '../world/CanyonMap';
import { RepairRings } from '../world/RepairRings';
import { WeaponSystem } from '../combat/WeaponSystem';

/**
 * Tactical Dogfight Bot AI (4v4 Team Deathmatch)
 * - Proactive canyon terrain & ceiling avoidance
 * - Target pursuit with lead-aiming cannon bursts & IR missile launches
 * - Reactive flare deployment when targeted by incoming missiles
 * - Opportunistic repair-ring seeking when damaged
 */
export class BotAI {
  private readonly tmpForward = new THREE.Vector3();
  private readonly tmpRight = new THREE.Vector3();
  private readonly tmpUp = new THREE.Vector3();
  private readonly tmpGoal = new THREE.Vector3();
  private readonly tmpDir = new THREE.Vector3();
  private readonly tmpProbe = new THREE.Vector3();

  private readonly flareReactionTimers = new Map<string, number>();

  constructor(
    private readonly map: CanyonMap,
    private readonly repairRings: RepairRings,
    private readonly weapons: WeaponSystem
  ) {}

  public computeInput(bot: Fighter, fighters: Fighter[], dt: number, elapsed: number): FlightInput {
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

    // 1. Check incoming missile threat -> reactive flare deployment with human-like reaction window
    const incoming = this.weapons.getIncomingMissile(bot);
    if (incoming) {
      const dist = incoming.position.distanceTo(bot.position);
      const timer = (this.flareReactionTimers.get(bot.id) ?? 0) + dt;
      this.flareReactionTimers.set(bot.id, timer);
      if (dist < 420 && timer > 0.35) {
        input.deployFlare = true;
        this.flareReactionTimers.set(bot.id, 0);
      }
    } else {
      this.flareReactionTimers.set(bot.id, 0);
    }

    // 2. Acquire or validate combat target
    if (!bot.lockedTarget || !bot.lockedTarget.alive || Math.random() < dt * 0.12) {
      bot.lockedTarget = this.selectBestTarget(bot, fighters);
    }

    // 3. Determine navigation goal (Repair Ring if low HP, else intercept target, else patrol)
    let chasingEnemy = false;
    const seekRepair = bot.hp < bot.maxHp * 0.45 && this.findNearestActiveRing(bot.position, this.tmpGoal);

    if (!seekRepair && bot.lockedTarget && bot.lockedTarget.alive) {
      chasingEnemy = true;
      const dist = bot.position.distanceTo(bot.lockedTarget.position);
      if (dist < 850) {
        this.weapons.computeLeadPoint(bot, bot.lockedTarget, this.tmpGoal);
      } else {
        this.tmpGoal.copy(bot.lockedTarget.position);
      }
      // Keep minimum safe altitude over canyon floor
      const goalFloor = Math.max(30, this.map.getTerrainHeight(this.tmpGoal.x, this.tmpGoal.z) + 55);
      this.tmpGoal.y = Math.max(this.tmpGoal.y, goalFloor);
    } else if (!seekRepair) {
      // Orbit mid-canyon smoothly
      const angle = elapsed * 0.25 + (bot.id.charCodeAt(bot.id.length - 1) % 7);
      this.tmpGoal.set(Math.cos(angle) * 520, 195, Math.sin(angle) * 520);
    }

    // 4. Proactive Terrain Collision Avoidance (look-ahead probe 160m & 290m)
    bot.getForward(this.tmpForward);
    let terrainPanic = false;
    for (const lookAhead of [145, 275]) {
      this.tmpProbe.copy(bot.position).addScaledVector(this.tmpForward, lookAhead);
      const groundH = Math.max(0, this.map.getTerrainHeight(this.tmpProbe.x, this.tmpProbe.z));
      if (this.tmpProbe.y < groundH + 68 || this.map.checkCollision(this.tmpProbe, 24)) {
        terrainPanic = true;
        this.tmpGoal.set(this.tmpProbe.x, groundH + 175, this.tmpProbe.z);
        break;
      }
    }

    // 5. Steer local aircraft axes smoothly toward tmpGoal
    bot.getRight(this.tmpRight);
    bot.getUp(this.tmpUp);

    this.tmpDir.subVectors(this.tmpGoal, bot.position).normalize();
    const localX = this.tmpDir.dot(this.tmpRight);   // > 0 target is right
    const localY = this.tmpDir.dot(this.tmpUp);      // > 0 target is above
    const localZ = this.tmpDir.dot(this.tmpForward); // > 0 target is ahead

    if (terrainPanic) {
      // Roll upright and pull up hard
      const bankErr = this.tmpRight.y;
      input.roll = THREE.MathUtils.clamp(bankErr * 2.4, -1, 1);
      input.pitch = 0.95;
      input.afterburner = true;
    } else {
      // Bank toward target and pull nose smoothly onto vector
      const desiredRoll = THREE.MathUtils.clamp(localX * 2.3, -1, 1);
      input.roll = desiredRoll;
      input.pitch = THREE.MathUtils.clamp(localY * 2.2 + (localZ < 0.2 ? 0.55 : 0), -0.85, 0.95);
      input.yaw = THREE.MathUtils.clamp(localX * 0.7, -0.5, 0.5);
    }

    // 6. Throttle & Weapon Engagement
    if (chasingEnemy && bot.lockedTarget && !terrainPanic) {
      const dist = bot.position.distanceTo(bot.lockedTarget.position);
      input.afterburner = dist > 780 && bot.afterburnerFuel > 35;
      input.airbrake = dist < 340 && bot.speed > bot.cornerSpeedMin;

      const hasLoS = this.map.hasLineOfSight(bot.position, bot.lockedTarget.position);

      // Cannon bursts when nose aligned within gun range
      if (hasLoS && dist < 680 && localZ > 0.965 && !bot.cannonOverheated) {
        input.fireCannon = true;
      }

      // Guided missile launch when lock completes
      if (hasLoS && bot.lockProgress >= 0.99 && dist > 220 && dist < 1150) {
        input.fireMissile = true;
      }
    }

    return input;
  }

  private selectBestTarget(bot: Fighter, fighters: Fighter[]): Fighter | null {
    let best: Fighter | null = null;
    let bestScore = Infinity;
    for (let i = 0; i < fighters.length; i++) {
      const f = fighters[i];
      if (!f.alive || f.team === bot.team) continue;
      const dist = bot.position.distanceTo(f.position);
      // Slightly prefer damaged or closer targets
      const score = dist * (0.7 + 0.3 * (f.hp / f.maxHp));
      if (score < bestScore) {
        bestScore = score;
        best = f;
      }
    }
    return best;
  }

  private findNearestActiveRing(pos: THREE.Vector3, out: THREE.Vector3): boolean {
    let found = false;
    let bestDistSq = 950 * 950;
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
}
