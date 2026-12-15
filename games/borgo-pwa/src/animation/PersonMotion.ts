import gaits from './gaits.json';
import * as THREE from 'three';
import type { PersonRig } from '../world/person';

export type Gesture = 'sip' | 'idle' | 'talk' | 'rain' | 'cold' | 'wave' | 'photo' | 'read' | 'tired' | 'sit' | 'offer' | 'receive' | 'listen';
export type MotionContext = 'normal' | 'rain' | 'cold';

const down = new THREE.Vector3(0, -1, 0);
const clamp = THREE.MathUtils.clamp;
const motions = new WeakMap<PersonRig, { seed: number }>();

// Solve a two-link chain in the upper joint's parent space. The pole keeps
// elbows and knees on a stable side of the limb as the target moves.
export function solveLimb(
  upper: THREE.Group, lower: THREE.Group, target: THREE.Vector3,
  pole: THREE.Vector3, tipLength: number
): [THREE.Quaternion, THREE.Quaternion] {
  const first = lower.position.length();
  const axis = lower.position.clone().normalize();
  const delta = target.clone().sub(upper.position);
  const distance = clamp(delta.length(), Math.abs(first - tipLength) + 0.001, first + tipLength - 0.001);
  if (delta.lengthSq() < 1e-10) delta.copy(down);
  delta.normalize();
  const bend = pole.clone().addScaledVector(delta, -pole.dot(delta));
  if (bend.lengthSq() < 1e-8) {
    bend.set(Math.abs(delta.x) < 0.8 ? 1 : 0, 0, Math.abs(delta.x) < 0.8 ? 0 : 1);
    bend.addScaledVector(delta, -bend.dot(delta));
  }
  bend.normalize();
  const along = (first * first - tipLength * tipLength + distance * distance) / (2 * distance);
  const joint = delta.clone().multiplyScalar(along)
    .addScaledVector(bend, Math.sqrt(Math.max(0, first * first - along * along)));
  const top = new THREE.Quaternion().setFromUnitVectors(axis, joint.clone().normalize());
  const end = delta.clone().multiplyScalar(distance).sub(joint)
    .applyQuaternion(top.clone().invert()).normalize();
  const bottom = new THREE.Quaternion().setFromUnitVectors(down, end);
  return [top, bottom];
}

function rotation(x: number, y = 0, z = 0): THREE.Quaternion {
  return new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z));
}

function blend(node: THREE.Object3D | undefined, target: THREE.Quaternion, alpha: number) {
  node?.quaternion.slerp(target, alpha);
}

export function facialMotion(rig: PersonRig, time: number, speaking: number) {
  let state = motions.get(rig);
  if (!state) {
    // Stable variation keeps the crowd from blinking in unison.
    state = { seed: rig.group.position.x * 0.37 + rig.group.position.z * 0.13 };
    motions.set(rig, state);
  }
  const cycle = ((time + state.seed) % 4.7 + 4.7) % 4.7;
  const blink = Math.max(0, 1 - Math.abs(cycle - 0.12) / 0.105);
  if (rig.eyes) {
    rig.eyes.scale.y = 1 - 0.94 * blink;
    rig.eyes.position.x = 0.003 * Math.sin(time * 0.83 + state.seed);
  }
  if (rig.mouth) rig.mouth.scale.y = 1 + speaking * (0.25 + 1.1 * Math.abs(Math.sin(time * 11)));
}

