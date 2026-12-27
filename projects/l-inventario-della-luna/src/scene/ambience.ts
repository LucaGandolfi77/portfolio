import * as THREE from 'three';
import type { EnvironmentKind } from '../data/types';

/**
 * Image-based light for each place, painted in code: a graded dome, a warm or
 * cold key panel and a rim panel, prefiltered once with PMREM. It gives metal
 * something to reflect and fills shadows with the colour of the place.
 */
interface Ambience {
  zenith: number;
  horizon: number;
  ground: number;
  key: number;
  keyPower: number;
  keyDir: [number, number, number];
  rim: number;
  rimPower: number;
  rimDir: [number, number, number];
  intensity: number;
}

const AMBIENCES: Record<EnvironmentKind, Ambience> = {
  valley: { zenith: 0x1c2550, horizon: 0x5a4a78, ground: 0x2a2028, key: 0xb4c4ff, keyPower: 7, keyDir: [-0.6, 0.75, -0.5], rim: 0xff8a4a, rimPower: 6, rimDir: [0.8, 0.1, 0.5], intensity: 0.75 },
  ascent: { zenith: 0x1a2a62, horizon: 0x5a74b8, ground: 0x1a2040, key: 0xd2dcff, keyPower: 7, keyDir: [0.5, 0.8, 0.5], rim: 0xff9a52, rimPower: 6, rimDir: [-0.8, -0.1, -0.4], intensity: 0.8 },
  archive: { zenith: 0x2a3566, horizon: 0x4c5688, ground: 0x2c3150, key: 0xdbe4ff, keyPower: 8, keyDir: [-0.55, 0.75, 0.5], rim: 0xffb060, rimPower: 7, rimDir: [0.85, 0.15, -0.3], intensity: 0.8 },
  shore: { zenith: 0x141d46, horizon: 0x3e568c, ground: 0x16283c, key: 0xb9c8ff, keyPower: 6, keyDir: [0.45, 0.8, 0.5], rim: 0xffbe5c, rimPower: 8, rimDir: [-0.8, 0.35, -0.4], intensity: 0.8 },
  sea: { zenith: 0x10183c, horizon: 0x2c4a86, ground: 0x0e3448, key: 0xbfd0ff, keyPower: 6, keyDir: [0.4, 0.8, 0.45], rim: 0x5fd6e8, rimPower: 5, rimDir: [-0.7, -0.35, 0.3], intensity: 0.85 },
  carnival: { zenith: 0x241a4a, horizon: 0x6a3f6a, ground: 0x2c2040, key: 0xffc98a, keyPower: 9, keyDir: [0.45, 0.7, 0.55], rim: 0x4fd6e8, rimPower: 6, rimDir: [-0.85, 0.2, -0.3], intensity: 0.75 },
  dawn: { zenith: 0x6f8fc8, horizon: 0xf2b98a, ground: 0x4c5a3c, key: 0xffd2a0, keyPower: 9, keyDir: [-0.85, 0.35, -0.4], rim: 0xffe6c0, rimPower: 4, rimDir: [0.6, 0.6, 0.5], intensity: 0.6 },
};

function domeMaterial(a: Ambience): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      zenith: { value: new THREE.Color(a.zenith) },
      horizon: { value: new THREE.Color(a.horizon) },
      ground: { value: new THREE.Color(a.ground) },
    },
    vertexShader: 'varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */ `
      uniform vec3 zenith; uniform vec3 horizon; uniform vec3 ground; varying vec3 vDir;
      void main() {
        float y = normalize(vDir).y;
        vec3 c = y > 0.0 ? mix(horizon, zenith, pow(y, 0.55)) : mix(horizon, ground, pow(-y, 0.35));
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
}

export class AmbienceLibrary {
  private readonly targets = new Map<EnvironmentKind, THREE.WebGLRenderTarget>();
  private pmrem: THREE.PMREMGenerator | null = null;

  constructor(private readonly renderer: THREE.WebGLRenderer) {}

  /** Prefilters one place ahead of time (called while the film loads). */
  prepare(kind: EnvironmentKind): THREE.Texture {
    const cached = this.targets.get(kind);
    if (cached) return cached.texture;
    this.pmrem ??= new THREE.PMREMGenerator(this.renderer);
    const a = AMBIENCES[kind];
    const room = new THREE.Scene();
    const dome = new THREE.Mesh(new THREE.SphereGeometry(20, 32, 20), domeMaterial(a));
    room.add(dome);
    const disposables: { dispose: () => void }[] = [dome.geometry, dome.material];
    const panel = (color: number, power: number, dir: [number, number, number], w: number, h: number) => {
      const geometry = new THREE.PlaneGeometry(w, h);
      const material = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
      material.color.setHex(color).multiplyScalar(power);
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(...dir).normalize().multiplyScalar(12);
      mesh.lookAt(0, 0, 0);
      room.add(mesh);
      disposables.push(geometry, material);
    };
    panel(a.key, a.keyPower, a.keyDir, 7, 4.5);
    panel(a.rim, a.rimPower, a.rimDir, 2.4, 8);
    // a faint band opposite the key keeps the dark side of metal legible
    panel(a.horizon, 2.2, [-a.keyDir[0], 0.25, a.keyDir[2]], 9, 1.4);
    const target = this.pmrem.fromScene(room, 0.03, 0.1, 40);
    for (const item of disposables) item.dispose();
    this.targets.set(kind, target);
    return target.texture;
  }

  apply(scene: THREE.Scene, kind: EnvironmentKind): void {
    scene.environment = this.prepare(kind);
    scene.environmentIntensity = AMBIENCES[kind].intensity;
  }
}
