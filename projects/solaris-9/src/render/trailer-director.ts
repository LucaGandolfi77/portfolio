import * as THREE from 'three';
import type { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { cinemaScore } from '../audio/cinema-score';
import { getActiveShot, sampleCameraState, TimelinePlayer } from '../core/timeline-player';
import { buildProceduralCastRig } from './fallback-rigs';
import type { StageModule } from './stage-engine';

export type CinemaLensMm = 24 | 50 | 85;

const LENS_FOV: Record<CinemaLensMm, number> = {
  24: 64,
  50: 36,
  85: 22,
};

export class TrailerDirectorModule implements StageModule {
  readonly player = new TimelinePlayer();
  private readonly group = new THREE.Group();
  private bramble!: THREE.Group;
  private pip!: THREE.Group;
  private sentinel!: THREE.Group;
  private keyLight = new THREE.DirectionalLight(0xfbbf24, 2.3);
  private rimLight = new THREE.PointLight(0x14e8b4, 2.5, 14);
  private freeCam = false;
  private lensOverride: CinemaLensMm | null = null;
  private cameraRef: THREE.PerspectiveCamera | null = null;
  private controlsRef: OrbitControls | null = null;
  private onTick?: (timeSec: number, playing: boolean) => void;

  constructor(onTick?: (timeSec: number, playing: boolean) => void) {
    this.onTick = onTick;
  }

  mount(scene: THREE.Scene, camera: THREE.PerspectiveCamera, controls: OrbitControls): void {
    this.cameraRef = camera;
    this.controlsRef = controls;
    controls.enabled = this.freeCam;

    this.group.clear();
    const amb = new THREE.AmbientLight(0x1e293b, 0.9);
    this.keyLight.position.set(4, 6, 4);
    this.rimLight.position.set(-2, 2.2, 2);
    this.group.add(amb, this.keyLight, this.rimLight);

    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(6, 48),
      new THREE.MeshStandardMaterial({ color: 0x091020, roughness: 0.75, metalness: 0.2 })
    );
    floor.rotation.x = -Math.PI / 2;
    this.group.add(floor);

    this.bramble = buildProceduralCastRig('bramble-7');
    this.bramble.position.set(-0.65, 0, 0);
    this.pip = buildProceduralCastRig('pip');
    this.pip.position.set(0.65, 0, 0.2);
    this.pip.scale.setScalar(0.65);
    this.sentinel = buildProceduralCastRig('sentinel-0');
    this.sentinel.position.set(0, 1.8, -2.6);

    this.group.add(this.bramble, this.pip, this.sentinel);
    scene.add(this.group);
    this.applyCameraFromTimeline();
  }

  unmount(scene: THREE.Scene): void {
    this.player.pause();
    cinemaScore.stopPad();
    scene.remove(this.group);
  }

  setFreeCam(enabled: boolean): void {
    this.freeCam = enabled;
    if (this.controlsRef) {
      this.controlsRef.enabled = enabled;
    }
  }

  setLensOverride(mm: CinemaLensMm | null): void {
    this.lensOverride = mm;
    this.applyCameraFromTimeline();
  }

  private applyCameraFromTimeline(): void {
    if (!this.cameraRef || this.freeCam) return;
    const sample = sampleCameraState(this.player.time);
    this.cameraRef.position.set(...sample.pos);
    this.cameraRef.lookAt(...sample.target);
    this.cameraRef.fov = this.lensOverride ? LENS_FOV[this.lensOverride] : sample.fov;
    this.cameraRef.updateProjectionMatrix();
  }

  update(dt: number, elapsed: number): void {
    const t = this.player.step(dt);
    cinemaScore.syncTrailerScore(t, this.player.playing);

    const shot = getActiveShot(t);
    if (shot.mood === 'golden') {
      this.keyLight.color.set('#fbbf24');
      this.sentinel.visible = false;
    } else if (shot.mood === 'alert') {
      this.keyLight.color.set('#ff4769');
      this.sentinel.visible = true;
    } else {
      this.keyLight.color.set('#38bdf8');
      this.sentinel.visible = t >= 30;
    }

    // Animate cast
    this.pip.position.y = Math.sin(elapsed * 2.6) * 0.08;
    this.bramble.rotation.y = Math.sin(t * 0.2) * 0.25 + 0.3;
    this.sentinel.rotation.y = elapsed * 0.9;

    this.applyCameraFromTimeline();
    this.onTick?.(t, this.player.playing);
  }
}
