import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { WeatherMode } from '../data/campaign-1899.ts';
import {
  ARENA_HEIGHT,
  ARENA_WIDTH,
  BRIDGE_LEFT_X,
  BRIDGE_RIGHT_X,
  RELAY_RADIUS,
  RELAY_X,
  RELAY_Y,
  RIVER_Y_CENTER,
} from '../sim/arena-map.ts';
import type { SimWorld } from '../sim/sim-world.ts';
import { AssetLibrary } from './asset-library.ts';
import { DeployPreview } from './deploy-preview.ts';
import { disposeOwnedGeometry } from './dispose.ts';
import { createUnitVisual, type BuiltUnitVisual } from './fallback-meshes.ts';
import { flattenToMesh } from './flatten.ts';
import { interpolatePose } from './interpolate.ts';
import { createBattlefieldTextures, createOakTableTexture, createWaterTexture } from './table-textures.ts';
import { updateTripodIK } from './tripod-ik.ts';
import { VfxSystem } from './vfx-system.ts';

interface BridgeVisual {
  container: THREE.Group;
  intactGroup: THREE.Group;
  rubbleGroup: THREE.Group;
  hpBarGroup: THREE.Group;
  hpBarFill: THREE.Mesh;
  worldX: number;
  worldZ: number;
}

export class WarTable3D {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  readonly deployPreview = new DeployPreview();
  readonly vfx = new VfxSystem();
  readonly assets = new AssetLibrary();

  private readonly tableGroup = new THREE.Group();
  private readonly unitLayer = new THREE.Group();
  private readonly dioramaLayer = new THREE.Group();
  private readonly turntableGroup = new THREE.Group();
  private readonly entityVisuals = new Map<number, BuiltUnitVisual>();

  private readonly sunLight: THREE.DirectionalLight;
  private readonly rimLight: THREE.DirectionalLight;
  private readonly hemiLight: THREE.HemisphereLight;
  private readonly relayLight: THREE.PointLight;
  private readonly waterTex: THREE.CanvasTexture;
  private readonly waterMesh: THREE.Mesh;
  private readonly bridgeVisuals: BridgeVisual[] = [];
  private readonly relayGroup = new THREE.Group();
  private readonly relayBeaconMat: THREE.MeshStandardMaterial;
  private readonly relayRingMat: THREE.MeshBasicMaterial;
  private readonly relayOrb: THREE.Mesh;
  private readonly groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private readonly raycaster = new THREE.Raycaster();

  private gyroTilt = { pitch: 0, roll: 0 };
  private cameraBasePos = new THREE.Vector3(0, 29, 20);
  private cameraLookAt = new THREE.Vector3(0, 0, 1.2);
  private shakeIntensity = 0;
  private turntableMode = false;
  private turntableKey = '';
  private turntableUserSpin = 0;
  private turntableDragActive = false;
  private turntableLastX = 0;
  private timeAcc = 0;
  private lastWeatherKey = '';

