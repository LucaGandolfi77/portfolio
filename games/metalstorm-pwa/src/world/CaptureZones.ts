import * as THREE from 'three';
import { Fighter } from '../aircraft/Fighter';
import { CaptureZoneState } from '../types/game';
import { WorldMap } from './WorldMap';

/**
 * Air Superiority Mode Capture Zones (A / B / C)
 * Giant holographic airspace cylinders over iconic map regions.
 */
export class CaptureZones {
  public readonly group = new THREE.Group();
  public readonly zones: CaptureZoneState[] = [];

  constructor(map: WorldMap) {
    const ringGeom = new THREE.TorusGeometry(135, 3.2, 8, 36);
    ringGeom.rotateX(Math.PI / 2);
    const pillarGeom = new THREE.CylinderGeometry(135, 135, 290, 24, 1, true);

    for (const spec of map.meta.captureZoneSpecs) {
      const groundY = Math.max(0, map.getTerrainHeight(spec.x, spec.z));
      const pos = new THREE.Vector3(spec.x, groundY + spec.altAboveGround, spec.z);

      const zGroup = new THREE.Group();
      zGroup.position.copy(pos);

      const ringMat = new THREE.MeshBasicMaterial({
        color: 0xe2e8f0,
        transparent: true,
        opacity: 0.85
      });
      const pillarMat = new THREE.MeshBasicMaterial({
        color: 0xe2e8f0,
        transparent: true,
        opacity: 0.12,
        side: THREE.DoubleSide,
        depthWrite: false
      });

      const ringMesh = new THREE.Mesh(ringGeom, ringMat);
      const pillarMesh = new THREE.Mesh(pillarGeom, pillarMat);
      zGroup.add(ringMesh, pillarMesh);
      this.group.add(zGroup);

      this.zones.push({
        id: spec.id,
        label: spec.label,
        position: pos,
        radius: 150,
        control: 0,
        owner: 'neutral',
        group: zGroup,
        ringMesh,
        pillarMesh
      });
    }
  }

  public update(
    dt: number,
    elapsed: number,
    fighters: Fighter[]
  ): { blueTick: number; redTick: number } {
    let blueTick = 0;
    let redTick = 0;

    for (let i = 0; i < this.zones.length; i++) {
      const z = this.zones[i];
      z.ringMesh.rotation.y = elapsed * 0.35;

      let blueIn = 0;
      let redIn = 0;
      const rSq = z.radius * z.radius;
      for (let j = 0; j < fighters.length; j++) {
        const f = fighters[j];
        if (!f.alive) continue;
        const dx = f.position.x - z.position.x;
        const dz = f.position.z - z.position.z;
        const dy = Math.abs(f.position.y - z.position.y);
        if (dx * dx + dz * dz <= rSq && dy < 175) {
          if (f.team === 'blue') blueIn++;
          else redIn++;
        }
      }

      if (blueIn !== redIn) {
        const delta = THREE.MathUtils.clamp(blueIn - redIn, -3, 3) * 0.14 * dt;
        z.control = THREE.MathUtils.clamp(z.control + delta, -1, 1);
      }

      if (z.control >= 0.85) z.owner = 'blue';
      else if (z.control <= -0.85) z.owner = 'red';
      else if (Math.abs(z.control) < 0.25) z.owner = 'neutral';

      const colorHex = z.owner === 'blue' ? 0x00e5ff : z.owner === 'red' ? 0xff3b5c : 0xe2e8f0;
      (z.ringMesh.material as THREE.MeshBasicMaterial).color.setHex(colorHex);
      (z.pillarMesh.material as THREE.MeshBasicMaterial).color.setHex(colorHex);

      if (z.owner === 'blue') blueTick += dt * 11;
      if (z.owner === 'red') redTick += dt * 11;
    }

    return { blueTick, redTick };
  }
}
