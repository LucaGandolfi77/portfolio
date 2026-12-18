import * as THREE from 'three';

/** Tyre marks left by hard braking and fast cornering: a ring buffer of flat dark strips
 * that shrink away after a while. One draw call. */
export const SKID_CAPACITY = 160;
const LIFETIME = 24, FADE = 4;

export class SkidMarks {
  readonly mesh: THREE.InstancedMesh;
  private born = new Float32Array(SKID_CAPACITY).fill(-1e9);
  private poses: {x:number;z:number;heading:number}[] = [];
  private next = 0;
  private dummy = new THREE.Object3D();
  constructor(scene: THREE.Object3D) {
    const geo = new THREE.PlaneGeometry(.26, .62).rotateX(-Math.PI/2);
    const mat = new THREE.MeshBasicMaterial({color:0x1b1a18, transparent:true, opacity:.55, depthWrite:false,
      polygonOffset:true, polygonOffsetFactor:-2});
    this.mesh = new THREE.InstancedMesh(geo, mat, SKID_CAPACITY);
    this.mesh.frustumCulled = false;
    this.dummy.scale.setScalar(0);this.dummy.updateMatrix();
    for (let i = 0; i < SKID_CAPACITY; i++) this.mesh.setMatrixAt(i, this.dummy.matrix);
    scene.add(this.mesh);
  }
  /** Adds one strip under a wheel. */
  add(x:number, z:number, heading:number, time:number): void {
    const i = this.next; this.next = (this.next + 1) % SKID_CAPACITY;
    this.born[i] = time; this.poses[i] = {x, z, heading};
    this.place(i, 1);
  }
  /** Number of strips still visible. */
  live(time:number): number { let n = 0; for (const b of this.born) if (time - b < LIFETIME) n++; return n; }
  update(time:number): void {
    let dirty = false;
    for (let i = 0; i < SKID_CAPACITY; i++) {
      if (this.born[i] < -1e8) continue;
      const age = time - this.born[i];
      if (age < LIFETIME - FADE) continue;
      const k = Math.max(0, (LIFETIME - age) / FADE);
      this.place(i, k); dirty = true;
      if (k === 0) this.born[i] = -1e9;
    }
    if (dirty) this.mesh.instanceMatrix.needsUpdate = true;
  }
  private place(i:number, scale:number): void {
    const p = this.poses[i];
    this.dummy.position.set(p.x, .045, p.z); this.dummy.rotation.set(0, p.heading, 0);
    this.dummy.scale.set(scale, 1, scale > 0 ? 1 : 0); this.dummy.updateMatrix();
    this.mesh.setMatrixAt(i, this.dummy.matrix); this.mesh.instanceMatrix.needsUpdate = true;
  }
  dispose(): void { this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); this.mesh.removeFromParent(); }
}
