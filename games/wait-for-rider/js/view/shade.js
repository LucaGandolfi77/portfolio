// One shader for the whole building. Light comes from four baked grey pictures (three lamp groups + sky),
// coloured and dimmed here, so a lamp can be switched without any real-time shadow.
import * as THREE from '../../vendor/three.js';
const VERT = `
attribute vec4 aP; attribute vec4 aN; attribute vec4 aC; attribute vec2 aU; uniform vec3 uLo, uEx;
varying vec3 vP, vN, vC, vO; varying vec2 vU; varying vec3 vX; varying float vG;
void main(){ vec3 p = uLo + aP.xyz * uEx; vO = p; vec4 w = modelMatrix * vec4(p, 1.); vP = w.xyz; vN = mat3(modelMatrix) * aN.xyz; vC = aC.rgb; vX = vec3(floor(aP.w * 65535. + .5), aC.a, 0.); vG = aN.w; vU = aU; gl_Position = projectionMatrix * viewMatrix * w; }`;
const FRAG = `
precision highp float; varying vec3 vP, vN, vC, vO; varying vec2 vU; varying vec3 vX; varying float vG;
uniform sampler2D uLm; uniform vec3 uG[3]; uniform vec3 uL[3]; uniform vec3 uA, uFog, uTint; uniform vec4 uF; uniform float uTorch, uGlow, uWet, uTime; uniform vec3 uFwd;
float h2(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
float ln(float x, float w){ float d = abs(fract(x - .5) - .5), a = fwidth(x); return 1. - smoothstep(w - a, w + a, d); }
void main(){
  vec3 n = normalize(vN), an = abs(normalize(cross(dFdx(vO), dFdy(vO)))); vec2 q = an.y > .6 ? vO.xz : an.x > an.z ? vO.zy : vO.xy;
  float id = vX.x, k = 1., far = clamp(1. - length(fwidth(q)) * 14., 0., 1.), gloss = 0.; vec3 c = pow(vC, vec3(2.2)) * uTint;
  float m = vn(q * 9.) * .5 + vn(q * 31.) * .5; k *= .93 + .14 * m;
  if (id < .5) {}
  else if (id < 1.5) { vec2 t = q / .2, f = fract(t) - .5, g = floor(t); float a = abs(f.x) + abs(f.y), r = length(f); float s = step(.5, fract((g.x + g.y) * .5)); float star = smoothstep(.02, -.02, min(abs(f.x), abs(f.y)) * 1.7 + r * .55 - .2); vec3 cr = vec3(.71, .6, .42), dk = vec3(.055, .07, .075);
    c = mix(c * (.8 + .3 * h2(g)), cr, star * far); c = mix(c, dk, smoothstep(.02, -.02, abs(a - .43) - .035) * far * .85); c *= 1. - .45 * max(ln(t.x, .012), ln(t.y, .012)) * far; gloss = .35; }
  else if (id < 2.5) { vec2 t = q / vec2(.11, .9); t.y += floor(t.x) * .37; k *= .8 + .35 * h2(floor(t)); k *= 1. - .5 * max(ln(t.x, .02), ln(t.y, .003)) * far; }
  else if (id < 3.5) { vec2 t = q / vec2(.17, .22); t.y += step(.5, fract(floor(t.x) * .5)) * .5; vec2 f = fract(t) - .5; float leaf = length(f * vec2(1.5 + 1.4 * abs(f.y), 1.)) - .23, st = abs(f.x) - .012; k *= 1. + far * (.17 * smoothstep(.03, -.03, leaf) - .2 * smoothstep(.02, -.01, st) * step(leaf, .0) - .06 * smoothstep(.02, .0, abs(f.x) - .47)); }
  else if (id < 4.5) { float a = vn(q * 85.), b = vn(q * 60. + 9.); c = mix(c, c * .35, smoothstep(.68, .74, a) * far); c = mix(c, vec3(.75, .68, .55), smoothstep(.7, .76, b) * far * .8); gloss = .3; }
  else if (id < 5.5) { vec2 t = q / .1; k *= .92 + .14 * h2(floor(t)); k *= 1. - .3 * max(ln(t.x, .03), ln(t.y, .03)) * far; gloss = .5; }
  else if (id < 6.5) { k *= .84 + .32 * vn(q * 3.) * vn(q * 1.1 + 4.) + .14 * vn(q * 60.) * far; }
  else if (id < 7.5) { vec2 t = q / .13; t.x += .5 * step(.5, fract(floor(t.y) * .5)); vec2 f = fract(t) - .5; float e = smoothstep(.5, .34, max(abs(f.x), abs(f.y)) + .06 * vn(q * 40.)); k *= mix(.82, (.45 + .75 * e) * (.75 + .5 * h2(floor(t))), far); gloss = .8 * (.3 + .7 * e); }
  else if (id < 8.5) { vec2 t = an.y > .6 ? vO.xz : vec2(q.y, q.x); float w = vn(vec2(t.x * 3., t.y * 48.)) * .6 + vn(vec2(t.x * 7., t.y * 130.)) * .4; k *= mix(1., .72 + .52 * w, max(far, .25)); gloss = .15; }
  else if (id < 9.5) { k *= 1. + far * .16 * (sin(q.x * 420.) * sin(q.y * 420.)) - .12 * vn(q * 22.); }
  else if (id < 10.5) { gloss = 1.; } else { gloss = .7; k *= .9 + .15 * vn(q * vec2(4., 160.)); }
  vec3 V = normalize(cameraPosition - vP), L = vec3(0.); float ds = length(cameraPosition - vP);
#ifdef LIT
  vec2 o = clamp(vU, .0015, .9985) * .5; vec4 b = vec4(texture2D(uLm, o).g, texture2D(uLm, o + vec2(.5, 0.)).g, texture2D(uLm, o + vec2(0., .5)).g, texture2D(uLm, o + .5).g); b *= b;
  L = uG[0] * b.x + uG[1] * b.y + uG[2] * b.z + uA * b.w; float occ = .35 + .65 * b.w;
#else
  float occ = vX.y * vX.y; L = uA * (.5 + .3 * n.y);
  for (int i = 0; i < 3; i++) { vec3 d = uL[i] - vP; float r = length(d); L += uG[i] * max(0., dot(n, d / r) * .75 + .25) * 1.5 / (1. + r * r * .75); }
  L *= .2 + .8 * occ; vec3 rim = uG[1] * .25; L += rim * pow(1. - max(0., dot(n, V)), 3.);
#endif
  float spot = smoothstep(.72, .97, dot(-V, uFwd)); L += uTorch * vec3(.86, .84, 1.) * (.12 + 1.5 * spot) * (max(0., dot(n, V)) * .8 + .2) / (.6 + ds * ds * .28);
  vec3 col = c * k * L;
  vec3 sp = vec3(0.); for (int i = 0; i < 3; i++) { vec3 h = normalize(normalize(uL[i] - vP) + V); sp += uG[i] * pow(max(0., dot(n, h)), 60.); } col += sp * gloss * .22 * occ;
  if (uWet > 0. && n.y > .6) { for (int i = 0; i < 3; i++) { vec3 r = reflect(-V, normalize(n + vec3(.05 * (vn(vP.xz * 7. + uTime * .3) - .5), 0., .12 * (vn(vP.xz * 11.) - .5)))); vec3 d = uL[i] - vP; vec2 e = normalize(d.xz) - normalize(r.xz); col += uG[i] * uWet * exp(-dot(e, e) * 60.) * .3 * max(0., 1. - abs(r.y - normalize(d).y) * 1.3); } }
  col += c * vG * 2.2 * uGlow;
  col = mix(col, uFog, 1. - exp(-ds * ds * uF.x)); col *= uF.y; col = (col * (2.51 * col + .03)) / (col * (2.43 * col + .59) + .14);
  col = pow(clamp(col, 0., 1.), vec3(1. / 2.2)); col += (h2(gl_FragCoord.xy + uF.z) - .5) * .018; gl_FragColor = vec4(col, uF.w); }`;
export function makeShared() { return { uG: { value: [0, 1, 2].map(() => new THREE.Vector3()) }, uL: { value: [0, 1, 2].map(() => new THREE.Vector3()) }, uA: { value: new THREE.Vector3(.03, .035, .06) }, uFog: { value: new THREE.Vector3(.01, .01, .016) }, uF: { value: new THREE.Vector4(.0005, 1, 0, 1) }, uTorch: { value: 0 }, uWet: { value: 0 }, uTime: { value: 0 }, uFwd: { value: new THREE.Vector3(0, 0, -1) }, uLm: { value: null } }; }
export function material(shared, lit) { return new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, defines: lit ? { LIT: '' } : {}, uniforms: { ...shared, uLo: { value: new THREE.Vector3() }, uEx: { value: new THREE.Vector3(1, 1, 1) }, uGlow: { value: 1 }, uTint: { value: new THREE.Vector3(1, 1, 1) } } }); }