  constructor(container: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.02;
    this.renderer.domElement.style.touchAction = 'none';
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.innerHTML = '';
    container.appendChild(this.renderer.domElement);

    // Metallic studio environment so Blender brass, copper & Martian bronze gleam!
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const aspect = (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(42, aspect, 0.5, 140);
    this.updateCameraFraming(aspect);

    this.scene.background = new THREE.Color(0x140e0a);
    this.scene.fog = new THREE.FogExp2(0x1b1410, 0.0095);

    this.hemiLight = new THREE.HemisphereLight(0xfff1d6, 0x26170f, 0.52);
    this.sunLight = new THREE.DirectionalLight(0xfff2d6, 1.58);
    this.sunLight.position.set(14, 28, 12);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 6;
    this.sunLight.shadow.camera.far = 65;
    this.sunLight.shadow.camera.left = -16;
    this.sunLight.shadow.camera.right = 16;
    this.sunLight.shadow.camera.top = 22;
    this.sunLight.shadow.camera.bottom = -22;
    this.sunLight.shadow.bias = -0.0008;

    this.rimLight = new THREE.DirectionalLight(0x7dd3fc, 0.45);
    this.rimLight.position.set(-16, 14, -18);

    this.scene.add(this.hemiLight, this.sunLight, this.rimLight);

    // Rich Victorian oak-and-brass war table with procedural PBR textures
    const oakTex = createOakTableTexture();
    const oakMat = new THREE.MeshStandardMaterial({ map: oakTex, roughness: 0.78, metalness: 0.1, envMapIntensity: 0.35 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xc98f2c, roughness: 0.28, metalness: 0.88, envMapIntensity: 1.1 });
    const { map: turfMap, roughnessMap: turfRough } = createBattlefieldTextures();
    const turfMat = new THREE.MeshStandardMaterial({
      map: turfMap,
      roughnessMap: turfRough,
      roughness: 0.94,
      metalness: 0.02,
      envMapIntensity: 0.25,
    });

    const tableBase = new THREE.Mesh(new THREE.BoxGeometry(ARENA_WIDTH + 3.0, 1.25, ARENA_HEIGHT + 3.0), oakMat);
    tableBase.position.y = -0.78;
    tableBase.receiveShadow = true;

    // Top of brassRim sits at y = -0.01 so turf (y = 0.005) and Thames water (y = 0.03) render cleanly above it!
    const brassRim = new THREE.Mesh(new THREE.BoxGeometry(ARENA_WIDTH + 0.9, 0.24, ARENA_HEIGHT + 0.9), brassMat);
    brassRim.position.y = -0.13;
    brassRim.receiveShadow = true;

    const turf = new THREE.Mesh(new THREE.PlaneGeometry(ARENA_WIDTH, ARENA_HEIGHT), turfMat);
    turf.rotation.x = -Math.PI * 0.5;
    turf.position.y = 0.005;
    turf.receiveShadow = true;
    this.tableGroup.add(tableBase, brassRim, turf);

    // Animated reflective Thames river band
    this.waterTex = createWaterTexture();
    const waterMat = new THREE.MeshStandardMaterial({
      map: this.waterTex,
      color: 0x22708f,
      roughness: 0.18,
      metalness: 0.45,
      emissive: 0x0b2d3f,
      emissiveIntensity: 0.45,
      envMapIntensity: 0.85,
    });
    this.waterMesh = new THREE.Mesh(new THREE.PlaneGeometry(ARENA_WIDTH, 3.15), waterMat);
    this.waterMesh.rotation.x = -Math.PI * 0.5;
    this.waterMesh.position.set(0, 0.032, ARENA_HEIGHT * 0.5 - RIVER_Y_CENTER);
    this.waterMesh.receiveShadow = true;
    this.tableGroup.add(this.waterMesh);

    // Two destructible Thames bridges (upgraded with Blender GLB on load)
    this.bridgeVisuals.push(this.createBridgeVisual(BRIDGE_LEFT_X - ARENA_WIDTH * 0.5));
    this.bridgeVisuals.push(this.createBridgeVisual(BRIDGE_RIGHT_X - ARENA_WIDTH * 0.5));
    for (const bv of this.bridgeVisuals) {
      this.tableGroup.add(bv.container);
    }

    // Central Telegraph Relay Island
    const relayWorldX = RELAY_X - ARENA_WIDTH * 0.5;
    const relayWorldZ = ARENA_HEIGHT * 0.5 - RELAY_Y;
    this.relayGroup.position.set(relayWorldX, 0, relayWorldZ);

    const fallbackIsland = new THREE.Mesh(
      new THREE.CylinderGeometry(1.75, 2.0, 0.24, 14),
      new THREE.MeshStandardMaterial({ color: 0x625d56, roughness: 0.84 }),
    );
    fallbackIsland.position.y = 0.12;
    fallbackIsland.name = 'RelayFallback';
    this.relayGroup.add(fallbackIsland);

    this.relayBeaconMat = new THREE.MeshStandardMaterial({
      color: 0xe5e7eb,
      emissive: 0x9ca3af,
      emissiveIntensity: 1.8,
      roughness: 0.18,
    });
    this.relayOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.34, 0), this.relayBeaconMat);
    this.relayOrb.position.set(0, 2.35, 0);
    this.relayGroup.add(this.relayOrb);

