import * as THREE from 'three';
import {
  ChunkFeatures,
  GameMode,
  GearType,
  GrabType,
  InputState,
  KickerData,
  RailSplineData,
  RiderSnapshot,
  RiderStateKind
} from '../types';
import { MountainTerrain, finishDistanceFor } from './terrain';
import { TrickEngine } from './tricks';

export interface PhysicsCallbacks {
  onOlliePop?: (power: number, isKicker: boolean) => void;
  onLandStomp?: (impactSpeed: number, bankedPoints: number) => void;
  onWipeout?: () => void;
  onRailEnter?: () => void;
  onRailExit?: () => void;
  onSpinWhoosh?: (intensity: number) => void;
  onBoostActivate?: () => void;
  onRunFinish?: () => void;
}

const GRAVITY = 28.5;

function wrapAngle(a: number): number {
  let r = (a + Math.PI) % (Math.PI * 2);
  if (r < 0) r += Math.PI * 2;
  return r - Math.PI;
}

/**
 * Custom Arcade Downhill Carving, Big-Air Rotation & Spline-Grind Physics Controller.
 * Zero third-party physics dependencies; strict zero-GC scratch vectors in hot loop.
 */
export class RiderPhysics {
  private readonly terrain: MountainTerrain;
  private readonly tricks: TrickEngine;
  private readonly cb: PhysicsCallbacks;

  public gear: GearType = 'snowboard';
  public mode: GameMode = 'slopestyle';

  public state: RiderStateKind = 'grounded';
  public pos = new THREE.Vector3(0, 0, 0);
  public vel = new THREE.Vector3(0, 0, -14);

  /** Downhill heading in radians (0 = -Z, + = right/+X, - = left/-X) */
  public heading = 0;
  public carveLean = 0;
  public edgeIntensity = 0;
  public pitch = 0;
  public roll = 0;

  // Mid-air rotation state
  public airSpinYaw = 0;
  public airFlipPitch = 0;
  private airSpinVel = 0;
  private airFlipVel = 0;
  private airTime = 0;
  private whooshCooldown = 0;

  // Ollie & stance compression
  public crouchCharge = 0;
  public tuckAmount = 0;
  public landCompress = 0;
  public activeGrab: GrabType = 'none';

  // Rail grind state
  private activeRail: RailSplineData | null = null;
  private railT = 0;
  private railSpeed = 0;
  public railBalance = 0;
  private railBalanceVel = 0;
  private railCooldown = 0;

  // Boost & recovery
  public adrenaline = 25;
  public boosting = false;
  public wipeoutTimer = 0;
  private lastRampLip = 0;
  private lastRampSlope = 0;
  private wasOnRamp = false;

  // Reusable scratch vectors (zero allocations per frame)
  private readonly tmpNormal = new THREE.Vector3();
  private readonly tmpRailPos = new THREE.Vector3();
  private readonly tmpRailTan = new THREE.Vector3();
  private readonly tmpForward = new THREE.Vector3();

  constructor(terrain: MountainTerrain, tricks: TrickEngine, cb: PhysicsCallbacks = {}) {
    this.terrain = terrain;
    this.tricks = tricks;
    this.cb = cb;
    this.reset('slopestyle', 'snowboard');
  }

  public reset(mode: GameMode, gear: GearType): void {
    this.mode = mode;
    this.gear = gear;
    this.state = 'grounded';
    const startZ = -10;
    const startX = this.terrain.getPisteCenterX(startZ);
    const startY = this.terrain.getHeight(startX, startZ);
    this.pos.set(startX, startY, startZ);
    this.heading = this.terrain.getPisteYaw(startZ);
    this.vel.set(Math.sin(this.heading) * 14, 0, -Math.cos(this.heading) * 14);
    this.carveLean = 0;
    this.edgeIntensity = 0;
    this.pitch = 0;
    this.roll = 0;
    this.airSpinYaw = 0;
    this.airFlipPitch = 0;
    this.airSpinVel = 0;
    this.airFlipVel = 0;
    this.airTime = 0;
    this.crouchCharge = 0;
    this.tuckAmount = 0;
    this.landCompress = 0;
    this.activeGrab = 'none';
    this.activeRail = null;
    this.railT = 0;
    this.railBalance = 0;
    this.railBalanceVel = 0;
    this.railCooldown = 0;
    this.adrenaline = 30;
    this.boosting = false;
    this.wipeoutTimer = 0;
    this.wasOnRamp = false;
    this.lastRampLip = 0;
    this.lastRampSlope = 0;
  }

