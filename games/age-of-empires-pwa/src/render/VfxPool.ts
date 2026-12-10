import * as THREE from 'three';
import { ObjectPool } from './ObjectPool';

interface ParticleItem {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  scale: number;
  color: THREE.Color;
}

interface CommandRingItem {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
}

interface FloatingPopupItem {
  el: HTMLDivElement;
  worldX: number;
  worldY: number;
  worldZ: number;
  life: number;
  maxLife: number;
}

/**
 * Strict Object-Pooled VFX manager:
 * - Single InstancedMesh for all hit/wood/gold/stone/blood/build particles (1 draw call!)
 * - Pooled expanding ground command rings (move green, attack red, gather gold, rally cyan)
 * - Pooled DOM floating resource/damage popups (zero DOM create/destroy during gameplay!)
 */
export class VfxPool {
  private readonly particlePool: ObjectPool<ParticleItem>;
  private readonly particleMesh: THREE.InstancedMesh;
  private readonly ringPool: ObjectPool<CommandRingItem>;
  private readonly popupPool: ObjectPool<FloatingPopupItem>;
  private readonly dummy = new THREE.Object3D();
  private readonly tmpVec = new THREE.Vector3();
  private readonly popupContainer: HTMLElement;

  constructor(scene: THREE.Scene, popupContainer: HTMLElement) {
    this.popupContainer = popupContainer;

    // 1. Pooled Particle Bursts (128 particles in 1 InstancedMesh draw call)
    const pGeo = new THREE.BoxGeometry(0.14, 0.14, 0.14);
    const pMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.particleMesh = new THREE.InstancedMesh(pGeo, pMat, 128);
    this.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.particleMesh.frustumCulled = false;
    this.particleMesh.count = 0;
    scene.add(this.particleMesh);

    this.particlePool = new ObjectPool<ParticleItem>(128, () => ({
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      life: 0,
      maxLife: 0.5,
      scale: 1,
      color: new THREE.Color(0xffffff)
    }));

    // 2. Pooled Command Feedback Rings (12 rings)
    const ringGeo = new THREE.RingGeometry(0.28, 0.44, 20);
    ringGeo.rotateX(-Math.PI / 2);

    this.ringPool = new ObjectPool<CommandRingItem>(12, () => {
      const mat = new THREE.MeshBasicMaterial({
        color: 0x22c55e,
        transparent: true,
        opacity: 0.9,
        depthWrite: false
      });
      const mesh = new THREE.Mesh(ringGeo, mat);
      mesh.visible = false;
      scene.add(mesh);
      return { mesh, life: 0, maxLife: 0.55 };
    });

    // 3. Pooled DOM Floating Resource/Damage Popups (16 elements, pre-created once)
    this.popupPool = new ObjectPool<FloatingPopupItem>(16, () => {
      const el = document.createElement('div');
      el.className = 'floating-popup';
      el.style.display = 'none';
      this.popupContainer.appendChild(el);
      return { el, worldX: 0, worldY: 1, worldZ: 0, life: 0, maxLife: 1.1 };
    });
  }

  public spawnBurst(
    kind: 'hit' | 'wood' | 'gold' | 'stone' | 'blood' | 'build' | 'destroy',
    x: number,
    y: number,
    z: number
  ): void {
    const colorMap: Record<typeof kind, number> = {
      hit: 0xfef08a,
      wood: 0xa16207,
      gold: 0xfbbf24,
      stone: 0xcbd5e1,
      blood: 0xdc2626,
      build: 0xe7d3b0,
      destroy: 0x78716c
    };
    const count = kind === 'destroy' ? 14 : kind === 'build' ? 8 : 5;
    const hex = colorMap[kind];

    for (let i = 0; i < count; i++) {
      const slot = this.particlePool.acquire();
      if (!slot) break;
      const p = slot.item;
      const angle = Math.random() * Math.PI * 2;
      const speed = (kind === 'destroy' ? 2.4 : 1.3) * (0.4 + Math.random() * 0.8);
      p.x = x + (Math.random() - 0.5) * 0.35;
      p.y = y + 0.35 + Math.random() * 0.35;
      p.z = z + (Math.random() - 0.5) * 0.35;
      p.vx = Math.cos(angle) * speed;
      p.vy = 1.6 + Math.random() * (kind === 'destroy' ? 2.8 : 1.5);
      p.vz = Math.sin(angle) * speed;
      p.life = 0;
      p.maxLife = kind === 'destroy' ? 0.75 : 0.42;
      p.scale = kind === 'destroy' ? 1.5 : 0.85;
      p.color.setHex(hex);
    }
  }

