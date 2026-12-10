import * as THREE from 'three';
import { GearType } from '../types';

const MAX_POINTS = 140;

interface TrailRibbon {
  mesh: THREE.Mesh;
  geometry: THREE.BufferGeometry;
  positions: Float32Array;
  colors: Float32Array;
  head: number;
  count: number;
  lastX: number;
  lastY: number;
  lastZ: number;
  hasLast: boolean;
}

/**
 * Dynamic Carved Snow Trail Ribbon with strict zero-GC ring buffer.
 * Renders 1 wide track for Snowboard or 2 crisp parallel tracks for Twin-Tip Skis,
 * fading cleanly with distance.
 */
export class SnowTrailSystem {
  public readonly group = new THREE.Group();
  private readonly ribbons: [TrailRibbon, TrailRibbon];
  private readonly material: THREE.MeshBasicMaterial;
  private gear: GearType = 'snowboard';

  constructor() {
    this.material = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      vertexColors: true,
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2
    });

    this.ribbons = [this.createRibbon(), this.createRibbon()];
    this.group.add(this.ribbons[0].mesh, this.ribbons[1].mesh);
  }

  private createRibbon(): TrailRibbon {
    const vertCount = MAX_POINTS * 2;
    const positions = new Float32Array(vertCount * 3);
    const colors = new Float32Array(vertCount * 3);
    const indices = new Uint16Array((MAX_POINTS - 1) * 6);

    for (let i = 0; i < MAX_POINTS - 1; i++) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      const idx = i * 6;
      indices[idx] = a;
      indices[idx + 1] = c;
      indices[idx + 2] = b;
      indices[idx + 3] = b;
      indices[idx + 4] = c;
      indices[idx + 5] = d;
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geometry.setIndex(new THREE.BufferAttribute(indices, 1));
    geometry.setDrawRange(0, 0);

    const mesh = new THREE.Mesh(geometry, this.material);
    mesh.frustumCulled = false;

    return {
      mesh,
      geometry,
      positions,
      colors,
      head: 0,
      count: 0,
      lastX: 0,
      lastY: 0,
      lastZ: 0,
      hasLast: false
    };
  }

  public setGear(gear: GearType): void {
    this.gear = gear;
    this.ribbons[1].mesh.visible = gear === 'skis';
    this.clear();
  }

  public clear(): void {
    for (const r of this.ribbons) {
      r.head = 0;
      r.count = 0;
      r.hasLast = false;
      r.geometry.setDrawRange(0, 0);
    }
  }

  public breakTrail(): void {
    for (const r of this.ribbons) {
      r.hasLast = false;
    }
  }

  /**
   * Append snow contact samples when rider is grounded.
   * Uses heading right-vector to stamp 1 snowboard track or 2 parallel ski tracks.
   */
  public recordSample(x: number, y: number, z: number, heading: number, edgeIntensity: number): void {
    const rightX = Math.cos(heading);
    const rightZ = Math.sin(heading);

    if (this.gear === 'snowboard') {
      this.ribbons[1].mesh.visible = false;
      const halfW = 0.22 + edgeIntensity * 0.14;
      this.pushToRibbon(this.ribbons[0], x, y + 0.055, z, rightX, rightZ, halfW, edgeIntensity);
    } else {
      this.ribbons[1].mesh.visible = true;
      const skiSep = 0.21;
      const halfW = 0.085 + edgeIntensity * 0.04;
      this.pushToRibbon(
        this.ribbons[0],
        x - rightX * skiSep,
        y + 0.055,
        z - rightZ * skiSep,
        rightX,
        rightZ,
        halfW,
        edgeIntensity
      );
      this.pushToRibbon(
        this.ribbons[1],
        x + rightX * skiSep,
        y + 0.055,
        z + rightZ * skiSep,
        rightX,
        rightZ,
        halfW,
        edgeIntensity
      );
    }
  }

  private pushToRibbon(
    r: TrailRibbon,
    x: number,
    y: number,
    z: number,
    rightX: number,
    rightZ: number,
    halfW: number,
    edgeIntensity: number
  ): void {
    if (r.hasLast) {
      const dx = x - r.lastX;
      const dz = z - r.lastZ;
      if (dx * dx + dz * dz < 0.42) return;
      // If gap is huge (after jump/wipeout), insert a degenerate bridge so no stretched triangle appears
      if (dx * dx + dz * dz > 16.0) {
        this.shiftAndInsert(r, x, y, z, 0, 0, 0, 0);
      }
    } else if (r.count > 0) {
      this.shiftAndInsert(r, r.lastX, r.lastY, r.lastZ, 0, 0, 0, 0);
      this.shiftAndInsert(r, x, y, z, 0, 0, 0, 0);
    }

    r.lastX = x;
    r.lastY = y;
    r.lastZ = z;
    r.hasLast = true;

    this.shiftAndInsert(r, x, y, z, rightX, rightZ, halfW, edgeIntensity);
  }

  private shiftAndInsert(
    r: TrailRibbon,
    x: number,
    y: number,
    z: number,
    rightX: number,
    rightZ: number,
    halfW: number,
    edgeIntensity: number
  ): void {
    const pos = r.positions;
    const col = r.colors;

    if (r.count < MAX_POINTS) {
      const i = r.count;
      r.count++;
      this.writePair(pos, i, x, y, z, rightX, rightZ, halfW);
    } else {
      // Shift vertices left by 2 vertices (6 floats) in typed array (fast native memmove)
      pos.copyWithin(0, 6);
      this.writePair(pos, MAX_POINTS - 1, x, y, z, rightX, rightZ, halfW);
    }

    // Update smooth distance fade colors along active ribbon
    const shadeR = 0.56 - edgeIntensity * 0.14;
    const shadeG = 0.74 - edgeIntensity * 0.1;
    const shadeB = 0.92;
    const n = r.count;
    for (let i = 0; i < n; i++) {
      const fade = i / Math.max(1, n - 1); // 0 = oldest tail, 1 = freshest under board
      const cIdx = i * 6;
      const rVal = THREE.MathUtils.lerp(0.95, shadeR, fade);
      const gVal = THREE.MathUtils.lerp(0.98, shadeG, fade);
      const bVal = THREE.MathUtils.lerp(1.0, shadeB, fade);
      col[cIdx] = rVal;
      col[cIdx + 1] = gVal;
      col[cIdx + 2] = bVal;
      col[cIdx + 3] = rVal;
      col[cIdx + 4] = gVal;
      col[cIdx + 5] = bVal;
    }

    (r.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (r.geometry.attributes.color as THREE.BufferAttribute).needsUpdate = true;
    r.geometry.setDrawRange(0, Math.max(0, (r.count - 1) * 6));
  }

  private writePair(
    pos: Float32Array,
    index: number,
    x: number,
    y: number,
    z: number,
    rightX: number,
    rightZ: number,
    halfW: number
  ): void {
    const base = index * 6;
    pos[base] = x - rightX * halfW;
    pos[base + 1] = y;
    pos[base + 2] = z - rightZ * halfW;

    pos[base + 3] = x + rightX * halfW;
    pos[base + 4] = y;
    pos[base + 5] = z + rightZ * halfW;
  }
}