// Delta time is in seconds. All targets are expressed in the body's local frame.
export function gesture(rig: PersonRig, kind: Gesture, time: number, dt = 1 / 30): void {
  const alpha = 1 - Math.exp(-12 * clamp(dt, 0, 0.1));
  const sin = Math.sin;
  const talk = kind === 'talk' ? 0.55 + 0.45 * sin(time * 3.1) : 0;
  let lean = 0, roll = 0, bob = sin(time * 1.6) * 0.008;
  let headX = sin(time * 0.53) * 0.035, headY = sin(time * 0.37) * 0.22;
  let arms: [THREE.Quaternion, THREE.Quaternion] = [rotation(sin(time * 1.1) * 0.045), rotation(-sin(time * 1.1) * 0.045)];
  let elbows: [THREE.Quaternion, THREE.Quaternion] = [rotation(-0.12), rotation(-0.12)];
  let legs: [THREE.Quaternion, THREE.Quaternion] = [rotation(0), rotation(0)];
  let knees: [THREE.Quaternion, THREE.Quaternion] = [rotation(0.02), rotation(0.02)];
  const reach = (side: number, x: number, y: number, z: number) => {
    const upper = side < 0 ? rig.leftArm : rig.rightArm;
    const lower = side < 0 ? rig.leftForearm : rig.rightForearm;
    if (!lower) return;
    const pair = solveLimb(upper, lower, new THREE.Vector3(x, y, z),
      new THREE.Vector3(side * 0.65, -1, -0.5), 0.32);
    const i = side < 0 ? 0 : 1;
    arms[i] = pair[0]; elbows[i] = pair[1];
  };
  if (kind === 'idle') roll = 0.025 * sin(time * 0.72);
  if (kind === 'talk') {
    headY = 0.14 * sin(time * 1.6);
    headX = 0.06 * sin(time * 3.2);
    reach(-1, -0.24, 1.14 + 0.15 * talk, 0.33 + 0.06 * sin(time * 2.4));
    reach(1, 0.27, 1.11 + 0.2 * talk, 0.31);
  }
  if (kind === 'rain') {
    headX = 0.23; headY = 0; lean = 0.055;
    reach(1, 0.24, 1.38, 0.3);
    reach(-1, -0.25, 1.04, 0.15);
  }
  if (kind === 'sip') {
    const lift = sipLift(time);
    headX = .07 - .12 * lift;
    headY = 0;
    reach(1, .24 - .15*lift, 1.14 + .41*lift, .34 - .13*lift);
  }
  if (kind === 'cold') {
    headX = 0.16; headY = 0; lean = 0.08;
    reach(-1, -0.045, 1.22 + 0.035 * sin(time * 9), 0.29);
    reach(1, 0.045, 1.22 - 0.035 * sin(time * 9), 0.29);
  }
  if(kind==='offer' || kind==='receive') {
    const reachAmount=.5+.5*sin(time*1.35);
    headX=.1;headY=0;lean=.06*reachAmount;
    const z=.23+.17*reachAmount;
    reach(-1,-.13,1.16,z);reach(1,.13,1.16,z);
  }
  if(kind==='listen') {
    headX=.06;headY=.22*sin(time*.8);roll=.035;
    reach(1,.22,1.36,.15);
  }
  if (kind === 'wave') {
    headY = 0; headX = 0;
    reach(1, 0.46 + 0.06 * sin(time * 7), 1.84, 0.16);
  }
  if (kind === 'photo') {
    headX = 0.07; headY = 0;
    reach(-1, -0.12, 1.67, 0.23);
    reach(1, 0.12, 1.67, 0.23);
  }
  if (kind === 'read') {
    headX = 0.32; headY = 0.08 * sin(time * 1.1);
    reach(-1, -0.17, 1.22, 0.39);
    reach(1, 0.17, 1.22 + 0.05 * Math.max(0, sin(time * 1.8)) ** 8, 0.39);
  }
  if (kind === 'tired') {
    headX = -0.13 * (0.5 + 0.5 * sin(time * 2));
    reach(-1, -0.42, 1.72 + 0.12 * sin(time * 2), 0.04);
    reach(1, 0.42, 1.72 + 0.12 * sin(time * 2), 0.04);
  }
  if (kind === 'sit') {
    bob = -0.18; lean = 0.1; headX = 0.03; headY = 0;
    legs = [rotation(-1.16), rotation(-1.16)];
    knees = [rotation(1.16), rotation(1.16)];
    reach(-1, -0.15, 1.0, 0.27);
    reach(1, 0.15, 1.0, 0.27);
  }
  blend(rig.body, rotation(lean, 0, roll), alpha);
  rig.body.position.y = THREE.MathUtils.lerp(rig.body.position.y, bob, alpha);
  rig.body.position.z = THREE.MathUtils.lerp(rig.body.position.z, 0, alpha);
  blend(rig.head, rotation(headX, headY), alpha);
  for (let i = 0; i < 2; i++) {
    blend(i ? rig.rightArm : rig.leftArm, arms[i], alpha);
    blend(i ? rig.rightForearm : rig.leftForearm, elbows[i], alpha);
    blend(i ? rig.rightLeg : rig.leftLeg, legs[i], alpha);
    blend(i ? rig.rightShin : rig.leftShin, knees[i], alpha);
  }
  facialMotion(rig, time, talk);
}

const cycle = Math.PI * 2;
const channel = (name: string) => gaits.channels.indexOf(name);
const joints = [
  ['head','head'], ['leftLeg','hip.L'], ['rightLeg','hip.R'],
  ['leftShin','knee.L'], ['rightShin','knee.R'], ['leftArm','arm.L'],
  ['rightArm','arm.R'], ['leftForearm','elbow.L'], ['rightForearm','elbow.R']
] as const;
const tracks = joints.map(([key,name]) => ({key, index:channel(name)}));
const spine = channel('spine'), bounce = channel('bounce');

