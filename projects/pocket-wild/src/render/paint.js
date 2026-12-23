// The look of the game: soft toon light, pencil hatching in the shade, ink outlines baked in the models,
// and above all the "colour map": where it is 0 the world is an unfinished sketch, where it is 1 it is alive.
import * as THREE from '../../vendor/three.js';
import { HALF, N } from '../sim/world.js';

export const U = {
  uTime: { value: 0 },
  uColor: { value: null },
  uGrain: { value: null },
  uWave: { value: new THREE.Vector4(0, 0, -1, 0) },
  uNight: { value: 0 },
  uSpring: { value: 0 },
  uLamp: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, 0, 0)) },
  uSee: { value: new THREE.Vector4(0, 0, 0, 0) }
};

const ramp = (() => {
  const d = new Uint8Array([96, 118, 190, 238, 255, 255, 255, 255]);
  const t = new THREE.DataTexture(d, d.length, 1, THREE.RedFormat);
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
})();

export function grainTexture() {
  const S = 256, c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  g.fillStyle = '#808080'; g.fillRect(0, 0, S, S);
  let s = 9;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 2600; i++) { // crayon strokes, wrapped at the edges
    const x = r() * S, y = r() * S, l = 6 + r() * 26, a = -0.7 + r() * 0.35, v = r() > 0.5 ? 255 : 40;
    g.strokeStyle = `rgba(${v},${v},${v},${0.03 + r() * 0.09})`;
    g.lineWidth = 0.6 + r() * 2.2;
    for (const [ox, oy] of [[0, 0], [S, 0], [-S, 0], [0, S], [0, -S]]) { g.beginPath(); g.moveTo(x + ox, y + oy); g.lineTo(x + ox + Math.cos(a) * l, y + oy + Math.sin(a) * l); g.stroke(); }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

const VERT_HEAD = `
varying vec3 vWP; varying vec3 vOP;
uniform float uTime; uniform float uWind;
`;
const VERT_WP = `
#include <project_vertex>
{ vec4 q = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
  q = instanceMatrix * q;
#endif
  vWP = (modelMatrix * q).xyz; }
`;
const VERT_WIND = `
#include <begin_vertex>
vOP = position;
#ifdef WIND
{ vec3 o = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
  float h = max(0.0, position.y);
  float w = sin(uTime * 1.7 + o.x * 0.35 + o.z * 0.27) + 0.5 * sin(uTime * 3.1 + o.x * 0.9);
  transformed.x += w * uWind * h; transformed.z += w * uWind * 0.6 * h; }
#endif
`;
const FRAG_HEAD = `
varying vec3 vWP; varying vec3 vOP;
uniform sampler2D uColor; uniform vec4 uWave; uniform float uOwn; uniform float uStain; uniform float uFlash; uniform vec3 uTint; uniform float uNight; uniform float uFade; uniform float uSpring;
uniform vec4 uLamp[6]; uniform vec4 uSee;
#ifdef TERRAIN
uniform sampler2D uGrain;
#endif
float h31(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f);
  return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }
`;
const FRAG_COLOR = `
float flag = 1.0;
#ifdef USE_COLOR_ALPHA
  diffuseColor.rgb *= vColor.rgb; flag = vColor.a;
#elif defined(USE_COLOR) || defined(USE_INSTANCING_COLOR)
  diffuseColor.rgb *= vColor.rgb;
#endif
diffuseColor.rgb *= uTint;
#ifdef TERRAIN
float g1 = texture2D(uGrain, vWP.xz * 0.11).r, g2 = texture2D(uGrain, vWP.xz * 0.021 + 0.3).r;
diffuseColor.rgb *= 0.52 + 0.56 * g1 + 0.4 * g2;
#endif
#ifdef SEETHROUGH
{ // leaves between the camera and the player are dithered away
  vec2 d = gl_FragCoord.xy - uSee.xy; float r = length(d) / max(uSee.z, 1.0);
  if (uSee.w > 0.0 && gl_FragCoord.z < uSee.w && r < 1.0 && fract(dot(floor(gl_FragCoord.xy), vec2(0.7548, 0.5698))) > smoothstep(0.35, 1.0, r)) discard;
  float nd = 1.0 / gl_FragCoord.w;
  if (uSee.w > 0.0 && nd < 4.4 && fract(dot(floor(gl_FragCoord.xy), vec2(0.7548, 0.5698))) > smoothstep(2.0, 4.4, nd)) discard; }
#endif
if (uFade < 0.999 && fract(dot(floor(gl_FragCoord.xy), vec2(0.7548, 0.5698))) > uFade) discard;
`;
const FRAG_OUT = `
{
  vec3 base = diffuseColor.rgb;
  float direct = dot(reflectedLight.directDiffuse, vec3(0.333)) / max(dot(base, vec3(0.333)), 0.02);
  float ink = 1.0 - smoothstep(0.08, 0.2, flag);
  float glow = smoothstep(0.35, 0.45, flag) * (1.0 - smoothstep(0.92, 0.98, flag));
  // coloured lamps of the base, cheap and only at night
  vec3 lamp = vec3(0.0);
  if (uNight > 0.02) for (int i = 0; i < 6; i++) { float r = uLamp[i].w; if (r > 0.0) { float d = length(vWP - uLamp[i].xyz) / r; lamp += vec3(1.0, 0.72, 0.36) * pow(max(0.0, 1.0 - d), 2.0); } }
  outgoingLight += base * lamp * uNight * 1.6;
#ifndef TERRAIN
  float fr = 26.0, w = fwidth(vOP.x + vOP.y + vOP.z) * fr;
  float line = smoothstep(0.35, 0.65, abs(fract((vOP.x * 0.8 + vOP.y + vOP.z * 0.8) * fr * 0.5) - 0.5) * 2.0);
  outgoingLight *= 1.0 - 0.2 * line * (1.0 - smoothstep(0.15, 0.75, direct)) * (1.0 - smoothstep(0.35, 1.1, w));
#endif
  outgoingLight = mix(outgoingLight, base * (1.15 + 0.25 * uNight), glow * (0.72 + 0.2 * uNight));
  outgoingLight = mix(outgoingLight, base * 0.9, ink);
  if (uSpring > 0.0 && uOwn < 0.5 && vWP.z < -150.0) { // the White is not empty, it is early: once lit it flowers
    float wm = smoothstep(0.72, 0.9, min(base.r, min(base.g, base.b))) * smoothstep(-150.0, -185.0, vWP.z) * smoothstep(0.9, 0.98, flag) * uSpring;
    float pn = n3(vec3(vWP.x, 0.0, vWP.z) * 0.11) * 0.65 + n3(vec3(vWP.x, 3.0, vWP.z) * 0.45) * 0.35;
#ifdef TERRAIN
    vec3 sp = mix(vec3(0.62, 0.86, 0.56), vec3(1.0, 0.72, 0.8), smoothstep(0.54, 0.6, pn)); sp = mix(sp, vec3(1.0, 0.9, 0.55), smoothstep(0.38, 0.33, pn));
#else
    vec3 sp = mix(vec3(0.7, 0.88, 0.55), vec3(1.0, 0.66, 0.78), smoothstep(0.35, 0.5, pn + 0.12 * vWP.y * 0.1));
#endif
    outgoingLight *= mix(vec3(1.0), sp, wm);
  }
  // living colour
  float c = texture2D(uColor, vWP.xz / ${(HALF * 2).toFixed(1)} + 0.5).r;
  if (uWave.z > 0.0) { float d = length(vWP.xz - uWave.xy); float k = 1.0 - smoothstep(uWave.z - 5.0, uWave.z, d + 3.0 * n3(vWP * 0.4)); c = max(c, k * uWave.w); outgoingLight += vec3(1.0, 0.9, 0.6) * 0.5 * smoothstep(7.0, 0.0, abs(d - uWave.z)); }
  c = max(c, uOwn);
  float lum = dot(outgoingLight, vec3(0.3, 0.59, 0.11));
  vec3 sketch = mix(vec3(0.27, 0.27, 0.36), vec3(0.93, 0.925, 0.9), smoothstep(0.0, 0.62, lum)) * mix(vec3(1.0), vec3(0.34, 0.39, 0.6), uNight);
  sketch = mix(sketch, base * 0.9, ink * 0.8);
#ifdef TERRAIN
  { // pencil: strokes in the shade and contour lines that give the hills their shape
    float cy = vWP.y * 0.8 + 0.35 * g2, cw = fwidth(cy), cl = 1.0 - smoothstep(0.6, 1.6, abs(fract(cy + 0.5) - 0.5) / max(cw, 0.001));
    sketch = vec3(0.87, 0.86, 0.82) * mix(vec3(1.0), vec3(0.34, 0.39, 0.6), uNight) * (0.72 + 0.28 * smoothstep(0.1, 0.55, lum)) * (0.8 + 0.4 * g1);
    sketch *= 1.0 - 0.3 * cl * smoothstep(0.5, 0.1, cw) * step(0.3, vWP.y); }
#endif
  outgoingLight = mix(sketch, outgoingLight, c);
  if (uStain > 0.0) {
    float n = n3(vOP * 4.2 + 3.1) * 0.62 + n3(vOP * 9.0) * 0.38;
    float k = smoothstep(0.0, 0.05, uStain * 0.78 - n + 0.06);
    float rim = smoothstep(0.0, 0.05, uStain * 0.78 - n + 0.1) - k;
    vec3 blot = vec3(0.045, 0.03, 0.09) + vec3(0.13, 0.08, 0.26) * n3(vOP * 5.0 + uTimeF * 0.4);
    outgoingLight = mix(outgoingLight, blot, k * (1.0 - glow)); outgoingLight = mix(outgoingLight, vec3(0.32, 0.18, 0.5), rim * 0.8);
  }
  outgoingLight = mix(outgoingLight, vec3(1.0), uFlash);
}
#include <opaque_fragment>
`;

/** kind: actor | static | tree | grass | terrain */
export function paint(kind = 'static', o = {}) {
  const m = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: ramp, side: o.side ?? THREE.FrontSide });
  const own = { uOwn: { value: o.own ?? 0 }, uStain: { value: 0 }, uFlash: { value: 0 }, uTint: { value: new THREE.Color(1, 1, 1) }, uWind: { value: o.wind ?? 0 }, uFade: { value: 1 } };
  m.userData.u = own;
  m.defines = { ...(kind === 'terrain' ? { TERRAIN: '' } : {}), ...(o.wind ? { WIND: '' } : {}), ...(kind === 'tree' ? { SEETHROUGH: '' } : {}) };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, own, { uTime: U.uTime, uTimeF: U.uTime, uColor: U.uColor, uGrain: U.uGrain, uWave: U.uWave, uNight: U.uNight, uSpring: U.uSpring, uLamp: U.uLamp, uSee: U.uSee });
    s.vertexShader = VERT_HEAD + s.vertexShader.replace('#include <begin_vertex>', VERT_WIND).replace('#include <project_vertex>', VERT_WP);
    s.fragmentShader = 'uniform float uTimeF;\n' + FRAG_HEAD + s.fragmentShader.replace('#include <color_fragment>', FRAG_COLOR).replace('#include <opaque_fragment>', FRAG_OUT);
  };
  m.customProgramCacheKey = () => 'pw' + JSON.stringify(m.defines);
  return m;
}

