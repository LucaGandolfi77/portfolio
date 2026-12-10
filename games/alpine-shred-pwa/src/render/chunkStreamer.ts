import * as THREE from 'three';
import { CHUNK_LENGTH, CHUNK_WIDTH, MountainTerrain } from '../engine/terrain';
import { ChunkFeatures, GameMode, GraphicsPreset, LightingPreset } from '../types';
import { AssetManager } from './assetManager';

const ACTIVE_CHUNKS = 7; // 1 behind + current + 5 ahead (~480m view distance)
const MAX_TREES = 260;
const MAX_BOULDERS = 100;
const MAX_GATES = 48;
const MAX_FENCES = 120;

interface TerrainSlot {
  chunkIndex: number;
  mesh: THREE.Mesh;
  geometry: THREE.BufferGeometry;
  features: ChunkFeatures | null;
  parkGroup: THREE.Group;
}

/**
 * Chunked Terrain & Prop Streamer.
 * Recycles a fixed pool of 7 terrain chunks ahead of the rider with constant memory usage,
 * batching all pine trees, boulders, slalom gates, and fence posts into 4 THREE.InstancedMesh
 * draw calls so total scene draw calls stay well under 50.
 */
export class ChunkStreamer {
  public readonly root = new THREE.Group();
  private readonly terrain: MountainTerrain;
  private readonly assets: AssetManager;
  private readonly snowMaterial: THREE.Material;

  private readonly slots: TerrainSlot[] = [];
  private readonly treeInstanced: THREE.InstancedMesh;
  private readonly boulderInstanced: THREE.InstancedMesh;
  private readonly gateInstanced: THREE.InstancedMesh;
  private readonly fenceInstanced: THREE.InstancedMesh;

  private mode: GameMode = 'slopestyle';
  private segsX = 28;
  private segsZ = 20;
  private lastCenterChunk = -999;
  private nightParkGlow = false;

  // Reusable scratch objects (zero GC)
  private readonly dummyObj = new THREE.Object3D();
  private readonly tmpNormal = new THREE.Vector3();
  private readonly tmpPosA = new THREE.Vector3();
  private readonly tmpPosB = new THREE.Vector3();
  private readonly redTint = new THREE.Color(0xff425c);
  private readonly blueTint = new THREE.Color(0x2890ff);

  constructor(terrain: MountainTerrain, assets: AssetManager, snowMaterial: THREE.Material) {
    this.terrain = terrain;
    this.assets = assets;
    this.snowMaterial = snowMaterial;

    // 4 InstancedMeshes for all environment props across all active chunks
    this.treeInstanced = new THREE.InstancedMesh(
      assets.pineTemplate.geometry,
      assets.pineTemplate.material,
      MAX_TREES
    );
    this.boulderInstanced = new THREE.InstancedMesh(
      assets.boulderTemplate.geometry,
      assets.boulderTemplate.material,
      MAX_BOULDERS
    );
    this.gateInstanced = new THREE.InstancedMesh(
      assets.gateTemplate.geometry,
      assets.gateTemplate.material,
      MAX_GATES
    );
    this.fenceInstanced = new THREE.InstancedMesh(
      assets.fenceTemplate.geometry,
      assets.fenceTemplate.material,
      MAX_FENCES
    );

    for (const im of [this.treeInstanced, this.boulderInstanced, this.gateInstanced, this.fenceInstanced]) {
      im.frustumCulled = false;
      im.count = 0;
      this.root.add(im);
    }

    this.initTerrainPool();
  }

  private initTerrainPool(): void {
    for (let i = 0; i < ACTIVE_CHUNKS; i++) {
      const geo = this.createTerrainGeometry();
      const mesh = new THREE.Mesh(geo, this.snowMaterial);
      mesh.frustumCulled = false;
      mesh.receiveShadow = false;
      const parkGroup = new THREE.Group();
      this.root.add(mesh, parkGroup);
      this.slots.push({
        chunkIndex: -999,
        mesh,
        geometry: geo,
        features: null,
        parkGroup
      });
    }
  }

