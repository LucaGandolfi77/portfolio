import * as THREE from 'three';
import type { CameraShotData, EaseName, VecSpec } from '../data/types';
import type { BaseEnvironment } from '../environments/BaseEnvironment';
import type { MenuCamera } from '../environments/BaseEnvironment';
import { clamp01, easeInOutCubic, easeInOutSine, easeOutCubic, smoothstep } from '../utils/math';

function easeValue(mode: EaseName | undefined, value: number): number {
  const t = clamp01(value);
  switch (mode) {
    case 'linear':
      return t;
    case 'in':
      return t * t;
    case 'out':
      return easeOutCubic(t);
    case 'inOut':
      return easeInOutCubic(t);
    case 'smooth':
    default:
      return easeInOutSine(t);
  }
}

/** Shots are composed for 16:9; narrower screens widen the lens to keep the blocking. */
const DESIGN_ASPECT = 16 / 9;
const MAX_FOV = 82;

/** Default camera-side face light by lens: tighter shots get a stronger soft key. */
function defaultFaceLight(fov: number): number {
  if (fov <= 30) return 1.0;
  if (fov <= 38) return 0.8;
  if (fov <= 44) return 0.45;
  return 0.0;
}

export class CameraDirector {
  readonly camera: THREE.PerspectiveCamera;
  /** Soft key that rides with the camera and lights only the framed subject. */
  readonly faceLight: THREE.SpotLight;
  private readonly scratchA = new THREE.Vector3();
  private readonly scratchB = new THREE.Vector3();
  private readonly scratchRight = new THREE.Vector3();
  private readonly scratchUp = new THREE.Vector3(0, 1, 0);
  private currentFov = 40;
  private lastShot: CameraShotData | null = null;

  constructor(camera: THREE.PerspectiveCamera) {
    this.camera = camera;
    this.faceLight = new THREE.SpotLight(0xffe6cc, 0, 0, 0.32, 1, 2);
    this.faceLight.name = 'camera-face-light';
    this.faceLight.castShadow = false;
  }

  /** Vertical FOV corrected for the current aspect ratio. */
  private effectiveFov(fov: number): number {
    const aspect = this.camera.aspect || DESIGN_ASPECT;
    if (aspect >= DESIGN_ASPECT) return fov;
    const half = THREE.MathUtils.degToRad(fov) / 2;
    const widened = Math.atan(Math.tan(half) * Math.pow(DESIGN_ASPECT / aspect, 0.72)) * 2;
    return Math.min(MAX_FOV, THREE.MathUtils.radToDeg(widened));
  }

  /** Re-apply the lens after a resize (aspect change). */
  refreshLens(): void {
    const fov = this.effectiveFov(this.lastShot?.fov ?? this.currentFov);
    this.camera.fov = fov;
    this.camera.updateProjectionMatrix();
  }

  applyShot(
    shot: CameraShotData,
    progress: number,
    stage: BaseEnvironment,
    time: number,
  ): void {
    const eased = easeValue(shot.ease, progress);
    const positionA = this.resolveVector(shot.position, stage, this.scratchA);
    const positionB = shot.positionTo
      ? this.resolveVector(shot.positionTo, stage, this.scratchB)
      : this.scratchB.copy(positionA);
    const targetA = this.resolveVector(shot.target, stage, new THREE.Vector3());
    const targetB = shot.targetTo
      ? this.resolveVector(shot.targetTo, stage, new THREE.Vector3())
      : targetA.clone();

    this.camera.position.copy(positionA).lerp(positionB, eased);
    const target = targetA.clone().lerp(targetB, eased);
    this.camera.up.set(0, 1, 0);

    if (shot.shake && shot.shake > 0) {
      // motivated shake only (storm, crash, chariot): decays over the shot
      const shake = shot.shake * (1 - eased * 0.5);
      this.camera.position.x += Math.sin(time * 13.7) * shake;
      this.camera.position.y += Math.sin(time * 17.3 + 1.2) * shake * 0.6;
    }
    // handheld drift is opt-in per shot: dialogue coverage stays locked off
    const handheld = shot.handheld ?? 0;
    if (handheld > 0) {
      this.camera.position.x += Math.sin(time * 0.43) * handheld;
      this.camera.position.y += Math.sin(time * 0.31 + 1.1) * handheld * 0.8;
    }

    this.camera.lookAt(target);
    const fov = shot.fov ?? 40;
    this.lastShot = shot;
    const lens = this.effectiveFov(fov);
    if (Math.abs(lens - this.camera.fov) > 0.001) {
      this.currentFov = fov;
      this.camera.fov = lens;
      this.camera.updateProjectionMatrix();
    }

    // soft key from camera-left and slightly above, aimed at the subject
    const strength = shot.faceLight ?? defaultFaceLight(fov);
    if (strength > 0.001) {
      const distance = this.camera.position.distanceTo(target);
      this.scratchRight.subVectors(target, this.camera.position).normalize().cross(this.scratchUp).normalize();
      this.faceLight.position
        .copy(this.camera.position)
        .addScaledVector(this.scratchRight, -Math.min(1.4, distance * 0.3))
        .addScaledVector(this.scratchUp, Math.min(0.9, distance * 0.18));
      this.faceLight.target.position.copy(target);
      this.faceLight.target.updateMatrixWorld();
      this.faceLight.distance = distance * 2.2 + 2;
      this.faceLight.intensity = strength * 1.6 * distance * distance;
    } else {
      // never hide it: a different number of lights recompiles every material
      this.faceLight.intensity = 0;
    }
  }

  applyMenu(camera: MenuCamera, time: number): void {
    const drift = Math.sin(time * 0.045) * 0.9;
    const rise = Math.sin(time * 0.03 + 1) * 0.22;
    this.camera.position.set(
      camera.position.x + drift,
      camera.position.y + rise,
      camera.position.z,
    );
    this.camera.lookAt(
      camera.target.x + Math.sin(time * 0.028) * 0.5,
      camera.target.y + Math.sin(time * 0.021) * 0.1,
      camera.target.z,
    );
    this.faceLight.intensity = 0;
    const lens = this.effectiveFov(camera.fov);
    if (Math.abs(lens - this.camera.fov) > 0.001) {
      this.currentFov = camera.fov;
      this.camera.fov = lens;
      this.camera.updateProjectionMatrix();
    }
  }

  private resolveVector(
    spec: VecSpec,
    stage: BaseEnvironment,
    out: THREE.Vector3,
  ): THREE.Vector3 {
    if (Array.isArray(spec)) {
      return out.set(spec[0], spec[1], spec[2]);
    }

    if (typeof spec === 'string') {
      const mark = stage.getMark(spec);
      if (mark) return out.copy(mark);
      return out.set(0, 1, 0);
    }

    const actor = stage.getActor(spec.character);
    const offset = spec.offset ?? [0, 0, 0];
    if (actor) {
      return out
        .copy(actor.root.position)
        .add(new THREE.Vector3(offset[0], offset[1], offset[2]));
    }
    return out.set(offset[0], offset[1], offset[2]);
  }
}
