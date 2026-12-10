import * as THREE from 'three';
import { GRID_SIZE, TILE_SIZE, WORLD_SIZE } from '../core/config';
import { clamp, damp } from '../core/math';
import type { Vec2 } from '../core/types';

const BASE_VIEW_WIDTH = 60;
const PITCH = THREE.MathUtils.degToRad(42);
const YAW = THREE.MathUtils.degToRad(135);
const CAMERA_DISTANCE = 90;

/** Isometric orthographic camera with touch-friendly pan, pinch zoom, inertia and picking. */
export class CameraRig {
  readonly camera: THREE.OrthographicCamera;
  target = new THREE.Vector3();
  desiredTarget = new THREE.Vector3();
  zoom = 1.2;
  desiredZoom = 1.2;
  minZoom = 0.68;
  maxZoom = 2.0;
  private width = 1;
  private height = 1;
  private velocityX = 0;
  private velocityY = 0;
  private readonly plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.05);
  private readonly raycaster = new THREE.Raycaster();
  private readonly ndc = new THREE.Vector2();

  constructor() {
    this.camera = new THREE.OrthographicCamera(-20, 20, 14, -14, 0.1, 400);
    this.camera.rotation.order = 'YXZ';
    this.focusTile(10, 32, true);
  }

  setViewport(width: number, height: number): void {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    this.applyFrustum();
    this.applyTransform();
  }

  private applyFrustum(): void {
    const aspect = this.width / this.height;
    const halfWidth = BASE_VIEW_WIDTH / 2 / this.zoom;
    const halfHeight = halfWidth / aspect;
    this.camera.left = -halfWidth;
    this.camera.right = halfWidth;
    this.camera.top = halfHeight;
    this.camera.bottom = -halfHeight;
    this.camera.updateProjectionMatrix();
  }

  private applyTransform(): void {
    const horizontal = Math.cos(PITCH) * CAMERA_DISTANCE;
    const vertical = Math.sin(PITCH) * CAMERA_DISTANCE;
    this.camera.position.set(
      this.target.x + Math.sin(YAW) * horizontal,
      this.target.y + vertical,
      this.target.z + Math.cos(YAW) * horizontal,
    );
    this.camera.lookAt(this.target);
    this.camera.zoom = 1;
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();
  }

  update(dt: number): void {
    if (Math.abs(this.velocityX) > 0.01 || Math.abs(this.velocityY) > 0.01) {
      this.panByScreen(this.velocityX * dt, this.velocityY * dt);
      const decay = Math.exp(-4.6 * dt);
      this.velocityX *= decay;
      this.velocityY *= decay;
    }
    const previousZoom = this.zoom;
    this.target.x = damp(this.target.x, this.desiredTarget.x, 18, dt);
    this.target.z = damp(this.target.z, this.desiredTarget.z, 18, dt);
    this.zoom = damp(this.zoom, this.desiredZoom, 14, dt);
    if (Math.abs(previousZoom - this.zoom) > 0.0002) {
      this.applyFrustum();
    }
    this.clampTarget();
    this.applyTransform();
  }

  startPan(): void {
    this.velocityX = 0;
    this.velocityY = 0;
  }

  panByScreen(dx: number, dy: number): void {
    if (dx === 0 && dy === 0) return;
    // Map the drag to the ground plane so the terrain tracks the finger
    // exactly, regardless of yaw or pitch.
    const centerX = this.width / 2;
    const centerY = this.height / 2;
    const from = this.screenToGround(centerX, centerY);
    const to = this.screenToGround(centerX + dx, centerY + dy);
    this.desiredTarget.x -= (to.x - from.x) * TILE_SIZE;
    this.desiredTarget.z -= (to.z - from.z) * TILE_SIZE;
    this.clampDesired();
  }

  fling(pxPerSecondX: number, pxPerSecondY: number): void {
    this.velocityX = clamp(pxPerSecondX, -3600, 3600);
    this.velocityY = clamp(pxPerSecondY, -3600, 3600);
  }

  zoomBy(factor: number): void {
    this.desiredZoom = clamp(this.desiredZoom * factor, this.minZoom, this.maxZoom);
  }

  setZoom(zoom: number): void {
    this.desiredZoom = clamp(zoom, this.minZoom, this.maxZoom);
  }

  focusTile(x: number, z: number, immediate = false): void {
    const scene = tileToScene(x, z);
    this.desiredTarget.set(scene.x, 0, scene.z);
    this.velocityX = 0;
    this.velocityY = 0;
    this.clampDesired();
    if (immediate) {
      this.target.copy(this.desiredTarget);
      this.zoom = this.desiredZoom;
      this.applyFrustum();
      this.applyTransform();
    }
  }

  focusScene(x: number, z: number, immediate = false): void {
    this.desiredTarget.set(x, 0, z);
    this.clampDesired();
    if (immediate) {
      this.target.copy(this.desiredTarget);
      this.applyTransform();
    }
  }

  private clampDesired(): void {
    const limit = WORLD_SIZE / 2 - 5;
    this.desiredTarget.x = clamp(this.desiredTarget.x, -limit, limit);
    this.desiredTarget.z = clamp(this.desiredTarget.z, -limit, limit);
  }

  private clampTarget(): void {
    const limit = WORLD_SIZE / 2 - 5;
    this.target.x = clamp(this.target.x, -limit, limit);
    this.target.z = clamp(this.target.z, -limit, limit);
  }

  screenToGround(clientX: number, clientY: number): Vec2 {
    this.ndc.set((clientX / this.width) * 2 - 1, -(clientY / this.height) * 2 + 1);
    this.raycaster.setFromCamera(this.ndc, this.camera);
    const hit = new THREE.Vector3();
    if (!this.raycaster.ray.intersectPlane(this.plane, hit)) return { x: GRID_SIZE / 2, z: GRID_SIZE / 2 };
    return { x: (hit.x + WORLD_SIZE / 2) / TILE_SIZE, z: (hit.z + WORLD_SIZE / 2) / TILE_SIZE };
  }

  screenToScene(clientX: number, clientY: number): Vec2 {
    return this.screenToGround(clientX, clientY);
  }

  worldToScreen(x: number, y: number, z: number): { x: number; y: number; visible: boolean } {
    const point = new THREE.Vector3(x, y, z).project(this.camera);
    return {
      x: ((point.x + 1) / 2) * this.width,
      y: ((1 - point.y) / 2) * this.height,
      visible: point.z > -1 && point.z < 1,
    };
  }

  tileToScreen(x: number, z: number, y = 0): { x: number; y: number; visible: boolean } {
    const scene = tileToScene(x, z);
    return this.worldToScreen(scene.x, y, scene.z);
  }

  getViewportCorners(): [Vec2, Vec2, Vec2, Vec2] {
    const points: Vec2[] = [];
    const corners: Array<[number, number]> = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ];
    for (const [nx, ny] of corners) {
      this.ndc.set(nx, ny);
      this.raycaster.setFromCamera(this.ndc, this.camera);
      const hit = new THREE.Vector3();
      if (this.raycaster.ray.intersectPlane(this.plane, hit)) {
        points.push({ x: (hit.x + WORLD_SIZE / 2) / TILE_SIZE, z: (hit.z + WORLD_SIZE / 2) / TILE_SIZE });
      } else {
        points.push({ x: GRID_SIZE / 2, z: GRID_SIZE / 2 });
      }
    }
    return points as [Vec2, Vec2, Vec2, Vec2];
  }

  getScreenSize(): { width: number; height: number } {
    return { width: this.width, height: this.height };
  }

  get viewHeight(): number {
    return BASE_VIEW_WIDTH / this.zoom / (this.width / this.height);
  }

  get viewWidth(): number {
    return BASE_VIEW_WIDTH / this.zoom;
  }
}

export function tileToScene(x: number, z: number): Vec2 {
  return {
    x: x * TILE_SIZE - WORLD_SIZE / 2,
    z: z * TILE_SIZE - WORLD_SIZE / 2,
  };
}

export function sceneToTile(x: number, z: number): Vec2 {
  return {
    x: (x + WORLD_SIZE / 2) / TILE_SIZE,
    z: (z + WORLD_SIZE / 2) / TILE_SIZE,
  };
}
