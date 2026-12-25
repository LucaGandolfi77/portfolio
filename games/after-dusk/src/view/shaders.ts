/** One shader draws the whole world: baked lamp groups, one torch with real shadows, fog that glows around lamps. */
const COMMON = /* glsl */ `
precision highp float; precision highp int; precision highp sampler2DArray;
#define LAMPS 4
uniform vec3 uEye; uniform vec3 uFogC; uniform float uFog; uniform float uTime; uniform float uRain; uniform vec3 uAmb;
uniform vec4 uLp[LAMPS]; uniform vec3 uLc[LAMPS];
uniform vec3 uTp; uniform vec3 uTd; uniform vec3 uTc; uniform mat4 uTm; uniform float uTorch; uniform float uFlash;
float hash(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
float cookie(float c) { float r = acos(clamp(c, -1., 1.)); return smoothstep(.46, .30, r) * (.55 + .45 * smoothstep(.30, .10, r)) + .05 * smoothstep(.75, .3, r); }
/* light scattered towards the eye by the air around each lamp, along the ray to d */
vec3 glow(vec3 ro, vec3 rd, float d) {
  vec3 s = vec3(0.);
  for (int i = 0; i < LAMPS; i++) { vec3 q = ro - uLp[i].xyz; float b = dot(rd, q), c = dot(q, q) + .12; float k = 1. / sqrt(max(c - b * b, .05)); float a = k * (atan((d + b) * k) - atan(b * k)); s += uLc[i] * a * uLp[i].w; }
  /* sodium goes grey in thick air, or the whole street turns pink */
  return mix(s, vec3(dot(s, vec3(.3, .59, .11))), .34) * uFog;
}
vec3 fogged(vec3 col, vec3 wp) {
  vec3 v = wp - uEye; float d = length(v); vec3 rd = v / max(d, 1e-3); float n = noise(wp * .22 + vec3(uTime * .05, 0., uTime * .03));
  float f = 1. - exp(-d * uFog * (.75 + .5 * n)); vec3 c = mix(col, uFogC * (1. + 3. * uFlash), f) + glow(uEye, rd, d);
  float cone = cookie(dot(rd, uTd)); c += uTc * uTorch * cone * uFog * 1.3 * (1. - exp(-d * .35)) * (.6 + .8 * noise(uEye * .6 + rd * 3. + vec3(uTime * .12)));
  return c;
}`;

