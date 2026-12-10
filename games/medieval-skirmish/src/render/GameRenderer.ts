import * as THREE from 'three';
import type { ISimulation } from '../core/api';
import { MAP_SIZE, QUALITY_SETTINGS, TEAM_COLOR } from '../core/constants';
import { PLAYER } from '../core/types';
import { angleDelta, dist2, lerp } from '../core/math';
import type { BuildingType, Entity, ProjectileEntity, Quality } from '../core/types';
import { AssetManager } from './AssetManager';
import { CameraRig } from './CameraRig';
import { Effects } from './Effects';
import { FogTerrain } from './FogTerrain';
import { TeamColorMaterial } from './TeamColorMaterial';

const UNIT_TYPES = ['villager', 'militia', 'spearman', 'archer', 'scout'] as const;
const BUILDING_TYPES = ['townCenter', 'house', 'barracks', 'archeryRange', 'lumberCamp', 'miningCamp', 'farm'] as const;
const NODE_TYPES = ['tree', 'berry', 'gold', 'stone'] as const;

const UNIT_CAP = 256;
const BUILDING_CAP = 96;
const NODE_CAP = 512;
const SELECTION_CAP = 256;
const SHADOW_CAP = 512;

/** The whole Three.js render layer. Simulation state is only ever read. */
export class GameRenderer {
  readonly cameraRig: CameraRig;

  private readonly canvas: HTMLCanvasElement;
  private readonly sim: ISimulation;
  private readonly mapSize: number;
  private quality: Quality;

  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly assets = new AssetManager();
  private readonly effects: Effects;
  private fog: FogTerrain;
  private readonly sun: THREE.DirectionalLight;

  private readonly unitMeshes = new Map<string, THREE.InstancedMesh>();
  private readonly buildingMeshes = new Map<string, THREE.InstancedMesh>();
  private readonly nodeMeshes = new Map<string, THREE.InstancedMesh>();
  private readonly scaffoldMesh: THREE.InstancedMesh;
  private readonly selectionMesh: THREE.InstancedMesh;
  private readonly shadowMesh: THREE.InstancedMesh;
  private readonly pickMeshes: THREE.InstancedMesh[] = [];

  private readonly ghost: THREE.Mesh;
  private readonly attackCursor: THREE.Mesh;
  private ghostBuilding: BuildingType | null = null;

  private readonly raycaster = new THREE.Raycaster();
  private readonly ndc = new THREE.Vector2();
  private readonly dummy = new THREE.Object3D();
  private readonly scratchColor = new THREE.Color();
  private readonly projectiles: ProjectileEntity[] = [];
  private readonly selected = new Set<number>();

