import * as THREE from 'three';
import { GearType, RiderSkin, RiderSnapshot } from '../types';
import { RiderRig } from './assetManager';
import { KitMaterial } from './materials';

/** Rest-pose joints of rider.glb in game axes (right-hand side; the left mirrors x). */
const REST = {
  pelvis: [0, 0.9, 0],
  torso: [0, 1.02, 0],
  head: [0, 1.52, 0],
  shoulder: [0.185, 1.415, 0.005],
  elbow: [0.345, 1.17, 0.015],
  wrist: [0.49, 0.955, -0.045],
  hip: [0.098, 0.9, 0],
  knee: [0.118, 0.5, -0.025],
  ankle: [0.125, 0.13, 0]
} as const satisfies Record<string, readonly [number, number, number]>;

const GRIP = [0.528, 0.872, -0.066] as const;
/** Sole height above the joint: boots rest on the binding plates. */
const ANKLE_ON_BOARD = 0.172;
const ANKLE_ON_SKI = 0.168;

const at = (p: readonly [number, number, number], side = 1): THREE.Vector3 => new THREE.Vector3(p[0] * side, p[1], p[2]);

/** Two-bone chain solved in the space of the upper bone's parent. */
class Limb {
  private readonly l1: number;
  private readonly l2: number;
  private readonly restUpper = new THREE.Matrix4();
  private readonly restLower = new THREE.Matrix4();
  private readonly d = new THREE.Vector3();
  private readonly mid = new THREE.Vector3();
  private readonly x = new THREE.Vector3();
  private readonly y = new THREE.Vector3();
  private readonly z = new THREE.Vector3();
  private readonly m = new THREE.Matrix4();
  private readonly qi = new THREE.Quaternion();
  private readonly hint = new THREE.Vector3();

  constructor(
    public readonly upper: THREE.Bone,
    public readonly lower: THREE.Bone,
    a: THREE.Vector3,
    b: THREE.Vector3,
    c: THREE.Vector3,
    restHint: THREE.Vector3
  ) {
    this.l1 = a.distanceTo(b);
    this.l2 = b.distanceTo(c);
    this.basis(b.clone().sub(a), restHint, this.restUpper).invert();
    this.basis(c.clone().sub(b), restHint, this.restLower).invert();
  }

  private basis(dir: THREE.Vector3, hint: THREE.Vector3, out: THREE.Matrix4): THREE.Matrix4 {
    this.y.copy(dir).normalize();
    this.x.crossVectors(this.y, hint).normalize();
    this.z.crossVectors(this.x, this.y);
    return out.makeBasis(this.x, this.y, this.z);
  }

  /** `bend` points where the knee / elbow should go. */
  public solve(target: THREE.Vector3, bend: THREE.Vector3): void {
    const o = this.upper.position;
    this.d.copy(target).sub(o);
    const max = (this.l1 + this.l2) * 0.995;
    const dist = Math.min(max, Math.max(Math.abs(this.l1 - this.l2) + 0.02, this.d.length()));
    this.d.normalize();
    const along = (this.l1 * this.l1 - this.l2 * this.l2 + dist * dist) / (2 * dist);
    const off = Math.sqrt(Math.max(0, this.l1 * this.l1 - along * along));
    this.hint.copy(bend).addScaledVector(this.d, -bend.dot(this.d)).normalize();
    this.mid.copy(this.d).multiplyScalar(along).addScaledVector(this.hint, off);
    const reach = this.d.multiplyScalar(dist).sub(this.mid);
    const end = reach.clone();
    const hint = this.hint.clone();
    this.basis(this.mid, hint, this.m).multiply(this.restUpper);
    this.upper.quaternion.setFromRotationMatrix(this.m);
    this.qi.copy(this.upper.quaternion).invert();
    this.basis(end.applyQuaternion(this.qi), hint.applyQuaternion(this.qi), this.m).multiply(this.restLower);
    this.lower.quaternion.setFromRotationMatrix(this.m);
  }
}

interface Pose {
  pelvis: THREE.Vector3;
  pelvisYaw: number;
  pelvisPitch: number;
  pelvisRoll: number;
  torsoPitch: number;
  torsoYaw: number;
  torsoRoll: number;
  headYaw: number;
  headPitch: number;
  handL: THREE.Vector3;
  handR: THREE.Vector3;
}

