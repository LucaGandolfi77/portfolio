/** Marks on the ground, health bars and particles: three draw calls in all. */
import { BufferAttribute, CustomBlending, DynamicDrawUsage, InstancedBufferGeometry, InstancedInterleavedBuffer, InterleavedBufferAttribute, Mesh, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, Sphere, Vector3, ZeroFactor } from 'three';
import { COMMON, globals } from './shading';

const everywhere = new Sphere(new Vector3(), Infinity);

class Quads {
  readonly mesh: Mesh;
  count = 0;
  readonly data: Float32Array;
  private readonly buffer: InstancedInterleavedBuffer;
  private readonly geometry = new InstancedBufferGeometry();

  constructor(
    readonly capacity: number,
    vertexShader: string,
    fragmentShader: string,
    options: { depthTest: boolean; order: number; offset?: boolean },
  ) {
    this.geometry.setAttribute('corner', new BufferAttribute(new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]), 2));
    this.geometry.setIndex([0, 1, 2, 0, 2, 3]);
    this.geometry.boundingSphere = everywhere;
    this.data = new Float32Array(capacity * 12);
    this.buffer = new InstancedInterleavedBuffer(this.data, 12, 1);
    this.buffer.setUsage(DynamicDrawUsage);
    for (let i = 0; i < 3; i++) this.geometry.setAttribute(`i${i}`, new InterleavedBufferAttribute(this.buffer, 4, i * 4));
    const material = new ShaderMaterial({
      vertexShader: COMMON + vertexShader, fragmentShader: COMMON + fragmentShader, uniforms: globals, transparent: true, depthWrite: false, depthTest: options.depthTest,
      blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor,
      ...(options.offset ? { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 } : {}),
    });
    material.side = 2;
    this.mesh = new Mesh(this.geometry, material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = options.order;
  }

  push(a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number, i: number, j: number, k: number, l: number): void {
    if (this.count >= this.capacity) return;
    const o = this.count++ * 12;
    const t = this.data;
    t[o] = a;
    t[o + 1] = b;
    t[o + 2] = c;
    t[o + 3] = d;
    t[o + 4] = e;
    t[o + 5] = f;
    t[o + 6] = g;
    t[o + 7] = h;
    t[o + 8] = i;
    t[o + 9] = j;
    t[o + 10] = k;
    t[o + 11] = l;
  }

  flush(): void {
    this.geometry.instanceCount = this.count;
    this.mesh.visible = this.count > 0;
    if (this.count) {
      this.buffer.clearUpdateRanges();
      this.buffer.addUpdateRange(0, this.count * 12);
      this.buffer.needsUpdate = true;
    }
    this.count = 0;
  }

  dispose(): void {
    this.geometry.dispose();
    (this.mesh.material as ShaderMaterial).dispose();
  }
}

export enum Mark {
  Blob = 0,
  Ring = 1,
  Square = 2,
  Pulse = 3,
  Tile = 4,
}

