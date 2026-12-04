import * as THREE from 'three';
import type { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { CAST_CHARACTERS, type CharacterId } from '../data/cast-data';
import { buildProceduralCastRig } from './fallback-rigs';
import type { StageEngine, StageModule } from './stage-engine';

export type RenderPassMode = 'final' | 'clay' | 'wireframe' | 'uv' | 'cutaway';
export type LightingMood = 'midnight' | 'golden' | 'alert' | 'studio';
export type CharacterEmote = 'idle' | 'happy' | 'curious' | 'alert';

const GLB_GROUP_NAMES: Record<CharacterId, string> = {
  'bramble-7': 'Bramble7',
  pip: 'Pip',
  'sentinel-0': 'Sentinel0',
  'aether-manta': 'AetherManta',
  'seed-core': 'SeedCore',
};

export interface ProjectedCallout {
  id: string;
  x: number;
  y: number;
  visible: boolean;
  label: { en: string; it: string };
}

export class CharacterStageModule implements StageModule {
  private readonly engine: StageEngine;
  private readonly group = new THREE.Group();
  private readonly rigContainer = new THREE.Group();
  private readonly baseMaterials = new WeakMap<THREE.Mesh, THREE.Material | THREE.Material[]>();
  private readonly basePositions = new WeakMap<THREE.Object3D, THREE.Vector3>();
  private currentId: CharacterId = 'bramble-7';
  private passMode: RenderPassMode = 'final';
  private lightingMood: LightingMood = 'midnight';
  private emote: CharacterEmote = 'idle';
  private currentRig: THREE.Group | null = null;
  private explodeFactor = 0;

  private keyLight = new THREE.DirectionalLight(0xffffff, 2.2);
  private rimLight = new THREE.DirectionalLight(0x14e8b4, 1.6);
  private ambientLight = new THREE.AmbientLight(0x3a4d7a, 0.85);
  private cameraRef: THREE.PerspectiveCamera | null = null;
  private onCalloutUpdate?: (pins: ProjectedCallout[]) => void;

  constructor(engine: StageEngine, onCalloutUpdate?: (pins: ProjectedCallout[]) => void) {
    this.engine = engine;
    this.onCalloutUpdate = onCalloutUpdate;
  }

  mount(scene: THREE.Scene, camera: THREE.PerspectiveCamera, controls: OrbitControls): void {
    this.cameraRef = camera;
    camera.position.set(0, 1.65, 3.7);
    camera.fov = 42;
    camera.updateProjectionMatrix();
    controls.enabled = true;
    controls.target.set(0, 0.9, 0);
    controls.minDistance = 1.6;
    controls.maxDistance = 8.0;

    this.group.clear();
    this.keyLight.position.set(3, 5, 4);
    this.rimLight.position.set(-4, 2.5, -3);
    this.group.add(this.ambientLight, this.keyLight, this.rimLight);

    // Turntable plinth
    const plinth = new THREE.Mesh(
      new THREE.CylinderGeometry(1.15, 1.28, 0.1, 40),
      new THREE.MeshStandardMaterial({ color: 0x0d1629, metalness: 0.65, roughness: 0.35 })
    );
    plinth.position.y = -0.05;
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.16, 0.018, 12, 48),
      new THREE.MeshStandardMaterial({ color: 0x14e8b4, emissive: 0x14e8b4, emissiveIntensity: 1.5 })
    );
    ring.rotation.x = Math.PI / 2;
    this.group.add(plinth, ring, this.rigContainer);

    scene.add(this.group);
    this.applyLightingMood(this.lightingMood);
    void this.setCharacter(this.currentId);
  }

  unmount(scene: THREE.Scene): void {
    scene.remove(this.group);
    this.onCalloutUpdate?.([]);
  }

  async setCharacter(id: CharacterId): Promise<void> {
    this.currentId = id;
    this.rigContainer.clear();

    let rig: THREE.Group | null = null;
    const gltf = await this.engine.loadCastGltf();
    if (gltf) {
      const targetName = GLB_GROUP_NAMES[id];
      const found = gltf.getObjectByName(targetName);
      if (found) {
        rig = found.clone(true) as THREE.Group;
        // Blender Z-up -> glTF Y-up export puts meshes at origin
      }
    }
    if (!rig) {
      rig = buildProceduralCastRig(id);
    }

    rig.traverse((obj) => {
      this.basePositions.set(obj, obj.position.clone());
      if (obj instanceof THREE.Mesh) {
        this.baseMaterials.set(obj, obj.material);
      }
    });

    this.currentRig = rig;
    this.rigContainer.add(rig);
    this.applyRenderPass(this.passMode);
  }

  setRenderPass(mode: RenderPassMode): void {
    this.passMode = mode;
    this.applyRenderPass(mode);
  }

  setLightingMood(mood: LightingMood): void {
    this.lightingMood = mood;
    this.applyLightingMood(mood);
  }

  setEmote(emote: CharacterEmote): void {
    this.emote = emote;
  }

  private applyLightingMood(mood: LightingMood): void {
    if (mood === 'midnight') {
      this.keyLight.color.set('#a5f3fc');
      this.keyLight.intensity = 1.8;
      this.rimLight.color.set('#14e8b4');
      this.rimLight.intensity = 2.2;
      this.ambientLight.color.set('#1e293b');
    } else if (mood === 'golden') {
      this.keyLight.color.set('#fbbf24');
      this.keyLight.intensity = 2.6;
      this.rimLight.color.set('#a855f7');
      this.rimLight.intensity = 1.8;
      this.ambientLight.color.set('#451a03');
    } else if (mood === 'alert') {
      this.keyLight.color.set('#ff4769');
      this.keyLight.intensity = 2.5;
      this.rimLight.color.set('#fb7185');
      this.rimLight.intensity = 2.0;
      this.ambientLight.color.set('#3b0712');
    } else {
      this.keyLight.color.set('#ffffff');
      this.keyLight.intensity = 2.4;
      this.rimLight.color.set('#93c5fd');
      this.rimLight.intensity = 1.4;
      this.ambientLight.color.set('#475569');
    }
  }

  private createUvCheckerTexture(): THREE.CanvasTexture {
    const cvs = document.createElement('canvas');
    cvs.width = 256;
    cvs.height = 256;
    const ctx = cvs.getContext('2d')!;
    const step = 32;
    for (let y = 0; y < 256; y += step) {
      for (let x = 0; x < 256; x += step) {
        const even = ((x + y) / step) % 2 === 0;
        ctx.fillStyle = even ? '#14e8b4' : '#0f172a';
        ctx.fillRect(x, y, step, step);
      }
    }
    const tex = new THREE.CanvasTexture(cvs);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 3);
    return tex;
  }

  private applyRenderPass(mode: RenderPassMode): void {
    if (!this.currentRig) return;

    const clayMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.72, metalness: 0.05 });
    const wireMat = new THREE.MeshBasicMaterial({ color: 0x14e8b4, wireframe: true });
    const uvMat = mode === 'uv' ? new THREE.MeshStandardMaterial({ map: this.createUvCheckerTexture(), roughness: 0.5 }) : null;

    this.currentRig.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      const orig = this.baseMaterials.get(obj);
      if (mode === 'final' || mode === 'cutaway') {
        if (orig) obj.material = orig;
      } else if (mode === 'clay') {
        obj.material = clayMat;
      } else if (mode === 'wireframe') {
        obj.material = wireMat;
      } else if (mode === 'uv' && uvMat) {
        obj.material = uvMat;
      }
    });
  }

  update(dt: number, elapsed: number): void {
    const targetExplode = this.passMode === 'cutaway' ? 1 : 0;
    this.explodeFactor += (targetExplode - this.explodeFactor) * Math.min(1, dt * 8);

    if (!this.currentRig) return;

    // Gentle turntable rotation
    this.rigContainer.rotation.y += dt * 0.28;

    // Emote & idle rig motion
    const spec = CAST_CHARACTERS.find((c) => c.id === this.currentId)!;
    const bounce = this.emote === 'happy' ? Math.abs(Math.sin(elapsed * 5.2)) * 0.09 : Math.sin(elapsed * 2.0) * 0.025;
    this.currentRig.position.y = bounce;

    const head = this.currentRig.getObjectByName('HeadUnit');
    if (head) {
      head.rotation.z = this.emote === 'curious' ? 0.22 : Math.sin(elapsed * 1.4) * 0.04;
      head.rotation.x = this.emote === 'alert' ? -0.15 : 0;
    }

    const outerGyro = this.currentRig.getObjectByName('OuterGyro');
    const innerGyro = this.currentRig.getObjectByName('InnerGyro');
    if (outerGyro) outerGyro.rotation.y = elapsed * (this.emote === 'alert' ? 2.4 : 0.7);
    if (innerGyro) innerGyro.rotation.x = elapsed * (this.emote === 'alert' ? 3.1 : 1.1);

    const fins = this.currentRig.getObjectByName('PetalFins');
    if (fins) fins.rotation.y = elapsed * 0.9;

    const ring = this.currentRig.getObjectByName('ContainmentRing');
    if (ring) ring.rotation.z = elapsed * 0.85;

    // Apply Exploded Cutaway offsets
    for (const pin of spec.callouts) {
      const part = this.currentRig.getObjectByName(pin.partName);
      if (part) {
        const base = this.basePositions.get(part) ?? new THREE.Vector3();
        part.position.set(
          base.x + pin.explodeVec[0] * this.explodeFactor,
          base.y + pin.explodeVec[1] * this.explodeFactor,
          base.z + pin.explodeVec[2] * this.explodeFactor
        );
      }
    }

    // Project 3D callout pins when in cutaway mode
    if (this.onCalloutUpdate && this.cameraRef) {
      if (this.explodeFactor < 0.15) {
        this.onCalloutUpdate([]);
      } else {
        const w = window.innerWidth;
        const h = window.innerHeight;
        const pins: ProjectedCallout[] = spec.callouts.map((c) => {
          const worldPt = new THREE.Vector3(
            c.localPos[0] + c.explodeVec[0] * this.explodeFactor,
            c.localPos[1] + c.explodeVec[1] * this.explodeFactor,
            c.localPos[2] + c.explodeVec[2] * this.explodeFactor
          );
          this.rigContainer.localToWorld(worldPt);
          worldPt.project(this.cameraRef!);
          return {
            id: c.id,
            x: (worldPt.x * 0.5 + 0.5) * w,
            y: (-worldPt.y * 0.5 + 0.5) * h,
            visible: worldPt.z < 1,
            label: c.label,
          };
        });
        this.onCalloutUpdate(pins);
      }
    }
  }
}