    this.relayRingMat = new THREE.MeshBasicMaterial({
      color: 0xe5e7eb,
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
    });
    const relayRing = new THREE.Mesh(new THREE.RingGeometry(RELAY_RADIUS - 0.14, RELAY_RADIUS, 36), this.relayRingMat);
    relayRing.rotation.x = -Math.PI * 0.5;
    relayRing.position.y = 0.08;
    this.relayGroup.add(relayRing);

    this.relayLight = new THREE.PointLight(0xe5e7eb, 1.4, 7.5);
    this.relayLight.position.set(0, 2.4, 0);
    this.relayGroup.add(this.relayLight);

    this.tableGroup.add(this.relayGroup);
    this.tableGroup.add(this.dioramaLayer, this.deployPreview.zoneGroup, this.unitLayer, this.deployPreview.group, this.vfx.group);
    this.scene.add(this.tableGroup, this.turntableGroup);
    this.turntableGroup.visible = false;

    // Turntable drag-to-spin interaction on canvas
    this.renderer.domElement.addEventListener('pointerdown', (ev) => {
      if (!this.turntableMode) return;
      this.turntableDragActive = true;
      this.turntableLastX = ev.clientX;
    });
    window.addEventListener('pointermove', (ev) => {
      if (!this.turntableMode || !this.turntableDragActive) return;
      const dx = ev.clientX - this.turntableLastX;
      this.turntableLastX = ev.clientX;
      this.turntableUserSpin += dx * 0.012;
    });
    window.addEventListener('pointerup', () => {
      this.turntableDragActive = false;
    });