  public update(dt: number, input: InputState, nearbyChunks: ChunkFeatures[]): void {
    const step = Math.min(dt, 0.05);
    if (this.railCooldown > 0) this.railCooldown -= step;
    if (this.whooshCooldown > 0) this.whooshCooldown -= step;
    if (this.landCompress > 0) this.landCompress = Math.max(0, this.landCompress - step * 3.8);

    // Check finish line crossing (Slopestyle 2,500m / Daily Descent 1,500m)
    const finishDist = finishDistanceFor(this.mode);
    if (Number.isFinite(finishDist) && this.state !== 'finished' && -this.pos.z >= finishDist) {
      if (this.state === 'airborne' || this.state === 'grinding') {
        this.tricks.stompLanding();
      }
      this.state = 'finished';
      this.cb.onRunFinish?.();
      return;
    }

    if (this.state === 'finished') {
      // Gentle coast to a halt past the finish arch
      this.vel.multiplyScalar(Math.max(0, 1 - step * 2.2));
      this.pos.x += this.vel.x * step;
      this.pos.z += this.vel.z * step;
      this.pos.y = this.terrain.getHeight(this.pos.x, this.pos.z);
      return;
    }

    // Handle Adrenaline Boost activation
    if (input.boostHeld && this.state !== 'wipeout') {
      if (!this.boosting && this.adrenaline >= 30) {
        this.boosting = true;
        this.cb.onBoostActivate?.();
      }
    }
    if (this.boosting) {
      this.adrenaline = Math.max(0, this.adrenaline - step * 34);
      if (this.adrenaline <= 0 || (!input.boostHeld && this.adrenaline < 15)) {
        this.boosting = false;
      }
    }

    if (this.state === 'wipeout') {
      this.updateWipeout(step);
    } else if (this.state === 'grinding') {
      this.updateGrinding(step, input);
    } else if (this.state === 'airborne') {
      this.updateAirborne(step, input, nearbyChunks);
    } else {
      this.updateGrounded(step, input, nearbyChunks);
    }

    // Check slalom gates whenever active
    if (this.state !== 'wipeout') {
      this.checkSlalomGates(nearbyChunks);
    }

    const speedKmh = Math.hypot(this.vel.x, this.vel.z) * 3.6;
    this.tricks.tick(step, speedKmh);
  }

  private sampleSurface(x: number, z: number, chunks: ChunkFeatures[]): {
    height: number;
    onRamp: boolean;
    lipFactor: number;
    launchSlope: number;
    kicker: KickerData | null;
  } {
    const baseH = this.terrain.getHeight(x, z);
    let bestExtra = 0;
    let bestLip = 0;
    let bestSlope = 0;
    let bestKicker: KickerData | null = null;

    for (let c = 0; c < chunks.length; c++) {
      const kickers = chunks[c]!.kickers;
      for (let i = 0; i < kickers.length; i++) {
        const k = kickers[i]!;
        if (Math.abs(z - k.z) > k.length * 0.7 || Math.abs(x - k.x) > k.width * 0.8) continue;
        const evalRes = this.terrain.evaluateKicker(k, x, z);
        if (evalRes.onRamp && evalRes.extraHeight >= bestExtra) {
          bestExtra = evalRes.extraHeight;
          bestLip = evalRes.lipFactor;
          bestSlope = evalRes.launchSlope;
          bestKicker = k;
        }
      }
    }

    return {
      height: baseH + bestExtra,
      onRamp: bestKicker !== null,
      lipFactor: bestLip,
      launchSlope: bestSlope,
      kicker: bestKicker
    };
  }

