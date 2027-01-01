/** GPU-animated crowd: one draw call per character type. Poses are read from a bone texture in the vertex shader. */
import {
  BufferGeometry,
  DataTexture,
  DynamicDrawUsage,
  InstancedBufferGeometry,
  InstancedInterleavedBuffer,
  InterleavedBufferAttribute,
  Mesh,
  ShaderMaterial,
  Sphere,
  Vector3,
} from 'three';
import { COMMON, DETAIL, LIGHT, globals } from './shading';

/** Floats per instance: x y z yaw | frameA frameB blend partMask | team+flash scale seed fade */
export const UNIT_STRIDE = 12;

const SKIN = /* glsl */ `
uniform sampler2D uBones;
uniform float uScale;
uniform vec3 uRest[BONES];
uniform vec2 uBuild[4];
attribute vec4 position4;
attribute vec4 aNor;
attribute vec4 aCol;
attribute vec4 aBone;
attribute vec4 iPos;
attribute vec4 iAnim;
attribute vec4 iLook;
void row(int bone, int f, out vec4 q, out vec4 t) {
  q = texelFetch(uBones, ivec2(bone * 2, f), 0);
  t = texelFetch(uBones, ivec2(bone * 2 + 1, f), 0);
}
void pose(int bone, float frame, out vec4 q, out vec4 t) {
  int f = int(frame);
  row(bone, f, q, t);
#ifndef COARSE
  vec4 q1, t1;
  row(bone, f + 1, q1, t1);
  float k = fract(frame);
  if (dot(q, q1) < 0.0) q1 = -q1;
  q = mix(q, q1, k);
  t = mix(t, t1, k);
#endif
}
void bone(int id, out vec4 q, out vec4 t) {
  pose(id, iAnim.x, q, t);
  if (iAnim.z > 0.001) {
    vec4 q1, t1;
    pose(id, iAnim.y, q1, t1);
    if (dot(q, q1) < 0.0) q1 = -q1;
    q = mix(q, q1, iAnim.z);
    t = mix(t, t1, iAnim.z);
  }
  q = normalize(q);
}
bool hiddenPart() {
  int part = int(aBone.w + 0.5);
  return part > 0 && part < 22 && ((int(iAnim.w + 0.5) >> (part - 1)) & 1) == 0;
}
vec3 skin(vec3 p, inout vec3 n) {
  vec4 q, t;
  int id = int(aBone.x + 0.5);
  bone(id, q, t);
  vec3 o = qrot(q, (p - uRest[id]) * t.w) + t.xyz;
  vec3 m = qrot(q, n);
  float w = aBone.z / 255.0;
  if (w < 0.995) {
    id = int(aBone.y + 0.5);
    bone(id, q, t);
    o = mix(qrot(q, (p - uRest[id]) * t.w) + t.xyz, o, w);
    m = mix(qrot(q, n), m, w);
  }
  float c = cos(iPos.w), s = sin(iPos.w);
  mat3 turn = mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c);
  n = normalize(turn * m);
  vec2 build = uBuild[int(iLook.x)];
#ifdef STURDY
  build = vec2(1.0);
#endif
  return turn * (o * iLook.y * build.xyx) + iPos.xyz;
}
`;

const VERT = `${COMMON}${SKIN}
uniform vec4 uSkin[4];
uniform vec4 uHair[4];
const vec3 SKIN_BASE = vec3(0.7454, 0.3968, 0.2195);
const vec3 HAIR_BASE = vec3(0.1470, 0.0685, 0.0296);
/** Colour of skin or hair: the human range, one of its own, or a coat of fur shared by the whole body. */
vec3 hide(vec3 c, vec3 base, vec4 own, vec3 human) {
  if (own.w < 0.5) return c * human;
  vec3 tone = own.rgb * mix(0.82, 1.16, hash1(iLook.z + 5.0));
  if (own.w > 1.5) {
    float k = hash1(iLook.z + 1.0);
    tone = k < 0.36 ? vec3(0.68, 0.30, 0.08) : k < 0.58 ? vec3(0.27, 0.27, 0.29) : k < 0.76 ? vec3(0.78, 0.71, 0.60) : k < 0.9 ? vec3(0.045, 0.042, 0.05) : vec3(0.30, 0.17, 0.09);
  }
  return c / base * tone;
}
varying vec3 vP;
varying vec3 vN;
varying vec4 vC;
varying vec3 vM;
varying vec4 vL;
void main() {
  if (hiddenPart()) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vec3 n = aNor.xyz;
  vP = skin(position4.xyz / 32767.0 * uScale, n);
  vN = n;
  vL = vec4(position4.xyz / 32767.0 * uScale, aNor.w * 127.0);
  float mat = position4.w;
  vec3 c = toLin(aCol.rgb);
  float team = floor(iLook.x);
  vec3 tc = uTeams[int(team)];
  if (mat > 0.5 && mat < 1.5) c *= tc;
  else if (mat > 5.5 && mat < 6.5) c *= tc * 0.42;
  else if (mat > 3.5 && mat < 4.5) c = hide(c, SKIN_BASE, uSkin[int(team)], mix(vec3(1.12, 1.08, 1.05), vec3(0.62, 0.5, 0.42), hash1(iLook.z) * hash1(iLook.z + 3.0)));
  else if (mat > 4.5 && mat < 5.5) c = hide(c, HAIR_BASE, uHair[int(team)], mix(vec3(0.45), vec3(2.0, 1.7, 1.3), pow(hash1(iLook.z + 7.0), 1.6)));
  vC = vec4(c, aCol.a);
  vM = vec3(mat, fract(iLook.x), iLook.w);
  gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0);
}`;

