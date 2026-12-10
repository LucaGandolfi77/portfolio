import * as THREE from 'three';
import { BUILDING_DEFS, MAP_SIZE } from '../data/gameData';
import { SimulationEngine } from '../engine/SimulationEngine';
import {
  BuildingEntity,
  BuildingType,
  GraphicsQuality,
  ResourceNodeKind,
  TeamId,
  UnitEntity,
  UnitType,
  Vec2
} from '../types/rts';
import { AssetManager, ConstructionStage } from './AssetManager';
import { TerrainRenderer } from './TerrainRenderer';
import { VfxPool } from './VfxPool';

const UNIT_TYPES: UnitType[] = ['villager', 'militia', 'spearman', 'archer', 'scout'];
const BUILDING_TYPES: BuildingType[] = [
  'town_center',
  'house',
  'barracks',
  'archery_range',
  'lumber_camp',
  'mining_camp',
  'farm'
];
const PROP_KINDS: ResourceNodeKind[] = ['pine_tree', 'oak_tree', 'berry_bush', 'gold_mine', 'stone_quarry'];

export class SceneRenderer {
  public readonly renderer: THREE.WebGLRenderer;
  public readonly scene: THREE.Scene;
  public readonly camera: THREE.PerspectiveCamera;
  public readonly assets: AssetManager;
  public readonly terrain: TerrainRenderer;
  public readonly vfx: VfxPool;

  // Isometric camera rig state
  public camTarget = new THREE.Vector3(12, 0, 50);
  public camZoom = 22; // Distance from target along isometric vector
  public camVelX = 0;
  public camVelZ = 0;
  private readonly isoDir = new THREE.Vector3(-0.56, 0.78, 0.56).normalize(); // ~42 deg pitch, classic AoE isometric angle

  // InstancedMesh registries (keeps total draw calls < 45 even with 100 units + 250 trees!)
  private readonly propMeshes = new Map<ResourceNodeKind, THREE.InstancedMesh>();
  private readonly unitMeshes = new Map<string, THREE.InstancedMesh>();
  private readonly buildingMeshes = new Map<string, THREE.InstancedMesh>();
  private readonly shadowMesh: THREE.InstancedMesh;
  private readonly selectionRingMesh: THREE.InstancedMesh;
  private readonly projectileMesh: THREE.InstancedMesh;
  private readonly rallyLine: THREE.Line;
  private readonly rallyLinePositions: Float32Array;

  // Building placement ghost
  private ghostMesh: THREE.Mesh;
  private ghostType: BuildingType | null = null;

  // Crisp 2D Canvas health-bar overlay (0 WebGL draw calls)
  private readonly hpCanvas: HTMLCanvasElement;
  private readonly hpCtx: CanvasRenderingContext2D;

  // Directional Sun Light
  private readonly sunLight: THREE.DirectionalLight;

  // Reusable scratch math objects (zero per-frame allocations)
  private readonly dummy = new THREE.Object3D();
  private readonly raycaster = new THREE.Raycaster();
  private readonly groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private readonly tmpVec = new THREE.Vector3();
  private readonly tmpVec2 = new THREE.Vector3();
  private readonly tmpNdc = new THREE.Vector2();
  private readonly lookDir = new THREE.Vector3();
  private readonly upVec = new THREE.Vector3(0, 1, 0);

  public viewportW = window.innerWidth;
  public viewportH = window.innerHeight;

