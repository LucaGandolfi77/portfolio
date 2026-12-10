/* Shared PBR materials. Blender models carry their colours in vertex colours and name one of
   these materials; the procedural fallbacks use the coloured variants. */
import * as T from '../../vendor/three.js';

export const KINDS = {
  stone: { roughness: 0.84, metalness: 0 },
  gold: { roughness: 0.28, metalness: 1 },
  glaze: { roughness: 0.22, metalness: 0.05 },
  cloth: { roughness: 0.95, metalness: 0 },
};

/* Caustics: the molten river throws moving light on the stone around it. One set of uniforms for
   every material; uOn = 0 outside the zone with the river. */
export const CAUSTICS = { uCTime: { value: 0 }, uCBand: { value: new T.Vector2(0, 0) }, uCOn: { value: 0 }, uCColor: { value: new T.Color(1.0, 0.75, 0.35) } };
export function withCaustics(m) {
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, CAUSTICS);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vCW;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvCW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vCW; uniform float uCTime; uniform vec2 uCBand; uniform float uCOn; uniform vec3 uCColor;
float cn(vec2 p){ return abs(sin(p.x + sin(p.y * 1.3 + uCTime)) + sin(p.y * 0.8 - sin(p.x * 1.1 - uCTime * 1.3))); }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
if (uCOn > 0.5) {
  float dz = max(uCBand.x - vCW.z, vCW.z - uCBand.y);
  float fall = (1.0 - smoothstep(0.0, 4.5, dz)) * smoothstep(0.08, 0.5, vCW.y) * (1.0 - smoothstep(1.0, 4.5, vCW.y));
  if (fall > 0.0) { vec2 q = vec2(vCW.x + vCW.y * 0.6, vCW.z + vCW.y * 0.4) * 2.2; float c = pow(max(0.0, 1.0 - cn(q) * 0.55), 6.0);
    totalEmissiveRadiance += uCColor * c * fall * 0.45; }
}`);
  };
  m.customProgramCacheKey = () => 'caustics';
  return m;
}

const vertexMats = new Map();
/* the material a Blender mesh asked for by name, with vertex colours */
export function vertexMaterial(name) {
  const kind = name === 'glow' ? 'glow' : KINDS[name] ? name : 'stone';
  if (!vertexMats.has(kind)) {
    vertexMats.set(kind, kind === 'glow'
      ? new T.MeshBasicMaterial({ vertexColors: true, color: new T.Color(1.6, 1.5, 1.3), fog: true })
      : withCaustics(new T.MeshStandardMaterial({ vertexColors: true, ...KINDS[kind] })));
  }
  return vertexMats.get(kind);
}

const colorMats = new Map();
/* a plain coloured material for procedural models */
export function mat(kind, color, extra) {
  const key = `${kind}|${color}|${extra ? JSON.stringify(extra) : ''}`;
  if (!colorMats.has(key)) {
    let m;
    if (kind === 'glow') m = new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(1.5), ...extra });
    else m = new T.MeshStandardMaterial({ color, ...(KINDS[kind] || KINDS.stone), ...extra });
    colorMats.set(key, m);
  }
  return colorMats.get(key);
}

export const PALETTE = {
  alabaster: 0xefe6d5, limestone: 0xe2cfa6, sandstone: 0xd8b27a, sand: 0xe6c88f, gold: 0xe5b84b,
  lapis: 0x16386b, faience: 0x1e9b96, black: 0x1a1612, red: 0xb5452b, green: 0x4f9a62, white: 0xf2eadb,
  bronze: 0xb07a3a, salt: 0xeef4f6, sun: 0xffd56a, ink: 0x2a1d0e,
};