  constructor(canvas: HTMLCanvasElement, sim: ISimulation, quality: Quality) {
    this.canvas = canvas;
    this.sim = sim;
    this.quality = quality;
    this.mapSize = sim.grid.size > 0 ? sim.grid.size : MAP_SIZE;

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: quality === 'high',
      alpha: false,
      powerPreference: 'high-performance',
    });
    this.renderer.setClearColor(0x1a2217, 1);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = QUALITY_SETTINGS[quality].shadows;
    if (this.renderer.shadowMap.enabled) this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.cameraRig = new CameraRig(canvas, this.mapSize);

    this.scene.add(new THREE.HemisphereLight(0xdfe9ff, 0x2c2a1c, 0.95));
    this.sun = new THREE.DirectionalLight(0xffefcc, 1.05);
    this.sun.position.set(this.mapSize * 0.35, 70, this.mapSize * 0.2);
    this.sun.target.position.set(this.mapSize * 0.5, 0, this.mapSize * 0.5);
    this.sun.castShadow = QUALITY_SETTINGS[quality].shadows;
    if (this.sun.castShadow) {
      this.sun.shadow.mapSize.set(1024, 1024);
      const shadowCamera = this.sun.shadow.camera;
      const extent = this.mapSize * 0.62;
      shadowCamera.left = -extent;
      shadowCamera.right = extent;
      shadowCamera.top = extent;
      shadowCamera.bottom = -extent;
      shadowCamera.near = 1;
      shadowCamera.far = 200;
      this.sun.shadow.bias = -0.0008;
    }
    this.scene.add(this.sun, this.sun.target);

    this.fog = new FogTerrain(this.mapSize, sim.grid, quality);
    this.scene.add(this.fog.mesh);

    this.effects = new Effects(this.scene, this.cameraRig.camera);

    for (const key of UNIT_TYPES) this.unitMeshes.set(key, this.createInstanced(key, UNIT_CAP, true));
    for (const key of BUILDING_TYPES) this.buildingMeshes.set(key, this.createInstanced(key, BUILDING_CAP, true));
    for (const key of NODE_TYPES) this.nodeMeshes.set(key, this.createInstanced(key, NODE_CAP, true));
    this.scaffoldMesh = this.createInstanced('scaffold', BUILDING_CAP, true);

    const selectionGeometry = new THREE.RingGeometry(0.78, 1, 28);
    selectionGeometry.rotateX(-Math.PI / 2);
    this.selectionMesh = this.createInstancedWithGeometry(
      selectionGeometry,
      new THREE.MeshBasicMaterial({
        color: 0x7fe9a0,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        toneMapped: false,
      }),
      SELECTION_CAP,
      false,
    );

    this.shadowMesh = this.createInstancedWithGeometry(
      this.assets.get('blob').geometry,
      new THREE.MeshBasicMaterial({ color: 0x050705, transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide }),
      SHADOW_CAP,
      false,
    );

    const ghostMaterial = new TeamColorMaterial({ transparent: true, opacity: 0.55, depthWrite: false });
    ghostMaterial.setTeamColor(0x5fd96a);
    this.ghost = new THREE.Mesh(this.assets.get('house').geometry, ghostMaterial);
    this.ghost.visible = false;
    this.ghost.renderOrder = 2;
    this.scene.add(this.ghost);

    const cursorGeometry = new THREE.RingGeometry(0.62, 0.82, 24);
    cursorGeometry.rotateX(-Math.PI / 2);
    this.attackCursor = new THREE.Mesh(
      cursorGeometry,
      new THREE.MeshBasicMaterial({
        color: 0xff5a4a,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
      }),
    );
    this.attackCursor.visible = false;
    this.scene.add(this.attackCursor);

    this.applyShadowCasting();
    this.resize();
  }

  private applyShadowCasting(): void {
    const cast = QUALITY_SETTINGS[this.quality].shadows;
    for (const collection of [this.unitMeshes, this.buildingMeshes, this.nodeMeshes]) {
      for (const mesh of collection.values()) mesh.castShadow = cast;
    }
    this.scaffoldMesh.castShadow = cast;
  }

  private createInstanced(key: string, capacity: number, pickable: boolean): THREE.InstancedMesh {
    const template = this.assets.get(key);
    return this.createInstancedWithGeometry(template.geometry, template.material, capacity, pickable);
  }

  private createInstancedWithGeometry(
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    capacity: number,
    pickable: boolean,
  ): THREE.InstancedMesh {
    const mesh = new THREE.InstancedMesh(geometry, material, capacity);
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const white = new THREE.Color(0xffffff);
    for (let i = 0; i < capacity; i++) mesh.setColorAt(i, white);
    if (mesh.instanceColor) mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    mesh.count = 0;
    mesh.userData.idArray = new Int32Array(capacity);
    this.scene.add(mesh);
    if (pickable) this.pickMeshes.push(mesh);
    return mesh;
  }

  private acquire(mesh: THREE.InstancedMesh, capacity: number): number {
    if (mesh.count >= capacity) return -1;
    return mesh.count++;
  }

  private setEntityColor(
    mesh: THREE.InstancedMesh,
    slot: number,
    team: number,
    dim = 1,
  ): void {
    this.scratchColor.setHex(TEAM_COLOR[team] ?? TEAM_COLOR[2] ?? 0xffffff);
    if (dim !== 1) this.scratchColor.multiplyScalar(dim);
    mesh.setColorAt(slot, this.scratchColor);
  }

  /**
   * Classic fog memory: enemy units vanish when out of sight, but static
   * buildings and resource nodes remain in explored terrain as dim silhouettes.
   */
  private knownToPlayer(entity: Entity): boolean {
    if (entity.team === PLAYER) return true;
    if (entity.kind === 'unit' || entity.kind === 'projectile') {
      return this.sim.isVisible(entity.x, entity.z, PLAYER);
    }
    const n = this.mapSize;
    const tx = Math.max(0, Math.min(n - 1, Math.floor(entity.x)));
    const tz = Math.max(0, Math.min(n - 1, Math.floor(entity.z)));
    return this.sim.explored[tz * n + tx] !== 0;
  }

  render(alpha: number, dt: number): void {
    this.cameraRig.update(dt);
    this.effects.update(dt);
    this.fog.update(this.sim.visible, this.sim.explored);

    for (const mesh of this.pickMeshes) mesh.count = 0;
    this.selectionMesh.count = 0;
    this.shadowMesh.count = 0;
    this.projectiles.length = 0;
    this.effects.beginHealthBars();
    this.effects.beginBlobs();

    for (const entity of this.sim.entities()) {
      if (!entity.alive || !this.knownToPlayer(entity)) continue;
      if (entity.kind === 'projectile') {
        this.projectiles.push(entity);
        continue;
      }

      const x = lerp(entity.px, entity.x, alpha);
      const z = lerp(entity.pz, entity.z, alpha);
      const facing = entity.pfacing + angleDelta(entity.pfacing, entity.facing) * alpha;
      const lit = entity.team === PLAYER || this.sim.isVisible(x, z, PLAYER);
      const dim = lit ? 1 : 0.45;

      if (entity.kind === 'unit') {
        const mesh = this.unitMeshes.get(entity.type);
        if (!mesh) continue;
        const slot = this.acquire(mesh, UNIT_CAP);
        if (slot < 0) continue;

        let bob = 0;
        if (entity.anim === 'walk') bob = Math.abs(Math.sin(this.sim.time * 11 + entity.id)) * 0.07;
        else if (entity.anim === 'work') bob = Math.abs(Math.sin(this.sim.time * 8 + entity.id)) * 0.035;
        else if (entity.anim === 'attack') bob = Math.abs(Math.sin(this.sim.time * 14 + entity.id)) * 0.05;

        this.dummy.position.set(x, bob, z);
        this.dummy.rotation.set(0, facing + Math.PI, 0);
        // A small readability boost on 6-inch screens; collision stays tile-based.
        this.dummy.scale.setScalar(1.12);
        this.dummy.updateMatrix();
        mesh.setMatrixAt(slot, this.dummy.matrix);
        this.setEntityColor(mesh, slot, entity.team, dim);
        (mesh.userData.idArray as Int32Array)[slot] = entity.id;

        this.effects.addBlob(x, z, Math.max(0.4, entity.radius * 1.3));
        const isSelected = entity.selected || this.selected.has(entity.id);
        if (isSelected) {
          const ringSlot = this.acquire(this.selectionMesh, SELECTION_CAP);
          if (ringSlot >= 0) {
            const r = Math.max(0.55, entity.radius * 1.9);
            this.dummy.position.set(x, 0.04, z);
            this.dummy.rotation.set(0, 0, 0);
            this.dummy.scale.set(r, 1, r);
            this.dummy.updateMatrix();
            this.selectionMesh.setMatrixAt(ringSlot, this.dummy.matrix);
          }
        }
        if (isSelected || entity.hp < entity.maxHp) {
          this.addHealthBar(x, z, bob + 1.95, entity.hp / entity.maxHp);
        }
      } else if (entity.kind === 'building') {
        const mesh = this.buildingMeshes.get(entity.type);
        if (!mesh) continue;
        const slot = this.acquire(mesh, BUILDING_CAP);
        if (slot < 0) continue;

        const complete = entity.progress >= 0.999;
        // The Town Center visibly grows into a taller keep with every Age.
        const ageScale =
          entity.type === 'townCenter' ? 1 + this.sim.player(entity.team).age * 0.1 : 1;
        this.dummy.position.set(x, 0, z);
        this.dummy.rotation.set(0, facing + Math.PI, 0);
        this.dummy.scale.set(
          ageScale,
          (complete ? 1 : 0.28 + 0.72 * entity.progress) * ageScale,
          ageScale,
        );
        this.dummy.updateMatrix();
        mesh.setMatrixAt(slot, this.dummy.matrix);
        this.setEntityColor(mesh, slot, entity.team, dim);
        (mesh.userData.idArray as Int32Array)[slot] = entity.id;

        this.effects.addBlob(x, z, entity.footprint * 0.42);
        if (!complete) {
          const scaffoldSlot = this.acquire(this.scaffoldMesh, BUILDING_CAP);
          if (scaffoldSlot >= 0) {
            const scale = entity.footprint / 3;
            this.dummy.position.set(x, 0, z);
            this.dummy.rotation.set(0, facing + Math.PI, 0);
            this.dummy.scale.set(scale, scale, scale);
            this.dummy.updateMatrix();
            this.scaffoldMesh.setMatrixAt(scaffoldSlot, this.dummy.matrix);
            this.scratchColor
              .setHex(TEAM_COLOR[entity.team] ?? TEAM_COLOR[2] ?? 0xffffff)
              .multiplyScalar(0.7 * dim);
            this.scaffoldMesh.setColorAt(scaffoldSlot, this.scratchColor);
            (this.scaffoldMesh.userData.idArray as Int32Array)[scaffoldSlot] = entity.id;
          }
        }
        if (lit && (entity.selected || this.selected.has(entity.id) || entity.hp < entity.maxHp)) {
          this.addHealthBar(x, z, 2.9, entity.hp / entity.maxHp);
        }
      } else {
        const mesh = this.nodeMeshes.get(entity.type);
        if (!mesh) continue;
        const slot = this.acquire(mesh, NODE_CAP);
        if (slot < 0) continue;

        const scale = 0.7 + 0.3 * (entity.maxAmount > 0 ? entity.amount / entity.maxAmount : 1);
        this.dummy.position.set(x, 0, z);
        this.dummy.rotation.set(0, facing + Math.PI, 0);
        this.dummy.scale.setScalar(scale);
        this.dummy.updateMatrix();
        mesh.setMatrixAt(slot, this.dummy.matrix);
        this.setEntityColor(mesh, slot, entity.team, dim);
        (mesh.userData.idArray as Int32Array)[slot] = entity.id;

        this.effects.addBlob(x, z, Math.max(0.4, entity.radius * 1.25));
        if (entity.selected || this.selected.has(entity.id)) {
          const ringSlot = this.acquire(this.selectionMesh, SELECTION_CAP);
          if (ringSlot >= 0) {
            const r = Math.max(0.55, entity.radius * 1.8);
            this.dummy.position.set(x, 0.04, z);
            this.dummy.rotation.set(0, 0, 0);
            this.dummy.scale.set(r, 1, r);
            this.dummy.updateMatrix();
            this.selectionMesh.setMatrixAt(ringSlot, this.dummy.matrix);
          }
        }
      }
    }

    for (const mesh of this.pickMeshes) {
      mesh.instanceMatrix.needsUpdate = true;
      // Team colours change per slot/frame (and dim in fog); upload them.
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
    if (this.selectionMesh.count > 0) this.selectionMesh.instanceMatrix.needsUpdate = true;
    if (this.shadowMesh.count > 0) this.shadowMesh.instanceMatrix.needsUpdate = true;

    this.effects.syncProjectiles(this.projectiles, alpha);
    this.effects.endHealthBars();
    this.effects.endBlobs();

    this.renderer.render(this.scene, this.cameraRig.camera);
  }

  private addHealthBar(x: number, z: number, y: number, fraction: number): void {
    const color = fraction > 0.6 ? 0x63d94d : fraction > 0.3 ? 0xe0c34a : 0xe0503f;
    this.effects.addHealthBar(x, y, z, fraction, color);
  }

  resize(): void {
    const width = Math.max(1, this.canvas.clientWidth || window.innerWidth || 1);
    const height = Math.max(1, this.canvas.clientHeight || window.innerHeight || 1);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, QUALITY_SETTINGS[this.quality].pixelRatio));
    this.renderer.setSize(width, height, false);
    this.cameraRig.resize();
  }

  setQuality(quality: Quality): void {
    if (quality === this.quality) return;
    this.quality = quality;
    const settings = QUALITY_SETTINGS[quality];
    this.renderer.shadowMap.enabled = settings.shadows;
    this.sun.castShadow = settings.shadows;
    this.scene.remove(this.fog.mesh);
    this.fog.dispose();
    this.fog = new FogTerrain(this.mapSize, this.sim.grid, quality);
    this.fog.mesh.receiveShadow = settings.shadows;
    this.scene.add(this.fog.mesh);
    this.applyShadowCasting();
    this.resize();
  }

  pick(clientX: number, clientY: number): number | null {
    const rect = this.canvas.getBoundingClientRect();
    const width = Math.max(1, rect.width || this.canvas.clientWidth || 1);
    const height = Math.max(1, rect.height || this.canvas.clientHeight || 1);
    this.ndc.set(((clientX - rect.left) / width) * 2 - 1, -((clientY - rect.top) / height) * 2 + 1);
    this.raycaster.setFromCamera(this.ndc, this.cameraRig.camera);

    const hits = this.raycaster.intersectObjects(this.pickMeshes, false);
    for (const hit of hits) {
      if (hit.instanceId === undefined || hit.instanceId === null) continue;
      const ids = hit.object.userData.idArray as Int32Array | undefined;
      const id = ids ? ids[hit.instanceId] : 0;
      if (id) return id;
    }

    const groundHits = this.raycaster.intersectObject(this.fog.mesh, false);
    if (groundHits.length) {
      const point = groundHits[0].point;
      const near =
        this.sim.nearest(point.x, point.z, 'unit') ??
        this.sim.nearest(point.x, point.z, 'building') ??
        this.sim.nearest(point.x, point.z, 'resource');
      if (near && dist2(near.x, near.z, point.x, point.z) < 4) return near.id;
    }
    return null;
  }

  screenToWorld(clientX: number, clientY: number): { x: number; z: number } {
    return this.cameraRig.screenToWorld(clientX, clientY);
  }

  setSelection(ids: number[]): void {
    this.selected.clear();
    for (const id of ids) this.selected.add(id);
  }

  setGhost(building: BuildingType | null, x: number, z: number, valid: boolean): void {
    this.ghostBuilding = building;
    if (!building) {
      this.ghost.visible = false;
      return;
    }
    const template = this.assets.get(building);
    if (this.ghost.geometry !== template.geometry) this.ghost.geometry = template.geometry;
    const spot = this.sim.snapPlacement(building, x, z);
    const placeable = this.sim.canPlace(building, spot.x, spot.z, PLAYER);
    (this.ghost.material as TeamColorMaterial).setTeamColor(valid && placeable ? 0x5fd96a : 0xe0554c);
    this.ghost.position.set(spot.x, 0.03, spot.z);
    this.ghost.visible = true;
  }

  setAttackMoveCursor(point: { x: number; z: number } | null): void {
    if (!point) {
      this.attackCursor.visible = false;
      return;
    }
    this.attackCursor.position.set(point.x, 0.045, point.z);
    this.attackCursor.visible = true;
  }

  pulseTarget(id: number): void {
    const entity = this.sim.entity(id);
    if (!entity) return;
    this.pulseWorld(entity.x, entity.z, 0xffd15a, Math.max(1.1, entity.radius * 2.6));
  }

  /** Short-lived ring/burst used for attack pings and confirmation markers. */
  pulseWorld(x: number, z: number, color = 0xffd15a, radius = 1.2): void {
    this.effects.spawnRing(x, z, color, radius, 0.55);
    this.effects.spawnBurst(x, z, color, 7);
  }

  /** Ground chevron for a move or attack-move order. */
  showMoveMarker(x: number, z: number, angle: number, attackMove = false): void {
    this.effects.spawnMoveMarker(x, z, angle, attackMove ? 0xff9a5a : 0x64e08a);
  }

  /**
   * Optionally upgrade procedural placeholders with GLB models shipped in
   * /public/models. Missing files are ignored; the renderer keeps running.
   */
  async loadAssets(onProgress?: (loaded: number, total: number) => void): Promise<void> {
    await this.assets.loadAll(onProgress);
    const retarget = (key: string, mesh: THREE.InstancedMesh): void => {
      const template = this.assets.get(key);
      if (mesh.geometry !== template.geometry) mesh.geometry = template.geometry;
      if (mesh.material !== template.material) mesh.material = template.material;
    };
    for (const [key, mesh] of this.unitMeshes) retarget(key, mesh);
    for (const [key, mesh] of this.buildingMeshes) retarget(key, mesh);
    for (const [key, mesh] of this.nodeMeshes) retarget(key, mesh);
    retarget('scaffold', this.scaffoldMesh);
    if (this.ghostBuilding) {
      const template = this.assets.get(this.ghostBuilding);
      if (this.ghost.geometry !== template.geometry) this.ghost.geometry = template.geometry;
    }
    this.applyShadowCasting();
  }

  getDrawCalls(): number {
    return this.renderer.info.render.calls;
  }

  dispose(): void {
    this.cameraRig.dispose();
    this.effects.dispose();
    this.fog.dispose();
    this.assets.dispose();

    (this.shadowMesh.material as THREE.Material).dispose();
    this.selectionMesh.geometry.dispose();
    (this.selectionMesh.material as THREE.Material).dispose();
    (this.ghost.material as THREE.Material).dispose();
    this.attackCursor.geometry.dispose();
    (this.attackCursor.material as THREE.Material).dispose();
    this.sun.shadow.dispose();

    this.scene.clear();
    this.renderer.dispose();
  }
}
