import * as THREE from 'three';
import { SoloRingState } from '../types/game';
import { WorldMap } from './WorldMap';

/**
 * Solo Ring Run Grand Tour Course
 * Sequential glowing golden/cyan holographic checkpoint rings winding across
 * every theater's real monuments, mountains, rivers, bridges, and coastlines.
 */
export class SoloRingCourse {
  public readonly group = new THREE.Group();
  public readonly rings: SoloRingState[] = [];
  public activeIndex = 0;

  private readonly activeTorusMat = new THREE.MeshBasicMaterial({
    color: 0xffbe0b,
    transparent: true,
    opacity: 0.96
  });
  private readonly nextTorusMat = new THREE.MeshBasicMaterial({
    color: 0x00e5ff,
    transparent: true,
    opacity: 0.55
  });
  private readonly passedTorusMat = new THREE.MeshBasicMaterial({
    color: 0x39ff88,
    transparent: true,
    opacity: 0.22,
    wireframe: true
  });

  constructor(map: WorldMap) {
    const torusGeom = new THREE.TorusGeometry(62, 3.2, 10, 32);
    const innerGeom = new THREE.RingGeometry(42, 58, 28);
    const beaconGeom = new THREE.CylinderGeometry(8, 22, 1800, 12, 1, true);

    const wps = map.meta.soloWaypoints;
    wps.forEach((wp, idx) => {
      const groundY = Math.max(0, map.getTerrainHeight(wp.x, wp.z));
      const pos = new THREE.Vector3(wp.x, groundY + wp.altAboveGround, wp.z);

      const g = new THREE.Group();
      g.position.copy(pos);

      // Face ring toward the previous waypoint so player approaches it perpendicularly!
      if (idx > 0) {
        const prev = wps[idx - 1];
        g.lookAt(prev.x, pos.y, prev.z);
      } else if (wps.length > 1) {
        const next = wps[1];
        g.lookAt(next.x, pos.y, next.z);
      }

      const torusMesh = new THREE.Mesh(torusGeom, idx === 0 ? this.activeTorusMat : this.nextTorusMat);
      const innerMesh = new THREE.Mesh(
        innerGeom,
        new THREE.MeshBasicMaterial({
          color: 0xffbe0b,
          transparent: true,
          opacity: 0.22,
          side: THREE.DoubleSide,
          depthWrite: false
        })
      );
      const beaconMesh = new THREE.Mesh(
        beaconGeom,
        new THREE.MeshBasicMaterial({
          color: 0xffbe0b,
          transparent: true,
          opacity: 0.14,
          side: THREE.DoubleSide,
          depthWrite: false
        })
      );
      beaconMesh.position.y = 400;

      g.add(torusMesh, innerMesh, beaconMesh);
      this.group.add(g);

      this.rings.push({
        index: idx,
        label: wp.label,
        position: pos,
        radius: 76, // Generous joyful fly-through hitbox!
        passed: false,
        group: g,
        torusMesh,
        innerMesh,
        beaconMesh
      });
    });

    this.refreshVisualStates();
  }

  public getActiveRing(): SoloRingState | null {
    return this.rings[this.activeIndex] ?? null;
  }

  private refreshVisualStates(): void {
    for (let i = 0; i < this.rings.length; i++) {
      const r = this.rings[i];
      if (r.passed) {
        r.torusMesh.material = this.passedTorusMat;
        r.innerMesh.visible = false;
        r.beaconMesh.visible = false;
        r.group.visible = true;
      } else if (i === this.activeIndex) {
        r.torusMesh.material = this.activeTorusMat;
        r.innerMesh.visible = true;
        r.beaconMesh.visible = true;
        r.group.visible = true;
      } else if (i === this.activeIndex + 1 || i === this.activeIndex + 2) {
        r.torusMesh.material = this.nextTorusMat;
        r.innerMesh.visible = false;
        r.beaconMesh.visible = false;
        r.group.visible = true;
      } else {
        // Hide distant future rings until nearby to keep sightlines clean
        r.group.visible = false;
      }
    }
  }

  public update(elapsed: number): void {
    const active = this.getActiveRing();
    if (!active) return;
    active.torusMesh.rotation.z = elapsed * 0.9;
    const pulse = 1 + Math.sin(elapsed * 4.0) * 0.06;
    active.torusMesh.scale.setScalar(pulse);
    active.innerMesh.scale.setScalar(pulse);
  }

  /** Checks if player flew through the current active checkpoint ring */
  public checkPass(playerPos: THREE.Vector3): { passedRing: SoloRingState | null; finishedCourse: boolean } {
    const active = this.getActiveRing();
    if (!active) return { passedRing: null, finishedCourse: true };

    if (playerPos.distanceToSquared(active.position) <= active.radius * active.radius) {
      active.passed = true;
      const passedRing = active;
      this.activeIndex += 1;
      this.refreshVisualStates();
      return {
        passedRing,
        finishedCourse: this.activeIndex >= this.rings.length
      };
    }

    return { passedRing: null, finishedCourse: false };
  }
}