  private updateGrounded(dt: number, input: InputState, chunks: ChunkFeatures[]): void {
    const isSkis = this.gear === 'skis';
    this.activeGrab = 'none';
    this.airSpinYaw = 0;
    this.airFlipPitch = 0;

    // 1. Steering & Carving Response
    const steer = input.steerX;
    const tuckInput = Math.max(0, input.steerY);
    const brakeInput = Math.max(0, -input.steerY);

    const turnRate = isSkis ? 2.45 : 2.05;
    this.heading += steer * turnRate * dt;
    // Gently prevent turning uphill (keeps alpine downhill flow clean)
    const pisteYaw = this.terrain.getPisteYaw(this.pos.z);
    const maxAngleOffDownhill = 1.12;
    this.heading = Math.max(
      pisteYaw - maxAngleOffDownhill,
      Math.min(pisteYaw + maxAngleOffDownhill, this.heading)
    );

    const targetLean = steer * (isSkis ? 0.62 : 0.74);
    this.carveLean += (targetLean - this.carveLean) * Math.min(1, dt * 10);
    this.tuckAmount += (tuckInput - this.tuckAmount) * Math.min(1, dt * 8);

    // 2. Slope Gravity + Carving Drag + Tuck + Boost
    const normal = this.terrain.getNormal(this.pos.x, this.pos.z, this.tmpNormal);
    this.tmpForward.set(Math.sin(this.heading), 0, -Math.cos(this.heading)).normalize();

    // Downhill acceleration from slope steepness along heading
    const slopeGrad = -(normal.x * this.tmpForward.x + normal.z * this.tmpForward.z) / Math.max(0.25, normal.y);
    const gravityAccel = Math.max(3.5, slopeGrad * GRAVITY * 1.15);

    let speed = Math.hypot(this.vel.x, this.vel.z);
    const maxSpeed = (isSkis ? 39.5 : 35.8) + (this.boosting ? 11.5 : 0) + tuckInput * (isSkis ? 5.2 : 3.4);
    const minSpeed = 10.5;

    // Carving digs edges in -> crisp slight speed scrub + snow spray
    const carveScrub = Math.abs(steer) * (isSkis ? 4.2 : 5.2) * (speed / 30);
    const brakeDrag = brakeInput * 18.0;
    const aeroDrag = (0.011 - tuckInput * 0.0042) * speed * speed;
    const boostAccel = this.boosting ? 19.0 : 0;

    speed += (gravityAccel + boostAccel - carveScrub - brakeDrag - aeroDrag) * dt;
    speed = Math.max(minSpeed, Math.min(maxSpeed, speed));

    this.edgeIntensity = Math.min(1, Math.abs(this.carveLean) * 1.25 + brakeInput * 0.85) * Math.min(1, speed / 22);

    this.vel.x = this.tmpForward.x * speed;
    this.vel.z = this.tmpForward.z * speed;

    // Advance horizontally
    this.pos.x += this.vel.x * dt;
    this.pos.z += this.vel.z * dt;

    // Keep rider safely within extreme mountain cliff corridor
    const centerX = this.terrain.getPisteCenterX(this.pos.z);
    const dxCenter = this.pos.x - centerX;
    if (Math.abs(dxCenter) > 42) {
      this.pos.x = centerX + Math.sign(dxCenter) * 42;
      this.heading = pisteYaw - Math.sign(dxCenter) * 0.35;
    }

    // 3. Evaluate Snow Surface & Kicker Ramps
    const surf = this.sampleSurface(this.pos.x, this.pos.z, chunks);

    // Check automatic launch when riding off the lip of a kicker or cliff drop
    const prevY = this.pos.y;
    const dropGap = prevY - surf.height;

    if (this.wasOnRamp && !surf.onRamp && this.lastRampLip > 0.25) {
      const rampBoost = Math.max(8.5, speed * Math.max(0.32, this.lastRampSlope) + this.crouchCharge * 8.5);
      this.launchIntoAir(rampBoost, true);
      this.wasOnRamp = false;
      this.lastRampLip = 0;
      return;
    }

    if (!surf.onRamp && dropGap > 1.1 && speed > 16) {
      // Natural cliff drop launch!
      this.launchIntoAir(Math.max(2.5, this.vel.y), false);
      return;
    }

    this.wasOnRamp = surf.onRamp;
    this.lastRampLip = surf.lipFactor;
    this.lastRampSlope = surf.launchSlope;

    const prevH = this.pos.y;
    this.pos.y = surf.height;
    this.vel.y = (this.pos.y - prevH) / Math.max(0.004, dt);

    // Smoothly align pitch/roll to slope + carve lean
    const targetPitch = surf.onRamp
      ? surf.launchSlope * 0.65
      : Math.atan2(this.vel.y, Math.max(1, speed)) * 0.72;
    this.pitch += (targetPitch - this.pitch) * Math.min(1, dt * 10);
    this.roll += (-this.carveLean * 0.55 - this.roll) * Math.min(1, dt * 10);

    // 4. Ollie Charge & Release
    if (input.jumpHeld) {
      this.crouchCharge = Math.min(1, this.crouchCharge + dt * 2.1);
    }
    if (input.jumpReleased) {
      const basePop = 9.2 + this.crouchCharge * 6.4;
      const kickerBonus = surf.onRamp ? 1.0 + surf.lipFactor * 0.85 : 1.0;
      const upVel = basePop * kickerBonus + (surf.onRamp ? speed * surf.launchSlope * 0.45 : 0);
      this.launchIntoAir(upVel, surf.onRamp && surf.lipFactor > 0.2);
      return;
    }

    // 5. Check Rail Entry (if approaching a rail right at snow level)
    if (this.railCooldown <= 0 && this.tryLockOntoRail(chunks)) {
      return;
    }

    // 6. Check Obstacle Collisions (Trees & Boulders)
    this.checkObstacleCollisions(chunks);
  }

