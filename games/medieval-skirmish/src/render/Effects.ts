import * as THREE from 'three';
import type { ProjectileEntity } from '../core/types';

const RING_CAP = 128;
const PARTICLE_CAP = 256;
const ARROW_CAP = 96;
const MARKER_CAP = 32;
const POPUP_CAP = 64;
const BAR_CAP = 256;
const BLOB_CAP = 512;

const UP = new THREE.Vector3(0, 1, 0);

/** Fixed-size free-list pool: no allocations after construction. */
class SlotPool {
  readonly capacity: number;
  readonly active: Uint8Array;
  private readonly free: number[];

  constructor(capacity: number) {
    this.capacity = capacity;
    this.active = new Uint8Array(capacity);
    this.free = [];
    for (let i = capacity - 1; i >= 0; i--) this.free.push(i);
  }

  alloc(): number {
    const slot = this.free.pop();
    if (slot === undefined) return -1;
    this.active[slot] = 1;
    return slot;
  }

  release(slot: number): void {
    if (slot < 0 || !this.active[slot]) return;
    this.active[slot] = 0;
    this.free.push(slot);
  }
}

/**
 * Pooled visual effects. Every effect is an InstancedMesh, so the whole layer
 * costs a handful of draw calls regardless of how many effects are alive.
 */
export class Effects {
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.Camera;

  private readonly ringMesh: THREE.InstancedMesh;
  private readonly markerMesh: THREE.InstancedMesh;
  private readonly particleMesh: THREE.InstancedMesh;
  private readonly arrowMesh: THREE.InstancedMesh;
  private readonly popupMesh: THREE.InstancedMesh;
  private readonly barBgMesh: THREE.InstancedMesh;
  private readonly barFillMesh: THREE.InstancedMesh;
  private readonly blobMesh: THREE.InstancedMesh;

  private readonly ringPool = new SlotPool(RING_CAP);
  private readonly markerPool = new SlotPool(MARKER_CAP);
  private readonly particlePool = new SlotPool(PARTICLE_CAP);
  private readonly arrowPool = new SlotPool(ARROW_CAP);
  private readonly popupPool = new SlotPool(POPUP_CAP);

  private readonly ringX = new Float32Array(RING_CAP);
  private readonly ringZ = new Float32Array(RING_CAP);
  private readonly ringR0 = new Float32Array(RING_CAP);
  private readonly ringAge = new Float32Array(RING_CAP);
  private readonly ringLife = new Float32Array(RING_CAP);
  private readonly ringColor = new Int32Array(RING_CAP);

  private readonly markerX = new Float32Array(MARKER_CAP);
  private readonly markerZ = new Float32Array(MARKER_CAP);
  private readonly markerAngle = new Float32Array(MARKER_CAP);
  private readonly markerAge = new Float32Array(MARKER_CAP);
  private readonly markerLife = new Float32Array(MARKER_CAP);
  private readonly markerColor = new Int32Array(MARKER_CAP);

  private readonly pX = new Float32Array(PARTICLE_CAP);
  private readonly pY = new Float32Array(PARTICLE_CAP);
  private readonly pZ = new Float32Array(PARTICLE_CAP);
  private readonly pVX = new Float32Array(PARTICLE_CAP);
  private readonly pVY = new Float32Array(PARTICLE_CAP);
  private readonly pVZ = new Float32Array(PARTICLE_CAP);
  private readonly pAge = new Float32Array(PARTICLE_CAP);
  private readonly pLife = new Float32Array(PARTICLE_CAP);
  private readonly pColor = new Int32Array(PARTICLE_CAP);

