import * as THREE from 'three';
import { ISLANDS } from '../sim/data.ts';
import { GERSTNER_GLSL } from './waves.ts';

export const SUN_DIR = new THREE.Vector3(-0.45, 0.42, 0.79).normalize();
export const HORIZON = new THREE.Color('#b9cfdc');

const SKY_GLSL = /* glsl */ `
uniform vec3 uSun;
uniform vec3 uHorizon;
vec3 skyColor(vec3 dir) {
  float h = clamp(dir.y, 0.0, 1.0);
  vec3 sky = mix(uHorizon, vec3(0.20, 0.45, 0.76), pow(h, 0.55));
  float s = max(dot(dir, uSun), 0.0);
  sky += vec3(1.0, 0.82, 0.55) * (pow(s, 600.0) * 2.2 + pow(s, 12.0) * 0.22);
  return sky;
}
`;

// Colours are written as they should appear on screen: these shaders skip tone mapping.
const OUTPUT_GLSL = 'gl_FragColor = vec4(col, 1.0);';

export function createSky(): THREE.Mesh {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: { uSun: { value: SUN_DIR }, uHorizon: { value: new THREE.Vector3(0.725, 0.812, 0.863) } },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vDir;
      ${SKY_GLSL}
      float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
      }
      void main() {
        vec3 dir = normalize(vDir);
        vec3 col = skyColor(dir);
        if (dir.y > 0.015) {
          vec2 p = dir.xz / (dir.y + 0.12) * 2.2;
          float c = noise(p) * 0.6 + noise(p * 2.7) * 0.3 + noise(p * 6.1) * 0.1;
          col = mix(col, vec3(0.97, 0.97, 0.98), smoothstep(0.56, 0.85, c) * smoothstep(0.015, 0.14, dir.y) * 0.75);
        }
        ${OUTPUT_GLSL}
      }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(2400, 24, 16), material);
  sky.frustumCulled = false;
  sky.renderOrder = -10;
  return sky;
}

/** A grid that is fine near the middle and coarse towards the horizon. */
function oceanGeometry(segments: number): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(2, 2, segments, segments);
  g.rotateX(-Math.PI / 2);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i);
    const v = p.getZ(i);
    p.setXYZ(i, u * 260 + u * u * u * 1900, 0, v * 260 + v * v * v * 1900);
  }
  return g;
}

export interface Ocean {
  mesh: THREE.Mesh;
  update(time: number, focusX: number, focusZ: number): void;
}

