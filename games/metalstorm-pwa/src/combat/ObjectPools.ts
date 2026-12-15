import * as THREE from 'three';
import { Fighter } from '../aircraft/Fighter';
import { Team } from '../types/game';

export interface PooledTracer {
  active: boolean;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  life: number;
  maxLife: number;
  owner: Fighter | null;
  damage: number;
}

export interface PooledMissile {
  active: boolean;
  mesh: THREE.Mesh;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  speed: number;
  life: number;
  maxLife: number;
  owner: Fighter | null;
  target: Fighter | null;
  team: Team | null;
  source: 'aircraft' | 'sam';
  decoyPos: THREE.Vector3 | null;
  lostLock: boolean;
  smokeTimer: number;
}

export interface PooledFlare {
  active: boolean;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  life: number;
  maxLife: number;
  owner: Fighter | null;
  smokeTimer: number;
}

export interface PooledParticle {
  active: boolean;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  life: number;
  maxLife: number;
  startScale: number;
  endScale: number;
  color: THREE.Color;
}

/**
 * Strict Zero-GC Object Pooling System scaled for large 8v8 / 10-Rival Furball battles at 60 FPS.
 */
export class ObjectPools {
  public readonly group = new THREE.Group();

  public readonly tracers: PooledTracer[] = [];
  public readonly missiles: PooledMissile[] = [];
  public readonly flares: PooledFlare[] = [];
  public readonly particles: PooledParticle[] = [];

  private readonly tracerInstanced: THREE.InstancedMesh;
  private readonly flareInstanced: THREE.InstancedMesh;
  private readonly particleInstanced: THREE.InstancedMesh;

  private readonly maxTracers = 240;
  private readonly maxMissiles = 36;
  private readonly maxFlares = 64;
  private readonly maxParticles = 560;

  private tracerCursor = 0;
  private flareCursor = 0;
  private particleCursor = 0;

  private readonly dummy = new THREE.Object3D();
  private readonly zeroMatrix = new THREE.Matrix4().makeScale(0, 0, 0);
  private readonly tmpDir = new THREE.Vector3();
  private readonly tmpColor = new THREE.Color();

  constructor() {
    const tracerGeom = new THREE.BoxGeometry(0.24, 0.24, 7.5);
    const tracerMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    this.tracerInstanced = new THREE.InstancedMesh(tracerGeom, tracerMat, this.maxTracers);
    this.tracerInstanced.frustumCulled = false;
    this.group.add(this.tracerInstanced);

    for (let i = 0; i < this.maxTracers; i++) {
      this.tracers.push({
        active: false,
        position: new THREE.Vector3(),
        velocity: new THREE.Vector3(),
        life: 0,
        maxLife: 1.15,
        owner: null,
        damage: 9
      });
      this.tracerInstanced.setMatrixAt(i, this.zeroMatrix);
      this.tracerInstanced.setColorAt(i, new THREE.Color(0xffee77));
    }

    const missileGeom = new THREE.ConeGeometry(0.22, 3.2, 6);
    missileGeom.rotateX(Math.PI / 2);
    const missileMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
    for (let i = 0; i < this.maxMissiles; i++) {
      const mesh = new THREE.Mesh(missileGeom, missileMat);
      mesh.visible = false;
      this.group.add(mesh);
      this.missiles.push({
        active: false,
        mesh,
        position: new THREE.Vector3(),
        velocity: new THREE.Vector3(),
        speed: 385,
        life: 0,
        maxLife: 7.5,
        owner: null,
        target: null,
        team: null,
        source: 'aircraft',
        decoyPos: null,
        lostLock: false,
        smokeTimer: 0
      });
    }

    const flareGeom = new THREE.OctahedronGeometry(0.95, 0);
    const flareMat = new THREE.MeshBasicMaterial({
      color: 0xffd166,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    this.flareInstanced = new THREE.InstancedMesh(flareGeom, flareMat, this.maxFlares);
    this.flareInstanced.frustumCulled = false;
    this.group.add(this.flareInstanced);

    for (let i = 0; i < this.maxFlares; i++) {
      this.flares.push({
        active: false,
        position: new THREE.Vector3(),
        velocity: new THREE.Vector3(),
        life: 0,
        maxLife: 3.2,
        owner: null,
        smokeTimer: 0
      });
      this.flareInstanced.setMatrixAt(i, this.zeroMatrix);
    }

    const partGeom = new THREE.IcosahedronGeometry(1.0, 0);
    const partMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.72,
      depthWrite: false
    });
    this.particleInstanced = new THREE.InstancedMesh(partGeom, partMat, this.maxParticles);
    this.particleInstanced.frustumCulled = false;
    this.group.add(this.particleInstanced);

    for (let i = 0; i < this.maxParticles; i++) {
      this.particles.push({
        active: false,
        position: new THREE.Vector3(),
        velocity: new THREE.Vector3(),
        life: 0,
        maxLife: 1,
        startScale: 1,
        endScale: 3,
        color: new THREE.Color(0xffffff)
      });
      this.particleInstanced.setMatrixAt(i, this.zeroMatrix);
      this.particleInstanced.setColorAt(i, new THREE.Color(0xffffff));
    }
  }

