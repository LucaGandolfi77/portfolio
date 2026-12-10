import * as THREE from 'three';
import {
  BUILDING_DEFS,
  BUILDING_RENDER_HEIGHT,
  GRID_SIZE,
  PLAYER_COLORS_HEX,
  TILE_SIZE,
  UNIT_DEFS,
  UNIT_RENDER_HEIGHT,
  WORLD_SIZE,
} from '../core/config';
import { clamp } from '../core/math';
import type {
  Building,
  BuildingKind,
  GameEvent,
  Owner,
  ResourceNode,
  Unit,
  UnitKind,
} from '../core/types';
import type { World } from '../sim/World';
import { AssetLibrary } from './assets';
import { CameraRig, sceneToTile, tileToScene } from './CameraRig';
import { createAssetMaterial, createBlobShadowTexture, selectionColor } from './materials';
import {
  BUILDING_STAGES,
  buildingAssetKey,
  type AssetKey,
  type BuildingStage,
} from './procedural';
import { Terrain } from './Terrain';

export type Quality = 'low' | 'medium' | 'high';

export interface RenderSelection {
  units: Set<number>;
  buildings: Set<number>;
}

export interface RendererStats {
  fps: number;
  calls: number;
  triangles: number;
}

class InstanceBucket {
  readonly mesh: THREE.InstancedMesh;
  count = 0;
  private readonly team: THREE.InstancedBufferAttribute;
  private readonly tint: THREE.InstancedBufferAttribute;
  private readonly capacity: number;

  constructor(geometry: THREE.BufferGeometry, material: THREE.Material, capacity: number) {
    this.capacity = capacity;
    this.mesh = new THREE.InstancedMesh(geometry, material, capacity);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = false;
    this.mesh.receiveShadow = false;
    this.team = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 3), 3);
    this.tint = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 3), 3);
    this.team.setUsage(THREE.DynamicDrawUsage);
    this.tint.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('aTeamColor', this.team);
    geometry.setAttribute('aTint', this.tint);
  }

  reset(): void {
    this.count = 0;
  }

  add(matrix: THREE.Matrix4, teamColor: THREE.Color, tint: THREE.Color): void {
    if (this.count >= this.capacity) return;
    const index = this.count++;
    this.mesh.setMatrixAt(index, matrix);
    this.team.setXYZ(index, teamColor.r, teamColor.g, teamColor.b);
    this.tint.setXYZ(index, tint.r, tint.g, tint.b);
  }

  finish(): void {
    this.mesh.count = this.count;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.team.needsUpdate = true;
    this.tint.needsUpdate = true;
  }
}

interface Marker {
  x: number;
  z: number;
  start: number;
}

class ParticleSystem {
  private readonly mesh: THREE.InstancedMesh;
  private readonly capacity = 220;
  private particles: Array<{
    x: number;
    y: number;
    z: number;
    vx: number;
    vy: number;
    vz: number;
    life: number;
    maxLife: number;
    size: number;
    color: THREE.Color;
  }> = [];
  private readonly dummy = new THREE.Object3D();
  private readonly material: THREE.MeshBasicMaterial;

  constructor(scene: THREE.Scene) {
    const geometry = new THREE.TetrahedronGeometry(0.13, 0);
    this.material = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      vertexColors: false,
    });
    this.mesh = new THREE.InstancedMesh(geometry, this.material, this.capacity);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.mesh.renderOrder = 8;
    scene.add(this.mesh);
  }

  burst(x: number, z: number, groundY: number, type: GameEvent extends never ? never : string): void {
    let colors: number[] = [0xb58852, 0x8c6139];
    let count = 5;
    let speed = 1.8;
    let upward = 2.4;
    switch (type) {
      case 'wood':
        colors = [0x8b6039, 0xb07a45, 0x5d3f27];
        count = 6;
        break;
      case 'stone':
        colors = [0x8d8e84, 0xb2b3a8, 0x65675f];
        count = 6;
        break;
      case 'hit':
        colors = [0xf2c96a, 0xe16f48, 0xffffff];
        count = 5;
        speed = 2.4;
        upward = 2.2;
        break;
      case 'death':
        colors = [0x3a3128, 0x8b4b3b, 0xa9a29a];
        count = 10;
        speed = 2.8;
        upward = 2.1;
        break;
      case 'dust':
        colors = [0xb69b72, 0x927a5c, 0x6b5c48];
        count = 5;
        speed = 1.2;
        upward = 1.4;
        break;
      case 'sparkle':
        colors = [0xffe28a, 0xfff6d2, 0xe8bc55];
        count = 5;
        speed = 1.6;
        break;
      default:
        break;
    }
    for (let i = 0; i < count; i++) {
      if (this.particles.length >= this.capacity) this.particles.shift();
      const angle = Math.random() * Math.PI * 2;
      const horizontal = Math.random() * speed;
      const life = 0.55 + Math.random() * 0.55;
      this.particles.push({
        x: x + (Math.random() - 0.5) * 0.3,
        y: groundY + 0.4 + Math.random() * 0.5,
        z: z + (Math.random() - 0.5) * 0.3,
        vx: Math.cos(angle) * horizontal,
        vy: upward * (0.5 + Math.random() * 0.8),
        vz: Math.sin(angle) * horizontal,
        life,
        maxLife: life,
        size: 0.6 + Math.random() * 0.9,
        color: new THREE.Color(colors[Math.floor(Math.random() * colors.length)]!).convertSRGBToLinear(),
      });
    }
  }

  update(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i]!;
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy -= 7.5 * dt;
      p.x += p.vx * dt;
      p.z += p.vz * dt;
      p.y += p.vy * dt;
      if (p.y < 0.06) {
        p.y = 0.06;
        p.vy *= -0.25;
        p.vx *= 0.7;
        p.vz *= 0.7;
      }
    }
    const count = Math.min(this.particles.length, this.capacity);
    for (let i = 0; i < count; i++) {
      const p = this.particles[i]!;
      const progress = p.life / p.maxLife;
      const scale = p.size * (0.45 + progress * 0.9);
      this.dummy.position.set(p.x, p.y, p.z);
      this.dummy.rotation.set(p.x * 3.1 + p.z, p.z * 2.7, p.life * 7);
      this.dummy.scale.setScalar(scale * progress + 0.08);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
      this.mesh.setColorAt(i, p.color);
    }
    this.mesh.count = count;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  clear(): void {
    this.particles.length = 0;
    this.mesh.count = 0;
  }

  dispose(): void {
    this.clear();
    this.mesh.dispose();
    this.mesh.geometry.dispose();
    this.material.dispose();
  }
}

