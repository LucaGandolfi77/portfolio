import * as THREE from 'three';
import { RepairRingState } from '../types/game';
import { WorldMap } from './WorldMap';

/**
 * Floating Holographic Repair & Rearm Rings placed at map-specific tactical lanes.
 */
export class RepairRings {
  public readonly group = new THREE.Group();
  public readonly rings: RepairRingState[] = [];

  private readonly activeMat: THREE.MeshBasicMaterial;
  private readonly cooldownMat: THREE.MeshBasicMaterial;
  private readonly innerHoloMat: THREE.MeshBasicMaterial;

  constructor(map: WorldMap) {
    this.activeMat = new THREE.MeshBasicMaterial({
      color: 0x39ff88,
      transparent: true,
      opacity: 0.92
    });
    this.cooldownMat = new THREE.MeshBasicMaterial({
      color: 0xffa62b,
      transparent: true,
      opacity: 0.32,
      wireframe: true
    });
    this.innerHoloMat = new THREE.MeshBasicMaterial({
      color: 0x00f5d4,
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false
    });

    const outerGeom = new THREE.TorusGeometry(28, 1.5, 8, 28);
    const innerGeom = new THREE.RingGeometry(16, 26.5, 24);
    const arcGeom = new THREE.TorusGeometry(32, 0.75, 6, 24);

    map.meta.repairRingSpecs.forEach((loc, idx) => {
      const groundY = Math.max(0, map.getTerrainHeight(loc.x, loc.z));
      const pos = new THREE.Vector3(loc.x, groundY + loc.altAboveGround, loc.z);

      const ringGroup = new THREE.Group();
      ringGroup.position.copy(pos);
      ringGroup.rotation.y = loc.yaw;

      const outerRing = new THREE.Mesh(outerGeom, this.activeMat);
      const innerRing = new THREE.Mesh(innerGeom, this.innerHoloMat);
      const cooldownArc = new THREE.Mesh(
        arcGeom,
        new THREE.MeshBasicMaterial({
          color: 0x39ff88,
          transparent: true,
          opacity: 0.55
        })
      );

      ringGroup.add(outerRing, innerRing, cooldownArc);
      this.group.add(ringGroup);

      this.rings.push({
        id: idx,
        position: pos,
        radius: 33,
        cooldown: 0,
        maxCooldown: 22,
        active: true,
        group: ringGroup,
        outerRing,
        innerRing,
        cooldownArc
      });
    });
  }

  public update(dt: number, elapsed: number): void {
    for (let i = 0; i < this.rings.length; i++) {
      const ring = this.rings[i];

      if (!ring.active) {
        ring.cooldown -= dt;
        if (ring.cooldown <= 0) {
          ring.cooldown = 0;
          ring.active = true;
          ring.outerRing.material = this.activeMat;
          ring.innerRing.visible = true;
          (ring.cooldownArc.material as THREE.MeshBasicMaterial).color.setHex(0x39ff88);
        } else {
          const progress = 1 - ring.cooldown / ring.maxCooldown;
          ring.cooldownArc.scale.setScalar(0.45 + progress * 0.55);
        }
      } else {
        ring.outerRing.rotation.z = elapsed * 0.65;
        ring.cooldownArc.rotation.z = -elapsed * 0.9;
        const pulse = 1 + Math.sin(elapsed * 3.5 + i) * 0.04;
        ring.cooldownArc.scale.setScalar(pulse);
      }

      ring.group.position.y = ring.position.y + Math.sin(elapsed * 1.4 + i * 2.1) * 2.2;
    }
  }

  public tryConsume(aircraftPos: THREE.Vector3): RepairRingState | null {
    for (let i = 0; i < this.rings.length; i++) {
      const ring = this.rings[i];
      if (!ring.active) continue;
      if (aircraftPos.distanceToSquared(ring.position) <= ring.radius * ring.radius) {
        ring.active = false;
        ring.cooldown = ring.maxCooldown;
        ring.outerRing.material = this.cooldownMat;
        ring.innerRing.visible = false;
        (ring.cooldownArc.material as THREE.MeshBasicMaterial).color.setHex(0xffa62b);
        return ring;
      }
    }
    return null;
  }
}
