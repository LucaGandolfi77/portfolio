import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CHUNK_LENGTH, CHUNK_WIDTH, MountainTerrain } from '../engine/terrain';
import { ChunkFeatures, GameMode, GraphicsPreset, KickerData, LightingPreset, RailSplineData } from '../types';
import { AssetManager } from './assetManager';
import { LIGHTING_PRESETS } from './lightingPresets';
import { parkGlow } from './materials';

const ACTIVE_CHUNKS = 7; // 1 behind + current + 5 ahead (~480m view distance)
const MAX_TREES = 260;
const MAX_BOULDERS = 100;
const MAX_GATES = 48;
const MAX_FENCES = 120;
const MAX_MARKERS = 64;
/** Trees closer than this use the detailed mesh and cast shadows. */
const NEAR_TREES: Record<GraphicsPreset, number> = { low: 38, medium: 70, high: 110 };
/** Metres between two refreshes of the tree detail split. */
const LOD_STEP = 10;
/** Edge of the groomed snow (the physics bowl flattens at 19.5 m). */
const GROOMED_HALF = 19.9;

/** Original vertices of a pooled park feature, before it is laid on the slope. */
interface RestShape {
  position: Float32Array;
  normal: Float32Array;
}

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
 * batching pines (near and far detail), boulders, slalom gates, piste markers and contact
 * shadows into a handful of THREE.InstancedMesh draw calls. Baked park features are laid on
 * the slope vertex by vertex, along the very same surface the physics rides.
 */
export class ChunkStreamer {
  public readonly root = new THREE.Group();
  private readonly terrain: MountainTerrain;
  private readonly assets: AssetManager;
  private readonly snowMaterial: THREE.Material;

  private readonly slots: TerrainSlot[] = [];
  private readonly treeInstanced: THREE.InstancedMesh;
  private readonly treeFarInstanced: THREE.InstancedMesh | null;
  private readonly contactInstanced: THREE.InstancedMesh;
  private readonly boulderInstanced: THREE.InstancedMesh;
  private readonly gateInstanced: THREE.InstancedMesh;
  private readonly fenceInstanced: THREE.InstancedMesh;
  private readonly markerInstanced: THREE.InstancedMesh;
  private readonly parkPools = new Map<string, THREE.Object3D[]>();

  private mode: GameMode = 'slopestyle';
  private layoutSeed = 0;
  private segsX = 36;
  private segsZ = 22;
  private nearTrees = NEAR_TREES.medium;
  private lastLodZ = Infinity;
  private lastCenterChunk = -999;
  private nightParkGlow = false;

  // Reusable scratch objects (zero GC)
  private readonly dummyObj = new THREE.Object3D();
  private readonly up = new THREE.Vector3(0, 1, 0);
  private readonly tmpNormal = new THREE.Vector3();
  private readonly tmpPosA = new THREE.Vector3();
  private readonly tmpPosB = new THREE.Vector3();
  private readonly redTint = new THREE.Color(0xff425c);
  private readonly blueTint = new THREE.Color(0x2890ff);

