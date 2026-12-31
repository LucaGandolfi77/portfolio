import * as THREE from 'three';
import { ARENA_HEIGHT, ARENA_WIDTH, RIVER_Y_CENTER } from '../sim/arena-map.ts';
import type { SimVfxEvent, SimZoneEffect } from '../sim/types.ts';
import type { AssetLibrary } from './asset-library.ts';
import { disposeOwnedGeometry, markShared } from './dispose.ts';

function toWorldX(simX: number): number {
  return simX - ARENA_WIDTH * 0.5;
}

function toWorldZ(simY: number): number {
  return ARENA_HEIGHT * 0.5 - simY;
}

interface ActiveVfxItem {
  mesh: THREE.Object3D;
  ttl: number;
  maxTtl: number;
  onUpdate?: (item: ActiveVfxItem, dt: number, progress: number) => void;
}

export interface VfxAudioHooks {
  onHeatRay?: () => void;
  onTesla?: () => void;
  onCannon?: () => void;
  onExplosion?: () => void;
  onBridgeCollapse?: () => void;
  onThunderChild?: () => void;
}

export class VfxSystem {
  readonly group = new THREE.Group();
  private activeMeshes: ActiveVfxItem[] = [];
  private seenVfxIds = new Set<number>();
  private zoneRingMap = new Map<number, THREE.Mesh>();
  private shakeAccumulator = 0;
  private assetLib?: AssetLibrary;
  audioHooks: VfxAudioHooks = {};

  private readonly sphereGeoLow = markShared(new THREE.SphereGeometry(1, 8, 6));
  private readonly boxGeoUnit = markShared(new THREE.BoxGeometry(1, 1, 1));

  setAssetLibrary(lib: AssetLibrary): void {
    this.assetLib = lib;
  }

  consumeShakeImpulse(): number {
    const val = this.shakeAccumulator;
    this.shakeAccumulator = 0;
    return val;
  }

  private discard(mesh: THREE.Object3D): void {
    this.group.remove(mesh);
    disposeOwnedGeometry(mesh);
  }

  clear(): void {
    for (const item of this.activeMeshes) {
      this.discard(item.mesh);
    }
    this.activeMeshes = [];
    for (const ring of this.zoneRingMap.values()) {
      this.discard(ring);
    }
    this.zoneRingMap.clear();
    this.seenVfxIds.clear();
    this.shakeAccumulator = 0;
  }

