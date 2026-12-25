import * as THREE from 'three';
import type { PackEdition, PackPullCard } from '../core/pack-sim.ts';
import { nativeBridge } from '../platform/native-bridge.ts';
import { synthSfx } from '../audio/synth-sfx.ts';
import { createCard3D, type Card3DInstance } from './card-3d.ts';
import { createProceduralPackMesh } from './fallback-meshes.ts';
import { cloneModelRoot } from './assets.ts';
import type { SceneManager, SceneSubscriber } from './scene-manager.ts';
import type { Sanctum } from './sanctum.ts';

export class PackCeremonyController implements SceneSubscriber {
  private manager: SceneManager;
  private sanctum?: Sanctum;
  private root = new THREE.Group();
  private unsub: () => void;

  private packObj: {
    group: THREE.Group;
    tearStrip: THREE.Mesh;
    tearBasePositions: Float32Array;
    ownGeometry: boolean;
  } | null = null;

  private tray: THREE.Object3D | null = null;

  private particles: THREE.Points | null = null;
  private particleVel: Float32Array | null = null;
  private particleLife = 0;

  private tearProgress = 0; // 0..1
  private lastHapticStep = 0;
  private isTearing = false;
  private isOpened = false;

  private pulls: PackPullCard[] = [];
  private revealIndex = -1;
  private activeCard3D: Card3DInstance | null = null;
  private onPullComplete?: () => void;
  private onCardShown?: (pull: PackPullCard, index: number, total: number) => void;

  constructor(manager: SceneManager, sanctum?: Sanctum) {
    this.manager = manager;
    this.sanctum = sanctum;
    this.manager.scene.add(this.root);
    this.unsub = this.manager.subscribe(this);
  }

  setupPack(edition: PackEdition): void {
    this.clearObjects();
    this.tearProgress = 0;
    this.lastHapticStep = 0;
    this.isOpened = false;
    this.revealIndex = -1;
    this.pulls = [];

    const modeled = this.createModeledPack(edition);
    if (modeled) {
      this.packObj = modeled;
    } else {
      const fallback = createProceduralPackMesh(edition);
      fallback.group.position.set(0, 0.1, 0);
      this.packObj = { ...fallback, ownGeometry: false };
    }
    this.packObj.group.position.set(0, 0.1, 0);
    this.packObj.group.scale.setScalar(0.7);
    this.root.add(this.packObj.group);

    const tray = cloneModelRoot('props', 'pack_tray');
    if (tray) {
      tray.position.set(0, -0.52, 0.28);
      tray.scale.setScalar(0.72);
      this.tray = tray;
      this.root.add(tray);
    }
  }

  private createModeledPack(edition: PackEdition): {
    group: THREE.Group;
    tearStrip: THREE.Mesh;
    tearBasePositions: Float32Array;
    ownGeometry: boolean;
  } | null {
    const packRoot = cloneModelRoot('packs', `pack_${edition}`);
    if (!packRoot) return null;
    const strip = packRoot.getObjectByName(`pack_${edition}_strip`) as THREE.Mesh | undefined;
    if (!strip || !strip.geometry) return null;
    // The original GLB geometry stays cached; only this instance can curl.
    strip.geometry = strip.geometry.clone();
    const positions = strip.geometry.attributes.position.array as Float32Array;
    const base = new Float32Array(positions.length);
    base.set(positions);
    return {
      group: packRoot,
      tearStrip: strip,
      tearBasePositions: base,
      ownGeometry: true,
    };
  }