export class SceneRenderer {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly cameraRig = new CameraRig();
  readonly terrain: Terrain;
  private readonly container: HTMLElement;
  private readonly world: World;
  private readonly assets: AssetLibrary;
  private readonly assetMaterial: THREE.MeshLambertMaterial;
  private readonly unitBuckets = new Map<UnitKind, InstanceBucket>();
  private readonly nodeBuckets = new Map<string, InstanceBucket>();
  private readonly buildingBuckets = new Map<string, InstanceBucket>();
  private ageBannerBucket!: InstanceBucket;
  private readonly selectionRings: THREE.InstancedMesh;
  private readonly selectionMaterial: THREE.MeshBasicMaterial;
  private readonly blobShadows: THREE.InstancedMesh;
  private readonly blobMaterial: THREE.MeshBasicMaterial;
  private readonly arrowMesh: THREE.InstancedMesh;
  private readonly arrowMaterial: THREE.MeshBasicMaterial;
  private readonly particles: ParticleSystem;
  private readonly moveMarkers: THREE.InstancedMesh;
  private readonly attackMarkers: THREE.InstancedMesh;
  private readonly healthMesh: THREE.Mesh;
  private readonly healthGeometry: THREE.BufferGeometry;
  private readonly healthPositions: number[] = [];
  private readonly healthColors: number[] = [];
  private readonly ghostMesh: THREE.Mesh;
  private readonly ghostMaterial: THREE.MeshBasicMaterial;
  private readonly ghostOutline: THREE.LineSegments;
  private readonly ghostOutlineMaterial: THREE.LineBasicMaterial;
  private readonly ghostFootprint: THREE.Mesh;
  private readonly ghostFootprintMaterial: THREE.MeshBasicMaterial;
  private ghostKind: BuildingKind | null = null;
  private ghostVisible = false;
  private ghostValid = true;

  private readonly unitTeamColors: [THREE.Color, THREE.Color];
  private readonly nodeFogTint = new THREE.Color(0.66, 0.7, 0.7);
  private readonly fullTint = new THREE.Color(1, 1, 1);
  private readonly exploredTint = new THREE.Color(0.46, 0.52, 0.58);
  private readonly dummy = new THREE.Object3D();
  private readonly cameraRight = new THREE.Vector3();
  private readonly cameraUp = new THREE.Vector3();
  private readonly heightLookup = new Map<string, number>();
  private readonly moveMarkerList: Marker[] = [];
  private readonly attackMarkerList: Marker[] = [];
  private clock = 0;
  private quality: Quality;
  private resizeObserver: ResizeObserver | null = null;
  private frames = 0;
  private fpsClock = 0;
  private fps = 60;
  private lastFogVersion = -1;
  private particlesEnabled = true;

