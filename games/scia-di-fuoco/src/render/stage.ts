// Scene, lights, islands, ships and camera.
import * as THREE from 'three';
import { ISLANDS } from '../sim/data.ts';
import type { Ship } from '../sim/ship.ts';
import type { World } from '../sim/world.ts';
import type { Assets } from './assets.ts';
import { Effects } from './fx.ts';
import { createOcean, createSky, createWakeMaterial, HORIZON, SUN_DIR, Wake } from './ocean.ts';
import { Quality } from './quality.ts';
import { waveHeight } from './waves.ts';

interface ShipView {
  root: THREE.Group;
  turret: THREE.Object3D | null;
  barrel: THREE.Object3D | null;
  radar: THREE.Object3D | null;
  wake: Wake;
  smoke: number;
}

export interface CameraRig {
  yaw: number;
  range: number;   // distance of the aim point
  zoom: boolean;
  shake: number;
}

export class Stage {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(58, 1, 1.5, 4000);
  readonly effects = new Effects();
  readonly quality: Quality;
  private readonly sky = createSky();
  private readonly ocean;
  private readonly wakeMaterial = createWakeMaterial();
  private views: ShipView[] = [];
  private readonly assets: Assets;
  private readonly tinted = new Map<string, THREE.Material>();
  private readonly look = new THREE.Vector3();
  private readonly want = new THREE.Vector3();
  private readonly probe = new THREE.Vector3();
  private snap = true;
  private width = 1;
  private height = 1;

  constructor(canvas: HTMLCanvasElement, assets: Assets) {
    this.assets = assets;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.ocean = createOcean(Math.min(window.innerWidth, window.innerHeight) < 500 ? 112 : 150);
    this.quality = new Quality((level) => {
      this.effects.density = level.particles;
      this.resize();
    });
    this.scene.fog = new THREE.Fog(HORIZON, 500, 1700);
    this.scene.add(this.sky, this.ocean.mesh, this.effects.group);
    const hemi = new THREE.HemisphereLight('#cfe4ff', '#35505c', 1.6);
    const sun = new THREE.DirectionalLight('#ffe9c8', 2.6);
    sun.position.copy(SUN_DIR).multiplyScalar(100);
    // A second, cool light so the shaded side of a hull still reads on a small screen.
    const fill = new THREE.DirectionalLight('#a8c8ff', 0.7);
    fill.position.set(60, 30, -80);
    this.scene.add(hemi, sun, fill);
    for (const island of ISLANDS) {
      const model = assets.models.get(island.model)!.clone(true);
      model.position.set(island.x, -0.6, island.z);
      model.scale.set(island.r, island.h, island.r);
      model.rotation.y = island.turn;
      this.scene.add(model);
    }
    window.addEventListener('resize', () => this.resize());
    // iOS can report the old size while the phone is still turning, so measure again afterwards.
    window.addEventListener('orientationchange', () => setTimeout(() => this.resize(), 300));
    window.visualViewport?.addEventListener('resize', () => this.resize());
    this.resize();
  }

  resize(): void {
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    const ratio = Math.min(window.devicePixelRatio || 1, this.quality.level.pixelRatio);
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(this.width, this.height, false);
    this.camera.aspect = this.width / this.height;
    this.camera.updateProjectionMatrix();
    this.effects.setViewport(this.height * ratio, this.camera.fov);
  }

  /** Team-tinted copy of the shared ship material, made once per team. */
  private teamMaterial(source: THREE.Material, team: number): THREE.Material {
    const key = `${source.uuid}:${team}`;
    let m = this.tinted.get(key);
    if (!m) {
      m = source.clone();
      const std = m as THREE.MeshStandardMaterial;
      std.color.multiply(new THREE.Color(team === 0 ? '#e4f1ff' : '#e9c9b4'));
      // No environment map, so tame the metalness or the hull turns black.
      if (std.metalnessMap) std.metalness = 0.45;
      this.tinted.set(key, m);
    }
    return m;
  }

