/** Light and materials shared by every shader. Hundreds of gas lamps cost one texture: they are painted, seen from above, into uLamps. */
import { Vector2, Vector3, Vector4, Matrix4, Color } from '../../vendor/three.js';

export const G = {
  uTime: { value: 0 }, uCam: { value: new Vector3() }, uSunDir: { value: new Vector3(0.4, 0.7, 0.3) }, uSunCol: { value: new Vector3(1, 1, 1) },
  uSkyCol: { value: new Vector3() }, uGroundCol: { value: new Vector3() }, uHorizon: { value: new Vector3() }, uZenith: { value: new Vector3() },
  uFog: { value: new Vector4(0.012, 0.09, 0, 0) }, uNight: { value: 0 }, uWet: { value: 0.5 }, uExposure: { value: 1 },
  uLamps: { value: null }, uLampBox: { value: new Vector4(0, 0, 1, 1) }, uShadow: { value: null }, uShadowM: { value: new Matrix4() }, uShadowOn: { value: 0 }, uShadowPx: { value: 1 / 1024 },
  uDetail: { value: null }, uFlash: { value: new Vector4(0, 0, 0, 0) }, uFlashCol: { value: new Vector3() },
};

export const COMMON = /* glsl */ `
precision highp float; precision highp sampler2DShadow;
uniform float uTime, uNight, uWet, uExposure, uShadowOn, uShadowPx;
uniform vec3 uCam, uSunDir, uSunCol, uSkyCol, uGroundCol, uHorizon, uZenith, uFlashCol;
uniform vec4 uFog, uLampBox, uFlash;
uniform sampler2D uLamps, uDetail;
uniform sampler2DShadow uShadow; uniform mat4 uShadowM;
vec3 toLin(vec3 c) { return c * c * (c * 0.305306 + 0.682171) + c * 0.012523; }
vec3 qrot(vec4 q, vec3 v) { return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
float hash1(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
float hash2(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
`;

/** Lamp texture: rgb = light falling at lamp level, a = height of the lamps nearby / 32. */
export const LIGHT = /* glsl */ `
vec4 lampAt(vec2 p) { vec4 q = textureLod(uLamps, (p - uLampBox.xy) * uLampBox.zw, 0.0); q.rgb *= smoothstep(0.05, 0.6, uNight); return q; }
vec3 lampLight(vec3 P, vec3 N) {
  vec4 l = lampAt(P.xz + N.xz * 0.7);
  float h = l.a * 32.0, dy = P.y - h;
  float fall = dy > 0.0 ? exp(-dy * dy * 0.55) : exp(dy * 0.085);   // light goes down, hardly up: roofs stay dark
  // the way the light comes from: up the slope of the painted map
  vec2 e = vec2(1.1, 0.0);
  float L0 = dot(l.rgb, vec3(0.5));
  vec2 g = vec2(dot(lampAt(P.xz + e.xy).rgb - lampAt(P.xz - e.xy).rgb, vec3(0.5)), dot(lampAt(P.xz + e.yx).rgb - lampAt(P.xz - e.yx).rgb, vec3(0.5)));
  vec3 d = normalize(vec3(g.x, 0.35 * L0 + 0.02, g.y) + vec3(0.0, clamp(-dy * 0.12, -0.2, 0.7) * L0, 0.0));
  return l.rgb * l.rgb * 3.2 * fall * (0.28 + 0.9 * max(dot(N, d), 0.0));
}
float shadowAt(vec3 P, vec3 N) {
  if (uShadowOn < 0.5) return 1.0;
  vec4 q = uShadowM * vec4(P + N * 0.07, 1.0);
  vec3 s = q.xyz * 0.5 + 0.5; s.z -= 0.0009;
  vec2 k = abs(s.xy - 0.5) * 2.0; float edge = smoothstep(0.86, 0.98, max(k.x, k.y));
  if (edge >= 1.0 || s.z > 1.0) return 1.0;
#ifdef LOWQ
  float v = texture(uShadow, s);
#else
  float o = uShadowPx * 0.8; float v = (texture(uShadow, s + vec3(-o, -o * 0.4, 0.0)) + texture(uShadow, s + vec3(o * 0.4, -o, 0.0)) + texture(uShadow, s + vec3(o, o * 0.4, 0.0)) + texture(uShadow, s + vec3(-o * 0.4, o, 0.0))) * 0.25;
#endif
  return mix(v, 1.0, edge);
}
vec3 sky(vec3 d) {
  float h = max(d.y, 0.0); vec3 c = mix(uHorizon, uZenith, 1.0 - exp(-h * 3.2));
  float s = max(dot(d, uSunDir), 0.0); return c + uSunCol * (pow(s, 24.0) * 0.12);
}
vec3 fogged(vec3 c, vec3 P) {
  vec3 v = P - uCam; float d = length(v); vec3 r = v / max(d, 1e-3);
  float low = exp(-max(min(P.y, uCam.y), 0.0) * uFog.y);
  float f = 1.0 - exp(-d * uFog.x * (0.35 + 0.65 * low));
  vec4 mid = lampAt(uCam.xz + v.xz * 0.6);
  vec3 air = mix(uHorizon, uSkyCol * 0.9, 0.25) + mid.rgb * mid.rgb * 0.42 * low;
  return mix(c, air, clamp(f, 0.0, 1.0));
}
vec3 flashLight(vec3 P, vec3 N) { if (uFlash.w <= 0.0) return vec3(0.0); vec3 v = uFlash.xyz - P; float d2 = dot(v, v); return uFlashCol * uFlash.w * (0.3 + 0.7 * max(dot(N, v / sqrt(d2 + 0.01)), 0.0)) / (1.0 + d2 * 0.18); }
`;

