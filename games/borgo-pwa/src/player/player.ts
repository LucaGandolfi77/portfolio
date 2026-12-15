import * as THREE from 'three';
import { gaitAdvance, carryUmbrella, gesture, motionProp, type MotionContext } from '../animation/PersonMotion';
import type { CollisionWorld } from '../data/colliders';
import type { WorldBounds } from '../data/types';
import { createFlightMotion, stepFlight, type FlightMotion } from '../entities/Vehicle';
import { animateWalk, createBlobShadow, createPerson, setJoints, type PersonRig } from '../world/person';

import { PLAYER_RADIUS, RUN_SPEED, JUMP_SPEED, stepPlayer } from '../entities/Player';

export class Player {
  readonly position = new THREE.Vector3();
  readonly velocity = new THREE.Vector3();
  readonly rig: PersonRig;
  readonly group: THREE.Group;
  readonly shadow: THREE.Mesh;
  radius = PLAYER_RADIUS;
  verticalVelocity = 0;
  grounded = true;
  flying = false;
  facing: number;
  speed = 0;
  motionContext: MotionContext = 'normal';
  seated = false;
  private seatExit = new THREE.Vector3();
  private seatAnchor = new THREE.Vector3();
  private seatStart = new THREE.Vector3();
  private seatFacing = 0;
  private seatStartFacing = 0;
  private seatTime = 0;
  private walkPhase = 0;
  footContact = false;
  private idleTime = 0;
  private flightTime = 0;
  private flightMotion: FlightMotion;
  private readonly jetpack: THREE.Group;
  private readonly flames: THREE.Mesh[] = [];

  constructor(scene: THREE.Scene, x: number, z: number, facing: number) {
    this.rig = createPerson('player');
    this.group = this.rig.group;
    this.group.position.set(x, 0, z);
    this.group.rotation.y = facing;
    this.facing = facing;
    this.seated = false;
    motionProp(this.rig, null);
    this.position.set(x, 0, z);
    scene.add(this.group);

    this.shadow = createBlobShadow(1.05);
    this.shadow.position.set(x, 0.03, z);
    scene.add(this.shadow);

    this.flightMotion = createFlightMotion(x, z);
    this.jetpack = createJetpack();
    this.jetpack.visible = false;
    this.rig.body.add(this.jetpack);
    this.jetpack.traverse((object) => {
      if (object instanceof THREE.Mesh && object.name === 'flame') this.flames.push(object);
    });
  }

  sitAt(bench: { x: number; z: number; facing: number }): void {
    this.seated = true;
    this.seatFacing = bench.facing;
    this.seatStartFacing = this.facing;
    this.seatStart.copy(this.position);
    this.seatTime = 0;
    this.seatExit.set(bench.x + Math.sin(bench.facing) * 1.15, 0,
      bench.z + Math.cos(bench.facing) * 1.15);
    this.seatAnchor.set(bench.x, 0.484 - (0.86 - 0.18), bench.z);
    this.velocity.set(0, 0, 0);
    this.speed = 0;
    motionProp(this.rig, null);
  }

  standUp(): void {
    if (!this.seated) return;
    this.seated = false;
    this.position.copy(this.seatExit);
    this.group.position.copy(this.position);
    this.rig.body.position.set(0, 0, 0);
  }

  jump(): void {
    if (this.seated || !this.grounded || this.flying) return;
    this.verticalVelocity = JUMP_SPEED;
    this.grounded = false;
  }

  setFlying(on: boolean): void {
    if (on) this.standUp();
    motionProp(this.rig, null);
    this.flying = on;
    this.jetpack.visible = on;
    this.grounded = !on;
    this.verticalVelocity = 0;
    this.velocity.set(0, 0, 0);
    if (on) {
      this.flightMotion.x = this.position.x;
      this.flightMotion.z = this.position.z;
      this.flightMotion.y = Math.max(1.35, this.position.y);
      this.flightMotion.vx = 0;
      this.flightMotion.vy = 0;
      this.flightMotion.vz = 0;
      this.position.y = this.flightMotion.y;
      this.rig.body.rotation.x = 0.16;
    } else {
      this.position.y = 0;
      this.rig.body.rotation.x = 0;
    }
  }