const newPose = (): Pose => ({
  pelvis: new THREE.Vector3(0, 0.8, 0),
  pelvisYaw: 0,
  pelvisPitch: 0,
  pelvisRoll: 0,
  torsoPitch: 0,
  torsoYaw: 0,
  torsoRoll: 0,
  headYaw: 0,
  headPitch: 0,
  handL: new THREE.Vector3(-0.4, 1, -0.2),
  handR: new THREE.Vector3(0.4, 1, -0.2)
});

const SCALARS = ['pelvisYaw', 'pelvisPitch', 'pelvisRoll', 'torsoPitch', 'torsoYaw', 'torsoRoll', 'headYaw', 'headPitch'] as const;

/**
 * Animated rider built on rider.glb: one skinned body, feet locked to the bindings by
 * inverse kinematics, hands that really reach the board edge, tip or tail on grabs.
 * Purely visual: reads the physics snapshot, never writes it.
 */
export function createRiderModel(scene: THREE.Object3D, body: KitMaterial, gearMat: KitMaterial): RiderRig {
  const find = (name: string): THREE.SkinnedMesh => {
    const o = scene.getObjectByName(name);
    let mesh: THREE.SkinnedMesh | null = null;
    o?.traverse((c) => {
      if (!mesh && c instanceof THREE.SkinnedMesh) mesh = c;
    });
    if (!mesh) throw new Error(`rider.glb: missing ${name}`);
    return mesh;
  };
  const src = find('Mesh_Body');

  const root = new THREE.Group();
  root.name = 'Root_Contact';
  const pivot = new THREE.Group();
  root.add(pivot);

  const bones = new Map<string, THREE.Bone>();
  const bone = (name: string, world: THREE.Vector3, parent: THREE.Object3D, parentWorld: THREE.Vector3): THREE.Bone => {
    const b = new THREE.Bone();
    b.name = name;
    b.position.copy(world).sub(parentWorld);
    parent.add(b);
    bones.set(name, b);
    return b;
  };
  const zero = new THREE.Vector3();
  const rootBone = bone('Root_Contact', zero, pivot, zero);
  const pelvis = bone('Pelvis', at(REST.pelvis), pivot, zero);
  const torso = bone('Torso', at(REST.torso), pelvis, at(REST.pelvis));
  const head = bone('Head', at(REST.head), torso, at(REST.torso));

  const limbs = ([-1, 1] as const).map((side) => {
    const n = side < 0 ? 'L' : 'R';
    const arm = bone(`Arm_${n}`, at(REST.shoulder, side), torso, at(REST.torso));
    const fore = bone(`Forearm_${n}`, at(REST.elbow, side), arm, at(REST.shoulder, side));
    const leg = bone(`Leg_${n}`, at(REST.hip, side), pelvis, at(REST.pelvis));
    const shin = bone(`Shin_${n}`, at(REST.knee, side), leg, at(REST.hip, side));
    const foot = bone(`Foot_${n}`, at(REST.ankle, side), shin, at(REST.knee, side));
    return {
      side,
      foot,
      fore,
      arm: new Limb(arm, fore, at(REST.shoulder, side), at(REST.elbow, side), at(REST.wrist, side), new THREE.Vector3(side * 0.35, -0.2, 1)),
      leg: new Limb(leg, shin, at(REST.hip, side), at(REST.knee, side), at(REST.ankle, side), new THREE.Vector3(0, 0, -1))
    };
  });

  root.updateMatrixWorld(true);
  const order = src.skeleton.bones.map((b) => bones.get(b.name) ?? rootBone);
  const mesh = new THREE.SkinnedMesh(src.geometry, body.material);
  mesh.name = 'Mesh_Body';
  mesh.frustumCulled = false;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  pivot.add(mesh);
  mesh.updateMatrixWorld(true);
  mesh.bind(new THREE.Skeleton(order));

  const rigid = (name: string, parent: THREE.Object3D, origin = zero): THREE.Mesh => {
    const geo = find(name).geometry.clone();
    geo.deleteAttribute('skinIndex');
    geo.deleteAttribute('skinWeight');
    geo.translate(-origin.x, -origin.y, -origin.z);
    const m = new THREE.Mesh(geo, gearMat.material);
    m.name = name;
    m.castShadow = true;
    m.receiveShadow = true;
    m.frustumCulled = false;
    parent.add(m);
    return m;
  };
  const snowboard = new THREE.Group();
  snowboard.name = 'Snowboard_Attach';
  const skis = new THREE.Group();
  skis.name = 'Skis_Attach';
  pivot.add(snowboard, skis);
  rigid('Gear_Snowboard', snowboard);
  const skiL = rigid('Gear_Ski_L', skis);
  const skiR = rigid('Gear_Ski_R', skis);
  const poles = limbs.map((l) => {
    const grip = at(GRIP, l.side);
    const holder = new THREE.Group();
    holder.position.copy(grip).sub(at(REST.elbow, l.side));
    l.fore.add(holder);
    rigid(l.side < 0 ? 'Gear_Pole_L' : 'Gear_Pole_R', holder, grip);
    return holder;
  });

  let gear: GearType = 'snowboard';
  const cur = newPose();
  const tgt = newPose();
  let fresh = true;
  let time = 0;
  let airBlend = 0;

  const v = new THREE.Vector3();
  const bend = new THREE.Vector3();
  const qPelvis = new THREE.Quaternion();
  const qTorso = new THREE.Quaternion();
  const qInv = new THREE.Quaternion();
  const qTmp = new THREE.Quaternion();
  const e = new THREE.Euler(0, 0, 0, 'YXZ');
  const UP = new THREE.Vector3(0, 1, 0);

  const setGear = (g: GearType): void => {
    gear = g;
    snowboard.visible = g === 'snowboard';
    skis.visible = g === 'skis';
    poles.forEach((p) => (p.visible = g === 'skis'));
    fresh = true;
  };

  /** Stance targets in the pivot frame: -Z is the nose, +X the toe side of the board. */
  const aim = (s: RiderSnapshot): void => {
    const isBoard = gear === 'snowboard';
    const t = tgt;
    const grab = s.state === 'airborne' ? s.activeGrab : 'none';
    const crouch = Math.min(0.42, s.crouchCharge * 0.28 + s.landCompress * 0.24 + s.tuckAmount * 0.18 + (grab !== 'none' ? 0.26 : 0));
    const lean = s.carveLean;
    const edge = Math.abs(lean);
    // Small terrain chatter keeps the legs alive at speed
    const chatter = s.state === 'grounded' ? Math.sin(time * 31) * Math.min(1, s.speed / 40) * 0.006 : 0;
    t.pelvisRoll = 0;
    if (isBoard) {
      t.pelvis.set(-0.07 - crouch * 0.32 + lean * 0.05, 0.855 - crouch * 0.95 - edge * 0.10 + chatter, 0.015 + crouch * 0.03);
      t.pelvisYaw = -1.02 - lean * 0.16;
      t.pelvisPitch = -0.16 - crouch * 0.9;
      t.torsoPitch = -0.16 - s.tuckAmount * 0.38 - crouch * 0.75;
      t.torsoYaw = 0.30 - lean * 0.34;
      t.torsoRoll = -lean * 0.18;
      t.headYaw = 0.62 + lean * 0.15;
      t.headPitch = 0.16 + crouch * 1.35 + s.tuckAmount * 0.15;
      // Leading hand points down the hill, trailing hand balances behind
      t.handL.set(0.15 - lean * 0.10, t.pelvis.y + 0.20 + edge * 0.10, -0.50 - edge * 0.06);
      t.handR.set(0.10 + lean * 0.12, t.pelvis.y + 0.24 + edge * 0.16, 0.50 + edge * 0.06);
      if (s.tuckAmount > 0.02) {
        t.handL.lerp(v.set(0.24, t.pelvis.y + 0.10, -0.36), s.tuckAmount * 0.8);
        t.handR.lerp(v.set(0.02, t.pelvis.y + 0.12, 0.42), s.tuckAmount * 0.8);
      }
    } else {
      t.pelvis.set(lean * 0.05, 0.84 - crouch * 0.95 - edge * 0.08 + chatter, 0.10 + crouch * 0.34);
      t.pelvisYaw = -lean * 0.20;
      t.pelvisPitch = -0.20 - crouch * 0.7;
      t.torsoPitch = -0.26 - s.tuckAmount * 0.55 - crouch * 0.7;
      t.torsoYaw = lean * 0.30;
      t.torsoRoll = -lean * 0.22;
      t.headYaw = -lean * 0.12;
      t.headPitch = 0.30 + crouch * 1.1 + s.tuckAmount * 0.35;
      const hy = t.pelvis.y + 0.16;
      t.handL.set(-0.38 - edge * 0.05, hy + lean * 0.10, -0.30);
      t.handR.set(0.38 + edge * 0.05, hy - lean * 0.10, -0.30);
      if (s.tuckAmount > 0.02) {
        t.handL.lerp(v.set(-0.14, t.pelvis.y + 0.24, -0.46), s.tuckAmount);
        t.handR.lerp(v.set(0.14, t.pelvis.y + 0.24, -0.46), s.tuckAmount);
      }
    }

    if (s.state === 'grinding') {
      const sway = s.railBalance * 0.34;
      t.pelvis.y -= 0.13;
      t.torsoRoll = -s.railBalance * 0.34;
      if (isBoard) {
        t.handL.set(0.08, 1.14 + sway, -0.66);
        t.handR.set(0.06, 1.14 - sway, 0.66);
      } else {
        t.handL.set(-0.66, 1.12 + sway, -0.14);
        t.handR.set(0.66, 1.12 - sway, -0.14);
      }
    } else if (s.state === 'airborne') {
      if (grab === 'none') {
        t.pelvis.y -= 0.12;
        const lift = Math.min(1, s.heightAboveSnow / 3) * 0.20;
        t.handL.y += lift;
        t.handR.y += lift;
        t.handL.multiplyScalar(1.05);
        t.handR.multiplyScalar(1.05);
      } else {
        t.pelvis.y = 0.47;
        t.headPitch = 0.55;
        if (isBoard) {
          t.pelvis.x = -0.20;
          t.pelvisPitch = -0.70;
          t.torsoPitch = -0.52;
          if (grab === 'indy') {
            t.torsoYaw = -0.10;
            t.handR.set(0.17, 0.07, 0.03);
            t.handL.set(-0.05, 0.98, -0.66);
          } else if (grab === 'mute' || grab === 'japan') {
            t.torsoYaw = -0.05;
            t.handL.set(0.17, 0.07, grab === 'mute' ? -0.04 : -0.16);
            t.handR.set(-0.10, 1.02, 0.66);
            if (grab === 'japan') {
              t.pelvisRoll = 0.30;
              t.torsoRoll = 0.25;
            }
          } else if (grab === 'method') {
            // Heel-edge grab with the chest open and the back arched
            t.pelvis.set(0.10, 0.50, 0.06);
            t.pelvisPitch = -0.15;
            t.torsoPitch = -0.20;
            t.torsoYaw = 0.85;
            t.torsoRoll = 0.35;
            t.headPitch = 0.10;
            t.handL.set(-0.17, 0.08, -0.06);
            t.handR.set(0.16, 1.20, 0.62);
          } else {
            t.pelvis.z = 0.16;
            t.torsoYaw = -0.35;
            t.handR.set(0.02, 0.15, 0.70);
            t.handL.set(0.04, 1.02, -0.62);
          }
        } else {
          t.pelvisPitch = -0.62;
          t.torsoPitch = -0.62;
          t.pelvis.z = 0.20;
          if (grab === 'mute' || grab === 'japan') {
            t.handL.set(0.10, 0.10, -0.40);
            t.handR.set(0.66, 0.95, 0.05);
          } else if (grab === 'method') {
            t.torsoYaw = 0.30;
            t.handL.set(-0.25, 0.08, 0.10);
            t.handR.set(0.62, 1.10, 0.05);
          } else if (grab === 'tail') {
            t.pelvis.z = 0.28;
            t.torsoYaw = -0.55;
            t.handR.set(0.22, 0.14, 0.56);
            t.handL.set(-0.62, 1.0, -0.10);
          } else {
            t.torsoYaw = -0.15;
            t.handR.set(0.26, 0.07, 0.02);
            t.handL.set(-0.64, 0.95, 0.02);
          }
        }
      }
    } else if (s.state === 'wipeout') {
      t.pelvis.y = 0.66;
      t.torsoPitch = -0.5 + Math.sin(time * 9) * 0.35;
      t.handL.set(-0.35, 1.25 + Math.sin(time * 13) * 0.3, -0.45);
      t.handR.set(0.35, 1.25 + Math.cos(time * 11) * 0.3, 0.45);
    }
  };

  const updatePose = (s: RiderSnapshot, dt: number): void => {
    time += dt;
    root.position.set(s.x, s.y, s.z);
    root.rotation.set(0, -s.heading, 0);

    const spin = s.state === 'grinding' ? (gear === 'snowboard' ? 1.18 : 0.35) : s.airSpinYaw;
    pivot.rotation.order = 'YXZ';
    pivot.rotation.set(s.pitch + s.airFlipPitch, spin, s.roll);

    aim(s);
    const k = fresh ? 1 : 1 - Math.exp(-dt * 13);
    fresh = false;
    cur.pelvis.lerp(tgt.pelvis, k);
    cur.handL.lerp(tgt.handL, k);
    cur.handR.lerp(tgt.handR, k);
    for (const key of SCALARS) cur[key] += (tgt[key] - cur[key]) * k;

    pelvis.position.copy(cur.pelvis);
    pelvis.quaternion.setFromEuler(e.set(cur.pelvisPitch, cur.pelvisYaw, cur.pelvisRoll));
    torso.quaternion.setFromEuler(e.set(cur.torsoPitch, cur.torsoYaw, cur.torsoRoll));
    head.quaternion.setFromEuler(e.set(cur.headPitch, cur.headYaw, -cur.torsoRoll * 0.6));
    qPelvis.copy(pelvis.quaternion);
    qTorso.copy(qPelvis).multiply(torso.quaternion);

    const isBoard = gear === 'snowboard';
    airBlend += ((s.state === 'airborne' && !isBoard ? 1 : 0) - airBlend) * k;
    skiL.rotation.z = airBlend * 0.10;
    skiR.rotation.z = -airBlend * 0.10;

    for (const l of limbs) {
      // Feet stay in the bindings: front foot is the left one (regular stance)
      const front = l.side < 0;
      const toe = isBoard ? (front ? -1.37 : -1.69) : 0;
      if (isBoard) v.set(0, ANKLE_ON_BOARD, front ? -0.27 : 0.27);
      else v.set(l.side * 0.16, ANKLE_ON_SKI, 0);
      qInv.copy(qPelvis).invert();
      v.sub(pelvis.position).applyQuaternion(qInv);
      if (isBoard) bend.set(1, 0.1, front ? -0.42 : 0.42);
      else bend.set(l.side * 0.12, 0.1, -1);
      bend.applyQuaternion(qInv);
      l.leg.solve(v, bend);
      qTmp.copy(qPelvis).multiply(l.leg.upper.quaternion).multiply(l.leg.lower.quaternion).invert();
      l.foot.quaternion.setFromAxisAngle(UP, toe).premultiply(qTmp);

      // Hands: pivot-space target into the torso frame
      v.copy(front ? cur.handL : cur.handR).sub(pelvis.position).applyQuaternion(qInv).sub(torso.position);
      qInv.copy(torso.quaternion).invert();
      v.applyQuaternion(qInv);
      bend.set(l.side * 0.75, -0.75, 0.55);
      l.arm.solve(v, bend);

      if (!isBoard) {
        // Poles trail behind the hands, tips just off the snow
        qTmp.copy(qTorso).multiply(l.arm.upper.quaternion).multiply(l.arm.lower.quaternion).invert();
        const back = 0.62 + s.tuckAmount * 0.75 + (s.state === 'airborne' ? 0.2 : 0);
        poles[front ? 0 : 1]!.quaternion.setFromEuler(e.set(-back, 0, l.side * 0.12)).premultiply(qTmp);
      }
    }
  };

  setGear('snowboard');
  return {
    root,
    setGear,
    updatePose,
    applySkin: (skin: RiderSkin) => {
      body.applySkin(skin);
      gearMat.applySkin(skin);
    }
  };
}
