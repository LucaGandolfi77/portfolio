/** Lighting shared by every material: one warm sun with a shadow map, sky light with baked occlusion, fog of war. */
import { Color, CustomBlending, DataArrayTexture, DataTexture, DepthTexture, LessEqualCompare, Matrix4, OneFactor, OneMinusSrcAlphaFactor, SrcAlphaFactor, Texture, Vector2, Vector3, Vector4, ZeroFactor } from 'three';

/** Blending of what is transparent: as usual, but the glow written in alpha stays that of what lies behind. */
export const KEEP_GLOW = { blending: CustomBlending, blendSrc: SrcAlphaFactor, blendDst: OneMinusSrcAlphaFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor } as const;

const white = new DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
white.needsUpdate = true;
/** Stands in for the detail textures until they are there. */
export const plain: Texture = new DataArrayTexture(new Uint8Array([128, 128, 255, 255]), 1, 1, 1);
plain.needsUpdate = true;
const noShadow = new DepthTexture(1, 1);
noShadow.compareFunction = LessEqualCompare;
noShadow.needsUpdate = true;

export const globals = {
  uTime: { value: 0 },
  uSun: { value: new Vector3(0.5, 0.72, 0.3).normalize() },
  uSunCol: { value: new Color(1.22, 1.03, 0.78) },
  uSky: { value: new Color(0.34, 0.42, 0.56) },
  uGround: { value: new Color(0.26, 0.23, 0.17) },
  uCam: { value: new Vector3() },
  uFow: { value: white as Texture },
  uWorldSize: { value: 128 },
  uShadowMap: { value: noShadow as Texture },
  uShadowMat: { value: new Matrix4() },
  uShadow: { value: new Vector2(0, 1 / 1024) },
  /** For each side: colour of skin and hair (w: 0 the usual human range, 1 this one, 2 coats of fur) and build across and in height. */
  uSkin: { value: [0, 1, 2, 3].map(() => new Vector4()) },
  uHair: { value: [0, 1, 2, 3].map(() => new Vector4()) },
  uBuild: { value: [0, 1, 2, 3].map(() => new Vector2(1, 1)) },
  /** Tint of walls and timber of each side: every people builds with what it has. */
  uTone: { value: [0, 1, 2, 3, 4].map(() => new Vector3(1, 1, 1)) },
  /** The four sides and, last, what belongs to nobody. */
  uTeams: { value: [0x2a5fae, 0xb5322a, 0xd49a1f, 0x7b45b8, 0x7a7f86].map((hex) => new Color(hex)) },
  uHaze: { value: new Vector4(0.62, 0.72, 0.78, 0) },
  /** Wet, snowed over, metres from the eye to the middle of the picture, fine detail on the ground. */
  uAir: { value: new Vector4(0, 0, 40, 1) },
  uView: { value: new Vector2(800, 400) },
  /** Detail of the materials (detail.ts): 1 when it is there. */
  uDetail: { value: 0 },
  uRelief: { value: plain },
  uShades: { value: plain },
  /** What shines reflects this (environment.ts). */
  uSurround: { value: white as Texture },
  /** 1 while drawing for Post, which wants the glow of every point as alpha. */
  uPost: { value: 0 },
};

export const COMMON = /* glsl */ `
precision highp float;
precision highp int;
precision highp sampler2D;
precision highp sampler2DShadow;
uniform float uTime;
uniform vec3 uSun, uSunCol, uSky, uGround, uCam;
uniform sampler2D uFow;
uniform float uWorldSize;
uniform sampler2DShadow uShadowMap;
uniform mat4 uShadowMat;
uniform vec2 uShadow;
uniform vec3 uTeams[5];
uniform vec4 uHaze, uAir;
uniform float uDetail, uPost;
uniform sampler2D uSurround;
precision highp sampler2DArray;
uniform sampler2DArray uRelief, uShades;
vec3 toLin(vec3 c) { return c * (c * (c * 0.305306011 + 0.682171111) + 0.012522878); }
vec3 qrot(vec4 q, vec3 v) { return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
float hash1(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
`;

