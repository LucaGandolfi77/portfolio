/** The soft dark patch where things touch the ground: under cars, feet, tables, trees. One draw for all of them. */
import * as T from '../../vendor/three.js';
import { SPEC } from '../sim/drive.js';
const CAP = 700, FAR = 46;
/* half width, half length, how dark */
const SIZE = { pot: [0.15, 0.15, 0.55], bin: [0.18, 0.18, 0.5], table: [0.26, 0.26, 0.35], chair: [0.17, 0.17, 0.38], bollard: [0.07, 0.07, 0.6], bench: [0.72, 0.18, 0.42], planter: [0.42, 0.18, 0.6], bike: [0.05, 0.78, 0.3], fountain: [0.4, 0.4, 0.6], kiosk: [1.3, 1.3, 0.55], lamp: [0.09, 0.09, 0.6], cat: [0.07, 0.17, 0.45] };
const V = `in vec4 aK; in vec4 aS; out vec2 q; flat out vec3 s; void main(){ vec2 m=aS.xy+aS.w; q=position.xy*m; s=vec3(aS.xy,aS.z*(1.-smoothstep(${FAR - 16}.,${FAR}.,distance(aK.xyz,cameraPosition)))); float c=cos(aK.w),d=sin(aK.w); gl_Position=projectionMatrix*viewMatrix*vec4(aK.x+q.x*c+q.y*d,aK.y+.02,aK.z-q.x*d+q.y*c,1.); }`;
const F = (soft) => `precision highp float; in vec2 q; flat in vec3 s; out vec4 o; void main(){ float r=min(s.x,s.y)*.8; float d=length(max(abs(q)-s.xy+r,0.))-r; float k=1.-smoothstep(-r,${soft},d); o=vec4(.012,.011,.014,s.z*k*k); }`;
export class Contact {
  constructor(eng) {
    this.eng = eng; const g = this.g = new T.InstancedBufferGeometry(), at = (k) => { const q = new T.InstancedBufferAttribute(new Float32Array(CAP * 4), 4); q.setUsage(T.DynamicDrawUsage); g.setAttribute(k, q); return q; }; g.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 2, 1, 0, 3, 2]); this.k = at('aK'); this.s = at('aS'); this.n = this.base = 0;
    this.mesh = new T.Mesh(g, new T.ShaderMaterial({ glslVersion: T.GLSL3, vertexShader: V, fragmentShader: F('.34'), transparent: true, depthWrite: false, side: T.DoubleSide })); Object.assign(this.mesh.material, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -5 }); this.mesh.renderOrder = 5; this.mesh.frustumCulled = false; eng.scene.add(this.mesh);
  }
  put(x, y, z, yaw, w, l, dark) { if (this.n >= CAP) return; const i = this.n++ * 4; this.k.array.set([x, y, z, yaw], i); this.s.array.set([w, l, dark, 0.34], i); }
  car(kind, x, y, z, yaw) { const K = SPEC[kind]; this.put(x, y, z, yaw, K.rad * 0.84, K.arm + K.rad * 0.78, 0.72); }
  person(x, y, z, yaw, up = 0) { if (up < 1) this.put(x, y, z, yaw, 0.13, 0.17, 0.52 * (1 - up)); }
  /** Things that stay where they are, chosen again every few steps. */
  still(set, x, z) {
    this.n = 0; if (this.eng.tier) { const near = (o) => Math.abs(o.x - x) < FAR && Math.abs(o.z - z) < FAR; for (const k in SIZE) for (const o of set.things[k] || []) if (near(o)) { const [w, l, d] = SIZE[k], s = o.s || 1; this.put(o.x, o.y || 0, o.z, o.yaw, w * s, l * s, d); } for (const k in SPEC) for (const o of set.things[k] || []) if (near(o)) this.car(k, o.x, o.y || 0, o.z, o.yaw); for (const k in set.trees) for (const o of set.trees[k]) if (near(o)) this.put(o.x, 0, o.z, 0, 0.26 * o.s, 0.26 * o.s, 0.6); } this.base = this.n;
  }
  /** Things that move, every frame. */
  live(life, me) {
    this.n = this.base; if (!this.eng.tier) { this.mesh.visible = false; return; }
    if (!me.unseen) { if (me.k.car) this.car(me.kind, me.x, me.y, me.z, -me.h); else if (me.mode === 'foot' || me.mode === 'jet') this.person(me.x, me.y - (me.alt || 0), me.z, -me.h, (me.alt || 0) / 2); else this.put(me.x, me.y, me.z, -me.h, 0.06, me.mode === 'kick' ? 0.45 : 0.72, 0.5); } for (const { b } of life.patrol) this.car(b.kind, b.x, b.y, b.z, -b.h);
    for (const a of life.guest ? [...life.a, life.guest] : life.a) a.kind === 'car' ? this.car(a.m, a.x, 0, a.z, -a.h) : a.kind === 'bike' ? this.put(a.x, a.y, a.z, -a.h, 0.05, 0.75, 0.45) : this.person(a.x, a.y, a.z, -a.h);
    this.g.instanceCount = this.n; this.mesh.visible = this.n > 0; for (const q of [this.k, this.s]) { q.clearUpdateRanges?.(); q.addUpdateRange?.(0, this.n * 4); q.needsUpdate = true; }
  }
}