// A full cycle advances two steps. The run has a shorter contact phase.
export function gaitAdvance(distance: number, speed: number) {
  const running = THREE.MathUtils.smoothstep(speed, 1, 1.2);
  return cycle * distance / THREE.MathUtils.lerp(1.38, 2.25, running);
}

export function walkMotion(rig: PersonRig, phase: number, speed: number, dt = 1 / 30): void {
  const alpha = 1 - Math.exp(-32 * clamp(dt, 0, 0.1));
  const strength = clamp(speed, 0, 1);
  const running = THREE.MathUtils.smoothstep(speed, 1, 1.2);
  const count = gaits.walk.length;
  const frame = ((phase / cycle % 1 + 1) % 1) * count;
  const i = Math.floor(frame), j = (i + 1) % count;
  const mix = THREE.MathUtils.lerp;
  const sample = (k: number) => strength * mix(
    mix(gaits.walk[i][k], gaits.walk[j][k], frame-i),
    mix(gaits.run[i][k], gaits.run[j][k], frame-i), running);
  const lean = sample(spine);
  // Blender's spine starts at the hips. The modular rig pivots at ground level.
  const hip = rig.leftLeg.position.y;
  blend(rig.body, rotation(lean, 0, .014 * Math.sin(phase) * strength), alpha);
  rig.body.position.y = mix(rig.body.position.y, sample(bounce)+hip*(1-Math.cos(lean)), alpha);
  rig.body.position.z = mix(rig.body.position.z, -hip*Math.sin(lean), alpha);
  for (const {key,index} of tracks) {
    const leg = key === 'leftLeg' || key === 'rightLeg';
    blend(rig[key], rotation(sample(index) - (leg ? lean : 0)), alpha);
  }
  facialMotion(rig, phase / 7, 0);
}

// A foot target is in body space, allowing stair heights or uneven ground to
// be supplied by the caller. The return value also supports testing reach.
export function plantFoot(rig: PersonRig, side: 'left' | 'right', target: THREE.Vector3): boolean {
  const hip = side === 'left' ? rig.leftLeg : rig.rightLeg;
  const knee = side === 'left' ? rig.leftShin : rig.rightShin;
  if (!knee) return false;
  const [a, b] = solveLimb(hip, knee, target, new THREE.Vector3(0, 0, 1), 0.44);
  hip.quaternion.copy(a);
  knee.quaternion.copy(b);
  return true;
}

export function environmentMotion(context: MotionContext, time: number): Gesture {
  if (context === 'rain') return 'rain';
  if (context === 'cold') return 'cold';
  // Brief greetings and stretches punctuate idle time.
  const interval = ((time % 38) + 38) % 38;
  return interval > 30 && interval < 33 ? 'wave' : interval > 35 && interval < 37 ? 'tired' : 'idle';
}

const accessories = new WeakMap<PersonRig, Map<Gesture, THREE.Group>>();
const umbrellaOpening = new WeakMap<PersonRig, number>();
const dark = new THREE.MeshLambertMaterial({ color: 0x343b40 });
const brass = new THREE.MeshLambertMaterial({ color: 0xb58a4c });
const fabric = new THREE.MeshLambertMaterial({ color: 0x527485, side: THREE.DoubleSide });
const paper = new THREE.MeshLambertMaterial({ color: 0xe9d8b5 });
const sipLift = (time:number) => THREE.MathUtils.smoothstep(Math.sin(time*1.1), .25, .92);
function accessory(kind: Gesture): THREE.Group {
  const group = new THREE.Group();
  function mesh(geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number) {
    const item = new THREE.Mesh(geo, mat);
    item.position.set(x, y, z);
    group.add(item);
    return item;
  }
  if (kind === 'sip') {
    mesh(new THREE.CylinderGeometry(.052,.037,.075,12),paper,0,0,0);
    mesh(new THREE.CylinderGeometry(.047,.047,.004,12),dark,0,.037,0);
    mesh(new THREE.TorusGeometry(.026,.008,5,12),paper,.054,0,0);
  }
  if (kind === 'rain') {
    mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.78, 6), brass, 0.24, 1.72, 0.3);
    const canopy = mesh(new THREE.SphereGeometry(0.68, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), fabric, 0.24, 2.03, 0.3);
    canopy.scale.y = 0.39;
    canopy.name = 'canopy';
    mesh(new THREE.SphereGeometry(0.028, 6, 4), brass, 0.24, 2.31, 0.3);
    const hook = mesh(new THREE.TorusGeometry(0.063, 0.013, 5, 10, Math.PI * 1.4), brass, 0.24, 1.32, 0.3);
    hook.rotation.z = Math.PI;
  }
  if (kind === 'photo') {
    mesh(new THREE.BoxGeometry(0.23, 0.14, 0.09), dark, 0, 1.67, 0.25);
    const lens = mesh(new THREE.CylinderGeometry(0.044, 0.05, 0.075, 10), brass, 0, 1.67, 0.31);
    lens.rotation.x = Math.PI / 2;
    mesh(new THREE.BoxGeometry(0.055, 0.026, 0.055), dark, 0.045, 1.75, 0.25);
  }
  if (kind === 'read') {
    mesh(new THREE.BoxGeometry(0.36, 0.25, 0.035), paper, 0, 1.22, 0.39).rotation.x = -0.5;
  }
  return group;
}

