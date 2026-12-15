import * as THREE from 'three';
import { DamageEvent, Fighter } from '../aircraft/Fighter';
import { getDifficultyProfile } from '../ai/RivalGenerator';
import { WorldMap } from '../world/WorldMap';
import { GroundDefense, SamSiteState } from '../world/GroundDefense';
import { ObjectPools, PooledMissile } from './ObjectPools';

export interface WeaponCallbacks {
  onDamage: (event: DamageEvent) => void;
  onCannonFire: (shooter: Fighter) => void;
  onMissileLaunch: (shooter: Fighter) => void;
  onFlareDeploy: (shooter: Fighter) => void;
  onExplosion: (pos: THREE.Vector3, isBig: boolean) => void;
}

/**
 * Multi-Era Weapons Engine:
 * - Rotary cannons / WWII wing guns with per-difficulty dispersion & Lead Indicator
 * - IR/MR Guided Missiles with Stealth Lock Resistance & Terrain Masking LoS break
 * - Flare countermeasure decoys + Free-For-All & Team hostility rules
 */
export class WeaponSystem {
  public readonly tracerSpeed = 920;
  public readonly cannonRange = 940;
  public ffaMode = false;
  public weatherLockMultiplier = 1;
  public arcadeAssist = false;

  private map: WorldMap;
  private groundDefense: GroundDefense | null = null;
  private readonly tmpA = new THREE.Vector3();
  private readonly tmpB = new THREE.Vector3();
  private readonly tmpC = new THREE.Vector3();
  private readonly tmpD = new THREE.Vector3();
  private readonly zeroVec = new THREE.Vector3();

  constructor(
    private readonly pools: ObjectPools,
    map: WorldMap,
    private readonly callbacks: WeaponCallbacks
  ) {
    this.map = map;
  }

  public setMap(map: WorldMap): void {
    this.map = map;
  }

  public setGroundDefense(defense: GroundDefense | null): void {
    this.groundDefense = defense;
  }

  public setWeatherLockMultiplier(multiplier: number): void {
    this.weatherLockMultiplier = multiplier;
  }

  public fireSam(site: SamSiteState, target: Fighter): boolean {
    const origin = this.tmpA.copy(site.position).add(new THREE.Vector3(0, 26, 0));
    const dir = this.tmpB.subVectors(target.position, origin).normalize();
    const velocity = this.tmpC.copy(dir).multiplyScalar(300).add(target.velocity.clone().multiplyScalar(0.25));
    const missile = this.pools.spawnSamMissile(origin, velocity, 'red', target);
    if (!missile) return false;
    this.pools.spawnParticle(origin, this.zeroVec, 0.8, 1.2, 4.5, 0xffb35c);
    return true;
  }

  public computeLeadPoint(shooter: Fighter, target: Fighter, out = new THREE.Vector3()): THREE.Vector3 {
    const dist = shooter.position.distanceTo(target.position);
    const tFlight = THREE.MathUtils.clamp(dist / this.tracerSpeed, 0.05, 1.35);
    return out.copy(target.position).addScaledVector(target.velocity, tFlight);
  }

  public tryFireCannon(shooter: Fighter): boolean {
    if (!shooter.alive || shooter.cannonOverheated || shooter.cannonCooldown > 0) return false;

    shooter.cannonCooldown = shooter.cannonFireInterval;
    shooter.cannonHeat = Math.min(1, shooter.cannonHeat + 0.04);
    if (shooter.cannonHeat >= 1) shooter.cannonOverheated = true;

    shooter.rig.cannonMuzzle.getWorldPosition(this.tmpA);
    shooter.getForward(this.tmpB);

    const target = shooter.lockedTarget;
    if (this.arcadeAssist && shooter.isPlayer && target && target.alive) {
      const lead = this.computeLeadPoint(shooter, target, this.tmpD);
      this.tmpC.subVectors(lead, this.tmpA).normalize();
      if (this.tmpB.dot(this.tmpC) > 0.15) {
        this.tmpB.copy(this.tmpC);
      }
    }

    const spread = shooter.isPlayer
      ? this.arcadeAssist
        ? 0.004
        : 0.011
      : getDifficultyProfile(shooter.difficulty).aimJitter;
    this.tmpB.x += (Math.random() - 0.5) * spread;
    this.tmpB.y += (Math.random() - 0.5) * spread;
    this.tmpB.z += (Math.random() - 0.5) * spread;
    this.tmpB.normalize();

    this.tmpC.copy(this.tmpB).multiplyScalar(this.tracerSpeed).add(shooter.velocity);
    this.pools.spawnTracer(this.tmpA, this.tmpC, shooter, shooter.cannonDamage);
    this.callbacks.onCannonFire(shooter);
    return true;
  }

