import * as THREE from 'three';
import { ARENA_HEIGHT, ARENA_WIDTH } from '../sim/arena-map.ts';

export class DeployPreview {
  readonly group = new THREE.Group();
  private readonly ring: THREE.Mesh;
  private readonly rangeRing: THREE.Mesh;
  private readonly ringMat: THREE.MeshBasicMaterial;
  private readonly rangeMat: THREE.MeshBasicMaterial;

  constructor() {
    this.ringMat = new THREE.MeshBasicMaterial({
      color: 0x22c55e,
      transparent: true,
      opacity: 0.75,
      side: THREE.DoubleSide,
    });
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.45, 0.72, 24), this.ringMat);
    this.ring.rotation.x = -Math.PI * 0.5;
    this.ring.position.y = 0.14;

    this.rangeMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
    });
    this.rangeRing = new THREE.Mesh(new THREE.CircleGeometry(3.0, 28), this.rangeMat);
    this.rangeRing.rotation.x = -Math.PI * 0.5;
    this.rangeRing.position.y = 0.09;

    this.group.add(this.rangeRing, this.ring);
    this.group.visible = false;
  }

  update(simX: number, simY: number, range: number, valid: boolean): void {
    this.group.visible = true;
    this.group.position.set(simX - ARENA_WIDTH * 0.5, 0, ARENA_HEIGHT * 0.5 - simY);
    this.rangeRing.scale.setScalar(Math.max(0.5, range / 3.0));
    this.ringMat.color.setHex(valid ? 0x4ade80 : 0xef4444);
    this.rangeMat.color.setHex(valid ? 0x38bdf8 : 0xef4444);
  }

  hide(): void {
    this.group.visible = false;
  }
}
