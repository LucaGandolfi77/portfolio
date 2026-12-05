import * as THREE from 'three';
import { loadModel } from './assets.ts';
import type { SceneManager, SceneSubscriber } from './scene-manager.ts';

type OwlClip = 'idle' | 'blink' | 'headTilt' | 'hoot' | 'hop' | 'sleep';

export class Sanctum implements SceneSubscriber {
  private manager: SceneManager;
  private root = new THREE.Group();
  private fallback = new THREE.Group();
  private unsub: () => void;
  private visible = true;

  private owl: THREE.Object3D | null = null;
  private owlMixer: THREE.AnimationMixer | null = null;
  private owlActions = new Map<string, THREE.AnimationAction>();
  private currentOwlAction: THREE.AnimationAction | null = null;
  private blinkTimer = 4.5;
  private headTimer = 9;
  private oneShot = false;
  private reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  private dust: THREE.Points | null = null;
  private dustBase: Float32Array | null = null;
  private embers: THREE.Points | null = null;
  private emberVel: Float32Array | null = null;

  constructor(manager: SceneManager) {
    this.manager = manager;
    this.root.name = 'sanctum';
    this.buildFallback();
    this.root.add(this.fallback);
    this.buildDust();
    this.buildEmbers();
    this.manager.scene.add(this.root);
    this.unsub = this.manager.subscribe(this);

    void this.loadStudy();
    void this.loadOwl();
  }

