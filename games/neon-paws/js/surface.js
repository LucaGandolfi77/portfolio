/* The look of the levels: shared surfaces (one array texture), the sign atlas and the baked light map of each place, drawn by a handful of small
   shaders. The light map has two halves: sky light on the left, lamps and neon on the right, so the time of day can dim one and lift the other.
   Built by blender/ (art.py, make_textures.py, make_signs.mjs). */
import * as THREE from '../../_vendor/three.module.js';

const LAYERS = 14, SCALES = [0.7, 1.0, 1.6, 2.6];      // the same lists as LAYER and SCALES in blender/art.py
const image = (url) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('image ' + url)); i.src = THREE.DefaultLoadingManager.resolveURL(url); });

/** surfaces.webp: 14 rows of three squares (brightness | gloss | height). Packs each row into one RGBA layer: brightness, gloss, slope x, slope y. */
async function loadSurfaces(size) {
  const img = await image('textures/surfaces.webp'), n = size, data = new Uint8Array(n * n * 4 * LAYERS), cv = document.createElement('canvas'); cv.width = n * 3; cv.height = n;
  const g = cv.getContext('2d', { willReadFrequently: true }), src = img.width / 3;
  for (let l = 0; l < LAYERS; l++) {
    g.drawImage(img, 0, l * src, src * 3, src, 0, 0, n * 3, n); const p = g.getImageData(0, 0, n * 3, n).data, o = l * n * n * 4, H = (x, y) => p[(((y + n) % n) * n * 3 + ((x + n) % n) + n * 2) * 4], k = n / 256;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const i = o + (y * n + x) * 4, raw = l === LAYERS - 1; data[i] = p[(y * n * 3 + x) * 4]; data[i + 1] = p[(y * n * 3 + x + n) * 4];
      data[i + 2] = raw ? H(x, y) : Math.max(0, Math.min(255, 128 + (H(x - 1, y) - H(x + 1, y)) * k)); data[i + 3] = raw ? 128 : Math.max(0, Math.min(255, 128 + (H(x, y - 1) - H(x, y + 1)) * k));
    }
  }
  const t = new THREE.DataArrayTexture(data, n, n, LAYERS); t.format = THREE.RGBAFormat; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  t.onUpdate = () => { t.image.data = null; t.onUpdate = null; };                                   // the GPU has it: give the memory back
  return t;
}
let shared = null;
/** Loads the textures every level uses, once. */
export function loadShared(size = 256) {
  return shared ||= Promise.all([loadSurfaces(size), image('textures/signs.webp')]).then(([surf, im]) => {
    const signs = new THREE.Texture(im); signs.flipY = false; signs.colorSpace = THREE.SRGBColorSpace; signs.anisotropy = 4; signs.needsUpdate = true; U.uSurf.value = surf; U.uSigns.value = signs; return { surf, signs };
  }).catch((e) => { shared = null; throw e; });
}

const toLin = (v) => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
/** One level's light map: the texture, plus a small grid read back so that cats and robots stand in the same light. */
export async function loadLight(url, meta) {
  const img = await image(url), tex = new THREE.Texture(img); tex.flipY = false; tex.colorSpace = THREE.SRGBColorSpace; tex.generateMipmaps = false; tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.needsUpdate = true;
  const P = meta.probe, W = P.rot ? P.nz : P.nx, H = P.rot ? P.nx : P.nz, cv = document.createElement('canvas'); cv.width = W * 2; cv.height = H; const g = cv.getContext('2d', { willReadFrequently: true });
  const u = Math.round(P.u - 0.5), v = Math.round(P.v - 0.5); g.drawImage(img, u, v, W, H, 0, 0, W, H); g.drawImage(img, u + P.size, v, W, H, W, 0, W, H); const px = g.getImageData(0, 0, W * 2, H).data;
  const at = (i, j, half, c) => { const x = (P.rot ? j : i) + half * W, y = P.rot ? i : j; return toLin(px[(y * W * 2 + x) * 4 + c] / 255) * (half ? meta.b : meta.a); };
  /** Light at (x, z): fills out[0..2] with the sky part and out[3..5] with the lamp part. */
  const probe = (x, z, out) => {
    const fx = Math.min(P.nx - 1.001, Math.max(0, (x - P.x) / P.s)), fz = Math.min(P.nz - 1.001, Math.max(0, (z - P.z) / P.s)), i = Math.floor(fx), j = Math.floor(fz), a = fx - i, b = fz - j;
    for (let h = 0; h < 2; h++) for (let c = 0; c < 3; c++) out[h * 3 + c] = (at(i, j, h, c) * (1 - a) + at(i + 1, j, h, c) * a) * (1 - b) + (at(i, j + 1, h, c) * (1 - a) + at(i + 1, j + 1, h, c) * a) * b;
    return out;
  };
  return { tex, probe, meta };
}