    this.vfx.setAssetLibrary(this.assets);
    this.assets.onLoaded(() => this.onAssetsLoaded());
    this.assets.load('./models/tripod_kit.glb');
  }

  private createBridgeVisual(worldX: number): BridgeVisual {
    const worldZ = ARENA_HEIGHT * 0.5 - RIVER_Y_CENTER;
    const container = new THREE.Group();
    container.position.set(worldX, 0, worldZ);

    const intactGroup = new THREE.Group();
    const stone = new THREE.MeshStandardMaterial({ color: 0x78716c, roughness: 0.82 });
    const iron = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.72, roughness: 0.35 });
    const deck = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.2, 3.2), stone);
    deck.position.y = 0.09;
    deck.receiveShadow = true;
    const railL = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.28, 3.2), iron);
    railL.position.set(-1.28, 0.28, 0);
    const railR = railL.clone();
    railR.position.x = 1.28;
    intactGroup.add(deck, railL, railR);

    const rubbleGroup = new THREE.Group();
    rubbleGroup.visible = false;

    // Diegetic bridge HP / rebuild progress bar
    const hpBarGroup = new THREE.Group();
    hpBarGroup.position.set(0, 1.35, 0);
    const bg = new THREE.Mesh(
      new THREE.PlaneGeometry(1.9, 0.16),
      new THREE.MeshBasicMaterial({
        color: 0x0b0f17,
        transparent: true,
        opacity: 0.88,
        side: THREE.DoubleSide,
        depthTest: false,
        depthWrite: false,
      }),
    );
    bg.renderOrder = 22;
    const fillGeo = new THREE.PlaneGeometry(1.82, 0.1);
    fillGeo.translate(0.91, 0, 0);
    const hpBarFill = new THREE.Mesh(
      fillGeo,
      new THREE.MeshBasicMaterial({
        color: 0xfacc15,
        transparent: true,
        opacity: 0.98,
        side: THREE.DoubleSide,
        depthTest: false,
        depthWrite: false,
      }),
    );
    hpBarFill.position.set(-0.91, 0, 0.01);
    hpBarFill.renderOrder = 23;
    hpBarGroup.add(bg, hpBarFill);
    hpBarGroup.visible = false;

    container.add(intactGroup, rubbleGroup, hpBarGroup);
    return { container, intactGroup, rubbleGroup, hpBarGroup, hpBarFill, worldX, worldZ };
  }

  private onAssetsLoaded(): void {
    // 1. Upgrade Bridges to Blender arched Victorian spans + collapsed rubble
    for (const bv of this.bridgeVisuals) {
      const span = this.assets.clone('Bridge_Span');
      if (span) {
        bv.intactGroup.clear();
        bv.intactGroup.add(span);
      }
      const rubble = this.assets.clone('Bridge_Rubble');
      if (rubble) {
        bv.rubbleGroup.clear();
        bv.rubbleGroup.add(rubble);
      }
    }

    // 2. Upgrade Relay Island to Blender Telegraph Tower
    const relayMesh = this.assets.clone('Relay_Tower');
    if (relayMesh) {
      const fb = this.relayGroup.getObjectByName('RelayFallback');
      if (fb) this.relayGroup.remove(fb);
      this.relayGroup.add(relayMesh);
    }

    // 3. Populate Atmospheric 1899 Surrey/London Diorama Border Props
    this.dioramaLayer.clear();
    const halfW = ARENA_WIDTH * 0.5;
    const halfH = ARENA_HEIGHT * 0.5;

    // Ornate brass corner brackets on the oak war table
    const corners: [number, number, number][] = [
      [-halfW - 0.55, -halfH - 0.55, 0],
      [halfW + 0.55, -halfH - 0.55, -Math.PI * 0.5],
      [halfW + 0.55, halfH + 0.55, Math.PI],
      [-halfW - 0.55, halfH + 0.55, Math.PI * 0.5],
    ];
    for (const [cx, cz, rot] of corners) {
      const plaque = this.assets.clone('Prop_CornerPlaque');
      if (plaque) {
        plaque.position.set(cx, 0.04, cz);
        plaque.rotation.y = rot;
        this.dioramaLayer.add(plaque);
      }
    }

    // Miniature Victorian cottages & Surrey pine trees framing the edges of the table
    const houseSpots: [number, number, number][] = [
      [-halfW + 0.9, halfH - 2.2, 0.4],
      [halfW - 1.0, halfH - 2.6, -0.5],
      [-halfW + 0.85, 5.4, 1.55],
      [halfW - 0.85, 5.8, -1.6],
      [-halfW + 0.95, -5.6, 1.4],
      [halfW - 0.95, -6.2, -1.4],
    ];
    for (const [hx, hz, rot] of houseSpots) {
      const house = this.assets.clone('Prop_VictorianHouse');
      if (house) {
        house.position.set(hx, 0.01, hz);
        house.rotation.y = rot;
        house.scale.setScalar(0.88);
        this.dioramaLayer.add(house);
      }
    }

    const treeSpots: [number, number, number][] = [
      [-halfW + 0.7, halfH - 4.5, 0.95],
      [-halfW + 1.3, halfH - 5.1, 0.78],
      [halfW - 0.75, halfH - 4.8, 1.0],
      [halfW - 1.35, halfH - 5.4, 0.82],
      [-halfW + 0.75, 8.2, 0.92],
      [halfW - 0.75, 8.5, 0.88],
      [-halfW + 0.7, -8.5, 0.86],
      [halfW - 0.75, -8.2, 0.94],
      [-halfW + 0.9, -halfH + 2.8, 0.85],
      [halfW - 0.9, -halfH + 3.0, 0.9],
    ];
    for (const [tx, tz, sc] of treeSpots) {
      const tree = this.assets.clone('Prop_PineTree');
      if (tree) {
        tree.position.set(tx, 0.01, tz);
        tree.scale.setScalar(sc);
        tree.rotation.y = tx * 1.7 + tz;
        this.dioramaLayer.add(tree);
      }
    }

    // The scenery never moves, so draw all of it in one call
    const scenery = flattenToMesh(this.dioramaLayer);
    if (scenery) {
      this.dioramaLayer.clear();
      this.dioramaLayer.add(scenery);
    }

    // 4. Refresh turntable if currently showing an Armory miniature
    if (this.turntableMode && this.turntableKey) {
      const key = this.turntableKey;
      this.turntableKey = '';
      this.setTurntableUnit(key);
    }
  }

  private updateCameraFraming(aspect: number): void {
    const distScale = aspect < 0.72 ? 1.24 : aspect < 1.05 ? 1.12 : 1.02;
    this.cameraBasePos.set(0, 30.5 * distScale, 21.5 * distScale);
    this.cameraLookAt.set(0, 0, 1.8);
    this.camera.position.copy(this.cameraBasePos);
    this.camera.lookAt(this.cameraLookAt);
  }

  resize(width: number, height: number): void {
    const w = Math.max(1, width);
    const h = Math.max(1, height);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    if (!this.turntableMode) {
      this.updateCameraFraming(this.camera.aspect);
    }
    this.renderer.setSize(w, h);
  }

  setGyroTilt(pitch: number, roll: number): void {
    this.gyroTilt.pitch = pitch;
    this.gyroTilt.roll = roll;
  }

  setWeather(weather: WeatherMode, isEclipse: boolean): void {
    const key = `${weather}:${isEclipse ? '1' : '0'}`;
    if (this.lastWeatherKey === key) return;
    this.lastWeatherKey = key;

    if (isEclipse) {
      this.scene.background = new THREE.Color(0x220908);
      this.scene.fog = new THREE.FogExp2(0x3a0f0c, 0.012);
      this.sunLight.color.setHex(0xfb7185);
      this.sunLight.intensity = 1.75;
      this.hemiLight.color.setHex(0xfca5a5);
      this.hemiLight.groundColor.setHex(0x280d0a);
      this.rimLight.color.setHex(0xf97316);
      this.rimLight.intensity = 0.85;
      return;
    }
    if (weather === 'fog') {
      this.scene.background = new THREE.Color(0x1b242a);
      this.scene.fog = new THREE.FogExp2(0x2d3c44, 0.017);
      this.sunLight.color.setHex(0xdbeafe);
      this.sunLight.intensity = 1.35;
      this.hemiLight.color.setHex(0xcbd5e1);
      this.hemiLight.groundColor.setHex(0x1e293b);
      this.rimLight.color.setHex(0x93c5fd);
      this.rimLight.intensity = 0.55;
    } else if (weather === 'dusk') {
      this.scene.background = new THREE.Color(0x211012);
      this.scene.fog = new THREE.FogExp2(0x341618, 0.0125);
      this.sunLight.color.setHex(0xfdba74);
      this.sunLight.intensity = 1.55;
      this.hemiLight.color.setHex(0xfed7aa);
      this.hemiLight.groundColor.setHex(0x2a1215);
      this.rimLight.color.setHex(0xfb923c);
      this.rimLight.intensity = 0.65;
    } else {
      this.scene.background = new THREE.Color(0x15100c);
      this.scene.fog = new THREE.FogExp2(0x1e1712, 0.0085);
      this.sunLight.color.setHex(0xfff3d8);
      this.sunLight.intensity = 1.62;
      this.hemiLight.color.setHex(0xfff1d6);
      this.hemiLight.groundColor.setHex(0x2c1b12);
      this.rimLight.color.setHex(0x7dd3fc);
      this.rimLight.intensity = 0.45;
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
      this.turntableUserSpin = 0;
      disposeOwnedGeometry(this.turntableGroup);
      this.turntableGroup.clear();

      // Ornate double-tiered brass museum plinth
      const plinthOuter = new THREE.Mesh(
        new THREE.CylinderGeometry(1.75, 2.05, 0.28, 32),
        new THREE.MeshStandardMaterial({ color: 0x3a2415, roughness: 0.65, metalness: 0.15 }),
      );
      plinthOuter.position.y = -0.18;
      plinthOuter.receiveShadow = true;

      const plinthRim = new THREE.Mesh(
        new THREE.CylinderGeometry(1.68, 1.72, 0.14, 32),
        new THREE.MeshStandardMaterial({ color: 0xd49a34, metalness: 0.9, roughness: 0.22 }),
      );
      plinthRim.position.y = -0.04;
      plinthRim.receiveShadow = true;

      const built = createUnitVisual(meshKey, true, false, this.assets);
      built.hpBarGroup.visible = false;
      built.baseRing.visible = false;
      if (built.isAir) {
        built.bodyGroup.position.y = 0.95;
      }
      // Auto-fit every miniature (from small Mite to towering Apex Tripod) neatly onto the plinth
      built.root.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(built.bodyGroup);
      const size = new THREE.Vector3();
      box.getSize(size);
      const maxDim = Math.max(0.6, size.x, size.y, size.z);
      const targetDim = 1.95;
      const fitScale = Math.min(1.55, Math.max(0.62, targetDim / maxDim));
      built.root.scale.setScalar(fitScale);
      built.root.updateMatrixWorld(true);
      const fittedBox = new THREE.Box3().setFromObject(built.bodyGroup);
      built.root.position.y = 0.04 - fittedBox.min.y;
      if (built.isAir) {
        built.root.position.y += 0.35;
      }
      this.turntableGroup.add(plinthOuter, plinthRim, built.root);
    }
    // Frame miniature cleanly in the upper viewport window above the Armory drawer
    this.camera.position.set(0, 2.5, 6.4);
    this.camera.lookAt(0, 0.05, 0);
  }

  private discardUnit(vis: BuiltUnitVisual): void {
    this.unitLayer.remove(vis.root);
    disposeOwnedGeometry(vis.root);
  }

  resetBattleVisuals(): void {
    for (const vis of this.entityVisuals.values()) {
      this.discardUnit(vis);
    }
    this.entityVisuals.clear();
    this.vfx.clear();
    this.deployPreview.hide();
    this.shakeIntensity = 0;
  }

  renderWorld(world: SimWorld | null, dt: number, alpha = 1): void {
    this.timeAcc += dt;
    this.waterTex.offset.x = (this.waterTex.offset.x + dt * 0.12) % 1;
    this.waterTex.offset.y = Math.sin(this.timeAcc * 0.7) * 0.04;

    if (this.turntableMode) {
      if (!this.turntableDragActive) {
        this.turntableUserSpin += dt * 0.55;
      }
      this.turntableGroup.rotation.y = this.turntableUserSpin;
      this.renderer.render(this.scene, this.camera);
      return;
    }

    if (!world) {
      this.setWeather('dusk', false);
      this.tableGroup.rotation.y = Math.sin(this.timeAcc * 0.16) * 0.045 + this.gyroTilt.roll * 0.04;
      this.tableGroup.rotation.x = this.gyroTilt.pitch * 0.025;
      this.relayOrb.rotation.y += dt * 1.2;
      this.renderer.render(this.scene, this.camera);
      return;
    }

    this.setWeather(world.config.weather, world.isEclipse);
    this.deployPreview.tick(dt);

    // Subtle gyro parallax on war-table
    this.tableGroup.rotation.y = this.gyroTilt.roll * 0.035;
    this.tableGroup.rotation.x = this.gyroTilt.pitch * 0.025;

    // Camera shake decay
    this.shakeIntensity = Math.max(0, Math.min(1.0, this.shakeIntensity + this.vfx.consumeShakeImpulse()));
    if (this.shakeIntensity > 0.005 && dt > 0) {
      const mag = this.shakeIntensity * 0.48;
      this.camera.position.set(
        this.cameraBasePos.x + (Math.random() - 0.5) * mag,
        this.cameraBasePos.y + (Math.random() - 0.5) * mag * 0.6,
        this.cameraBasePos.z + (Math.random() - 0.5) * mag,
      );
      this.camera.lookAt(this.cameraLookAt);
      this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 2.4);
    } else {
      this.camera.position.copy(this.cameraBasePos);
      this.camera.lookAt(this.cameraLookAt);
    }

    // Bridges visual state + diegetic HP / rebuild bar
    for (let i = 0; i < Math.min(2, world.bridges.length); i++) {
      const b = world.bridges[i];
      const bv = this.bridgeVisuals[i];
      bv.intactGroup.visible = !b.destroyed;
      bv.rubbleGroup.visible = b.destroyed;

      if (b.destroyed) {
        const progress = Math.max(0.02, Math.min(1, 1 - b.rebuildTimer / b.rebuildSec));
        bv.hpBarGroup.visible = true;
        bv.hpBarFill.scale.x = progress;
        (bv.hpBarFill.material as THREE.MeshBasicMaterial).color.setHex(0x38bdf8);
      } else if (b.hp < b.maxHp) {
        const ratio = Math.max(0.02, b.hp / b.maxHp);
        bv.hpBarGroup.visible = true;
        bv.hpBarFill.scale.x = ratio;
        (bv.hpBarFill.material as THREE.MeshBasicMaterial).color.setHex(ratio < 0.4 ? 0xef4444 : 0xfacc15);
        if (ratio < 0.55 && Math.random() < dt * 2.5) {
          this.vfx.spawnSmokePuff(bv.worldX, 0.55, bv.worldZ, 0x292524, 0.25);
        }
      } else {
        bv.hpBarGroup.visible = false;
      }
      bv.hpBarGroup.quaternion.copy(this.camera.quaternion);
    }

    // Relay beacon crystal & capture ring animation
    this.relayOrb.rotation.y += dt * 1.8;
    this.relayOrb.position.y = 2.35 + Math.sin(this.timeAcc * 3.0) * 0.08;
    if (world.relayOwner === 'player') {
      this.relayBeaconMat.color.setHex(0x38bdf8);
      this.relayBeaconMat.emissive.setHex(0x0284c7);
      this.relayRingMat.color.setHex(0x38bdf8);
      this.relayLight.color.setHex(0x38bdf8);
    } else if (world.relayOwner === 'enemy') {
      this.relayBeaconMat.color.setHex(0xf97316);
      this.relayBeaconMat.emissive.setHex(0xdc2626);
      this.relayRingMat.color.setHex(0xf97316);
      this.relayLight.color.setHex(0xf97316);
    } else {
      this.relayBeaconMat.color.setHex(0xe5e7eb);
      this.relayBeaconMat.emissive.setHex(0x9ca3af);
      this.relayRingMat.color.setHex(0xe5e7eb);
      this.relayLight.color.setHex(0xe5e7eb);
    }

    // Sync entities
    const aliveIds = new Set<number>();
    const entityMeta = new Map<number, { wx: number; wz: number; isBig: boolean; isMartian: boolean }>();

    for (const ent of world.entities) {
      aliveIds.add(ent.uid);
      const pose = interpolatePose(ent, alpha);
      const wx = pose.x - ARENA_WIDTH * 0.5;
      const wz = ARENA_HEIGHT * 0.5 - pose.y;
      entityMeta.set(ent.uid, {
        wx,
        wz,
        isBig: Boolean(ent.isTower || ent.maxHp >= 900),
        isMartian: ent.faction === 'martians',
      });

      let vis = this.entityVisuals.get(ent.uid);
      // Hot-swap fallback meshes once Blender GLB finishes loading
      if (vis && !vis.builtWithGlb && this.assets.isReady) {
        this.discardUnit(vis);
        this.entityVisuals.delete(ent.uid);
        vis = undefined;
      }

      if (!vis) {
        vis = createUnitVisual(ent.meshKey, ent.team === 'player', Boolean(ent.isTower), this.assets);
        vis.lastHp = ent.hp;
        this.unitLayer.add(vis.root);
        this.entityVisuals.set(ent.uid, vis);
      }

      // Hit recoil pulse when HP drops
      if (vis.lastHp > ent.hp + 0.5) {
        vis.hitFlashTimer = 0.14;
      }
      vis.lastHp = ent.hp;

      vis.root.position.set(wx, 0, wz);
      if (!ent.isTower && ent.category !== 'building') {
        vis.root.rotation.y = pose.facing - Math.PI * 0.5;
      }

      // Billboard HP bar; hide full-HP mobile units for cleaner tabletop readability
      const hpRatio = Math.max(0, Math.min(1, ent.hp / ent.maxHp));
      vis.hpBarFill.scale.x = Math.max(0.01, hpRatio);
      vis.hpBarGroup.visible = Boolean(ent.isTower || ent.category === 'building' || hpRatio < 0.99);
      if (vis.hpBarGroup.visible) {
        vis.hpBarGroup.quaternion.copy(this.camera.quaternion);
      }

      // Diegetic status rings
      vis.buffRing.visible = ent.buffTimer > 0;
      if (vis.buffRing.visible) vis.buffRing.rotation.z += dt * 2.5;
      vis.stunHalo.visible = ent.stunTimer > 0;
      if (vis.stunHalo.visible) vis.stunHalo.rotation.z += dt * 8.0;
      vis.slowRing.visible = ent.slowTimer > 0;
      vis.chargeAura.visible = ent.chargeReady;

      // Damaged buildings & heavy units emit rising smoke
      if ((ent.isTower || ent.maxHp >= 900) && hpRatio < 0.55 && Math.random() < dt * 2.4) {
        this.vfx.spawnSmokePuff(wx, ent.isTower ? 1.5 : 0.75, wz, 0x262626, ent.isTower ? 0.34 : 0.22);
      }

      // Procedural per-unit animation
      const spd = Math.hypot(ent.vx, ent.vy);
      const phase = this.timeAcc + ent.uid * 0.43;

      if (vis.tripodRig) {
        updateTripodIK(vis.tripodRig, phase, spd, ent.inRiver);
        if (ent.inRiver && spd > 0.1 && Math.random() < dt * 4.5) {
          this.vfx.spawnWaterSplash(wx, wz);
        }
      } else if (vis.isAir) {
        vis.bodyGroup.position.y = vis.baseY + Math.sin(phase * 2.8) * 0.14;
        vis.bodyGroup.rotation.z = Math.sin(phase * 1.9) * 0.06;
        if (ent.meshKey === 'monolith') {
          vis.bodyGroup.rotation.y += dt * 0.8;
        }
      } else if (!vis.isBuilding) {
        if (spd > 0.12) {
          const hopFreq = ent.movement === 'infantry' ? 11 : 8;
          vis.bodyGroup.position.y = Math.abs(Math.sin(phase * hopFreq)) * (ent.movement === 'infantry' ? 0.1 : 0.045);
          vis.bodyGroup.rotation.z = Math.sin(phase * hopFreq * 0.5) * 0.05;
        } else {
          vis.bodyGroup.position.y = 0;
          vis.bodyGroup.rotation.z = 0;
        }
      } else if (ent.meshKey === 'red_weed') {
        const pulse = 1 + Math.sin(phase * 2.5) * 0.06;
        vis.bodyGroup.scale.set(pulse, 1 / Math.sqrt(pulse), pulse);
      }

      // Brief impact scale squash on taking damage
      if (vis.hitFlashTimer > 0) {
        vis.hitFlashTimer = Math.max(0, vis.hitFlashTimer - dt);
        const punch = 1 + (vis.hitFlashTimer / 0.14) * 0.12;
        vis.bodyGroup.scale.set(punch, 1 / Math.sqrt(punch), punch);
      } else if (ent.meshKey !== 'red_weed') {
        vis.bodyGroup.scale.set(1, 1, 1);
      }
    }

    // Spawn death bursts for eliminated entities
    for (const [uid, vis] of this.entityVisuals.entries()) {
      if (!aliveIds.has(uid)) {
        const pos = vis.root.position;
        this.vfx.spawnDeathBurst(pos.x, pos.z, vis.isBuilding || vis.isWalker, vis.isWalker);
        this.discardUnit(vis);
        this.entityVisuals.delete(uid);
      }
    }

    this.vfx.sync(world.vfxEvents, world.zones, dt);
    this.renderer.render(this.scene, this.camera);
  }
}
