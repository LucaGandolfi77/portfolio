/**
 * Buildings, trees, deposits, arrows: one draw call per model and level of detail.
 * The models are made of pieces that know when they are raised, how they move and how they fall.
 */
import {
  type BufferGeometry, DoubleSide, DynamicDrawUsage, FrontSide, InstancedBufferGeometry, InstancedInterleavedBuffer, InterleavedBufferAttribute, Mesh, ShaderMaterial, Sphere, Vector3, Vector4,
} from 'three';
import { COMMON, DETAIL, LIGHT, globals } from './shading';

/** Floats per instance: x y z yaw | build stock fall move | team+flash scale seed age+damage */
export const PROP_STRIDE = 12;
export type PropStyle = 'building' | 'node' | 'free';

const MOVE = /* glsl */ `
uniform float uScale;
attribute vec4 position4;
attribute vec4 aNor;
attribute vec4 aCol;
attribute vec4 aInfo;
attribute vec4 aPivot;
attribute vec4 iPos;
attribute vec4 iState;
attribute vec4 iLook;
vec3 turnX(vec3 v, float a) { float c = cos(a), s = sin(a); return vec3(v.x, c * v.y - s * v.z, s * v.y + c * v.z); }
vec3 turnY(vec3 v, float a) { float c = cos(a), s = sin(a); return vec3(c * v.x + s * v.z, v.y, c * v.z - s * v.x); }
vec3 turnZ(vec3 v, float a) { float c = cos(a), s = sin(a); return vec3(c * v.x - s * v.y, s * v.x + c * v.y, v.z); }
bool place(inout vec3 n, out vec3 P) {
  vec3 p = position4.xyz / 32767.0 * uScale;
  P = p;
  vec3 piv = aPivot.xyz / 32767.0 * uScale;
  float birth = aInfo.x / 250.0, rnd = aInfo.z / 250.0;
  int kind = int(aInfo.y + 0.5);
  if (kind == 5 && iState.y <= birth) return false;
#ifdef BUILDING
  if (aInfo.w > floor(iLook.w) + 0.5) return false;
  float k = clamp((iState.x - birth) / 0.05, 0.0, 1.0);
  if (kind == 1) k *= 1.0 - smoothstep(1.0, 1.02 + 0.07 * rnd, iState.x);
  if (kind == 7) { k = iState.y > birth ? 1.0 : 0.0; k *= step(1.0, iState.x); }
  if (k <= 0.0) return false;
  if (k < 1.0) {
    float e = 1.0 - k;
    p = piv + (p - piv) * (0.55 + 0.45 * k * (1.0 + e * 0.8));
    p.y += e * e * 0.9;
  }
#endif
  if (kind == 2) {
    float d = length(p.xz - piv.xz);
    float w = uTime * 4.2 + iLook.z * 5.0 - d * 4.0;
    p.z += sin(w) * 0.13 * d;
    p.y -= d * 0.10 * (0.6 + 0.4 * sin(uTime * 1.3 + iLook.z));
    n = normalize(n + vec3(-cos(w) * 0.45 * min(d, 1.0), 0.0, 0.0));
  } else if (kind == 3) {
    float a = uTime * 0.75 * smoothstep(1.0, 1.1, iState.x) + iLook.z;
    p = piv + turnZ(p - piv, a);
    n = turnZ(n, a);
  } else if (kind == 6) {
    float a = (piv.x > 0.0 ? 1.0 : -1.0) * iState.w * 1.45;
    p = piv + turnY(p - piv, a);
    n = turnY(n, a);
  }
#ifdef BUILDING
  if (iState.z > 0.0) {
    float f = clamp((iState.z - rnd * 0.35) / 0.65, 0.0, 1.0);
    f *= f;
    vec3 q = p - piv;
    q = turnX(turnZ(q, (rnd - 0.5) * 3.4 * f), (fract(rnd * 7.0) - 0.5) * 3.0 * f);
    n = turnX(turnZ(n, (rnd - 0.5) * 3.4 * f), (fract(rnd * 7.0) - 0.5) * 3.0 * f);
    vec3 c = piv;
    c.xz *= 1.0 + 0.22 * f;
    p = c + q;
    p.y = mix(p.y, 0.08 + p.y * 0.13, f);
  }
#endif
  if (kind == 4 || kind == 7) {
    vec2 at = iPos.xz + p.xz;
    float h = max(0.0, p.y - 0.1);
    float bend = min(h * h * 0.018, 0.22) * (kind == 7 ? 6.0 : 1.0);
    p.x += (sin(uTime * 1.4 + at.x * 0.22 + at.y * 0.15) + 0.35 * sin(uTime * 3.7 + at.y * 1.3)) * bend;
    p.z += cos(uTime * 1.1 + at.y * 0.21) * bend * 0.6;
  }
#ifdef NODE
  if (iState.w > 0.0) {
    float h = max(0.0, p.y);
    p.x += sin(uTime * 38.0 + h) * iState.w * 0.05 * h;
    p.z += cos(uTime * 33.0) * iState.w * 0.03 * h;
  }
#endif
  p *= iLook.y;
#ifdef FREE
  p = turnX(p, iState.z);
  n = turnX(n, iState.z);
#endif
  p = turnY(p, iPos.w);
  n = turnY(n, iPos.w);
#ifdef NODE
  if (iState.z > 0.0) {
    // the trunk pivots at the cut and comes down away from the axe
    vec3 axis = vec3(cos(iLook.z), 0.0, -sin(iLook.z));
    float c = cos(iState.z), s = sin(iState.z);
    vec3 q = p - vec3(0.0, 0.3, 0.0);
    p = q * c + cross(axis, q) * s + axis * dot(axis, q) * (1.0 - c) + vec3(0.0, 0.3, 0.0);
    n = n * c + cross(axis, n) * s + axis * dot(axis, n) * (1.0 - c);
  }
#endif
  P = p + iPos.xyz;
  return true;
}
`;