  private readonly aFromX = new Float32Array(ARROW_CAP);
  private readonly aFromZ = new Float32Array(ARROW_CAP);
  private readonly aToX = new Float32Array(ARROW_CAP);
  private readonly aToZ = new Float32Array(ARROW_CAP);
  private readonly aArc = new Float32Array(ARROW_CAP);
  private readonly aAge = new Float32Array(ARROW_CAP);
  private readonly aLife = new Float32Array(ARROW_CAP);
  private readonly aColor = new Int32Array(ARROW_CAP);
  private readonly aOwner = new Int32Array(ARROW_CAP);
  private readonly arrowOwners = new Map<number, number>();
  private readonly seenOwners = new Set<number>();

  private readonly uX = new Float32Array(POPUP_CAP);
  private readonly uY = new Float32Array(POPUP_CAP);
  private readonly uZ = new Float32Array(POPUP_CAP);
  private readonly uAge = new Float32Array(POPUP_CAP);
  private readonly uLife = new Float32Array(POPUP_CAP);
  private readonly uColor = new Int32Array(POPUP_CAP);

  private barCount = 0;
  private readonly barX = new Float32Array(BAR_CAP);
  private readonly barY = new Float32Array(BAR_CAP);
  private readonly barZ = new Float32Array(BAR_CAP);
  private readonly barFrac = new Float32Array(BAR_CAP);
  private readonly barColor = new Int32Array(BAR_CAP);

  private blobCount = 0;
  private readonly blobX = new Float32Array(BLOB_CAP);
  private readonly blobZ = new Float32Array(BLOB_CAP);
  private readonly blobR = new Float32Array(BLOB_CAP);