  private launchIntoAir(upwardVel: number, isKicker: boolean): void {
    const power = this.crouchCharge;
    this.state = 'airborne';
    this.vel.y = Math.min(27.5, Math.max(7.5, upwardVel));
    this.crouchCharge = 0;
    this.airTime = 0;
    this.airSpinYaw = 0;
    this.airFlipPitch = 0;
    this.airSpinVel = 0;
    this.airFlipVel = 0;
    this.edgeIntensity = 0;
    this.wasOnRamp = false;
    this.tricks.onEnterAir();
    this.cb.onOlliePop?.(power, isKicker);
  }

  private updateAirborne(dt: number, input: InputState, chunks: ChunkFeatures[]): void {
    const isBoard = this.gear === 'snowboard';
    this.airTime += dt;

    // Parabolic flight with subtle air control
    this.vel.y -= GRAVITY * dt;
    this.pos.x += this.vel.x * dt;
    this.pos.y += this.vel.y * dt;
    this.pos.z += this.vel.z * dt;

    // Gentle mid-air lateral drift so player can line up rails/landings
    this.pos.x += input.steerX * 3.8 * dt;

    // Mid-air Spins (Yaw) & Flips (Pitch)
    const maxSpinRate = isBoard ? 7.8 : 6.4; // Snowboard spins faster!
    const maxFlipRate = isBoard ? 6.6 : 6.2;

    const spinInput = input.steerX;
    const flipInput = input.steerY; // +up = frontflip, -down = backflip

    if (Math.abs(spinInput) > 0.12) {
      this.airSpinVel += (spinInput * maxSpinRate - this.airSpinVel) * Math.min(1, dt * 11);
    } else {
      // Gentle damping + magnetic snap toward clean 180° landing alignment
      this.airSpinVel *= Math.max(0, 1 - dt * 5.5);
      const nearestHalf = Math.round(this.airSpinYaw / Math.PI) * Math.PI;
      const spinErr = nearestHalf - this.airSpinYaw;
      if (Math.abs(spinErr) < 0.72) {
        this.airSpinYaw += spinErr * Math.min(1, dt * 6.5);
      }
    }

    if (Math.abs(flipInput) > 0.16) {
      this.airFlipVel += (flipInput * maxFlipRate - this.airFlipVel) * Math.min(1, dt * 11);
    } else {
      this.airFlipVel *= Math.max(0, 1 - dt * 5.8);
      // Forgiving upright assist when player releases flip stick near level
      const flipErr = -wrapAngle(this.airFlipPitch);
      if (Math.abs(flipErr) < 0.78) {
        this.airFlipPitch += flipErr * Math.min(1, dt * 7.2);
      }
    }

    const dYaw = this.airSpinVel * dt;
    const dPitch = this.airFlipVel * dt;
    this.airSpinYaw += dYaw;
    this.airFlipPitch += dPitch;

    if ((Math.abs(this.airSpinVel) > 4.2 || Math.abs(this.airFlipVel) > 4.0) && this.whooshCooldown <= 0) {
      this.cb.onSpinWhoosh?.(Math.min(1, (Math.abs(this.airSpinVel) + Math.abs(this.airFlipVel)) / 10));
      this.whooshCooldown = 0.34;
    }

    // Resolve contextual grab (combining steer with grab button unlocks Mute & Japan Air!)
    let grab: GrabType = input.grab;
    if (grab === 'indy' && input.steerX < -0.35) grab = 'mute';
    if (grab === 'tail' && input.steerY < -0.35) grab = 'japan';
    this.activeGrab = grab;

    // Check Rail Magnet Lock-On while descending / near rail height
    if (this.railCooldown <= 0 && this.airTime > 0.1 && this.vel.y < 6.5) {
      if (this.tryLockOntoRail(chunks)) {
        return;
      }
    }

    // Evaluate snow height underneath
    const surf = this.sampleSurface(this.pos.x, this.pos.z, chunks);
    const heightAboveSnow = Math.max(0, this.pos.y - surf.height);

    this.tricks.onAirUpdate(dt, dYaw, dPitch, this.activeGrab, heightAboveSnow);

    // Touchdown Check!
    if (this.pos.y <= surf.height) {
      this.pos.y = surf.height;
      const flipErr = Math.abs(wrapAngle(this.airFlipPitch));
      // Riding switch (180 deg) is cleanly allowed on both snowboards & twin-tip skis!
      const spinMod = Math.abs(wrapAngle(this.airSpinYaw));
      const spinErr = Math.min(spinMod, Math.abs(Math.PI - spinMod));

      // Forgiving arcade landing tolerance (~52 deg pitch, ~56 deg yaw)
      const isCleanLanding = flipErr < 0.92 && spinErr < 0.98;

      if (!isCleanLanding && this.airTime > 0.35) {
        this.triggerWipeout();
      } else {
        const impact = Math.abs(this.vel.y);
        this.state = 'grounded';
        this.vel.y = 0;
        this.airSpinYaw = 0;
        this.airFlipPitch = 0;
        this.activeGrab = 'none';
        this.landCompress = Math.min(1, 0.45 + impact * 0.03);
        const banked = this.tricks.stompLanding();

        if (banked > 0) {
          // Stomped trick grants speed punch + Adrenaline boost fill!
          const curSpeed = Math.hypot(this.vel.x, this.vel.z);
          const boosted = Math.min(44, curSpeed + 4.2);
          const scale = curSpeed > 0.1 ? boosted / curSpeed : 1;
          this.vel.x *= scale;
          this.vel.z *= scale;
          this.adrenaline = Math.min(100, this.adrenaline + Math.min(40, 12 + banked / 450));
        }
        this.cb.onLandStomp?.(impact, banked);
      }
    }
  }