export const VERT = /* glsl */ `
precision highp float; precision highp int;
uniform vec3 uLo; uniform vec3 uExt;
attribute vec4 at; 
#ifdef LIT
attribute vec2 lmuv; varying vec2 vL;
#endif
#ifdef VLIT
attribute vec4 lmv; varying vec4 vV;
#endif
varying vec3 vW; varying vec3 vN; varying vec2 vU; varying vec3 vT; flat varying int vK;
#ifdef SKIN
#include <skinning_pars_vertex>
#endif
uniform float uTime; uniform float uWarp;
void main() {
  vec3 p = uLo + position * uExt; vec3 n = normal;
  #ifdef SKIN
  mat4 bx = getBoneMatrix(skinIndex.x), by = getBoneMatrix(skinIndex.y); mat4 sk = bindMatrixInverse * (bx * skinWeight.x + by * skinWeight.y); p = (sk * vec4(p, 1.)).xyz; n = mat3(sk) * n;
  p += n * sin(p.y * 21. + uTime * 3.1) * cos(p.x * 17. - uTime * 2.3) * uWarp;
  #endif
  vec4 w = modelMatrix * vec4(p, 1.); vW = w.xyz; vN = normalize(mat3(modelMatrix) * n); vU = uv * 64.; 
  vT = at.rgb * 1.59375; vK = int(at.a * 255. + .5);
  #ifdef LIT
  vL = lmuv;
  #endif
  #ifdef VLIT
  vV = lmv;
  if ((vK & 31) == 18) { w.x += sin(uTime * 1.3 + w.x * .7 + w.z) * .012; vW = w.xyz; }
  #endif
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

export const FRAG = /* glsl */ `
${COMMON}
uniform sampler2DArray uAlb; uniform sampler2DArray uNrm; uniform highp sampler2D uShadow; uniform float uShadowOn; uniform float uTexel;
varying vec3 vW; varying vec3 vN; varying vec2 vU; varying vec3 vT; flat varying int vK;
uniform vec4 uLs; uniform vec3 uG[3]; uniform vec3 uE[3];
#ifdef LIT
uniform sampler2D uLm; varying vec2 vL;
#endif
#ifdef VLIT
varying vec4 vV;
#endif
uniform float uGhost; uniform vec3 uTintAll; uniform float uSelf;
float shadow(vec3 wp, float ndl) {
  if (uShadowOn < .5) return 1.; vec4 c = uTm * vec4(wp, 1.); vec3 p = c.xyz / c.w * .5 + .5; if (p.x < 0. || p.x > 1. || p.y < 0. || p.y > 1.) return 1.; float z = p.z - .0006 - .0012 * (1. - ndl); float s = 0.; float a = hash(vec3(gl_FragCoord.xy, 1.)) * 6.28; mat2 r = mat2(cos(a), sin(a), -sin(a), cos(a));
  s += step(z, texture2D(uShadow, p.xy + r * vec2(.9, .3) * uTexel * 1.6).r); s += step(z, texture2D(uShadow, p.xy + r * vec2(-.4, .9) * uTexel * 1.6).r); s += step(z, texture2D(uShadow, p.xy + r * vec2(-.8, -.5) * uTexel * 1.6).r); s += step(z, texture2D(uShadow, p.xy + r * vec2(.5, -.8) * uTexel * 1.6).r); return s * .25;
}
void main() {
  int layer = vK & 31, em = vK >> 5; vec3 uvw = vec3(vU, float(layer));
  vec4 t = texture(uAlb, uvw); vec3 alb = t.rgb * t.rgb * vT * uTintAll; float h = t.a; vec3 V = normalize(uEye - vW); vec3 N = normalize(vN);
  /* tangent frame from derivatives, so no tangents are stored */
  vec3 dp1 = dFdx(vW), dp2 = dFdy(vW); vec2 du1 = dFdx(vU), du2 = dFdy(vU); vec3 a2 = cross(dp2, N), a1 = cross(N, dp1); vec3 T = a2 * du1.x + a1 * du2.x, B = a2 * du1.y + a1 * du2.y; float im = inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-12)); vec2 q = texture(uNrm, uvw).rg * 2. - 1.;
  bool ground = layer == 12 || layer == 13; float up = clamp(N.y, 0., 1.); float wet = ground ? uRain * up : 0.; float pud = wet * smoothstep(.34, .10, h); q *= 1. - pud;
  if (pud > .01 && uRain > .9) { vec2 rp = vW.xz * 11.; q += pud * .045 * exp(-length(vW - uEye) * .12) * vec2(sin(rp.x * 3. + uTime * 9. + noise(vec3(rp, uTime * 3.)) * 9.), cos(rp.y * 3. - uTime * 8. + noise(vec3(rp.yx, uTime * 3.)) * 9.)); }
  vec3 n = normalize(T * im * q.x + B * im * q.y + N * 1.1); 
  float rough = layer == 7 || layer == 8 || layer == 6 ? .32 : layer == 11 ? .42 : layer == 4 || layer == 5 ? .5 : layer == 20 ? .45 : .85; rough = mix(rough, .30, wet * .7); rough = mix(rough, .06, pud); alb *= 1. - wet * .35;
  vec3 L = vec3(0.);
  #ifdef LIT
  vec4 lm; vec2 o = clamp(vL, .002, .998) * .5; lm.x = texture2D(uLm, o).r; lm.y = texture2D(uLm, o + vec2(.5, 0.)).r; lm.z = texture2D(uLm, o + vec2(0., .5)).r; lm.w = texture2D(uLm, o + .5).r; lm *= lm; lm *= uLs; L = uG[0] * lm.x + uG[1] * lm.y + uG[2] * lm.z + uAmb * (lm.w + .075 + .045 * n.y); L *= .72 + .5 * h; L *= .8 + .4 * dot(n, N) * dot(n, N) - .2 * abs(q.x + q.y);
  #endif
  #ifdef VLIT
  vec4 lm = vV * vV * uLs; L = uG[0] * lm.x + uG[1] * lm.y + uG[2] * lm.z + uAmb * lm.w; L *= .6 + .7 * h;
  #endif
  #ifdef DYN
  L = uAmb * (.35 + .3 * n.y); for (int i = 0; i < LAMPS; i++) { vec3 d = uLp[i].xyz - vW; float r2 = dot(d, d) + .15; L += uLc[i] * uSelf * max(0., dot(n, d) / sqrt(r2) * .75 + .25) / r2; }
  #endif
  L += uFlash * uAmb * (3. + 6. * up);
  vec3 col = alb * L;
  /* streaks of the lamps on wet ground and shiny things */
  if (rough < .6) { vec3 R = reflect(-V, n); float F = .035 + .5 * pow(1. - max(dot(n, V), 0.), 5.) ; float sh = 1. / (rough * rough + .02);
    for (int i = 0; i < LAMPS; i++) { vec3 d = uLp[i].xyz - vW; float dl = length(d); vec3 dn = d / dl; dn.y = mix(dn.y, R.y, wet * .55); dn = normalize(dn); float s = pow(max(dot(R, dn), 0.), 4. + sh * 2.4); float lit = 1.;
      #ifdef LIT
      lit = clamp(dot(L, vec3(.33)) * 9., 0., 1.); if (ground) lit = 1.;
      #endif
      col += uLc[i] * s * F * sh * .035 * lit / (1. + dl * .12) * (ground ? 1. : .35); }
    if (pud > .01) col += pud * F * uFogC * 1.6; }
  /* the torch */
  if (uTorch > .001) { vec3 d = vW - uTp; float dl = length(d); vec3 dn = d / dl; float k = cookie(dot(dn, uTd)); if (k > .001) { float nl = max(dot(n, -dn), 0.) * .85 + .15 * max(dot(N, -dn), 0.); float s = shadow(vW, nl); float at_ = 1. / (1. + dl * dl * .16); vec3 H = normalize(V - dn); float sp = pow(max(dot(n, H), 0.), 6. + 60. * (1. - rough)) * (1. - rough) * .5; 
      #ifdef VLIT
      nl = nl * .7 + .25;
      #endif
      col += uTc * uTorch * k * s * at_ * (alb * nl * 2.4 + sp * nl); } }
  if (em > 0 && em < 4) col = vT * uE[em - 1]; else if (em == 4) col = vT * uSelf;
  #ifdef SHADE
  /* the unanswered: a hole in the light, a thin edge where the fog shows through, a surface that never settles */
  float rim = pow(1. - max(dot(N, V), 0.), 1.7) * .6; float gr = noise(vec3(vW.x * 34., vW.y * 12. - uTime * 1.6, vW.z * 34.)); float ds = distance(uEye, vW);
  if (gr * .8 + rim * .55 > .06 + uGhost * 1.22) discard; col = vec3(.0010, .0011, .0014) + .4 * rim * (uFogC * 1.1 + glow(uEye, -V, ds + 3.) * .5) * (.4 + gr) + uTc * uTorch * cookie(dot(normalize(vW - uTp), uTd)) * rim * .05 / (1. + ds * ds * .1);
  #endif
  #ifdef SHADE
  gl_FragColor = vec4(mix(col, fogged(col, vW), .26), 1.);
  #else
  gl_FragColor = vec4(fogged(col, vW), 1.);
  #endif
}`;

export const SKY_FRAG = /* glsl */ `
${COMMON}
varying vec3 vW; uniform float uOut;
void main() { vec3 rd = normalize(vW - uEye); float n = noise(rd * vec3(3., 7., 3.) + vec3(uTime * .012, 0., 0.)) * .6 + noise(rd * vec3(9., 19., 9.) + vec3(uTime * .02, 0., 0.)) * .4; float y = clamp(rd.y, 0., 1.); vec3 c = uFogC * (1.05 - .55 * y) * (.7 + .7 * n);
  c += vec3(.30, .34, .40) * .10 * pow(max(dot(rd, normalize(vec3(-.5, .62, -.6))), 0.), 24.) * n; c *= 1. + 6. * uFlash; vec3 g = glow(uEye, rd, 60.) ; gl_FragColor = vec4(c * uOut + g + uTc * uTorch * cookie(dot(rd, uTd)) * uFog * .8, 1.); }`;

export const DEPTH_FRAG = `precision highp float; void main() { gl_FragColor = vec4(1.); }`;

export const QUAD = `varying vec2 vUv; void main() { vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }`;
export const BRIGHT = `precision highp float; varying vec2 vUv; uniform sampler2D tA; uniform vec2 uPx; uniform float uExp; void main() { vec3 c = vec3(0.); for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) c += min(texture2D(tA, vUv + vec2(float(x), float(y)) * uPx * 1.4).rgb, vec3(6.)); c /= 9.; c *= uExp; float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(.45, 1.5, l), 1.); }`;
export const BLUR = `precision highp float; varying vec2 vUv; uniform sampler2D tA; uniform vec2 uDir; void main() { vec3 c = texture2D(tA, vUv).rgb * .227; c += (texture2D(tA, vUv + uDir * 1.385).rgb + texture2D(tA, vUv - uDir * 1.385).rgb) * .316; c += (texture2D(tA, vUv + uDir * 3.23).rgb + texture2D(tA, vUv - uDir * 3.23).rgb) * .0702; gl_FragColor = vec4(c, 1.); }`;
export const FINAL = /* glsl */ `
precision highp float; varying vec2 vUv; uniform sampler2D tA, tB, tC; uniform float uExp, uTime, uPanic, uGrain, uWarp, uLids, uFade, uGamma, uAspect, uNear, uSat; uniform vec3 uFadeC;
float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
vec3 aces(vec3 x) { return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
void main() {
  vec2 c = vUv - .5; c.x *= min(uAspect, 1.); float r2 = dot(c, c); float beat = .5 + .5 * sin(uTime * (4.5 + uPanic * 4.)); vec2 uv = vUv;
  /* the picture breathes with her: a slow swim, never a flash */
  uv += (vUv - .5) * r2 * (-.10 * uPanic * (.7 + .3 * beat)) * uWarp; uv += vec2(sin(vUv.y * 7. + uTime * 1.1), cos(vUv.x * 6. + uTime * .9)) * .0035 * uPanic * uPanic * uWarp;
  float ca = (.0006 + .0045 * uPanic * uPanic + .004 * uNear) * r2 * 4. * uWarp; vec2 dir = (vUv - .5); vec3 col = vec3(texture2D(tA, uv + dir * ca).r, texture2D(tA, uv).g, texture2D(tA, uv - dir * ca).b) * uExp;
  col += texture2D(tB, uv).rgb * .55 + texture2D(tC, uv).rgb * .7; float v = 1. - smoothstep(.10, .62 - .22 * uPanic, r2 * 1.55) * (.62 + .3 * uPanic); col *= v;
  col = aces(col * .86); float l = dot(col, vec3(.3, .59, .11)); col = mix(vec3(l), col, uSat - .35 * uPanic); 
  col = pow(max(col, 0.), vec3(1. / (2.2 * uGamma))); float g = h(floor(gl_FragCoord.xy / 1.5) + fract(uTime * 13.) * 61.) - .5; col += g * uGrain * (.055 + .05 * uPanic) * (1.1 - l);
  float lid = smoothstep(uLids * .62, uLids * .62 - .12, abs(vUv.y - .5) + .02 * cos((vUv.x - .5) * 5.)); col *= mix(lid, 1., step(.995, uLids)); col = mix(col, uFadeC, uFade); gl_FragColor = vec4(col, 1.);
}`;
export const RAIN_VERT = `precision highp float; attribute vec3 off; uniform vec3 uEye; uniform float uTime, uRain; varying float vA; varying vec3 vW; void main() { vec3 b = vec3(16., 9., 16.); vec3 p = off * b; p.y -= uTime * (11. + off.x * 3.); p.x += uTime * .8; vec3 o = uEye - b * .5; p = mod(p - o, b) + o; float d = distance(p.xz, uEye.xz); p.y += position.y * .42; vec3 r = normalize(cross(vec3(0., 1., 0.), uEye - p)); p += r * position.x * .0045 * (1. + d * .12); vA = (.5 - abs(position.y - .5) * .8) * smoothstep(.5, 1.6, d) * uRain; vW = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`;
export const RAIN_FRAG = `${COMMON} varying float vA; varying vec3 vW; void main() { vec3 L = uFogC * 1.4; for (int i = 0; i < LAMPS; i++) { vec3 d = uLp[i].xyz - vW; L += uLc[i] * .55 / (dot(d, d) + .8); } vec3 d = vW - uTp; float dl = length(d); L += uTc * uTorch * cookie(dot(d / dl, uTd)) * .5 / (1. + dl * dl * .2); gl_FragColor = vec4(L * vA * .55, 1.); }`;
export const DUST_VERT = `precision highp float; attribute vec3 off; uniform vec3 uEye; uniform float uTime; varying vec3 vW; varying float vA; void main() { vec3 b = vec3(6., 3., 6.); vec3 p = off * b + vec3(sin(uTime * .13 + off.y * 40.), sin(uTime * .1 + off.x * 50.) - uTime * .02, cos(uTime * .11 + off.x * 30.)) * .35; vec3 o = uEye - b * .5; p = mod(p - o, b) + o; vW = p; vec4 q = viewMatrix * vec4(p, 1.); vA = smoothstep(.25, .9, -q.z) * smoothstep(3.2, 1.6, -q.z); gl_Position = projectionMatrix * q; gl_PointSize = 5.5 / max(.5, -q.z); }`;
export const DUST_FRAG = `${COMMON} varying vec3 vW; varying float vA; void main() { vec2 p = gl_PointCoord - .5; float a = smoothstep(.5, .1, length(p)); vec3 L = uFogC * .3; for (int i = 0; i < LAMPS; i++) { vec3 d = uLp[i].xyz - vW; L += uLc[i] * .10 / (dot(d, d) + .4); } vec3 d = vW - uTp; float dl = length(d); L += uTc * uTorch * cookie(dot(d / dl, uTd)) * .5 / (1. + dl * dl * .3); gl_FragColor = vec4(L * a * vA * .5, 1.); }`;
export const GLASS_FRAG = `${COMMON} varying vec3 vW; varying vec2 vU; uniform float uDrops; void main() { vec2 u = vU * 5.; vec3 rd = normalize(vW - uEye); float w = 0.; for (int i = 0; i < 3; i++) { vec2 g = u * (1.3 + float(i) * .9) + vec2(float(i) * 7.3, 0.); float c = floor(g.x); float sp = .25 + hash(vec3(c, 3., float(i))) * .5; g.y += uTime * sp * .8 + hash(vec3(c, 1., float(i))) * 9.; vec2 f = fract(g) - .5; float r = hash(vec3(floor(g), float(i))); if (r > .45) { f.x += (r - .7) * .5; float d = length(f * vec2(1., .55)); w += smoothstep(.16, .02, d) + .35 * smoothstep(.05, .0, abs(f.x)) * smoothstep(0., .5, f.y) ; } } w *= uDrops; vec3 L = uFogC * .5; vec3 g = glow(uEye, rd, 14.); vec3 R = vec3(0.); vec3 d = vW - uTp; float dl = length(d); R += uTc * uTorch * cookie(dot(d / dl, uTd)) * .02; gl_FragColor = vec4(L * .25 + (L * 2.5 + g * 1.4 + uFlash * uAmb * 2.) * w * .35 + R, .30 + .25 * min(w, 1.)); }`;
export const GLASS_VERT = `varying vec3 vW; varying vec2 vU; void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vU = uv * vec2(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz)); gl_Position = projectionMatrix * viewMatrix * w; }`;
/** the Spill: a stain that reaches with fingers across floor and wall */
export const STAIN_FRAG = `${COMMON} varying vec3 vW; varying vec2 vU; uniform vec2 uDir; uniform float uAlpha; uniform float uSeed; void main() { vec2 p = vU - .5; float a = atan(p.y, p.x), r = length(p) * 2.; float along = dot(normalize(p + 1e-4), uDir); float n = noise(vec3(p * 9., uTime * .7 + uSeed)); float fing = pow(max(0., along), 3.) * (.5 + .5 * sin(a * 13. + sin(uTime * 2.1) * 1.4 + n * 5.)); float e = .40 + .16 * n + fing * .5 + .05 * sin(a * 5. + uTime * 1.7); float m = smoothstep(e, e - .16, r); if (m < .01) discard; float rim = smoothstep(e - .2, e, r) * m; vec3 c = rim * (uFogC * .6 + glow(uEye, normalize(vW - uEye), 6.) * .06); gl_FragColor = vec4(c, m * uAlpha); }`;