  // Scratch objects (never allocated in update()).
  private readonly matrix = new THREE.Matrix4();
  private readonly position = new THREE.Vector3();
  private readonly scale = new THREE.Vector3();
  private readonly quaternion = new THREE.Quaternion();
  private readonly hideQuaternion = new THREE.Quaternion();
  private readonly dir = new THREE.Vector3();
  private readonly mid = new THREE.Vector3();
  private readonly camRight = new THREE.Vector3();
  private readonly color = new THREE.Color();
  private readonly flatQ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);
  private readonly yawQ = new THREE.Quaternion();
  private readonly yAxis = new THREE.Vector3(0, 1, 0);

  constructor(scene: THREE.Scene, camera: THREE.Camera) {
    this.scene = scene;
    this.camera = camera;
    this.aOwner.fill(-1);

    const ringGeo = new THREE.RingGeometry(0.82, 1, 24);
    ringGeo.rotateX(-Math.PI / 2);
    // Chevron plane: tip points +Z after the X rotation.
    const chevron = new THREE.Shape();
    chevron.moveTo(-0.34, -0.34);
    chevron.lineTo(-0.34, -0.1);
    chevron.lineTo(0, 0.26);
    chevron.lineTo(0.34, -0.1);
    chevron.lineTo(0.34, -0.34);
    chevron.lineTo(0, 0.02);
    chevron.closePath();
    const markerGeo = new THREE.ShapeGeometry(chevron);
    markerGeo.rotateX(Math.PI / 2);
    const particleGeo = new THREE.BoxGeometry(0.13, 0.13, 0.13);
    const arrowGeo = new THREE.ConeGeometry(0.07, 0.42, 5);
    arrowGeo.rotateX(Math.PI / 2);
    const popupGeo = new THREE.PlaneGeometry(1, 1);
    const barBgGeo = new THREE.PlaneGeometry(1.25, 0.15);
    const barFillGeo = new THREE.PlaneGeometry(1, 0.1);
    const blobGeo = new THREE.CircleGeometry(1, 12);
    blobGeo.rotateX(-Math.PI / 2);

    const additive = (): THREE.MeshBasicMaterial =>
      new THREE.MeshBasicMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        toneMapped: false,
      });

    this.ringMesh = this.makeMesh(ringGeo, additive(), RING_CAP);
    this.markerMesh = this.makeMesh(markerGeo, additive(), MARKER_CAP);
    this.particleMesh = this.makeMesh(particleGeo, additive(), PARTICLE_CAP);
    this.arrowMesh = this.makeMesh(arrowGeo, additive(), ARROW_CAP);
    this.popupMesh = this.makeMesh(popupGeo, additive(), POPUP_CAP);
    this.barBgMesh = this.makeMesh(
      barBgGeo,
      new THREE.MeshBasicMaterial({ color: 0x20231c, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide }),
      BAR_CAP,
    );
    this.barFillMesh = this.makeMesh(
      barFillGeo,
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.95, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }),
      BAR_CAP,
    );
    this.blobMesh = this.makeMesh(
      blobGeo,
      new THREE.MeshBasicMaterial({ color: 0x0b0d09, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide }),
      BLOB_CAP,
    );

    for (const mesh of [this.ringMesh, this.markerMesh, this.particleMesh, this.arrowMesh, this.popupMesh, this.barBgMesh, this.barFillMesh, this.blobMesh]) {
      for (let i = 0; i < mesh.count; i++) this.hide(mesh, i);
    }
    for (let i = 0; i < BAR_CAP; i++) this.barBgMesh.setColorAt(i, this.color.setHex(0xffffff));
    if (this.barBgMesh.instanceColor) this.barBgMesh.instanceColor.needsUpdate = true;
  }

  private makeMesh(geometry: THREE.BufferGeometry, material: THREE.Material, capacity: number): THREE.InstancedMesh {
    const mesh = new THREE.InstancedMesh(geometry, material, capacity);
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const white = new THREE.Color(0xffffff);
    for (let i = 0; i < capacity; i++) mesh.setColorAt(i, white);
    if (mesh.instanceColor) mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    this.scene.add(mesh);
    return mesh;
  }

  private hide(mesh: THREE.InstancedMesh, slot: number): void {
    this.position.set(0, -1000, 0);
    this.scale.set(0, 0, 0);
    this.hideQuaternion.identity();
    this.matrix.compose(this.position, this.hideQuaternion, this.scale);
    mesh.setMatrixAt(slot, this.matrix);
  }

  private write(mesh: THREE.InstancedMesh, slot: number, x: number, y: number, z: number, q: THREE.Quaternion, sx: number, sy: number, sz: number): void {
    this.position.set(x, y, z);
    this.scale.set(sx, sy, sz);
    this.matrix.compose(this.position, q, this.scale);
    mesh.setMatrixAt(slot, this.matrix);
  }

  private setColor(mesh: THREE.InstancedMesh, slot: number, hex: number, fade: number): void {
    this.color.setHex(hex).multiplyScalar(Math.max(0, fade));
    mesh.setColorAt(slot, this.color);
  }

  spawnRing(x: number, z: number, colorHex: number, radius = 1.2, life = 0.65): void {
    const slot = this.ringPool.alloc();
    if (slot < 0) return;
    this.ringX[slot] = x;
    this.ringZ[slot] = z;
    this.ringR0[slot] = radius;
    this.ringAge[slot] = 0;
    this.ringLife[slot] = life;
    this.ringColor[slot] = colorHex;
  }

  /** Animated ground chevron for move / attack-move orders. */
  spawnMoveMarker(
    x: number,
    z: number,
    angle: number,
    colorHex = 0x64e08a,
    life = 0.75,
  ): void {
    const slot = this.markerPool.alloc();
    if (slot < 0) return;
    this.markerX[slot] = x;
    this.markerZ[slot] = z;
    this.markerAngle[slot] = angle;
    this.markerAge[slot] = 0;
    this.markerLife[slot] = life;
    this.markerColor[slot] = colorHex;
  }

  spawnBurst(x: number, z: number, colorHex: number, count = 9): void {
    for (let i = 0; i < count; i++) {
      const slot = this.particlePool.alloc();
      if (slot < 0) return;
      const angle = Math.random() * Math.PI * 2;
      const speed = 1.4 + Math.random() * 2.2;
      this.pX[slot] = x;
      this.pY[slot] = 0.5 + Math.random() * 0.4;
      this.pZ[slot] = z;
      this.pVX[slot] = Math.cos(angle) * speed;
      this.pVY[slot] = 1.6 + Math.random() * 2.4;
      this.pVZ[slot] = Math.sin(angle) * speed;
      this.pAge[slot] = 0;
      this.pLife[slot] = 0.45 + Math.random() * 0.45;
      this.pColor[slot] = colorHex;
    }
  }

  spawnArrow(from: { x: number; z: number }, to: { x: number; z: number }, arc = 1.6, colorHex = 0xffffff): void {
    const slot = this.arrowPool.alloc();
    if (slot < 0) return;
    this.aFromX[slot] = from.x;
    this.aFromZ[slot] = from.z;
    this.aToX[slot] = to.x;
    this.aToZ[slot] = to.z;
    this.aArc[slot] = arc;
    this.aAge[slot] = 0;
    const dist = Math.hypot(to.x - from.x, to.z - from.z);
    this.aLife[slot] = Math.min(1.2, Math.max(0.25, dist / 12));
    this.aColor[slot] = colorHex;
    this.aOwner[slot] = -1;
  }

  spawnPopup(x: number, z: number, colorHex: number, y = 1.8): void {
    const slot = this.popupPool.alloc();
    if (slot < 0) return;
    this.uX[slot] = x;
    this.uY[slot] = y;
    this.uZ[slot] = z;
    this.uAge[slot] = 0;
    this.uLife[slot] = 0.85;
    this.uColor[slot] = colorHex;
  }

  /** Keep visual arrows in sync with live simulation projectiles. */
  syncProjectiles(projectiles: Iterable<ProjectileEntity>, alpha: number): void {
    this.seenOwners.clear();
    for (const p of projectiles) {
      if (!p.alive) continue;
      this.seenOwners.add(p.id);
      let slot = this.arrowOwners.get(p.id);
      if (slot === undefined) {
        slot = this.arrowPool.alloc();
        if (slot < 0) continue;
        this.arrowOwners.set(p.id, slot);
      }
      this.aFromX[slot] = p.px + (p.x - p.px) * alpha;
      this.aFromZ[slot] = p.pz + (p.z - p.pz) * alpha;
      this.aToX[slot] = p.targetX;
      this.aToZ[slot] = p.targetZ;
      this.aArc[slot] = p.arc;
      this.aAge[slot] = Math.min(p.duration, p.t * p.duration + alpha / 20);
      this.aLife[slot] = Math.max(0.01, p.duration);
      this.aColor[slot] = 0xffffff;
      this.aOwner[slot] = p.id;
    }
    for (const [id, slot] of this.arrowOwners) {
      if (!this.seenOwners.has(id)) {
        this.arrowPool.release(slot);
        this.aOwner[slot] = -1;
        this.arrowOwners.delete(id);
      }
    }
  }

  beginHealthBars(): void {
    this.barCount = 0;
  }

  addHealthBar(x: number, y: number, z: number, fraction: number, colorHex: number): void {
    if (this.barCount >= BAR_CAP) return;
    const i = this.barCount++;
    this.barX[i] = x;
    this.barY[i] = y;
    this.barZ[i] = z;
    this.barFrac[i] = Math.max(0, Math.min(1, fraction));
    this.barColor[i] = colorHex;
  }

  endHealthBars(): void {
    this.camera.updateMatrixWorld();
    this.quaternion.copy(this.camera.quaternion);
    this.camRight.setFromMatrixColumn(this.camera.matrixWorld, 0);
    this.camRight.y = 0;
    if (this.camRight.lengthSq() < 1e-8) this.camRight.set(1, 0, 0);
    this.camRight.normalize();

    for (let i = 0; i < BAR_CAP; i++) {
      if (i >= this.barCount) {
        this.hide(this.barBgMesh, i);
        this.hide(this.barFillMesh, i);
        continue;
      }
      this.write(this.barBgMesh, i, this.barX[i], this.barY[i], this.barZ[i], this.quaternion, 1, 1, 1);
      const frac = this.barFrac[i];
      const shift = (1 - frac) * 0.625;
      this.write(
        this.barFillMesh,
        i,
        this.barX[i] - this.camRight.x * shift,
        this.barY[i],
        this.barZ[i] - this.camRight.z * shift,
        this.quaternion,
        Math.max(0.001, frac) * 1.25,
        1,
        1,
      );
      this.setColor(this.barFillMesh, i, this.barColor[i], 1);
    }
    this.barBgMesh.instanceMatrix.needsUpdate = true;
    this.barFillMesh.instanceMatrix.needsUpdate = true;
    if (this.barFillMesh.instanceColor) this.barFillMesh.instanceColor.needsUpdate = true;
  }

  beginBlobs(): void {
    this.blobCount = 0;
  }

  addBlob(x: number, z: number, radius: number): void {
    if (this.blobCount >= BLOB_CAP) return;
    const i = this.blobCount++;
    this.blobX[i] = x;
    this.blobZ[i] = z;
    this.blobR[i] = radius;
  }

  endBlobs(): void {
    for (let i = 0; i < BLOB_CAP; i++) {
      if (i >= this.blobCount) {
        this.hide(this.blobMesh, i);
        continue;
      }
      this.write(this.blobMesh, i, this.blobX[i], 0.012, this.blobZ[i], this.flatQ, this.blobR[i], 1, this.blobR[i]);
    }
    this.blobMesh.instanceMatrix.needsUpdate = true;
  }

  update(dt: number): void {
    this.updateRings(dt);
    this.updateMarkers(dt);
    this.updateParticles(dt);
    this.updateArrows(dt);
    this.updatePopups(dt);
  }

  private updateMarkers(dt: number): void {
    for (let i = 0; i < MARKER_CAP; i++) {
      if (!this.markerPool.active[i]) continue;
      const age = (this.markerAge[i] += dt);
      if (age >= this.markerLife[i]) {
        this.markerPool.release(i);
        this.hide(this.markerMesh, i);
        continue;
      }
      const t = age / this.markerLife[i];
      const grow = 1.2 + 0.5 * Math.min(1, t * 4);
      this.yawQ.setFromAxisAngle(this.yAxis, this.markerAngle[i]);
      this.write(
        this.markerMesh,
        i,
        this.markerX[i],
        0.05,
        this.markerZ[i],
        this.yawQ,
        grow,
        1,
        grow,
      );
      this.setColor(this.markerMesh, i, this.markerColor[i], 1 - t);
    }
    this.markerMesh.instanceMatrix.needsUpdate = true;
    if (this.markerMesh.instanceColor) this.markerMesh.instanceColor.needsUpdate = true;
  }

  private updateRings(dt: number): void {
    for (let i = 0; i < RING_CAP; i++) {
      if (!this.ringPool.active[i]) continue;
      const age = (this.ringAge[i] += dt);
      if (age >= this.ringLife[i]) {
        this.ringPool.release(i);
        this.hide(this.ringMesh, i);
        continue;
      }
      const t = age / this.ringLife[i];
      const radius = this.ringR0[i] * (0.35 + 1.15 * t);
      this.write(this.ringMesh, i, this.ringX[i], 0.035, this.ringZ[i], this.flatQ, radius, 1, radius);
      this.setColor(this.ringMesh, i, this.ringColor[i], 1 - t);
    }
    this.ringMesh.instanceMatrix.needsUpdate = true;
    if (this.ringMesh.instanceColor) this.ringMesh.instanceColor.needsUpdate = true;
  }

  private updateParticles(dt: number): void {
    for (let i = 0; i < PARTICLE_CAP; i++) {
      if (!this.particlePool.active[i]) continue;
      const age = (this.pAge[i] += dt);
      if (age >= this.pLife[i]) {
        this.particlePool.release(i);
        this.hide(this.particleMesh, i);
        continue;
      }
      this.pVY[i] -= 9 * dt;
      this.pX[i] += this.pVX[i] * dt;
      this.pY[i] += this.pVY[i] * dt;
      this.pZ[i] += this.pVZ[i] * dt;
      if (this.pY[i] < 0.05) {
        this.pY[i] = 0.05;
        this.pVY[i] *= -0.3;
      }
      const fade = 1 - age / this.pLife[i];
      const s = 0.6 + fade * 0.6;
      this.write(this.particleMesh, i, this.pX[i], this.pY[i], this.pZ[i], this.flatQ, s, s, s);
      this.setColor(this.particleMesh, i, this.pColor[i], fade);
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
  }

  private updateArrows(dt: number): void {
    for (let i = 0; i < ARROW_CAP; i++) {
      if (!this.arrowPool.active[i]) continue;
      const age = (this.aAge[i] += dt);
      const t = age / this.aLife[i];
      if (t >= 1) {
        this.arrowPool.release(i);
        this.hide(this.arrowMesh, i);
        continue;
      }
      const inv = 1 - t;
      const mx = (this.aFromX[i] + this.aToX[i]) * 0.5;
      const mz = (this.aFromZ[i] + this.aToZ[i]) * 0.5;
      const x = inv * inv * this.aFromX[i] + 2 * inv * t * mx + t * t * this.aToX[i];
      const z = inv * inv * this.aFromZ[i] + 2 * inv * t * mz + t * t * this.aToZ[i];
      const y = 0.6 + 2 * inv * t * this.aArc[i] + t * t * 0.6;
      this.dir.set(
        2 * inv * (mx - this.aFromX[i]) + 2 * t * (this.aToX[i] - mx),
        2 * inv * (this.aArc[i] - 0.6) + 2 * t * (0.6 - this.aArc[i]),
        2 * inv * (mz - this.aFromZ[i]) + 2 * t * (this.aToZ[i] - mz),
      );
      if (this.dir.lengthSq() < 1e-8) this.dir.set(0, 0, -1);
      this.dir.normalize();
      this.quaternion.setFromUnitVectors(UP, this.dir);
      this.write(this.arrowMesh, i, x, y, z, this.quaternion, 1, 1, 1);
      this.setColor(this.arrowMesh, i, this.aColor[i], 1);
    }
    this.arrowMesh.instanceMatrix.needsUpdate = true;
    if (this.arrowMesh.instanceColor) this.arrowMesh.instanceColor.needsUpdate = true;
  }

  private updatePopups(dt: number): void {
    this.camera.updateMatrixWorld();
    this.quaternion.copy(this.camera.quaternion);
    for (let i = 0; i < POPUP_CAP; i++) {
      if (!this.popupPool.active[i]) continue;
      const age = (this.uAge[i] += dt);
      if (age >= this.uLife[i]) {
        this.popupPool.release(i);
        this.hide(this.popupMesh, i);
        continue;
      }
      const t = age / this.uLife[i];
      this.write(this.popupMesh, i, this.uX[i], this.uY[i] + t * 1.4, this.uZ[i], this.quaternion, 0.32, 0.32, 0.32);
      this.setColor(this.popupMesh, i, this.uColor[i], 1 - t);
    }
    this.popupMesh.instanceMatrix.needsUpdate = true;
    if (this.popupMesh.instanceColor) this.popupMesh.instanceColor.needsUpdate = true;
  }

  dispose(): void {
    const meshes = [this.ringMesh, this.markerMesh, this.particleMesh, this.arrowMesh, this.popupMesh, this.barBgMesh, this.barFillMesh, this.blobMesh];
    for (const mesh of meshes) {
      this.scene.remove(mesh);
      mesh.geometry.dispose();
      (mesh.material as THREE.Material).dispose();
    }
    this.arrowOwners.clear();
    this.seenOwners.clear();
  }
}