  private tryLockOntoRail(chunks: ChunkFeatures[]): boolean {
    const magnetRadius = this.state === 'airborne' ? 2.35 : 1.45;
    for (let c = 0; c < chunks.length; c++) {
      const rails = chunks[c]!.rails;
      for (let i = 0; i < rails.length; i++) {
        const rail = rails[i]!;
        if (this.pos.z > rail.startZ + 2.0 || this.pos.z < rail.endZ - 1.0) continue;
        const t = (rail.startZ - this.pos.z) / Math.max(0.1, rail.startZ - rail.endZ);
        if (t < 0.0 || t > 0.92) continue;

        this.terrain.sampleRailPoint(rail, t, this.tmpRailPos, this.tmpRailTan);
        const dx = Math.abs(this.pos.x - this.tmpRailPos.x);
        const dy = this.pos.y - this.tmpRailPos.y;
        const xTolerance = rail.kind === 'funbox' ? magnetRadius + 0.85 : magnetRadius;
        if (dx <= xTolerance && dy >= -0.95 && dy <= 1.95) {
          this.state = 'grinding';
          this.activeRail = rail;
          this.railT = t;
          this.railSpeed = Math.max(16.5, Math.hypot(this.vel.x, this.vel.z) * 1.04);
          this.railBalance = Math.max(-0.45, Math.min(0.45, (this.pos.x - this.tmpRailPos.x) * 0.25));
          this.railBalanceVel = (Math.random() - 0.5) * 0.5;
          this.airSpinYaw = 0;
          this.airFlipPitch = 0;
          this.activeGrab = 'none';
          this.crouchCharge = 0;
          this.pos.copy(this.tmpRailPos);
          this.tricks.onRailEnter(rail.kind === 'funbox');
          this.cb.onRailEnter?.();
          return true;
        }
      }
    }
    return false;
  }

