import * as THREE from 'three';
import {
  AIArchetype,
  AIDifficulty,
  AircraftRig,
  AircraftSpec,
  FlightInput,
  LoadoutId,
  Team,
  UpgradeLevels
} from '../types/game';
import { getDifficultyProfile } from '../ai/RivalGenerator';
import { updateAircraftRigVisuals } from './AircraftModel';
import { WorldMap } from '../world/WorldMap';

const UP_WORLD = new THREE.Vector3(0, 1, 0);

export interface DamageEvent {
  victim: Fighter;
  attacker: Fighter | null;
  amount: number;
  weapon: 'cannon' | 'missile' | 'terrain';
  killed: boolean;
}

export class Fighter {
  public readonly id: string;
  public readonly callsign: string;
  public readonly team: Team;
  public readonly isPlayer: boolean;
  public readonly spec: AircraftSpec;
  public readonly loadout: LoadoutId;
  public readonly rig: AircraftRig;

  // Per-rival AI profile
  public readonly difficulty: AIDifficulty;
  public readonly archetype: AIArchetype;
  public readonly isBoss: boolean;

  // Spatial kinematics
  public readonly position = new THREE.Vector3();
  public readonly velocity = new THREE.Vector3();
  public readonly quaternion = new THREE.Quaternion();
  public speed = 155;
  public throttle = 0.65;
  public gForce = 1.0;

  // Tuned flight & weapon parameters
  public maxHp = 100;
  public hp = 100;
  public minSpeed = 95;
  public cruiseSpeed = 158;
  public cornerSpeedMin = 138;
  public cornerSpeedMax = 176;
  public maxAfterburnerSpeed = 258;
  public agilityScale = 1.0;
  public cannonCoolRate = 0.34;
  public cannonDamage = 9;
  public cannonFireInterval = 0.085;
  public missileLockTime = 1.65;
  public missileMaxRange = 1350;

  // Resources & combat timers
  public afterburnerFuel = 100;
  public afterburnerActive = false;
  public airbrakeActive = false;
  public cannonHeat = 0;
  public cannonOverheated = false;
  public cannonCooldown = 0;

  public maxMissiles = 4;
  public missiles = 4;
  public missileReloadTimer = 0;
  public missileFireCooldown = 0;

  public maxFlares = 3;
  public flares = 3;
  public flareCooldown = 0;
  public flareRefillTimer = 0;

  // Landing gear and electronic countermeasures
  public gearDown = false;
  public ecmActive = false;
  public ecmTimer = 0;
  public ecmCooldown = 0;

  // Lock-on state
  public lockedTarget: Fighter | null = null;
  public lockProgress = 0;
  public isTerrainMaskedFromEnemy = false;

  // Lifecycle & match attribution
  public alive = true;
  public respawnTimer = 0;
  public kills = 0;
  public assists = 0;
  public deaths = 0;
  public damageDealt = 0;
  public readonly recentDamagers = new Map<string, number>();

