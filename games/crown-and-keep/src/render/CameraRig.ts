import { MathUtils, PerspectiveCamera, Vector3 } from 'three';
import { GRID_SIZE, TILE_SIZE } from '../core/config';
import { clamp, damp } from '../core/math';
import type { Vec2 } from '../core/types';

const FOV = 26;
/** Looking from the south-west: the fronts of the houses face the player and the enemy lies up the screen. */
const YAW = -Math.PI / 4;
/** Zoom of an upright phone that matches 1 on its side. */
const UPRIGHT = 0.72;
const HALF = Math.tan(MathUtils.degToRad(FOV / 2));

/** Long-lens camera that follows the ground: pan, pinch about a point, inertia, picking. World units are half tiles. */
export class CameraRig {
  readonly camera = new PerspectiveCamera(FOV, 1, 1, 320);
  readonly target = new Vector3(20, 0, 64);
  /** Tiles along each edge of the land. */
  land = GRID_SIZE;
  /** 1 = soldiers about 45 points tall on a phone. */
  zoom = 1;
  readonly minZoom = 0.42;
  readonly maxZoom = 2.1;
  private readonly desired = new Vector3(20, 0, 64);
  private desiredZoom = 1;
  private width = 1;
  private height = 1;
  private velocityX = 0;
  private velocityY = 0;
  private quake = 0;
  private readonly point = new Vector3();
  private readonly ray = new Vector3();
  private readonly right = new Vector3();
  private readonly up = new Vector3();
  private readonly forward = new Vector3();
  /** Height of the land in metres at a point in world units. */
  ground: (x: number, z: number) => number = () => 0;

  /** Points above and below that lie under the interface: what we look at goes to the middle of the rest. */
  covered = { top: 0, bottom: 0 };

  /** Closeness that suits the shape of the screen: held upright, the picture is narrower. */
  get homeZoom(): number {
    return this.height > this.width ? UPRIGHT : 1;
  }

  setViewport(width: number, height: number): void {
    const before = this.width > 1 ? this.homeZoom : 0;
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    this.camera.aspect = this.width / this.height;
    // Turning the phone keeps the place and shows about as much land across.
    if (before) this.setZoom((this.desiredZoom * this.homeZoom) / before, true);
    this.camera.updateProjectionMatrix();
    this.apply();
  }

  /** World units from top to bottom of the picture at zoom 1. */
  private get span(): number {
    const portrait = this.height > this.width;
    return clamp(Math.min(this.height, this.width * 1.25) / (portrait ? 20 : 22), 16, 34);
  }

  get distance(): number {
    return this.span / this.zoom / (2 * HALF);
  }

  /** Screen points per world unit at the centre. */
  get scale(): number {
    return (this.height * this.zoom) / this.span;
  }

  private apply(): void {
    const pitch = MathUtils.degToRad(clamp(50 - (this.zoom - 0.6) * 13, 36, 53));
    const d = this.distance;
    this.forward.set(-Math.sin(YAW) * Math.cos(pitch), -Math.sin(pitch), -Math.cos(YAW) * Math.cos(pitch));
    this.camera.position.copy(this.target).addScaledVector(this.forward, -d);
    if (this.quake > 0.001) {
      this.camera.position.x += Math.sin(performance.now() * 0.07) * this.quake;
      this.camera.position.y += Math.cos(performance.now() * 0.09) * this.quake;
    }
    this.camera.lookAt(this.target);
    this.camera.far = d * 3.2 + 40;
    this.camera.near = Math.max(1, d * 0.3);
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();
    this.right.setFromMatrixColumn(this.camera.matrixWorld, 0);
    this.up.setFromMatrixColumn(this.camera.matrixWorld, 1);
    this.forward.setFromMatrixColumn(this.camera.matrixWorld, 2).negate();
  }

  update(dt: number): void {
    if (Math.abs(this.velocityX) > 4 || Math.abs(this.velocityY) > 4) {
      this.panByScreen(this.velocityX * dt, this.velocityY * dt);
      const decay = Math.exp(-5.2 * dt);
      this.velocityX *= decay;
      this.velocityY *= decay;
    }
    this.quake = Math.max(0, this.quake - dt * 0.6);
    this.zoom = damp(this.zoom, this.desiredZoom, 14, dt);
    this.target.x = damp(this.target.x, this.desired.x, 20, dt);
    this.target.z = damp(this.target.z, this.desired.z, 20, dt);
    this.target.y = damp(this.target.y, Math.max(0, this.ground(this.target.x, this.target.z)), 5, dt);
    this.apply();
  }

  shake(amount: number): void {
    this.quake = Math.max(this.quake, amount);
  }

  startPan(): void {
    this.velocityX = this.velocityY = 0;
  }

  /** The ground under the finger stays under the finger. */
  panByScreen(dx: number, dy: number): void {
    const from = this.pickPlane(this.width / 2, this.height / 2);
    const x = from.x;
    const z = from.z;
    const to = this.pickPlane(this.width / 2 + dx, this.height / 2 + dy);
    this.desired.x -= to.x - x;
    this.desired.z -= to.z - z;
    this.keepInside();
  }