  private createTerrainGeometry(): THREE.BufferGeometry {
    const vertCount = (this.segsX + 1) * (this.segsZ + 1);
    const positions = new Float32Array(vertCount * 3);
    const normals = new Float32Array(vertCount * 3);
    const colors = new Float32Array(vertCount * 3);
    const indices: number[] = [];

    for (let iz = 0; iz < this.segsZ; iz++) {
      for (let ix = 0; ix < this.segsX; ix++) {
        const a = iz * (this.segsX + 1) + ix;
        const b = a + 1;
        const c = a + (this.segsX + 1);
        const d = c + 1;
        indices.push(a, c, b, b, c, d);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.setIndex(indices);
    return geo;
  }

  public setGraphicsPreset(preset: GraphicsPreset): void {
    const newX = preset === 'high' ? 36 : preset === 'medium' ? 28 : 20;
    const newZ = preset === 'high' ? 24 : preset === 'medium' ? 18 : 14;
    if (newX === this.segsX && newZ === this.segsZ) return;
    this.segsX = newX;
    this.segsZ = newZ;
    for (const slot of this.slots) {
      slot.geometry.dispose();
      slot.geometry = this.createTerrainGeometry();
      slot.mesh.geometry = slot.geometry;
      slot.chunkIndex = -999;
    }
    this.lastCenterChunk = -999;
  }

  public setLightingPreset(preset: LightingPreset): void {
    this.nightParkGlow = preset === 'night';
    for (const slot of this.slots) {
      this.applyParkGlow(slot.parkGroup);
    }
  }

  public reset(mode: GameMode, riderZ = 0): void {
    this.mode = mode;
    this.lastCenterChunk = -999;
    for (const slot of this.slots) {
      slot.chunkIndex = -999;
      slot.features = null;
      slot.parkGroup.clear();
    }
    this.update(riderZ);
  }

  public update(riderZ: number): void {
    const currentChunk = Math.max(0, Math.floor(-riderZ / CHUNK_LENGTH));
    if (currentChunk === this.lastCenterChunk) return;
    this.lastCenterChunk = currentChunk;

    const minChunk = Math.max(0, currentChunk - 1);
    const maxChunk = minChunk + ACTIVE_CHUNKS - 1;

    const needed = new Set<number>();
    for (let idx = minChunk; idx <= maxChunk; idx++) {
      needed.add(idx);
    }

    // Identify slots that are still valid vs stale slots ready to recycle
    const staleSlots: TerrainSlot[] = [];
    for (const slot of this.slots) {
      if (needed.has(slot.chunkIndex)) {
        needed.delete(slot.chunkIndex);
      } else {
        staleSlots.push(slot);
      }
    }

    // Recycle stale slots for new chunk indices ahead of the rider
    let staleIdx = 0;
    for (const chunkIndex of needed) {
      const slot = staleSlots[staleIdx++]!;
      this.populateSlot(slot, chunkIndex);
    }

    this.rebuildPropInstances();
  }

  public getNearbyFeatures(riderZ: number): ChunkFeatures[] {
    const cur = Math.max(0, Math.floor(-riderZ / CHUNK_LENGTH));
    const result: ChunkFeatures[] = [];
    for (const slot of this.slots) {
      if (slot.features && Math.abs(slot.chunkIndex - cur) <= 1) {
        result.push(slot.features);
      }
    }
    return result;
  }

  private populateSlot(slot: TerrainSlot, chunkIndex: number): void {
    slot.chunkIndex = chunkIndex;
    const zStart = -chunkIndex * CHUNK_LENGTH;

    const posAttr = slot.geometry.attributes.position as THREE.BufferAttribute;
    const normAttr = slot.geometry.attributes.normal as THREE.BufferAttribute;
    const colAttr = slot.geometry.attributes.color as THREE.BufferAttribute;
    const posArr = posAttr.array as Float32Array;
    const normArr = normAttr.array as Float32Array;
    const colArr = colAttr.array as Float32Array;

    let ptr = 0;
    for (let iz = 0; iz <= this.segsZ; iz++) {
      const tz = iz / this.segsZ;
      const z = zStart - tz * CHUNK_LENGTH;
      const centerX = this.terrain.getPisteCenterX(z);

      for (let ix = 0; ix <= this.segsX; ix++) {
        const tx = ix / this.segsX - 0.5;
        const dx = tx * CHUNK_WIDTH;
        const x = centerX + dx;
        const y = this.terrain.getHeight(x, z);
        this.terrain.getNormal(x, z, this.tmpNormal);

        posArr[ptr] = x;
        posArr[ptr + 1] = y;
        posArr[ptr + 2] = z;

        normArr[ptr] = this.tmpNormal.x;
        normArr[ptr + 1] = this.tmpNormal.y;
        normArr[ptr + 2] = this.tmpNormal.z;

        // Subtle piste vs off-piste color guidance for high-speed mobile readability
        const absDx = Math.abs(dx);
        if (absDx < 18.2) {
          // Bright crisp groomed piste snow
          colArr[ptr] = 0.99;
          colArr[ptr + 1] = 1.0;
          colArr[ptr + 2] = 1.0;
        } else if (absDx < 22.5) {
          // Cool alpine piste-edge highlight
          colArr[ptr] = 0.84;
          colArr[ptr + 1] = 0.93;
          colArr[ptr + 2] = 1.0;
        } else {
          // Deeper cool shadow tint on off-piste banks
          colArr[ptr] = 0.78;
          colArr[ptr + 1] = 0.88;
          colArr[ptr + 2] = 0.98;
        }

        ptr += 3;
      }
    }

    posAttr.needsUpdate = true;
    normAttr.needsUpdate = true;
    colAttr.needsUpdate = true;
    slot.geometry.computeBoundingSphere();

    // Generate deterministic chunk features and build park geometry
    const features = this.terrain.generateChunkFeatures(chunkIndex, this.mode);
    slot.features = features;
    slot.parkGroup.clear();

    // Kickers, Tabletops & Quarterpipes
    for (const k of features.kickers) {
      const tpl = k.kind === 'tabletop' ? this.assets.tabletopTemplate : this.assets.kickerTemplate;
      const obj = tpl.clone(true);
      const y = this.terrain.getHeight(k.x, k.z);
      obj.position.set(k.x, y - 0.28, k.z);
      obj.rotation.y = -k.yaw;
      if (k.kind === 'quarterpipe') {
        obj.scale.set(1.05, 1.18, 1.0);
      }
      slot.parkGroup.add(obj);
    }

    // Grind Rails & Funboxes aligned accurately along their 3D spline
    for (const r of features.rails) {
      this.terrain.sampleRailPoint(r, 0, this.tmpPosA);
      this.terrain.sampleRailPoint(r, 1, this.tmpPosB);
      const midX = (this.tmpPosA.x + this.tmpPosB.x) * 0.5;
      const midZ = (this.tmpPosA.z + this.tmpPosB.z) * 0.5;
      const midGroundY = this.terrain.getHeight(midX, midZ);

      const dx = this.tmpPosB.x - this.tmpPosA.x;
      const dy = this.tmpPosB.y - this.tmpPosA.y;
      const dz = this.tmpPosB.z - this.tmpPosA.z;
      const horiz = Math.hypot(dx, dz);
      const yaw = Math.atan2(dx, -dz);
      const pitch = Math.atan2(dy, Math.max(0.01, horiz));

      const tpl = r.kind === 'funbox' ? this.assets.funboxTemplate : this.assets.railTemplate;
      const obj = tpl.clone(true);
      obj.position.set(midX, midGroundY - 0.04, midZ);
      obj.rotation.order = 'YXZ';
      obj.rotation.y = -yaw;
      obj.rotation.x = pitch;
      const scaleZ = horiz / 16.5;
      obj.scale.set(1, 1, scaleZ);
      slot.parkGroup.add(obj);
    }

    // Finish Arch in Slopestyle Run
    if (features.hasFinishArch) {
      const arch = this.assets.finishArchTemplate.clone(true);
      const y = this.terrain.getHeight(features.finishArchX, features.finishArchZ);
      arch.position.set(features.finishArchX, y - 0.2, features.finishArchZ);
      arch.rotation.y = -this.terrain.getPisteYaw(features.finishArchZ);
      slot.parkGroup.add(arch);
    }

    this.applyParkGlow(slot.parkGroup);
  }

  private applyParkGlow(group: THREE.Group): void {
    const glow = this.nightParkGlow ? 1.45 : 0.15;
    group.traverse((child) => {
      if (child instanceof THREE.Mesh && child.material instanceof THREE.MeshStandardMaterial) {
        if (child.material.emissive && child.material.emissive.getHex() !== 0) {
          child.material.emissiveIntensity = glow;
        }
      }
    });
  }

  private rebuildPropInstances(): void {
    let tCount = 0;
    let bCount = 0;
    let gCount = 0;
    let fCount = 0;

    for (const slot of this.slots) {
      const f = slot.features;
      if (!f) continue;

      for (const t of f.trees) {
        if (tCount >= MAX_TREES) break;
        this.dummyObj.position.set(t.x, t.y, t.z);
        this.dummyObj.rotation.set(0, t.rotY, 0);
        this.dummyObj.scale.setScalar(t.scale);
        this.dummyObj.updateMatrix();
        this.treeInstanced.setMatrixAt(tCount++, this.dummyObj.matrix);
      }

      for (const b of f.boulders) {
        if (bCount >= MAX_BOULDERS) break;
        this.dummyObj.position.set(b.x, b.y, b.z);
        this.dummyObj.rotation.set(0, b.rotY, 0);
        this.dummyObj.scale.setScalar(b.scale);
        this.dummyObj.updateMatrix();
        this.boulderInstanced.setMatrixAt(bCount++, this.dummyObj.matrix);
      }

      for (const g of f.gates) {
        if (gCount >= MAX_GATES) break;
        const gy = this.terrain.getHeight(g.x, g.z) - 0.05;
        this.dummyObj.position.set(g.x, gy, g.z);
        this.dummyObj.rotation.set(0, -this.terrain.getPisteYaw(g.z), 0);
        this.dummyObj.scale.setScalar(1);
        this.dummyObj.updateMatrix();
        this.gateInstanced.setMatrixAt(gCount, this.dummyObj.matrix);
        this.gateInstanced.setColorAt(gCount, g.isRed ? this.redTint : this.blueTint);
        gCount++;
      }

      for (const fp of f.fences) {
        if (fCount >= MAX_FENCES) break;
        this.dummyObj.position.set(fp.x, fp.y, fp.z);
        this.dummyObj.rotation.set(0, -fp.rotY, 0);
        this.dummyObj.scale.setScalar(1);
        this.dummyObj.updateMatrix();
        this.fenceInstanced.setMatrixAt(fCount++, this.dummyObj.matrix);
      }
    }

    this.treeInstanced.count = tCount;
    this.boulderInstanced.count = bCount;
    this.gateInstanced.count = gCount;
    this.fenceInstanced.count = fCount;

    this.treeInstanced.instanceMatrix.needsUpdate = true;
    this.boulderInstanced.instanceMatrix.needsUpdate = true;
    this.gateInstanced.instanceMatrix.needsUpdate = true;
    if (this.gateInstanced.instanceColor) this.gateInstanced.instanceColor.needsUpdate = true;
    this.fenceInstanced.instanceMatrix.needsUpdate = true;
  }
}
