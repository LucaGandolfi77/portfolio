import * as THREE from 'three';

const POOL_SIZE = 320;

interface ParticleSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  life: number;
  size: number;
  gravity: number;
}

/**
 * Strict Object-Pooled Particle System rendered in 1 single InstancedMesh draw call.
 * Handles snow carving spray, big-air landing snow bursts, boost frost, and rail sparks
 * with zero per-frame allocations.
 */
export class ParticlePool {
  public readonly mesh: THREE.InstancedMesh;
  private readonly slots: ParticleSlot[] = [];
  private cursor = 0;

  private readonly dummyPos = new THREE.Vector3();
  private readonly dummyScale = new THREE.Vector3();
  private readonly dummyQuat = new THREE.Quaternion();
  private readonly dummyMat = new THREE.Matrix4();
  private readonly colorSnow = new THREE.Color(0xf0f8ff);
  private readonly colorSpark = new THREE.Color(0xffb833);
  private readonly colorBoost = new THREE.Color(0x00ecff);

  constructor() {
    const geo = new THREE.OctahedronGeometry(0.18, 0);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.88
    });
    this.mesh = new THREE.InstancedMesh(geo, mat, POOL_SIZE);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;

    const zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < POOL_SIZE; i++) {
      this.slots.push({
        active: false,
        x: 0,
        y: -999,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        age: 0,
        life: 0.5,
        size: 1,
        gravity: 14
      });
      this.mesh.setMatrixAt(i, zeroMat);
      this.mesh.setColorAt(i, this.colorSnow);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  private spawn(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    life: number,
    size: number,
    gravity: number,
    color: THREE.Color
  ): void {
    const idx = this.cursor;
    this.cursor = (this.cursor + 1) % POOL_SIZE;
    const s = this.slots[idx]!;
    s.active = true;
    s.x = x;
    s.y = y;
    s.z = z;
    s.vx = vx;
    s.vy = vy;
    s.vz = vz;
    s.age = 0;
    s.life = life;
    s.size = size;
    s.gravity = gravity;
    this.mesh.setColorAt(idx, color);
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  public emitCarveSpray(
    x: number,
    y: number,
    z: number,
    heading: number,
    carveLean: number,
    intensity: number,
    boosting: boolean
  ): void {
    const count = boosting ? 4 : intensity > 0.55 ? 3 : 2;
    const sideDir = carveLean >= 0 ? -1 : 1;
    const rightX = Math.cos(heading);
    const rightZ = Math.sin(heading);
    const col = boosting ? this.colorBoost : this.colorSnow;

    for (let i = 0; i < count; i++) {
      const spread = (Math.random() - 0.5) * 2.2;
      const eject = (2.4 + intensity * 5.2) * sideDir;
      this.spawn(
        x + (Math.random() - 0.5) * 0.45,
        y + 0.12,
        z + (Math.random() - 0.5) * 0.45,
        rightX * eject + spread,
        1.6 + Math.random() * 2.8 * (0.4 + intensity),
        rightZ * eject + spread,
        0.32 + Math.random() * 0.28,
        0.55 + Math.random() * 0.95 * (0.5 + intensity),
        12.0,
        col
      );
    }
  }

  public emitLandingBurst(x: number, y: number, z: number, power: number): void {
    const count = Math.min(34, Math.round(14 + power * 18));
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + Math.random() * 0.3;
      const spd = 2.2 + Math.random() * (4.2 + power * 4.5);
      this.spawn(
        x + Math.cos(ang) * 0.35,
        y + 0.15,
        z + Math.sin(ang) * 0.35,
        Math.cos(ang) * spd,
        2.2 + Math.random() * (3.8 + power * 2.4),
        Math.sin(ang) * spd,
        0.42 + Math.random() * 0.4,
        0.8 + Math.random() * 1.4,
        15.0,
        this.colorSnow
      );
    }
  }

  public emitRailSparks(x: number, y: number, z: number, vx: number, vz: number): void {
    for (let i = 0; i < 3; i++) {
      this.spawn(
        x + (Math.random() - 0.5) * 0.18,
        y + 0.06,
        z + (Math.random() - 0.5) * 0.18,
        -vx * 0.22 + (Math.random() - 0.5) * 4.5,
        1.8 + Math.random() * 3.2,
        -vz * 0.22 + (Math.random() - 0.5) * 4.5,
        0.22 + Math.random() * 0.18,
        0.42 + Math.random() * 0.45,
        18.0,
        this.colorSpark
      );
    }
  }

  public update(dt: number): void {
    let dirty = false;
    for (let i = 0; i < POOL_SIZE; i++) {
      const s = this.slots[i]!;
      if (!s.active) continue;
      dirty = true;
      s.age += dt;
      if (s.age >= s.life) {
        s.active = false;
        this.dummyScale.set(0, 0, 0);
        this.dummyPos.set(0, -999, 0);
        this.dummyMat.compose(this.dummyPos, this.dummyQuat, this.dummyScale);
        this.mesh.setMatrixAt(i, this.dummyMat);
        continue;
      }

      s.vy -= s.gravity * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.z += s.vz * dt;

      const t = s.age / s.life;
      const scale = s.size * (1 - t * 0.85);
      this.dummyPos.set(s.x, s.y, s.z);
      this.dummyScale.set(scale, scale, scale);
      this.dummyMat.compose(this.dummyPos, this.dummyQuat, this.dummyScale);
      this.mesh.setMatrixAt(i, this.dummyMat);
    }

    if (dirty) {
      this.mesh.instanceMatrix.needsUpdate = true;
    }
  }

  public clear(): void {
    const zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < POOL_SIZE; i++) {
      this.slots[i]!.active = false;
      this.mesh.setMatrixAt(i, zeroMat);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
