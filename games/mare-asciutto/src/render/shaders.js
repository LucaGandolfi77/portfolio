/** All the light of the game: one sun, one sky, bounce from the sand, haze by distance. No library materials. */
import * as T from '../../vendor/three.js';
import { sunDir } from '../data/lights.js';
const v = (value) => ({ value });
export const G = { uSun: v(new T.Vector3(0, 1, 0)), uSunC: v(new T.Vector3(3, 3, 3)), uTop: v(new T.Vector3()), uLow: v(new T.Vector3()), uGlow: v(new T.Vector3()), uAmb: v(new T.Vector3()), uBounce: v(new T.Vector3()), uFog: v(.0006), uStorm: v(0), uStormC: v(new T.Vector3(.6, .4, .2)), uTime: v(0), uWind: v(new T.Vector2()), uShadow: v(null), uShM: v(new T.Matrix4()), uShOn: v(0), uShPx: v(.1), uBake: v(null), uSky: v(null), uRect: v(new T.Vector4(-704, -1250, 1408, 1)), uNoise: v(null), uWear: v(null), uSand: v(null), uSalt: v(null), uStars: v(0), uLamps: v(Array.from({ length: 8 }, () => new T.Vector4())), uLampN: v(0) };
export function setLight(L) { G.uSun.value.set(...sunDir(L)); G.uSunC.value.set(...L.sun); G.uTop.value.set(...L.top); G.uLow.value.set(...L.low); G.uGlow.value.set(...L.glow); G.uAmb.value.set(...L.amb); G.uBounce.value.set(...L.bounce); G.uFog.value = L.fog; G.uStars.value = L.stars || 0; G.uStormC.value.set(...(L.storm || [.6, .4, .22])); }
export const COMMON = `
precision highp float; precision highp sampler2DShadow;
uniform vec3 uSun, uSunC, uTop, uLow, uGlow, uAmb, uBounce, uStormC; uniform float uFog, uStorm, uTime, uShOn, uShPx, uStars; uniform vec2 uWind; uniform sampler2DShadow uShadow; uniform mat4 uShM; uniform sampler2D uBake, uSky, uNoise; uniform vec4 uRect; uniform vec4 uLamps[8]; uniform float uLampN;
vec3 skyCol(vec3 d) { float h = max(d.y, 0.), s = max(dot(d, uSun), 0.), lowk = exp(-h * 5.); vec3 c = mix(uTop, uLow, lowk * .92 + .04); c += uGlow * (pow(s, 5.) * .16 * lowk + pow(s, 40.) * .22 + pow(s, 400.) * .6); return c; }
vec3 haze(vec3 c, vec3 p) { vec3 r = p - cameraPosition; float d = length(r); vec3 w = r / d; float hh = exp(-max(p.y, 0.) * .012), f = 1. - exp(-d * uFog * (.35 + .65 * hh)); vec3 a = skyCol(normalize(vec3(w.x, max(w.y, .015), w.z))); c = mix(c, a * .92, f);
  if (uStorm > .001) { float n = texture2D(uNoise, p.xz * .0045 - uWind * uTime * .004 + p.y * .01).r * .6 + texture2D(uNoise, p.xz * .013 - uWind * uTime * .011).g * .4; float q = 1. - exp(-d * uStorm * .0072 * (.35 + 1.5 * n)); c = mix(c, uStormC * (.72 + .5 * n), q); } return c; }
float shade(vec3 p, vec3 n) { if (uShOn < .5) return 1.; vec4 q = uShM * vec4(p + n * uShPx * 1.6, 1.); vec3 s = q.xyz * .5 + .5; vec2 e = abs(s.xy - .5); float edge = max(e.x, e.y); if (edge > .495 || s.z > 1.) return 1.; float t = 1. / float(textureSize(uShadow, 0).x), z = s.z - .00012 - uShPx * .0022; float a = texture(uShadow, vec3(s.xy + vec2(-t, -t) * .6, z)) + texture(uShadow, vec3(s.xy + vec2(t, -t) * .6, z)) + texture(uShadow, vec3(s.xy + vec2(-t, t) * .6, z)) + texture(uShadow, vec3(s.xy + vec2(t, t) * .6, z)); return mix(a * .25, 1., smoothstep(.42, .495, edge)); }
vec2 baked(vec3 p) { vec2 u = (p.xz - uRect.xy) / uRect.z; if (u.x < 0. || u.y < 0. || u.x > 1. || u.y > 1.) return vec2(1.); return vec2(texture2D(uBake, u).r, texture2D(uSky, u).r); }
vec3 lamps(vec3 p, vec3 n) { vec3 c = vec3(0.); for (int i = 0; i < 8; i++) { if (float(i) >= uLampN) break; vec3 d = uLamps[i].xyz - p; float l2 = dot(d, d); c += vec3(1., .62, .28) * uLamps[i].w * (.35 + .65 * max(dot(n, d) / sqrt(l2 + .01), 0.)) / (1. + l2 * .055); } return c; }
`;
export const POST = `gl_FragColor = vec4(max(c, 0.), 1.);`;
export const mat = (o) => new T.ShaderMaterial({ ...o, uniforms: { ...G, ...(o.uniforms || {}) } });
/* ---- everything built: vehicles, props, people */
const VERT = (skin, parts) => `
attribute vec3 color; attribute float kind;
#ifdef TEX
attribute vec2 uv1; varying vec2 vA;
#endif
${parts ? 'attribute float part; uniform mat4 uP[16];' : ''} varying vec3 vC, vN, vP, vO; varying float vK; uniform float uCrust; uniform sampler2D uNoise;
#include <skinning_pars_vertex>
void main() { vC = color; vK = kind;
#ifdef TEX
vA = uv1;
#endif
 vec3 transformed = position, objectNormal = normal; vO = position;
${skin ? '#include <skinbase_vertex>\n#include <skinnormal_vertex>\n#include <skinning_vertex>' : ''}
${parts ? 'mat4 M = uP[int(part + .5)]; transformed = (M * vec4(transformed, 1.)).xyz; objectNormal = mat3(M) * objectNormal;' : ''}
vec3 nn = normalize(objectNormal); if (uCrust > .001) { float q = texture2D(uNoise, position.xy * 1.9 + position.z).r; transformed += nn * uCrust * (.022 + .13 * max(0., q - .38)); }
${'#ifdef USE_INSTANCING\n#ifdef USE_INSTANCING_COLOR\nvC *= instanceColor;\n#endif\nvec4 w = modelMatrix * instanceMatrix * vec4(transformed, 1.); vN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * nn);\n#else\nvec4 w = modelMatrix * vec4(transformed, 1.); vN = normalize(mat3(modelMatrix) * nn);\n#endif'}
vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const FRAG = `${COMMON}
varying vec3 vC, vN, vP, vO; varying float vK;
#ifdef TEX
varying vec2 vA; uniform sampler2D uSkinC, uSkinN;
#endif
uniform sampler2D uWear; uniform float uCrust, uBurn, uDirt, uLit, uFlash, uMark; uniform vec3 uTint;
void main() { int k = int(vK + .5); vec3 n = normalize(vN), V = normalize(cameraPosition - vP); if (dot(n, V) < -.2) n = -n; vec3 a = vC * uTint; float rough = .85, metal = 0., spec = .04, dirt = 0.;
#ifdef TEX
vec3 baked_ = vec3(0.); bool tex = vA.x >= 0.;
vec2 Ax = dFdx(vA), Ay = dFdy(vA); vec3 Px = dFdx(vP), Py = dFdy(vP); vec4 tc = textureGrad(uSkinC, vA, Ax, Ay), tn = textureGrad(uSkinN, vA, Ax, Ay);
if (tex) { a = tc.rgb * vC * uTint; vec3 g1 = cross(Py, n), g2 = cross(n, Px), Tt = g1 * Ax.x + g2 * Ay.x, Bt = g1 * Ax.y + g2 * Ay.y; float q = inversesqrt(max(max(dot(Tt, Tt), dot(Bt, Bt)), 1e-20)); vec2 m = tn.rg * 2. - 1.; n = normalize(Tt * q * m.x - Bt * q * m.y + n * sqrt(max(1. - dot(m, m), .05))); }
#endif

  if (k == 1) { rough = .34; metal = .9; dirt = .5; } else if (k == 3) { rough = .46; metal = .75; dirt = .5; } else if (k == 6) { rough = .40; metal = .85; dirt = .7; } else if (k == 12) { rough = .50; dirt = 1.; } else if (k == 13) { rough = .08; spec = .10; } else if (k == 5) { rough = .58; } else if (k == 7) { rough = .6; } else if (k == 8) { rough = .55; } else if (k == 9) { rough = .8; dirt = .45; } else if (k == 10) { rough = .2; } else if (k == 11) { rough = .3; } else if (k == 15) { dirt = .5; }
  vec3 w = abs(n); vec2 uvs = vec2(w.x > w.z ? vO.z : vO.x, vO.y); vec3 g = mix(texture2D(uWear, uvs * .21).rgb, texture2D(uWear, vO.xz * .19).rgb, smoothstep(.55, .85, w.y)); dirt *= uDirt; float wall = 1. - w.y;
#ifdef TEX
if (tex) { dirt = 0.; rough = tn.b; metal *= 1. - smoothstep(.62, .85, rough); }
#endif

  if (k == 12) { float r = smoothstep(.62, .95, g.r + g.b * .25) * .62 * dirt; a = mix(a, vec3(.23, .085, .035) * (.6 + g.b), r); rough = mix(rough, .9, r); } a *= 1. - dirt * (.26 * g.g * wall + .22 * (1. - g.b)); if (metal > 0.) { a = mix(a, a * vec3(.55, .62, .52), g.r * dirt * .6); rough += g.r * .22 * dirt; }
  float sandy = smoothstep(.55, 1., n.y) * (.18 + .3 * g.b) * uDirt; a = mix(a, vec3(.55, .37, .22), sandy * (k == 13 || k == 4 ? 0. : 1.)); metal *= 1. - sandy;
  if (uBurn > 0.) { float b = clamp(uBurn * 1.5 - g.r * .5, 0., 1.); a = mix(a, vec3(.028, .024, .022) * (.6 + g.b), b); metal *= 1. - b; rough = mix(rough, .95, b); }
  float cr = 0.; if (uCrust > 0.) { cr = clamp(uCrust * 1.7 - .35 + texture2D(uNoise, vO.xy * 2.2 + vO.z).g * .5, 0., 1.); a = mix(a, vec3(.86, .83, .77) * (.82 + .3 * texture2D(uNoise, vO.xz * 5. + vO.y * 3.).b), cr); metal *= 1. - cr; rough = mix(rough, .62, cr); }
  float nl = max(dot(n, uSun), 0.), sh = nl > 0. ? shade(vP, n) : 0.; vec3 H = normalize(uSun + V); float nh = max(dot(n, H), 0.), nv = max(dot(n, V), .05), r2 = rough * rough, d = nh * nh * (r2 * r2 - 1.) + 1., D = r2 * r2 / (3.14 * d * d), F0 = mix(spec, 1., metal); vec3 fc = mix(vec3(F0), a, metal); float fr = pow(1. - nv, 5.) * (1. - rough) * .8;
  vec3 amb = mix(uBounce, uAmb, n.y * .5 + .5) + uGlow * .08 * max(dot(n, normalize(vec3(uSun.x, .1, uSun.z))), 0.); vec3 c = a * (1. - metal) * (uSunC * nl * sh * .3183 * 1.25 + amb + lamps(vP, n)); vec3 R = reflect(-V, n); vec3 env = R.y > 0. ? skyCol(R) : mix(uBounce * 1.6, skyCol(vec3(R.x, 0., R.z)) * .7, exp(R.y * 5.)); env = mix(env, amb, rough * .7); c += (fc + fr) * env * (metal > .1 ? 1. : 1. - rough * .8) + fc * uSunC * nl * sh * min(D, 12.) * .25 / max(.25, nv + nl);
  if (k == 14) c += uSunC * nl * sh * .05; if (k == 4) c = a * (uLit > .5 ? 3.2 : .22); if (k == 13 && uLit > .5) c += vec3(.5, .3, .1) * .4; c = haze(c, vP); if (uMark > 0.) { float e = pow(1. - nv, 1.6); c = mix(c, vec3(1., .72, .18) * 1.4, e * uMark); } c += uFlash * vec3(1., .9, .7); ${POST} }`;
/** tex: the two baked pictures of the model, { c, n }: colour, and relief with roughness */
export const solid = ({ skin = false, parts = false, dirt = 1, side = T.FrontSide, tex } = {}) => mat({ ...(tex?.c ? { defines: { TEX: 1 } } : {}), vertexShader: VERT(skin, parts), fragmentShader: FRAG, side, uniforms: { ...(tex?.c ? { uSkinC: v(tex.c), uSkinN: v(tex.n) } : {}), uCrust: v(0), uBurn: v(0), uDirt: v(dirt), uLit: v(1), uFlash: v(0), uMark: v(0), uTint: v(new T.Vector3(1, 1, 1)), ...(parts ? { uP: v(Array.from({ length: 16 }, () => new T.Matrix4())) } : {}) } });
export const depthOf = (m, { skin = false, parts = false } = {}) => new T.ShaderMaterial({ vertexShader: VERT(skin, parts), fragmentShader: 'varying vec3 vC, vN, vP, vO; varying float vK; void main() { gl_FragColor = vec4(1.); }', uniforms: m.uniforms, side: T.DoubleSide, colorWrite: false });
/* ---- ground */
export const groundMaterial = () => mat({ vertexShader: `attribute vec2 surf; varying vec3 vP, vN; varying vec2 vS; void main() { vP = position; vN = normal; vS = surf; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`, uniforms: { uFar: v(0) }, fragmentShader: `${COMMON}
varying vec3 vP, vN; varying vec2 vS; uniform sampler2D uSand, uSalt; uniform float uFar;
void main() { vec3 n = normalize(vN); vec2 p = vP.xz; vec3 big = texture2D(uNoise, p * .0031).rgb, mid = texture2D(uNoise, p * .021).rgb; float s = smoothstep(.30, .62, vS.x + (mid.r - .5) * .5), wear = clamp(vS.y * (.75 + .5 * mid.g), 0., 1.), steep = smoothstep(.93, .80, n.y);
  vec3 r1 = texture2D(uSand, p * .27).rgb, r2 = texture2D(uSand, p.yx * vec2(.043, .043) + .3).rgb, c1 = texture2D(uSalt, p * .062).rgb, c2 = texture2D(uSalt, p.yx * .19).rgb, gr = texture2D(uSand, p * 1.7).rgb; float near = exp(-length(cameraPosition - vP) * .0);
  vec2 dn = ((r1.xy - .5) * .55 + (r2.xy - .5) * .85) * (1. - s) * (1. - wear * .7) * (1. - steep) + ((c1.xy - .5) * 1.0 + (c2.xy - .5) * .35) * s * (1. - wear * .75) + (gr.xy - .5) * .22; vec3 m = normalize(n + vec3(dn.x, 0., dn.y));
  vec3 sand = mix(vec3(.62, .385, .205), vec3(.70, .47, .275), big.r) * (.90 + .22 * r2.b) * mix(1., .9 + .2 * mid.b, .8), salt = mix(vec3(.60, .525, .425), vec3(.76, .695, .59), big.g) * mix(.70, 1.04, c1.b) * mix(.92, 1.02, c2.b), road = mix(vec3(.43, .28, .165), vec3(.60, .50, .39), s * .8) * (.82 + .3 * gr.b); vec3 a = mix(mix(sand, salt, s), road, wear * .8); a = mix(a, vec3(.50, .29, .15), steep * .45);
  vec2 bk = uFar > .5 ? vec2(1.) : baked(vP); float nl = max(dot(m, uSun), 0.) * mix(1., smoothstep(-.06, .12, dot(n, uSun)), .8); float sh = min(bk.r, shade(vP, n)); vec3 V = normalize(cameraPosition - vP), H = normalize(uSun + V); float sp = pow(max(dot(m, H), 0.), 28.) * s * .35 + pow(max(dot(m, H), 0.), 10.) * .04; float ndl0 = mix(.62, 1., 1.);
  vec3 c = a * (uSunC * nl * sh * .3183 * 1.25 * ndl0 + mix(uBounce, uAmb, n.y * .5 + .5) * (.35 + .65 * bk.g) * (.9 + .1 * m.y) + lamps(vP, m)); c += uSunC * sp * sh * .22; float st = step(.985, gr.b) * step(.9, c2.b); c += uSunC * st * sh * s * .12;
  // sand moving low over the ground
  float dust = texture2D(uNoise, p * vec2(.018, .018) - uWind * uTime * .010).r * texture2D(uNoise, p * .061 - uWind * uTime * .034).g; c = mix(c, a * (uSunC * .26 * sh + uAmb) * 1.05, smoothstep(.24, .50, dust) * clamp(length(uWind) * .045, 0., .45)); c = haze(c, vP); ${POST} }` });
export const skyMaterial = () => mat({ depthWrite: false, depthTest: false, side: T.BackSide, vertexShader: 'varying vec3 vD; void main() { vD = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; }', fragmentShader: `${COMMON} varying vec3 vD; float h1(vec3 p) { p = fract(p * .3183 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
void main() { vec3 d = normalize(vD), c = skyCol(d); float s = max(dot(d, uSun), 0.); vec3 disc = uStars > .5 ? vec3(1.6, 1.9, 2.3) * smoothstep(.99985, .99990, s) : uSunC * 2.4 * smoothstep(.99965, .99985, s); c += disc; if (d.y > 0.) { vec2 u = d.xz / (d.y + .12); float k = texture2D(uNoise, u * vec2(.055, .16) + uTime * .0006).r * .6 + texture2D(uNoise, u * vec2(.16, .5) + 4.).g * .4; k = smoothstep(.50, .78, k) * smoothstep(.02, .22, d.y) * .42; c = mix(c, uLow * 1.02 + uGlow * pow(s, 4.) * .5, k * (uStars > .5 ? .25 : 1.)); }
  if (uStars > .5 && d.y > 0.) { vec3 q = floor(d * 190.); float r = h1(q); vec3 f = fract(d * 190.) - .5; c += vec3(.8, .88, 1.) * step(.9965, r) * smoothstep(.32, .0, length(f)) * smoothstep(.03, .3, d.y) * (1.2 + sin(uTime * 2. + r * 900.) * .4) * 1.4; } if (uStorm > .001) c = mix(c, uStormC * (.8 + .35 * texture2D(uNoise, vec2(atan(d.x, d.z) * 1.4, d.y * 2.) - uTime * .02).r), clamp(uStorm * 1.25, 0., 1.) * mix(1., .75, max(d.y, 0.))); ${POST} }` });
/* ---- the last pass */
export const finalMaterial = () => new T.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: v(null), uNoise: G.uNoise, uTime: G.uTime, uExp: v(1), uHaze: v(0), uHurt: v(0), uAir: v(0), uFade: v(0), uAspect: v(2), uGray: v(0), uStorm: G.uStorm, uStormC: G.uStormC, uScope: v(0), uCx: v(0) }, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: `precision highp float; uniform sampler2D t, uNoise; uniform float uTime, uExp, uHaze, uHurt, uAir, uFade, uAspect, uGray, uStorm, uScope, uCx; uniform vec3 uStormC; varying vec2 vUv;
vec3 tone(vec3 x) { x *= .86; return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
void main() { vec2 q = vUv, c0 = q - .5; if (uHaze > 0.) { vec2 w = texture2D(uNoise, q * vec2(uAspect * 1.6, 2.6) + vec2(uTime * .02, -uTime * .16)).rg - .5 + (texture2D(uNoise, q * vec2(uAspect * 5., 8.) + vec2(0., -uTime * .4)).gb - .5) * .4; q += w * vec2(.5, 1.) * uHaze; } vec3 c; vec2 lp = vec2((q.x - .5) * uAspect - uCx, q.y - .5); float lr = uScope > 0. ? length(lp) / uScope : 0.; if (uScope > 0.) { vec2 d = lp * vec2(1. / uAspect, 1.) * lr * lr * .0045; c = vec3(texture2D(t, q + d).r, texture2D(t, q).g, texture2D(t, q - d).b); } else c = texture2D(t, q).rgb;
  c *= uExp; if (uStorm > .02) { vec2 g = q * vec2(uAspect, 1.); float n = texture2D(uNoise, g * vec2(.35, 1.1) - vec2(uTime * .9, uTime * .07)).r * texture2D(uNoise, g * vec2(.8, 3.) - vec2(uTime * 1.9, 0.)).g; c = mix(c, uStormC * 1.05, smoothstep(.16, .52, n) * uStorm * .5); }
  c = tone(c); float l = dot(c, vec3(.3, .59, .11)); c = mix(vec3(l), c, 1.10 - uGray); c = mix(c * c * (3. - 2. * c), c, .38); c *= 1. - dot(c0, c0) * .34; c = mix(c, vec3(.86, .82, .74), uHurt * smoothstep(.12, .75, length(c0) + texture2D(uNoise, q * 3.).r * .5 - .15)); c *= 1. - uAir * smoothstep(.18, .75, length(c0)); if (uScope > 0.) { c *= 1. - .55 * smoothstep(.80, .995, lr); float a = atan(lp.y, lp.x), w = 1.35 / (uScope * 900.); vec3 tube = vec3(.012, .011, .010) + vec3(.030, .022, .012) * smoothstep(1.35, 1., lr); float ring = smoothstep(1. - w, 1. + w, lr) * (1. - smoothstep(1.028 - w, 1.028 + w, lr)); tube += vec3(.42, .25, .095) * ring * (.35 + .65 * pow(.5 + .5 * sin(a * 2. - .6), 3.)); c = mix(c, tube, smoothstep(1. - w, 1. + w, lr)); }
  c = pow(c, vec3(1. / 2.2)); c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.98, 78.23))) * 43758.5) - .5) / 255.; c *= 1. - uFade; gl_FragColor = vec4(c, 1.); }` });
