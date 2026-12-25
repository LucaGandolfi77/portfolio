/* One material for everything solid. Blender writes a material kind for each vertex in the first UV
   coordinate; walls and floors carry a layer of the drawn texture atlas instead. Torchlight is baked
   (attribute `torch`) for what stands still and probed (uniform) for what moves. */
import * as T from '../../vendor/three.js';

export const N_LAYERS = 16;
export const shared = {
  uAtlas: { value: null }, uTime: { value: 0 }, uFlicker: { value: 1 }, uStoneLayer: { value: 0 }, uBump: { value: 1 }, uRim: { value: new T.Color(0xffc890) }, uRimI: { value: 0.5 },
};

export async function loadAtlas(baseUrl, size = 512) {
  const load = async f => { const r = await fetch(`${baseUrl}assets/tex/${f}`); if (!r.ok) throw new Error(f); return createImageBitmap(await r.blob()); };
  const [c, h] = await Promise.all([load('color.webp'), load('height.webp')]);
  const S = size, data = new Uint8Array(S * S * 4 * N_LAYERS), cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const g = cv.getContext('2d', { willReadFrequently: true }), src = c.width / 4;
  for (let i = 0; i < N_LAYERS; i++) {
    const sx = (i % 4) * src, sy = Math.floor(i / 4) * src, o = i * S * S * 4;
    g.drawImage(c, sx, sy, src, src, 0, 0, S, S); const a = g.getImageData(0, 0, S, S).data;
    g.drawImage(h, sx, sy, src, src, 0, 0, S, S); const b = g.getImageData(0, 0, S, S).data;
    for (let k = 0; k < a.length; k += 4) { data[o + k] = a[k]; data[o + k + 1] = a[k + 1]; data[o + k + 2] = a[k + 2]; data[o + k + 3] = b[k]; }
    if (i % 4 === 3) await new Promise(r => setTimeout(r)); // stay responsive
  }
  c.close?.(); h.close?.(); cv.width = 1;
  const t = new T.DataArrayTexture(data, S, S, N_LAYERS);
  t.format = T.RGBAFormat; t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  /* the copy in memory is not needed once it is on the graphics card */
  t.onUpdate = () => { t.source.data.data = null; t.onUpdate = null; };
  shared.uAtlas.value = t;
  return t;
}

