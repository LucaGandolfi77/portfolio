/** Light and weather. Rain and snow are one draw call: every drop knows its own way down. */
import { BufferAttribute, CustomBlending, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, Sphere, Vector3, ZeroFactor } from 'three';
import type { Weather } from '../../core/weather';
import { updateEnvironment } from './environment';
import { COMMON, globals } from './shading';

type RGB = readonly [number, number, number];
interface Light {
  sun: RGB;
  light: RGB;
  sky: RGB;
  ground: RGB;
  /** Colour and thickness of the air. */
  haze: readonly [number, number, number, number];
  wet?: number;
  snow?: number;
}

const LIGHTS: Record<Weather, Light> = {
  clear: { sun: [0.5, 0.72, 0.3], light: [1.22, 1.03, 0.78], sky: [0.34, 0.42, 0.56], ground: [0.26, 0.23, 0.17], haze: [0.62, 0.72, 0.78, 0] },
  dusk: { sun: [0.74, 0.44, 0.26], light: [1.5, 0.82, 0.42], sky: [0.33, 0.32, 0.52], ground: [0.27, 0.2, 0.18], haze: [0.62, 0.36, 0.26, 0.14] },
  rain: { sun: [0.42, 0.8, 0.3], light: [0.6, 0.63, 0.66], sky: [0.42, 0.48, 0.56], ground: [0.22, 0.23, 0.22], haze: [0.3, 0.36, 0.42, 0.24], wet: 1 },
  mist: { sun: [0.5, 0.66, 0.34], light: [0.86, 0.8, 0.68], sky: [0.46, 0.5, 0.55], ground: [0.27, 0.27, 0.25], haze: [0.5, 0.55, 0.57, 0.36] },
  snow: { sun: [0.6, 0.6, 0.32], light: [1, 0.95, 0.88], sky: [0.36, 0.44, 0.58], ground: [0.36, 0.39, 0.44], haze: [0.5, 0.57, 0.66, 0.2], snow: 1 },
};

export function setLight(weather: Weather): void {
  const { sun, light, sky, ground, haze, wet = 0, snow = 0 } = LIGHTS[weather];
  globals.uSun.value.set(...sun).normalize();
  globals.uSunCol.value.setRGB(...light);
  globals.uSky.value.setRGB(...sky);
  globals.uGround.value.setRGB(...ground);
  globals.uHaze.value.set(...haze);
  globals.uAir.value.x = wet;
  globals.uAir.value.y = snow;
  updateEnvironment();
}

const DROPS = 900;

export class Precipitation {
  readonly mesh: Mesh;
  private readonly geometry = new InstancedBufferGeometry();
  private readonly centre = { value: new Vector3() };
  private readonly size = { value: new Vector3(40, 16, 40) };
  private readonly flakes = { value: 0 };

  constructor() {
    this.geometry.setAttribute('corner', new BufferAttribute(new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]), 2));
    this.geometry.setIndex([0, 1, 2, 0, 2, 3]);
    this.geometry.boundingSphere = new Sphere(new Vector3(), Infinity);
    const seeds = new Float32Array(DROPS * 4);
    let s = 91;
    for (let i = 0; i < seeds.length; i++) seeds[i] = (s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff) / 0x7fffffff;
    this.geometry.setAttribute('seed', new InstancedBufferAttribute(seeds, 4));
    this.mesh = new Mesh(
      this.geometry,
      new ShaderMaterial({
        uniforms: { ...globals, uCentre: this.centre, uSize: this.size, uFlakes: this.flakes },
        transparent: true, depthWrite: false, side: 2, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor,
        vertexShader: `${COMMON}
uniform vec3 uCentre, uSize;
uniform float uFlakes;
attribute vec2 corner;
attribute vec4 seed;
varying vec2 vQ;
varying float vA;
void main() {
  vec3 fall = mix(vec3(-1.6, -17.0, 0.8), vec3(0.7, -1.5, 0.4), uFlakes) * (0.8 + 0.4 * seed.w);
  vec3 p = seed.xyz + (fall * uTime - uCentre) / uSize;
  p = (fract(p) - 0.5) * uSize + uCentre;
  if (uFlakes > 0.5) p.xz += vec2(sin(uTime * 0.9 + seed.w * 40.0), cos(uTime * 0.7 + seed.x * 40.0)) * 0.5;
  vec4 v = viewMatrix * vec4(p, 1.0);
  if (uFlakes > 0.5) v.xy += corner * (0.045 + 0.05 * seed.w);
  else {
    vec2 along = normalize((viewMatrix * vec4(fall, 0.0)).xy + 1e-4);
    v.xy += along * corner.y * 0.55 + vec2(-along.y, along.x) * corner.x * 0.022;
  }
  vQ = corner;
  float seen = texture2D(uFow, p.xz / uWorldSize).g;
  vA = mix(0.52, 0.85, uFlakes) * (0.25 + 0.75 * seen);
  gl_Position = projectionMatrix * v;
}`,
        fragmentShader: `${COMMON}
uniform float uFlakes;
varying vec2 vQ;
varying float vA;
void main() {
  float a = uFlakes > 0.5 ? smoothstep(1.0, 0.2, length(vQ)) : (1.0 - abs(vQ.x)) * (1.0 - vQ.y * vQ.y);
  a *= vA;
  gl_FragColor = vec4(mix(vec3(0.72, 0.80, 0.88), vec3(0.95, 0.97, 1.0), uFlakes) * a, a);
}`,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 7;
    this.mesh.visible = false;
  }

  /** `reach`: half the width of the picture in metres. */
  update(weather: Weather, x: number, y: number, z: number, reach: number, density: number): void {
    this.mesh.visible = weather === 'rain' || weather === 'snow';
    if (!this.mesh.visible) return;
    this.flakes.value = weather === 'snow' ? 1 : 0;
    const side = Math.min(90, Math.max(24, reach * 2.4));
    this.size.value.set(side, 18, side);
    this.centre.value.set(x, y + 6, z);
    this.geometry.instanceCount = Math.round(DROPS * density);
  }

  dispose(): void {
    this.geometry.dispose();
    (this.mesh.material as ShaderMaterial).dispose();
  }
}
