import * as THREE from 'three';
import { DamageEvent, Fighter } from '../aircraft/Fighter';
import { CanyonMap } from '../world/CanyonMap';
import { ObjectPools, PooledMissile } from './ObjectPools';

export interface WeaponCallbacks {
  onDamage: (event: DamageEvent) => void;
  onCannonFire: (shooter: Fighter) => void;
  onMissileLaunch: (shooter: Fighter) => void;
  onFlareDeploy: (shooter: Fighter) => void;
  onExplosion: (pos: THREE.Vector3, isBig: boolean) => void;
}

/**
 * Handles Rotary Cannon ballistics + Lead Indicator computation,
 * IR/Medium-Range Missile Lock-on & Proportional Navigation guidance,
 * Terrain Masking lock-break, and Flare decoy deflection.
 */
export class WeaponSystem {
  public readonly tracerSpeed = 920; // m/s
  public readonly cannonRange = 920; // m

  private readonly tmpA = new THREE.Vector3();
  private readonly tmpB = new THREE.Vector3();
  private readonly tmpC = new THREE.Vector3();
  private readonly tmpD = new THREE.Vector3();
  private readonly zeroVec = new THREE.Vector3();

  constructor(
    private readonly pools: ObjectPools,
    private readonly map: CanyonMap,
    private readonly callbacks: WeaponCallbacks
  ) {}

  /** Computes 3D ballistic lead intercept point for HUD lead indicator & AI gunnery */
  public computeLeadPoint(shooter: Fighter, target: Fighter, out = new THREE.Vector3()): THREE.Vector3 {
    const dist = shooter.position.distanceTo(target.position);
    const tFlight = THREE.MathUtils.clamp(dist / this.tracerSpeed, 0.05, 1.35);
    return out.copy(target.position).addScaledVector(target.velocity, tFlight);
  }

  public tryFireCannon(shooter: Fighter): boolean {
    if (!shooter.alive || shooter.cannonOverheated || shooter.cannonCooldown > 0) return false;

    shooter.cannonCooldown = 0.085; // ~700 RPM crisp arcade cadence
    shooter.cannonHeat = Math.min(1, shooter.cannonHeat + 0.042);
    if (shooter.cannonHeat >= 1) {
      shooter.cannonOverheated = true;
    }

    shooter.rig.cannonMuzzle.getWorldPosition(this.tmpA);
    shooter.getForward(this.tmpB);

    // Subtle ballistic dispersion
    this.tmpB.x += (Math.random() - 0.5) * 0.012;
    this.tmpB.y += (Math.random() - 0.5) * 0.012;
    this.tmpB.z += (Math.random() - 0.5) * 0.012;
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
    this.tmpC.copy(this.tmpB).multiplyScalar(shooter.speed + 110);

    const spawned = this.pools.spawnMissile(this.tmpA, this.tmpC, shooter, shooter.lockedTarget);
    if (!spawned) return false;

    shooter.missiles -= 1;
    shooter.missileFireCooldown = 0.85;
    shooter.lockProgress = 0.25; // Require brief re-acquire for follow-up salvo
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

    // Release 4 luminous flare bursts left & right behind the jet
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

    // Decoy incoming missiles if triggered within the countermeasure timing window (< 520m)
    for (let i = 0; i < this.pools.missiles.length; i++) {
      const m = this.pools.missiles[i];
      if (!m.active || m.lostLock || m.target !== shooter) continue;
      const dist = m.position.distanceTo(shooter.position);
      if (dist < 520) {
        m.lostLock = true;
        m.target = null;
        m.decoyPos = this.tmpA.clone().addScaledVector(this.tmpB, (Math.random() > 0.5 ? 1 : -1) * 45);
      }
    }

    this.callbacks.onFlareDeploy(shooter);
    return true;
  }

  /** Updates IR/MR missile lock-on cone & checks canyon Terrain Masking */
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
    const cosAngle = this.tmpA.dot(this.tmpB);

    // 22-degree seeker boresight cone (cos 22° ≈ 0.927)
    const inCone = cosAngle > 0.925;
    const hasLoS = inCone && this.map.hasLineOfSight(shooter.position, target.position);