/** i0 = x y z radius, i1 = rgb alpha, i2 = shape, phase, yaw, stretch */
export class Marks {
  private readonly quads = new Quads(
    900,
    /* glsl */ `
attribute vec2 corner;
attribute vec4 i0, i1, i2;
varying vec2 vQ;
varying vec4 vC;
varying vec3 vS;
void main() {
  vQ = corner;
  vC = i1;
  vS = vec3(i2.xy, i0.w);
  vec2 q = corner * i0.w * vec2(1.0, i2.w);
  float c = cos(i2.z), s = sin(i2.z);
  gl_Position = projectionMatrix * viewMatrix * vec4(i0.x + c * q.x + s * q.y, i0.y + 0.05, i0.z + c * q.y - s * q.x, 1.0);
}`,
    /* glsl */ `
varying vec2 vQ;
varying vec4 vC;
varying vec3 vS;
void main() {
  float r = length(vQ), a = 0.0, px = fwidth(r) * 1.2;
  if (vS.x < 0.5) a = (1.0 - smoothstep(0.15, 1.0, r));
  else if (vS.x < 1.5) {
    float w = 0.13;
    a = smoothstep(1.0, 1.0 - px, r) * smoothstep(1.0 - w - px, 1.0 - w, r) + 0.16 * smoothstep(1.0, 0.2, r) * step(r, 1.0);
  } else if (vS.x < 2.5) {
    vec2 q = abs(vQ);
    float m = max(q.x, q.y), e = fwidth(m) * 1.2, w = 0.16 / vS.z;
    float corner = step(0.62, min(q.x, q.y) + (m - 0.62));
    a = smoothstep(1.0, 1.0 - e, m) * smoothstep(1.0 - w - e, 1.0 - w, m) * mix(0.45, 1.0, corner);
  } else if (vS.x < 3.5) {
    float k = fract(vS.y), rr = mix(1.0, 0.35, k);
    a = smoothstep(0.10, 0.0, abs(r - rr)) * (1.0 - k) + smoothstep(0.16, 0.08, r) * (1.0 - k);
  } else {
    vec2 q = abs(vQ);
    float m = max(q.x, q.y);
    a = m > 0.90 ? 0.9 : 0.42;
  }
  a *= vC.a;
  if (a < 0.01) discard;
  gl_FragColor = vec4(vC.rgb * a, a);
}`,
    { depthTest: true, order: 3, offset: true },
  );
  readonly mesh = this.quads.mesh;

  add(shape: Mark, x: number, y: number, z: number, radius: number, r: number, g: number, b: number, a: number, phase = 0, yaw = 0, stretch = 1): void {
    this.quads.push(x, y, z, radius, r, g, b, a, shape, phase, yaw, stretch);
  }

  flush(): void {
    this.quads.flush();
  }

  dispose(): void {
    this.quads.dispose();
  }
}

/** i0 = x y z width(px), i1 = share, team, height(px), kind (0 health, 1 progress) */
export class Bars {
  private readonly quads = new Quads(
    400,
    /* glsl */ `
uniform vec2 uView;
attribute vec2 corner;
attribute vec4 i0, i1;
varying vec2 vQ;
varying vec4 vB;
varying vec2 vSize;
void main() {
  vQ = corner * 0.5 + 0.5;
  vB = i1;
  vSize = vec2(i0.w, i1.z);
  gl_Position = projectionMatrix * viewMatrix * vec4(i0.xyz, 1.0);
  gl_Position.xy += corner * vSize / uView * gl_Position.w;
}`,
    /* glsl */ `
varying vec2 vQ;
varying vec4 vB;
varying vec2 vSize;
void main() {
  vec2 p = vQ * vSize, m = min(p, vSize - p);
  vec3 c = vec3(0.03, 0.035, 0.03);
  if (m.x > 1.0 && m.y > 1.0) {
    float t = (p.x - 1.0) / (vSize.x - 2.0);
    vec3 full = vB.w > 0.5 ? vec3(0.95, 0.74, 0.28) : vB.y > 0.5 ? vec3(0.90, 0.26, 0.18) : mix(vec3(0.92, 0.42, 0.15), vec3(0.42, 0.80, 0.30), smoothstep(0.25, 0.6, vB.x));
    c = t < vB.x ? full * (0.78 + 0.3 * vQ.y) : vec3(0.12, 0.12, 0.11);
  }
  gl_FragColor = vec4(c, 1.0) * 0.94;
}`,
    { depthTest: false, order: 9 },
  );
  readonly mesh = this.quads.mesh;

  add(x: number, y: number, z: number, width: number, share: number, enemy: boolean, progress = false): void {
    this.quads.push(x, y, z, width, share, enemy ? 1 : 0, progress ? 5 : 5, progress ? 1 : 0, 0, 0, 0, 0);
  }

  flush(): void {
    this.quads.flush();
  }