/* Uniforms shared by every level material: changing them here changes the whole place. */
export const U = {
  uSurf: { value: null }, uSigns: { value: null }, uLight: { value: null }, uKA: { value: new THREE.Color(1, 1, 1) }, uKB: { value: new THREE.Color(1, 1, 1) }, uLamp: { value: 1 }, uTime: { value: 0 }, uWet: { value: 0 }, uSway: { value: 1 },
  uSkyTop: { value: new THREE.Color() }, uSkyMid: { value: new THREE.Color() }, uSkyLow: { value: new THREE.Color() }, uRefl: { value: null }, uReflM: { value: new THREE.Matrix4() }, uReflOn: { value: 0 }, uStars: { value: 0 }, uCloud: { value: 0 }, uBounce: { value: 1 },
};
const uniforms = () => ({ ...THREE.UniformsUtils.clone(THREE.UniformsLib.lights), ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...U });

const VERT = `
#ifndef USE_UV1
attribute vec2 uv1;
#endif
#ifdef DECAL
varying vec2 vUv0;
#endif
#ifdef SOFT
attribute vec4 _sway;
uniform float uTime, uSway;
#endif
varying vec2 vLm; varying vec4 vCol; varying vec3 vW, vN;
#include <common>
#include <shadowmap_pars_vertex>
void main(){
  vec3 transformed = position; vec4 wp = modelMatrix * vec4(transformed, 1.0);
  #ifdef SOFT
    float k = _sway.x * uSway; wp.x += k * 0.055 * sin(uTime * 1.5 + wp.x * 1.3 + wp.z * 0.9 + wp.y * 0.8); wp.z += k * 0.04 * sin(uTime * 1.9 + wp.z * 1.7 + wp.x);
  #endif
  vW = wp.xyz; vN = normalize(mat3(modelMatrix) * normal); vCol = color; vLm = uv1;
  #ifdef DECAL
    vUv0 = uv;
  #endif
  gl_Position = projectionMatrix * viewMatrix * wp;
  #ifdef USE_SHADOWMAP
    vec3 transformedNormal = (viewMatrix * vec4(vN, 0.0)).xyz; vec4 worldPosition = wp;
    #include <shadowmap_vertex>
  #endif
}`;
const HEAD = `
precision highp sampler2DArray;
uniform vec3 uKA, uKB, uSkyTop, uSkyMid, uSkyLow; uniform float uLamp, uTime;
varying vec3 vW, vN; varying vec4 vCol;
#include <common>
uniform vec3 fogColor; uniform float fogNear, fogFar;
vec3 skyAt(vec3 d){ float h = d.y; return mix(mix(uSkyLow, uSkyMid, smoothstep(-0.05, 0.28, h)), uSkyTop, smoothstep(0.2, 0.85, h)); }
vec3 hazed(vec3 c){ vec3 v = vW - cameraPosition; float d = length(v), f = smoothstep(fogNear, fogFar, d); f = f * 0.86; vec3 h = mix(fogColor, skyAt(v / d), 0.45); return mix(c, h, f); }
`;
const FRAG = HEAD + `
#if defined(SOLID) && !defined(BARE)
#define RICH
#endif
uniform sampler2DArray uSurf; uniform sampler2D uSigns, uLight, uRefl; uniform mat4 uReflM; uniform float uWet, uReflOn;
varying vec2 vLm;
#ifdef DECAL
varying vec2 vUv0;
#endif
#include <packing>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
const float SC[4] = float[4](${SCALES.map((s) => (1 / s).toFixed(4)).join(',')});
float puddle(vec2 p){ return texture(uSurf, vec3(p * 0.16, ${LAYERS - 1}.0)).r; }
void main(){
  vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N; vec3 base; float gloss = 0.25, emit = 0.0, metal = 0.0; vec3 Ng = N;
  #ifdef DECAL
    vec4 tx = texture2D(uSigns, vUv0); vec2 c = vUv0 * vec2(16.0, 8.0); float al = 1.0, aa;
    { vec2 q = vec2(0.0), h = vec2(0.5); float r = -1.0;                                             // the pictures that are not rectangles are cut out here
      if (c.y < 2.0 && c.x < 8.0) { q = vec2(fract(c.x) - 0.5, c.y); float d = c.y < 0.46 ? length(vec2(q.x, c.y - 0.46)) - 0.45 : abs(q.x) - 0.45; if (c.y > 1.79) d = abs(q.x) - 0.5; al = 1.0 - smoothstep(-0.01, 0.01, d); }
      else if (c.y >= 2.0 && c.y < 3.0) { q = abs(vec2(fract(c.x * 0.5) * 2.0 - 1.0, c.y - 2.5)); h = vec2(0.97, 0.47); r = 0.14; }
      else if (c.y >= 3.0 && c.y < 4.0) { q = abs(fract(c) - 0.5); h = vec2(0.47); r = 0.1; }
      else if (c.y >= 4.0 && c.y < 5.0 && c.x > 13.0 && c.x < 15.0) { q = abs(fract(c) - 0.5); h = vec2(0.465); r = 0.465; }
      else if (c.y >= 6.0 && c.x < 6.0) { q = abs(fract(c * 0.5) - 0.5) * 2.0; h = vec2(0.93); r = 0.93; }
      if (r > 0.0) { vec2 e = q - h + r; float d = length(max(e, 0.0)) + min(max(e.x, e.y), 0.0) - r; al = 1.0 - smoothstep(-0.012, 0.012, d); }
    }
    if (al < 0.02) discard; base = tx.rgb * pow(vCol.rgb, vec3(2.2)); emit = vCol.a; gloss = 0.35;
  #elif defined(BARE)
    #ifdef SOFT
      if (distance(cameraPosition, vW) < 0.8) discard;
    #endif
    base = pow(vCol.rgb * (vCol.a > 0.202 ? 0.86 : 1.0), vec3(2.2)); gloss = 0.0;                    // no relief, no pictures of wood or tile: colour and baked light only (water a little darker)
  #else
    float code = floor(vCol.a * 255.0 + 0.5), layer = floor(code / 4.0), k = SC[int(code - layer * 4.0)];
    vec3 an = abs(N); vec2 p; vec3 T, B; if (an.y > max(an.x, an.z)) { p = vW.xz; T = vec3(1, 0, 0); B = vec3(0, 0, 1); } else if (an.x > an.z) { p = vec2(vW.z, -vW.y); T = vec3(0, 0, 1); B = vec3(0, -1, 0); } else { p = vec2(vW.x, -vW.y); T = vec3(1, 0, 0); B = vec3(0, -1, 0); }
    vec3 dx = dFdx(vW), dy = dFdy(vW); vec2 gx = vec2(dot(dx, T), dot(dx, B)) * k, gy = vec2(dot(dy, T), dot(dy, B)) * k;
    vec4 s = textureGrad(uSurf, vec3(p * k, layer), gx, gy); vec2 nn = (s.ba - 0.502) * 2.0;
    #ifdef SOFT
  if (distance(cameraPosition, vW) < 0.8) discard;                   // a leaf or a cloth right on the lens would hide the cat
      nn *= 0.4; s.r = mix(s.r, 0.84, 0.65);
    #endif
    N = normalize(N + (T * nn.x + B * nn.y) * 0.9); base = pow(vCol.rgb * min(1.25, s.r * 1.22), vec3(2.2)); gloss = s.g;
    metal = (layer == 5.0 || layer == 10.0) ? 1.0 : 0.0;
  #endif
  vec3 V = normalize(cameraPosition - vW); float water = 0.0;
  #ifdef RICH
    if (layer > 12.5) {                                                                              // the thirteenth layer is water: slow ripples, a deep colour, the mirror
      vec2 q = vW.xz; vec2 r1 = texture(uSurf, vec3(q * 0.21 + vec2(uTime * 0.012, uTime * 0.007), 13.0)).rb, r2 = texture(uSurf, vec3(q * 0.33 - vec2(uTime * 0.009, uTime * 0.013), 13.0)).br;
      water = 1.0; N = normalize(vec3((r1.x + r2.x - 1.0) * 0.35, 1.0, (r1.y + r2.y - 1.0) * 0.35)); base = pow(vCol.rgb, vec3(2.2)) * (0.7 + 0.6 * r1.x); gloss = 1.0; metal = 0.0; }
  #endif
  /* water: low spots of the paving hold puddles, the rest is just damp */
  float wet = 0.0, pud = 0.0;
  #ifdef RICH
    if (uWet > 0.01 && water < 0.5 && Ng.y > 0.7 && vW.y < 0.12) { float g = puddle(vW.xz); pud = smoothstep(0.60 - 0.26 * uWet, 0.50 - 0.26 * uWet, g) * smoothstep(0.0, 0.3, uWet); wet = max(pud, uWet * 0.55); base *= mix(1.0, 0.55, wet); gloss = mix(gloss, 0.95, wet); N = normalize(mix(N, Ng, pud * 0.96)); }
  #endif
  #ifdef RICH
    if (water > 0.5) { wet = 1.0; pud = 0.75; }
  #endif
  vec3 A = texture2D(uLight, vec2(vLm.x * 0.5, vLm.y)).rgb * uKA, L = texture2D(uLight, vec2(vLm.x * 0.5 + 0.5, vLm.y)).rgb * uKB;
  #ifdef USE_SHADOWMAP
    A *= mix(0.42, 1.0, getShadowMask());
  #endif
  A += uKA * 0.05;                                                                                    // light that has bounced too often to be baked: no corner is ever pitch black
  vec3 bump = N - Ng; float rel = 1.0 + dot(bump, normalize(vec3(0.35, 0.75, 0.45))) * 0.9;          // the baked light has no direction: relief reads it as coming from above
  vec3 dif = (A + L) * max(0.25, rel), spec = vec3(0.0); float sh = mix(14.0, 220.0, gloss * gloss), sk = mix(0.04, 0.5, gloss) * (1.0 + metal);
  #if NUM_POINT_LIGHTS > 0
    vec3 vp = (viewMatrix * vec4(vW, 1.0)).xyz, vn = normalize((viewMatrix * vec4(N, 0.0)).xyz), vv = normalize(-vp);
    for (int i = 0; i < NUM_POINT_LIGHTS; i++) {
      vec3 l = pointLights[i].position - vp; float d = length(l); l /= d; float at = pow(clamp(1.0 - pow(d / pointLights[i].distance, 4.0), 0.0, 1.0), 2.0) / (d * d + 0.4), nl = max(0.0, dot(vn, l));
      if (i < 2) dif += pointLights[i].color * at * nl * 0.32;                                        // the first two move (Dot's torch, the UV burst); the others are already baked
      #ifdef SHINE
        spec += pointLights[i].color * at * pow(max(0.0, dot(vn, normalize(l + vv))), sh) * sk * nl * 4.0;
      #endif
    }
  #endif
  vec3 col = base * dif;
  float fr = pow(1.0 - max(0.0, dot(N, V)), 4.0);
  #ifdef RICH
    vec3 R = reflect(-V, N); vec3 env = skyAt(vec3(R.x, abs(R.y), R.z)) * (0.25 + 0.75 * clamp(dot(A, vec3(0.9)), 0.0, 1.0)) + L * 0.35;
    #ifdef MIRROR
      if (wet > 0.0 && uReflOn > 0.5) { vec4 q = uReflM * vec4(vW, 1.0); vec2 r = q.xy / q.w + (N.xz - Ng.xz) * mix(0.14, 0.02, pud); vec3 m = texture2D(uRefl, r).rgb; if (pud < 0.9) { vec2 o = vec2(0.0, 0.012); m = (m + texture2D(uRefl, r + o).rgb + texture2D(uRefl, r - o).rgb + texture2D(uRefl, r + o * 2.2).rgb) * 0.25; } env = m; }
    #endif
    float F = mix(0.03, 0.06, wet) + (0.25 + 0.6 * wet) * fr * gloss + metal * gloss * 0.12 + pud * 0.16 + water * 0.14; col = mix(col, env, clamp(F * smoothstep(0.1, 0.7, gloss + wet), 0.0, 0.85));
  #endif
  #ifdef SOFT
    col += base * (A * 0.25 + L * 0.2) * fr * 2.0;                                                  // leaves and cloth let a little light through
  #endif
  col += spec;
  #ifdef DECAL
    col = mix(col, tx.rgb * (0.55 + 0.75 * uLamp), emit);
  #endif
  gl_FragColor = vec4(hazed(col), 1.0);
  #ifdef DECAL
    gl_FragColor.a = al;
  #endif
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const NVERT = `attribute vec4 _sway; uniform float uTime, uSway; varying vec3 vW, vN; varying vec4 vCol;
void main(){ vec4 wp = modelMatrix * vec4(position, 1.0); float k = _sway.x * uSway; wp.x += k * 0.055 * sin(uTime * 1.5 + wp.x * 1.3 + wp.z * 0.9 + wp.y * 0.8); wp.z += k * 0.04 * sin(uTime * 1.9 + wp.z * 1.7 + wp.x); vW = wp.xyz; vN = normalize(mat3(modelMatrix) * normal); vCol = color; gl_Position = projectionMatrix * viewMatrix * wp; }`;
const NFRAG = HEAD + `void main(){ vec3 c = pow(vCol.rgb, vec3(2.2)); float f = abs(dot(normalize(vN), normalize(cameraPosition - vW))); float k = 0.75 + 0.35 * uLamp;
  vec3 col = (c * 1.5 + mix(c, vec3(1.0), 0.75) * pow(f, 3.0) * 1.1) * k; gl_FragColor = vec4(hazed(col), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const make = (o, defines) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: uniforms(), lights: true, fog: true, vertexColors: true, defines, ...o });