    if (hasLoS) {
      shooter.lockProgress = Math.min(1, shooter.lockProgress + dt / shooter.missileLockTime);
    } else {
      // Rapidly break lock when target hides behind canyon ridges (Terrain Masking!)
      shooter.lockProgress = Math.max(0, shooter.lockProgress - dt * 2.6);
    }
  }

  /** Returns the closest active incoming missile threatening `fighter` (for RWR & AI flare timing) */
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

  /** Emits subtle wingtip vapor contrails when pulling high-G turns */
  public emitContrails(fighters: Fighter[]): void {
    for (let i = 0; i < fighters.length; i++) {
      const f = fighters[i];
      if (!f.alive) continue;
      if (f.gForce > 3.2 || f.afterburnerActive) {
        if (Math.random() < 0.42) {
          f.rig.wingtipL.getWorldPosition(this.tmpA);
          this.pools.spawnParticle(this.tmpA, this.zeroVec, 0.55, 0.32, 1.35, 0xe8f6ff);
          f.rig.wingtipR.getWorldPosition(this.tmpB);
          this.pools.spawnParticle(this.tmpB, this.zeroVec, 0.55, 0.32, 1.35, 0xe8f6ff);
        }
      }
    }
  }

  public updateProjectiles(dt: number, fighters: Fighter[]): void {
    // 1. Update Cannon Tracers
    for (let i = 0; i < this.pools.tracers.length; i++) {
      const t = this.pools.tracers[i];
      if (!t.active) continue;
      t.life += dt;
      if (t.life >= t.maxLife) {
        t.active = false;
        continue;
      }
      t.position.addScaledVector(t.velocity, dt);

      if (this.map.checkCollision(t.position, 0.6)) {
        t.active = false;
        this.pools.spawnParticle(t.position, this.zeroVec, 0.35, 1.2, 3.5, 0xffaa44);
        continue;
      }

      // Hit test against enemy fighters (generous 9.5m hitbox for mobile dogfight feel)
      for (let j = 0; j < fighters.length; j++) {
        const f = fighters[j];
        if (!f.alive || !t.owner || f.team === t.owner.team) continue;
        if (t.position.distanceToSquared(f.position) <= 9.5 * 9.5) {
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

    // 2. Update Guided Missiles (Proportional Navigation + Terrain Masking)
    for (let i = 0; i < this.pools.missiles.length; i++) {
      const m = this.pools.missiles[i];
      if (!m.active) continue;
      m.life += dt;
      if (m.life >= m.maxLife) {
        m.active = false;
        m.mesh.visible = false;
        continue;
      }

      // Check Terrain Masking on live target: flying behind canyon peaks breaks missile guidance!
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

      // Guidance steering
      let aimPoint: THREE.Vector3 | null = null;
      if (!m.lostLock && m.target) {
        // Proportional navigation lead approximation
        const dist = m.position.distanceTo(m.target.position);
        const tGo = Math.min(1.5, dist / m.speed);
        aimPoint = this.tmpA.copy(m.target.position).addScaledVector(m.target.velocity, tGo * 0.85);
      } else if (m.decoyPos) {
        aimPoint = m.decoyPos;
      }

      if (aimPoint) {
        this.tmpB.subVectors(aimPoint, m.position).normalize();
        this.tmpC.copy(m.velocity).normalize();
        // Max turn rate ~ 3.4 rad/s (agile IR missile, yet dodgeable with hard break + flares)
        const maxTurn = Math.min(1, dt * (m.decoyPos ? 4.8 : 3.4));
        this.tmpC.lerp(this.tmpB, maxTurn).normalize();
        m.velocity.copy(this.tmpC).multiplyScalar(m.speed);
      }

      m.position.addScaledVector(m.velocity, dt);
      m.mesh.position.copy(m.position);
      this.tmpD.copy(m.position).add(m.velocity);
      m.mesh.lookAt(this.tmpD);

      // Pooled missile smoke plume
      m.smokeTimer += dt;
      if (m.smokeTimer >= 0.032) {
        m.smokeTimer = 0;
        this.pools.spawnParticle(m.position, this.zeroVec, 0.85, 0.85, 3.8, 0xdde5ed);
      }

      // Terrain impact
      if (this.map.checkCollision(m.position, 2.0)) {
        m.active = false;
        m.mesh.visible = false;
        this.pools.spawnExplosion(m.position, 0.9);
        this.callbacks.onExplosion(m.position, false);
        continue;
      }

      // Proximity fuse detonation against enemy aircraft
      for (let j = 0; j < fighters.length; j++) {
        const f = fighters[j];
        if (!f.alive || !m.owner || f.team === m.owner.team) continue;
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

    // 3. Update Flares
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
      if (fl.smokeTimer >= 0.08) {
        fl.smokeTimer = 0;
        this.pools.spawnParticle(fl.position, this.zeroVec, 0.65, 0.6, 2.2, 0xffe49e);
      }
    }
  }
}