  public spawnCommandRing(kind: 'move' | 'attack' | 'gather' | 'rally', x: number, y: number, z: number): void {
    const slot = this.ringPool.acquire();
    if (!slot) return;
    const item = slot.item;
    const mat = item.mesh.material as THREE.MeshBasicMaterial;
    mat.color.setHex(
      kind === 'attack' ? 0xef4444 : kind === 'gather' ? 0xfbbf24 : kind === 'rally' ? 0x38bdf8 : 0x22c55e
    );
    mat.opacity = 0.95;
    item.mesh.position.set(x, y + 0.08, z);
    item.mesh.scale.setScalar(0.5);
    item.mesh.visible = true;
    item.life = 0;
    item.maxLife = 0.55;
  }

  public spawnFloatingText(text: string, color: string, x: number, y: number, z: number): void {
    const slot = this.popupPool.acquire();
    if (!slot) return;
    const item = slot.item;
    item.el.textContent = text;
    item.el.style.color = color;
    item.el.style.display = 'block';
    item.el.style.opacity = '1';
    item.worldX = x;
    item.worldY = y + 1.4;
    item.worldZ = z;
    item.life = 0;
    item.maxLife = 1.15;
  }

  public update(dt: number, camera: THREE.Camera, viewportW: number, viewportH: number): void {
    // 1. Update particles
    let activeCount = 0;
    this.particlePool.forEachActive((p, idx) => {
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.particlePool.release(idx);
        return;
      }
      p.vy -= 7.5 * dt;
      p.x += p.vx * dt;
      p.y = Math.max(0.05, p.y + p.vy * dt);
      p.z += p.vz * dt;
      const t = 1 - p.life / p.maxLife;
      this.dummy.position.set(p.x, p.y, p.z);
      this.dummy.rotation.set(p.life * 6, p.life * 4, 0);
      this.dummy.scale.setScalar(p.scale * t);
      this.dummy.updateMatrix();
      this.particleMesh.setMatrixAt(activeCount, this.dummy.matrix);
      this.particleMesh.setColorAt(activeCount, p.color);
      activeCount++;
    });
    this.particleMesh.count = activeCount;
    if (activeCount > 0) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
      if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
    }

    // 2. Update command rings
    this.ringPool.forEachActive((r, idx) => {
      r.life += dt;
      if (r.life >= r.maxLife) {
        r.mesh.visible = false;
        this.ringPool.release(idx);
        return;
      }
      const t = r.life / r.maxLife;
      r.mesh.scale.setScalar(0.55 + t * 1.45);
      (r.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.9;
    });

    // 3. Update DOM floating popups
    this.popupPool.forEachActive((p, idx) => {
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.el.style.display = 'none';
        this.popupPool.release(idx);
        return;
      }
      const t = p.life / p.maxLife;
      this.tmpVec.set(p.worldX, p.worldY + t * 1.25, p.worldZ).project(camera);
      if (this.tmpVec.z > 1) {
        p.el.style.opacity = '0';
        return;
      }
      const sx = (this.tmpVec.x * 0.5 + 0.5) * viewportW;
      const sy = (-this.tmpVec.y * 0.5 + 0.5) * viewportH;
      p.el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -50%)`;
      p.el.style.opacity = String(Math.min(1, (1 - t) * 1.5));
    });
  }

  public clear(): void {
    this.particlePool.resetAll(() => {});
    this.particleMesh.count = 0;
    this.ringPool.resetAll((r) => {
      r.mesh.visible = false;
    });
    this.popupPool.resetAll((p) => {
      p.el.style.display = 'none';
    });
  }
}
