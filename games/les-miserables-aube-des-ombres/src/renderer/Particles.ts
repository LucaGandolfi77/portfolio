import * as THREE from 'three';

type AmbientKind = 'embers' | 'rain' | 'dust' | 'motes';

/**
 * Particellare procedurale leggero: pioggia, braci, polvere e lanterne.
 * Un unico THREE.Points aggiornato a mano, senza shader esterni.
 */
export class AmbientParticles {
  readonly points: THREE.Points;
  private readonly positions: Float32Array;
  private readonly speeds: Float32Array;
  private readonly count: number;
  private readonly kind: AmbientKind;
  private readonly area: number;
  private readonly height: number;

  constructor(kind: AmbientKind, color: number, count: number, area = 13, height = 8) {
    this.kind = kind;
    this.count = count;
    this.area = area;
    this.height = height;
    this.positions = new Float32Array(count * 3);
    this.speeds = new Float32Array(count);
    for (let i = 0; i < count; i += 1) this.respawn(i, true);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    const material = new THREE.PointsMaterial({
      color,
      size: kind === 'rain' ? 0.07 : kind === 'embers' ? 0.13 : 0.09,
      transparent: true,
      opacity: kind === 'dust' ? 0.32 : 0.75,
      depthWrite: false,
      blending: kind === 'rain' || kind === 'dust' ? THREE.NormalBlending : THREE.AdditiveBlending,
      sizeAttenuation: true,
    });
    this.points = new THREE.Points(geometry, material);
    this.points.frustumCulled = false;
  }

  private respawn(index: number, initial = false): void {
    const o = index * 3;
    const a = Math.random() * Math.PI * 2;
    const r = Math.sqrt(Math.random()) * this.area;
    this.positions[o] = Math.cos(a) * r;
    this.positions[o + 2] = Math.sin(a) * r;
    if (this.kind === 'rain') {
      this.positions[o + 1] = initial ? Math.random() * this.height : this.height + Math.random() * 2;
      this.speeds[index] = 9 + Math.random() * 5;
    } else if (this.kind === 'embers') {
      this.positions[o + 1] = initial ? Math.random() * 2.4 : Math.random() * 0.6;
      this.speeds[index] = 0.35 + Math.random() * 0.7;
    } else if (this.kind === 'motes') {
      this.positions[o + 1] = 0.4 + Math.random() * 3.6;
      this.speeds[index] = 0.15 + Math.random() * 0.4;
    } else {
      this.positions[o + 1] = Math.random() * 4.5;
      this.speeds[index] = 0.08 + Math.random() * 0.2;
    }
  }

  update(dt: number, time: number): void {
    for (let i = 0; i < this.count; i += 1) {
      const o = i * 3;
      if (this.kind === 'rain') {
        this.positions[o + 1] -= this.speeds[i] * dt;
        if (this.positions[o + 1] < 0) this.respawn(i);
      } else if (this.kind === 'embers') {
        this.positions[o + 1] += this.speeds[i] * dt;
        this.positions[o] += Math.sin(time * 1.3 + i) * dt * 0.25;
        if (this.positions[o + 1] > 4.2) this.respawn(i);
      } else {
        this.positions[o + 1] += Math.sin(time * 0.5 + i * 1.7) * dt * this.speeds[i];
        this.positions[o] += Math.cos(time * 0.3 + i) * dt * 0.14;
        if (this.positions[o + 1] < 0.2) this.positions[o + 1] = 0.2;
        if (this.positions[o + 1] > this.height) this.positions[o + 1] = this.height;
      }
    }
    this.points.geometry.attributes.position.needsUpdate = true;
  }

  dispose(): void {
    this.points.geometry.dispose();
    (this.points.material as THREE.Material).dispose();
  }
}

interface BurstParticle {
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  life: number;
  maxLife: number;
  color: number;
  size: number;
}

/** Scoppi di inchiostro, scintille e fili d'oro: piccoli sprite rigenerati a mano. */
export class BurstParticles {
  readonly group = new THREE.Group();
  private readonly pool: BurstParticle[] = [];
  private readonly meshes: THREE.Mesh[] = [];
  private readonly max = 90;

  constructor() {
    const geometry = new THREE.SphereGeometry(1, 5, 4);
    for (let i = 0; i < this.max; i += 1) {
      const material = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false });
      const mesh = new THREE.Mesh(geometry, material);
      mesh.visible = false;
      this.meshes.push(mesh);
      this.group.add(mesh);
      this.pool.push({
        position: new THREE.Vector3(),
        velocity: new THREE.Vector3(),
        life: 0,
        maxLife: 1,
        color: 0xffffff,
        size: 0.1,
      });
    }
  }

  burst(
    position: THREE.Vector3,
    color: number,
    count = 10,
    speed = 4,
    size = 0.11,
    life = 0.55,
    upward = 1.8,
  ): void {
    let spawned = 0;
    for (let i = 0; i < this.max && spawned < count; i += 1) {
      const p = this.pool[i];
      if (p.life > 0) continue;
      const angle = Math.random() * Math.PI * 2;
      const sp = speed * (0.35 + Math.random() * 0.75);
      p.position.copy(position);
      p.position.x += (Math.random() - 0.5) * 0.4;
      p.position.y += Math.random() * 0.5 + 0.2;
      p.velocity.set(Math.cos(angle) * sp, upward * (0.4 + Math.random() * 0.8), Math.sin(angle) * sp);
      p.life = life * (0.7 + Math.random() * 0.5);
      p.maxLife = p.life;
      p.color = color;
      p.size = size * (0.6 + Math.random() * 0.7);
      const mesh = this.meshes[i];
      mesh.visible = true;
      mesh.position.copy(p.position);
      mesh.scale.setScalar(p.size);
      (mesh.material as THREE.MeshBasicMaterial).color.setHex(color);
      (mesh.material as THREE.MeshBasicMaterial).opacity = 0.95;
      spawned += 1;
    }
  }

  update(dt: number): void {
    for (let i = 0; i < this.max; i += 1) {
      const p = this.pool[i];
      if (p.life <= 0) continue;
      p.life -= dt;
      const mesh = this.meshes[i];
      if (p.life <= 0) {
        mesh.visible = false;
        continue;
      }
      p.velocity.y -= 6 * dt;
      p.position.addScaledVector(p.velocity, dt);
      if (p.position.y < 0.05) {
        p.position.y = 0.05;
        p.velocity.y *= -0.3;
        p.velocity.x *= 0.7;
        p.velocity.z *= 0.7;
      }
      mesh.position.copy(p.position);
      const ratio = p.life / p.maxLife;
      mesh.scale.setScalar(Math.max(0.01, p.size * (0.4 + ratio)));
      (mesh.material as THREE.MeshBasicMaterial).opacity = Math.min(1, ratio * 1.3);
    }
  }

  dispose(): void {
    for (const mesh of this.meshes) {
      mesh.geometry.dispose();
      (mesh.material as THREE.Material).dispose();
    }
  }
}