  /** Camera-relative jetpack movement. Optional obstacles allow altitude-aware scenes. */
  updateFlight(
    dt: number,
    axis: { x: number; z: number },
    vertical: number,
    cameraYaw: number,
    bounds: WorldBounds,
    canOccupy?: (x:number,y:number,z:number)=>boolean
  ): void {
    const previous={x:this.position.x,y:this.position.y,z:this.position.z};
    this.flightMotion.x = this.position.x;
    this.flightMotion.z = this.position.z;
    this.flightMotion.y = this.position.y;
    stepFlight(this.flightMotion, { x: axis.x, z: axis.z, vertical }, cameraYaw, dt, bounds);
    if(canOccupy) {
      const m=this.flightMotion;
      if(!canOccupy(m.x,previous.y,previous.z)){m.x=previous.x;m.vx=0;}
      if(!canOccupy(m.x,previous.y,m.z)){m.z=previous.z;m.vz=0;}
      if(!canOccupy(m.x,m.y,m.z)){m.y=previous.y;m.vy=0;}
    }
    this.position.set(this.flightMotion.x, this.flightMotion.y, this.flightMotion.z);
    this.speed = Math.hypot(this.flightMotion.vx, this.flightMotion.vz);

    if (this.speed > 0.25) {
      const targetFacing = Math.atan2(this.flightMotion.vx, this.flightMotion.vz);
      let delta = targetFacing - this.facing;
      delta = Math.atan2(Math.sin(delta), Math.cos(delta));
      this.facing += delta * Math.min(1, dt * 5);
    }

    this.group.position.copy(this.position);
    this.group.rotation.y = this.facing;
    this.shadow.position.set(this.position.x, 0.03, this.position.z);
    const air = THREE.MathUtils.clamp((this.position.y - 1.2) / 32, 0, 1);
    this.shadow.scale.setScalar(1.05 + air * 0.35);
    (this.shadow.material as THREE.MeshBasicMaterial).opacity = 0.5 * (1 - air * 0.82);

    this.flightTime += dt;
    const sway = Math.sin(this.flightTime * 7.5);
    this.rig.leftLeg.rotation.x = 0.38 + sway * 0.04;
    this.rig.rightLeg.rotation.x = 0.24 - sway * 0.04;
    this.rig.leftArm.rotation.x = -0.55 + sway * 0.05;
    this.rig.rightArm.rotation.x = -0.55 - sway * 0.05;
    this.rig.body.position.set(0, 0, 0);
    setJoints(this.rig, [0.45 + sway * 0.05, 0.3 - sway * 0.05], [-0.35, -0.35]);
    const thrust = Math.abs(vertical) > 0.05 ? 1 : 0.45;
    for (const flame of this.flames) {
      flame.scale.set(1, thrust * (0.8 + Math.abs(sway) * 0.25), 1);
    }
  }

  teleport(x: number, z: number, facing: number): void {
    this.seated = false;
    motionProp(this.rig, null);
    this.position.set(x, 0, z);
    this.velocity.set(0, 0, 0);
    this.verticalVelocity = 0;
    this.grounded = true;
    this.flying = false;
    this.jetpack.visible = false;
    this.rig.body.rotation.set(0, 0, 0);
    this.rig.body.position.set(0, 0, 0);
    this.facing = facing;
    this.group.position.set(x, 0, z);
    this.group.rotation.y = facing;
    this.shadow.position.set(x, 0.03, z);
  }