  constructor(
    container: HTMLElement,
    hpCanvas: HTMLCanvasElement,
    popupContainer: HTMLElement,
    sim: SimulationEngine,
    quality: GraphicsQuality
  ) {
    this.hpCanvas = hpCanvas;
    this.hpCtx = hpCanvas.getContext('2d')!;

    this.renderer = new THREE.WebGLRenderer({
      antialias: quality !== 'low',
      powerPreference: 'high-performance',
      alpha: false
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0c1117);

    // Low-FOV (34 deg) telephoto isometric camera for crisp medieval silhouette readability on mobile
    this.camera = new THREE.PerspectiveCamera(34, this.viewportW / this.viewportH, 1, 140);

    // Single Directional Sun + Hemisphere Ambient (mobile GPU budget)
    const hemi = new THREE.HemisphereLight(0xdbeafe, 0x3b4d2b, 0.85);
    this.scene.add(hemi);

    this.sunLight = new THREE.DirectionalLight(0xfff5db, 1.45);
    this.sunLight.position.set(22, 42, 18);
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 110;
    const d = 34;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0008;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.assets = new AssetManager();
    this.terrain = new TerrainRenderer(sim.map, sim.fog);
    this.scene.add(this.terrain.mesh);

    // 1. Instanced Environment Props (Trees, Berries, Gold, Stone -> 5 draw calls total!)
    const propCaps: Record<ResourceNodeKind, number> = {
      pine_tree: 240,
      oak_tree: 240,
      berry_bush: 32,
      gold_mine: 40,
      stone_quarry: 32,
      farm_plot: 1
    };
    for (const kind of PROP_KINDS) {
      const geo = this.assets.propGeometries.get(kind)!;
      const im = new THREE.InstancedMesh(geo, this.assets.propMaterial, propCaps[kind]);
      im.frustumCulled = false;
      im.count = 0;
      this.scene.add(im);
      this.propMeshes.set(kind, im);
    }

    // 2. Instanced Units (5 archetypes x 2 teams -> 10 draw calls max!)
    for (const team of [0, 1] as TeamId[]) {
      for (const ut of UNIT_TYPES) {
        const key = `${team}_${ut}`;
        const im = new THREE.InstancedMesh(this.assets.unitGeometries.get(ut)!, this.assets.teamMaterials[team], 120);
        im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        im.frustumCulled = false;
        im.count = 0;
        this.scene.add(im);
        this.unitMeshes.set(key, im);
      }
    }

    // 3. Instanced Buildings (7 complete types + 3 construction stages x 2 teams)
    for (const team of [0, 1] as TeamId[]) {
      for (const bt of BUILDING_TYPES) {
        const key = `${team}_${bt}_complete`;
        const im = new THREE.InstancedMesh(
          this.assets.getBuildingGeometry(bt, 'complete'),
          this.assets.teamMaterials[team],
          24
        );
        im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        im.frustumCulled = false;
        im.count = 0;
        this.scene.add(im);
        this.buildingMeshes.set(key, im);
      }
      for (const stage of ['foundation', 'scaffold', 'rubble'] as ConstructionStage[]) {
        const key = `${team}_stage_${stage}`;
        const im = new THREE.InstancedMesh(
          this.assets.getBuildingGeometry('house', stage),
          this.assets.teamMaterials[team],
          24
        );
        im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        im.frustumCulled = false;
        im.count = 0;
        this.scene.add(im);
        this.buildingMeshes.set(key, im);
      }
    }

    // 4. Instanced Baked Contact Blob Shadows (1 draw call for all units + buildings!)
    const shadowGeo = new THREE.PlaneGeometry(1, 1);
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: this.createBlobShadowTexture(),
      transparent: true,
      opacity: 0.42,
      depthWrite: false
    });
    this.shadowMesh = new THREE.InstancedMesh(shadowGeo, shadowMat, 320);
    this.shadowMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.shadowMesh.frustumCulled = false;
    this.shadowMesh.count = 0;
    this.scene.add(this.shadowMesh);

