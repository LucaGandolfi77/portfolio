import * as THREE from 'three';
import { createProceduralSurgeOrb } from './fallback-meshes.ts';
import type { SceneManager, SceneSubscriber } from './scene-manager.ts';

export class Board3DBackground implements SceneSubscriber {
  private manager: SceneManager;
  private root = new THREE.Group();
  private surgeOrb: THREE.Group;
  private pedestals: THREE.Mesh[] = [];
  private unsub: () => void;
  private visible = false;

  constructor(manager: SceneManager) {
    this.manager = manager;
    this.root.visible = false;

    // 3 obsidian-gold lane pedestals in background
    const mat = new THREE.MeshStandardMaterial({
      color: '#13192e',
      metalness: 0.72,
      roughness: 0.3,
    });
    for (let i = 0; i < 3; i++) {
      const slab = new THREE.Mesh(new THREE.BoxGeometry(1.15, 2.4, 0.1), mat);
      slab.position.set((i - 1) * 1.28, -0.1, -1.5);
      slab.rotation.x = -0.35;
      this.pedestals.push(slab);
      this.root.add(slab);
    }

    this.surgeOrb = createProceduralSurgeOrb();
    this.surgeOrb.position.set(0, 1.55, -0.9);
    this.surgeOrb.scale.setScalar(0.65);
    this.root.add(this.surgeOrb);

    this.manager.scene.add(this.root);
    this.unsub = this.manager.subscribe(this);
  }

  setVisible(visible: boolean): void {
    this.visible = visible;
    this.root.visible = visible;
  }

  setSurgeLevel(stakes: 1 | 2 | 4 | 8): void {
    const scale = stakes === 1 ? 0.6 : stakes === 2 ? 0.78 : stakes === 4 ? 0.95 : 1.15;
    this.surgeOrb.scale.setScalar(scale);
  }

  update(_dt: number, elapsed: number): void {
    if (!this.visible) return;
    this.surgeOrb.rotation.y = elapsed * 0.9;
    this.surgeOrb.position.y = 1.55 + Math.sin(elapsed * 2.0) * 0.05;
  }

  dispose(): void {
    this.unsub();
    this.manager.scene.remove(this.root);
  }
}