  public tryFireMissile(shooter: Fighter): boolean {
    if (!shooter.alive || shooter.missiles <= 0 || shooter.missileFireCooldown > 0) return false;

    const hasLock = shooter.lockedTarget !== null && shooter.lockedTarget.alive && shooter.lockProgress >= 0.99;
    if (!hasLock) return false;

    const pylonIndex = (shooter.maxMissiles - shooter.missiles) % shooter.rig.hardpoints.length;
    shooter.rig.hardpoints[pylonIndex].getWorldPosition(this.tmpA);
    shooter.getForward(this.tmpB);
    this.tmpC.copy(this.tmpB).multiplyScalar(shooter.speed + 115);

    const spawned = this.pools.spawnMissile(this.tmpA, this.tmpC, shooter, shooter.lockedTarget);
    if (!spawned) return false;

    shooter.missiles -= 1;
    shooter.missileFireCooldown = 0.85;
    shooter.lockProgress = 0.25;
    this.callbacks.onMissileLaunch(shooter);
    return true;
  }

  public tryDeployFlares(shooter: Fighter): boolean {
    if (!shooter.alive || shooter.flares <= 0 || shooter.flareCooldown > 0) return false;

    shooter.flares -= 1;
    shooter.flareCooldown = 3.2;

    shooter.rig.exhaust01.getWorldPosition(this.tmpA);
    shooter.getRight(this.tmpB);
    shooter.getUp(this.tmpC);

    for (let i = 0; i < 4; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const spread = 24 + i * 8;
      this.tmpD
        .copy(shooter.velocity)
        .multiplyScalar(0.35)
        .addScaledVector(this.tmpB, side * spread)
        .addScaledVector(this.tmpC, -10 - Math.random() * 14);
      this.pools.spawnFlare(this.tmpA, this.tmpD, shooter);
    }

    for (let i = 0; i < this.pools.missiles.length; i++) {
      const m = this.pools.missiles[i];
      if (!m.active || m.lostLock || m.target !== shooter) continue;
      if (m.position.distanceTo(shooter.position) < 520) {
        m.lostLock = true;
        m.target = null;
        m.decoyPos = this.tmpA.clone().addScaledVector(this.tmpB, (Math.random() > 0.5 ? 1 : -1) * 45);
      }
    }

    this.callbacks.onFlareDeploy(shooter);
    return true;
  }

  public updateLockOn(shooter: Fighter, dt: number): void {
    const target = shooter.lockedTarget;
    if (!shooter.alive || !target || !target.alive || shooter.missiles <= 0) {
      shooter.lockProgress = Math.max(0, shooter.lockProgress - dt * 2.5);
      return;
    }

    const dist = shooter.position.distanceTo(target.position);
    if (dist > shooter.missileMaxRange || dist < 55) {
      shooter.lockProgress = Math.max(0, shooter.lockProgress - dt * 1.8);
      return;
    }

    shooter.getForward(this.tmpA);
    this.tmpB.subVectors(target.position, shooter.position).normalize();
    const arcadePlayer = this.arcadeAssist && shooter.isPlayer;
    const inCone = this.tmpA.dot(this.tmpB) > (arcadePlayer ? 0.72 : 0.925);
    const hasLoS = inCone && this.map.hasLineOfSight(shooter.position, target.position);

    if (hasLoS) {
      // Stealth aircraft (X-47B, F-22A) resist lock-on longer, and weather/ECM
      // degrade the seeker further. Arcade mode accelerates the seeker.
      const ecmFactor = target.ecmActive ? 0.32 : 1;
      const effectiveLockTime = shooter.missileLockTime * target.spec.stealthLockResistance;
      shooter.lockProgress = Math.min(
        1,
        shooter.lockProgress +
          (dt / effectiveLockTime) * this.weatherLockMultiplier * ecmFactor * (arcadePlayer ? 1.9 : 1)
      );
    } else {
      shooter.lockProgress = Math.max(0, shooter.lockProgress - dt * 2.6);
    }
  }