const materials = {}, ORDER = { Solid: 0, Soft: 1, Neon: 2, Decal: 3, Glass: 4 };
/** The material for one art group ('solid', 'soft', 'decal', 'neon', 'glass'); one instance each for the whole game. */
export function levelMaterial(group) {
  const m = materials[group]; if (m) return m;
  if (group === 'neon') return (materials.neon = new THREE.ShaderMaterial({ vertexShader: NVERT, fragmentShader: NFRAG, uniforms: { fogColor: { value: new THREE.Color() }, fogNear: { value: 1 }, fogFar: { value: 50 }, ...U }, fog: true, vertexColors: true }));
  if (group === 'soft') return (materials.soft = make({ side: THREE.DoubleSide }, { SOFT: 1 }));
  if (group === 'decal') return (materials.decal = make({ transparent: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }, { DECAL: 1, SHINE: 1 }));
  if (group === 'glass') return (materials.glass = make({ transparent: true, opacity: 0.4, side: THREE.DoubleSide }, { SHINE: 1 }));
  return (materials.solid = make({}, { SOLID: 1, SHINE: 1 }));
}
/** Low quality drops the highlights and the mirror; medium and high keep them; `bare` (no graphics chip at all) also drops relief, puddles and reflections. */
export function setDetail({ shine, mirror, bare }) {
  for (const g of ['solid', 'decal', 'soft', 'glass']) {
    const m = levelMaterial(g), d = m.defines, was = JSON.stringify(d), set = (k, on) => { if (on) d[k] = 1; else delete d[k]; };
    if (g === 'solid' || g === 'decal') set('SHINE', shine); if (g === 'solid') set('MIRROR', mirror); set('BARE', bare);
    if (JSON.stringify(d) !== was) m.needsUpdate = true;
  }
}
export const drawOrder = (group) => ORDER[group[0].toUpperCase() + group.slice(1)] ?? 0;