  dispose(): void {
    this.quads.dispose();
  }
}

/** Chips, dust, smoke, sparks and flames: camera-facing quads simulated here. */
interface Mote {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  life: number;
  size: number;
  grow: number;
  shape: number;
  r: number;
  g: number;
  b: number;
  alpha: number;
  gravity: number;
  floor: number;
  spin: number;
}

/** Shapes: 0 chip, 1 soft puff, 2 flame, 3 spark */
export class Particles {
  private readonly quads = new Quads(
    520,
    /* glsl */ `
attribute vec2 corner;
attribute vec4 i0, i1, i2;
varying vec2 vQ;
varying vec4 vC;
varying vec2 vS;
void main() {
  float c = cos(i2.y), s = sin(i2.y);
  vec2 q = vec2(c * corner.x - s * corner.y, s * corner.x + c * corner.y) * (i2.x < 0.5 ? vec2(1.0, 0.5) : vec2(1.0));
  vQ = corner;
  vC = i1;
  vS = i2.xz;
  vec4 v = viewMatrix * vec4(i0.xyz, 1.0);
  v.xy += q * i0.w;
  gl_Position = projectionMatrix * v;
}`,
    /* glsl */ `
varying vec2 vQ;
varying vec4 vC;
varying vec2 vS;
void main() {
  float r = length(vQ);
  if (vS.x < 0.5) { gl_FragColor = vec4(vC.rgb * vC.a * (0.8 + 0.3 * vQ.y), vC.a); return; }
  if (r > 1.0) discard;
  float a = vC.a * (1.0 - r) * (1.0 - r * 0.4);
  if (vS.x < 1.5) gl_FragColor = vec4(vC.rgb * (0.82 + 0.25 * vQ.y) * a, a);
  else if (vS.x < 2.5) gl_FragColor = vec4(mix(vC.rgb, vec3(1.0, 0.86, 0.45), (1.0 - r) * 0.8) * a * 1.5, a * 0.35);
  else gl_FragColor = vec4(vC.rgb * a * 2.0, 0.0);
}`,
    { depthTest: true, order: 6 },
  );
  readonly mesh = this.quads.mesh;
  private readonly motes: Mote[] = [];
  /** Lowered on weak devices. */
  density = 1;

  spawn(m: Partial<Mote> & Pick<Mote, 'x' | 'y' | 'z' | 'life' | 'size' | 'shape' | 'r' | 'g' | 'b'>): void {
    if (this.motes.length >= 500) this.motes.shift();
    this.motes.push({ vx: 0, vy: 0, vz: 0, age: 0, grow: 0, alpha: 1, gravity: 0, floor: -99, spin: 0, ...m });
  }

  clear(): void {
    this.motes.length = 0;
  }

  update(dt: number): void {
    for (let i = this.motes.length - 1; i >= 0; i--) {
      const m = this.motes[i]!;
      m.age += dt;
      if (m.age >= m.life) {
        this.motes[i] = this.motes[this.motes.length - 1]!;
        this.motes.pop();
        continue;
      }
      m.vy -= m.gravity * dt;
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      m.z += m.vz * dt;
      if (m.y < m.floor) {
        m.y = m.floor;
        m.vy *= -0.25;
        m.vx *= 0.4;
        m.vz *= 0.4;
      }
      if (m.shape === 1) {
        m.vx *= 1 - dt * 1.2;
        m.vz *= 1 - dt * 1.2;
      }
      const t = m.age / m.life;
      const fade = m.shape === 1 ? Math.min(1, t * 6) * (1 - t) : 1 - Math.max(0, t - 0.7) / 0.3;
      this.quads.push(m.x, m.y, m.z, m.size + m.grow * m.age, m.r, m.g, m.b, m.alpha * fade, m.shape, m.spin * (m.age + 1), 0, 0);
    }
    this.quads.flush();
  }

  dispose(): void {
    this.quads.dispose();
  }
}