export function createOcean(segments: number): Ocean {
  const uniforms = {
    uTime: { value: 0 },
    uSun: { value: SUN_DIR },
    uHorizon: { value: new THREE.Vector3(0.725, 0.812, 0.863) },
    uIslands: { value: ISLANDS.map((i) => new THREE.Vector3(i.x, i.z, i.r)) },
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vWorld;
      varying vec3 vNormal2;
      varying float vCrest;
      ${GERSTNER_GLSL}
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        float fade = 1.0 - smoothstep(180.0, 650.0, distance(w.xz, cameraPosition.xz));
        vec3 n;
        vec3 d = gerstner(w.xz, uTime, fade, n);
        w.xyz += d;
        vWorld = w.xyz;
        vNormal2 = n;
        vCrest = d.y;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uIslands[${ISLANDS.length}];
      varying vec3 vWorld;
      varying vec3 vNormal2;
      varying float vCrest;
      ${SKY_GLSL}
      float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
      }
      void main() {
        vec3 toEye = cameraPosition - vWorld;
        float dist = length(toEye);
        vec3 view = toEye / dist;
        vec2 p = vWorld.xz;
        float near = 1.0 - smoothstep(60.0, 380.0, dist);
        vec2 r1 = p * 0.23 + vec2(uTime * 0.55, uTime * 0.31);
        vec2 r2 = p * 0.61 - vec2(uTime * 0.42, -uTime * 0.63);
        vec2 ripple = vec2(noise(r1) - 0.5, noise(r1 + 17.3) - 0.5) * 0.36
                    + vec2(noise(r2) - 0.5, noise(r2 + 5.1) - 0.5) * 0.22;
        vec3 n = normalize(vNormal2 + vec3(ripple.x, 0.0, ripple.y) * (0.25 + 0.75 * near));

        float fresnel = 0.03 + 0.97 * pow(1.0 - max(dot(n, view), 0.0), 5.0);
        vec3 refl = reflect(-view, n);
        refl.y = abs(refl.y);
        vec3 deep = vec3(0.018, 0.13, 0.20);
        vec3 shallow = vec3(0.05, 0.34, 0.38);
        vec3 body = mix(deep, shallow, clamp(vCrest * 0.55 + 0.25, 0.0, 1.0) * 0.7);
        body *= 0.82 + 0.3 * max(dot(n, uSun), 0.0);

        // shallows and surf around the islands
        float foam = 0.0;
        for (int i = 0; i < ${ISLANDS.length}; i++) {
          float d = distance(p, uIslands[i].xy) / uIslands[i].z;
          if (d < 1.7) {
            body = mix(body, vec3(0.10, 0.52, 0.50), smoothstep(1.55, 1.02, d) * 0.85);
            float surf = smoothstep(1.22, 1.04, d) * (0.55 + 0.45 * sin(d * 70.0 - uTime * 2.4));
            foam = max(foam, surf * smoothstep(0.25, 0.7, noise(p * 0.35 + uTime * 0.2)));
          }
        }
        vec3 col = mix(body, skyColor(refl), clamp(fresnel, 0.0, 0.9));
        float glint = pow(max(dot(refl, uSun), 0.0), 220.0);
        col += vec3(1.0, 0.86, 0.62) * glint * 1.5;
        foam = max(foam, smoothstep(0.72, 1.02, vCrest) * smoothstep(0.5, 0.8, noise(p * 0.5 + uTime * 0.4)) * 0.6 * near);
        col = mix(col, vec3(0.92, 0.96, 0.97), clamp(foam, 0.0, 1.0));
        col = mix(col, uHorizon, smoothstep(450.0, 1700.0, dist));
        ${OUTPUT_GLSL}
      }`,
  });
  const mesh = new THREE.Mesh(oceanGeometry(segments), material);
  mesh.frustumCulled = false;
  return {
    mesh,
    update(time, focusX, focusZ) {
      uniforms.uTime.value = time;
      mesh.position.set(Math.round(focusX / 4) * 4, 0, Math.round(focusZ / 4) * 4);
    },
  };
}

// ------------------------------------------------------------------- wakes

const WAKE_POINTS = 48;
const WAKE_STEP = 0.16; // seconds between recorded points

/** Foam trail behind one hull: a ribbon over a ring buffer of stern positions. No per-frame allocation. */
export class Wake {
  readonly mesh: THREE.Mesh;
  private readonly history = new Float32Array(WAKE_POINTS * 4); // x, z, heading, strength
  private readonly positions: Float32Array;
  private readonly alpha: Float32Array;
  private timer = 0;
  private readonly width: number;
  private started = false;

  constructor(width: number, material: THREE.ShaderMaterial) {
    this.width = width;
    const g = new THREE.BufferGeometry();
    this.positions = new Float32Array(WAKE_POINTS * 3 * 3);
    this.alpha = new Float32Array(WAKE_POINTS * 3);
    const across = new Float32Array(WAKE_POINTS * 3);
    const along = new Float32Array(WAKE_POINTS * 3);
    const index: number[] = [];
    for (let i = 0; i < WAKE_POINTS; i++) {
      for (let k = 0; k < 3; k++) {
        across[i * 3 + k] = k - 1;
        along[i * 3 + k] = i / (WAKE_POINTS - 1);
      }
      if (i) {
        const a = (i - 1) * 3;
        const b = i * 3;
        for (let k = 0; k < 2; k++) index.push(a + k, b + k, a + k + 1, a + k + 1, b + k, b + k + 1);
      }
    }
    g.setAttribute('position', new THREE.BufferAttribute(this.positions, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aAlpha', new THREE.BufferAttribute(this.alpha, 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aAcross', new THREE.BufferAttribute(across, 1));
    g.setAttribute('aAlong', new THREE.BufferAttribute(along, 1));
    g.setIndex(index);
    this.mesh = new THREE.Mesh(g, material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
  }

  update(dt: number, sternX: number, sternZ: number, heading: number, speed: number): void {
    const h = this.history;
    const strength = Math.min(1, Math.abs(speed) / 14);
    if (!this.started) {
      for (let i = 0; i < WAKE_POINTS; i++) h.set([sternX, sternZ, heading, 0], i * 4);
      this.started = true;
    }
    this.timer += dt;
    if (this.timer >= WAKE_STEP) {
      this.timer %= WAKE_STEP;
      h.copyWithin(4, 0, (WAKE_POINTS - 1) * 4);
    }
    h[0] = sternX; h[1] = sternZ; h[2] = heading; h[3] = strength;
    for (let i = 0; i < WAKE_POINTS; i++) {
      const o = i * 4;
      const age = i / (WAKE_POINTS - 1);
      const spread = this.width * (0.55 + age * 2.4);
      const rx = Math.cos(h[o + 2]) * spread;
      const rz = -Math.sin(h[o + 2]) * spread;
      for (let k = 0; k < 3; k++) {
        const v = (i * 3 + k) * 3;
        this.positions[v] = h[o] + rx * (k - 1);
        this.positions[v + 1] = 0;
        this.positions[v + 2] = h[o + 1] + rz * (k - 1);
        this.alpha[i * 3 + k] = h[o + 3] * (1 - age) * (1 - age);
      }
    }
    const g = this.mesh.geometry;
    g.attributes.position.needsUpdate = true;
    g.attributes.aAlpha.needsUpdate = true;
  }
}

export function createWakeMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: { uTime: { value: 0 } },
    vertexShader: /* glsl */ `
      uniform float uTime;
      attribute float aAlpha;
      attribute float aAcross;
      attribute float aAlong;
      varying float vAlpha;
      varying float vAcross;
      varying vec2 vWorld;
      ${GERSTNER_GLSL}
      void main() {
        vec3 w = position;
        float fade = 1.0 - smoothstep(180.0, 650.0, distance(w.xz, cameraPosition.xz));
        vec3 n;
        vec3 d = gerstner(w.xz, uTime, fade, n);
        w.y = d.y + 0.22;
        vAlpha = aAlpha;
        vAcross = aAcross;
        vWorld = position.xz;
        gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying float vAlpha;
      varying float vAcross;
      varying vec2 vWorld;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
      }
      void main() {
        float edge = abs(vAcross);
        float body = smoothstep(1.0, 0.65, edge) * (0.45 + 0.55 * smoothstep(0.25, 0.75, edge));
        float churn = noise(vWorld * 0.7 + uTime * 0.6) * 0.65 + noise(vWorld * 1.9 - uTime) * 0.35;
        float a = vAlpha * body * smoothstep(0.2, 0.75, churn + vAlpha * 0.25);
        gl_FragColor = vec4(0.93, 0.97, 0.98, a * 0.9);
      }`,
  });
}