/** The sky behind everything: three colours, slow clouds, stars at night. Drawn around the camera, behind the world. */
export function createSkyDome() {
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false, uniforms: U, vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0); gl_Position = p; }',
    fragmentShader: `uniform vec3 uSkyTop, uSkyMid, uSkyLow; uniform float uStars, uCloud, uTime; varying vec3 vD; uniform highp sampler2DArray uSurf;
    float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    void main(){ vec3 d = normalize(vD); float h = d.y; vec3 c = mix(mix(uSkyLow, uSkyMid, smoothstep(-0.05, 0.28, h)), uSkyTop, smoothstep(0.2, 0.85, h));
      if (h > 0.02) { vec2 q = d.xz / (h + 0.35); float n = texture(uSurf, vec3(q * 0.11 + uTime * 0.0012, ${LAYERS - 1}.0)).r * 0.65 + texture(uSurf, vec3(q * 0.31 - uTime * 0.002, ${LAYERS - 1}.0)).r * 0.35; float k = smoothstep(0.5, 0.72, n) * smoothstep(0.02, 0.25, h) * uCloud; c = mix(c, mix(uSkyLow, uSkyMid, 0.35) * 1.15, k * 0.55);
        vec2 g = q * 46.0, i = floor(g); float r = h2(i); vec2 o = vec2(h2(i + 3.1), h2(i + 7.7)) * 0.7 + 0.15; float s = smoothstep(0.12, 0.0, length(g - i - o)) * step(0.9, r) * (0.6 + 0.4 * sin(uTime * 1.3 + r * 90.0)); c += s * uStars * (1.0 - k) * vec3(1.0, 0.95, 0.85); }
      gl_FragColor = vec4(c, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
  const o = new THREE.Mesh(new THREE.SphereGeometry(20, 24, 14), m); o.frustumCulled = false; o.renderOrder = -20; return o;
}

/** Characters use Three's own lights, plus the light baked around them: this adds an ambient term and a soft rim to a standard material. */
export function probeLit(material, probe) {
  if (material.userData.probe) { material.userData.probe.p = probe; return material; }
  const u = { uAmb: { value: null }, uRim: { value: null } }, before = material.onBeforeCompile, key = material.customProgramCacheKey?.() || ''; material.userData.probe = { set p(v) { u.uAmb.value = v.amb; u.uRim.value = v.rim; } }; material.userData.probe.p = probe;
  material.onBeforeCompile = (sh, r) => {
    before?.call(material, sh, r); Object.assign(sh.uniforms, u);
    sh.fragmentShader = 'uniform vec3 uAmb; uniform vec3 uRim;\n' + sh.fragmentShader.replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
      { vec3 wn = inverseTransformDirection(normal, viewMatrix); irradiance += uAmb * PI * (0.78 + 0.3 * wn.y); }`).replace('#include <opaque_fragment>', `{ float rf = pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 3.0); outgoingLight += uRim * rf * (0.35 + 0.65 * diffuseColor.rgb); }
      #include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => key + '|probe'; material.needsUpdate = true; return material;
}