  setShips(w: World): void {
    for (const v of this.views) this.scene.remove(v.root, v.wake.mesh);
    this.effects.clear();
    this.views = w.ships.map((s) => {
      const model = this.assets.models.get(s.cls.model)!.clone(true);
      model.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (mesh.isMesh) mesh.material = this.teamMaterial(mesh.material as THREE.Material, s.team);
      });
      const root = new THREE.Group();
      root.rotation.order = 'YXZ';
      root.add(model);
      const pennant = new THREE.Mesh(
        new THREE.PlaneGeometry(5, 1.8),
        new THREE.MeshBasicMaterial({ color: s.team === 0 ? '#2fa8ff' : '#ff4b36', side: THREE.DoubleSide, toneMapped: false }),
      );
      pennant.position.set(0, s.cls.deckY + 9.5, -s.cls.length * 0.02);
      pennant.rotation.y = Math.PI / 2;
      root.add(pennant);
      const wake = new Wake(s.cls.beam * 0.6, this.wakeMaterial);
      this.scene.add(root, wake.mesh);
      return {
        root,
        turret: model.getObjectByName('Turret_Main') ?? null,
        barrel: model.getObjectByName('Barrel_Main') ?? null,
        radar: model.getObjectByName('Radar_Top') ?? null,
        wake,
        smoke: 0,
      };
    });
    this.snap = true;
  }

  private updateShip(s: Ship, v: ShipView, time: number, dt: number): void {
    const sin = Math.sin(s.heading);
    const cos = Math.cos(s.heading);
    const half = s.cls.length * 0.4;
    const bow = waveHeight(s.x + sin * half, s.z + cos * half, time);
    const stern = waveHeight(s.x - sin * half, s.z - cos * half, time);
    const sink = s.alive ? 0 : s.sunk;
    v.root.position.set(s.x, (bow + stern) * 0.3 - sink * sink * 0.07, s.z);
    v.root.rotation.set(
      -Math.atan2(bow - stern, half * 2) * 0.7 - Math.min(0.35, sink * 0.03),
      s.heading,
      s.roll + Math.sin(time * 0.9 + s.id * 2) * 0.012 + Math.min(0.6, sink * 0.06) * (s.id % 2 ? 1 : -1),
    );
    v.root.visible = sink < 14;
    if (v.turret) v.turret.rotation.y = s.turretYaw;
    if (v.barrel) v.barrel.rotation.x = -s.barrelElev;
    if (v.radar && s.alive) v.radar.rotation.y += dt * 2.4;
    v.wake.mesh.visible = sink < 8;
    v.wake.update(dt, s.x - sin * s.cls.length * 0.45, s.z - cos * s.cls.length * 0.45, s.heading, s.speed);

    const hurt = s.hp / s.maxHp;
    v.smoke -= dt;
    if (v.smoke <= 0 && v.root.visible && (hurt < 0.55 || !s.alive)) {
      const heavy = hurt < 0.25;
      v.smoke = (heavy ? 0.13 : 0.3) / this.effects.density;
      this.effects.smokePlume(s.x - sin * 4, s.cls.deckY + 4 - sink * 0.5, s.z - cos * 4, heavy);
    }
    // bow spray
    if (s.alive && s.speed > 9 && Math.random() < dt * 9 * this.effects.density) {
      this.effects.splash(s.x + sin * s.cls.length * 0.48, s.z + cos * s.cls.length * 0.48, 0.16);
    }
  }

  /** Chase camera that orbits the ship; zoom looks through binoculars from the mast. */
  private updateCamera(focus: Ship, rig: CameraRig, dt: number): void {
    const sin = Math.sin(rig.yaw);
    const cos = Math.cos(rig.yaw);
    const range = rig.range;
    const portraitish = this.camera.aspect < 1.5 ? 1.15 : 1;
    if (rig.zoom) {
      this.want.set(focus.x + sin * 4, 27, focus.z + cos * 4);
      this.probe.set(focus.x + sin * range, 1, focus.z + cos * range);
    } else {
      const back = (focus.cls.length * 1.25 + 20) * portraitish;
      this.want.set(focus.x - sin * back, 33 + range * 0.03, focus.z - cos * back);
      // tilted down so our ship clears the thumbs and the horizon sits in the upper third
      this.probe.set(focus.x + sin * (range * 0.28 + 22), 0, focus.z + cos * (range * 0.28 + 22));
    }
    const k = this.snap ? 1 : 1 - Math.exp(-dt * 12);
    this.camera.position.lerp(this.want, k);
    this.look.lerp(this.probe, k);
    this.snap = false;
    rig.shake = Math.max(0, rig.shake - dt * 2.5);
    this.camera.lookAt(this.look);
    if (rig.shake > 0) {
      this.camera.position.x += (Math.random() - 0.5) * rig.shake;
      this.camera.position.y += (Math.random() - 0.5) * rig.shake;
    }
    // The field of view is vertical, so narrow and tall screens need more of it to see the sides.
    const aspect = this.camera.aspect;
    const base = aspect < 1 ? (rig.zoom ? 28 : 74) : rig.zoom ? 16 : aspect < 1.6 ? 58 : 50;
    if (Math.abs(this.camera.fov - base) > 0.05) {
      this.camera.fov += (base - this.camera.fov) * (1 - Math.exp(-dt * 10));
      this.camera.updateProjectionMatrix();
      this.effects.setViewport(this.height * this.renderer.getPixelRatio(), this.camera.fov);
    }
  }

  render(w: World, focus: Ship, rig: CameraRig, time: number, dt: number): void {
    for (let i = 0; i < this.views.length; i++) this.updateShip(w.ships[i], this.views[i], time, dt);
    this.effects.update(w, dt);
    this.updateCamera(focus, rig, dt);
    this.wakeMaterial.uniforms.uTime.value = time;
    this.ocean.update(time, this.camera.position.x, this.camera.position.z);
    this.sky.position.copy(this.camera.position);
    this.renderer.render(this.scene, this.camera);
  }

  /** World point -> CSS pixels. Returns false when it is behind the camera. */
  project(x: number, y: number, z: number, out: { x: number; y: number }): boolean {
    this.probe.set(x, y, z).project(this.camera);
    out.x = (this.probe.x * 0.5 + 0.5) * this.width;
    out.y = (-this.probe.y * 0.5 + 0.5) * this.height;
    return this.probe.z < 1;
  }
}
