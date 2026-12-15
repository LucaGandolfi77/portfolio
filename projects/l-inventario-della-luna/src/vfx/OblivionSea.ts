import * as THREE from 'three';

export interface OblivionSeaOptions {
  size?: number;
  segments?: number;
}

/**
 * Shader-driven black sea with bioluminescent currents and distance fade.
 */
export class OblivionSea {
  readonly mesh: THREE.Mesh;
  readonly material: THREE.ShaderMaterial;
  private readonly segments: number;

  constructor(options: OblivionSeaOptions = {}) {
    const size = options.size ?? 340;
    this.segments = options.segments ?? 72;
    const geometry = new THREE.PlaneGeometry(size, size, this.segments, this.segments);
    geometry.rotateX(-Math.PI / 2);

    this.material = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uDeep: { value: new THREE.Color('#050811') },
        uMid: { value: new THREE.Color('#0c1c3c') },
        uGlow: { value: new THREE.Color('#4fc4d8') },
        uWarm: { value: new THREE.Color('#ffb86b') },
        uFog: { value: new THREE.Color('#070b18') },
      },
      vertexShader: /* glsl */ `
        uniform float uTime;
        varying vec3 vWorld;
        varying float vWave;
        void main() {
          vec3 pos = position;
          float w1 = sin(pos.x * 0.16 + uTime * 0.9) * 0.16;
          float w2 = sin(pos.z * 0.21 - uTime * 0.7) * 0.14;
          float w3 = sin((pos.x + pos.z) * 0.32 + uTime * 1.4) * 0.07;
          float wave = w1 + w2 + w3;
          pos.y += wave;
          vWave = wave;
          vec4 world = modelMatrix * vec4(pos, 1.0);
          vWorld = world.xyz;
          gl_Position = projectionMatrix * viewMatrix * world;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform vec3 uDeep;
        uniform vec3 uMid;
        uniform vec3 uGlow;
        uniform vec3 uWarm;
        uniform vec3 uFog;
        varying vec3 vWorld;
        varying float vWave;

        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }
        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
                     mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
        }

        void main() {
          vec2 p = vWorld.xz;
          float n = noise(p * 0.12 + vec2(uTime * 0.06, -uTime * 0.04));
          float n2 = noise(p * 0.35 - vec2(uTime * 0.11, uTime * 0.05));
          vec3 col = mix(uDeep, uMid, smoothstep(-0.2, 1.4, n * 1.6 + n2 * 0.6));
          // bioluminescent currents
          float current = sin(p.x * 0.09 + p.y * 0.05 + uTime * 0.35 + n * 5.0);
          float filament = smoothstep(0.86, 0.99, current * 0.5 + 0.5) * (0.4 + 0.6 * n2);
          col += uGlow * filament * 0.3;
          // wave crest sheen
          float crest = smoothstep(0.12, 0.34, vWave) * (0.25 + 0.3 * n);
          col += mix(uGlow, uWarm, 0.2) * crest * 0.26;
          // sparkles
          float spark = step(0.9975, hash(floor(p * 3.5) + floor(uTime * 1.5)));
          col += uGlow * spark * 0.55;
          // warm reflection band near the horizon (approximated by distance)
          float dist = length(vWorld.xz - cameraPosition.xz);
          col = mix(col, uFog, smoothstep(60.0, 150.0, dist));
          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
      fog: false,
    });

    this.mesh = new THREE.Mesh(geometry, this.material);
    this.mesh.name = 'oblivion-sea';
    this.mesh.position.y = 0;
  }

  update(time: number): void {
    this.material.uniforms.uTime.value = time;
  }
}
