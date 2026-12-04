import * as THREE from 'three';
import { ARENA_HEIGHT, ARENA_WIDTH } from '../sim/arena-map.ts';
import type { SimVfxEvent, SimZoneEffect } from '../sim/types.ts';

function toWorldX(simX: number): number {
  return simX - ARENA_WIDTH * 0.5;
}

function toWorldZ(simY: number): number {
  return ARENA_HEIGHT * 0.5 - simY;
}

export class VfxSystem {
  readonly group = new THREE.Group();
  private activeMeshes: { mesh: THREE.Object3D; ttl: number; maxTtl: number }[] = [];
  private seenVfxIds = new Set<number>();

  private readonly heatRayMat = new THREE.MeshBasicMaterial({
    color: 0xff6b2b,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
  });

  private readonly teslaMat = new THREE.LineBasicMaterial({
    color: 0x67e8f9,
    transparent: true,
    opacity: 0.95,
  });

  private readonly smokeMat = new THREE.MeshBasicMaterial({
    color: 0x1c1917,
    transparent: true,
    opacity: 0.52,
  });

  sync(events: readonly SimVfxEvent[], zones: readonly SimZoneEffect[], dt: number): void {
    for (const ev of events) {
      if (this.seenVfxIds.has(ev.uid)) continue;
      this.seenVfxIds.add(ev.uid);
      this.spawnEventMesh(ev);
    }

    // Also render active zones (Black Smoke / Orbital Pulse)
    for (const z of zones) {
      if (z.kind === 'black_smoke' && Math.random() < 0.22) {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(z.radius * 0.45, 7, 6), this.smokeMat.clone());
        puff.position.set(
          toWorldX(z.x) + (Math.random() - 0.5) * z.radius,
          0.5 + Math.random() * 0.6,
          toWorldZ(z.y) + (Math.random() - 0.5) * z.radius,
        );
        this.group.add(puff);
        this.activeMeshes.push({ mesh: puff, ttl: 0.7, maxTtl: 0.7 });
      }
    }

    for (let i = this.activeMeshes.length - 1; i >= 0; i--) {
      const item = this.activeMeshes[i];
      item.ttl -= dt;
      if (item.ttl <= 0) {
        this.group.remove(item.mesh);
        this.activeMeshes.splice(i, 1);
      } else if (item.mesh instanceof THREE.Mesh && item.mesh.material instanceof THREE.Material) {
        item.mesh.material.opacity = Math.max(0.05, item.ttl / item.maxTtl);
      }
    }

    if (this.seenVfxIds.size > 400) {
      this.seenVfxIds.clear();
    }
  }

  private spawnEventMesh(ev: SimVfxEvent): void {
    const x1 = toWorldX(ev.x1);
    const z1 = toWorldZ(ev.y1);
    const x2 = toWorldX(ev.x2);
    const z2 = toWorldZ(ev.y2);

    if (ev.kind === 'heat_ray') {
      const start = new THREE.Vector3(x1, 1.5, z1);
      const end = new THREE.Vector3(x2, 0.3, z2);
      const dist = start.distanceTo(end);
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.14, Math.max(0.2, dist), 6), this.heatRayMat.clone());
      beam.position.copy(start).lerp(end, 0.5);
      beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), end.clone().sub(start).normalize());
      this.group.add(beam);
      this.activeMeshes.push({ mesh: beam, ttl: 0.28, maxTtl: 0.28 });
    } else if (ev.kind === 'tesla') {
      const pts = [
        new THREE.Vector3(x1, 1.2, z1),
        new THREE.Vector3((x1 + x2) * 0.5 + (Math.random() - 0.5) * 0.5, 1.5, (z1 + z2) * 0.5 + (Math.random() - 0.5) * 0.5),
        new THREE.Vector3(x2, 0.6, z2),
      ];
      const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), this.teslaMat);
      this.group.add(line);
      this.activeMeshes.push({ mesh: line, ttl: 0.2, maxTtl: 0.2 });
    } else if (ev.kind === 'cannon' || ev.kind === 'meteor' || ev.kind === 'bridge_collapse') {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.25, ev.kind === 'bridge_collapse' ? 1.8 : 0.95, 16),
        new THREE.MeshBasicMaterial({
          color: ev.kind === 'meteor' ? 0xf97316 : 0xfef08a,
          transparent: true,
          opacity: 0.85,
          side: THREE.DoubleSide,
        }),
      );
      ring.rotation.x = -Math.PI * 0.5;
      ring.position.set(x2, 0.12, z2);
      this.group.add(ring);
      this.activeMeshes.push({ mesh: ring, ttl: 0.45, maxTtl: 0.45 });
    } else if (ev.kind === 'thunder_child') {
      const hull = new THREE.Mesh(
        new THREE.BoxGeometry(2.2, 0.6, 0.9),
        new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.8, roughness: 0.3 }),
      );
      hull.position.set(0, 0.35, 0);
      this.group.add(hull);
      this.activeMeshes.push({ mesh: hull, ttl: 1.2, maxTtl: 1.2 });
    } else if (ev.kind === 'aegis') {
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(4.5, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.5),
        new THREE.MeshBasicMaterial({
          color: 0x38bdf8,
          transparent: true,
          opacity: 0.35,
          wireframe: true,
        }),
      );
      dome.position.set(x1, 0.05, z1);
      this.group.add(dome);
      this.activeMeshes.push({ mesh: dome, ttl: 0.9, maxTtl: 0.9 });
    }
  }
}