  private updateGrinding(dt: number, input: InputState): void {
    const rail = this.activeRail;
    if (!rail) {
      this.state = 'airborne';
      return;
    }

    // Advance along 3D spline
    const dtParam = (this.railSpeed * dt) / Math.max(1, rail.length);
    this.railT += dtParam;

    this.terrain.sampleRailPoint(rail, Math.min(1, this.railT), this.tmpRailPos, this.tmpRailTan);
    this.pos.copy(this.tmpRailPos);
    this.heading = Math.atan2(this.tmpRailTan.x, -this.tmpRailTan.z);
    this.vel.copy(this.tmpRailTan).multiplyScalar(this.railSpeed);
    this.pitch = Math.atan2(this.tmpRailTan.y, Math.hypot(this.tmpRailTan.x, this.tmpRailTan.z));

    // Left/Right Rail Balance physics
    const drift = Math.sign(this.railBalance || 0.01) * (0.65 + Math.abs(this.railBalance) * 1.1);
    const wobble = Math.sin(this.railT * 14.0) * 0.45;
    const playerCounter = input.steerX * 3.1;
    this.railBalanceVel += (drift + wobble + playerCounter - this.railBalanceVel * 2.4) * dt;
    this.railBalance += this.railBalanceVel * dt;
    this.roll = -this.railBalance * 0.55;

    this.tricks.onRailUpdate(dt, this.railSpeed);

    // Bail if balance meter overflows!
    if (Math.abs(this.railBalance) >= 1.05) {
      this.activeRail = null;
      this.railCooldown = 0.65;
      this.cb.onRailExit?.();
      this.triggerWipeout();
      return;
    }

    // Pop off rail with Jump (preserves combo so player can chain 360 Out!)
    if (input.jumpPressed || input.jumpReleased) {
      this.activeRail = null;
      this.railCooldown = 0.45;
      this.cb.onRailExit?.();
      this.launchIntoAir(12.8, false);
      return;
    }

    // Clean ride-off at the end of the rail -> launches smoothly into air keeping combo alive!
    if (this.railT >= 1.0) {
      this.activeRail = null;
      this.railCooldown = 0.45;
      this.cb.onRailExit?.();
      this.state = 'airborne';
      this.vel.y = Math.max(4.5, this.vel.y + 4.5);
      this.airTime = 0.05;
      this.tricks.onEnterAir();
    }
  }

  private checkSlalomGates(chunks: ChunkFeatures[]): void {
    for (let c = 0; c < chunks.length; c++) {
      const gates = chunks[c]!.gates;
      for (let i = 0; i < gates.length; i++) {
        const g = gates[i]!;
        if (g.passed) continue;
        if (Math.abs(this.pos.z - g.z) < 2.2 && Math.abs(this.pos.x - g.x) < g.width * 0.72) {
          g.passed = true;
          this.adrenaline = Math.min(100, this.adrenaline + 12);
          this.tricks.onSlalomGate();
        }
      }
    }
  }

