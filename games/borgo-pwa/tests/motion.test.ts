import * as THREE from 'three';
import { readFileSync } from 'node:fs';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { beforeAll, expect, it } from 'vitest';
import { installVillage, villagePerson } from '../src/world/village';
import { gesture, motionProp, pedalMotion, plantGait, solveLimb, walkMotion } from '../src/animation/PersonMotion';

beforeAll(async () => {
  const bytes = readFileSync('public/models/village.glb');
  installVillage((await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '')).scene);
});

it('loads independent facial pivots from the Blender pack', () => {
  const a = villagePerson('player')!, b = villagePerson('player')!;
  expect(a.eyes).toBeDefined();
  expect(a.mouth).toBeDefined();
  gesture(a, 'talk', 0.2, 0.1);
  expect(a.mouth!.scale.y).toBeGreaterThan(1);
  expect(b.mouth!.scale.y).toBe(1);
});

it('solves reachable targets and remains finite at singularities', () => {
  const rig = villagePerson('ada')!;
  const target = new THREE.Vector3(0.15, 1.3, 0.35);
  const [a, b] = solveLimb(rig.rightArm, rig.rightForearm!, target, new THREE.Vector3(1,-1,-1), 0.32);
  const end = new THREE.Vector3(0,-0.32,0).applyQuaternion(b)
    .add(rig.rightForearm!.position).applyQuaternion(a).add(rig.rightArm.position);
  expect(end.distanceTo(target)).toBeLessThan(0.002);
  const result = solveLimb(rig.rightArm, rig.rightForearm!, rig.rightArm.position, new THREE.Vector3(), 0.32);
  expect(result.every(q => q.toArray().every(Number.isFinite))).toBe(true);
});

it('blends gestures, toggles props and returns to a neutral walking pose', () => {
  const rig = villagePerson('ada')!;
  gesture(rig, 'rain', 1, 0.1);
  motionProp(rig, 'rain');
  expect(rig.body.children.filter(o => o instanceof THREE.Group && o.visible).length).toBeGreaterThan(0);
  motionProp(rig, null);
  for (let i=0;i<60;i++) walkMotion(rig, i * 0.15, 1, 1/60);
  expect(Math.abs(rig.body.rotation.x - 0.035)).toBeLessThan(0.01);
  for (const kind of ['idle','talk','cold','wave','photo','read','tired','sit'] as const) {
    gesture(rig, kind, 2, 1/60);
    expect(rig.body.quaternion.toArray().every(Number.isFinite)).toBe(true);
  }
});

it('supports different foot heights and alternating pedal positions', () => {
  const rig = villagePerson('player')!;
  plantGait(rig, 0.5, 1, 1, { left: 0.18, right: 0 });
  expect(rig.leftLeg.quaternion.toArray().every(Number.isFinite)).toBe(true);
  pedalMotion(rig, 0);
  const first = rig.leftLeg.quaternion.clone();
  pedalMotion(rig, Math.PI);
  expect(first.angleTo(rig.leftLeg.quaternion)).toBeGreaterThan(0.1);
});
