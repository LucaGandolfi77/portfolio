import * as THREE from 'three';
import { ARENA_HEIGHT, ARENA_WIDTH, RIVER_Y_MIN } from '../sim/arena-map.ts';

export interface DeployZoneInfo {
  globalDeploy: boolean;
  leftBridgeheadOpen: boolean;
  rightBridgeheadOpen: boolean;
}

export class DeployPreview {
  readonly group = new THREE.Group();
  readonly zoneGroup = new THREE.Group();

  private readonly ring: THREE.Mesh;
  private readonly outerRing: THREE.Mesh;
  private readonly rangeRing: THREE.Mesh;
  private readonly beacon: THREE.Mesh;
  private readonly ringMat: THREE.MeshBasicMaterial;
  private readonly outerRingMat: THREE.MeshBasicMaterial;
  private readonly rangeMat: THREE.MeshBasicMaterial;
  private readonly beaconMat: THREE.MeshBasicMaterial;

  private readonly southZoneMesh: THREE.Mesh;
  private readonly leftPocketMesh: THREE.Mesh;
  private readonly rightPocketMesh: THREE.Mesh;
  private readonly globalZoneMesh: THREE.Mesh;
  private readonly zoneMat: THREE.MeshBasicMaterial;
  private pulseAcc = 0;

  constructor() {
    this.ringMat = new THREE.MeshBasicMaterial({
      color: 0x4ade80,
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
    });
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.7, 28), this.ringMat);
    this.ring.rotation.x = -Math.PI * 0.5;
    this.ring.position.y = 0.16;

    this.outerRingMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
    });
    this.outerRing = new THREE.Mesh(new THREE.RingGeometry(2.9, 3.05, 36), this.outerRingMat);
    this.outerRing.rotation.x = -Math.PI * 0.5;
    this.outerRing.position.y = 0.14;

    this.rangeMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.18,
      side: THREE.DoubleSide,
    });
    this.rangeRing = new THREE.Mesh(new THREE.CircleGeometry(3.0, 36), this.rangeMat);
    this.rangeRing.rotation.x = -Math.PI * 0.5;
    this.rangeRing.position.y = 0.11;

    this.beaconMat = new THREE.MeshBasicMaterial({
      color: 0x4ade80,
      transparent: true,
      opacity: 0.35,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    this.beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.36, 2.4, 12, 1, true), this.beaconMat);
    this.beacon.position.y = 1.25;

    this.group.add(this.rangeRing, this.outerRing, this.ring, this.beacon);
    this.group.visible = false;

    // Valid territory overlay planes
    this.zoneMat = new THREE.MeshBasicMaterial({
      color: 0x22c55e,
      transparent: true,
      opacity: 0.14,
      side: THREE.DoubleSide,
    });

    const southH = RIVER_Y_MIN - 1.5;
    const southCenterSimY = 1.2 + southH * 0.5;
    this.southZoneMesh = new THREE.Mesh(new THREE.PlaneGeometry(ARENA_WIDTH - 1.6, southH), this.zoneMat);
    this.southZoneMesh.rotation.x = -Math.PI * 0.5;
    this.southZoneMesh.position.set(0, 0.06, ARENA_HEIGHT * 0.5 - southCenterSimY);

    const pocketH = 5.4;
    const pocketSimY = 20.1;
    this.leftPocketMesh = new THREE.Mesh(new THREE.PlaneGeometry(ARENA_WIDTH * 0.5 - 1.0, pocketH), this.zoneMat);
    this.leftPocketMesh.rotation.x = -Math.PI * 0.5;
    this.leftPocketMesh.position.set(-ARENA_WIDTH * 0.25 + 0.3, 0.06, ARENA_HEIGHT * 0.5 - pocketSimY);

    this.rightPocketMesh = new THREE.Mesh(new THREE.PlaneGeometry(ARENA_WIDTH * 0.5 - 1.0, pocketH), this.zoneMat);
    this.rightPocketMesh.rotation.x = -Math.PI * 0.5;
    this.rightPocketMesh.position.set(ARENA_WIDTH * 0.25 - 0.3, 0.06, ARENA_HEIGHT * 0.5 - pocketSimY);

    this.globalZoneMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(ARENA_WIDTH - 1.6, ARENA_HEIGHT - 2.0),
      new THREE.MeshBasicMaterial({
        color: 0xf59e0b,
        transparent: true,
        opacity: 0.1,
        side: THREE.DoubleSide,
      }),
    );
    this.globalZoneMesh.rotation.x = -Math.PI * 0.5;
    this.globalZoneMesh.position.set(0, 0.06, 0);

    this.zoneGroup.add(this.southZoneMesh, this.leftPocketMesh, this.rightPocketMesh, this.globalZoneMesh);
    this.zoneGroup.visible = false;
  }

  showZones(info: DeployZoneInfo): void {
    this.zoneGroup.visible = true;
    this.globalZoneMesh.visible = info.globalDeploy;
    this.southZoneMesh.visible = !info.globalDeploy;
    this.leftPocketMesh.visible = !info.globalDeploy && info.leftBridgeheadOpen;
    this.rightPocketMesh.visible = !info.globalDeploy && info.rightBridgeheadOpen;
  }

  hideZones(): void {
    this.zoneGroup.visible = false;
  }

  update(simX: number, simY: number, range: number, valid: boolean): void {
    this.group.visible = true;
    this.group.position.set(simX - ARENA_WIDTH * 0.5, 0, ARENA_HEIGHT * 0.5 - simY);
    const s = Math.max(0.45, range / 3.0);
    this.rangeRing.scale.setScalar(s);
    this.outerRing.scale.setScalar(s);
    const col = valid ? 0x4ade80 : 0xef4444;
    const rngCol = valid ? 0x38bdf8 : 0xef4444;
    this.ringMat.color.setHex(col);
    this.beaconMat.color.setHex(col);
    this.rangeMat.color.setHex(rngCol);
    this.outerRingMat.color.setHex(rngCol);
  }

  tick(dt: number): void {
    if (!this.group.visible && !this.zoneGroup.visible) return;
    this.pulseAcc += dt * 4.5;
    const pulse = 1 + Math.sin(this.pulseAcc) * 0.08;
    this.ring.scale.setScalar(pulse);
    this.zoneMat.opacity = 0.11 + Math.sin(this.pulseAcc * 0.7) * 0.04;
  }

  hide(): void {
    this.group.visible = false;
    this.zoneGroup.visible = false;
  }
}