  private checkObstacleCollisions(chunks: ChunkFeatures[]): void {
    const riderRadius = 0.68;
    for (let c = 0; c < chunks.length; c++) {
      const chunk = chunks[c]!;
      for (let i = 0; i < chunk.trees.length; i++) {
        const t = chunk.trees[i]!;
        const dx = this.pos.x - t.x;
        const dz = this.pos.z - t.z;
        const rad = t.radius + riderRadius;
        if (dx * dx + dz * dz < rad * rad) {
          this.triggerWipeout();
          return;
        }
      }
      for (let i = 0; i < chunk.boulders.length; i++) {
        const b = chunk.boulders[i]!;
        const dx = this.pos.x - b.x;
        const dz = this.pos.z - b.z;
        const rad = b.radius + riderRadius;
        if (dx * dx + dz * dz < rad * rad) {
          this.triggerWipeout();
          return;
        }
      }
    }
  }

  private triggerWipeout(): void {
    if (this.state === 'wipeout') return;
    this.state = 'wipeout';
    this.wipeoutTimer = 1.2;
    this.boosting = false;
    this.crouchCharge = 0;
    this.activeGrab = 'none';
    this.vel.multiplyScalar(0.35);
    this.vel.y = 4.5;
    this.tricks.breakCombo();
    this.cb.onWipeout?.();
  }

  private updateWipeout(dt: number): void {
    this.wipeoutTimer -= dt;
    this.vel.y -= GRAVITY * dt;
    this.pos.x += this.vel.x * dt;
    this.pos.z += this.vel.z * dt;
    this.pos.y += this.vel.y * dt;

    const h = this.terrain.getHeight(this.pos.x, this.pos.z);
    if (this.pos.y < h) {
      this.pos.y = h;
      this.vel.y = 0;
      this.vel.x *= Math.max(0, 1 - dt * 4.5);
      this.vel.z *= Math.max(0, 1 - dt * 4.5);
    }

    // Comedic tumble spin
    this.airFlipPitch += dt * 7.5;
    this.airSpinYaw += dt * 5.2;

    if (this.wipeoutTimer <= 0) {
      // Seamlessly reset rider onto the clean center piste!
      const resetZ = this.pos.z - 6;
      const resetX = this.terrain.getPisteCenterX(resetZ);
      this.pos.set(resetX, this.terrain.getHeight(resetX, resetZ), resetZ);
      this.heading = this.terrain.getPisteYaw(resetZ);
      this.vel.set(Math.sin(this.heading) * 14, 0, -Math.cos(this.heading) * 14);
      this.state = 'grounded';
      this.airFlipPitch = 0;
      this.airSpinYaw = 0;
      this.pitch = 0;
      this.roll = 0;
      this.carveLean = 0;
      this.landCompress = 0.4;
    }
  }

  public getSnapshot(): RiderSnapshot {
    const speed = Math.hypot(this.vel.x, this.vel.z);
    const groundY = this.terrain.getHeight(this.pos.x, this.pos.z);
    return {
      state: this.state,
      x: this.pos.x,
      y: this.pos.y,
      z: this.pos.z,
      vx: this.vel.x,
      vy: this.vel.y,
      vz: this.vel.z,
      speed,
      speedKmh: Math.round(speed * 3.6),
      heading: this.heading,
      carveLean: this.carveLean,
      edgeIntensity: this.edgeIntensity,
      pitch: this.pitch,
      roll: this.roll,
      airSpinYaw: this.airSpinYaw,
      airFlipPitch: this.airFlipPitch,
      crouchCharge: this.crouchCharge,
      tuckAmount: this.tuckAmount,
      landCompress: this.landCompress,
      activeGrab: this.activeGrab,
      railBalance: this.railBalance,
      heightAboveSnow: Math.max(0, this.pos.y - groundY),
      adrenaline: this.adrenaline,
      boosting: this.boosting,
      distanceTraveled: Math.max(0, -this.pos.z),
      wipeoutTimer: this.wipeoutTimer,
      zone: this.terrain.getZone(this.pos.z)
    };
  }
}
