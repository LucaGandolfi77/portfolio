import * as THREE from 'three';
import { ASPECTS } from '../data/aspects';
import type { AspectId } from '../data/types';
import type { StageSource } from '../renderer/stages';

export interface PlayerProjectile {
  mesh: THREE.Mesh;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  radius: number;
  life: number;
  damage: number;
  aspect: AspectId;
  infused: boolean;
  boosted: boolean;
  pierce: number;
  hit: Set<number>;
  owner: 0 | 1;
  sourcesHit: Set<AspectId>;
}

export interface EnemyProjectile {
  mesh: THREE.Mesh;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  radius: number;
  life: number;
  damage: number;
  color: number;
}

export interface PlayerShotOptions {
  damage: number;
  aspect: AspectId;
  speed: number;
  pierce?: number;
  radius?: number;
  owner: 0 | 1;
  life?: number;
}

/** Proiettili di luce (eroi) e d'ombra (demoni), con infusione nelle sorgenti. */
export class ProjectileSystem {
  readonly group = new THREE.Group();
  readonly player: PlayerProjectile[] = [];
  readonly enemy: EnemyProjectile[] = [];
  private readonly geometry = new THREE.SphereGeometry(1, 8, 6);

  spawnPlayer(origin: THREE.Vector3, dirX: number, dirZ: number, options: PlayerShotOptions): PlayerProjectile {
    const len = Math.hypot(dirX, dirZ) || 1;
    const dx = dirX / len;
    const dz = dirZ / len;
    const radius = options.radius ?? 0.16;
    const color = ASPECTS[options.aspect].color;
    const material = new THREE.MeshBasicMaterial({ color, toneMapped: false });
    const mesh = new THREE.Mesh(this.geometry, material);
    mesh.scale.set(radius, radius, radius * 1.25);
    const pos = origin.clone();
    pos.y = 1.25;
    mesh.position.copy(pos);
    mesh.rotation.y = Math.atan2(dx, dz);
    this.group.add(mesh);
    const projectile: PlayerProjectile = {
      mesh,
      pos,
      vel: new THREE.Vector3(dx * options.speed, 0, dz * options.speed),
      radius,
      life: options.life ?? 1.5,
      damage: options.damage,
      aspect: options.aspect,
      infused: false,
      boosted: false,
      pierce: options.pierce ?? 0,
      hit: new Set(),
      owner: options.owner,
      sourcesHit: new Set(),
    };
    this.player.push(projectile);
    return projectile;
  }

  spawnEnemy(origin: THREE.Vector3, dirX: number, dirZ: number, damage: number, speed: number, color: number, radius = 0.3): EnemyProjectile {
    const len = Math.hypot(dirX, dirZ) || 1;
    const material = new THREE.MeshBasicMaterial({ color, toneMapped: false });
    const mesh = new THREE.Mesh(this.geometry, material);
    mesh.scale.setScalar(radius);
    const pos = origin.clone();
    pos.y = 1.15;
    mesh.position.copy(pos);
    this.group.add(mesh);
    const projectile: EnemyProjectile = {
      mesh,
      pos,
      vel: new THREE.Vector3((dirX / len) * speed, 0, (dirZ / len) * speed),
      radius,
      life: 4.2,
      damage,
      color,
    };
    this.enemy.push(projectile);
    return projectile;
  }

  update(
    dt: number,
    sources: StageSource[],
    onInfuse?: (projectile: PlayerProjectile, aspect: AspectId) => void,
  ): void {
    for (let i = this.player.length - 1; i >= 0; i -= 1) {
      const p = this.player[i];
      p.life -= dt;
      p.pos.addScaledVector(p.vel, dt);
      p.mesh.position.copy(p.pos);
      if (p.life <= 0 || Math.hypot(p.pos.x, p.pos.z) > 12.2) {
        this.removePlayerAt(i);
        continue;
      }
      for (const source of sources) {
        if (p.sourcesHit.has(source.aspect)) continue;
        const dist = Math.hypot(p.pos.x - source.position.x, p.pos.z - source.position.z);
        if (dist > source.radius) continue;
        p.sourcesHit.add(source.aspect);
        const changed = p.aspect !== source.aspect;
        p.aspect = source.aspect;
        p.infused = true;
        if (!p.boosted) {
          p.boosted = true;
          p.damage *= 1.2;
        }
        (p.mesh.material as THREE.MeshBasicMaterial).color.setHex(ASPECTS[source.aspect].color);
        p.mesh.scale.set(p.radius * 1.25, p.radius * 1.25, p.radius * 1.25);
        if (changed) onInfuse?.(p, source.aspect);
      }
    }
    for (let i = this.enemy.length - 1; i >= 0; i -= 1) {
      const p = this.enemy[i];
      p.life -= dt;
      p.pos.addScaledVector(p.vel, dt);
      p.mesh.position.copy(p.pos);
      if (p.life <= 0 || Math.hypot(p.pos.x, p.pos.z) > 13.5) {
        this.removeEnemyAt(i);
      }
    }
  }

  removePlayerAt(index: number): void {
    const p = this.player[index];
    if (!p) return;
    this.group.remove(p.mesh);
    (p.mesh.material as THREE.Material).dispose();
    this.player.splice(index, 1);
  }

  removeEnemyAt(index: number): void {
    const p = this.enemy[index];
    if (!p) return;
    this.group.remove(p.mesh);
    (p.mesh.material as THREE.Material).dispose();
    this.enemy.splice(index, 1);
  }

  removePlayer(projectile: PlayerProjectile): void {
    const index = this.player.indexOf(projectile);
    if (index >= 0) this.removePlayerAt(index);
  }

  removeEnemy(projectile: EnemyProjectile): void {
    const index = this.enemy.indexOf(projectile);
    if (index >= 0) this.removeEnemyAt(index);
  }

  clear(): void {
    for (let i = this.player.length - 1; i >= 0; i -= 1) this.removePlayerAt(i);
    for (let i = this.enemy.length - 1; i >= 0; i -= 1) this.removeEnemyAt(i);
  }

  dispose(): void {
    this.clear();
    this.geometry.dispose();
  }
}