  private buildFallback(): void {
    const wood = new THREE.MeshStandardMaterial({ color: '#4a2a19', roughness: 0.8 });
    const wall = new THREE.MeshStandardMaterial({ color: '#3a2416', roughness: 0.95 });
    const brass = new THREE.MeshStandardMaterial({ color: '#c9974a', metalness: 0.75, roughness: 0.3 });
    const glow = new THREE.MeshStandardMaterial({
      color: '#ffd7a0',
      emissive: '#ffb45a',
      emissiveIntensity: 1.6,
      roughness: 0.3,
    });

    const floor = new THREE.Mesh(new THREE.BoxGeometry(6, 0.12, 4), wood);
    floor.position.set(0, -1.4, -1.4);
    this.fallback.add(floor);

    const back = new THREE.Mesh(new THREE.BoxGeometry(6, 3.2, 0.12), wall);
    back.position.set(0, 0.2, -3.0);
    this.fallback.add(back);

    const desk = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.14, 1.7), wood);
    desk.position.set(0, -0.62, -0.5);
    this.fallback.add(desk);

    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 8), glow);
    lamp.position.set(-1.04, 0.12, 0.4);
    this.fallback.add(lamp);

    const fire = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.35, 0.2), glow);
    fire.position.set(1.4, -0.65, -1.9);
    this.fallback.add(fire);

    const shelf = new THREE.Mesh(new THREE.BoxGeometry(1.7, 2.7, 0.35), wood);
    shelf.position.set(-1.86, 0.0, -1.8);
    this.fallback.add(shelf);

    const tray = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.85, 0.08, 24), brass);
    tray.position.set(0, -0.53, 0.0);
    this.fallback.add(tray);
  }

  private async loadStudy(): Promise<void> {
    const gltf = await loadModel('study');
    if (!gltf) return;
    gltf.scene.position.set(0, 0, 0);
    this.root.add(gltf.scene);
    this.fallback.visible = false;
  }

  private async loadOwl(): Promise<void> {
    const gltf = await loadModel('keeper_owl');
    if (!gltf) return;
    this.owl = gltf.scene;
    this.owl.position.set(0.64, -0.06, -0.45);
    this.owl.scale.setScalar(0.82);
    this.root.add(this.owl);
    this.owlMixer = new THREE.AnimationMixer(this.owl);
    for (const clip of gltf.animations) {
      this.owlActions.set(clip.name, this.owlMixer.clipAction(clip));
    }
    this.owlMixer.addEventListener('finished', (event) => {
      if (event.action === this.currentOwlAction) {
        this.oneShot = false;
        this.currentOwlAction = null;
        this.playOwl('idle');
      }
    });
    this.playOwl('idle');
  }

  playOwl(clip: OwlClip): void {
    const action = this.owlActions.get(clip);
    if (!action) return;
    if (clip === 'idle' || clip === 'sleep') {
      if (this.currentOwlAction === action && action.isRunning()) return;
      action.reset();
      action.setLoop(THREE.LoopRepeat, Infinity);
      action.clampWhenFinished = false;
      action.fadeIn(0.35).play();
      if (this.currentOwlAction && this.currentOwlAction !== action) {
        this.currentOwlAction.fadeOut(0.3);
      }
      this.currentOwlAction = action;
      this.oneShot = false;
      return;
    }

    action.reset();
    action.setLoop(THREE.LoopOnce, 1);
    action.clampWhenFinished = false;
    action.fadeIn(0.12).play();
    if (this.currentOwlAction && this.currentOwlAction !== action) {
      this.currentOwlAction.fadeOut(0.12);
    }
    this.currentOwlAction = action;
    this.oneShot = true;
  }

  react(clip: 'hop' | 'hoot' | 'headTilt' | 'blink'): void {
    if (this.oneShot && (clip === 'hop' || clip === 'hoot')) return;
    this.playOwl(clip);
  }

  private buildDust(): void {
    const count = 90;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 5;
      positions[i * 3 + 1] = -0.6 + Math.random() * 2.2;
      positions[i * 3 + 2] = -2.6 + Math.random() * 3.4;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: '#f2d7a3',
      size: 0.014,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
      sizeAttenuation: true,
    });
    this.dust = new THREE.Points(geo, mat);
    this.dustBase = positions.slice();
    this.root.add(this.dust);
  }

  private buildEmbers(): void {
    const count = 28;
    const positions = new Float32Array(count * 3);
    const velocity = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = 1.15 + Math.random() * 0.55;
      positions[i * 3 + 1] = -1.0 + Math.random() * 0.7;
      positions[i * 3 + 2] = -1.95 + Math.random() * 0.25;
      velocity[i * 3] = (Math.random() - 0.5) * 0.07;
      velocity[i * 3 + 1] = 0.12 + Math.random() * 0.2;
      velocity[i * 3 + 2] = (Math.random() - 0.5) * 0.05;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: '#ff9a5a',
      size: 0.03,
      transparent: true,
      opacity: 0.8,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.embers = new THREE.Points(geo, mat);
    this.emberVel = velocity;
    this.root.add(this.embers);
  }

  setVisible(visible: boolean): void {
    this.visible = visible;
    this.root.visible = visible;
  }

  update(dt: number, elapsed: number): void {
    if (!this.visible) return;
    if (!this.reducedMotion) this.owlMixer?.update(dt);

    if (!this.reducedMotion && !this.oneShot && this.owl) {
      this.blinkTimer -= dt;
      this.headTimer -= dt;
      if (this.blinkTimer <= 0) {
        this.playOwl('blink');
        this.blinkTimer = 3.2 + Math.random() * 4.2;
      } else if (this.headTimer <= 0) {
        this.playOwl('headTilt');
        this.headTimer = 7 + Math.random() * 8;
      }
    }

    if (this.dust && this.dustBase) {
      const pos = this.dust.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const baseX = this.dustBase[i * 3];
        const baseY = this.dustBase[i * 3 + 1];
        const baseZ = this.dustBase[i * 3 + 2];
        pos.setXYZ(
          i,
          baseX + Math.sin(elapsed * 0.18 + i) * 0.06,
          baseY + Math.sin(elapsed * 0.24 + i * 0.7) * 0.08,
          baseZ + Math.cos(elapsed * 0.15 + i * 0.4) * 0.05
        );
      }
      pos.needsUpdate = true;
    }

    if (this.embers && this.emberVel) {
      const pos = this.embers.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        let y = pos.getY(i) + this.emberVel[i * 3 + 1] * dt;
        if (y > 0.2) {
          y = -1.0;
          pos.setX(i, 1.15 + Math.random() * 0.55);
          pos.setZ(i, -1.95 + Math.random() * 0.25);
        }
        pos.setXYZ(
          i,
          pos.getX(i) + this.emberVel[i * 3] * dt,
          y,
          pos.getZ(i) + this.emberVel[i * 3 + 2] * dt
        );
      }
      pos.needsUpdate = true;
    }
  }

  dispose(): void {
    this.unsub();
    this.manager.scene.remove(this.root);
    this.owlMixer?.stopAllAction();
    this.root.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.geometry.dispose();
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      mats.forEach((m) => m.dispose());
    });
  }
}
