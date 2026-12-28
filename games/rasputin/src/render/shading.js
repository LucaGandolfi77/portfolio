/** All light, in one place. Rooms carry a light map from Blender; people are lit by the nearest lamps; four moving lights
 *  (muzzle, spells) touch both. No three.js lights are used. */
import * as T from '../../vendor/three.js';
export const LAMPS = 4;
export const G = {
  uTime: { value: 0 }, uAtlas: { value: null }, uFog: { value: new T.Vector4(.05, .06, .10, .012) }, uShadow: { value: null }, uShadowM: { value: new T.Matrix4() }, uShadowOn: { value: 0 }, uShadowPx: { value: 1 / 1024 },
  uDynP: { value: Array.from({ length: LAMPS }, () => new T.Vector4(0, -99, 0, 1)) }, uDynC: { value: Array.from({ length: LAMPS }, () => new T.Vector3()) }, uFlick: { value: 1 }, uExposure: { value: 1 },
  uHero: { value: new T.Vector3() }, uCut: { value: 1e4 }, uCam: { value: new T.Vector3() }, uHeat: { value: 0 }, uOccult: { value: 1 }, uMoon: { value: new T.Vector3(.25, .4, .8) },
};
const HEAD = /* glsl */`
precision highp float; precision highp sampler2DArray; precision highp sampler2DShadow;
uniform float uTime, uFlick, uExposure, uShadowOn, uShadowPx, uHeat, uOccult, uCut; uniform vec4 uFog, uDynP[${LAMPS}]; uniform vec3 uDynC[${LAMPS}], uHero, uCam, uMoon;
uniform sampler2DArray uAtlas; uniform sampler2DShadow uShadow; uniform mat4 uShadowM; uniform sampler2D uEnv; uniform vec4 uEnvAt;
varying vec3 vP, vN, vL; varying vec4 vC; varying vec2 vUv;
float ign(vec2 p) { return fract(52.9829189 * fract(dot(floor(p), vec2(.06711056, .00583715)))); }
float n21(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec3 envAt(vec3 P, vec3 R, float rough) {
  if (uEnvAt.w > 0.) { vec3 q = P - uEnvAt.xyz; vec3 b = vec3(uEnvAt.w, 7., uEnvAt.w); vec3 t = max((b - q) / R, (-b - q) / R); float k = min(min(t.x, t.y), t.z); R = normalize(q + R * k * .8 + R * .001); }
  vec2 u = vec2(atan(R.x, -R.z) / 6.2831853 + .5, asin(clamp(R.y, -1., 1.)) / 3.14159265 + .5); vec3 c = textureLod(uEnv, u, rough * 6.5).rgb; return c * c * 4.;
}
float shade(vec3 P) {
  if (uShadowOn < .5) return 1.; vec4 q = uShadowM * vec4(P, 1.); vec3 s = q.xyz * .5 + .5; s.z -= .0016; if (s.x < 0. || s.y < 0. || s.x > 1. || s.y > 1. || s.z > 1.) return 1.;
  float o = uShadowPx * 1.4; return .25 * (texture(uShadow, s + vec3(-o, -o * .4, 0.)) + texture(uShadow, s + vec3(o * .4, -o, 0.)) + texture(uShadow, s + vec3(o, o * .4, 0.)) + texture(uShadow, s + vec3(-o * .4, o, 0.)));
}
vec3 bump(vec3 n, vec3 p, float h, float k) { vec3 sx = dFdx(p), sy = dFdy(p), r1 = cross(sy, n), r2 = cross(n, sx); float det = dot(sx, r1); vec3 g = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2) * k, r = abs(det) * n - g; float l = dot(r, r); return l > 1e-20 ? r * inversesqrt(l) : n; }
/* gloss and tint of each kind of matter */
void kind(int k, inout vec3 c, out float rough, out float metal, out vec3 emit, vec3 L) {
  rough = .8; metal = 0.; emit = vec3(0.); float w = n21(floor(L.xy * 260.) + floor(L.zz * 260.));
  if (k == 0) { rough = .92; c *= .86 + .22 * w; } else if (k == 1) { rough = .26; metal = 1.; } else if (k == 2) { rough = .75; c *= .9 + .16 * w; } else if (k == 3) { rough = .34; metal = .92; } else if (k == 4) { emit = c * 2.0; } else if (k == 5) { rough = .46; c *= .85 + .25 * w; }
  else if (k == 6) { rough = .30; metal = 1.; } else if (k == 7) { rough = .52; } else if (k == 8) { rough = .55; } else if (k == 9) { rough = .45; c *= .8 + .35 * n21(floor(vec2(L.x * 90. + L.y * 90., L.z * 9.))); } else if (k == 10) { rough = .08; } else if (k == 11) { rough = .16; } else if (k == 12) { emit = c * (.9 + 1.3 * uOccult); } else if (k == 13) { rough = .05; } else if (k == 14) { emit = mix(vec3(.05, .01, .0), mix(vec3(1.2, .22, .03), vec3(3.4, 1.5, .45), uHeat), smoothstep(0., .5, uHeat)); c *= .2; } else { rough = .15; }
}
vec3 dyn(vec3 P, vec3 N, vec3 V, vec3 c, float metal, float rough) { vec3 o = vec3(0.); for (int i = 0; i < ${LAMPS}; i++) { vec3 l = uDynP[i].xyz - P; float d2 = dot(l, l), r = uDynP[i].w; float a = max(0., 1. - d2 / (r * r)); if (a <= 0.) continue; vec3 d = l * inversesqrt(d2 + 1e-4); float nl = max(dot(N, d), 0.) * .85 + .15, sp = pow(max(dot(N, normalize(d + V)), 0.), mix(90., 6., rough)) * (1. - rough) * 2.; o += uDynC[i] * a * a / (1. + d2 * .35) * (c * (1. - metal * .7) * nl + mix(vec3(.05), c, metal) * sp); } return o; }
vec3 fog(vec3 c, vec3 P) { float d = length(P - uCam), f = 1. - exp(-max(0., d - 9.) * uFog.w); return mix(c, uFog.rgb, f); }
`;
const VERT_ROOM = /* glsl */`
attribute vec4 color; attribute vec2 uv1; varying vec3 vP, vN, vL; varying vec4 vC; varying vec2 vUv, vLm;
#ifdef USE_INSTANCING
#endif
void main() { vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; vL = position; vN = normalize(mat3(modelMatrix) * normal); vC = color; vUv = uv; vLm = uv1; gl_Position = projectionMatrix * viewMatrix * w; }`;
const FRAG_ROOM = /* glsl */`${HEAD}
varying vec2 vLm; uniform sampler2D uLight, uMirror; uniform float uMirrorOn, uWet, uFade; uniform vec2 uRes;
void main() {
  // the room steps aside: nothing south of the hero hides them, and what stands in the way turns to lace
  float dz = ign(gl_FragCoord.xy); if (vP.y > .35 && vP.z > uCut + dz * .5) discard; vec3 toH = uHero + vec3(0., 1., 0.) - uCam; float hd = length(toH); toH /= hd; vec3 q = vP - uCam; float al = dot(q, toH); if (al < hd - 1.1 && vP.y > .3) { float off = length(q - toH * al); if (off < 1.5 * al / hd && dz > smoothstep(.7, 1.5, off * hd / al) * 1.02) discard; }
  if (uFade < 1. && dz > uFade) discard;
  int id = int(vC.a * 32.); vec3 V = normalize(uCam - vP), N = normalize(vN); vec3 c = vC.rgb, emit; float rough, metal, mir = 0.;
  if (id < 16) {
    vec4 t = texture(uAtlas, vec3(vUv, float(id) + .25)); c *= t.rgb; rough = .85; metal = 0.; emit = vec3(0.); float k = 1.; float d = length(q);
    if (id == 0) { rough = .16; mir = .55; k = .25; } else if (id == 1) { rough = .10; mir = .85; k = .25; } else if (id == 2) { rough = .24; mir = .5; k = .18; } else if (id == 3) { rough = .62; k = .6; c *= 1.25; } else if (id == 4 || id == 13) { rough = .30 + .2 * (1. - t.a); metal = 1.; k = .3; if (id == 13) mir = .6; } else if (id == 5) { rough = .55; k = .15; } else if (id == 6) { rough = .08; emit = c * vec3(.55, .75, 1.15) * 1.1; k = .3; } else if (id == 7) { rough = .95; k = .4; } else if (id == 9) { rough = .42 + .3 * t.r; metal = .5; k = 1.2; } else if (id == 10) { rough = .55; k = 1.6; mir = .15 * uWet; } else if (id == 11) { rough = .10; mir = .7; k = .5; } else if (id == 12) { rough = .7; k = .9; } else if (id == 15) { rough = .7; k = .8; }
    if (d < 26.) N = bump(N, vP, t.a, k * .05 * smoothstep(26., 8., d));
  } else kind(id - 16, c, rough, metal, emit, vL);
  vec3 lm = texture2D(uLight, vLm).rgb; lm = lm * lm * 4.; lm *= mix(.72, 1.6, smoothstep(.04, .75, dot(lm, vec3(.35)))); float sh = shade(vP + vN * .04); vec3 irr = lm * uFlick * mix(vec3(.34, .36, .46), vec3(1.), sh); irr += uMoon * .03;
  vec3 R = reflect(-V, N); float fr = pow(1. - max(dot(N, V), 0.), 5.); vec3 F = mix(vec3(.045), c, metal); F += (1. - F) * fr * (1. - rough); float lum = clamp(dot(lm, vec3(.4)) * 1.6 + .25, 0., 1.4);
  vec3 env = envAt(vP, R, rough); if (mir > 0. && uMirrorOn > .5 && N.y > .5) { vec2 s = gl_FragCoord.xy / uRes; s.x = 1. - s.x; s += N.xz * .06; vec4 m = texture2D(uMirror, vec2(1. - s.x, s.y)); env = mix(env, m.rgb, .92); F = max(F, vec3(mir * (.10 + .5 * fr))); }
  vec3 o = c * (1. - metal) * irr + F * env * mix(1., lum, .7) * mix(.55, 1., sh) + emit * mix(1., uFlick, .6) + dyn(vP, N, V, c, metal, rough);
  gl_FragColor = vec4(fog(o, vP) * uExposure, 1.);
}`;
const VERT_ACTOR = /* glsl */`
#include <common>
#include <skinning_pars_vertex>
attribute vec4 color; varying vec3 vP, vN, vL; varying vec4 vC; varying vec2 vUv; flat varying float vK; uniform float uMelt;
void main() { vK = uv.x * 16.; vL = position; vC = color; vUv = uv; vec3 objectNormal = normal;
#include <skinbase_vertex>
#include <skinnormal_vertex>
vec3 transformed = position;
#include <skinning_vertex>
vec4 w = modelMatrix * vec4(transformed, 1.); vP = w.xyz; vN = normalize(mat3(modelMatrix) * objectNormal); gl_Position = projectionMatrix * viewMatrix * w; }`;
const FRAG_ACTOR = /* glsl */`${HEAD}
flat varying float vK; uniform vec3 uAmb, uKeyD, uKeyC, uRimC, uTint, uFlashC; uniform float uFlash, uMelt, uGhost, uIce, uBurn, uCharm;
void main() {
  if (uMelt > 0.) { float n = n21(floor(vL.xy * 34.) + floor(vL.zz * 34.)) * .8 + .2 * (1. - clamp(vP.y * .5, 0., 1.)); if (n < uMelt) discard; }
  int id = int(vK); vec3 c = vC.rgb, emit; float rough, metal; vec3 V = normalize(uCam - vP), N = normalize(vN); if (!gl_FrontFacing) N = -N; kind(id, c, rough, metal, emit, vL); c *= uTint;
  if (uIce > 0.) { float f = n21(floor(vL.xz * 60.) + floor(vL.yy * 60.)); c = mix(c, vec3(.55, .78, .95), uIce * (.6 + .3 * f)); rough = mix(rough, .12, uIce); metal *= 1. - uIce; emit *= 1. - uIce; }
  float sh = shade(vP + N * .06); float nl = dot(N, uKeyD) * .5 + .5; nl *= nl; vec3 dif = uAmb * (.62 + .38 * N.y) + uKeyC * nl * mix(.45, 1., sh);
  if (id == 8) dif += uKeyC * vec3(.30, .08, .03) * (1. - nl) * .5;
  vec3 R = reflect(-V, N); float nv = max(dot(N, V), 0.), fr = pow(1. - nv, 5.); vec3 F = mix(vec3(id == 11 || id == 10 ? .07 : .04), c, metal); F += (1. - F) * fr * (1. - rough) * .8; vec3 env = envAt(vP, R, rough); if (id == 2) { env *= .6; dif += uKeyC * pow(1. - nv, 2.5) * .9; }
  float sp = pow(max(dot(N, normalize(uKeyD + V)), 0.), mix(120., 8., rough)) * mix(3.5, .25, rough);
  vec3 o = c * (1. - metal * .45) * dif + F * (env * 1.35 + uKeyC * sp) + emit + dyn(vP, N, V, c, metal, rough) + uRimC * pow(1. - nv, 3.) * (.35 + .65 * max(N.y + .3, 0.));
  if (uBurn > 0.) { float f = n21(floor(vL.xy * 40.) + floor(uTime * 12.)); o += vec3(1.6, .45, .08) * uBurn * (.25 + .5 * f) * (1. - nv * .6); }
  if (uCharm > 0.) o += vec3(.75, .28, 1.5) * uCharm * (.18 + pow(1. - nv, 2.) * 1.4 + .25 * smoothstep(.85, 1., sin(vP.y * 14. - uTime * 6.)));
  if (uGhost > 0.) { float l = dot(o, vec3(.33)); o = mix(o, vec3(.62, .30, 1.1) * (l * .9 + .06 + pow(1. - nv, 2.) * 1.3), uGhost); if (ign(gl_FragCoord.xy) > .72) discard; }
  if (uMelt > 0.) { float n = n21(floor(vL.xy * 34.) + floor(vL.zz * 34.)) * .8 + .2 * (1. - clamp(vP.y * .5, 0., 1.)); o += vec3(1.8, .75, .2) * smoothstep(.10, 0., n - uMelt); }
  o = mix(o, uFlashC * 1.7, uFlash * (.35 + .65 * pow(1. - nv, 1.5))); gl_FragColor = vec4(fog(o, vP) * uExposure, 1.);
}`;
export const envU = () => ({ uEnv: { value: null }, uEnvAt: { value: new T.Vector4(0, 2, 0, 0) } });
export function roomMaterial(env, light, extra = {}) { return new T.ShaderMaterial({ vertexShader: VERT_ROOM, fragmentShader: FRAG_ROOM, uniforms: { ...G, ...env, uLight: { value: light }, uMirror: { value: null }, uMirrorOn: { value: 0 }, uWet: { value: 1 }, uFade: { value: 1 }, uRes: { value: new T.Vector2(1, 1) }, uHeat: { value: .62 }, ...extra } }); }
export function actorMaterial(env) { return new T.ShaderMaterial({ vertexShader: VERT_ACTOR, fragmentShader: FRAG_ACTOR, side: T.DoubleSide, uniforms: { ...G, ...env, uAmb: { value: new T.Vector3(.2, .2, .25) }, uKeyD: { value: new T.Vector3(.3, .8, .5) }, uKeyC: { value: new T.Vector3(1, .8, .6) }, uRimC: { value: new T.Vector3(.25, .32, .5) }, uTint: { value: new T.Vector3(1, 1, 1) }, uHeat: { value: .62 }, uFlashC: { value: new T.Vector3(1, .9, .8) }, uFlash: { value: 0 }, uMelt: { value: 0 }, uGhost: { value: 0 }, uIce: { value: 0 }, uBurn: { value: 0 }, uCharm: { value: 0 } } }); }
export function depthMaterial() { return new T.ShaderMaterial({ side: T.DoubleSide, vertexShader: `#include <common>\n#include <skinning_pars_vertex>\nvoid main() { vec3 transformed = position;\n#include <skinbase_vertex>\n#include <skinning_vertex>\ngl_Position = projectionMatrix * modelViewMatrix * vec4(transformed, 1.); }`, fragmentShader: 'void main() { gl_FragColor = vec4(1.); }' }); }
export async function loadAtlas(base) {
  const S = 512, n = 16, get = async (f) => createImageBitmap(await (await fetch(`${base}assets/tex/${f}.webp`)).blob(), { colorSpaceConversion: 'none' }), [c, h] = await Promise.all([get('color'), get('height')]);
  const data = new Uint8Array(S * S * 4 * n), cv = document.createElement('canvas'); cv.width = cv.height = S; const g = cv.getContext('2d', { willReadFrequently: true });
  for (let i = 0; i < n; i++) { const sx = (i % 4) * S, sy = Math.floor(i / 4) * S, o = i * S * S * 4; g.drawImage(c, sx, sy, S, S, 0, 0, S, S); const a = g.getImageData(0, 0, S, S).data; g.drawImage(h, sx, sy, S, S, 0, 0, S, S); const b = g.getImageData(0, 0, S, S).data; for (let k = 0; k < a.length; k += 4) { data[o + k] = a[k]; data[o + k + 1] = a[k + 1]; data[o + k + 2] = a[k + 2]; data[o + k + 3] = b[k]; } if (i % 4 === 3) await new Promise((r) => setTimeout(r)); }
  c.close?.(); h.close?.(); const t = new T.DataArrayTexture(data, S, S, n); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; t.onUpdate = () => { t.source.data.data = null; t.onUpdate = null; }; G.uAtlas.value = t; return t;
}
