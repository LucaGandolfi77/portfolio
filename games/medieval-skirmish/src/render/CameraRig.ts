import * as THREE from 'three';
import { clamp } from '../core/math';

const PITCH = THREE.MathUtils.degToRad(40);
const YAW = THREE.MathUtils.degToRad(45);
const CAMERA_DISTANCE = 100;
const MIN_VIEW_HEIGHT = 18;
const MAX_VIEW_HEIGHT = 85;
const INERTIA_DECAY = 12;

/**
 * Tilted orthographic camera (40 degree pitch, 45 degree yaw) with drag
 * inertia, cursor-anchored zoom and map-bound clamping. World coordinates are
 * expected in [0, mapSize] on both axes; tile (0,0) is the map's min corner.
 */
export class CameraRig {
  readonly camera: THREE.OrthographicCamera;

  private readonly canvas: HTMLCanvasElement;
  private readonly mapSize: number;
  private viewHeight = 44;
  private targetX: number;
  private targetZ: number;
  private velX = 0;
  private velZ = 0;

  // Scratch objects reused by every projection/unprojection call.
  private readonly raycaster = new THREE.Raycaster();
  private readonly ndc = new THREE.Vector2();
  private readonly ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private readonly scratch = new THREE.Vector3();
  private readonly right = new THREE.Vector3();
  private readonly upGround = new THREE.Vector3();

