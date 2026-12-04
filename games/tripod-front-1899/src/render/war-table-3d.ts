import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { WeatherMode } from '../data/campaign-1899.ts';
import {
  ARENA_HEIGHT,
  ARENA_WIDTH,
  BRIDGE_LEFT_X,
  BRIDGE_RIGHT_X,
  RELAY_X,
  RELAY_Y,
  RIVER_Y_CENTER,
} from '../sim/arena-map.ts';
import type { SimWorld } from '../sim/sim-world.ts';
import { DeployPreview } from './deploy-preview.ts';
import { createUnitVisual, type BuiltUnitVisual } from './fallback-meshes.ts';
import { updateTripodIK } from './tripod-ik.ts';
import { VfxSystem } from './vfx-system.ts';

export class WarTable3D {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  readonly deployPreview = new DeployPreview();
  readonly vfx = new VfxSystem();

  private readonly tableGroup = new THREE.Group();
  private readonly unitLayer = new THREE.Group();
  private readonly turntableGroup = new THREE.Group();
  private readonly entityVisuals = new Map<number, BuiltUnitVisual>();

  private readonly sunLight: THREE.DirectionalLight;
  private readonly hemiLight: THREE.HemisphereLight;
  private readonly waterMesh: THREE.Mesh;
  private readonly bridgeLeftMesh: THREE.Group;
  private readonly bridgeRightMesh: THREE.Group;
  private readonly relayBeaconMat: THREE.MeshStandardMaterial;
  private readonly groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private readonly raycaster = new THREE.Raycaster();

  private gyroTilt = { pitch: 0, roll: 0 };
  private turntableMode = false;
  private turntableKey = '';
  private timeAcc = 0;

  constructor(container: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    this.renderer.shadowMap.enabled = false;
    this.renderer.domElement.style.touchAction = 'none';
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.innerHTML = '';
    container.appendChild(this.renderer.domElement);

    const aspect = (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(44, aspect, 0.5, 120);
    this.updateCameraFraming(aspect);

    this.scene.background = new THREE.Color(0x130e0b);
    this.scene.fog = new THREE.FogExp2(0x1b1410, 0.012);

    this.hemiLight = new THREE.HemisphereLight(0xfde68a, 0x2c1b12, 0.95);
    this.sunLight = new THREE.DirectionalLight(0xfff1d6, 1.55);
    this.sunLight.position.set(14, 28, 12);
    this.scene.add(this.hemiLight, this.sunLight);

    // Brass-and-oak war table
    const oakMat = new THREE.MeshStandardMaterial({ color: 0x2d1e14, roughness: 0.78, metalness: 0.15 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xc58b2a, roughness: 0.3, metalness: 0.85 });
    const turfMat = new THREE.MeshStandardMaterial({ color: 0x3f4a32, roughness: 0.92, metalness: 0.04 });

    const tableBase = new THREE.Mesh(new THREE.BoxGeometry(ARENA_WIDTH + 2.2, 1.0, ARENA_HEIGHT + 2.2), oakMat);
    tableBase.position.y = -0.55;
    const brassRim = new THREE.Mesh(new THREE.BoxGeometry(ARENA_WIDTH + 0.8, 0.24, ARENA_HEIGHT + 0.8), brassMat);
    brassRim.position.y = -0.06;
    const turf = new THREE.Mesh(new THREE.PlaneGeometry(ARENA_WIDTH, ARENA_HEIGHT), turfMat);
    turf.rotation.x = -Math.PI * 0.5;
    turf.position.y = 0.01;
    this.tableGroup.add(tableBase, brassRim, turf);

    // Thames river band
    const waterMat = new THREE.MeshStandardMaterial({
      color: 0x1d4b5f,
      roughness: 0.18,
      metalness: 0.45,
      emissive: 0x0a2533,
      emissiveIntensity: 0.35,
    });
    this.waterMesh = new THREE.Mesh(new THREE.PlaneGeometry(ARENA_WIDTH, 3.1), waterMat);
    this.waterMesh.rotation.x = -Math.PI * 0.5;
    this.waterMesh.position.set(0, 0.03, ARENA_HEIGHT * 0.5 - RIVER_Y_CENTER);
    this.tableGroup.add(this.waterMesh);

    // Two destructible Thames bridges
    this.bridgeLeftMesh = this.buildBridgeMesh(BRIDGE_LEFT_X - ARENA_WIDTH * 0.5);
    this.bridgeRightMesh = this.buildBridgeMesh(BRIDGE_RIGHT_X - ARENA_WIDTH * 0.5);
    this.tableGroup.add(this.bridgeLeftMesh, this.bridgeRightMesh);

    // Central Relay Island
    const island = new THREE.Mesh(
      new THREE.CylinderGeometry(1.75, 2.0, 0.22, 12),
      new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.85 }),
    );
    island.position.set(RELAY_X - ARENA_WIDTH * 0.5, 0.08, ARENA_HEIGHT * 0.5 - RELAY_Y);
    this.relayBeaconMat = new THREE.MeshStandardMaterial({
      color: 0xe5e7eb,
      emissive: 0x9ca3af,
      emissiveIntensity: 1.2,
    });
    const relayOrb = new THREE.Mesh(new THREE.SphereGeometry(0.35, 10, 8), this.relayBeaconMat);
    relayOrb.position.set(RELAY_X - ARENA_WIDTH * 0.5, 0.55, ARENA_HEIGHT * 0.5 - RELAY_Y);
    this.tableGroup.add(island, relayOrb);