  update(
    dt: number,
    axis: { x: number; z: number },
    run: boolean,
    cameraYaw: number,
    world: CollisionWorld,
    speedMultiplier = 1
  ): void {
    this.footContact = false;
    if (this.seated) {
      if (Math.hypot(axis.x, axis.z) > 0.1) this.standUp();
      else {
        this.idleTime += dt;
        this.seatTime = Math.min(0.65, this.seatTime + dt);
        const turn = THREE.MathUtils.smoothstep(this.seatTime, 0, 0.28);
        const sit = THREE.MathUtils.smoothstep(this.seatTime, 0.12, 0.65);
        const delta = Math.atan2(Math.sin(this.seatFacing - this.seatStartFacing),
          Math.cos(this.seatFacing - this.seatStartFacing));
        this.facing = this.seatStartFacing + delta * turn;
        this.position.lerpVectors(this.seatStart, this.seatAnchor, sit);
        this.group.position.copy(this.position);
        this.group.rotation.y = this.facing;
        gesture(this.rig, sit > 0.05 ? 'sit' : 'idle', this.idleTime, dt);
        this.shadow.position.set(this.position.x, 0.03, this.position.z);
        return;
      }
    }
    if (!this.grounded) motionProp(this.rig, null);
    const oldX = this.position.x, oldZ = this.position.z;
    stepPlayer(this,dt,axis,run,cameraYaw,world,speedMultiplier);
    this.group.position.set(this.position.x, this.position.y, this.position.z);
    this.group.rotation.y = this.facing;

    this.shadow.position.set(this.position.x, 0.03, this.position.z);
    const air = Math.min(1, Math.max(0, this.position.y / 1.4));
    this.shadow.scale.setScalar(1 - air * 0.35);
    (this.shadow.material as THREE.MeshBasicMaterial).opacity = 0.85 * (1 - air * 0.5);

    const distance = Math.hypot(this.position.x - oldX, this.position.z - oldZ);
    const actualSpeed = dt > 0 ? distance / dt : 0;
    if (this.grounded && actualSpeed > 0.2) {
      const stride = Math.min(1.2, 0.7 + 0.5 * actualSpeed / RUN_SPEED);
      const contactOffset = Math.PI * THREE.MathUtils.lerp(.5,.32,THREE.MathUtils.smoothstep(stride,1,1.2));
      const before = Math.floor((this.walkPhase + contactOffset) / Math.PI);
      this.walkPhase += gaitAdvance(distance / this.rig.group.scale.y, stride);
      this.footContact = Math.floor((this.walkPhase + contactOffset) / Math.PI) > before;
      motionProp(this.rig, this.motionContext === 'rain' ? 'rain' : null);
      animateWalk(this.rig, this.walkPhase, stride, dt);
      if (this.motionContext === 'rain') carryUmbrella(this.rig, dt);
    } else if (!this.grounded) {
      this.rig.leftLeg.rotation.x = 0.35;
      this.rig.rightLeg.rotation.x = -0.2;
      this.rig.leftArm.rotation.x = -0.5;
      this.rig.rightArm.rotation.x = -0.5;
      this.rig.body.position.set(0, 0, 0);
      setJoints(this.rig, [0.7, 0.25], [-0.6, -0.6]);
    } else {
      this.idleTime += dt;
      const kind = this.motionContext === 'normal' ? 'idle' : this.motionContext;
      gesture(this.rig, kind, this.idleTime, dt);
      motionProp(this.rig, kind);
    }
  }
}

function createJetpack(): THREE.Group {
  const group = new THREE.Group();
  group.position.set(0, 1.35, -0.26);
  const shell = new THREE.MeshLambertMaterial({ color: 0x6b6a58, flatShading: true });
  const trim = new THREE.MeshLambertMaterial({ color: 0xd9a441, flatShading: true });
  const dark = new THREE.MeshLambertMaterial({ color: 0x3d3a31, flatShading: true });
  for (const x of [-0.2, 0.2]) {
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.1, 0.62, 6), shell);
    tank.position.set(x, 0.05, 0);
    group.add(tank);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.08, 6), trim);
    band.position.set(x, 0.28, 0);
    group.add(band);
    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.11, 0.18, 6), dark);
    nozzle.position.set(x, -0.34, 0);
    group.add(nozzle);
    const flame = new THREE.Mesh(
      new THREE.ConeGeometry(0.09, 0.5, 6),
      new THREE.MeshBasicMaterial({
        color: 0xffc45d,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false
      })
    );
    flame.name = 'flame';
    flame.position.set(x, -0.68, 0);
    flame.rotation.x = Math.PI;
    group.add(flame);
  }
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.42, 0.08), shell);
  plate.position.set(0, 0.06, 0.02);
  group.add(plate);
  return group;
}