  constructor(container: HTMLElement, world: World, assets: AssetLibrary, quality: Quality = 'medium') {
    this.container = container;
    this.world = world;
    this.assets = assets;
    this.quality = quality;
    this.renderer = new THREE.WebGLRenderer({
      antialias: false,
      alpha: false,
      powerPreference: 'high-performance',
      stencil: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.16;
    this.renderer.setClearColor(0x0a1210, 1);
    this.renderer.domElement.setAttribute('aria-label', 'Crown and Keep battlefield');
    this.renderer.domElement.className = 'game-canvas';
    container.appendChild(this.renderer.domElement);
    this.scene.background = new THREE.Color(0x0a1210);
    this.scene.fog = new THREE.Fog(0x0a1210, 105, 190);

    this.unitTeamColors = [
      new THREE.Color(PLAYER_COLORS_HEX[0]).convertSRGBToLinear(),
      new THREE.Color(PLAYER_COLORS_HEX[1]).convertSRGBToLinear(),
    ];

    this.terrain = new Terrain(world.map, this.scene);
    this.assetMaterial = createAssetMaterial();
    this.createLights();
    this.createAssetBuckets();
    this.particles = new ParticleSystem(this.scene);

    this.selectionMaterial = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    const ringGeometry = new THREE.RingGeometry(0.57, 0.74, 22);
    ringGeometry.rotateX(-Math.PI / 2);
    this.selectionRings = new THREE.InstancedMesh(ringGeometry, this.selectionMaterial, 160);
    this.selectionRings.frustumCulled = false;
    this.selectionRings.count = 0;
    this.selectionRings.renderOrder = 3;
    this.scene.add(this.selectionRings);

    this.blobMaterial = new THREE.MeshBasicMaterial({
      map: createBlobShadowTexture(),
      transparent: true,
      opacity: 0.5,
      color: 0x000000,
      depthWrite: false,
      toneMapped: false,
    });
    const shadowGeometry = new THREE.PlaneGeometry(1, 1);
    shadowGeometry.rotateX(-Math.PI / 2);
    this.blobShadows = new THREE.InstancedMesh(shadowGeometry, this.blobMaterial, 720);
    this.blobShadows.frustumCulled = false;
    this.blobShadows.renderOrder = 1;
    this.blobShadows.count = 0;
    this.scene.add(this.blobShadows);

    this.arrowMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: true });
    this.arrowMesh = new THREE.InstancedMesh(this.createArrowGeometry(), this.arrowMaterial, 72);
    this.arrowMesh.frustumCulled = false;
    this.arrowMesh.count = 0;
    this.scene.add(this.arrowMesh);

    this.moveMarkers = this.createMarkerMesh(this.createChevronGeometry(), 0x68f0a3, 10);
    this.attackMarkers = this.createMarkerMesh(this.createRingGeometry(0.9, 1.06), 0xff5b48, 10);

    this.healthGeometry = new THREE.BufferGeometry();
    this.healthGeometry.setAttribute('position', new THREE.Float32BufferAttribute([], 3));
    this.healthGeometry.setAttribute('color', new THREE.Float32BufferAttribute([], 3));
    this.healthMesh = new THREE.Mesh(
      this.healthGeometry,
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0.96,
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    this.healthMesh.frustumCulled = false;
    this.healthMesh.renderOrder = 9;
    this.scene.add(this.healthMesh);

    this.ghostMaterial = new THREE.MeshBasicMaterial({
      color: 0x5ce68a,
      transparent: true,
      opacity: 0.3,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    this.ghostMesh = new THREE.Mesh(this.assets.get('house_complete'), this.ghostMaterial);
    this.ghostMesh.visible = false;
    this.scene.add(this.ghostMesh);
    this.ghostOutlineMaterial = new THREE.LineBasicMaterial({ color: 0x9dffba, transparent: true, opacity: 0.9 });
    this.ghostOutline = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)), this.ghostOutlineMaterial);
    this.ghostOutline.visible = false;
    this.scene.add(this.ghostOutline);
    this.ghostFootprintMaterial = new THREE.MeshBasicMaterial({
      color: 0x5ce68a,
      transparent: true,
      opacity: 0.18,
      depthWrite: false,
      toneMapped: false,
    });
    this.ghostFootprint = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.ghostFootprintMaterial);
    this.ghostFootprint.rotation.x = -Math.PI / 2;
    this.ghostFootprint.visible = false;
    this.scene.add(this.ghostFootprint);