  constructor(terrain: MountainTerrain, assets: AssetManager, snowMaterial: THREE.Material) {
    this.terrain = terrain;
    this.assets = assets;
    this.snowMaterial = snowMaterial;

    // InstancedMeshes for all environment props across all active chunks
    this.treeInstanced = new THREE.InstancedMesh(
      assets.pineTemplate.geometry,
      assets.pineTemplate.material,
      MAX_TREES
    );
    const farGeo = assets.pineTemplate.farGeometry;
    this.treeFarInstanced = farGeo ? new THREE.InstancedMesh(farGeo, assets.pineTemplate.material, MAX_TREES) : null;
    this.contactInstanced = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI * 0.5),
      this.createContactMaterial(),
      MAX_TREES + MAX_BOULDERS
    );
    this.contactInstanced.renderOrder = 1;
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
    this.markerInstanced = new THREE.InstancedMesh(
      this.createFeatureMarkerGeometry(),
      new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, toneMapped: false }),
      MAX_MARKERS
    );
    this.markerInstanced.frustumCulled = false;
    this.markerInstanced.count = 0;
    this.root.add(this.markerInstanced);

    for (const im of [this.treeInstanced, this.treeFarInstanced, this.boulderInstanced, this.gateInstanced, this.fenceInstanced, this.contactInstanced]) {
      if (!im) continue;
      im.frustumCulled = false;
      im.count = 0;
      im.receiveShadow = im !== this.contactInstanced;
      im.castShadow = im !== this.contactInstanced && im !== this.treeFarInstanced;
      this.root.add(im);
    }

    this.initTerrainPool();
  }

  /** Soft occlusion where trunks and rocks meet the snow: grounds them on every preset. */
  private createContactMaterial(): THREE.Material {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      uniforms: { uTint: { value: new THREE.Color(0x1d3a63) } },
      vertexShader: /* glsl */ `
        varying vec2 vP;
        varying float vFade;
        void main() {
          vP = position.xz;
          vec4 mv = modelViewMatrix * instanceMatrix * vec4( position, 1.0 );
          vFade = 1.0 - smoothstep( 90.0, 230.0, -mv.z );
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uTint;
        varying vec2 vP;
        varying float vFade;
        void main() {
          float r = length( vP );
          float a = pow( max( 0.0, 1.0 - r ), 1.7 ) * 0.62 * vFade;
          gl_FragColor = vec4( uTint, a );
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    });
  }

  private createFeatureMarkerGeometry(): THREE.BufferGeometry {
    const paint = (geo: THREE.BufferGeometry, hex: number): THREE.BufferGeometry => {
      const g = geo.index ? geo.toNonIndexed() : geo.clone();
      // Only position + color so both merged parts share the exact same attributes.
      g.deleteAttribute('uv');
      g.deleteAttribute('normal');
      const count = g.attributes.position!.count;
      const col = new THREE.Color(hex);
      const arr = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        arr[i * 3] = col.r;
        arr[i * 3 + 1] = col.g;
        arr[i * 3 + 2] = col.b;
      }
      g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
      return g;
    };
    const pole = new THREE.CylinderGeometry(0.055, 0.075, 2.9, 5);
    pole.translate(0, 1.45, 0);
    const flag = new THREE.BufferGeometry();
    flag.setAttribute(
      'position',
      new THREE.Float32BufferAttribute([0.04, 2.84, 0, 0.04, 2.1, 0, 0.46, 2.72, 0.09, 0.46, 2.24, 0.09, 0.86, 2.6, -0.03, 0.86, 2.36, -0.03, 1.24, 2.47, 0.06], 3)
    );
    flag.setIndex([0, 1, 2, 2, 1, 3, 2, 3, 4, 4, 3, 5, 4, 5, 6]);
    return mergeGeometries([paint(pole, 0x1a2438), paint(flag, 0xff7a2e)], false)!;
  }

  private acquireProp(template: THREE.Object3D, poolKey: string): THREE.Object3D {
    const pool = this.parkPools.get(poolKey);
    const obj = pool && pool.length > 0 ? pool.pop()! : this.cloneFeature(template);
    obj.userData.poolKey = poolKey;
    obj.visible = true;
    obj.position.set(0, 0, 0);
    obj.rotation.set(0, 0, 0);
    obj.scale.set(1, 1, 1);
    return obj;
  }

  /** Baked features own their vertices, because each copy bends to its own patch of slope. */
  private cloneFeature(template: THREE.Object3D): THREE.Object3D {
    const obj = template.clone(true);
    if (!template.userData.baked) return obj;
    obj.traverse((c) => {
      if (!(c instanceof THREE.Mesh)) return;
      const geo = (c.geometry as THREE.BufferGeometry).clone();
      const toFloat = (name: string): Float32Array => {
        const src = geo.getAttribute(name);
        const out = new Float32Array(src.count * 3);
        for (let i = 0; i < src.count; i++) out.set([src.getX(i), src.getY(i), src.getZ(i)], i * 3);
        geo.setAttribute(name, new THREE.BufferAttribute(new Float32Array(out), 3));
        return out;
      };
      const rest: RestShape = { position: toFloat('position'), normal: toFloat('normal') };
      const lane = new Float32Array((rest.position.length / 3) * 2);
      for (let i = 0; i < lane.length / 2; i++) {
        lane[i * 2] = rest.position[i * 3]!;
        lane[i * 2 + 1] = 1;
      }
      geo.setAttribute('aPiste', new THREE.BufferAttribute(lane, 2));
      c.geometry = geo;
      c.frustumCulled = true;
      c.userData.rest = rest;
    });
    return obj;
  }

  /**
   * Lay a baked feature on the snow. `place` maps a rest vertex to world x, z, the ground
   * height to add, and the local heading; normals follow the slope of the terrain.
   */
  private drape(
    obj: THREE.Object3D,
    ox: number,
    oy: number,
    oz: number,
    scaleY: number,
    place: (x: number, y: number, z: number, out: { x: number; z: number; ground: number; cos: number; sin: number }) => void
  ): void {
    const p = { x: 0, z: 0, ground: 0, cos: 1, sin: 0 };
    obj.position.set(ox, oy, oz);
    obj.traverse((c) => {
      const rest = c.userData.rest as RestShape | undefined;
      if (!(c instanceof THREE.Mesh) || !rest) return;
      const geo = c.geometry as THREE.BufferGeometry;
      const pos = geo.attributes.position as THREE.BufferAttribute;
      const nor = geo.attributes.normal as THREE.BufferAttribute;
      const P = pos.array as Float32Array;
      const N = nor.array as Float32Array;
      for (let i = 0; i < P.length; i += 3) {
        const y = rest.position[i + 1]!;
        place(rest.position[i]!, y, rest.position[i + 2]!, p);
        P[i] = p.x - ox;
        P[i + 1] = p.ground + y * scaleY - oy;
        P[i + 2] = p.z - oz;
        const nx = rest.normal[i]!;
        const ny = rest.normal[i + 1]! / scaleY;
        const nz = rest.normal[i + 2]!;
        const wx = nx * p.cos + nz * p.sin;
        const wz = -nx * p.sin + nz * p.cos;
        this.terrain.getNormal(p.x, p.z, this.tmpNormal);
        const gx = -this.tmpNormal.x / this.tmpNormal.y;
        const gz = -this.tmpNormal.z / this.tmpNormal.y;
        const x = wx - gx * ny;
        const z = wz - gz * ny;
        const len = Math.hypot(x, ny, z) || 1;
        N[i] = x / len;
        N[i + 1] = ny / len;
        N[i + 2] = z / len;
      }
      pos.needsUpdate = true;
      nor.needsUpdate = true;
      geo.computeBoundingSphere();
    });
  }

  /** Ride surface = terrain height + MountainTerrain.evaluateKicker, exactly as in the physics. */
  private placeKicker(obj: THREE.Object3D, k: KickerData): void {
    const y0 = this.terrain.getHeight(k.x, k.z);
    if (!obj.userData.baked) {
      obj.position.set(k.x, y0 - 0.28, k.z);
      obj.rotation.y = -k.yaw;
      if (k.kind === 'quarterpipe') obj.scale.set(1.05, 1.18, 1.0);
      return;
    }
    const cos = Math.cos(-k.yaw);
    const sin = Math.sin(-k.yaw);
    const isTable = k.kind === 'tabletop';
    const scaleZ = k.length / (isTable ? 19 : 11.2);
    this.drape(obj, k.x, y0, k.z, k.height / (isTable ? 2.6 : 3.2), (x, _y, z, out) => {
      const lz = z * scaleZ;
      out.x = k.x + x * cos + lz * sin;
      out.z = k.z - x * sin + lz * cos;
      out.ground = this.terrain.getHeight(out.x, out.z);
      out.cos = cos;
      out.sin = sin;
    });
  }

  /** Rails follow the same curved spline the rider locks onto. */
  private placeRail(obj: THREE.Object3D, r: RailSplineData): void {
    const half = 8.75;
    const midX = (r.startX + r.endX) * 0.5;
    const midZ = (r.startZ + r.endZ) * 0.5;
    const dx = r.endX - r.startX;
    const dz = r.endZ - r.startZ;
    this.drape(obj, midX, this.terrain.getHeight(midX, midZ), midZ, 1, (x, y, z, out) => {
      const t = 0.5 - z / (half * 2);
      const tc = Math.max(0, Math.min(1, t));
      const cx = r.startX + dx * t + Math.sin(tc * Math.PI) * r.curveAmp;
      const cz = r.startZ + dz * t;
      const yaw = -Math.atan2(dx + Math.cos(tc * Math.PI) * Math.PI * r.curveAmp, -dz);
      out.cos = Math.cos(yaw);
      out.sin = Math.sin(yaw);
      out.x = cx + x * out.cos;
      out.z = cz - x * out.sin;
      // Sliding surface at the height of the spline, feet on the real ground
      const deck = THREE.MathUtils.smoothstep(y, 0.1, 0.85);
      out.ground = THREE.MathUtils.lerp(this.terrain.getHeight(out.x, out.z), this.terrain.getHeight(cx, cz), deck);
    });
  }

  private releaseGroup(group: THREE.Group): void {
    for (const child of [...group.children]) {
      group.remove(child);
      const key = child.userData.poolKey as string | undefined;
      if (!key) continue;
      child.position.set(0, 0, 0);
      child.rotation.set(0, 0, 0);
      child.scale.set(1, 1, 1);
      const pool = this.parkPools.get(key) ?? [];
      pool.push(child);
      this.parkPools.set(key, pool);
    }
  }

  private initTerrainPool(): void {
    for (let i = 0; i < ACTIVE_CHUNKS; i++) {
      const geo = this.createTerrainGeometry();
      const mesh = new THREE.Mesh(geo, this.snowMaterial);
      mesh.frustumCulled = false;
      mesh.receiveShadow = true;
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
    const colors = new Float32Array(vertCount * 3).fill(1);
    const lanes = new Float32Array(vertCount * 2);
    const indices: number[] = [];

    for (let iz = 0; iz < this.segsZ; iz++) {
      for (let ix = 0; ix < this.segsX; ix++) {
        const a = iz * (this.segsX + 1) + ix;
        const b = a + 1;
        const c = a + (this.segsX + 1);
        const d = c + 1;
        indices.push(a, b, c, b, d, c);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.setAttribute('aPiste', new THREE.BufferAttribute(lanes, 2));
    geo.setIndex(indices);
    return geo;
  }

  public setGraphicsPreset(preset: GraphicsPreset): void {
    const newX = preset === 'high' ? 52 : preset === 'medium' ? 36 : 24;
    const newZ = preset === 'high' ? 34 : preset === 'medium' ? 22 : 14;
    this.nearTrees = NEAR_TREES[preset];
    this.lastLodZ = Infinity;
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
    parkGlow.value = LIGHTING_PRESETS[preset].parkGlow;
    (this.contactInstanced.material as THREE.ShaderMaterial).uniforms.uTint!.value.setHex(LIGHTING_PRESETS[preset].aoTint);
    for (const slot of this.slots) {
      this.applyParkGlow(slot.parkGroup);
    }
  }

  public reset(mode: GameMode, riderZ = 0, seed = 0): void {
    this.mode = mode;
    this.layoutSeed = seed;
    this.lastCenterChunk = -999;
    for (const slot of this.slots) {
      this.releaseGroup(slot.parkGroup);
      slot.chunkIndex = -999;
      slot.features = null;
    }
    this.lastLodZ = Infinity;
    this.update(riderZ);
  }

  public update(riderZ: number): void {
    const currentChunk = Math.max(0, Math.floor(-riderZ / CHUNK_LENGTH));
    if (currentChunk === this.lastCenterChunk) {
      if (Math.abs(riderZ - this.lastLodZ) > LOD_STEP) this.splitTrees(riderZ);
      return;
    }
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
    this.splitTrees(riderZ);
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
    const laneAttr = slot.geometry.attributes.aPiste as THREE.BufferAttribute;
    const posArr = posAttr.array as Float32Array;
    const normArr = normAttr.array as Float32Array;
    const laneArr = laneAttr.array as Float32Array;

    let ptr = 0;
    let lane = 0;
    for (let iz = 0; iz <= this.segsZ; iz++) {
      const tz = iz / this.segsZ;
      const z = zStart - tz * CHUNK_LENGTH;
      const centerX = this.terrain.getPisteCenterX(z);

      for (let ix = 0; ix <= this.segsX; ix++) {
        // Columns gather on the piste, where the camera lives
        const tx = (ix / this.segsX) * 2 - 1;
        const dx = Math.sign(tx) * (0.42 * Math.abs(tx) + 0.58 * Math.abs(tx) ** 2.4) * CHUNK_WIDTH * 0.5;
        const x = centerX + dx;
        const y = this.terrain.getHeight(x, z);
        this.terrain.getNormal(x, z, this.tmpNormal);

        posArr[ptr] = x;
        posArr[ptr + 1] = y;
        posArr[ptr + 2] = z;

        normArr[ptr] = this.tmpNormal.x;
        normArr[ptr + 1] = this.tmpNormal.y;
        normArr[ptr + 2] = this.tmpNormal.z;

        laneArr[lane++] = dx;
        laneArr[lane++] = 1 - THREE.MathUtils.smoothstep(Math.abs(dx), GROOMED_HALF - 1.2, GROOMED_HALF + 2.6);

        ptr += 3;
      }
    }

    posAttr.needsUpdate = true;
    normAttr.needsUpdate = true;
    laneAttr.needsUpdate = true;
    slot.geometry.computeBoundingSphere();

    // Generate deterministic chunk features and build park geometry
    const features = this.terrain.generateChunkFeatures(chunkIndex, this.mode, this.layoutSeed);
    slot.features = features;
    this.releaseGroup(slot.parkGroup);

    // Kickers, Tabletops & Quarterpipes
    for (const k of features.kickers) {
      const poolKey = k.kind === 'tabletop' ? 'tabletop' : 'kicker';
      const tpl = k.kind === 'tabletop' ? this.assets.tabletopTemplate : this.assets.kickerTemplate;
      const obj = this.acquireProp(tpl, poolKey);
      this.placeKicker(obj, k);
      slot.parkGroup.add(obj);
    }

    // Grind Rails & Funboxes aligned accurately along their 3D spline
    for (const r of features.rails) {
      const railTpl = r.kind === 'funbox' ? this.assets.funboxTemplate : this.assets.railTemplate;
      if (railTpl.userData.baked) {
        const baked = this.acquireProp(railTpl, r.kind === 'funbox' ? 'funbox' : 'rail');
        this.placeRail(baked, r);
        slot.parkGroup.add(baked);
        continue;
      }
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

      const obj = this.acquireProp(railTpl, r.kind === 'funbox' ? 'funbox' : 'rail');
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
      const arch = this.acquireProp(this.assets.finishArchTemplate, 'finishArch');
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
        if (child.material.name === '' && child.material.emissive && child.material.emissive.getHex() !== 0) {
          child.material.emissiveIntensity = glow;
        }
      }
    });
  }

  /** Detailed, shadow-casting pines around the rider; light ones further down the valley. */
  private splitTrees(riderZ: number): void {
    this.lastLodZ = riderZ;
    let near = 0;
    let far = 0;
    for (const slot of this.slots) {
      for (const t of slot.features?.trees ?? []) {
        const isFar = this.treeFarInstanced !== null && Math.abs(t.z - (riderZ - 12)) > this.nearTrees;
        if ((isFar ? far : near) >= MAX_TREES) continue;
        this.dummyObj.position.set(t.x, t.y, t.z);
        this.dummyObj.rotation.set(0, t.rotY, 0);
        this.dummyObj.scale.setScalar(t.scale);
        this.dummyObj.updateMatrix();
        if (isFar) this.treeFarInstanced!.setMatrixAt(far++, this.dummyObj.matrix);
        else this.treeInstanced.setMatrixAt(near++, this.dummyObj.matrix);
      }
    }
    this.treeInstanced.count = near;
    this.treeInstanced.instanceMatrix.needsUpdate = true;
    if (this.treeFarInstanced) {
      this.treeFarInstanced.count = far;
      this.treeFarInstanced.instanceMatrix.needsUpdate = true;
    }
  }

  private rebuildPropInstances(): void {
    let cCount = 0;
    let bCount = 0;
    let gCount = 0;
    let fCount = 0;
    let mCount = 0;

    const placeMarker = (x: number, z: number, rotY: number): void => {
      if (mCount >= MAX_MARKERS) return;
      this.dummyObj.position.set(x, this.terrain.getHeight(x, z), z);
      this.dummyObj.rotation.set(0, rotY, 0);
      this.dummyObj.scale.setScalar(1);
      this.dummyObj.updateMatrix();
      this.markerInstanced.setMatrixAt(mCount++, this.dummyObj.matrix);
    };

    const placeContact = (x: number, z: number, radius: number): void => {
      if (cCount >= MAX_TREES + MAX_BOULDERS) return;
      this.terrain.getNormal(x, z, this.tmpNormal);
      this.dummyObj.position.set(x, this.terrain.getHeight(x, z), z).addScaledVector(this.tmpNormal, 0.09);
      this.dummyObj.quaternion.setFromUnitVectors(this.up, this.tmpNormal);
      this.dummyObj.scale.set(radius, 1, radius);
      this.dummyObj.updateMatrix();
      this.contactInstanced.setMatrixAt(cCount++, this.dummyObj.matrix);
    };

    for (const slot of this.slots) {
      const f = slot.features;
      if (!f) continue;

      for (const t of f.trees) placeContact(t.x, t.z, 2.5 * t.scale);
      for (const b of f.boulders) placeContact(b.x, b.z, 2.7 * b.scale);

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

      // Bright orange flags marking every kicker and rail entry
      for (const k of f.kickers) {
        const yaw = k.yaw;
        const rx = Math.cos(yaw);
        const rz = Math.sin(yaw);
        const entryZ = k.z + k.length * 0.54;
        const halfW = k.width * 0.56;
        placeMarker(k.x - rx * halfW, entryZ - rz * halfW, -yaw);
        placeMarker(k.x + rx * halfW, entryZ + rz * halfW, -yaw);
      }
      for (const r of f.rails) {
        const dx = r.endX - r.startX;
        const dz = r.endZ - r.startZ;
        const len = Math.max(0.1, Math.hypot(dx, dz));
        const yaw = Math.atan2(dx, -dz) + Math.PI;
        const rx = Math.cos(yaw);
        const rz = Math.sin(yaw);
        const side = r.kind === 'funbox' ? 2.2 : 1.7;
        placeMarker(r.startX + rx * side + (dx / len) * 1.5, r.startZ + rz * side + (dz / len) * 1.5, -yaw);
        placeMarker(r.startX - rx * side + (dx / len) * 1.5, r.startZ - rz * side + (dz / len) * 1.5, -yaw);
      }
    }

    this.contactInstanced.count = cCount;
    this.boulderInstanced.count = bCount;
    this.gateInstanced.count = gCount;
    this.fenceInstanced.count = fCount;
    this.markerInstanced.count = mCount;

    this.contactInstanced.instanceMatrix.needsUpdate = true;
    this.boulderInstanced.instanceMatrix.needsUpdate = true;
    this.gateInstanced.instanceMatrix.needsUpdate = true;
    if (this.gateInstanced.instanceColor) this.gateInstanced.instanceColor.needsUpdate = true;
    this.fenceInstanced.instanceMatrix.needsUpdate = true;
    this.markerInstanced.instanceMatrix.needsUpdate = true;
  }
}