export const LIGHT = /* glsl */ `
float sunLight(vec3 P, vec3 N) {
  if (uShadow.x < 0.5) return 1.0;
  vec4 s = uShadowMat * vec4(P + N * 0.07, 1.0);
  vec3 c = s.xyz * 0.5 + 0.5;
  if (c.x <= 0.0 || c.x >= 1.0 || c.y <= 0.0 || c.y >= 1.0 || c.z >= 1.0) return 1.0;
  c.z -= 0.0012;
  float t = uShadow.y;
  float a = texture(uShadowMap, c + vec3(-0.6 * t, -0.35 * t, 0.0)) + texture(uShadowMap, c + vec3(0.35 * t, -0.6 * t, 0.0))
          + texture(uShadowMap, c + vec3(0.6 * t, 0.35 * t, 0.0)) + texture(uShadowMap, c + vec3(-0.35 * t, 0.6 * t, 0.0));
  vec2 e = smoothstep(0.0, 0.06, min(c.xy, 1.0 - c.xy));
  return mix(1.0, a * 0.25, e.x * e.y);
}
vec2 fow(vec3 P) { return texture(uFow, P.xz / uWorldSize).rg; }
float gGlow = 0.0;
vec3 finish(vec3 c, vec3 P, vec2 f) {
  // Thicker far away and near the ground, and gone where nobody has been.
  c = mix(c, uHaze.rgb, uHaze.w * clamp(0.45 + (distance(uCam, P) / uAir.z - 1.0) * 1.5, 0.12, 1.5) * clamp(1.1 - P.y * 0.13, 0.35, 1.0));
  float lum = dot(c, vec3(0.3, 0.5, 0.2));
  c = mix(mix(vec3(lum) * vec3(0.52, 0.58, 0.72), c * 0.45, 0.45), c, f.r);
  c *= smoothstep(0.02, 0.6, f.g) * 0.98 + 0.02;
  c *= 1.06;
  gGlow = clamp((max(c.r, max(c.g, c.b)) - 1.15) * 0.55, 0.0, 1.0) * f.r;
  c = clamp((c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14), 0.0, 1.0);
  return pow(c, vec3(1.0 / 2.2));
}
/** Written as alpha when the picture goes through Post: how much this point shines beyond white. */
float glowing() { return uPost > 0.5 ? gGlow : 1.0; }
vec3 surround(vec3 R, float rough) {
  vec2 at = vec2(atan(R.z, R.x) * 0.15915494 + (R.z < 0.0 ? 1.0 : 0.0), asin(clamp(R.y, -1.0, 1.0)) * 0.31830989 + 0.5);
  return textureLod(uSurround, at, rough * 5.0).rgb;
}
// mat: 0 plain, 1 team, 2 glow, 3 metal, 4 skin, 5 hair, 6 dark team, 7 leaf
vec3 surface(vec3 albedo, float mat, vec3 N, vec3 P, float ao, float sh, float rough) {
  if (mat > 1.5 && mat < 2.5) return albedo * 2.1;
  vec3 V = normalize(uCam - P);
  bool metal = mat > 2.5 && mat < 3.5;
  float ndl = dot(N, uSun), ndv = abs(dot(N, V));
  float wrap = mat > 6.5 ? 0.45 : (mat > 3.5 && mat < 4.5 ? 0.22 : 0.06);
  float d = max(0.0, (ndl + wrap) / (1.0 + wrap)) * sh;
  // Light from the sky, and the sunlight that the land around sends back up.
  vec3 hemi = mix(uGround, uSky, N.y * 0.5 + 0.5) + uSunCol * vec3(0.115, 0.10, 0.045) * (0.55 - 0.45 * N.y);
  vec3 c = albedo * (uSunCol * d * mix(0.75, 1.0, ao) + hemi * ao) * (metal ? 0.34 : 1.0);
  // Light passing through the leaves from behind.
  if (mat > 6.5) c += albedo * vec3(1.15, 1.05, 0.35) * uSunCol * pow(max(dot(-V, uSun), 0.0), 2.0) * 0.5 * sh;
  float a2 = rough * rough;
  a2 *= a2;
  vec3 H = normalize(V + uSun);
  float ndh = max(dot(N, H), 0.0);
  float k = ndh * ndh * (a2 - 1.0) + 1.0;
  vec3 f0 = metal ? albedo * 1.15 : vec3(mat > 6.5 ? 0.015 : 0.035);
  float edge = pow(1.0 - ndv, 5.0);
  float vis = 0.25 / mix(max(ndl, 0.0) * ndv, 0.5 * (max(ndl, 0.0) + ndv) + 0.05, rough * rough);
  c += min(f0 * a2 / (3.1416 * k * k) * vis * 3.1416, vec3(6.0)) * uSunCol * max(ndl, 0.0) * sh;
  c += surround(reflect(-V, N), rough) * (f0 + (max(vec3((1.0 - rough) * (1.0 - rough)), f0) - f0) * edge) * ao * (metal ? 1.0 : 0.9);
  float rim = (1.0 - ndv) * (1.0 - ndv) * (1.0 - ndv) * max(0.0, N.y * 0.6 + 0.4);
  return c + uSky * rim * (mat > 6.5 ? 0.05 : 0.13) * ao;
}
`;

