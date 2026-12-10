import * as THREE from 'three';
import { AircraftRig, FlightInput, Team, UpgradeLevels } from '../types/game';
import { updateAircraftRigVisuals } from './AircraftModel';
import { CanyonMap } from '../world/CanyonMap';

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
  public readonly rig: AircraftRig;

  // Spatial kinematics
  public readonly position = new THREE.Vector3();
  public readonly velocity = new THREE.Vector3();
  public readonly quaternion = new THREE.Quaternion();
  public speed = 155;
  public throttle = 0.65;
  public gForce = 1.0;

  // Performance tuning (upgradable for player)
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

  // Lock-on state
  public lockedTarget: Fighter | null = null;
  public lockProgress = 0; // 0..1
  public isTerrainMaskedFromEnemy = false;

  // Lifecycle & match attribution
  public alive = true;
  public respawnTimer = 0;
  public kills = 0;
  public assists = 0;
  public deaths = 0;
  public damageDealt = 0;
  public readonly recentDamagers = new Map<string, number>();

  // Smoothed inputs for crisp arcade responsiveness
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

  // Scratch objects (zero GC in update loop)
  private readonly tmpForward = new THREE.Vector3();
  private readonly tmpRight = new THREE.Vector3();
  private readonly tmpUp = new THREE.Vector3();
  private readonly tmpQuat = new THREE.Quaternion();
  private readonly tmpAxisX = new THREE.Vector3(1, 0, 0);
  private readonly tmpAxisY = new THREE.Vector3(0, 1, 0);
  private readonly tmpAxisZ = new THREE.Vector3(0, 0, 1);

  constructor(
    id: string,
    callsign: string,
    team: Team,
    isPlayer: boolean,
    rig: AircraftRig,
    upgrades?: UpgradeLevels
  ) {
    this.id = id;
    this.callsign = callsign;
    this.team = team;
    this.isPlayer = isPlayer;
    this.rig = rig;

    if (upgrades) {
      this.applyUpgrades(upgrades);
    }
  }

  public applyUpgrades(u: UpgradeLevels): void {
    this.maxHp = 100 + (u.armor - 1) * 18;
    this.hp = this.maxHp;
    this.maxAfterburnerSpeed = 258 + (u.engine - 1) * 14;
    this.agilityScale = 1.0 + (u.engine - 1) * 0.055;
    this.cannonCoolRate = 0.34 + (u.cannon - 1) * 0.05;
    this.cannonDamage = 9 + (u.cannon - 1) * 1.4;
    this.missileLockTime = Math.max(0.95, 1.65 - (u.seeker - 1) * 0.14);
    this.missileMaxRange = 1350 + (u.seeker - 1) * 110;
  }

  public spawn(pos: THREE.Vector3, lookAtTarget: THREE.Vector3): void {
    this.position.copy(pos);
    this.rig.root.position.copy(pos);
    this.rig.root.lookAt(lookAtTarget);
    // Three.js lookAt aligns +Z toward target, but our fighter nose is -Z -> rotate Y 180 deg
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
    map: CanyonMap,
    autoLevel: boolean
  ): { crashed: boolean } {
    this.lastInput = input;

    if (!this.alive) {
      this.respawnTimer -= dt;
      return { crashed: false };
    }

    // Smooth control inputs for buttery arcade dogfight handling
    const inputLerp = Math.min(1, dt * 11);
    this.smoothPitch = THREE.MathUtils.lerp(this.smoothPitch, THREE.MathUtils.clamp(input.pitch, -1, 1), inputLerp);
    this.smoothRoll = THREE.MathUtils.lerp(this.smoothRoll, THREE.MathUtils.clamp(input.roll, -1, 1), inputLerp);
    this.smoothYaw = THREE.MathUtils.lerp(this.smoothYaw, THREE.MathUtils.clamp(input.yaw, -1, 1), inputLerp);

    // Afterburner & Airbrake energy model
    this.afterburnerActive = input.afterburner && !input.airbrake && this.afterburnerFuel > 2;
    this.airbrakeActive = input.airbrake;

    if (this.afterburnerActive) {
      this.afterburnerFuel = Math.max(0, this.afterburnerFuel - dt * 24);
      this.throttle = THREE.MathUtils.lerp(this.throttle, 1.0, dt * 5);
    } else if (this.airbrakeActive) {
      this.afterburnerFuel = Math.min(100, this.afterburnerFuel + dt * 12);
      this.throttle = THREE.MathUtils.lerp(this.throttle, 0.15, dt * 6);
    } else {
      this.afterburnerFuel = Math.min(100, this.afterburnerFuel + dt * 10);
      this.throttle = THREE.MathUtils.lerp(this.throttle, 0.65, dt * 3.5);
    }

    // Target speed & acceleration (gravity lightly affects climbs/dives for tactile feel)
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
    this.speed = THREE.MathUtils.lerp(this.speed, THREE.MathUtils.clamp(targetSpeed, this.minSpeed, this.maxAfterburnerSpeed), Math.min(1, dt * (accel / 45)));

    // Corner speed agility bonus: tightest turn rate inside the golden corner speed window!
    const cornerCenter = (this.cornerSpeedMin + this.cornerSpeedMax) * 0.5;
    const speedDelta = Math.abs(this.speed - cornerCenter) / 95;
    const cornerBonus = THREE.MathUtils.clamp(1.24 - speedDelta * 0.36, 0.78, 1.24);

    // Pitch, Roll, and Coordinated Bank-Turn Yaw
    const pitchRate = 1.55 * cornerBonus * this.agilityScale;
    const rollRate = 2.95 * this.agilityScale;
    const yawRate = 0.68 * cornerBonus * this.agilityScale;

    // Gentle optional auto-level when roll input is near zero
    let rollCmd = this.smoothRoll;
    if (autoLevel && Math.abs(input.roll) < 0.06 && Math.abs(this.tmpForward.y) < 0.85) {
      this.getRight(this.tmpRight);
      const bankSin = THREE.MathUtils.clamp(this.tmpRight.y, -1, 1);
      rollCmd += bankSin * 0.65;
    }

    // Apply local pitch (X), roll (-Z), yaw (Y)
    this.tmpQuat.setFromAxisAngle(this.tmpAxisX, this.smoothPitch * pitchRate * dt);
    this.quaternion.multiply(this.tmpQuat);

    this.tmpQuat.setFromAxisAngle(this.tmpAxisZ, -rollCmd * rollRate * dt);
    this.quaternion.multiply(this.tmpQuat);

    // Coordinated yaw into bank makes touch flying effortless
    this.getRight(this.tmpRight);
    const bankTurnAssist = -this.tmpRight.y * 0.36;
    this.tmpQuat.setFromAxisAngle(this.tmpAxisY, (this.smoothYaw + bankTurnAssist) * yawRate * dt);
    this.quaternion.multiply(this.tmpQuat);
    this.quaternion.normalize();

    // Soft ceiling push-down & arena border containment turn
    this.getForward(this.tmpForward);
    if (this.position.y > map.maxCeiling - 60 && this.tmpForward.y > 0) {
      this.tmpQuat.setFromAxisAngle(this.tmpAxisX, -dt * 1.1);
      this.quaternion.multiply(this.tmpQuat);
    }

    const borderLimit = map.mapHalfSize - 210;
    if (Math.abs(this.position.x) > borderLimit || Math.abs(this.position.z) > borderLimit) {
      // Gently steer back toward canyon center
      const toCenterX = -this.position.x;
      const toCenterZ = -this.position.z;
      const desiredYaw = Math.atan2(-toCenterX, -toCenterZ);
      const currentYaw = Math.atan2(-this.tmpForward.x, -this.tmpForward.z);
      let diff = desiredYaw - currentYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.tmpQuat.setFromAxisAngle(UP_WORLD, THREE.MathUtils.clamp(diff, -1, 1) * dt * 1.45);
      this.quaternion.premultiply(this.tmpQuat);
      this.quaternion.normalize();
    }

    // Integrate position
    this.getForward(this.tmpForward);
    this.velocity.copy(this.tmpForward).multiplyScalar(this.speed);
    this.position.addScaledVector(this.velocity, dt);

    // Compute G-force approximation for wingtip contrails
    this.gForce = 1.0 + Math.abs(this.smoothPitch) * (this.speed / 155) * 6.5;

    // Weapon cooldowns & passive ammo/flare recharge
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
      if (this.missileReloadTimer >= 16) {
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

    // Expire old assist trackers (> 12s)
    for (const [attackerId, age] of this.recentDamagers.entries()) {
      if (age + dt > 12) {
        this.recentDamagers.delete(attackerId);
      } else {
        this.recentDamagers.set(attackerId, age + dt);
      }
    }

    // Sync Three.js transform + Blender control surface animations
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

    // Check fast terrain / sea / rock arch collision
    const crashed = map.checkCollision(this.position, 4.2);
    return { crashed };
  }

  public applyDamage(amount: number, attacker: Fighter | null, weapon: 'cannon' | 'missile' | 'terrain'): DamageEvent {
    if (!this.alive) {
      return { victim: this, attacker, amount: 0, weapon, killed: false };
    }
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
}