    this.tableGroup.add(this.unitLayer, this.deployPreview.group, this.vfx.group);
    this.scene.add(this.tableGroup, this.turntableGroup);
    this.turntableGroup.visible = false;

    this.preloadKitGlb();
  }

  private buildBridgeMesh(worldX: number): THREE.Group {
    const g = new THREE.Group();
    const stone = new THREE.MeshStandardMaterial({ color: 0x78716c, roughness: 0.82 });
    const iron = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.35 });
    const deck = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.2, 3.2), stone);
    deck.position.y = 0.09;
    const railL = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.28, 3.2), iron);
    railL.position.set(-1.28, 0.28, 0);
    const railR = railL.clone();
    railR.position.x = 1.28;
    g.add(deck, railL, railR);
    g.position.set(worldX, 0, ARENA_HEIGHT * 0.5 - RIVER_Y_CENTER);
    return g;
  }

  private preloadKitGlb(): void {
    const loader = new GLTFLoader();
    loader.load(
      './models/tripod_kit.glb',
      (gltf) => {
        // Store reference or warm GPU cache; procedural IK rigs stay active for crisp animation
        gltf.scene.traverse((obj) => {
          if (obj instanceof THREE.Mesh) {
            obj.frustumCulled = true;
          }
        });
      },
      undefined,
      () => {
        // Optional GLB absent -> procedural fallback meshes already active
      },
    );
  }

  private updateCameraFraming(aspect: number): void {
    const distScale = aspect < 0.75 ? 1.15 : 0.92;
    this.camera.position.set(0, 29 * distScale, 20 * distScale);
    this.camera.lookAt(0, 0, 1.2);
  }

  resize(width: number, height: number): void {
    const w = Math.max(1, width);
    const h = Math.max(1, height);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.updateCameraFraming(this.camera.aspect);
    this.renderer.setSize(w, h);
  }

  setGyroTilt(pitch: number, roll: number): void {
    this.gyroTilt.pitch = pitch;
    this.gyroTilt.roll = roll;
  }

  setWeather(weather: WeatherMode, isEclipse: boolean): void {
    if (isEclipse) {
      this.scene.background = new THREE.Color(0x230b0a);
      this.scene.fog = new THREE.FogExp2(0x3a110d, 0.015);
      this.sunLight.color.setHex(0xfb7185);
      this.sunLight.intensity = 1.75;
      return;
    }
    if (weather === 'fog') {
      this.scene.background = new THREE.Color(0x1f262a);
      this.scene.fog = new THREE.FogExp2(0x334148, 0.024);
      this.sunLight.color.setHex(0xdbeafe);
      this.sunLight.intensity = 1.15;
    } else if (weather === 'dusk') {
      this.scene.background = new THREE.Color(0x211012);
      this.scene.fog = new THREE.FogExp2(0x331618, 0.016);
      this.sunLight.color.setHex(0xfdba74);
      this.sunLight.intensity = 1.45;
    } else {
      this.scene.background = new THREE.Color(0x130e0b);
      this.scene.fog = new THREE.FogExp2(0x1b1410, 0.011);
      this.sunLight.color.setHex(0xfff1d6);
      this.sunLight.intensity = 1.55;
    }
  }

  screenToArena(clientX: number, clientY: number): { x: number; y: number } | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    );
    this.raycaster.setFromCamera(ndc, this.camera);
    const hit = new THREE.Vector3();
    if (!this.raycaster.ray.intersectPlane(this.groundPlane, hit)) return null;
    return {
      x: hit.x + ARENA_WIDTH * 0.5,
      y: ARENA_HEIGHT * 0.5 - hit.z,
    };
  }

  setTurntableUnit(meshKey: string | null): void {
    if (!meshKey) {
      this.turntableMode = false;
      this.turntableGroup.visible = false;
      this.tableGroup.visible = true;
      this.updateCameraFraming(this.camera.aspect);
      return;
    }
    this.turntableMode = true;
    this.tableGroup.visible = false;
    this.turntableGroup.visible = true;
    if (this.turntableKey !== meshKey) {
      this.turntableKey = meshKey;
      this.turntableGroup.clear();
      const plinth = new THREE.Mesh(
        new THREE.CylinderGeometry(1.7, 1.9, 0.3, 24),
        new THREE.MeshStandardMaterial({ color: 0xb47b22, metalness: 0.85, roughness: 0.25 }),
      );
      plinth.position.y = -0.15;
      const built = createUnitVisual(meshKey, true, false);
      built.hpBarBg.visible = false;
      built.hpBarFill.visible = false;
      this.turntableGroup.add(plinth, built.root);
    }
    this.camera.position.set(0, 2.4, 5.2);
    this.camera.lookAt(0, 0.85, 0);
  }

  renderWorld(world: SimWorld | null, dt: number): void {
    this.timeAcc += dt;

    if (this.turntableMode) {
      this.turntableGroup.rotation.y += dt * 0.65;
      this.renderer.render(this.scene, this.camera);
      return;
    }

    if (!world) {
      this.tableGroup.rotation.y = Math.sin(this.timeAcc * 0.15) * 0.03 + this.gyroTilt.roll * 0.04;
      this.renderer.render(this.scene, this.camera);
      return;
    }

    this.setWeather(world.config.weather, world.isEclipse);

    // Subtle gyro parallax on the war-table
    this.tableGroup.rotation.y = this.gyroTilt.roll * 0.04;
    this.tableGroup.rotation.x = this.gyroTilt.pitch * 0.03;

    // Bridges visual state
    this.bridgeLeftMesh.position.y = world.bridges[0].destroyed ? -0.45 : 0;
    this.bridgeRightMesh.position.y = world.bridges[1].destroyed ? -0.45 : 0;

    // Relay beacon color
    if (world.relayOwner === 'player') {
      this.relayBeaconMat.color.setHex(0x38bdf8);
      this.relayBeaconMat.emissive.setHex(0x0284c7);
    } else if (world.relayOwner === 'enemy') {
      this.relayBeaconMat.color.setHex(0xf97316);
      this.relayBeaconMat.emissive.setHex(0xdc2626);
    } else {
      this.relayBeaconMat.color.setHex(0xe5e7eb);
      this.relayBeaconMat.emissive.setHex(0x9ca3af);
    }

    // Sync entities
    const aliveIds = new Set<number>();
    for (const ent of world.entities) {
      aliveIds.add(ent.uid);
      let vis = this.entityVisuals.get(ent.uid);
      if (!vis) {
        vis = createUnitVisual(ent.meshKey, ent.team === 'player', Boolean(ent.isTower));
        this.unitLayer.add(vis.root);
        this.entityVisuals.set(ent.uid, vis);
      }

      vis.root.position.set(ent.x - ARENA_WIDTH * 0.5, 0, ARENA_HEIGHT * 0.5 - ent.y);
      if (!ent.isTower && ent.category !== 'building') {
        vis.root.rotation.y = ent.facing - Math.PI * 0.5;
      }

      const hpRatio = Math.max(0, Math.min(1, ent.hp / ent.maxHp));
      vis.hpBarFill.scale.x = Math.max(0.01, hpRatio);

      if (vis.tripodRig) {
        const spd = Math.hypot(ent.vx, ent.vy);
        updateTripodIK(vis.tripodRig, this.timeAcc + ent.uid * 0.37, spd, ent.inRiver);
      }
    }

    for (const [uid, vis] of this.entityVisuals.entries()) {
      if (!aliveIds.has(uid)) {
        this.unitLayer.remove(vis.root);
        this.entityVisuals.delete(uid);
      }
    }

    this.vfx.sync(world.vfxEvents, world.zones, dt);
    this.renderer.render(this.scene, this.camera);
  }
}
