/** Where the job wants you: a column of light with a ring at its foot, and arrows on the road. Three draws, only during a job. */
import * as T from '../../vendor/three.js';
import { U } from './shade.js';
import { pointAt } from '../sim/auto.js';
const N = 12, GAP = 5, TINT = 'vec3(.97,.58,.14)';
export class Beacon {
  constructor(eng) {
    this.eng = eng; const mat = (v, f, u = {}) => new T.ShaderMaterial({ glslVersion: T.GLSL3, uniforms: { uTime: U.uTime, ...u }, vertexShader: v, fragmentShader: f, transparent: true, depthWrite: false, side: T.DoubleSide });
    const col = new T.BufferGeometry(), p = [], ix = [], S = 28; for (let i = 0; i <= S; i++) { const a = i / S * Math.PI * 2; p.push(Math.cos(a), 0, Math.sin(a), Math.cos(a), 1, Math.sin(a)); if (i < S) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3); } col.setAttribute('position', new T.BufferAttribute(new Float32Array(p), 3)); col.setIndex(ix);
    this.col = new T.Mesh(col, mat('out float h; out float d; void main(){ h=position.y; vec4 w=modelMatrix*vec4(position,1.); d=distance(w.xyz,cameraPosition); gl_Position=projectionMatrix*viewMatrix*w; }', `precision highp float; in float h; in float d; uniform float uTime; out vec4 o; void main(){ float a=pow(1.-h,2.6)*(.60+.07*sin(uTime*2.2-h*9.)); o=vec4(${TINT},a*smoothstep(2.,9.,d)); }`));
    const quad = new Float32Array([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1]), flat = new T.BufferGeometry(); flat.setAttribute('position', new T.BufferAttribute(quad, 3)); flat.setIndex([0, 1, 2, 0, 2, 3]);
    this.ring = new T.Mesh(flat, mat('out vec2 q; void main(){ q=position.xz; gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.); }', `precision highp float; in vec2 q; uniform float uTime; out vec4 o; void main(){ float r=length(q),e=fwidth(r)*1.5,a=smoothstep(1.,1.-e,r)*smoothstep(.90-e,.90,r)*.85+step(r,.9)*.10*(1.+sin(r*14.-uTime*3.)); if(a<=.003)discard; o=vec4(${TINT},a); }`));
    const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.BufferAttribute(quad, 3)); g.setIndex([0, 1, 2, 0, 2, 3]); this.at = new T.InstancedBufferAttribute(new Float32Array(N * 4), 4); this.at.setUsage(T.DynamicDrawUsage); g.setAttribute('aA', this.at); this.k = new T.InstancedBufferAttribute(new Float32Array(N), 1); this.k.setUsage(T.DynamicDrawUsage); g.setAttribute('aK', this.k); g.instanceCount = 0;
    this.way = new T.Mesh(g, mat('in vec4 aA; in float aK; out vec2 q; out float k; void main(){ q=position.xz; k=aK; float c=cos(aA.w),s=sin(aA.w); vec2 p=q*vec2(.95,1.05); gl_Position=projectionMatrix*viewMatrix*vec4(aA.x+p.x*c-p.y*s,aA.y,aA.z+p.x*s+p.y*c,1.); }', `precision highp float; in vec2 q; in float k; out vec4 o; void main(){ float y=q.y-abs(q.x)*.85+.42,e=fwidth(y); float a=smoothstep(-.3-e,-.3,y)*smoothstep(.3+e,.3,y)*smoothstep(1.,.94,abs(q.x)); if(a<=0.)discard; o=vec4(${TINT},a*k); }`));
    for (const o of [this.ring, this.way]) Object.assign(o.material, { polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }); [this.ring, this.way, this.col].forEach((o, i) => { o.frustumCulled = false; o.renderOrder = 7 + i; o.visible = false; eng.scene.add(o); });
  }
  /** j: the jobs. alt: how high the traveller is; from the air the road arrows say nothing. */
  update(j, b) {
    const g = j.on && j.goal, W = this.eng.world; this.col.visible = this.ring.visible = !!g; this.way.visible = !!(g && j.path) && !(b.alt > 6); if (!g) return;
    const r = g.car ? 2.4 : g.r, y = W.groundY(g.x, g.z), R = this.ring; R.position.set(g.x, y + 0.06, g.z); R.scale.set(r, 1, r); this.col.position.set(g.x, y, g.z); this.col.scale.set(0.9, g.car ? 7 : 14, 0.9); if (!this.way.visible) return;
    let n = 0; const s0 = Math.ceil((j.s + 5) / GAP) * GAP; for (let i = 0; i < N; i++) { const s = s0 + i * GAP; if (s > j.path.len - r - 1) break; const q = pointAt(j.path, s), f = Math.min(1, (s - j.s - 4) / 4) * (1 - (s - j.s) / (N * GAP + 6)); this.at.array.set([q.x, W.groundY(q.x, q.z) + 0.05, q.z, Math.atan2(q.dx, -q.dz)], n * 4); this.k.array[n++] = 0.9 * Math.max(0, f); } this.way.geometry.instanceCount = n; this.at.needsUpdate = this.k.needsUpdate = true;
  }
}