/**
 * Detail of a material. `code`: surface + 16 x axis of its grain, as written by the models; L: place on the model in metres.
 * The tile lies flat on each face with its grain along that axis, so nothing stretches; the derivatives give the rest.
 */
export const DETAIL = /* glsl */ `
const float TILE[12] = float[12](0.85, 1.25, 1.7, 1.25, 1.75, 1.5, 1.15, 0.9, 1.3, 0.42, 0.55, 2.3);
const vec2 BITE[12] = vec2[12](vec2(0.8, 0.9), vec2(0.8, 0.8), vec2(0.6, 0.8), vec2(1.0, 1.1), vec2(1.2, 1.2), vec2(0.8, 0.9), vec2(0.7, 0.9), vec2(0.9, 0.8), vec2(0.8, 0.8), vec2(0.6, 0.5), vec2(0.7, 0.6), vec2(1.0, 1.0));
/** Returns the roughness; cover is how much leaf there is at this point. */
float detail(float code, vec3 L, vec3 P, inout vec3 N, inout vec3 albedo, inout float ao, out float cover) {
  cover = 1.0;
  float id = floor(code + 0.5);
  float axis = floor(id / 16.0);
  id -= axis * 16.0;
  vec3 lx = dFdx(L), ly = dFdy(L), px = dFdx(P), py = dFdy(P);
  if (uDetail < 0.5 || id < 0.5) return id > 10.5 && id < 11.5 ? 0.42 : 0.85;
  int layer = int(id) - 1;
  vec3 F = cross(lx, ly);
  float size = dot(F, F);
  if (size < 1e-18) return 0.85;
  F *= inversesqrt(size);
  vec3 G = axis < 0.5 ? vec3(1.0, 0.0, 0.0) : axis < 1.5 ? vec3(0.0, 1.0, 0.0) : vec3(0.0, 0.0, 1.0);
  if (abs(dot(F, G)) > 0.96) G = G.yzx;
  vec3 up = normalize(G - F * dot(F, G)), side = cross(up, F);
  float per = 1.0 / TILE[layer];
  vec2 at = vec2(dot(L, side), dot(L, up)) * per;
  vec2 gx = vec2(dot(lx, side), dot(lx, up)) * per, gy = vec2(dot(ly, side), dot(ly, up)) * per;
  vec4 t = textureGrad(uRelief, vec3(at, float(layer)), gx, gy);
  float tone = textureGrad(uShades, vec3(at, float(layer)), gx, gy).r;
  vec2 bump = (t.xy * 2.0 - 1.0) * BITE[layer].x;
  vec3 qx = cross(py, N), qy = cross(N, px);
  vec3 T = qx * gx.x + qy * gy.x, B = qx * gx.y + qy * gy.y;
  float fit = inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-20));
  N = normalize(N + (T * bump.x + B * bump.y) * fit);
  albedo *= max(0.15, 1.0 + (tone - 0.5) * 1.5 * BITE[layer].y);
  // The hollows take light away: the whole keeps the brightness chosen for the model.
  if (id < 5.5 || id > 11.5) albedo *= 1.3;
  ao *= mix(1.0, t.z, 0.8);
  if (id > 5.5 && id < 7.5) {
    albedo *= id < 6.5 ? 1.25 : 1.6;
    cover = t.w;
    return 0.7;
  }
  return t.w;
}
`;