    this.assetHeights();
    this.setQuality(quality);
    this.resize();
    this.cameraRig.focusTile(world.getPlayerStart().x, world.getPlayerStart().z, true);
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.resize());
      this.resizeObserver.observe(container);
    }
    window.addEventListener('resize', this.handleWindowResize);
  }

  private handleWindowResize = (): void => {
    this.resize();
  };

  private createLights(): void {
    const hemi = new THREE.HemisphereLight(0xd7efe0, 0x4a4533, 1.65);
    this.scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xffe4ba, 2.35);
    sun.position.set(-26, 42, -30);
    sun.target.position.set(0, 0, 0);
    this.scene.add(sun.target);
    this.scene.add(sun);
  }

  private assetHeights(): void {
    for (const [key, asset] of this.assets.geometries) {
      asset.geometry.computeBoundingBox();
      this.heightLookup.set(key, asset.geometry.boundingBox?.max.y ?? 1);
    }
  }

  private createAssetBuckets(): void {
    for (const kind of ['villager', 'militia', 'spearman', 'archer', 'scout'] as UnitKind[]) {
      const bucket = new InstanceBucket(this.assets.get(kind), this.assetMaterial, 150);
      this.unitBuckets.set(kind, bucket);
      this.scene.add(bucket.mesh);
    }
    for (const key of ['tree_pine', 'tree_oak', 'berry', 'gold', 'stone'] as const) {
      const bucket = new InstanceBucket(this.assets.get(key), this.assetMaterial, key.startsWith('tree') ? 520 : 160);
      this.nodeBuckets.set(key, bucket);
      this.scene.add(bucket.mesh);
    }
    for (const kind of [
      'towncenter',
      'house',
      'barracks',
      'archery',
      'stable',
      'lumbercamp',
      'miningcamp',
      'farm',
    ] as BuildingKind[]) {
      for (const stage of BUILDING_STAGES) {
        const key = buildingAssetKey(kind, stage);
        const bucket = new InstanceBucket(this.assets.get(key), this.assetMaterial, 26);
        this.buildingBuckets.set(key, bucket);
        this.scene.add(bucket.mesh);
      }
    }
    this.ageBannerBucket = new InstanceBucket(this.assets.get('agebanner'), this.assetMaterial, 24);
    this.scene.add(this.ageBannerBucket.mesh);
  }

  private createMarkerMesh(geometry: THREE.BufferGeometry, color: number, capacity: number): THREE.InstancedMesh {
    const material = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.8,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    geometry.rotateX(-Math.PI / 2);
    const mesh = new THREE.InstancedMesh(geometry, material, capacity);
    mesh.frustumCulled = false;
    mesh.count = 0;
    mesh.renderOrder = 4;
    const initial = new THREE.Color(color).convertSRGBToLinear();
    for (let i = 0; i < capacity; i++) mesh.setColorAt(i, initial);
    this.scene.add(mesh);
    return mesh;
  }

  private createChevronGeometry(): THREE.BufferGeometry {
    const positions = new Float32Array([
      -0.7, 0, 0.15, -0.35, 0, -0.45, -0.15, 0, -0.38,
      -0.7, 0, 0.15, -0.15, 0, -0.38, -0.5, 0, 0.38,
      0.35, 0, -0.45, 0.7, 0, 0.15, 0.5, 0, 0.38,
      0.35, 0, -0.45, 0.5, 0, 0.38, 0.15, 0, -0.38,
      0, 0, -0.6, 0.5, 0, 0.38, 0.15, 0, 0.2,
      0, 0, -0.6, 0.15, 0, 0.2, -0.15, 0, 0.2,
      0, 0, -0.6, -0.15, 0, 0.2, -0.5, 0, 0.38,
    ]);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.computeVertexNormals();
    return geometry;
  }

  private createRingGeometry(inner: number, outer: number): THREE.BufferGeometry {
    return new THREE.RingGeometry(inner, outer, 24, 1);
  }

  private createArrowGeometry(): THREE.BufferGeometry {
    const shaft = new THREE.BoxGeometry(0.055, 0.055, 0.7);
    shaft.translate(0, 0, 0);
    const tip = new THREE.ConeGeometry(0.1, 0.22, 5);
    tip.rotateX(Math.PI / 2);
    tip.translate(0, 0, 0.43);
    const fletching = new THREE.BoxGeometry(0.22, 0.02, 0.16);
    fletching.translate(0, 0, -0.3);
    const merged = mergeArrowParts([shaft, tip, fletching]);
    const count = merged.getAttribute('position').count;
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      colors[i * 3] = 0.78;
      colors[i * 3 + 1] = 0.67;
      colors[i * 3 + 2] = 0.47;
    }
    merged.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return merged;
  }

  private unitHeight(kind: UnitKind): number {
    return this.heightLookup.get(kind) ?? UNIT_RENDER_HEIGHT[kind];
  }

  private buildingHeight(kind: BuildingKind): number {
    return this.heightLookup.get(buildingAssetKey(kind, 'complete')) ?? BUILDING_RENDER_HEIGHT[kind];
  }

  private groundHeight(sceneX: number, sceneZ: number): number {
    return this.terrain.heightAtWorld(sceneX, sceneZ);
  }

  private tileFog(tx: number, tz: number): number {
    const x = clamp(Math.floor(tx), 0, GRID_SIZE - 1);
    const z = clamp(Math.floor(tz), 0, GRID_SIZE - 1);
    return this.world.fogState[z * GRID_SIZE + x] ?? 0;
  }

  private addBlob(x: number, y: number, z: number, width: number, depth: number, strength = 1): void {
    if (this.blobShadows.count >= 720) return;
    this.dummy.position.set(x, y + 0.03, z);
    this.dummy.rotation.set(-Math.PI / 2, 0, 0);
    this.dummy.scale.set(width * strength, depth * strength, 1);
    this.dummy.updateMatrix();
    this.blobShadows.setMatrixAt(this.blobShadows.count++, this.dummy.matrix);
  }

  setQuality(quality: Quality): void {
    this.quality = quality;
    const dpr = window.devicePixelRatio || 1;
    const cap = quality === 'low' ? 1 : quality === 'medium' ? 1.25 : 1.5;
    this.renderer.setPixelRatio(Math.min(dpr, cap));
    this.particlesEnabled = quality !== 'low';
    const showShadows = quality !== 'low';
    this.blobShadows.visible = showShadows;
    this.resize();
  }

  getQuality(): Quality {
    return this.quality;
  }

  resize(): void {
    const width = Math.max(1, this.container.clientWidth || window.innerWidth);
    const height = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.renderer.setSize(width, height, false);
    this.cameraRig.setViewport(width, height);
  }

  updateFog(): boolean {
    if (this.world.fogVersion === this.lastFogVersion) return false;
    this.lastFogVersion = this.world.fogVersion;
    return this.terrain.updateFog(this.world.fogState, this.world.fogVersion);
  }

  showMoveMarker(x: number, z: number, attack = false): void {
    const list = attack ? this.attackMarkerList : this.moveMarkerList;
    list.push({ x, z, start: this.clock });
    if (list.length > (attack ? 8 : 6)) list.shift();
  }

  setPlacement(kind: BuildingKind, tx: number, tz: number, valid: boolean): void {
    const def = BUILDING_DEFS[kind];
    const x = tx + def.size / 2;
    const z = tz + def.size / 2;
    const scene = tileToScene(x, z);
    const y = this.groundHeight(scene.x, scene.z);
    if (this.ghostKind !== kind) {
      this.ghostKind = kind;
      this.ghostMesh.geometry = this.assets.get(buildingAssetKey(kind, 'complete'));
      const height = this.buildingHeight(kind);
      this.ghostOutline.geometry.dispose();
      this.ghostOutline.geometry = new THREE.EdgesGeometry(
        new THREE.BoxGeometry(def.size * TILE_SIZE, Math.max(0.8, height), def.size * TILE_SIZE),
      );
      this.ghostOutline.geometry.translate(0, Math.max(0.8, height) / 2, 0);
    }
    this.ghostMesh.position.set(scene.x, y, scene.z);
    this.ghostMesh.visible = true;
    this.ghostOutline.position.set(scene.x, y, scene.z);
    this.ghostOutline.visible = true;
    this.ghostFootprint.position.set(scene.x, y + 0.04, scene.z);
    this.ghostFootprint.scale.set(def.size * TILE_SIZE, def.size * TILE_SIZE, 1);
    this.ghostFootprint.visible = true;
    this.ghostVisible = true;
    this.ghostValid = valid;
    const color = valid ? 0x6cf09a : 0xff6657;
    this.ghostMaterial.color.setHex(color);
    this.ghostOutlineMaterial.color.setHex(valid ? 0xa7ffc4 : 0xffb0a8);
    this.ghostFootprintMaterial.color.setHex(color);
    this.ghostMesh.position.y = y;
  }

  hidePlacement(): void {
    this.ghostVisible = false;
    this.ghostMesh.visible = false;
    this.ghostOutline.visible = false;
    this.ghostFootprint.visible = false;
  }

  handleEvent(event: GameEvent): void {
    if (event.type === 'fx') {
      if (!this.particlesEnabled) return;
      const scene = tileToScene(event.x, event.z);
      const y = this.groundHeight(scene.x, scene.z);
      this.particles.burst(scene.x, scene.z, y, event.fx);
    } else if (event.type === 'underAttack') {
      this.showMoveMarker(event.x, event.z, true);
    }
  }

  render(dt: number, alpha: number, selection: RenderSelection): void {
    this.clock += dt;
    this.selectionRef = selection;
    this.updateFog();
    this.cameraRig.update(dt);
    this.healthPositions.length = 0;
    this.healthColors.length = 0;

    for (const bucket of this.unitBuckets.values()) bucket.reset();
    for (const bucket of this.nodeBuckets.values()) bucket.reset();
    for (const bucket of this.buildingBuckets.values()) bucket.reset();
    this.ageBannerBucket.reset();
    this.selectionRings.count = 0;
    this.blobShadows.count = 0;

    this.updateNodes();
    this.updateBuildings(alpha);
    this.updateUnits(alpha, selection);
    this.updateAgeBanners();
    this.ageBannerBucket.finish();

    for (const bucket of this.unitBuckets.values()) bucket.finish();
    for (const bucket of this.nodeBuckets.values()) bucket.finish();
    for (const bucket of this.buildingBuckets.values()) bucket.finish();
    this.selectionRings.instanceMatrix.needsUpdate = true;
    if (this.selectionRings.instanceColor) this.selectionRings.instanceColor.needsUpdate = true;
    this.blobShadows.instanceMatrix.needsUpdate = true;

    this.updateProjectiles();
    this.updateMarkers();
    this.particles.update(dt);
    this.updateHealthBars(selection);

    this.renderer.render(this.scene, this.cameraRig.camera);
    this.frames++;
    this.fpsClock += dt;
    if (this.fpsClock > 0.6) {
      this.fps = Math.round(this.frames / this.fpsClock);
      this.frames = 0;
      this.fpsClock = 0;
    }
  }

  private updateUnits(alpha: number, selection: RenderSelection): void {
    const t = clamp(alpha, 0, 1);
    const teamByOwner = this.unitTeamColors;
    for (const unit of this.world.units) {
      if (unit.garrisonedIn || unit.phase === 'dead' && unit.deathTimer <= 0) continue;
      if (unit.owner === 1) {
        const visible = this.tileFog(unit.x, unit.z) === 2;
        if (!visible) continue;
      }
      const bucket = this.unitBuckets.get(unit.kind);
      if (!bucket) continue;
      const x = unit.prevX + (unit.x - unit.prevX) * t;
      const z = unit.prevZ + (unit.z - unit.prevZ) * t;
      const scene = tileToScene(x, z);
      let y = this.groundHeight(scene.x, scene.z);
      let bob = 0;
      let tiltX = 0;
      let tiltZ = 0;
      let scale = 1;
      const moving = unit.phase === 'move' || unit.phase === 'return';
      const working = unit.phase === 'gather' || unit.phase === 'build';
      if (moving) {
        bob = Math.abs(Math.sin(unit.animClock * 8.6 + unit.id)) * 0.08;
        tiltZ = Math.sin(unit.animClock * 8.6 + unit.id) * 0.045;
      } else if (working) {
        bob = Math.sin(unit.animClock * 10.5) * 0.035;
        tiltX = Math.sin(unit.animClock * 10.5) * 0.05;
      } else if (unit.phase === 'attack') {
        const sinceAttack = this.world.time - unit.lastActionAt;
        if (sinceAttack < 0.28) {
          const lunge = Math.sin((1 - sinceAttack / 0.28) * Math.PI);
          const forwardX = -Math.sin(unit.facing);
          const forwardZ = -Math.cos(unit.facing);
          this.dummy.position.set(
            scene.x + forwardX * lunge * 0.22,
            y + bob,
            scene.z + forwardZ * lunge * 0.22,
          );
        }
        tiltZ = Math.sin(unit.animClock * 3.3) * 0.02;
      } else {
        bob = Math.sin(unit.animClock * 2.2 + unit.id) * 0.014;
      }
      if (unit.phase === 'dead') {
        const fall = clamp(1 - unit.deathTimer / 2.15, 0, 1);
        tiltX = -1.45 * Math.min(1, fall * 1.7);
        y -= 0.12 * fall;
        scale = 1;
      }
      this.dummy.position.set(scene.x, y + bob + 0.02, scene.z);
      this.dummy.rotation.set(tiltX, unit.facing, tiltZ);
      this.dummy.scale.setScalar(scale);
      this.dummy.updateMatrix();
      bucket.add(this.dummy.matrix, teamByOwner[unit.owner], this.fullTint);
      this.addBlob(scene.x, y, scene.z, unit.kind === 'scout' ? 1.5 : 0.95, unit.kind === 'scout' ? 1.9 : 0.95, 0.85);
      if (selection.units.has(unit.id) && unit.owner === 0) {
        this.addSelectionRing(scene.x, y, scene.z, unit.kind === 'scout' ? 1.05 : 0.75, 0);
      }
      if (
        this.healthPositions.length >= 0 &&
        (selection.units.has(unit.id) || (unit.hp < unit.maxHp && this.world.time - unit.lastDamageAt < 3.5))
      ) {
        this.addHealthBar(
          scene.x,
          y + this.unitHeight(unit.kind) + 0.42,
          scene.z,
          0.9,
          unit.hp / unit.maxHp,
          unit.owner,
        );
      }
    }
  }

  private updateNodes(): void {
    for (const node of this.world.nodes.values()) {
      if (node.id < 0 || node.depleted) continue;
      const focus = this.tileFog(node.x, node.z);
      if (focus <= 0) continue;
      const bucket = this.nodeBuckets.get(node.kind);
      if (!bucket) continue;
      const scene = tileToScene(node.x, node.z);
      const y = this.groundHeight(scene.x, scene.z);
      const variant = (node.id * 2654435761) >>> 0;
      const angle = ((variant % 1000) / 1000) * Math.PI * 2;
      let scale = node.kind === 'tree_oak' ? 0.95 : node.kind === 'tree_pine' ? 1.0 : 1.05;
      scale *= 0.9 + ((variant % 13) / 13) * 0.22;
      this.dummy.position.set(scene.x, y, scene.z);
      this.dummy.rotation.set(0, angle, 0);
      this.dummy.scale.setScalar(scale);
      this.dummy.updateMatrix();
      const tint = focus === 2 ? this.fullTint : this.exploredTint;
      bucket.add(this.dummy.matrix, this.unitTeamColors[0], tint);
      if (node.kind.startsWith('tree')) {
        this.addBlob(scene.x, y, scene.z, 1.8 * scale, 1.8 * scale, 0.6);
      } else {
        this.addBlob(scene.x, y, scene.z, 1.2, 1.2, 0.55);
      }
    }
  }

  private updateBuildings(alpha: number): void {
    void alpha;
    for (const building of this.world.buildings) {
      if (building.destroyedAt >= 0) continue;
      const focus = this.tileFog(building.x, building.z);
      if (building.owner === 1 && focus <= 0) continue;
      const stage: BuildingStage = building.complete
        ? 'complete'
        : building.progress < 0.32
          ? 'foundation'
          : 'scaffold';
      const key = buildingAssetKey(building.kind, stage);
      const bucket = this.buildingBuckets.get(key);
      if (!bucket) continue;
      const scene = tileToScene(building.x, building.z);
      const y = this.groundHeight(scene.x, scene.z);
      this.dummy.position.set(scene.x, y, scene.z);
      this.dummy.rotation.set(0, 0, 0);
      this.dummy.scale.setScalar(1);
      this.dummy.updateMatrix();
      const tint =
        building.owner === 1 && focus === 1
          ? this.exploredTint
          : this.fullTint;
      bucket.add(this.dummy.matrix, this.unitTeamColors[building.owner], tint);
      const footprint = building.size * TILE_SIZE;
      this.addBlob(scene.x, y, scene.z, footprint * 1.05, footprint * 1.05, building.progress < 1 ? 0.5 : 0.8);
      if (this.world.time - building.lastDamageAt < 2.5 || building.hp < building.maxHp * 0.95 || !building.complete) {
        if (building.owner === 0 || focus === 2) {
          const healthFraction = building.complete ? building.hp / building.maxHp : building.progress;
          this.addHealthBar(
            scene.x,
            y + this.buildingHeight(building.kind) + (building.complete ? 0.45 : 0.25),
            scene.z,
            Math.max(1.5, building.size * 0.9),
            clamp(healthFraction, 0, 1),
            building.owner,
          );
        }
      }
      if (this.selectionRef.buildings.has(building.id)) {
        this.addSelectionRing(scene.x, y, scene.z, building.size * 0.72, building.owner);
      }
    }

    for (const rubble of this.world.rubble) {
      const focus = this.tileFog(rubble.x, rubble.z);
      if (rubble.owner === 1 && focus <= 0) continue;
      const key = buildingAssetKey(rubble.kind, 'rubble');
      const bucket = this.buildingBuckets.get(key);
      if (!bucket) continue;
      const scene = tileToScene(rubble.x, rubble.z);
      const y = this.groundHeight(scene.x, scene.z);
      this.dummy.position.set(scene.x, y, scene.z);
      this.dummy.rotation.set(0, 0, 0);
      this.dummy.scale.setScalar(1);
      this.dummy.updateMatrix();
      bucket.add(this.dummy.matrix, this.unitTeamColors[rubble.owner], rubble.owner === 1 && focus === 1 ? this.exploredTint : this.fullTint);
    }
  }

  private selectionRef: RenderSelection = { units: new Set(), buildings: new Set() };

  private addSelectionRing(x: number, y: number, z: number, radius: number, _owner: Owner, selected = true): void {
    if (!selected) return;
    if (this.selectionRings.count >= 160) return;
    this.dummy.position.set(x, y + 0.04, z);
    this.dummy.rotation.set(0, 0, 0);
    this.dummy.scale.setScalar(radius / 0.65);
    this.dummy.updateMatrix();
    this.selectionRings.setMatrixAt(this.selectionRings.count, this.dummy.matrix);
    this.selectionRings.setColorAt(this.selectionRings.count, selectionColor(0, false));
    this.selectionRings.count++;
  }

  private updateAgeBanners(): void {
    for (const building of this.world.buildings) {
      if (building.kind !== 'towncenter' || !building.complete) continue;
      const focus = this.tileFog(building.x, building.z);
      if (building.owner === 1 && focus <= 0) continue;
      const age = this.world.getBank(building.owner).age;
      if (age < 2) continue;
      const scene = tileToScene(building.x, building.z);
      const y = this.groundHeight(scene.x, scene.z);
      const tint = building.owner === 1 && focus === 1 ? this.exploredTint : this.fullTint;
      const def = BUILDING_DEFS.towncenter;
      const offsets: Array<[number, number]> = [[-def.size * 0.42, -def.size * 0.46]];
      if (age >= 3) offsets.push([def.size * 0.42, -def.size * 0.46]);
      for (const [ox, oz] of offsets) {
        this.dummy.position.set(scene.x + ox * TILE_SIZE, y, scene.z + oz * TILE_SIZE);
        this.dummy.rotation.set(0, 0, 0);
        this.dummy.scale.setScalar(1.25);
        this.dummy.updateMatrix();
        this.ageBannerBucket.add(this.dummy.matrix, this.unitTeamColors[building.owner], tint);
      }
    }
  }

  private updateProjectiles(): void {
    const count = Math.min(this.world.projectiles.length, 72);
    for (let i = 0; i < count; i++) {
      const projectile = this.world.projectiles[i]!;
      const t = clamp(projectile.t / projectile.duration, 0, 1);
      const x = projectile.sx + (projectile.tx - projectile.sx) * t;
      const z = projectile.sz + (projectile.tz - projectile.sz) * t;
      if (projectile.owner === 1 && !this.world.isTileVisible(x, z)) {
        this.dummy.scale.setScalar(0);
        this.dummy.updateMatrix();
        this.arrowMesh.setMatrixAt(i, this.dummy.matrix);
        continue;
      }
      const startScene = tileToScene(projectile.sx, projectile.sz);
      const endScene = tileToScene(projectile.tx, projectile.tz);
      const startY =
        projectile.kind === 'tcarrow'
          ? this.groundHeight(startScene.x, startScene.z) + 8.2
          : this.groundHeight(startScene.x, startScene.z) + 1.2;
      const endY = this.groundHeight(endScene.x, endScene.z) + 0.55;
      const sceneX = startScene.x + (endScene.x - startScene.x) * t;
      const sceneZ = startScene.z + (endScene.z - startScene.z) * t;
      const y = startY + (endY - startY) * t + Math.sin(Math.PI * t) * (projectile.kind === 'tcarrow' ? 2.2 : 1.65);
      const nextT = Math.min(1, t + 0.02);
      const nx = startScene.x + (endScene.x - startScene.x) * nextT;
      const nz = startScene.z + (endScene.z - startScene.z) * nextT;
      const ny = startY + (endY - startY) * nextT + Math.sin(Math.PI * nextT) * (projectile.kind === 'tcarrow' ? 2.2 : 1.65);
      const direction = new THREE.Vector3(nx - sceneX, ny - y, nz - sceneZ).normalize();
      const quaternion = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), direction);
      this.dummy.position.set(sceneX, y, sceneZ);
      this.dummy.quaternion.copy(quaternion);
      this.dummy.scale.setScalar(projectile.kind === 'tcarrow' ? 1.35 : 1);
      this.dummy.updateMatrix();
      this.arrowMesh.setMatrixAt(i, this.dummy.matrix);
      const color = projectile.kind === 'tcarrow' ? 0xffdb7c : projectile.owner === 0 ? 0xd8c7a1 : 0xe0b08e;
      this.arrowMesh.setColorAt(i, this.tmpColor.setHex(color).convertSRGBToLinear());
    }
    this.arrowMesh.count = count;
    this.arrowMesh.instanceMatrix.needsUpdate = true;
    if (this.arrowMesh.instanceColor) this.arrowMesh.instanceColor.needsUpdate = true;
  }

  private tmpColor = new THREE.Color();

  private updateMarkers(): void {
    const updateList = (
      mesh: THREE.InstancedMesh,
      list: Marker[],
      lifetime: number,
      color: number,
      scale: number,
    ) => {
      let count = 0;
      const base = this.tmpColor.setHex(color).convertSRGBToLinear();
      for (const marker of list) {
        const age = this.clock - marker.start;
        if (age > lifetime) continue;
        const t = age / lifetime;
        const scene = tileToScene(marker.x, marker.z);
        const y = this.groundHeight(scene.x, scene.z);
        const pulse = 1 + Math.sin(t * Math.PI * 3) * 0.12;
        this.dummy.position.set(scene.x, y + 0.07, scene.z);
        this.dummy.rotation.set(0, 0, 0);
        this.dummy.scale.setScalar(scale * pulse * (0.75 + t * 0.25));
        this.dummy.updateMatrix();
        mesh.setMatrixAt(count, this.dummy.matrix);
        mesh.setColorAt(count, base);
        count++;
      }
      mesh.count = count;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      const material = mesh.material as THREE.MeshBasicMaterial;
      material.opacity = 0.75;
    };
    updateList(this.moveMarkers, this.moveMarkerList, 1.3, 0x6df5a5, 1.8);
    updateList(this.attackMarkers, this.attackMarkerList, 1.1, 0xff604c, 2.1);
    for (let i = this.moveMarkerList.length - 1; i >= 0; i--) {
      if (this.clock - this.moveMarkerList[i]!.start > 1.3) this.moveMarkerList.splice(i, 1);
    }
    for (let i = this.attackMarkerList.length - 1; i >= 0; i--) {
      if (this.clock - this.attackMarkerList[i]!.start > 1.1) this.attackMarkerList.splice(i, 1);
    }
  }

  private addHealthBar(
    x: number,
    y: number,
    z: number,
    width: number,
    fraction: number,
    _owner: Owner,
  ): void {
    const camera = this.cameraRig.camera;
    this.cameraRight.set(1, 0, 0).applyQuaternion(camera.quaternion).normalize();
    this.cameraUp.set(0, 1, 0).applyQuaternion(camera.quaternion).normalize();
    const height = 0.14;
    const center = new THREE.Vector3(x, y, z);
    const bgColor = new THREE.Color(0x16130f);
    const fillColor =
      fraction > 0.55
        ? new THREE.Color(0x65d174)
        : fraction > 0.28
          ? new THREE.Color(0xe9c35b)
          : new THREE.Color(0xe25345);
    const addQuad = (
      base: THREE.Vector3,
      halfW: number,
      halfH: number,
      color: THREE.Color,
    ) => {
      const right = this.cameraRight.clone().multiplyScalar(halfW);
      const up = this.cameraUp.clone().multiplyScalar(halfH);
      const corners = [
        base.clone().addScaledVector(right, -1).add(up),
        base.clone().addScaledVector(right, 1).add(up),
        base.clone().addScaledVector(right, 1).addScaledVector(up, -1),
        base.clone().addScaledVector(right, -1).add(up),
        base.clone().addScaledVector(right, 1).addScaledVector(up, -1),
        base.clone().addScaledVector(right, -1).addScaledVector(up, -1),
      ];
      for (const corner of corners) {
        this.healthPositions.push(corner.x, corner.y, corner.z);
        this.healthColors.push(color.r, color.g, color.b);
      }
    };
    addQuad(center, width / 2 + 0.05, height / 2 + 0.035, bgColor);
    const fill = Math.max(0.001, fraction);
    const offset = -(width / 2) + (width / 2) * fill;
    const fillCenter = center.clone().addScaledVector(this.cameraRight, offset);
    addQuad(fillCenter, (width * fill) / 2, height / 2, fillColor);
  }

  private updateHealthBars(_selection: RenderSelection): void {
    const count = this.healthPositions.length / 3;
    if (count === 0) {
      this.healthMesh.visible = false;
      return;
    }
    this.healthMesh.visible = true;
    this.healthGeometry.setAttribute('position', new THREE.Float32BufferAttribute(this.healthPositions, 3));
    this.healthGeometry.setAttribute('color', new THREE.Float32BufferAttribute(this.healthColors, 3));
    this.healthGeometry.getAttribute('position').needsUpdate = true;
    this.healthGeometry.getAttribute('color').needsUpdate = true;
    this.healthGeometry.computeBoundingSphere();
  }

  setSelection(selection: RenderSelection): void {
    this.selectionRef = selection;
  }

  stats(): RendererStats {
    return {
      fps: this.fps,
      calls: this.renderer.info.render.calls,
      triangles: this.renderer.info.render.triangles,
    };
  }

  dispose(): void {
    window.removeEventListener('resize', this.handleWindowResize);
    this.resizeObserver?.disconnect();
    this.terrain.dispose();
    this.assetMaterial.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
    // Do not dispose AssetLibrary geometries: they are shared across sessions.
    for (const bucket of this.unitBuckets.values()) bucket.mesh.dispose();
    for (const bucket of this.nodeBuckets.values()) bucket.mesh.dispose();
    for (const bucket of this.buildingBuckets.values()) bucket.mesh.dispose();
    this.ageBannerBucket.mesh.dispose();
    this.selectionRings.dispose();
    this.blobShadows.dispose();
    this.arrowMesh.dispose();
    this.moveMarkers.dispose();
    this.attackMarkers.dispose();
    this.healthGeometry.dispose();
    this.particles.dispose();
  }
}

function mergeArrowParts(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  let total = 0;
  const nonIndexed = parts.map((part) => {
    const geometry = part.index ? part.toNonIndexed() : part;
    total += geometry.getAttribute('position').count;
    return geometry;
  });
  const positions = new Float32Array(total * 3);
  let offset = 0;
  for (const geometry of nonIndexed) {
    const attribute = geometry.getAttribute('position');
    positions.set(attribute.array as Float32Array, offset);
    offset += attribute.array.length;
  }
  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.computeVertexNormals();
  const counts = merged.getAttribute('position').count;
  merged.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(counts * 2), 2));
  for (const geometry of nonIndexed) geometry.dispose();
  parts.forEach((part) => part.dispose());
  return merged;
}