/** The colour of the world, one byte per 4 m: painted by the simulation's progress. */
export class ColourMap {
  constructor(world) {
    this.world = world;
    this.n = 180;
    this.data = new Uint8Array(this.n * this.n);
    this.tex = new THREE.DataTexture(this.data, this.n, this.n, THREE.RedFormat);
    this.tex.minFilter = this.tex.magFilter = THREE.LinearFilter;
    U.uColor.value = this.tex;
  }
  paint(sim, home) {
    const { n, data, world } = this, S = sim.S, W = HALF * 2 / n;
    const lampR = S.base.lamp ? 34 + S.base.lamp * 9 + Math.min(40, S.colour * 0.12) : 0;
    const ids = ['pastello', 'carta', 'acquerello', 'terracotta', 'carboncino', 'bianco'], lit = ids.map((i) => !!S.lumi[i]);
    const k = (HALF * 2) / 2 / n;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x = (i + 0.5) * W - HALF, z = (j + 0.5) * W - HALF;
      let v = 0, t = 0; // soft edges between regions
      for (const [a, b] of [[0, 0], [7, 3], [-7, -3], [-3, 7], [3, -7]]) { const r = world.regionAt(x + a, z + b); v += lit[r] ? 1 : r === 5 ? 0.02 : r === 0 ? 0.42 : 0.24; t++; }
      v /= t;
      const d = Math.hypot(x - home.x, z - home.z);
      if (lampR) v = Math.max(v, Math.min(1, Math.max(0, (lampR - d) / 16 + 0.35)));
      data[j * n + i] = Math.round(255 * v);
    }
    void k; void N;
    this.tex.needsUpdate = true;
  }
}