/**
 * Materials (the `w` of the position): 0 matte 1 dressed stone 2 brass 3 painted iron 4 window 5 glow 6 cloth 7 skin
 * 8 wood 9 zinc 10 cobbles 11 brick 12 leaves 13 hair 14 copper 15 glass plate 16 enamel 17 paper 18 water
 */
export const SURFACE = /* glsl */ `
vec3 finish(vec3 c, vec3 P) {
  c = fogged(c, P) * uExposure;
  c = (c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14);        // filmic
  c = clamp(c, 0.0, 1.0); float g = dot(c, vec3(0.3, 0.59, 0.11)); c = mix(vec3(g), c, 1.08);
  c = mix(c * vec3(0.94, 1.0, 1.06), c * vec3(1.03, 1.0, 0.94), smoothstep(0.1, 0.7, g));  // cold shadows, warm lights
  return pow(c, vec3(0.4545)) + (hash2(gl_FragCoord.xy) - 0.5) / 255.0;
}
vec4 tile(vec3 P, vec3 N, float k) { vec3 a = abs(N); vec2 u = a.y > 0.6 ? P.xz : a.x > a.z ? P.zy : P.xy; return texture(uDetail, u * k); }
vec3 surface(vec3 base, float mat, vec3 N, vec3 P, float ao, float glow, vec3 L0) {
  int m = int(mat + 0.5); vec3 V = normalize(uCam - P); float rough = 0.75, metal = 0.0, spec = 0.04, wet = uWet * smoothstep(0.2, 0.9, N.y); vec3 c = base;
  if (m == 5) return base * (1.4 + glow);
  vec4 t = tile(L0, N, 0.23); c *= 0.86 + 0.28 * t.r;
  if (m == 1) { vec2 u = abs(N.x) > abs(N.z) ? P.zy : P.xy; if (abs(N.y) < 0.5) { float r = floor(u.y / 0.42); vec2 q = vec2(fract(u.x / 0.95 + 0.5 * mod(r, 2.0)), fract(u.y / 0.42)); float j = smoothstep(0.0, 0.035, q.y) * smoothstep(0.0, 0.016, q.x); c *= 0.80 + 0.20 * j; c *= 0.93 + 0.14 * hash2(vec2(floor(u.x / 0.95 + 0.5 * mod(r, 2.0)), r)); } else { vec2 q = P.xz / vec2(1.3, 0.9); float r = floor(q.y); q.x += 0.5 * mod(r, 2.0); vec2 f = fract(q); float j = smoothstep(0.0, 0.02, f.x) * smoothstep(0.0, 0.03, f.y); c *= (0.74 + 0.26 * j) * (0.9 + 0.16 * hash2(vec2(floor(q.x), r))); } c *= 0.82 + 0.3 * t.g; }
  if (m == 18) { vec2 w = P.xz; float a = uTime * 0.045; vec3 n1 = texture(uDetail, w * 0.16 + vec2(a, a * 0.6)).rgb - 0.5, n2 = texture(uDetail, w * 0.37 - vec2(a * 0.8, -a * 0.5)).rgb - 0.5; N = normalize(vec3((n1.x + n2.y) * 0.11, 1.0, (n1.y + n2.x) * 0.11)); rough = 0.03; spec = 0.05; c = base * (0.7 + 0.5 * n1.z); wet = 0.0; }
  else if (m == 11) { vec2 u = abs(N.x) > abs(N.z) ? P.zy : P.xy; if (abs(N.y) < 0.6) { float r = floor(u.y / 0.115); vec2 q = vec2(fract(u.x / 0.26 + 0.5 * mod(r, 2.0)), fract(u.y / 0.115)); float far = smoothstep(26.0, 9.0, distance(P, uCam)); float j = smoothstep(0.0, 0.13, q.y) * smoothstep(0.0, 0.06, q.x); c *= mix(0.92, 0.72 + 0.28 * j, far); c *= 1.0 + (hash2(vec2(floor(u.x / 0.26 + 0.5 * mod(r, 2.0)), r)) - 0.5) * 0.34 * far; } }
  else if (m == 2) { metal = 1.0; rough = 0.30 + 0.25 * t.g; c *= 0.8 + 0.35 * t.b; }
  else if (m == 14) { metal = 1.0; rough = 0.42; c = mix(c, vec3(0.16, 0.36, 0.30), smoothstep(0.56, 0.75, t.g) * 0.65); }
  else if (m == 3) { rough = 0.45 + 0.25 * t.g; spec = 0.05; c = mix(c, vec3(0.16, 0.075, 0.04), smoothstep(0.62, 0.82, t.b) * 0.5); }
  else if (m == 9) { metal = 0.55; rough = 0.5 + 0.2 * t.g; vec2 u = abs(N.y) > 0.6 ? P.xz : vec2(abs(N.x) > abs(N.z) ? P.z : P.x, P.y); c *= 0.8 + 0.3 * t.b; if (N.y > 0.6) { vec2 f = fract(P.xz / vec2(0.62, 2.4)); c *= 1.0 - 0.35 * step(f.x, 0.06) - 0.15 * step(f.y, 0.012); } }
  else if (m == 8) { rough = 0.7; c *= 0.82 + 0.36 * texture(uDetail, vec2(L0.x + L0.z, L0.y * 0.12) * 0.7).b; }
  else if (m == 6) { rough = 0.95; spec = 0.02; c *= 0.93 + 0.14 * texture(uDetail, (L0.xy + L0.zz) * 1.7).b; }
  else if (m == 7) { rough = 0.55; spec = 0.03; }
  else if (m == 13) { rough = 0.4; spec = 0.05; }
  else if (m == 12) { rough = 0.8; if (N.y > 0.98) { float g1 = texture(uDetail, P.xz * 0.31).b, g2 = texture(uDetail, P.xz * 0.05).r; c = mix(c * (0.55 + 0.9 * g1), vec3(0.085, 0.058, 0.034) * (0.7 + 0.6 * g1), smoothstep(0.52, 0.7, g2)); wet *= 0.3; } }
  else if (m == 4 || m == 15) { rough = 0.06; spec = 0.09; }
  else if (m == 16) { rough = 0.18; spec = 0.06; }
  if (m == 10) { // cobbles, laid in courses, with puddles where the noise is low
    float d = distance(P, uCam), far = smoothstep(24.0, 7.0, d); vec2 u = P.xz * vec2(5.2, 3.6); float r = floor(u.y); u.x += 0.5 * mod(r, 2.0); vec2 id = vec2(floor(u.x), r), q = fract(u) - 0.5; vec2 qa = abs(q) * vec2(1.0, 1.0); float e = pow(pow(qa.x * 2.0, 5.0) + pow(qa.y * 2.0, 5.0), 0.2); float dome = smoothstep(1.02, 0.66, e);
    float hs = hash2(id); c *= mix(0.88, 0.42 + 0.60 * dome, far) * (0.80 + 0.40 * mix(0.5, hs, far));
    float pud = smoothstep(0.52, 0.40, texture(uDetail, P.xz * 0.021).r + 0.10 * (1.0 - uWet) + (0.5 - uWet) * 0.35); wet = max(uWet * 0.55, pud * smoothstep(0.15, 0.4, uWet));
    vec3 nb = normalize(vec3((q.x * 0.34 + (hs - 0.5) * 0.12) * far, 1.0, (q.y * 0.34 + (fract(hs * 7.0) - 0.5) * 0.12) * far)); N = normalize(mix(nb, vec3(0.0, 1.0, 0.0), pud * 0.95)); rough = mix(0.7, 0.05, pud); spec = mix(0.03, 0.05, pud); c *= mix(1.0, 0.45, wet);
  }
  float sh = uSunDir.y > -0.05 ? shadowAt(P, N) : 1.0; float nl = max(dot(N, uSunDir), 0.0);
  vec3 amb = mix(uGroundCol, uSkyCol, N.y * 0.5 + 0.5) * ao; vec3 lamp = lampLight(P, N) * mix(ao, 1.0, 0.45); vec3 fl = flashLight(P, N);
  vec3 dif = c * (1.0 - metal) * (uSunCol * nl * sh + amb + lamp + fl);
  if (m == 7) dif += c * vec3(0.25, 0.08, 0.04) * (uSunCol * sh + lamp) * 0.35;
  if (m == 12) dif += c * vec3(0.5, 0.6, 0.15) * uSunCol * sh * max(dot(-N, uSunDir), 0.0) * 0.6;
  // reflections: the sky, the sun, and the lamps found where the mirrored ray crosses their height
  vec3 R = reflect(-V, N); float fr = pow(1.0 - max(dot(N, V), 0.0), 5.0); if (m != 10) { rough = mix(rough, rough * 0.45, wet); spec = mix(spec, 0.05, wet); }
  vec3 F = mix(vec3(spec), c, metal); F += (1.0 - F) * fr * (1.0 - rough) ; vec3 env = mix(sky(normalize(R + vec3(0.0, 0.08, 0.0))), amb * 1.3, rough);
  float up = R.y > 0.02 ? (lampAt(P.xz).a * 32.0 - P.y) / R.y : 0.0; vec3 lr = vec3(0.0);
  if (up > 0.0 && up < 60.0) { vec4 q = lampAt(P.xz + R.xz * up); lr = pow(q.rgb, vec3(5.0)) * 7.0 / (1.0 + up * 0.03); }
  float hs = pow(max(dot(normalize(V + uSunDir), N), 0.0), mix(90.0, 8.0, rough)) * mix(3.2, 0.25, rough);
  vec3 sp = F * (env * mix(ao, 1.0, 0.3) + lr * (1.0 - rough * 0.8) + uSunCol * hs * sh + (lamp + fl) * (metal * 0.85 + 0.12));
  return dif + sp + c * glow * 0.6;
}
`;
export { Vector2, Vector3, Vector4, Color };