  setTearProgress(progress: number): void {
    if (this.isOpened || !this.packObj) return;
    this.tearProgress = Math.max(0, Math.min(1, progress));

    const step = Math.floor(this.tearProgress / 0.15);
    if (step > this.lastHapticStep) {
      this.lastHapticStep = step;
      nativeBridge.hapticImpact('light');
      synthSfx.playFoilCrinkle(this.tearProgress);
    }

    // Vertex curl on top tear strip
    const geo = this.packObj.tearStrip.geometry;
    const pos = geo.attributes.position;
    const base = this.packObj.tearBasePositions;
    const cutX = -0.74 + this.tearProgress * 1.48;

    for (let i = 0; i < pos.count; i++) {
      const bx = base[i * 3];
      const by = base[i * 3 + 1];
      const bz = base[i * 3 + 2];
      if (bx < cutX) {
        const dist = cutX - bx;
        pos.setX(i, bx + dist * 0.28);
        pos.setY(i, by + Math.sin(dist * 3.0) * 0.25 + dist * 0.35);
        pos.setZ(i, bz + dist * 0.65);
      } else {
        pos.setXYZ(i, bx, by, bz);
      }
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
  }

  completeRip(
    pulls: PackPullCard[],
    onCardShown: (pull: PackPullCard, index: number, total: number) => void,
    onComplete: () => void
  ): void {
    if (this.isOpened) return;
    this.isOpened = true;
    this.pulls = pulls;
    this.onCardShown = onCardShown;
    this.onPullComplete = onComplete;

    nativeBridge.hapticImpact('heavy');
    synthSfx.playPackBurst();
    this.sanctum?.react('hoot');
    this.spawnBurstParticles();

    if (this.packObj) {
      this.root.remove(this.packObj.group);
      this.packObj = null;
    }
    this.showNextCard();
  }

  showNextCard(): boolean {
    if (this.activeCard3D) {
      this.root.remove(this.activeCard3D.group);
      this.activeCard3D.dispose();
      this.activeCard3D = null;
    }

    this.revealIndex += 1;
    if (this.revealIndex >= this.pulls.length) {
      this.onPullComplete?.();
      return false;
    }

    const pull = this.pulls[this.revealIndex];
    let active: Card3DInstance;
    active = createCard3D(pull.card, 'standard', (upgraded) => {
      if (this.activeCard3D !== active) {
        upgraded.dispose();
        return;
      }
      const pos = active.group.position.clone();
      const scale = active.group.scale.clone();
      this.root.remove(active.group);
      active.dispose();
      upgraded.group.position.copy(pos);
      upgraded.group.scale.copy(scale);
      this.activeCard3D = upgraded;
      this.root.add(upgraded.group);
    });
    this.activeCard3D = active;
    active.group.position.set(0, 0.12, 0.4);
    active.group.scale.setScalar(0.58);
    this.root.add(active.group);

    if (pull.card.rarity === 'mythic' || pull.card.rarity === 'gold') {
      nativeBridge.hapticImpact('success');
      synthSfx.playRarityChime(pull.card.rarity);
      this.sanctum?.react('hop');
    } else {
      nativeBridge.hapticImpact('medium');
      synthSfx.playCardFlip();
    }

    this.onCardShown?.(pull, this.revealIndex, this.pulls.length);
    return true;
  }

  setCardTilt(pitch: number, roll: number): void {
    this.activeCard3D?.setTilt(pitch, roll);
  }

  private spawnBurstParticles(): void {
    const count = 90;
    const positions = new Float32Array(count * 3);
    const vel = new Float32Array(count * 3);

    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 0.4;
      positions[i * 3 + 1] = 0.85 + (Math.random() - 0.5) * 0.2;
      positions[i * 3 + 2] = 0.2;

      const angle = Math.random() * Math.PI * 2;
      const speed = 1.4 + Math.random() * 2.8;
      vel[i * 3] = Math.cos(angle) * speed;
      vel[i * 3 + 1] = Math.sin(angle) * speed + 1.1;
      vel[i * 3 + 2] = (Math.random() - 0.5) * 2.2;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: '#fde047',
      size: 0.08,
      transparent: true,
      opacity: 1,
    });
    this.particles = new THREE.Points(geo, mat);
    this.particleVel = vel;
    this.particleLife = 1.2;
    this.root.add(this.particles);
  }

  update(dt: number, elapsed: number): void {
    if (this.packObj && !this.isTearing) {
      this.packObj.group.rotation.y = Math.sin(elapsed * 1.1) * 0.16;
      this.packObj.group.position.y = 0.1 + Math.sin(elapsed * 1.8) * 0.04;
    }

    if (this.activeCard3D) {
      const s = this.activeCard3D.group.scale.x;
      const targetScale = 0.82;
      if (s < targetScale) {
        const next = Math.min(targetScale, s + dt * 2.5);
        this.activeCard3D.group.scale.setScalar(next);
      }
      this.activeCard3D.update(dt, elapsed);
    }

    if (this.particles && this.particleVel && this.particleLife > 0) {
      this.particleLife -= dt;
      const pos = this.particles.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        pos.setXYZ(
          i,
          pos.getX(i) + this.particleVel[i * 3] * dt,
          pos.getY(i) + this.particleVel[i * 3 + 1] * dt,
          pos.getZ(i) + this.particleVel[i * 3 + 2] * dt
        );
        this.particleVel[i * 3 + 1] -= 3.2 * dt;
      }
      pos.needsUpdate = true;
      (this.particles.material as THREE.PointsMaterial).opacity = Math.max(0, this.particleLife / 1.2);
      if (this.particleLife <= 0) {
        this.root.remove(this.particles);
        this.particles.geometry.dispose();
        (this.particles.material as THREE.Material).dispose();
        this.particles = null;
        this.particleVel = null;
      }
    }
  }

  setTearingActive(active: boolean): void {
    this.isTearing = active;
  }

  clearObjects(): void {
    if (this.activeCard3D) {
      this.activeCard3D.dispose();
      this.activeCard3D = null;
    }
    if (this.packObj?.ownGeometry) {
      this.packObj.tearStrip.geometry.dispose();
    }
    if (this.tray) {
      this.root.remove(this.tray);
      this.tray = null;
    }
    while (this.root.children.length > 0) {
      this.root.remove(this.root.children[0]);
    }
    this.packObj = null;
  }

  dispose(): void {
    this.clearObjects();
    this.unsub();
    this.manager.scene.remove(this.root);
  }
}