  sync(events: readonly SimVfxEvent[], zones: readonly SimZoneEffect[], dt: number): void {
    for (const ev of events) {
      if (this.seenVfxIds.has(ev.uid)) continue;
      this.seenVfxIds.add(ev.uid);
      this.spawnEventMesh(ev);
    }

    // Maintain ground rings & particles for active zones
    const liveZoneIds = new Set<number>();
    for (const z of zones) {
      liveZoneIds.add(z.uid);
      const wx = toWorldX(z.x);
      const wz = toWorldZ(z.y);

      let ring = this.zoneRingMap.get(z.uid);
      if (!ring) {
        const col = z.kind === 'black_smoke' ? 0x6b21a8 : z.kind === 'orbital_pulse' ? 0xf97316 : 0xef4444;
        ring = new THREE.Mesh(
          new THREE.RingGeometry(Math.max(0.2, z.radius - 0.14), z.radius, 32),
          new THREE.MeshBasicMaterial({
            color: col,
            transparent: true,
            opacity: 0.65,
            side: THREE.DoubleSide,
          }),
        );
        ring.rotation.x = -Math.PI * 0.5;
        ring.position.set(wx, 0.1, wz);
        this.group.add(ring);
        this.zoneRingMap.set(z.uid, ring);
      }

      if (z.kind === 'black_smoke' && Math.random() < Math.min(0.65, dt * 16)) {
        const mat = new THREE.MeshStandardMaterial({
          color: 0x1e1824,
          emissive: 0x2e1065,
          emissiveIntensity: 0.35,
          roughness: 0.95,
          transparent: true,
          opacity: 0.65,
        });
        const puff = new THREE.Mesh(this.sphereGeoLow, mat);
        const startScale = z.radius * (0.22 + Math.random() * 0.22);
        puff.scale.setScalar(startScale);
        const ang = Math.random() * Math.PI * 2;
        const rad = Math.random() * z.radius * 0.72;
        puff.position.set(wx + Math.cos(ang) * rad, 0.35 + Math.random() * 0.35, wz + Math.sin(ang) * rad);
        this.group.add(puff);
        this.activeMeshes.push({
          mesh: puff,
          ttl: 0.9,
          maxTtl: 0.9,
          onUpdate: (item, stepDt, p) => {
            item.mesh.position.y += stepDt * 0.9;
            item.mesh.scale.setScalar(startScale * (1 + p * 0.75));
            mat.opacity = (1 - p) * 0.62;
          },
        });
      } else if (z.kind === 'orbital_pulse' && Math.random() < Math.min(0.8, dt * 18)) {
        const beamMat = new THREE.MeshBasicMaterial({
          color: 0xfb923c,
          transparent: true,
          opacity: 0.85,
          blending: THREE.AdditiveBlending,
        });
        const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.18, z.radius * 0.48, 12, 10, 1, true), beamMat);
        beam.position.set(
          wx + (Math.random() - 0.5) * z.radius * 0.4,
          6.0,
          wz + (Math.random() - 0.5) * z.radius * 0.4,
        );
        this.group.add(beam);
        this.activeMeshes.push({
          mesh: beam,
          ttl: 0.28,
          maxTtl: 0.28,
          onUpdate: (_item, _stepDt, p) => {
            beamMat.opacity = (1 - p) * 0.75;
          },
        });
      } else if (z.kind === 'meteor_pod' && Math.random() < Math.min(0.45, dt * 10)) {
        this.spawnSmokePuff(wx, 0.4, wz, 0x7c2d12, 0.35);
      }
    }

    for (const [zid, ring] of this.zoneRingMap.entries()) {
      if (!liveZoneIds.has(zid)) {
        this.discard(ring);
        this.zoneRingMap.delete(zid);
      }
    }

    for (let i = this.activeMeshes.length - 1; i >= 0; i--) {
      const item = this.activeMeshes[i];
      item.ttl -= dt;
      if (item.ttl <= 0) {
        this.discard(item.mesh);
        this.activeMeshes.splice(i, 1);
      } else {
        const progress = 1 - item.ttl / item.maxTtl;
        if (item.onUpdate) {
          item.onUpdate(item, dt, progress);
        } else if (item.mesh instanceof THREE.Mesh && item.mesh.material instanceof THREE.Material) {
          item.mesh.material.opacity = Math.max(0.05, 1 - progress);
        }
      }
    }

    if (this.seenVfxIds.size > 600) {
      this.seenVfxIds.clear();
    }
  }

  spawnSmokePuff(worldX: number, worldY: number, worldZ: number, colorHex = 0x292524, scale = 0.26): void {
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.55,
    });
    const puff = new THREE.Mesh(this.sphereGeoLow, mat);
    puff.position.set(worldX + (Math.random() - 0.5) * 0.3, worldY, worldZ + (Math.random() - 0.5) * 0.3);
    puff.scale.setScalar(scale);
    this.group.add(puff);
    this.activeMeshes.push({
      mesh: puff,
      ttl: 0.85,
      maxTtl: 0.85,
      onUpdate: (item, stepDt, p) => {
        item.mesh.position.y += stepDt * 1.15;
        item.mesh.scale.setScalar(scale * (1 + p * 1.4));
        mat.opacity = (1 - p) * 0.5;
      },
    });
  }

  spawnWaterSplash(worldX: number, worldZ: number): void {
    const mat = new THREE.MeshBasicMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.18, 0.34, 16), mat);
    ring.rotation.x = -Math.PI * 0.5;
    ring.position.set(worldX, 0.08, worldZ);
    this.group.add(ring);
    this.activeMeshes.push({
      mesh: ring,
      ttl: 0.55,
      maxTtl: 0.55,
      onUpdate: (item, _stepDt, p) => {
        item.mesh.scale.setScalar(1 + p * 2.2);
        mat.opacity = (1 - p) * 0.65;
      },
    });
  }

  spawnDeathBurst(worldX: number, worldZ: number, isBig: boolean, isMartian: boolean): void {
    const burstCount = isBig ? 12 : 5;
    const primaryColor = isMartian ? 0xf97316 : 0xfde047;
    const debrisColor = isMartian ? 0x7c2d12 : 0x57534e;

    // Expanding fiery flash
    const flashMat = new THREE.MeshBasicMaterial({
      color: primaryColor,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
    });
    const flash = new THREE.Mesh(this.sphereGeoLow, flashMat);
    const baseRad = isBig ? 0.95 : 0.42;
    flash.position.set(worldX, isBig ? 0.8 : 0.45, worldZ);
    flash.scale.setScalar(baseRad);
    this.group.add(flash);
    this.activeMeshes.push({
      mesh: flash,
      ttl: isBig ? 0.55 : 0.3,
      maxTtl: isBig ? 0.55 : 0.3,
      onUpdate: (item, _stepDt, p) => {
        item.mesh.scale.setScalar(baseRad * (1 + p * 1.9));
        flashMat.opacity = (1 - p) * 0.88;
      },
    });

    // Flying shrapnel debris
    for (let i = 0; i < burstCount; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: i % 2 === 0 ? debrisColor : primaryColor,
        roughness: 0.5,
        metalness: 0.6,
        transparent: true,
        opacity: 1,
      });
      const chunk = new THREE.Mesh(this.boxGeoUnit, mat);
      const sz = isBig ? 0.18 + Math.random() * 0.16 : 0.09 + Math.random() * 0.08;
      chunk.scale.setScalar(sz);
      chunk.position.set(worldX, 0.5, worldZ);
      const ang = Math.random() * Math.PI * 2;
      const spd = (isBig ? 3.5 : 2.1) + Math.random() * 2.5;
      const vx = Math.cos(ang) * spd;
      const vz = Math.sin(ang) * spd;
      let vy = (isBig ? 5.2 : 3.2) + Math.random() * 2.4;
      this.group.add(chunk);
      this.activeMeshes.push({
        mesh: chunk,
        ttl: isBig ? 0.95 : 0.55,
        maxTtl: isBig ? 0.95 : 0.55,
        onUpdate: (item, stepDt, p) => {
          vy -= 12.5 * stepDt;
          item.mesh.position.x += vx * stepDt;
          item.mesh.position.y = Math.max(0.06, item.mesh.position.y + vy * stepDt);
          item.mesh.position.z += vz * stepDt;
          item.mesh.rotation.x += stepDt * 7;
          item.mesh.rotation.y += stepDt * 5;
          mat.opacity = 1 - p * p;
        },
      });
    }

    if (isBig) {
      this.shakeAccumulator = Math.min(1.0, this.shakeAccumulator + 0.55);
      this.audioHooks.onExplosion?.();
    }
  }

  private spawnImpactRing(wx: number, wz: number, maxRadius: number, colorHex: number, duration = 0.45): void {
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.55, 22), mat);
    ring.rotation.x = -Math.PI * 0.5;
    ring.position.set(wx, 0.12, wz);
    this.group.add(ring);
    this.activeMeshes.push({
      mesh: ring,
      ttl: duration,
      maxTtl: duration,
      onUpdate: (item, _stepDt, p) => {
        item.mesh.scale.setScalar(0.5 + p * (maxRadius * 1.8));
        mat.opacity = (1 - p) * 0.85;
      },
    });
  }

  private spawnEventMesh(ev: SimVfxEvent): void {
    const x1 = toWorldX(ev.x1);
    const z1 = toWorldZ(ev.y1);
    const x2 = toWorldX(ev.x2);
    const z2 = toWorldZ(ev.y2);

    if (ev.kind === 'heat_ray') {
      this.audioHooks.onHeatRay?.();
      const start = new THREE.Vector3(x1, 1.75, z1);
      const end = new THREE.Vector3(x2, 0.35, z2);
      const dist = Math.max(0.25, start.distanceTo(end));
      const dir = end.clone().sub(start).normalize();
      const mid = start.clone().lerp(end, 0.5);
      const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);

      const beamGroup = new THREE.Group();
      const outerMat = new THREE.MeshBasicMaterial({
        color: 0xff4d1a,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
      });
      const outer = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.22, dist, 8), outerMat);
      outer.position.copy(mid);
      outer.quaternion.copy(quat);

      const coreMat = new THREE.MeshBasicMaterial({
        color: 0xfff3b0,
        transparent: true,
        opacity: 0.96,
        blending: THREE.AdditiveBlending,
      });
      const core = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.08, dist, 6), coreMat);
      core.position.copy(mid);
      core.quaternion.copy(quat);

      const impactFlare = new THREE.Mesh(this.sphereGeoLow, coreMat);
      impactFlare.position.copy(end);
      impactFlare.scale.setScalar(0.32);

      beamGroup.add(outer, core, impactFlare);
      this.group.add(beamGroup);
      this.activeMeshes.push({
        mesh: beamGroup,
        ttl: 0.34,
        maxTtl: 0.34,
        onUpdate: (_item, _stepDt, p) => {
          outerMat.opacity = (1 - p) * 0.72;
          coreMat.opacity = (1 - p) * 0.96;
          impactFlare.scale.setScalar(0.32 * (1 + p * 1.1));
        },
      });
      this.spawnImpactRing(x2, z2, 0.85, 0xff6b2b, 0.38);
    } else if (ev.kind === 'tesla') {
      this.audioHooks.onTesla?.();
      const start = new THREE.Vector3(x1, 1.5, z1);
      const end = new THREE.Vector3(x2, 0.65, z2);
      const pts: THREE.Vector3[] = [start];
      const segs = 5;
      for (let i = 1; i < segs; i++) {
        const t = i / segs;
        const p = start.clone().lerp(end, t);
        p.x += (Math.random() - 0.5) * 0.55;
        p.y += (Math.random() - 0.5) * 0.45 + 0.15;
        p.z += (Math.random() - 0.5) * 0.55;
        pts.push(p);
      }
      pts.push(end);

      const lineMat = new THREE.LineBasicMaterial({
        color: 0x67e8f9,
        transparent: true,
        opacity: 1.0,
      });
      const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), lineMat);
      this.group.add(line);
      this.activeMeshes.push({
        mesh: line,
        ttl: 0.24,
        maxTtl: 0.24,
        onUpdate: (_item, _stepDt, p) => {
          lineMat.opacity = 1 - p;
        },
      });
      this.spawnImpactRing(x2, z2, 0.55, 0x38bdf8, 0.26);
    } else if (ev.kind === 'cannon') {
      this.audioHooks.onCannon?.();
      const start = new THREE.Vector3(x1, 0.95, z1);
      const end = new THREE.Vector3(x2, 0.25, z2);
      const dist = start.distanceTo(end);
      const arcH = Math.min(3.2, 0.45 + dist * 0.26);
      const isPlayerShot = ev.team === 'player';

      const shellMat = new THREE.MeshBasicMaterial({
        color: isPlayerShot ? 0xfef08a : 0x4ade80,
      });
      const shell = new THREE.Mesh(this.sphereGeoLow, shellMat);
      shell.scale.setScalar(dist > 6 ? 0.18 : 0.11);
      shell.position.copy(start);
      this.group.add(shell);

      const travelTime = Math.min(0.32, Math.max(0.12, dist * 0.032));
      this.activeMeshes.push({
        mesh: shell,
        ttl: travelTime,
        maxTtl: travelTime,
        onUpdate: (item, _stepDt, p) => {
          item.mesh.position.lerpVectors(start, end, p);
          item.mesh.position.y += Math.sin(p * Math.PI) * arcH;
        },
      });
      this.spawnImpactRing(x2, z2, dist > 5.5 ? 1.35 : 0.65, isPlayerShot ? 0xfde047 : 0xf97316, 0.36);
      if (dist > 5.5) {
        this.spawnSmokePuff(x2, 0.35, z2, 0x44403c, 0.32);
      }
    } else if (ev.kind === 'meteor') {
      this.audioHooks.onExplosion?.();
      this.shakeAccumulator = Math.min(1.0, this.shakeAccumulator + 0.65);

      // Blazing Martian cylinder plunging from the heavens
      const podMat = new THREE.MeshStandardMaterial({
        color: 0x7c2d12,
        emissive: 0xf97316,
        emissiveIntensity: 2.2,
        metalness: 0.7,
        roughness: 0.3,
      });
      const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 1.35, 10), podMat);
      const startPos = new THREE.Vector3(x2 + 2.4, 13.5, z2 - 2.4);
      const endPos = new THREE.Vector3(x2, 0.35, z2);
      pod.position.copy(startPos);
      pod.rotation.set(0.35, 0, -0.35);
      this.group.add(pod);
      this.activeMeshes.push({
        mesh: pod,
        ttl: 0.65,
        maxTtl: 0.65,
        onUpdate: (item, _stepDt, p) => {
          const eased = Math.min(1, p * 1.9);
          item.mesh.position.lerpVectors(startPos, endPos, eased);
          if (eased < 1 && Math.random() < 0.7) {
            this.spawnSmokePuff(item.mesh.position.x, item.mesh.position.y, item.mesh.position.z, 0xf97316, 0.28);
          }
        },
      });
      this.spawnImpactRing(x2, z2, 2.4, 0xf97316, 0.85);
      this.spawnDeathBurst(x2, z2, true, true);
    } else if (ev.kind === 'bridge_collapse') {
      this.audioHooks.onBridgeCollapse?.();
      this.shakeAccumulator = Math.min(1.0, this.shakeAccumulator + 0.85);
      this.spawnImpactRing(x2, z2, 2.5, 0xfef08a, 0.8);
      this.spawnDeathBurst(x2, z2, true, false);
      this.spawnWaterSplash(x2 - 0.8, z2);
      this.spawnWaterSplash(x2 + 0.8, z2);
    } else if (ev.kind === 'thunder_child') {
      this.audioHooks.onThunderChild?.();
      this.shakeAccumulator = Math.min(1.0, this.shakeAccumulator + 0.7);
      const shipGroup = new THREE.Group();
      const glbShip = this.assetLib?.clone('HMS_ThunderChild');
      if (glbShip) {
        glbShip.scale.setScalar(1.25);
        // Model faces +Y in Blender -> -Z in Three.js; rotate -PI/2 so prow faces +X (East across Thames)
        glbShip.rotation.y = -Math.PI * 0.5;
        shipGroup.add(glbShip);
      } else {
        const hull = new THREE.Mesh(
          new THREE.BoxGeometry(2.6, 0.65, 1.0),
          new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.8, roughness: 0.3 }),
        );
        hull.position.y = 0.35;
        shipGroup.add(hull);
      }
      const riverZ = toWorldZ(RIVER_Y_CENTER);
      const startX = -ARENA_WIDTH * 0.5 - 1.5;
      const endX = ARENA_WIDTH * 0.5 + 1.5;
      shipGroup.position.set(startX, 0.08, riverZ);
      this.group.add(shipGroup);

      let broadsideAcc = 0;
      this.activeMeshes.push({
        mesh: shipGroup,
        ttl: 1.9,
        maxTtl: 1.9,
        onUpdate: (item, stepDt, p) => {
          item.mesh.position.x = THREE.MathUtils.lerp(startX, endX, p);
          item.mesh.position.y = 0.08 + Math.sin(p * Math.PI * 10) * 0.05;
          broadsideAcc += stepDt;
          if (broadsideAcc >= 0.22) {
            broadsideAcc = 0;
            const sx = item.mesh.position.x;
            this.spawnWaterSplash(sx - 1.2, riverZ);
            this.spawnSmokePuff(sx, 1.5, riverZ, 0x334155, 0.34);
            this.spawnImpactRing(sx, riverZ - 2.6, 1.3, 0xfde047, 0.4);
            this.spawnImpactRing(sx, riverZ + 2.6, 1.3, 0xfde047, 0.4);
          }
        },
      });
    } else if (ev.kind === 'aegis') {
      const domeGroup = new THREE.Group();
      const domeMat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.26,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
      });
      const wireMat = new THREE.MeshBasicMaterial({
        color: 0xfde68a,
        transparent: true,
        opacity: 0.55,
        wireframe: true,
      });
      const dome = new THREE.Mesh(new THREE.SphereGeometry(5.0, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.5), domeMat);
      const wire = new THREE.Mesh(new THREE.SphereGeometry(5.05, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), wireMat);
      domeGroup.add(dome, wire);
      domeGroup.position.set(x1, 0.05, z1);
      this.group.add(domeGroup);
      this.activeMeshes.push({
        mesh: domeGroup,
        ttl: 1.35,
        maxTtl: 1.35,
        onUpdate: (item, stepDt, p) => {
          const s = 0.25 + Math.min(1, p * 2.4) * 0.75;
          item.mesh.scale.setScalar(s);
          item.mesh.rotation.y += stepDt * 0.6;
          domeMat.opacity = (1 - p) * 0.28;
          wireMat.opacity = (1 - p) * 0.58;
        },
      });
    } else if (ev.kind === 'smoke_puff') {
      this.spawnImpactRing(x1, z1, 2.8, 0x7e22ce, 0.6);
    }
  }
}