// Props are created only when used and retained with their owning rig.
export function motionProp(rig: PersonRig, kind: Gesture | null, time = 0): void {
  let list = accessories.get(rig);
  if (!list) { list = new Map(); accessories.set(rig, list); }
  if (kind && ['rain', 'photo', 'read', 'sip'].includes(kind) && !list.has(kind)) {
    const item = accessory(kind);
    rig.body.add(item);
    list.set(kind, item);
  }
  for (const [key, item] of list) {
    if (key === 'sip' && key === kind) {
      const lift=sipLift(time);
      item.position.set(.18-.15*lift,1.14+.41*lift,.34-.13*lift);
      item.rotation.x=-.44*lift;
    }
    if (key !== 'rain') { item.visible = key === kind; continue; }
    const previous = umbrellaOpening.get(rig) ?? 0;
    const opening = THREE.MathUtils.clamp(previous + (kind === 'rain' ? 1 : -1) / 12, 0, 1);
    umbrellaOpening.set(rig, opening);
    const canopy = item.getObjectByName('canopy');
    const spread = 0.04 + 0.96 * THREE.MathUtils.smoothstep(opening, 0, 1);
    if (canopy) canopy.scale.set(spread, 0.39, spread);
    item.visible = opening > 0;
  }
}

// Keep the hand on the umbrella while the lower body continues its gait.
export function carryUmbrella(rig: PersonRig, dt: number): void {
  const lower = rig.rightForearm;
  if (!lower) return;
  const [a, b] = solveLimb(rig.rightArm, lower, new THREE.Vector3(0.24, 1.38, 0.3),
    new THREE.Vector3(0.65, -1, -0.5), 0.32);
  const alpha = 1 - Math.exp(-12 * clamp(dt, 0, 0.1));
  blend(rig.rightArm, a, alpha);
  blend(lower, b, alpha);
  blend(rig.head, rotation(0.23), alpha);
}

// Pedals and feet share a crank phase. Targets are converted from bicycle
// coordinates to the rider's body frame before solving the knees.
export function pedalMotion(rig: PersonRig, phase: number): void {
  const bodyY = rig.group.position.y + rig.group.scale.y * rig.body.position.y;
  const bodyZ = rig.group.position.z + rig.group.scale.z * rig.body.position.z;
  const scale = rig.group.scale.y;
  for (const side of [-1, 1]) {
    const angle = phase + (side < 0 ? Math.PI : 0);
    const y = 0.33 + 0.14 * Math.cos(angle);
    const z = -0.11 + 0.14 * Math.sin(angle);
    plantFoot(rig, side < 0 ? 'left' : 'right', new THREE.Vector3(
      (side * 0.122 - rig.group.position.x) / scale,
      (y + 0.045 - bodyY) / scale,
      (z - bodyZ - 0.04) / scale
    ));
  }
  rig.body.rotation.x = 0.13;
  rig.body.rotation.z = Math.sin(phase) * 0.022;
  if (rig.head) rig.head.rotation.x = -0.1;
}

export function plantGait(rig: PersonRig, phase: number, speed: number, alpha: number,
  heights: { left: number; right: number } = { left: 0, right: 0 }): void {
  const inverseBody = rig.body.quaternion.clone().invert();
  for (const side of ['left', 'right'] as const) {
    const hip = side === 'left' ? rig.leftLeg : rig.rightLeg;
    const knee = side === 'left' ? rig.leftShin : rig.rightShin;
    if (!knee) continue;
    const offset = side === 'left' ? 0 : Math.PI;
    const wave = phase + offset;
    const lift = Math.max(0, Math.cos(wave)) * 0.105 * Math.min(1, speed);
    const target = new THREE.Vector3(hip.position.x, heights[side] + lift,
      Math.sin(wave) * 0.27 * speed)
      .sub(rig.body.position).applyQuaternion(inverseBody);
    const [a, b] = solveLimb(hip, knee, target, new THREE.Vector3(0, 0, 1), 0.44);
    hip.quaternion.slerp(a, alpha);
    knee.quaternion.slerp(b, alpha);
  }
}