    // 5. Instanced Crisp Selection Rings (1 draw call!)
    const ringGeo = new THREE.RingGeometry(0.42, 0.54, 24);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.92,
      depthWrite: false
    });
    this.selectionRingMesh = new THREE.InstancedMesh(ringGeo, ringMat, 128);
    this.selectionRingMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.selectionRingMesh.frustumCulled = false;
    this.selectionRingMesh.count = 0;
    this.scene.add(this.selectionRingMesh);

    // 6. Instanced Parabolic Arrows (1 draw call!)
    const arrowGeo = new THREE.CylinderGeometry(0.025, 0.025, 0.62, 4);
    arrowGeo.rotateX(Math.PI / 2);
    const arrowMat = new THREE.MeshBasicMaterial({ color: 0xfef3c7 });
    this.projectileMesh = new THREE.InstancedMesh(arrowGeo, arrowMat, 96);
    this.projectileMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.projectileMesh.frustumCulled = false;
    this.projectileMesh.count = 0;
    this.scene.add(this.projectileMesh);

    // 7. Building Rally Line
    this.rallyLinePositions = new Float32Array(6);
    const rallyGeo = new THREE.BufferGeometry();
    rallyGeo.setAttribute('position', new THREE.BufferAttribute(this.rallyLinePositions, 3));
    const rallyMat = new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85 });
    this.rallyLine = new THREE.Line(rallyGeo, rallyMat);
    this.rallyLine.visible = false;
    this.rallyLine.frustumCulled = false;
    this.scene.add(this.rallyLine);

    // 8. Building Placement Ghost
    this.ghostMesh = new THREE.Mesh(
      this.assets.getBuildingGeometry('house', 'complete'),
      this.assets.ghostValidMaterial
    );
    this.ghostMesh.visible = false;
    this.scene.add(this.ghostMesh);

    // 9. Strict Pooled VFX
    this.vfx = new VfxPool(this.scene, popupContainer);

    this.applyQuality(quality);
    this.resize(this.viewportW, this.viewportH);
    this.updateCameraTransform();

    // Asynchronously swap in any exported Blender .glb assets from /public/models/
    void this.assets.tryLoadExternalGlbs(() => this.rebindExternalGeometries());
  }

  private rebindExternalGeometries(): void {
    for (const kind of PROP_KINDS) {
      const mesh = this.propMeshes.get(kind);
      const geo = this.assets.propGeometries.get(kind);
      if (mesh && geo) mesh.geometry = geo;
    }
    for (const team of [0, 1] as TeamId[]) {
      for (const ut of UNIT_TYPES) {
        const mesh = this.unitMeshes.get(`${team}_${ut}`);
        const geo = this.assets.unitGeometries.get(ut);
        if (mesh && geo) mesh.geometry = geo;
      }
      for (const bt of BUILDING_TYPES) {
        const mesh = this.buildingMeshes.get(`${team}_${bt}_complete`);
        const geo = this.assets.getBuildingGeometry(bt, 'complete');
        if (mesh && geo) mesh.geometry = geo;
      }
    }
  }

  private createBlobShadowTexture(): THREE.CanvasTexture {
    const size = 64;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
    grad.addColorStop(0, 'rgba(0,0,0,0.9)');
    grad.addColorStop(0.55, 'rgba(0,0,0,0.45)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
    const tex = new THREE.CanvasTexture(canvas);
    tex.needsUpdate = true;
    return tex;
  }

  public applyQuality(quality: GraphicsQuality): void {
    const maxDpr = quality === 'low' ? 1.0 : quality === 'medium' ? 1.25 : 1.5;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
    const shadowsOn = quality === 'high';
    this.renderer.shadowMap.enabled = shadowsOn;
    this.renderer.shadowMap.type = THREE.BasicShadowMap;
    this.sunLight.castShadow = shadowsOn;
  }

  public resize(width: number, height: number): void {
    this.viewportW = Math.max(1, width);
    this.viewportH = Math.max(1, height);
    this.camera.aspect = this.viewportW / this.viewportH;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(this.viewportW, this.viewportH, false);

    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    this.hpCanvas.width = Math.round(this.viewportW * dpr);
    this.hpCanvas.height = Math.round(this.viewportH * dpr);
    this.hpCanvas.style.width = `${this.viewportW}px`;
    this.hpCanvas.style.height = `${this.viewportH}px`;
    this.hpCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  public focusCameraOn(x: number, z: number): void {
    this.camTarget.x = Math.max(4, Math.min(MAP_SIZE - 4, x));
    this.camTarget.z = Math.max(4, Math.min(MAP_SIZE - 4, z));
    this.camVelX = 0;
    this.camVelZ = 0;
    this.updateCameraTransform();
  }

  public panCameraByScreenDelta(dxPx: number, dyPx: number): void {
    // Convert screen pixels to isometric ground-plane movement along camera right/forward axes
    const scale = (this.camZoom / this.viewportH) * 1.15;
    // Camera looks from (-x, +y, +z) toward (+x, 0, -z):
    // Right vector on XZ plane is (0.707, 0.707), Forward-up on XZ plane is (0.707, -0.707)
    const rightX = 0.7071;
    const rightZ = 0.7071;
    const upX = 0.7071;
    const upZ = -0.7071;

    const moveX = (-dxPx * rightX + dyPx * upX) * scale;
    const moveZ = (-dxPx * rightZ + dyPx * upZ) * scale;

    this.camTarget.x = Math.max(3, Math.min(MAP_SIZE - 3, this.camTarget.x + moveX));
    this.camTarget.z = Math.max(3, Math.min(MAP_SIZE - 3, this.camTarget.z + moveZ));
    this.camVelX = moveX * 12;
    this.camVelZ = moveZ * 12;
  }

  public zoomCamera(delta: number): void {
    this.camZoom = Math.max(12, Math.min(36, this.camZoom + delta));
  }

  public updateCamera(dt: number): void {
    if (Math.abs(this.camVelX) > 0.01 || Math.abs(this.camVelZ) > 0.01) {
      this.camTarget.x = Math.max(3, Math.min(MAP_SIZE - 3, this.camTarget.x + this.camVelX * dt));
      this.camTarget.z = Math.max(3, Math.min(MAP_SIZE - 3, this.camTarget.z + this.camVelZ * dt));
      const damping = Math.exp(-8.5 * dt);
      this.camVelX *= damping;
      this.camVelZ *= damping;
    }
    this.updateCameraTransform();
  }

  private updateCameraTransform(): void {
    this.camera.position.copy(this.camTarget).addScaledVector(this.isoDir, this.camZoom);
    this.camera.lookAt(this.camTarget);
    this.camera.updateMatrixWorld();

    // Keep shadow frustum centered near camera view
    this.sunLight.position.set(this.camTarget.x + 16, 38, this.camTarget.z + 12);
    this.sunLight.target.position.copy(this.camTarget);
    this.sunLight.target.updateMatrixWorld();
  }

  public screenToWorld(clientX: number, clientY: number): Vec2 | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.tmpNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.tmpNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.tmpNdc, this.camera);
    if (this.raycaster.ray.intersectPlane(this.groundPlane, this.tmpVec)) {
      return { x: this.tmpVec.x, z: this.tmpVec.z };
    }
    return null;
  }

  public worldToScreen(x: number, y: number, z: number): { x: number; y: number; inFront: boolean } {
    this.tmpVec.set(x, y, z).project(this.camera);
    return {
      x: (this.tmpVec.x * 0.5 + 0.5) * this.viewportW,
      y: (-this.tmpVec.y * 0.5 + 0.5) * this.viewportH,
      inFront: this.tmpVec.z <= 1
    };
  }

  public getViewportWorldCorners(): Vec2[] {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const pts: Array<[number, number]> = [
      [rect.left, rect.top],
      [rect.right, rect.top],
      [rect.right, rect.bottom],
      [rect.left, rect.bottom]
    ];
    const corners: Vec2[] = [];
    for (const [sx, sy] of pts) {
      const w = this.screenToWorld(sx, sy);
      if (w) corners.push(w);
    }
    return corners;
  }

  public updateBuildGhost(type: BuildingType | null, tileX: number, tileZ: number, valid: boolean, sim: SimulationEngine): void {
    if (!type) {
      this.ghostMesh.visible = false;
      this.ghostType = null;
      return;
    }
    if (this.ghostType !== type) {
      this.ghostType = type;
      this.ghostMesh.geometry = this.assets.getBuildingGeometry(type, 'complete');
    }
    const def = BUILDING_DEFS[type];
    const cx = tileX + def.footprint / 2;
    const cz = tileZ + def.footprint / 2;
    const h = sim.getTerrainHeight(cx, cz);
    this.ghostMesh.position.set(cx, h + 0.05, cz);
    this.ghostMesh.material = valid ? this.assets.ghostValidMaterial : this.assets.ghostInvalidMaterial;
    this.ghostMesh.visible = true;
  }

  // ==================== 60 FPS RENDER FRAME ====================

  public render(
    sim: SimulationEngine,
    alpha: number,
    dt: number,
    selectedUnitIds: Set<number>,
    selectedBuildingId: number | null
  ): void {
    this.updateCamera(dt);
    this.terrain.syncFog(sim.fog);

    // 1. Update Instanced Props (trees, berries, gold, stone) when changed or fog reveals new props
    this.syncProps(sim);

    // 2. Update Instanced Units + Contact Shadows + Selection Rings
    let shadowCount = 0;
    let ringCount = 0;
    const hpDrawQueue: Array<{ x: number; y: number; z: number; hp: number; maxHp: number; team: TeamId; width: number }> = [];

    const unitCounts = new Map<string, number>();
    for (const team of [0, 1] as TeamId[]) {
      for (const ut of UNIT_TYPES) unitCounts.set(`${team}_${ut}`, 0);
    }

    for (let i = 0; i < sim.units.length; i++) {
      const u = sim.units[i];
      if (u.state === 'dead' || u.state === 'garrisoned') continue;
      // Hide enemy units outside Visible Fog of War
      if (u.team === 1 && !sim.fog.isVisible(u.x, u.z)) continue;

      // Smooth 60 FPS transform interpolation between 20 Hz simulation ticks
      const ix = u.prevX + (u.x - u.prevX) * alpha;
      const iz = u.prevZ + (u.z - u.prevZ) * alpha;
      const iy = sim.getTerrainHeight(ix, iz);

      // Procedural walk / work / attack animations via matrix transform (zero skinned-mesh cost!)
      let bobY = 0;
      let pitch = 0;
      let roll = 0;
      const isMoving = Math.hypot(u.x - u.prevX, u.z - u.prevZ) > 0.004;
      if (isMoving) {
        bobY = Math.abs(Math.sin(u.animTime * 11)) * 0.09;
        roll = Math.sin(u.animTime * 11) * 0.08;
      } else if (u.state === 'gathering' || u.state === 'building') {
        pitch = Math.sin(u.animTime * 9) * 0.24;
      } else if (u.state === 'attacking') {
        pitch = Math.max(0, Math.sin(u.animTime * 10)) * 0.28;
      }

      const ageScale = sim.players[u.team].age === 3 && u.type !== 'villager' ? 1.12 : 1.0;

      const key = `${u.team}_${u.type}`;
      const mesh = this.unitMeshes.get(key)!;
      const idx = unitCounts.get(key)!;
      if (idx < mesh.instanceMatrix.count) {
        this.dummy.position.set(ix, iy + bobY, iz);
        this.dummy.rotation.set(pitch, u.facing, roll);
        this.dummy.scale.setScalar(ageScale);
        this.dummy.updateMatrix();
        mesh.setMatrixAt(idx, this.dummy.matrix);
        unitCounts.set(key, idx + 1);
      }

      // Contact blob shadow
      if (shadowCount < this.shadowMesh.instanceMatrix.count) {
        const sScale = u.type === 'scout' ? 1.1 : 0.72;
        this.dummy.position.set(ix, iy + 0.03, iz);
        this.dummy.rotation.set(0, 0, 0);
        this.dummy.scale.set(sScale, 1, sScale);
        this.dummy.updateMatrix();
        this.shadowMesh.setMatrixAt(shadowCount++, this.dummy.matrix);
      }

      const isSelected = selectedUnitIds.has(u.id);
      if (isSelected && ringCount < this.selectionRingMesh.instanceMatrix.count) {
        const rScale = u.type === 'scout' ? 1.2 : 0.88;
        this.dummy.position.set(ix, iy + 0.06, iz);
        this.dummy.rotation.set(0, 0, 0);
        this.dummy.scale.set(rScale, 1, rScale);
        this.dummy.updateMatrix();
        this.selectionRingMesh.setMatrixAt(ringCount++, this.dummy.matrix);
      }

      if (isSelected || u.hp < u.maxHp) {
        hpDrawQueue.push({
          x: ix,
          y: iy + (u.type === 'scout' ? 1.55 : 1.15),
          z: iz,
          hp: u.hp,
          maxHp: u.maxHp,
          team: u.team,
          width: u.type === 'scout' ? 30 : 24
        });
      }
    }

    for (const [key, count] of unitCounts) {
      const mesh = this.unitMeshes.get(key)!;
      mesh.count = count;
      if (count > 0) mesh.instanceMatrix.needsUpdate = true;
    }

    // 3. Update Instanced Buildings (Foundation -> Scaffold -> Complete -> Rubble)
    const bldCounts = new Map<string, number>();
    for (const k of this.buildingMeshes.keys()) bldCounts.set(k, 0);
    this.rallyLine.visible = false;

    for (let i = 0; i < sim.buildings.length; i++) {
      const b = sim.buildings[i];
      if (b.team === 1 && !b.lastSeenByPlayer && !sim.fog.isVisible(b.x, b.z)) continue;

      const by = sim.getTerrainHeight(b.x, b.z);
      let key: string;
      let scaleXZ = 1;
      let scaleY = 1;

      if (b.hp <= 0) {
        key = `${b.team}_stage_rubble`;
        scaleXZ = b.footprint;
        scaleY = 1;
      } else if (!b.complete) {
        const stage: ConstructionStage = b.buildProgress < 0.5 ? 'foundation' : 'scaffold';
        key = `${b.team}_stage_${stage}`;
        scaleXZ = b.footprint;
        scaleY = 0.85 + b.buildProgress * 0.45;
      } else {
        key = `${b.team}_${b.type}_complete`;
        // Visual Town Center upgrade across Ages (Dark -> Feudal -> Castle)
        if (b.type === 'town_center') {
          const age = sim.players[b.team].age;
          scaleY = age === 1 ? 0.92 : age === 2 ? 1.04 : 1.18;
          scaleXZ = age === 3 ? 1.06 : 1.0;
        }
      }

      const mesh = this.buildingMeshes.get(key);
      if (mesh) {
        const idx = bldCounts.get(key) ?? 0;
        if (idx < mesh.instanceMatrix.count) {
          this.dummy.position.set(b.x, by, b.z);
          this.dummy.rotation.set(0, 0, 0);
          this.dummy.scale.set(scaleXZ, scaleY, scaleXZ);
          this.dummy.updateMatrix();
          mesh.setMatrixAt(idx, this.dummy.matrix);
          bldCounts.set(key, idx + 1);
        }
      }

      if (b.hp > 0 && b.type !== 'farm' && shadowCount < this.shadowMesh.instanceMatrix.count) {
        this.dummy.position.set(b.x, by + 0.025, b.z);
        this.dummy.rotation.set(0, 0, 0);
        this.dummy.scale.set(b.footprint * 1.15, 1, b.footprint * 1.15);
        this.dummy.updateMatrix();
        this.shadowMesh.setMatrixAt(shadowCount++, this.dummy.matrix);
      }

      const isSelected = selectedBuildingId === b.id && b.hp > 0;
      if (isSelected && ringCount < this.selectionRingMesh.instanceMatrix.count) {
        this.dummy.position.set(b.x, by + 0.06, b.z);
        this.dummy.rotation.set(0, 0, 0);
        this.dummy.scale.set(b.footprint * 1.25, 1, b.footprint * 1.25);
        this.dummy.updateMatrix();
        this.selectionRingMesh.setMatrixAt(ringCount++, this.dummy.matrix);

        // Render rally point line for production buildings
        if (b.team === 0 && BUILDING_DEFS[b.type].trains.length > 0) {
          const ry = sim.getTerrainHeight(b.rallyPoint.x, b.rallyPoint.z);
          this.rallyLinePositions[0] = b.x;
          this.rallyLinePositions[1] = by + 0.4;
          this.rallyLinePositions[2] = b.z;
          this.rallyLinePositions[3] = b.rallyPoint.x;
          this.rallyLinePositions[4] = ry + 0.25;
          this.rallyLinePositions[5] = b.rallyPoint.z;
          (this.rallyLine.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
          this.rallyLine.visible = true;
        }
      }

      if (b.hp > 0 && (isSelected || b.hp < b.maxHp || !b.complete)) {
        hpDrawQueue.push({
          x: b.x,
          y: by + (b.type === 'town_center' ? 3.2 : 2.1),
          z: b.z,
          hp: b.hp,
          maxHp: b.maxHp,
          team: b.team,
          width: b.footprint * 14
        });
      }
    }

    for (const [key, count] of bldCounts) {
      const mesh = this.buildingMeshes.get(key)!;
      mesh.count = count;
      if (count > 0) mesh.instanceMatrix.needsUpdate = true;
    }

    // Flush shadow & selection ring instanced counts
    this.shadowMesh.count = shadowCount;
    if (shadowCount > 0) this.shadowMesh.instanceMatrix.needsUpdate = true;

    this.selectionRingMesh.count = ringCount;
    if (ringCount > 0) this.selectionRingMesh.instanceMatrix.needsUpdate = true;

    // 4. Update Instanced Parabolic Projectiles
    let projCount = 0;
    for (let i = 0; i < sim.projectiles.length; i++) {
      const p = sim.projectiles[i];
      if (!p.active) continue;
      if (!sim.fog.isVisible(p.x, p.z) && p.team === 1) continue;

      // Orient arrow tangent to parabolic trajectory
      const t = Math.min(0.99, p.progress);
      const nextT = Math.min(1, t + 0.05);
      const nx = p.startX + (p.targetX - p.startX) * nextT;
      const nz = p.startZ + (p.targetZ - p.startZ) * nextT;
      const ny = p.startY + (p.targetY - p.startY) * nextT + 4 * p.arcHeight * nextT * (1 - nextT);

      this.dummy.position.set(p.x, p.y, p.z);
      this.lookDir.set(nx, ny, nz);
      this.dummy.up.copy(this.upVec);
      this.dummy.lookAt(this.lookDir);
      this.dummy.scale.set(1, 1, 1);
      this.dummy.updateMatrix();
      this.projectileMesh.setMatrixAt(projCount++, this.dummy.matrix);
    }
    this.projectileMesh.count = projCount;
    if (projCount > 0) this.projectileMesh.instanceMatrix.needsUpdate = true;

    // 5. Update pooled VFX & floating popups
    this.vfx.update(dt, this.camera, this.viewportW, this.viewportH);

    // 6. Render WebGL Scene
    this.renderer.render(this.scene, this.camera);

    // 7. Render crisp 2D health bars (0 WebGL draw calls)
    this.renderHealthBars(hpDrawQueue);
  }

  private syncProps(sim: SimulationEngine): void {
    // Re-evaluate prop instances so newly explored trees/mines appear seamlessly
    const counts = new Map<ResourceNodeKind, number>();
    for (const k of PROP_KINDS) counts.set(k, 0);

    for (let i = 0; i < sim.resources.length; i++) {
      const r = sim.resources[i];
      if (r.depleted) continue;
      if (!sim.fog.isExplored(r.x, r.z)) continue;

      const mesh = this.propMeshes.get(r.kind);
      if (!mesh) continue;
      const idx = counts.get(r.kind)!;
      if (idx >= mesh.instanceMatrix.count) continue;

      const h = sim.getTerrainHeight(r.x, r.z);
      const remainRatio = 0.55 + 0.45 * (r.amount / r.maxAmount);
      this.dummy.position.set(r.x, h, r.z);
      this.dummy.rotation.set(0, r.rotation, 0);
      this.dummy.scale.set(r.scale, r.scale * remainRatio, r.scale);
      this.dummy.updateMatrix();
      mesh.setMatrixAt(idx, this.dummy.matrix);
      counts.set(r.kind, idx + 1);
    }

    for (const k of PROP_KINDS) {
      const mesh = this.propMeshes.get(k)!;
      const c = counts.get(k)!;
      mesh.count = c;
      if (c > 0) mesh.instanceMatrix.needsUpdate = true;
    }
    sim.resourcesDirty = false;
  }

  private renderHealthBars(
    items: Array<{ x: number; y: number; z: number; hp: number; maxHp: number; team: TeamId; width: number }>
  ): void {
    const ctx = this.hpCtx;
    ctx.clearRect(0, 0, this.viewportW, this.viewportH);
    if (items.length === 0) return;

    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      this.tmpVec2.set(it.x, it.y, it.z).project(this.camera);
      if (this.tmpVec2.z > 1) continue;
      const sx = (this.tmpVec2.x * 0.5 + 0.5) * this.viewportW;
      const sy = (-this.tmpVec2.y * 0.5 + 0.5) * this.viewportH;
      if (sx < -40 || sx > this.viewportW + 40 || sy < -20 || sy > this.viewportH + 20) continue;

      const w = it.width;
      const h = 4;
      const ratio = Math.max(0, Math.min(1, it.hp / it.maxHp));
      const x0 = Math.round(sx - w / 2);
      const y0 = Math.round(sy);

      ctx.fillStyle = 'rgba(0,0,0,0.75)';
      ctx.fillRect(x0 - 1, y0 - 1, w + 2, h + 2);

      if (it.team === 0) {
        ctx.fillStyle = ratio > 0.5 ? '#22c55e' : ratio > 0.25 ? '#eab308' : '#ef4444';
      } else {
        ctx.fillStyle = '#ef4444';
      }
      ctx.fillRect(x0, y0, Math.round(w * ratio), h);
    }
  }

  public getRenderStats(): { drawCalls: number; triangles: number } {
    return {
      drawCalls: this.renderer.info.render.calls,
      triangles: this.renderer.info.render.triangles
    };
  }

  public pickEntityAtWorld(
    sim: SimulationEngine,
    wx: number,
    wz: number
  ): { kind: 'unit'; unit: UnitEntity } | { kind: 'building'; building: BuildingEntity } | { kind: 'resource'; resourceId: number } | null {
    // 1. Units (highest tap priority with generous mobile hit radius)
    let bestUnit: UnitEntity | null = null;
    let bestUDist = 1.05;
    for (const u of sim.units) {
      if (u.state === 'dead' || u.state === 'garrisoned') continue;
      if (u.team === 1 && !sim.fog.isVisible(u.x, u.z)) continue;
      const d = Math.hypot(u.x - wx, u.z - wz);
      if (d < bestUDist) {
        bestUDist = d;
        bestUnit = u;
      }
    }
    if (bestUnit) return { kind: 'unit', unit: bestUnit };

    // 2. Buildings
    for (const b of sim.buildings) {
      if (b.hp <= 0) continue;
      if (b.team === 1 && !b.lastSeenByPlayer && !sim.fog.isVisible(b.x, b.z)) continue;
      const half = b.footprint * 0.55;
      if (Math.abs(wx - b.x) <= half && Math.abs(wz - b.z) <= half) {
        return { kind: 'building', building: b };
      }
    }

    // 3. Resources
    let bestResId: number | null = null;
    let bestRDist = 0.95;
    for (const r of sim.resources) {
      if (r.depleted || !sim.fog.isExplored(r.x, r.z)) continue;
      const d = Math.hypot(r.x - wx, r.z - wz);
      if (d < bestRDist) {
        bestRDist = d;
        bestResId = r.id;
      }
    }
    if (bestResId !== null) return { kind: 'resource', resourceId: bestResId };

    return null;
  }

  public dispose(): void {
    this.terrain.dispose();
    this.assets.dispose();
    this.renderer.dispose();
  }
}