const VERT = `${COMMON}${MOVE}
uniform vec3 uTone[5];
varying vec3 vP;
varying vec3 vN;
varying vec4 vC;
varying vec4 vM;
varying vec3 vL;
varying float vS;
void main() {
  vec3 n = aNor.xyz;
  if (!place(n, vP)) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vN = n;
  vS = aNor.w * 127.0;
  float mat = position4.w;
  vec3 c = toLin(aCol.rgb);
  vec3 tc = uTeams[int(floor(iLook.x))];
  if (mat > 0.5 && mat < 1.5) c *= tc;
  else if (mat > 5.5 && mat < 6.5) c *= tc * 0.42;
#ifdef TONED
  if (mat < 0.5) c *= uTone[int(floor(iLook.x))];
#endif
#ifdef NODE
  if (mat > 6.5) c *= mix(vec3(0.86, 0.90, 0.80), vec3(1.22, 1.12, 0.95), hash1(iPos.x * 1.7 + iPos.z));
#endif
  vC = vec4(c, aCol.a);
  vM = vec4(mat, fract(iLook.x), fract(iLook.w), aInfo.z / 250.0);
  vL = position4.xyz / 32767.0 * uScale;
  gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0);
}`;

const FRAG = `${COMMON}${LIGHT}${DETAIL}
varying vec3 vP;
varying vec3 vN;
varying vec4 vC;
varying vec4 vM;
varying vec3 vL;
varying float vS;
#ifdef GHOST
uniform vec4 uTint;
#endif
void main() {
  vec3 N = normalize(vN);
#ifdef LEAFY
  if (!gl_FrontFacing) N = -N;
#endif
  vec3 a = vC.rgb;
  float ao = vC.a, rough = 0.85, cover;
  vec3 lit = N;
#ifndef GHOST
  rough = detail(vS, vL, vP, N, a, ao, cover);
#ifdef LEAFY
  // The outline of a crown is made of leaves, not of the sides of a ball.
  if (cover < 0.97 * (1.0 - smoothstep(0.12, 0.58, abs(dot(lit, normalize(uCam - vP)))))) discard;
#endif
#endif
#ifdef BUILDING
  if (vM.z > 0.02) {
    // soot spreads upwards from the damaged parts
    float h = sin(vL.x * 2.1 + vM.w * 9.0) * sin(vL.z * 1.9 + vM.w * 5.0) * 0.5 + 0.5;
    float soot = smoothstep(1.0 - vM.z * 1.15, 1.25 - vM.z * 0.9, h * 0.75 + vM.w * 0.35);
    a = mix(a, vec3(0.018, 0.015, 0.013), soot * 0.88);
  }
#endif
#ifdef GHOST
  float d = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715))));
  if (d > uTint.a) discard;
  a = mix(a, uTint.rgb, 0.55);
#endif
  if (uAir.y > 0.0 && (vM.x < 1.5 || vM.x > 2.5)) {
    float lies = smoothstep(0.35, 0.75, N.y + 0.16 * sin(vP.x * 3.1 + vP.z * 2.3)) * vC.a;
    rough = mix(rough, 0.6, uAir.y * lies);
    a = mix(a, vec3(0.70, 0.75, 0.83), uAir.y * lies * (vM.x > 0.5 && vM.x < 3.5 ? 0.25 : 0.86));
  }
  a *= 1.0 - 0.22 * uAir.x;
  rough *= 1.0 - 0.45 * uAir.x * step(vM.x, 6.5);
  vec3 c = surface(a, vM.x, N, vP, ao, sunLight(vP, lit * (vM.x > 6.5 ? 4.0 : 1.0)), rough);
  c = mix(c, vec3(1.6, 1.4, 1.2), vM.y * 0.6);
  vec3 seen = finish(c, vP, fow(vP));
  gl_FragColor = vec4(seen, glowing());
}`;