const VERT_HEAD = `
varying vec3 vObj; varying vec3 vObjN; varying vec3 vTorch; uniform float uTime;
#ifdef SHELL
attribute float layer; varying float vLayer; varying vec2 vTuv;
#else
varying float vKind;
#endif
#ifdef BAKED
attribute vec3 torch;
#else
uniform vec3 uTorch;
#endif`;
const VERT_BODY = `
vObj = position; vObjN = normal;
#ifdef SHELL
vLayer = layer; vTuv = uv;
#else
vKind = uv.x;
#endif
#ifdef BAKED
vTorch = torch;
#else
vTorch = uTorch;
#endif
#ifdef SWAY
{ vec3 wp = (instanceMatrix * vec4(position, 1.0)).xyz; float sw = max(0.0, position.y) * 0.035; transformed.x += sin(uTime * 1.3 + wp.x * 0.35 + wp.z * 0.2) * sw; transformed.z += cos(uTime * 1.1 + wp.z * 0.4) * sw * 0.7; }
#endif`;
const FRAG_HEAD = `
precision highp sampler2DArray;
uniform sampler2DArray uAtlas; uniform float uTime, uFlicker, uStoneLayer, uBump, uRimI; uniform vec3 uRim;
varying vec3 vObj; varying vec3 vObjN; varying vec3 vTorch;
#ifdef SHELL
varying float vLayer; varying vec2 vTuv;
#else
varying float vKind;
#endif
#ifdef ACTOR
uniform float uFlash, uDissolve, uGhost, uGlow; uniform vec3 uFlashC, uTint;
#endif
float kRough = 0.85, kMetal = 0.0, kBump = 1.0; vec3 kEmit = vec3(0.0); vec4 kTex;
vec3 bumped(vec3 n, vec3 vp, float h, float k) {
  vec3 sx = dFdx(vp), sy = dFdy(vp); vec3 r1 = cross(sy, n), r2 = cross(n, sx); float det = dot(sx, r1);
  vec3 g = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2) * k;
  /* a triangle seen exactly edge-on has no area here, and a zero vector has no direction */
  vec3 r = abs(det) * n - g; float l = dot(r, r);
  return l > 1e-20 ? r * inversesqrt(l) : n;
}`;
const FRAG_COLOR = `
#ifdef SWAY
{ float near = length(vViewPosition); if (near < 4.2 && fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715)))) > (near - 1.6) / 2.6) discard; } // plants thin out in front of the eye
#endif
#ifdef SHELL
kTex = texture(uAtlas, vec3(vTuv, vLayer + 0.25));
{ float big = texture(uAtlas, vec3(vTuv * 0.171 + 0.37, 1.25)).a; diffuseColor.rgb *= kTex.rgb * (0.78 + 0.42 * big); }
{ int L = int(vLayer + 0.5);
  if (L == 6) { kRough = 0.32; kBump = 0.35; float seam = smoothstep(0.10, 0.45, dot(kTex.rgb, vec3(0.34))), worn = texture(uAtlas, vec3(vTuv * 0.31 + 0.11, 1.25)).a; diffuseColor.rgb *= mix(vec3(1.0 + 1.1 * worn), vec3(0.07 + 0.5 * smoothstep(0.55, 0.8, worn)), seam); } else if (L == 9) { kRough = 0.38; kMetal = 0.85; } else if (L == 12) { kRough = 0.25; } else if (L == 5) { kRough = 0.66; kBump = 0.6; } else if (L == 4) kRough = 0.5; else if (L == 1) kBump = 1.5; else if (L == 11 || L == 14) kBump = 2.4; }
#else
int kd = int(vKind * 16.0);
vec3 an = abs(vObjN); vec2 q = an.y > max(an.x, an.z) ? vObj.xz : an.x > an.z ? vObj.zy : vObj.xy;
kTex = texture(uAtlas, vec3(q * (kd == 3 ? 0.21 : 1.1), kd == 3 ? uStoneLayer + 0.25 : kd == 9 ? 7.25 : 1.25));
if (kd == 3) { diffuseColor.rgb *= mix(vec3(dot(kTex.rgb, vec3(0.34))), kTex.rgb, 0.9) * 1.7 + 0.04; }
else if (kd == 1) { kRough = 0.3; kMetal = 1.0; kBump = 0.05; }
else if (kd == 2) { kRough = 0.92; kBump = 0.10; diffuseColor.rgb *= 0.8 + 0.35 * kTex.a; }
else if (kd == 5) { kRough = 0.2; kBump = 0.0; }
else if (kd == 6) { kRough = 0.42; kMetal = 0.9; kBump = 0.05; }
else if (kd == 7) { kRough = 0.8; kBump = 0.14; }
else if (kd == 8) { vec2 s = vec2(fract(q.x * 22.0 + 0.5 * step(0.5, fract(q.y * 11.0))), fract(q.y * 22.0)) - 0.5; float sc = smoothstep(0.62, 0.2, length(s)); diffuseColor.rgb *= 0.72 + 0.5 * sc; kRough = 0.38; kMetal = 0.15; kBump = 0.0; }
else if (kd == 9) { diffuseColor.rgb *= 0.55 + 1.7 * dot(kTex.rgb, vec3(0.34)); kRough = 0.7; kBump = 0.3; }
else if (kd == 10) { kRough = 0.06; kBump = 0.0; }
else if (kd == 4) { kEmit = diffuseColor.rgb * 2.4; kBump = 0.0; }
else if (kd == 11) { float f = 0.75 + 0.35 * sin(uTime * 9.0 + vObj.y * 7.0) * sin(uTime * 13.0 + vObj.x * 5.0); kEmit = diffuseColor.rgb * 3.0 * f; kBump = 0.0; }
else { kBump = 0.12; diffuseColor.rgb *= 0.9 + 0.2 * kTex.a; }
#endif
#ifdef ACTOR
diffuseColor.rgb *= uTint;
if (uDissolve > 0.0) { float n = texture(uAtlas, vec3(vObj.xy * 0.9 + vObj.z * 0.4, 11.25)).a * 0.75 + 0.25 * (1.0 - clamp(vObj.y * 0.5, 0.0, 1.0)); if (n < uDissolve) discard; kEmit += vec3(1.0, 0.62, 0.2) * 3.5 * smoothstep(0.09, 0.0, n - uDissolve); }
#endif`;
const FRAG_EMIT = `
{ float d = length(vViewPosition); vec3 tl = vTorch * uFlicker; tl = tl * 1.35 / (1.0 + 0.55 * dot(tl, vec3(0.34))); totalEmissiveRadiance += kEmit + diffuseColor.rgb * (1.0 - kMetal * 0.6) * tl; }
#ifdef ACTOR
totalEmissiveRadiance += diffuseColor.rgb * uGlow;
#endif`;
const FRAG_NORMAL = `
if (uBump > 0.0 && kBump > 0.0) { float fade = clamp(1.4 - length(vViewPosition) * 0.035, 0.0, 1.0); if (fade > 0.0) normal = bumped(normal, -vViewPosition, kTex.a, kBump * fade * uBump * 0.09); }`;
const FRAG_END = `
#ifdef ACTOR
{ float fr = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.0);
  outgoingLight += uRim * fr * uRimI;
  if (uGhost > 0.0) { float l = dot(outgoingLight, vec3(0.33)); outgoingLight = mix(outgoingLight, vec3(0.35, 0.62, 0.72) * (l * 1.2 + fr * 1.6), uGhost); }
  outgoingLight = mix(outgoingLight, uFlashC * 2.2, uFlash * (0.45 + 0.55 * fr)); }
#endif`;

/* mode: 'shell' | 'baked' (still props) | 'actor' */
export function makeMaterial(mode, extra = {}) {
  const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, ...extra.params });
  const defs = { ...(mode === 'shell' ? { SHELL: 1, BAKED: 1 } : mode === 'baked' ? { BAKED: 1 } : mode === 'actor' ? { ACTOR: 1 } : {}), ...(extra.sway ? { SWAY: 1 } : {}) };
  Object.assign(m.defines ??= {}, defs);
  const own = { uTorch: { value: new T.Color(0, 0, 0) } };
  if (mode === 'actor') Object.assign(own, { uFlash: { value: 0 }, uFlashC: { value: new T.Color(1, 1, 1) }, uDissolve: { value: 0 }, uGhost: { value: 0 }, uGlow: { value: 0 }, uTint: { value: new T.Color(1, 1, 1) } });
  m.userData.u = own;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, shared, own);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${VERT_HEAD}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${VERT_BODY}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${FRAG_HEAD}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${FRAG_COLOR}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = kRough;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = kMetal;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${FRAG_NORMAL}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${FRAG_EMIT}`)
      .replace('#include <opaque_fragment>', `${FRAG_END}\n#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `duat-${Object.keys(defs).join('-')}`;
  return m;
}
