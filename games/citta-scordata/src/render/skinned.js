/** People and machines: two bones per vertex, bones as uniforms; parts can be hidden, lit up, or drawn alone as debris. */
import { ShaderMaterial, Mesh, BufferGeometry, BufferAttribute, Sphere, Vector3, Vector4, DoubleSide, AdditiveBlending } from '../../vendor/three.js';
import { G, COMMON, LIGHT, SURFACE } from './shading.js';
export const PARTS = 14;

const HEAD = (n) => `attribute vec4 aPos, aNor, aCol, aBone; uniform vec4 uBones[${n * 2}]; uniform vec4 uParts[${PARTS}]; uniform float uScale, uOnly, uSize; uniform vec4 uRQ; uniform vec3 uRP, uRC;
vec3 rotq(vec4 q, vec3 v){ return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
vec3 skinP(vec3 v){ int a = int(aBone.x + 0.5) * 2, b = int(aBone.y + 0.5) * 2; float w = aBone.z / 255.0; vec3 p = rotq(uBones[a], v * uBones[a + 1].w) + uBones[a + 1].xyz; if (w < 0.999) p = mix(rotq(uBones[b], v * uBones[b + 1].w) + uBones[b + 1].xyz, p, w); return p; }
vec3 skinN(vec3 v){ int a = int(aBone.x + 0.5) * 2, b = int(aBone.y + 0.5) * 2; float w = aBone.z / 255.0; vec3 p = rotq(uBones[a], v); if (w < 0.999) p = mix(rotq(uBones[b], v), p, w); return p; }
bool gone(float part){ if (uOnly > 0.5) return abs(part - uOnly) > 0.5; return part < ${PARTS - 0.5} && uParts[int(part + 0.5)].x < 0.5; }
vec3 place(vec3 p){ return rotq(uRQ, (p - uRC) * uSize) + uRP; }`;
const VERT = (n) => `${COMMON}${HEAD(n)}
uniform vec3 uPal[2]; varying vec3 vP, vN, vL; varying vec4 vC, vS; varying float vM;
void main(){ vec3 v = aPos.xyz / 32767.0 * uScale; float part = aBone.w; if (gone(part)) { gl_Position = vec4(2.0, 2.0, 2.0, 0.0); return; }
  vP = place(skinP(v)); vN = rotq(uRQ, skinN(aNor.xyz)); vL = v; vM = aPos.w; vec3 c = toLin(aCol.rgb); if (part > 9.5 && part < 10.5) c *= uPal[0]; else if (part > 10.5 && part < 11.5) c *= uPal[1]; vC = vec4(c, aCol.a); vS = part > 0.5 && part < ${PARTS - 0.5} ? uParts[int(part + 0.5)] : vec4(1.0, 0.0, 0.0, 0.0);
  gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0); }`;
const VOICE = 'vec3 voice(float v){ return v < 0.5 ? vec3(1.0, 0.36, 0.07) : v < 1.5 ? vec3(1.0, 0.86, 0.55) : vec3(0.16, 0.56, 1.0); }';
const FRAG = `${COMMON}${LIGHT}${SURFACE}${VOICE}
uniform vec4 uState; uniform float uGlow; varying vec3 vP, vN, vL; varying vec4 vC, vS; varying float vM;
void main(){ vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N; vec3 base = vC.rgb; float n = texture(uDetail, vL.xy * 0.7 + vL.zz * 0.6).g;
  base = mix(base, base * 0.18, uState.y * smoothstep(0.75, 0.35, n)); base = mix(base, vec3(0.62, 0.76, 0.86), clamp(uState.x * 1.25 - n * 0.7, 0.0, 0.85));
  float mat = vM; if (uState.y > 0.3 && mat < 3.5) mat = mat > 1.5 ? mat : 16.0;
  vec3 c = surface(base, mat, N, vP, vC.a, mat > 4.5 && mat < 5.5 ? uGlow : 0.0, vL); vec3 V = normalize(uCam - vP); float rim = pow(1.0 - max(dot(N, V), 0.0), 2.0); c += base * (0.018 + 0.05 * uNight) + (uSkyCol * 1.4 + 0.012) * rim * (0.35 + 0.65 * max(N.y, 0.0));
  c += vec3(1.0, 0.16, 0.03) * uState.z * (0.25 + 0.75 * n) * (vM > 1.5 && vM < 3.5 || vM > 13.5 && vM < 14.5 || vM > 8.5 && vM < 9.5 ? 0.8 : 0.12);
  c += vec3(1.0, 0.93, 0.8) * vS.y * 1.6; c += voice(vS.w) * vS.z * (0.12 + 0.95 * rim) * (0.75 + 0.25 * sin(uTime * (3.0 + vS.w * 3.0)));
  gl_FragColor = vec4(finish(c, vP), 1.0); }`;
