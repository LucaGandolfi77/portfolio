/** Lighting shared by every material: one warm sun with a shadow map, sky light with baked occlusion, fog of war. */
import { Color, DataTexture, DepthTexture, LessEqualCompare, Matrix4, Texture, Vector2, Vector3, Vector4 } from 'three';

const white = new DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
white.needsUpdate = true;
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
vec3 finish(vec3 c, vec3 P, vec2 f) {
  // Thicker far away and near the ground, and gone where nobody has been.
  c = mix(c, uHaze.rgb, uHaze.w * clamp(0.45 + (distance(uCam, P) / uAir.z - 1.0) * 1.5, 0.12, 1.5) * clamp(1.1 - P.y * 0.13, 0.35, 1.0));
  float lum = dot(c, vec3(0.3, 0.5, 0.2));
  c = mix(mix(vec3(lum) * vec3(0.52, 0.58, 0.72), c * 0.45, 0.45), c, f.r);
  c *= smoothstep(0.02, 0.6, f.g) * 0.98 + 0.02;
  c *= 1.06;
  c = clamp((c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14), 0.0, 1.0);
  return pow(c, vec3(1.0 / 2.2));
}
// mat: 0 plain, 1 team, 2 glow, 3 metal, 4 skin, 5 hair, 6 dark team, 7 leaf
vec3 surface(vec3 albedo, float mat, vec3 N, vec3 P, float ao, float sh) {
  vec3 V = normalize(uCam - P);
  float ndl = dot(N, uSun);
  float wrap = mat > 6.5 ? 0.45 : (mat > 3.5 && mat < 4.5 ? 0.22 : 0.06);
  float d = max(0.0, (ndl + wrap) / (1.0 + wrap)) * sh;
  vec3 hemi = mix(uGround, uSky, N.y * 0.5 + 0.5) * ao;
  vec3 c = albedo * (uSunCol * d * mix(0.75, 1.0, ao) + hemi);
  if (mat > 2.5 && mat < 3.5) {
    vec3 H = normalize(V + uSun);
    float s = pow(max(dot(N, H), 0.0), 34.0) * sh;
    vec3 R = reflect(-V, N);
    c = c * 0.66 + albedo * (uSunCol * s * 1.7 + mix(uGround, uSky * 1.35, smoothstep(-0.3, 0.7, R.y)) * 0.42 * ao);
  }
  float rim = pow(1.0 - max(dot(N, V), 0.0), 3.0) * max(0.0, N.y * 0.6 + 0.4);
  c += uSky * rim * 0.16 * ao;
  if (mat > 1.5 && mat < 2.5) c = albedo * 2.1;
  return c;
}
`;
