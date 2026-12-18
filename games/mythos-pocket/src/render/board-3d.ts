import * as THREE from 'three';
import type { LocationRuleId } from '../data/locations.ts';
import { LOCATION_MAP } from '../data/locations.ts';
import { loadModel } from './assets.ts';
import { createProceduralSurgeOrb } from './fallback-meshes.ts';
import type { SceneManager, SceneSubscriber } from './scene-manager.ts';

interface LaneLocation {
  locationId: LocationRuleId;
  revealed: boolean;
}

interface LaneDiorama {
  group: THREE.Group;
  item: THREE.Object3D | null;
  cover: THREE.Group;
  halo: THREE.Mesh;
  light: THREE.PointLight;
  baseY: number;
  pulse: number;
  pulseDir: number;
  locationId: LocationRuleId | null;
  revealed: boolean;
}

export class Board3DBackground implements SceneSubscriber {
  private manager: SceneManager;
  private root = new THREE.Group();
  private tableRoot = new THREE.Group();
  private fallback = new THREE.Group();
  private surgeOrb: THREE.Group;
  private tableLight: THREE.PointLight;
  private lanes: LaneDiorama[] = [];
  private pendingLanes: LaneLocation[] = [];
  private locationsScene: THREE.Object3D | null = null;
  private loaded = false;
  private unsub: () => void;
  private visible = false;