  constructor(canvas: HTMLCanvasElement, mapSize: number) {
    this.canvas = canvas;
    this.mapSize = mapSize;
    this.targetX = mapSize * 0.5;
    this.targetZ = mapSize * 0.5;
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 400);
    this.camera.up.set(0, 1, 0);
    this.applyCamera();
    this.resize();
  }

  private applyCamera(): void {
    const horizontal = Math.cos(PITCH) * CAMERA_DISTANCE;
    this.camera.position.set(
      this.targetX + horizontal * Math.sin(YAW),
      Math.sin(PITCH) * CAMERA_DISTANCE,
      this.targetZ + horizontal * Math.cos(YAW),
    );
    this.camera.lookAt(this.targetX, 0, this.targetZ);
    this.camera.updateMatrixWorld();
  }

  private canvasSize(): { width: number; height: number; left: number; top: number } {
    const rect = this.canvas.getBoundingClientRect();
    return {
      width: Math.max(1, rect.width || this.canvas.clientWidth || window.innerWidth || 1),
      height: Math.max(1, rect.height || this.canvas.clientHeight || window.innerHeight || 1),
      left: rect.left,
      top: rect.top,
    };
  }

  resize(): void {
    const { width, height } = this.canvasSize();
    const aspect = width / height;
    const halfH = this.viewHeight * 0.5;
    const halfW = halfH * aspect;
    this.camera.left = -halfW;
    this.camera.right = halfW;
    this.camera.top = halfH;
    this.camera.bottom = -halfH;
    this.camera.updateProjectionMatrix();
    this.applyCamera();
  }

  /** Single-finger drag: the grabbed ground point follows the finger. */
  pan(dxPixels: number, dyPixels: number): void {
    const { height } = this.canvasSize();
    const worldPerPixel = this.viewHeight / height;

    this.right.setFromMatrixColumn(this.camera.matrixWorld, 0);
    this.right.y = 0;
    if (this.right.lengthSq() < 1e-8) this.right.set(1, 0, 0);
    this.right.normalize();

    this.upGround.setFromMatrixColumn(this.camera.matrixWorld, 1);
    this.upGround.y = 0;
    if (this.upGround.lengthSq() < 1e-8) this.upGround.set(0, 0, -1);
    this.upGround.normalize();

    // A ground step along the camera's screen-up axis is foreshortened by sin(pitch).
    const yScale = 1 / Math.max(0.25, Math.sin(PITCH));
    const wx = (-dxPixels * this.right.x + dyPixels * yScale * this.upGround.x) * worldPerPixel;
    const wz = (-dxPixels * this.right.z + dyPixels * yScale * this.upGround.z) * worldPerPixel;

    this.targetX = clamp(this.targetX + wx, 0, this.mapSize);
    this.targetZ = clamp(this.targetZ + wz, 0, this.mapSize);

    // Retain a fraction as velocity, expressed in world units per second.
    this.velX = this.velX * 0.5 + wx * INERTIA_DECAY * 0.25;
    this.velZ = this.velZ * 0.5 + wz * INERTIA_DECAY * 0.25;
    this.applyCamera();
  }

  /** factor < 1 zooms in, factor > 1 zooms out. */
  zoom(factor: number, screenX?: number, screenY?: number): void {
    const anchored = screenX !== undefined && screenY !== undefined;
    const before = anchored ? this.screenToWorld(screenX as number, screenY as number) : null;

    this.viewHeight = clamp(this.viewHeight * factor, MIN_VIEW_HEIGHT, MAX_VIEW_HEIGHT);
    this.resize();

    if (before && screenX !== undefined && screenY !== undefined) {
      const after = this.screenToWorld(screenX, screenY);
      this.targetX = clamp(this.targetX + before.x - after.x, 0, this.mapSize);
      this.targetZ = clamp(this.targetZ + before.z - after.z, 0, this.mapSize);
      this.applyCamera();
    }
    this.velX = 0;
    this.velZ = 0;
  }

  focus(x: number, z: number): void {
    this.targetX = clamp(x, 0, this.mapSize);
    this.targetZ = clamp(z, 0, this.mapSize);
    this.velX = 0;
    this.velZ = 0;
    this.applyCamera();
  }

  update(dt: number): void {
    if (this.velX === 0 && this.velZ === 0) return;
    this.targetX = clamp(this.targetX + this.velX * dt, 0, this.mapSize);
    this.targetZ = clamp(this.targetZ + this.velZ * dt, 0, this.mapSize);
    const decay = Math.exp(-INERTIA_DECAY * dt);
    this.velX *= decay;
    this.velZ *= decay;
    if (Math.abs(this.velX) < 0.001) this.velX = 0;
    if (Math.abs(this.velZ) < 0.001) this.velZ = 0;
    this.applyCamera();
  }

  screenToWorld(clientX: number, clientY: number): { x: number; z: number } {
    const { width, height, left, top } = this.canvasSize();
    const nx = ((clientX - left) / width) * 2 - 1;
    const ny = -((clientY - top) / height) * 2 + 1;
    return this.ndcToWorld(nx, ny);
  }

  worldToScreen(x: number, z: number): { x: number; y: number } {
    const { width, height, left, top } = this.canvasSize();
    this.scratch.set(x, 0, z).project(this.camera);
    return {
      x: left + (this.scratch.x * 0.5 + 0.5) * width,
      y: top + (-this.scratch.y * 0.5 + 0.5) * height,
    };
  }

  /** Screen corners in TL, TR, BR, BL order (NDC based, independent of canvas rect). */
  viewCorners(): { x: number; z: number }[] {
    return [
      this.ndcToWorld(-1, 1),
      this.ndcToWorld(1, 1),
      this.ndcToWorld(1, -1),
      this.ndcToWorld(-1, -1),
    ];
  }

  private ndcToWorld(nx: number, ny: number): { x: number; z: number } {
    this.camera.updateMatrixWorld();
    this.raycaster.setFromCamera(this.ndc.set(nx, ny), this.camera);
    const hit = this.raycaster.ray.intersectPlane(this.ground, this.scratch);
    if (!hit) return { x: this.targetX, z: this.targetZ };
    return { x: hit.x, z: hit.z };
  }

  dispose(): void {
    // No listeners or GPU resources are owned by the rig itself.
    this.velX = 0;
    this.velZ = 0;
  }
}
