import * as THREE from 'three';
import type { SceneManager } from './SceneManager';

type Drawable = THREE.Mesh | THREE.Points | THREE.Line | THREE.Sprite;
interface Program {
  isReady: () => boolean;
}

const WARM_LAYER = 7;
const MATERIALS_PER_STEP = 5;

/**
 * Compiles the shaders of a place before the film gets there.
 *
 * WebGL builds a program the first time a material is drawn, which froze the
 * picture for a second or two at every change of place. Here each material is
 * compiled in small slices (the driver works in parallel) and then drawn once
 * into a tiny buffer, so the graphics pipeline exists too. Places are added as
 * they are built, act by act.
 */
export class StageWarmup {
  private queue: string[] = [];
  private slices: Drawable[][] = [];
  private phase: 'compile' | 'wait' | 'draw' = 'compile';
  private cursor = 0;
  private programs = new Set<Program>();
  private readonly camera = new THREE.PerspectiveCamera(60, 1, 0.1, 400);
  // same formats as the composer's buffers: pipelines depend on them
  private readonly target = new THREE.WebGLRenderTarget(32, 32, { type: THREE.HalfFloatType });

  constructor(private readonly manager: SceneManager) {
    this.camera.position.set(0, 6, 30);
    this.camera.layers.set(WARM_LAYER);
    this.camera.updateMatrixWorld();
  }

  /** A place was just built: warm it after the ones already waiting. */
  add(stageId: string): void {
    if (this.queue.includes(stageId)) return;
    this.queue.push(stageId);
    if (this.queue.length === 1) this.begin();
  }

  /** Quality changed: every place built so far needs its shaders again. */
  rewarm(): void {
    this.queue = this.manager.stagesList.map((stage) => stage.id);
    const menuId = this.manager.menuStageKey;
    if (menuId) this.prioritise(menuId);
    this.begin();
  }

  /** Film position changed: warm the place about to be shown first. */
  prioritise(stageId: string): void {
    const index = this.queue.indexOf(stageId);
    if (index <= 0) return;
    this.queue = [...this.queue.slice(index), ...this.queue.slice(0, index)];
    this.begin();
  }

  get done(): boolean {
    return this.queue.length === 0;
  }

  has(stageId: string): boolean {
    return this.queue.includes(stageId);
  }

  private begin(): void {
    this.phase = 'compile';
    this.cursor = 0;
    this.programs.clear();
    this.slices = [];
    const stage = this.queue[0] ? this.manager.getStage(this.queue[0]) : null;
    if (!stage) return;
    // one object for each material and way of drawing it
    const seen = new Set<string>();
    const picks: Drawable[] = [];
    stage.group.traverse((object) => {
      const drawable = object as Drawable;
      if (!drawable.material) return;
      const materials = Array.isArray(drawable.material) ? drawable.material : [drawable.material];
      const flags = `${object instanceof THREE.InstancedMesh}${object.receiveShadow}${object.castShadow}`;
      const key = materials.map((m) => m.uuid).join() + flags;
      if (seen.has(key)) return;
      seen.add(key);
      picks.push(drawable);
    });
    for (let i = 0; i < picks.length; i += MATERIALS_PER_STEP) {
      this.slices.push(picks.slice(i, i + MATERIALS_PER_STEP));
    }
  }

  /** One small piece of work; call it once per frame. */
  step(): void {
    const id = this.queue[0];
    if (!id) return;
    if (this.phase === 'wait') {
      for (const program of this.programs) if (program.isReady()) this.programs.delete(program);
      if (this.programs.size === 0) this.phase = 'draw';
      return;
    }
    const slice = this.slices[this.cursor];
    if (slice) {
      this.manager.withStage(id, () => (this.phase === 'compile' ? this.compile(slice) : this.draw(slice)));
      this.cursor += 1;
    }
    if (this.cursor < this.slices.length) return;
    this.cursor = 0;
    if (this.phase === 'compile') {
      this.phase = 'wait';
    } else {
      this.queue.shift();
      this.begin();
    }
  }

  private isolate(slice: Drawable[], work: () => void): void {
    const { scene, renderer } = this.manager;
    const lights: THREE.Object3D[] = [];
    scene.traverseVisible((object) => {
      if ((object as THREE.Light).isLight) lights.push(object);
    });
    const culled = slice.map((object) => object.frustumCulled);
    for (const object of [...lights, ...slice]) object.layers.enable(WARM_LAYER);
    for (const object of slice) object.frustumCulled = false;
    const previous = renderer.getRenderTarget();
    renderer.setRenderTarget(this.target);
    try {
      work();
    } finally {
      renderer.setRenderTarget(previous);
      for (const object of [...lights, ...slice]) object.layers.disable(WARM_LAYER);
      slice.forEach((object, i) => {
        object.frustumCulled = culled[i];
      });
    }
  }

  private compile(slice: Drawable[]): void {
    const { scene, renderer } = this.manager;
    this.isolate(slice, () => {
      for (const object of slice) {
        for (const material of renderer.compile(object, this.camera, scene)) {
          const { currentProgram } = renderer.properties.get(material) as { currentProgram?: Program };
          if (currentProgram) this.programs.add(currentProgram);
        }
      }
    });
  }

  private draw(slice: Drawable[]): void {
    const { scene, renderer } = this.manager;
    this.isolate(slice, () => renderer.render(scene, this.camera));
  }
}