  constructor(manager: SceneManager) {
    this.manager = manager;
    this.root.visible = false;

    this.buildFallback();
    this.tableRoot.add(this.fallback);
    this.tableRoot.position.set(0, -0.62, -1.15);
    this.root.add(this.tableRoot);

    this.surgeOrb = createProceduralSurgeOrb();
    this.surgeOrb.position.set(0, -0.16, -1.72);
    this.surgeOrb.scale.setScalar(0.62);
    this.root.add(this.surgeOrb);

    this.tableLight = new THREE.PointLight('#ffca7a', 3.2, 4.2, 1.7);
    this.tableLight.position.set(0, 0.25, -0.8);
    this.root.add(this.tableLight);

    const brassMat = new THREE.MeshStandardMaterial({ color: '#b9813e', metalness: 0.65, roughness: 0.34 });
    const darkMat = new THREE.MeshStandardMaterial({ color: '#2b1a12', roughness: 0.88 });
    for (let i = 0; i < 3; i++) {
      const laneRoot = new THREE.Group();
      laneRoot.position.set((i - 1) * 1.05, 0.42, 0.28);
      const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.36, 0.42, 10), brassMat);
      pedestal.position.y = -0.21;
      pedestal.castShadow = false;
      laneRoot.add(pedestal);
      const topRing = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.035, 10), darkMat);
      topRing.position.y = 0.01;
      laneRoot.add(topRing);
      const halo = new THREE.Mesh(
        new THREE.TorusGeometry(0.33, 0.014, 5, 24),
        new THREE.MeshBasicMaterial({ color: '#e0b35a', transparent: true, opacity: 0.72 })
      );
      halo.rotation.x = Math.PI / 2;
      halo.position.y = 0.035;
      laneRoot.add(halo);
      const laneLight = new THREE.PointLight('#ffca7a', 2.4, 2.1, 2.0);
      laneLight.position.set(0, 0.42, 0.12);
      laneRoot.add(laneLight);
      const cover = this.createCover();
      laneRoot.add(cover);
      this.tableRoot.add(laneRoot);
      this.lanes.push({
        group: laneRoot,
        item: null,
        cover,
        halo,
        light: laneLight,
        baseY: laneRoot.position.y,
        pulse: 0,
        pulseDir: 1,
        locationId: null,
        revealed: false,
      });
    }

    this.manager.scene.add(this.root);
    this.unsub = this.manager.subscribe(this);
    void this.loadBlenderSet();
  }

  private buildFallback(): void {
    const wood = new THREE.MeshStandardMaterial({ color: '#4a2a19', roughness: 0.8 });
    const brass = new THREE.MeshStandardMaterial({ color: '#c9974a', metalness: 0.7, roughness: 0.3 });
    const top = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, 0.12, 28), wood);
    top.position.set(0, 0, 0);
    this.fallback.add(top);
    for (let i = 0; i < 3; i++) {
      const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.37, 0.12, 8), brass);
      plinth.position.set((i - 1) * 1.05, 0.12, 0.18);
      this.fallback.add(plinth);
    }
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 0.8, 10), wood);
    foot.position.set(0, -0.55, 0);
    this.fallback.add(foot);
  }

  private createCover(): THREE.Group {
    const cover = new THREE.Group();
    const cloth = new THREE.Mesh(
      new THREE.CylinderGeometry(0.3, 0.34, 0.22, 9),
      new THREE.MeshStandardMaterial({ color: '#2a1a12', roughness: 0.94 })
    );
    cloth.position.y = 0.12;
    cover.add(cloth);
    const cord = new THREE.Mesh(
      new THREE.TorusGeometry(0.3, 0.012, 5, 24),
      new THREE.MeshStandardMaterial({ color: '#c9974a', metalness: 0.7, roughness: 0.3 })
    );
    cord.rotation.x = Math.PI / 2;
    cord.position.y = 0.21;
    cover.add(cord);
    const seal = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.06, 0.02, 12),
      new THREE.MeshStandardMaterial({ color: '#8a2a28', roughness: 0.55 })
    );
    seal.position.set(0, 0.23, 0.04);
    cover.add(seal);
    const sealStar = new THREE.Mesh(
      new THREE.CircleGeometry(0.035, 5),
      new THREE.MeshBasicMaterial({ color: '#e0b35a' })
    );
    sealStar.position.set(0, 0.23, 0.052);
    cover.add(sealStar);
    const frontSeal = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.05, 0.018, 12),
      new THREE.MeshStandardMaterial({ color: '#8a2a28', roughness: 0.55 })
    );
    frontSeal.rotation.x = Math.PI / 2;
    frontSeal.position.set(0, 0.12, 0.31);
    cover.add(frontSeal);
    const frontStar = new THREE.Mesh(
      new THREE.CircleGeometry(0.028, 5),
      new THREE.MeshBasicMaterial({ color: '#e0b35a' })
    );
    frontStar.position.set(0, 0.12, 0.322);
    cover.add(frontStar);
    return cover;
  }

  private async loadBlenderSet(): Promise<void> {
    const [table, locations] = await Promise.all([loadModel('table'), loadModel('locations')]);
    if (table) {
      const tableScene = table.scene;
      tableScene.position.set(0, 0, 0);
      this.tableRoot.add(tableScene);
      this.fallback.visible = false;
    }
    this.locationsScene = locations?.scene ?? null;
    this.loaded = true;
    this.applyLanes(this.pendingLanes);
  }

  private applyLanes(lanes: LaneLocation[]): void {
    for (let i = 0; i < this.lanes.length; i++) {
      const lane = this.lanes[i];
      const next = lanes[i];
      if (!next) continue;
      if (lane.locationId !== next.locationId && this.locationsScene) {
        if (lane.item) {
          lane.group.remove(lane.item);
          lane.item = null;
        }
        const source = this.locationsScene.getObjectByName(`loc_${next.locationId}`);
        if (source) {
          const clone = source.clone(true);
          clone.position.set(0, 0, 0);
          clone.rotation.set(0, 0, 0);
          clone.scale.setScalar(1.0);
          clone.position.x = i === 0 ? 0.24 : i === 2 ? -0.24 : 0;
          lane.item = clone;
          lane.group.add(clone);
        } else {
          lane.item = this.fallbackDiorama(next.locationId);
          lane.group.add(lane.item);
        }
        lane.locationId = next.locationId;
      }
      lane.revealed = next.revealed;
      if (lane.item) lane.item.visible = next.revealed;
      lane.cover.visible = !next.revealed;
    }
  }

  private fallbackDiorama(locationId: LocationRuleId): THREE.Object3D {
    const color = LOCATION_MAP[locationId]?.accentHex ?? '#c9974a';
    const group = new THREE.Group();
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.32, 0.06, 10),
      new THREE.MeshStandardMaterial({ color: '#3a2416', roughness: 0.9 })
    );
    base.position.y = 0.03;
    const gem = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.18, 0),
      new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: 0.35,
        metalness: 0.5,
        roughness: 0.3,
      })
    );
    gem.position.y = 0.24;
    group.add(base, gem);
    return group;
  }

  setLaneLocations(lanes: LaneLocation[]): void {
    this.pendingLanes = lanes;
    if (this.loaded) this.applyLanes(lanes);
  }

  setVisible(visible: boolean): void {
    this.visible = visible;
    this.root.visible = visible;
    this.tableLight.visible = visible;
  }

  setSurgeLevel(stakes: 1 | 2 | 4 | 8): void {
    const scale = stakes === 1 ? 0.58 : stakes === 2 ? 0.74 : stakes === 4 ? 0.9 : 1.08;
    this.surgeOrb.scale.setScalar(scale);
  }

  /** Bounces a lane diorama, its halo and lamp after a turn resolves. */
  pulseLane(laneIndex: number, side: 'player' | 'ai' = 'player'): void {
    const lane = this.lanes[laneIndex];
    if (!lane) return;
    lane.pulse = 1;
    lane.pulseDir = side === 'ai' ? -1 : 1;
  }

  update(dt: number, elapsed: number): void {
    if (!this.visible) return;
    this.surgeOrb.rotation.y = elapsed * 0.8;
    this.surgeOrb.position.y = -0.16 + Math.sin(elapsed * 1.8) * 0.04;
    for (let i = 0; i < this.lanes.length; i++) {
      const lane = this.lanes[i];
      const haloMat = lane.halo.material as THREE.MeshBasicMaterial;
      if (lane.pulse > 0) {
        lane.pulse = Math.max(0, lane.pulse - dt * 1.8);
        const wave = Math.sin(lane.pulse * Math.PI);
        lane.group.position.y = lane.baseY + wave * 0.075 * lane.pulseDir;
        haloMat.opacity = 0.72 + wave * 0.28;
        lane.light.intensity = 2.4 + wave * 3.2;
      } else {
        lane.group.position.y = lane.baseY;
        haloMat.opacity = 0.72;
        lane.light.intensity = 2.4;
      }
      if (lane.item && lane.revealed) {
        lane.item.rotation.y = Math.sin(elapsed * 0.35 + i * 1.7) * 0.08;
        const bounce = lane.pulse > 0 ? 1 + Math.sin(lane.pulse * Math.PI) * 0.05 : 1;
        lane.item.scale.setScalar(bounce);
      }
    }
  }

  dispose(): void {
    this.unsub();
    this.manager.scene.remove(this.root);
  }
}
