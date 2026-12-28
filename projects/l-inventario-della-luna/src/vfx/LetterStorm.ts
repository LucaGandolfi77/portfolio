import * as THREE from 'three';
import { mulberry32 } from '../utils/math';
import { makeGlyphTexture } from './effects';

export interface LetterStormOptions {
  center: [number, number, number];
  radius?: number;
  height?: number;
  count?: number;
  seed?: number;
  letters?: string;
  palette?: string[];
  size?: number;
  opacity?: number;
  /** Inner radius as a fraction of `radius`: letters never come closer to the centre. */
  eye?: number;
}

interface InstanceSeed {
  theta: number;
  radius: number;
  y: number;
  speed: number;
  bob: number;
  phase: number;
  scale: number;
  tilt: number;
  tiltSpeed: number;
}

/**
 * A deterministic vortex of floating letters. Each glyph is an InstancedMesh
 * sharing one canvas texture; matrices are recomputed from time so seeking is exact.
 */
export class LetterStorm {
  readonly group = new THREE.Group();
  private readonly meshes: { mesh: THREE.InstancedMesh; seeds: InstanceSeed[] }[] = [];
  private readonly center: THREE.Vector3;
  private readonly dummy = new THREE.Object3D();
  private readonly materials: THREE.MeshBasicMaterial[] = [];
  private baseOpacity = 0.92;

  constructor(options: LetterStormOptions) {
    const radius = options.radius ?? 5;
    const height = options.height ?? 7;
    const count = options.count ?? 420;
    const size = options.size ?? 0.5;
    const letters = options.letters ?? 'ANGELICAORLANDOSENNO';
    const palette = options.palette ?? ['#f3e6c4', '#ffcf7a', '#e8b98a', '#c9a1ff', '#ffffff'];
    const random = mulberry32(options.seed ?? 31);
    this.center = new THREE.Vector3(...options.center);
    this.baseOpacity = options.opacity ?? 0.92;

    const perLetter = Math.max(1, Math.floor(count / letters.length));
    const geometry = new THREE.PlaneGeometry(size, size);

    for (let li = 0; li < letters.length; li += 1) {
      const letter = letters[li];
      const color = palette[li % palette.length];
      const material = new THREE.MeshBasicMaterial({
        map: makeGlyphTexture(letter, color),
        transparent: true,
        opacity: this.baseOpacity,
        side: THREE.DoubleSide,
        depthWrite: false,
        fog: true,
      });
      this.materials.push(material);
      const n = perLetter;
      const mesh = new THREE.InstancedMesh(geometry, material, n);
      mesh.frustumCulled = false;
      const seeds: InstanceSeed[] = [];
      for (let i = 0; i < n; i += 1) {
        seeds.push({
          theta: random() * Math.PI * 2,
          // keep an eye of the storm around the centre: the subject stays visible
          radius: radius * ((options.eye ?? 0.25) + Math.pow(random(), 0.7) * 1.05),
          y: (random() - 0.5) * height,
          speed: 0.25 + random() * 0.55,
          bob: 0.25 + random() * 0.5,
          phase: random() * Math.PI * 2,
          scale: 0.55 + random() * 0.9,
          tilt: (random() - 0.5) * 1.4,
          tiltSpeed: 0.5 + random() * 1.2,
        });
      }
      this.meshes.push({ mesh, seeds });
      this.group.add(mesh);
    }
  }

  /**
   * @param viewer camera position: letters closer than `clearRadius` shrink away
   *               so the storm never smears across the lens or a face.
   */
  update(time: number, intensity = 1, opacityScale = 1, viewer?: THREE.Vector3, clearRadius = 3.6): void {
    const c = this.center;
    const spin = time * 0.32 * intensity;
    for (let mi = 0; mi < this.meshes.length; mi += 1) {
      const { mesh, seeds } = this.meshes[mi];
      for (let i = 0; i < seeds.length; i += 1) {
        const s = seeds[i];
        const theta = s.theta + spin * s.speed + Math.sin(time * 0.4 + s.phase) * 0.25;
        const wobble = 1 + Math.sin(time * 0.7 * s.speed + s.phase) * 0.18;
        const r = s.radius * wobble * (0.85 + intensity * 0.15);
        this.dummy.position.set(
          c.x + Math.cos(theta) * r,
          c.y + s.y * (0.7 + intensity * 0.3) + Math.sin(time * s.bob + s.phase) * 0.55,
          c.z + Math.sin(theta) * r,
        );
        this.dummy.rotation.set(
          Math.sin(time * s.tiltSpeed + s.phase) * 0.55 + s.tilt * 0.4,
          theta + Math.PI / 2,
          Math.cos(time * s.tiltSpeed * 0.8 + s.phase) * 0.4,
        );
        let sc = s.scale * (0.85 + intensity * 0.2);
        if (viewer) {
          const d = this.dummy.position.distanceTo(viewer);
          const k = Math.min(1, Math.max(0, (d - clearRadius * 0.45) / (clearRadius * 0.55)));
          sc *= k * k * (3 - 2 * k);
        }
        this.dummy.scale.setScalar(sc);
        this.dummy.updateMatrix();
        mesh.setMatrixAt(i, this.dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
      this.materials[mi].opacity = this.baseOpacity * opacityScale;
    }
  }

  setOpacity(value: number): void {
    for (const m of this.materials) m.opacity = value;
  }
}