  fling(vx: number, vy: number): void {
    this.velocityX = clamp(vx, -2600, 2600);
    this.velocityY = clamp(vy, -2600, 2600);
  }

  /** Zoom keeping what is under (x, y) in place. */
  zoomBy(factor: number, x = this.width / 2, y = this.height / 2): void {
    const next = clamp(this.desiredZoom * factor, this.minZoom, this.maxZoom);
    const grown = next / this.desiredZoom;
    this.desiredZoom = next;
    if (grown === 1) return;
    const at = this.pickPlane(x, y);
    const k = 1 - 1 / grown;
    this.desired.x += (at.x - this.target.x) * k;
    this.desired.z += (at.z - this.target.z) * k;
    this.keepInside();
  }

  setZoom(zoom: number, immediate = false): void {
    this.desiredZoom = clamp(zoom, this.minZoom, this.maxZoom);
    if (immediate) {
      this.zoom = this.desiredZoom;
      this.apply();
    }
  }

  focusTile(x: number, z: number, immediate = false): void {
    const clear = this.pickPlane(this.width / 2, (this.height + this.covered.top - this.covered.bottom) / 2);
    this.desired.set(x * TILE_SIZE + this.target.x - clear.x, 0, z * TILE_SIZE + this.target.z - clear.z);
    this.startPan();
    this.keepInside();
    if (!immediate) return;
    this.target.set(this.desired.x, Math.max(0, this.ground(this.desired.x, this.desired.z)), this.desired.z);
    this.zoom = this.desiredZoom;
    this.apply();
  }

  /** Moves only if the place is off the picture, at its edge or under the interface. */
  reveal(x: number, z: number, margin = 64): void {
    const p = this.tileToScreen(x, z);
    const { top, bottom } = this.covered;
    if (p.x < margin || p.x > this.width - margin || p.y < top + margin / 2 || p.y > this.height - bottom - margin / 2) this.focusTile(x, z);
  }

  /** Tile in the middle of what the interface leaves free. */
  get clearCentre(): Vec2 {
    return this.screenToGround(this.width / 2, (this.height + this.covered.top - this.covered.bottom) / 2);
  }

  /** Tile at the centre of the picture. */
  get centre(): Vec2 {
    return { x: this.target.x / TILE_SIZE, z: this.target.z / TILE_SIZE };
  }

  private keepInside(): void {
    this.desired.x = clamp(this.desired.x, 6, this.land * TILE_SIZE - 6);
    this.desired.z = clamp(this.desired.z, 6, this.land * TILE_SIZE - 6);
  }

  private aim(x: number, y: number): void {
    const nx = ((x / this.width) * 2 - 1) * HALF * this.camera.aspect;
    const ny = (1 - (y / this.height) * 2) * HALF;
    this.ray.copy(this.forward).addScaledVector(this.right, nx).addScaledVector(this.up, ny);
  }

  private pickPlane(x: number, y: number, level = this.target.y): Vector3 {
    this.aim(x, y);
    const eye = this.camera.position;
    const t = this.ray.y < -0.02 ? (level - eye.y) / this.ray.y : 400;
    return this.point.copy(eye).addScaledVector(this.ray, t);
  }

  /** Tile coordinates of the land under a point of the screen, hills included. */
  screenToGround(x: number, y: number): Vec2 {
    let level = this.target.y;
    let hit = this.pickPlane(x, y, level);
    for (let i = 0; i < 6; i++) {
      const next = this.ground(hit.x, hit.z);
      if (Math.abs(next - level) < 0.02) break;
      level += (next - level) * 0.8;
      hit = this.pickPlane(x, y, level);
    }
    return { x: hit.x / TILE_SIZE, z: hit.z / TILE_SIZE };
  }

  worldToScreen(x: number, y: number, z: number): { x: number; y: number; visible: boolean } {
    const p = this.point.set(x, y, z).project(this.camera);
    return { x: ((p.x + 1) / 2) * this.width, y: ((1 - p.y) / 2) * this.height, visible: p.z > -1 && p.z < 1 };
  }

  /** `lift`: metres above the land. */
  tileToScreen(x: number, z: number, lift = 0): { x: number; y: number; visible: boolean } {
    const wx = x * TILE_SIZE;
    const wz = z * TILE_SIZE;
    return this.worldToScreen(wx, this.ground(wx, wz) + lift, wz);
  }

  /** Tiles seen at the corners, clockwise from the bottom left. */
  getViewportCorners(): [Vec2, Vec2, Vec2, Vec2] {
    const corner = (x: number, y: number): Vec2 => {
      const p = this.pickPlane(x, y);
      return { x: clamp(p.x / TILE_SIZE, -20, this.land + 20), z: clamp(p.z / TILE_SIZE, -20, this.land + 20) };
    };
    return [corner(0, this.height), corner(this.width, this.height), corner(this.width, 0), corner(0, 0)];
  }

  getScreenSize(): { width: number; height: number } {
    return { width: this.width, height: this.height };
  }
}
