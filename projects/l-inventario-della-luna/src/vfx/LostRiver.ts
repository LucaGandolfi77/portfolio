import * as THREE from 'three';
import type { BlenderModelName } from '../scene/ModelLoader';
import { cloneBlenderModel } from '../scene/ModelLoader';
import { mulberry32 } from '../utils/math';
import { createGlowSprite } from './effects';

interface RiverItem {
  object: THREE.Object3D;
  u: number;
  speed: number;
  lateral: number;
  lateralPhase: number;
  spinX: number;
  spinY: number;
  spinZ: number;
  baseScale: number;
}

const OBJECT_POOL: { model: BlenderModelName; weight: number; scale: number }[] = [
  { model: 'chiave', weight: 3, scale: 1.15 },
  { model: 'bottiglia', weight: 3, scale: 1.2 },
  { model: 'libro', weight: 3, scale: 1.0 },
  { model: 'lettera', weight: 4, scale: 1.3 },
  { model: 'orologio', weight: 2, scale: 1.15 },
  { model: 'ombrello', weight: 2, scale: 1.35 },
  { model: 'lanterna', weight: 2, scale: 1.2 },
  { model: 'scaffale_c', weight: 1, scale: 0.14 },
];

/**
 * A swirling river of lost objects climbing toward the Moon.
 */
export class LostRiver {
  readonly group = new THREE.Group();
  private readonly curve: THREE.CatmullRomCurve3;
  private readonly items: RiverItem[] = [];
  private readonly sparks: THREE.Points;
  private readonly sparkSeeds: { u: number; speed: number; lat: number; phase: number }[] = [];
  private readonly sparkBase = new Float32Array(0);

  constructor(options: { count?: number; seed?: number } = {}) {
    const count = options.count ?? 46;
    const random = mulberry32(options.seed ?? 73);
    this.curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-9, -1.5, 0),
      new THREE.Vector3(-4, 4.5, -5),
      new THREE.Vector3(2, 8.5, -10),
      new THREE.Vector3(7, 13, -15),
      new THREE.Vector3(11, 18.5, -21),
      new THREE.Vector3(16, 24, -28),
    ]);

    // Translucent ribbon to carry the eye along the current
    const ribbonGeo = new THREE.TubeGeometry(this.curve, 64, 1.7, 8, false);
    const ribbonMat = new THREE.MeshBasicMaterial({
      color: 0x86c7ff,
      transparent: true,
      opacity: 0.075,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
    });
    const ribbon = new THREE.Mesh(ribbonGeo, ribbonMat);
    this.group.add(ribbon);

    // Pick a weighted pool
    const pool: { model: BlenderModelName; scale: number }[] = [];
    for (const entry of OBJECT_POOL) {
      for (let i = 0; i < entry.weight; i += 1) pool.push({ model: entry.model, scale: entry.scale });
    }

    for (let i = 0; i < count; i += 1) {
      const pick = pool[Math.floor(random() * pool.length)];
      const object = cloneBlenderModel(pick.model);
      if (!object) continue;
      const baseScale = pick.scale * (0.75 + random() * 0.6);
      const item: RiverItem = {
        object,
        u: random(),
        speed: 0.018 + random() * 0.025,
        lateral: (random() - 0.5) * 3.0,
        lateralPhase: random() * Math.PI * 2,
        spinX: (random() - 0.5) * 0.8,
        spinY: (random() - 0.5) * 1.4,
        spinZ: (random() - 0.5) * 0.8,
        baseScale,
      };
      object.scale.setScalar(baseScale);
      this.items.push(item);
      this.group.add(object);
    }

    // Sparkling motes that ride the same current
    const sparkCount = 260;
    const positions = new Float32Array(sparkCount * 3);
    for (let i = 0; i < sparkCount; i += 1) {
      this.sparkSeeds.push({
        u: random(),
        speed: 0.03 + random() * 0.05,
        lat: (random() - 0.5) * 4.2,
        phase: random() * Math.PI * 2,
      });
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const sprite = createGlowSprite('#bfe4ff', 1);
    const mat = new THREE.PointsMaterial({
      map: sprite.material.map ?? null,
      size: 0.55,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      color: new THREE.Color('#cfe8ff'),
      fog: false,
    });
    this.sparks = new THREE.Points(geo, mat);
    this.sparks.frustumCulled = false;
    this.group.add(this.sparks);
  }

  update(time: number): void {
    const point = new THREE.Vector3();
    const tangent = new THREE.Vector3();
    const normal = new THREE.Vector3(1, 0, 0);
    for (const item of this.items) {
      const u = (item.u + time * item.speed) % 1;
      this.curve.getPointAt(u, point);
      this.curve.getTangentAt(u, tangent);
      const side = normal.clone().cross(tangent).normalize();
      const lateral = item.lateral + Math.sin(time * 0.45 + item.lateralPhase) * 0.8;
      item.object.position.set(
        point.x + side.x * lateral,
        point.y + Math.cos(time * 0.6 + item.lateralPhase) * 0.35,
        point.z + side.z * lateral,
      );
      item.object.rotation.set(
        time * item.spinX + item.lateralPhase,
        time * item.spinY,
        time * item.spinZ + Math.sin(time * 0.5 + item.lateralPhase) * 0.4,
      );
      const fade = Math.min(1, Math.min(u, 1 - u) * 12);
      item.object.scale.setScalar(item.baseScale * Math.max(0.001, fade));
      item.object.visible = u > 0.005 && u < 0.995;
    }

    const attr = this.sparks.geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < this.sparkSeeds.length; i += 1) {
      const s = this.sparkSeeds[i];
      const u = (s.u + time * s.speed) % 1;
      this.curve.getPointAt(u, point);
      this.curve.getTangentAt(u, tangent);
      const side = normal.clone().cross(tangent).normalize();
      const lat = s.lat * (0.65 + 0.35 * Math.sin(time * 0.3 + s.phase));
      attr.setXYZ(
        i,
        point.x + side.x * lat + Math.sin(time + s.phase) * 0.2,
        point.y + Math.cos(time * 1.3 + s.phase) * 0.25,
        point.z + side.z * lat,
      );
    }
    attr.needsUpdate = true;
  }
}