  public spawnTracer(
    origin: THREE.Vector3,
    velocity: THREE.Vector3,
    owner: Fighter,
    damage: number
  ): void {
    const idx = this.tracerCursor;
    this.tracerCursor = (this.tracerCursor + 1) % this.maxTracers;
    const t = this.tracers[idx];
    t.active = true;
    t.position.copy(origin);
    t.velocity.copy(velocity);
    t.life = 0;
    t.maxLife = 1.1;
    t.owner = owner;
    t.damage = damage;

    const hex = owner.spec.era === 'vintage' ? 0xffe066 : owner.team === 'blue' ? 0x67f5ff : 0xff6b4a;
    this.tmpColor.setHex(hex);
    this.tracerInstanced.setColorAt(idx, this.tmpColor);
    if (this.tracerInstanced.instanceColor) this.tracerInstanced.instanceColor.needsUpdate = true;
  }

  public spawnMissile(
    origin: THREE.Vector3,
    initialVelocity: THREE.Vector3,
    owner: Fighter,
    target: Fighter | null
  ): PooledMissile | null {
    for (let i = 0; i < this.maxMissiles; i++) {
      const m = this.missiles[i];
      if (!m.active) {
        m.active = true;
        m.position.copy(origin);
        m.velocity.copy(initialVelocity);
        m.speed = owner.spec.era === 'vintage' ? 320 : 395;
        m.life = 0;
        m.maxLife = 7.4;
        m.owner = owner;
        m.target = target;
        m.team = owner.team;
        m.source = 'aircraft';
        m.decoyPos = null;
        m.lostLock = target === null;
        m.smokeTimer = 0;
        m.mesh.position.copy(origin);
        m.mesh.visible = true;
        return m;
      }
    }
    return null;
  }

  public spawnSamMissile(
    origin: THREE.Vector3,
    initialVelocity: THREE.Vector3,
    team: Team,
    target: Fighter | null
  ): PooledMissile | null {
    for (let i = 0; i < this.maxMissiles; i++) {
      const m = this.missiles[i];
      if (!m.active) {
        m.active = true;
        m.position.copy(origin);
        m.velocity.copy(initialVelocity);
        m.speed = 300;
        m.life = 0;
        m.maxLife = 9.5;
        m.owner = null;
        m.team = team;
        m.source = 'sam';
        m.target = target;
        m.decoyPos = null;
        m.lostLock = target === null;
        m.smokeTimer = 0;
        m.mesh.position.copy(origin);
        m.mesh.visible = true;
        return m;
      }
    }
    return null;
  }

  public spawnFlare(origin: THREE.Vector3, velocity: THREE.Vector3, owner: Fighter): void {
    const idx = this.flareCursor;
    this.flareCursor = (this.flareCursor + 1) % this.maxFlares;
    const f = this.flares[idx];
    f.active = true;
    f.position.copy(origin);
    f.velocity.copy(velocity);
    f.life = 0;
    f.maxLife = 3.2;
    f.owner = owner;
    f.smokeTimer = 0;
  }