const XRAY_F = `${COMMON}${VOICE} varying vec3 vP, vN, vL; varying vec4 vC, vS; varying float vM; uniform float uXray;
void main(){ vec3 N = normalize(vN), V = normalize(uCam - vP); float rim = pow(1.0 - abs(dot(N, V)), 1.6), scan = 0.7 + 0.3 * sin(vP.y * 60.0 - uTime * 6.0); bool part = vS.z > 0.01; vec3 c = part ? voice(vS.w) * (0.25 + rim) : vec3(0.32, 0.42, 0.46) * rim * 0.7; gl_FragColor = vec4(c * scan * uXray, 1.0); }`;
const SHADOW = (n) => `${HEAD(n)} void main(){ if (gone(aBone.w)) { gl_Position = vec4(2.0, 2.0, 2.0, 0.0); return; } gl_Position = projectionMatrix * viewMatrix * vec4(place(skinP(aPos.xyz / 32767.0 * uScale)), 1.0); }`;

const geoms = new WeakMap(), programs = new Map();
function geometry(m) { let g = geoms.get(m); if (g) return g; g = new BufferGeometry(); g.setAttribute('aPos', new BufferAttribute(m.pos, 4, false)); g.setAttribute('aNor', new BufferAttribute(m.nor, 4, true)); g.setAttribute('aCol', new BufferAttribute(m.col, 4, true)); g.setAttribute('aBone', new BufferAttribute(m.bone, 4, false)); g.setIndex(new BufferAttribute(m.idx, 1)); g.boundingSphere = new Sphere(new Vector3(), 1e6); geoms.set(m, g); return g; }
const src = (n) => { if (!programs.has(n)) programs.set(n, { v: VERT(n), s: SHADOW(n) }); return programs.get(n); };

/** One actor on screen. lods: meshes from detailed to plain. */
export class Skinned {
  constructor(lods, bones, data) {
    this.lods = lods; const S = src(bones); this.parts = Array.from({ length: PARTS }, () => new Vector4(1, 0, 0, 0));
    const u = this.u = { ...G, uBones: { value: data }, uParts: { value: this.parts }, uScale: { value: lods[0].scale }, uOnly: { value: 0 }, uSize: { value: 1 }, uRQ: { value: new Vector4(0, 0, 0, 1) }, uRP: { value: new Vector3() }, uRC: { value: new Vector3() }, uPal: { value: [new Vector3(1, 1, 1), new Vector3(1, 1, 1)] }, uState: { value: new Vector4() }, uGlow: { value: 1 }, uXray: { value: 0 } };
    const g = geometry(lods[0]); this.mesh = new Mesh(g, new ShaderMaterial({ uniforms: u, vertexShader: S.v, fragmentShader: FRAG, side: DoubleSide })); this.shadow = new Mesh(g, new ShaderMaterial({ uniforms: u, vertexShader: S.s, fragmentShader: 'void main(){}', colorWrite: false, side: DoubleSide }));
    this.mesh.frustumCulled = this.shadow.frustumCulled = false; this.mesh.matrixAutoUpdate = this.shadow.matrixAutoUpdate = false; this.level = 0;
  }
  xray(on) { if (on && !this.ghost) { this.ghost = new Mesh(this.mesh.geometry, new ShaderMaterial({ uniforms: this.u, vertexShader: src(this.u.uBones.value.length / 8).v, fragmentShader: XRAY_F, transparent: true, depthTest: false, depthWrite: false, blending: AdditiveBlending })); this.ghost.frustumCulled = false; this.ghost.matrixAutoUpdate = false; } if (this.ghost) this.ghost.visible = on; return this.ghost; }
  lod(i) { i = Math.min(i, this.lods.length - 1); if (i === this.level) return; this.level = i; const g = geometry(this.lods[i]); this.mesh.geometry = this.shadow.geometry = g; if (this.ghost) this.ghost.geometry = g; this.u.uScale.value = this.lods[i].scale; }
  show(v) { this.mesh.visible = v; this.shadow.visible = v; if (!v && this.ghost) this.ghost.visible = false; }
  dispose() { this.mesh.material.dispose(); this.shadow.material.dispose(); this.ghost?.material.dispose(); }
}