const SHADOW_VERT = `${COMMON}${MOVE}
void main() {
  vec3 n = aNor.xyz, P;
  if (!place(n, P)) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  gl_Position = projectionMatrix * viewMatrix * vec4(P, 1.0);
}`;

const everywhere = new Sphere(new Vector3(), Infinity);

export class PropBatch {
  readonly mesh: Mesh;
  readonly shadow: Mesh;
  readonly triangles: number;
  readonly tint = new Vector4(0.2, 1, 0.3, 0.6);
  count = 0;
  private data: Float32Array;
  private buffer: InstancedInterleavedBuffer;
  private readonly geometry: InstancedBufferGeometry;

  constructor(source: BufferGeometry, scale: number, style: PropStyle, options: { leafy?: boolean; ghost?: boolean; toned?: boolean; capacity?: number } = {}) {
    const geometry = new InstancedBufferGeometry();
    geometry.setAttribute('position4', source.getAttribute('position'));
    for (const name of ['aNor', 'aCol', 'aInfo', 'aPivot']) geometry.setAttribute(name, source.getAttribute(name));
    geometry.setIndex(source.getIndex());
    geometry.boundingSphere = everywhere;
    this.geometry = geometry;
    this.triangles = source.getIndex()!.count / 3;
    this.data = new Float32Array((options.capacity ?? 8) * PROP_STRIDE);
    this.buffer = this.attach(this.data);
    const uniforms = { ...globals, uScale: { value: scale }, uTint: { value: this.tint } };
    const defines: Record<string, number> = { [style.toUpperCase()]: 1 };
    if (options.leafy) defines.LEAFY = 1;
    if (options.toned) defines.TONED = 1;
    if (options.ghost) defines.GHOST = 1;
    const side = options.leafy ? DoubleSide : FrontSide;
    this.mesh = new Mesh(geometry, new ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms, defines, side }));
    this.shadow = new Mesh(geometry, new ShaderMaterial({ vertexShader: SHADOW_VERT, fragmentShader: 'void main() {}', uniforms, defines, side, colorWrite: false }));
    this.mesh.frustumCulled = this.shadow.frustumCulled = false;
  }

  private attach(data: Float32Array): InstancedInterleavedBuffer {
    const buffer = new InstancedInterleavedBuffer(data, PROP_STRIDE, 1);
    buffer.setUsage(DynamicDrawUsage);
    this.geometry.setAttribute('iPos', new InterleavedBufferAttribute(buffer, 4, 0));
    this.geometry.setAttribute('iState', new InterleavedBufferAttribute(buffer, 4, 4));
    this.geometry.setAttribute('iLook', new InterleavedBufferAttribute(buffer, 4, 8));
    return buffer;
  }

  begin(): void {
    this.count = 0;
  }

  add(x: number, y: number, z: number, yaw: number, build: number, stock: number, fall: number, move: number, look: number, scale: number, seed: number, age: number): void {
    const o = this.count * PROP_STRIDE;
    if (o + PROP_STRIDE > this.data.length) {
      const next = new Float32Array(this.data.length * 2);
      next.set(this.data);
      this.data = next;
      this.geometry.dispose();
      this.buffer = this.attach(next);
    }
    const d = this.data;
    d[o] = x;
    d[o + 1] = y;
    d[o + 2] = z;
    d[o + 3] = yaw;
    d[o + 4] = build;
    d[o + 5] = stock;
    d[o + 6] = fall;
    d[o + 7] = move;
    d[o + 8] = look;
    d[o + 9] = scale;
    d[o + 10] = seed;
    d[o + 11] = age;
    this.count++;
  }

  end(): void {
    this.geometry.instanceCount = this.count;
    this.mesh.visible = this.shadow.visible = this.count > 0;
    if (!this.count) return;
    this.buffer.clearUpdateRanges();
    this.buffer.addUpdateRange(0, this.count * PROP_STRIDE);
    this.buffer.needsUpdate = true;
  }

  dispose(): void {
    this.geometry.dispose();
    (this.mesh.material as ShaderMaterial).dispose();
    (this.shadow.material as ShaderMaterial).dispose();
  }
}