const FRAG = `${COMMON}${LIGHT}${DETAIL}
varying vec3 vP;
varying vec3 vN;
varying vec4 vC;
varying vec3 vM;
varying vec4 vL;
void main() {
  if (vM.z > 0.01) {
    float d = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715))));
    if (d < vM.z) discard;
  }
  vec3 N = normalize(vN);
  vec3 a = vC.rgb, face = N;
  float ao = vC.a, rough = vM.x > 2.5 && vM.x < 3.5 ? 0.38 : 0.8, cover;
#ifndef COARSE
  rough = detail(vL.w, vL.xyz, vP, N, a, ao, cover);
#endif
  rough *= 1.0 - 0.3 * uAir.x;
  vec3 c = surface(a, vM.x, N, vP, ao, sunLight(vP, face), rough);
  c = c * (1.0 + 0.55 * vM.y) + vec3(0.075, 0.03, 0.018) * vM.y;
  vec3 seen = finish(c, vP, vec2(1.0));
  gl_FragColor = vec4(seen, glowing());
}`;

const SHADOW_VERT = `${COMMON}${SKIN}
void main() {
  if (hiddenPart()) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vec3 n = aNor.xyz;
  vec3 P = skin(position4.xyz / 32767.0 * uScale, n);
  gl_Position = projectionMatrix * viewMatrix * vec4(P, 1.0);
}`;

const everywhere = new Sphere(new Vector3(), Infinity);

export class UnitBatch {
  readonly mesh: Mesh;
  readonly shadow: Mesh;
  readonly triangles: number;
  count = 0;
  private data: Float32Array;
  private buffer: InstancedInterleavedBuffer;
  private readonly geometry: InstancedBufferGeometry;

  constructor(source: BufferGeometry, bones: DataTexture, rest: number[][], scale: number, coarse: boolean, capacity = 64, sturdy = false) {
    const geometry = new InstancedBufferGeometry();
    geometry.setAttribute('position4', source.getAttribute('position'));
    for (const name of ['aNor', 'aCol', 'aBone']) geometry.setAttribute(name, source.getAttribute(name));
    geometry.setIndex(source.getIndex());
    geometry.boundingSphere = everywhere;
    this.geometry = geometry;
    this.triangles = source.getIndex()!.count / 3;
    this.data = new Float32Array(capacity * UNIT_STRIDE);
    this.buffer = this.attach(this.data);
    const uniforms = { ...globals, uBones: { value: bones }, uScale: { value: scale }, uRest: { value: rest.map((r) => new Vector3(r[0], r[1], r[2])) } };
    const defines: Record<string, number> = { BONES: rest.length, ...(coarse ? { COARSE: 1 } : {}), ...(sturdy ? { STURDY: 1 } : {}) };
    this.mesh = new Mesh(geometry, new ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms, defines }));
    this.shadow = new Mesh(
      geometry,
      new ShaderMaterial({ vertexShader: SHADOW_VERT, fragmentShader: 'void main() {}', uniforms, defines: { ...defines, COARSE: 1 }, colorWrite: false }),
    );
    this.mesh.frustumCulled = this.shadow.frustumCulled = false;
  }

  private attach(data: Float32Array): InstancedInterleavedBuffer {
    const buffer = new InstancedInterleavedBuffer(data, UNIT_STRIDE, 1);
    buffer.setUsage(DynamicDrawUsage);
    this.geometry.setAttribute('iPos', new InterleavedBufferAttribute(buffer, 4, 0));
    this.geometry.setAttribute('iAnim', new InterleavedBufferAttribute(buffer, 4, 4));
    this.geometry.setAttribute('iLook', new InterleavedBufferAttribute(buffer, 4, 8));
    return buffer;
  }

  begin(): void {
    this.count = 0;
  }

  /** Returns the write offset of a new instance inside `floats`. */
  push(): number {
    const offset = this.count * UNIT_STRIDE;
    if (offset + UNIT_STRIDE > this.data.length) {
      const next = new Float32Array(this.data.length * 2);
      next.set(this.data);
      this.data = next;
      this.geometry.dispose();
      this.buffer = this.attach(next);
    }
    this.count += 1;
    return offset;
  }

  get floats(): Float32Array {
    return this.data;
  }

  end(): void {
    this.geometry.instanceCount = this.count;
    this.mesh.visible = this.shadow.visible = this.count > 0;
    if (!this.count) return;
    this.buffer.clearUpdateRanges();
    this.buffer.addUpdateRange(0, this.count * UNIT_STRIDE);
    this.buffer.needsUpdate = true;
  }

  dispose(): void {
    this.geometry.dispose();
    (this.mesh.material as ShaderMaterial).dispose();
    (this.shadow.material as ShaderMaterial).dispose();
  }
}