  public spawnParticle(
    origin: THREE.Vector3,
    velocity: THREE.Vector3,
    maxLife: number,
    startScale: number,
    endScale: number,
    colorHex: number
  ): void {
    const idx = this.particleCursor;
    this.particleCursor = (this.particleCursor + 1) % this.maxParticles;
    const p = this.particles[idx];
    p.active = true;
    p.position.copy(origin);
    p.velocity.copy(velocity);
    p.life = 0;
    p.maxLife = maxLife;
    p.startScale = startScale;
    p.endScale = endScale;
    p.color.setHex(colorHex);
    this.particleInstanced.setColorAt(idx, p.color);
    if (this.particleInstanced.instanceColor) this.particleInstanced.instanceColor.needsUpdate = true;
  }

  public spawnExplosion(origin: THREE.Vector3, scale = 1.0): void {
    const count = Math.round(14 * scale);
    const vel = this.tmpDir;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const b = (Math.random() - 0.5) * Math.PI;
      const spd = (18 + Math.random() * 56) * scale;
      vel.set(Math.cos(a) * Math.cos(b) * spd, Math.sin(b) * spd, Math.sin(a) * Math.cos(b) * spd);
      const isCore = i < count * 0.45;
      this.spawnParticle(
        origin,
        vel,
        isCore ? 0.55 + Math.random() * 0.35 : 0.95 + Math.random() * 0.55,
        (isCore ? 2.2 : 3.2) * scale,
        (isCore ? 8.5 : 13.5) * scale,
        isCore ? 0xff7b24 : 0x3b3532
      );
    }
  }

  public syncInstancedMatrices(dt: number): void {
    for (let i = 0; i < this.maxTracers; i++) {
      const t = this.tracers[i];
      if (!t.active) {
        this.tracerInstanced.setMatrixAt(i, this.zeroMatrix);
        continue;
      }
      this.dummy.position.copy(t.position);
      this.tmpDir.copy(t.position).add(t.velocity);
      this.dummy.lookAt(this.tmpDir);
      this.dummy.scale.set(1, 1, 1);
      this.dummy.updateMatrix();
      this.tracerInstanced.setMatrixAt(i, this.dummy.matrix);
    }
    this.tracerInstanced.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < this.maxFlares; i++) {
      const f = this.flares[i];
      if (!f.active) {
        this.flareInstanced.setMatrixAt(i, this.zeroMatrix);
        continue;
      }
      const s = 1.2 * (1 - f.life / f.maxLife) + 0.35;
      this.dummy.position.copy(f.position);
      this.dummy.rotation.set(f.life * 6, f.life * 4, 0);
      this.dummy.scale.setScalar(s);
      this.dummy.updateMatrix();
      this.flareInstanced.setMatrixAt(i, this.dummy.matrix);
    }
    this.flareInstanced.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < this.maxParticles; i++) {
      const p = this.particles[i];
      if (!p.active) {
        this.particleInstanced.setMatrixAt(i, this.zeroMatrix);
        continue;
      }
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        this.particleInstanced.setMatrixAt(i, this.zeroMatrix);
        continue;
      }
      p.position.addScaledVector(p.velocity, dt);
      p.velocity.multiplyScalar(Math.max(0, 1 - dt * 1.4));
      const frac = p.life / p.maxLife;
      const sc = THREE.MathUtils.lerp(p.startScale, p.endScale, frac) * (1 - frac * 0.35);
      this.dummy.position.copy(p.position);
      this.dummy.rotation.set(0, 0, 0);
      this.dummy.scale.setScalar(Math.max(0.05, sc));
      this.dummy.updateMatrix();
      this.particleInstanced.setMatrixAt(i, this.dummy.matrix);
    }
    this.particleInstanced.instanceMatrix.needsUpdate = true;
  }

  public clearAll(): void {
    for (const t of this.tracers) t.active = false;
    for (const m of this.missiles) {
      m.active = false;
      m.mesh.visible = false;
    }
    for (const f of this.flares) f.active = false;
    for (const p of this.particles) p.active = false;
    this.syncInstancedMatrices(0);
  }
}