  // Smoothed inputs
  public smoothPitch = 0;
  public smoothRoll = 0;
  public smoothYaw = 0;
  public lastInput: FlightInput = {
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

  private readonly tmpForward = new THREE.Vector3();
  private readonly tmpRight = new THREE.Vector3();
  private readonly tmpQuat = new THREE.Quaternion();
  private readonly tmpAxisX = new THREE.Vector3(1, 0, 0);
  private readonly tmpAxisY = new THREE.Vector3(0, 1, 0);
  private readonly tmpAxisZ = new THREE.Vector3(0, 0, 1);

  constructor(opts: {
    id: string;
    callsign: string;
    team: Team;
    isPlayer: boolean;
    spec: AircraftSpec;
    rig: AircraftRig;
    difficulty?: AIDifficulty;
    archetype?: AIArchetype;
    isBoss?: boolean;
    upgrades?: UpgradeLevels;
    loadout?: LoadoutId;
  }) {
    this.id = opts.id;
    this.callsign = opts.callsign;
    this.team = opts.team;
    this.isPlayer = opts.isPlayer;
    this.spec = opts.spec;
    this.rig = opts.rig;
    this.loadout = opts.loadout ?? 'balanced';
    this.difficulty = opts.difficulty ?? 'regular';
    this.archetype = opts.archetype ?? 'aggressor';
    this.isBoss = opts.isBoss ?? false;

    this.applySpec(opts.spec, opts.upgrades, this.loadout);
  }

  private applySpec(s: AircraftSpec, upgrades?: UpgradeLevels, loadout: LoadoutId = 'balanced'): void {
    const diffMult = this.isPlayer ? 1.0 : getDifficultyProfile(this.difficulty).hpMultiplier;
    const bossBonus = this.isBoss ? 1.25 : 1.0;

    this.maxHp = Math.round(s.baseHp * diffMult * bossBonus);
    this.hp = this.maxHp;
    this.minSpeed = s.minSpeed;
    this.cruiseSpeed = s.cruiseSpeed;
    this.cornerSpeedMin = s.cornerSpeedMin;
    this.cornerSpeedMax = s.cornerSpeedMax;
    this.maxAfterburnerSpeed = s.maxAfterburnerSpeed;
    this.agilityScale = s.agility;
    this.maxMissiles = s.maxMissiles;
    this.missiles = s.maxMissiles;
    this.maxFlares = s.maxFlares;
    this.flares = s.maxFlares;
    this.cannonDamage = s.cannonDamage;
    this.cannonFireInterval = s.cannonFireInterval;
    this.cannonCoolRate = s.cannonCoolRate;
    this.missileLockTime = s.missileLockTime;
    this.missileMaxRange = s.missileMaxRange;

    if (upgrades) {
      this.maxHp += (upgrades.armor - 1) * 18;
      this.hp = this.maxHp;
      this.maxAfterburnerSpeed += (upgrades.engine - 1) * 14;
      this.agilityScale += (upgrades.engine - 1) * 0.055;
      this.cannonCoolRate += (upgrades.cannon - 1) * 0.05;
      this.cannonDamage += (upgrades.cannon - 1) * 1.4;
      this.missileLockTime = Math.max(0.85, this.missileLockTime - (upgrades.seeker - 1) * 0.14);
      this.missileMaxRange += (upgrades.seeker - 1) * 110;
    }

    if (loadout === 'interceptor') {
      this.maxMissiles += 2;
      this.missileMaxRange *= 1.2;
      this.agilityScale *= 0.97;
    } else if (loadout === 'strike') {
      this.maxHp = Math.round(this.maxHp * 1.25);
      this.maxFlares += 1;
      this.agilityScale *= 0.94;
    } else if (loadout === 'gunner') {
      this.cannonDamage *= 1.4;
      this.cannonCoolRate *= 1.15;
      this.maxMissiles = Math.max(2, this.maxMissiles - 2);
    }

    this.hp = this.maxHp;
    this.missiles = this.maxMissiles;
    this.flares = this.maxFlares;
  }

  public isHostileTo(other: Fighter, ffaMode: boolean): boolean {
    if (other.id === this.id) return false;
    if (ffaMode) return true;
    return other.team !== this.team;
  }

  public spawn(pos: THREE.Vector3, lookAtTarget: THREE.Vector3): void {
    this.position.copy(pos);
    this.rig.root.position.copy(pos);
    this.rig.root.lookAt(lookAtTarget);
    this.rig.root.rotateY(Math.PI);
    this.quaternion.copy(this.rig.root.quaternion);

    this.speed = this.cruiseSpeed;
    this.throttle = 0.65;
    this.hp = this.maxHp;
    this.afterburnerFuel = 100;
    this.cannonHeat = 0;
    this.cannonOverheated = false;
    this.missiles = this.maxMissiles;
    this.flares = this.maxFlares;
    this.flareCooldown = 0;
    this.gearDown = false;
    this.ecmActive = false;
    this.ecmTimer = 0;
    this.ecmCooldown = 0;
    this.lockProgress = 0;
    this.alive = true;
    this.respawnTimer = 0;
    this.recentDamagers.clear();
    this.rig.root.visible = true;

    this.getForward(this.velocity).multiplyScalar(this.speed);
  }

  public getForward(out = new THREE.Vector3()): THREE.Vector3 {
    return out.set(0, 0, -1).applyQuaternion(this.quaternion).normalize();
  }

  public getRight(out = new THREE.Vector3()): THREE.Vector3 {
    return out.set(1, 0, 0).applyQuaternion(this.quaternion).normalize();
  }

  public getUp(out = new THREE.Vector3()): THREE.Vector3 {
    return out.set(0, 1, 0).applyQuaternion(this.quaternion).normalize();
  }

  public isAtCornerSpeed(): boolean {
    return this.speed >= this.cornerSpeedMin && this.speed <= this.cornerSpeedMax;
  }

  public update(
    dt: number,
    elapsed: number,
    input: FlightInput,
    map: WorldMap,
    autoLevel: boolean
  ): { crashed: boolean } {
    this.lastInput = input;

    if (!this.alive) {
      this.respawnTimer -= dt;
      return { crashed: false };
    }

    const inputLerp = Math.min(1, dt * 11);
    this.smoothPitch = THREE.MathUtils.lerp(this.smoothPitch, THREE.MathUtils.clamp(input.pitch, -1, 1), inputLerp);
    this.smoothRoll = THREE.MathUtils.lerp(this.smoothRoll, THREE.MathUtils.clamp(input.roll, -1, 1), inputLerp);
    this.smoothYaw = THREE.MathUtils.lerp(this.smoothYaw, THREE.MathUtils.clamp(input.yaw, -1, 1), inputLerp);

    // Afterburner (or War Emergency Power WEP on WWII warbirds!) & Airbrake
    this.afterburnerActive = input.afterburner && !input.airbrake && this.afterburnerFuel > 2;
    this.airbrakeActive = input.airbrake;

    if (this.afterburnerActive) {
      this.afterburnerFuel = Math.max(0, this.afterburnerFuel - dt * 23);
      this.throttle = THREE.MathUtils.lerp(this.throttle, 1.0, dt * 5);
    } else if (this.airbrakeActive) {
      this.afterburnerFuel = Math.min(100, this.afterburnerFuel + dt * 12);
      this.throttle = THREE.MathUtils.lerp(this.throttle, 0.15, dt * 6);
    } else {
      this.afterburnerFuel = Math.min(100, this.afterburnerFuel + dt * 10);
      this.throttle = THREE.MathUtils.lerp(this.throttle, 0.65, dt * 3.5);
    }

    this.getForward(this.tmpForward);
    const climbSlope = this.tmpForward.y;
    let targetSpeed = this.cruiseSpeed;
    let accel = 42;
    if (this.afterburnerActive) {
      targetSpeed = this.maxAfterburnerSpeed;
      accel = 78;
    } else if (this.airbrakeActive) {
      targetSpeed = this.minSpeed;
      accel = 98;
    }
    targetSpeed -= climbSlope * 24;
    if (this.gearDown) targetSpeed = Math.min(targetSpeed, 148);
    this.speed = THREE.MathUtils.lerp(
      this.speed,
      THREE.MathUtils.clamp(targetSpeed, this.minSpeed, this.maxAfterburnerSpeed),
      Math.min(1, dt * (accel / 45))
    );

    const cornerCenter = (this.cornerSpeedMin + this.cornerSpeedMax) * 0.5;
    const speedDelta = Math.abs(this.speed - cornerCenter) / 95;
    const cornerBonus = THREE.MathUtils.clamp(1.24 - speedDelta * 0.36, 0.78, 1.24);
    const gearPenalty = this.gearDown ? 0.82 : 1;

    const pitchRate = 1.55 * cornerBonus * this.agilityScale * gearPenalty;
    const rollRate = 2.95 * this.agilityScale * gearPenalty;
    const yawRate = 0.68 * cornerBonus * this.agilityScale * gearPenalty;

    let rollCmd = this.smoothRoll;
    if (autoLevel && Math.abs(input.roll) < 0.06 && Math.abs(this.tmpForward.y) < 0.85) {
      this.getRight(this.tmpRight);
      rollCmd += THREE.MathUtils.clamp(this.tmpRight.y, -1, 1) * 0.65;
    }

    this.tmpQuat.setFromAxisAngle(this.tmpAxisX, this.smoothPitch * pitchRate * dt);
    this.quaternion.multiply(this.tmpQuat);

    this.tmpQuat.setFromAxisAngle(this.tmpAxisZ, -rollCmd * rollRate * dt);
    this.quaternion.multiply(this.tmpQuat);

    this.getRight(this.tmpRight);
    const bankTurnAssist = -this.tmpRight.y * 0.36;
    this.tmpQuat.setFromAxisAngle(this.tmpAxisY, (this.smoothYaw + bankTurnAssist) * yawRate * dt);
    this.quaternion.multiply(this.tmpQuat);
    this.quaternion.normalize();

    this.getForward(this.tmpForward);
    if (this.position.y > map.maxCeiling - 60 && this.tmpForward.y > 0) {
      this.tmpQuat.setFromAxisAngle(this.tmpAxisX, -dt * 1.1);
      this.quaternion.multiply(this.tmpQuat);
    }

    const borderLimit = map.mapHalfSize - 210;
    if (Math.abs(this.position.x) > borderLimit || Math.abs(this.position.z) > borderLimit) {
      const desiredYaw = Math.atan2(this.position.x, this.position.z);
      const currentYaw = Math.atan2(-this.tmpForward.x, -this.tmpForward.z);
      let diff = desiredYaw - currentYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.tmpQuat.setFromAxisAngle(UP_WORLD, THREE.MathUtils.clamp(diff, -1, 1) * dt * 1.45);
      this.quaternion.premultiply(this.tmpQuat);
      this.quaternion.normalize();
    }

    this.getForward(this.tmpForward);
    this.velocity.copy(this.tmpForward).multiplyScalar(this.speed);
    this.position.addScaledVector(this.velocity, dt);

    this.gForce = 1.0 + Math.abs(this.smoothPitch) * (this.speed / 155) * 6.5;

    this.cannonCooldown = Math.max(0, this.cannonCooldown - dt);
    if (!input.fireCannon || this.cannonOverheated) {
      this.cannonHeat = Math.max(0, this.cannonHeat - this.cannonCoolRate * dt);
      if (this.cannonOverheated && this.cannonHeat <= 0.25) {
        this.cannonOverheated = false;
      }
    }

    this.missileFireCooldown = Math.max(0, this.missileFireCooldown - dt);
    if (this.missiles < this.maxMissiles) {
      this.missileReloadTimer += dt;
      if (this.missileReloadTimer >= 15) {
        this.missileReloadTimer = 0;
        this.missiles += 1;
      }
    }

    this.flareCooldown = Math.max(0, this.flareCooldown - dt);
    if (this.flares < this.maxFlares) {
      this.flareRefillTimer += dt;
      if (this.flareRefillTimer >= 11) {
        this.flareRefillTimer = 0;
        this.flares += 1;
      }
    }

    this.ecmCooldown = Math.max(0, this.ecmCooldown - dt);
    if (this.ecmActive) {
      this.ecmTimer = Math.max(0, this.ecmTimer - dt);
      if (this.ecmTimer <= 0) this.ecmActive = false;
    }

    for (const [attackerId, age] of this.recentDamagers.entries()) {
      if (age + dt > 12) this.recentDamagers.delete(attackerId);
      else this.recentDamagers.set(attackerId, age + dt);
    }

    this.rig.root.position.copy(this.position);
    this.rig.root.quaternion.copy(this.quaternion);
    updateAircraftRigVisuals(
      this.rig,
      dt,
      elapsed,
      this.throttle,
      this.afterburnerActive,
      this.smoothPitch,
      this.smoothRoll,
      this.smoothYaw,
      this.missiles
    );

    const crashed = map.checkCollision(this.position, 4.2);
    return { crashed };
  }

  public applyDamage(amount: number, attacker: Fighter | null, weapon: 'cannon' | 'missile' | 'terrain'): DamageEvent {
    if (!this.alive) return { victim: this, attacker, amount: 0, weapon, killed: false };

    this.hp = Math.max(0, this.hp - amount);
    if (attacker && attacker.id !== this.id) {
      attacker.damageDealt += Math.round(amount);
      this.recentDamagers.set(attacker.id, 0);
    }

    const killed = this.hp <= 0;
    if (killed) {
      this.alive = false;
      this.respawnTimer = 3.2;
      this.deaths += 1;
      this.rig.root.visible = false;
      this.lockProgress = 0;
    }
    return { victim: this, attacker, amount, weapon, killed };
  }

  public applyRepairRing(): void {
    this.hp = Math.min(this.maxHp, this.hp + this.maxHp * 0.65);
    this.missiles = this.maxMissiles;
    this.flares = this.maxFlares;
    this.afterburnerFuel = 100;
  }

  public resetForRunwayRecovery(): void {
    this.hp = this.maxHp;
    this.missiles = this.maxMissiles;
    this.flares = this.maxFlares;
    this.afterburnerFuel = 100;
    this.cannonHeat = 0;
    this.cannonOverheated = false;
  }

  public toggleGear(): boolean {
    this.gearDown = !this.gearDown;
    return this.gearDown;
  }

  public activateEcm(): boolean {
    if (!this.alive || this.ecmCooldown > 0) return false;
    this.ecmActive = true;
    this.ecmTimer = 5;
    this.ecmCooldown = 18;
    return true;
  }
}