  public getIncomingMissile(fighter: Fighter): PooledMissile | null {
    let closest: PooledMissile | null = null;
    let bestDistSq = Infinity;
    for (let i = 0; i < this.pools.missiles.length; i++) {
      const m = this.pools.missiles[i];
      if (!m.active || m.lostLock || m.target !== fighter) continue;
      const dSq = m.position.distanceToSquared(fighter.position);
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        closest = m;
      }
    }
    return closest;
  }

  public emitContrails(fighters: Fighter[]): void {
    for (let i = 0; i < fighters.length; i++) {
      const f = fighters[i];
      if (!f.alive) continue;
      if (f.gForce > 3.2 || f.afterburnerActive) {
        if (Math.random() < 0.35) {
          f.rig.wingtipL.getWorldPosition(this.tmpA);
          this.pools.spawnParticle(this.tmpA, this.zeroVec, 0.55, 0.32, 1.35, 0xe8f6ff);
          f.rig.wingtipR.getWorldPosition(this.tmpB);
          this.pools.spawnParticle(this.tmpB, this.zeroVec, 0.55, 0.32, 1.35, 0xe8f6ff);
        }
      }
    }

    // Subtle rising volcanic ash smoke over Mount Etna & Mount Vesuvius on Italy map
    for (let v = 0; v < this.map.volcanoVents.length; v++) {
      if (Math.random() < 0.22) {
        this.tmpA.copy(this.map.volcanoVents[v]);
        this.tmpA.x += (Math.random() - 0.5) * 24;
        this.tmpA.z += (Math.random() - 0.5) * 24;
        this.tmpB.set((Math.random() - 0.5) * 8, 22 + Math.random() * 14, (Math.random() - 0.5) * 8);
        this.pools.spawnParticle(this.tmpA, this.tmpB, 3.6, 8, 26, 0x4b4846);
      }
    }
  }

  public updateProjectiles(dt: number, fighters: Fighter[]): void {
    // 1. Cannon Tracers
    for (let i = 0; i < this.pools.tracers.length; i++) {
      const t = this.pools.tracers[i];
      if (!t.active) continue;
      t.life += dt;
      if (t.life >= t.maxLife) {
        t.active = false;
        continue;
      }
      t.position.addScaledVector(t.velocity, dt);

      const samHit = this.groundDefense?.tryHit(t.position, 1.2, t.damage, t.owner?.team ?? null);
      if (samHit?.hit) {
        t.active = false;
        this.pools.spawnParticle(t.position, this.zeroVec, 0.35, 1.2, 3.5, 0xffaa44);
        if (samHit.destroyed) {
          this.pools.spawnExplosion(samHit.position, 1.6);
          this.callbacks.onExplosion(samHit.position, true);
        }
        continue;
      }

      if (this.map.checkCollision(t.position, 0.6)) {
        t.active = false;
        this.pools.spawnParticle(t.position, this.zeroVec, 0.35, 1.2, 3.5, 0xffaa44);
        continue;
      }

      for (let j = 0; j < fighters.length; j++) {
        const f = fighters[j];
        if (!f.alive || !t.owner || !t.owner.isHostileTo(f, this.ffaMode)) continue;
        const r = f.spec.hitboxRadius;
        if (t.position.distanceToSquared(f.position) <= r * r) {
          t.active = false;
          const ev = f.applyDamage(t.damage, t.owner, 'cannon');
          this.pools.spawnParticle(t.position, this.zeroVec, 0.3, 1.4, 4.2, 0xffd166);
          if (ev.killed) {
            this.pools.spawnExplosion(f.position, 1.4);
            this.callbacks.onExplosion(f.position, true);
          }
          this.callbacks.onDamage(ev);
          break;
        }
      }
    }

    // 2. Guided Missiles (Proportional Navigation + Terrain Masking)
    for (let i = 0; i < this.pools.missiles.length; i++) {
      const m = this.pools.missiles[i];
      if (!m.active) continue;
      m.life += dt;
      if (m.life >= m.maxLife) {
        m.active = false;
        m.mesh.visible = false;
        continue;
      }

      if (!m.lostLock && m.target) {
        if (!m.target.alive) {
          m.lostLock = true;
          m.target = null;
        } else if (!this.map.hasLineOfSight(m.position, m.target.position)) {
          m.target.isTerrainMaskedFromEnemy = true;
          m.lostLock = true;
          m.target = null;
        }
      }

      let aimPoint: THREE.Vector3 | null = null;
      if (!m.lostLock && m.target) {
        const dist = m.position.distanceTo(m.target.position);
        const tGo = Math.min(1.5, dist / m.speed);
        aimPoint = this.tmpA.copy(m.target.position).addScaledVector(m.target.velocity, tGo * 0.85);
      } else if (m.decoyPos) {
        aimPoint = m.decoyPos;
      }

      if (aimPoint) {
        this.tmpB.subVectors(aimPoint, m.position).normalize();
        this.tmpC.copy(m.velocity).normalize();
        const maxTurn = Math.min(1, dt * (m.decoyPos ? 4.8 : 3.4));
        this.tmpC.lerp(this.tmpB, maxTurn).normalize();
        m.velocity.copy(this.tmpC).multiplyScalar(m.speed);
      }

      m.position.addScaledVector(m.velocity, dt);
      m.mesh.position.copy(m.position);
      this.tmpD.copy(m.position).add(m.velocity);
      m.mesh.lookAt(this.tmpD);

      m.smokeTimer += dt;
      if (m.smokeTimer >= 0.036) {
        m.smokeTimer = 0;
        this.pools.spawnParticle(m.position, this.zeroVec, 0.85, 0.85, 3.8, 0xdde5ed);
      }

      const samHit = this.groundDefense?.tryHit(m.position, 2.4, 64, m.owner?.team ?? m.team);
      if (samHit?.hit) {
        m.active = false;
        m.mesh.visible = false;
        this.pools.spawnExplosion(samHit.position, 1.25);
        this.callbacks.onExplosion(samHit.position, true);
        continue;
      }

      if (this.map.checkCollision(m.position, 2.0)) {
        m.active = false;
        m.mesh.visible = false;
        this.pools.spawnExplosion(m.position, 0.9);
        this.callbacks.onExplosion(m.position, false);
        continue;
      }

      for (let j = 0; j < fighters.length; j++) {
        const f = fighters[j];
        const hostile = m.owner ? m.owner.isHostileTo(f, this.ffaMode) : m.team !== f.team;
        if (!f.alive || !hostile) continue;
        if (m.position.distanceToSquared(f.position) <= 15 * 15) {
          m.active = false;
          m.mesh.visible = false;
          this.pools.spawnExplosion(m.position, 1.35);
          this.callbacks.onExplosion(m.position, true);
          const ev = f.applyDamage(64, m.owner, 'missile');
          this.callbacks.onDamage(ev);
          break;
        }
      }
    }

    // 3. Flares
    for (let i = 0; i < this.pools.flares.length; i++) {
      const fl = this.pools.flares[i];
      if (!fl.active) continue;
      fl.life += dt;
      if (fl.life >= fl.maxLife) {
        fl.active = false;
        continue;
      }
      fl.velocity.y -= 16 * dt;
      fl.velocity.multiplyScalar(Math.max(0, 1 - dt * 1.1));
      fl.position.addScaledVector(fl.velocity, dt);

      fl.smokeTimer += dt;
      if (fl.smokeTimer >= 0.085) {
        fl.smokeTimer = 0;
        this.pools.spawnParticle(fl.position, this.zeroVec, 0.65, 0.6, 2.2, 0xffe49e);
      }
    }
  }
}
