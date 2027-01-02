/** The halo round anything lit at night: street lamps, lanterns, signs, the lights of the cars. One draw for all of them, wider in fog and rain. */
import * as T from '../../vendor/three.js';
import { U } from './shade.js';
const CAP = 260, FAR = 150, WARM = [1, 0.70, 0.36], PALE = [1, 0.86, 0.66], HEAD = [1, 0.90, 0.72], TAIL = [1, 0.10, 0.06];
/* where the lamps sit on each car, measured on the models: [half width, height, how far ahead] in front, then the same behind */
export const LIGHTS = { city: [0.58, 0.68, 1.62, 0.62, 0.81, 1.77], small: [0.63, 0.67, 1.74, 0.65, 0.81, 1.96], saloon: [0.63, 0.68, 1.99, 0.68, 0.81, 2.24], wagon: [0.63, 0.68, 1.99, 0.68, 0.81, 2.25], suv: [0.62, 0.86, 1.84, 0.69, 0.92, 2.10], van: [0.61, 0.80, 1.82, 0.75, 0.96, 2.25] };
const V = `in vec4 aA; in vec4 aC; uniform float uNight,uFogD; out vec2 q; flat out vec4 c; void main(){ q=position.xy; vec3 v=aA.xyz-cameraPosition; float d=length(v); v/=max(d,.01); vec3 s=normalize(cross(v,vec3(0,1,0))),h=cross(s,v); float haze=min(uFogD*45.,1.); c=vec4(aC.rgb,aC.a*smoothstep(.35,.95,uNight)*smoothstep(.6,2.5,d)*smoothstep(${FAR}.,${FAR - 40}.,d)*exp(-d*uFogD*.7)*1.25); float r=aA.w*(1.+1.1*haze)*(1.+d*.008); gl_Position=projectionMatrix*viewMatrix*vec4(aA.xyz-v*min(.35,d*.3)+(s*q.x+h*q.y)*r,1.); if(c.a<.004)gl_Position=vec4(2.,2.,2.,1.); }`;
const F = `precision highp float; in vec2 q; flat in vec4 c; out vec4 o; void main(){ float d=length(q); if(d>=1.)discard; float k=1.-d; o=vec4(mix(c.rgb,vec3(1.,.97,.9)*max(c.r,c.g),.5*pow(k,8.)*step(.3,c.g))*(k*k*k*.55+pow(k,9.)*.6)*c.a,1.); }`;
export class Glow {
  constructor(eng, set, venues = []) {
    this.eng = eng; const g = this.g = new T.InstancedBufferGeometry(), at = (k) => { const q = new T.InstancedBufferAttribute(new Float32Array(CAP * 4), 4); q.setUsage(T.DynamicDrawUsage); g.setAttribute(k, q); return q; }; g.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); this.a = at('aA'); this.c = at('aC'); this.n = this.base = 0; g.instanceCount = 0; this.x = 1e9; this.z = 0;
    this.mesh = new T.Mesh(g, new T.ShaderMaterial({ glslVersion: T.GLSL3, uniforms: { uNight: U.uNight, uFogD: U.uFogD }, vertexShader: V, fragmentShader: F, transparent: true, depthWrite: false, side: T.DoubleSide })); this.mesh.material.blending = 2;   // additive
    this.mesh.renderOrder = 10; this.mesh.frustumCulled = false; this.mesh.visible = false; eng.scene.add(this.mesh);
    /* where the bulbs are in the models of blender/life.py: .80 out and 4.26 up on the wall, 1.15 out and 6.97 up on the post */
    const arm = (o, out, up, r, c, k) => ({ x: o.x + Math.sin(o.yaw) * out * o.s, y: (o.y || 0) + up * o.s, z: o.z + Math.cos(o.yaw) * out * o.s, r, c, k });
    this.still = [...(set.things.lantern || []).map((o) => arm(o, 0.80, 4.26, 1.25, WARM, 0.62)), ...(set.things.lamp || []).map((o) => arm(o, 1.15, 6.95, 1.7, PALE, 0.60)), ...venues.map((v) => ({ x: v.x + v.nx * 0.5, y: 2.9, z: v.z + v.nz * 0.5, r: 2.3, c: WARM, k: 0.20 }))];
  }
  put(x, y, z, r, c, k) { if (this.n >= CAP) return; const i = this.n++ * 4; this.a.array.set([x, y, z, r], i); this.c.array.set([c[0], c[1], c[2], k], i); }
  /** Two lamps in front and two behind, each seen only from its own side. */
  car(kind, b, brake) {
    const [w, u, L, W, H, B] = LIGHTS[kind], fx = Math.sin(b.h), fz = -Math.cos(b.h), e = this.eng.cam.position, dx = e.x - b.x, dz = e.z - b.z, d = Math.hypot(dx, dz) || 1, f = (dx * fx + dz * fz) / d; if (d > FAR) return;
    for (const q of [-1, 1]) { if (f > 0.1) this.put(b.x + fx * L - fz * w * q, (b.y || 0) + u, b.z + fz * L + fx * w * q, 1.15, HEAD, 0.95 * Math.min(1, (f - 0.1) * 1.8)); else if (f < -0.1) this.put(b.x - fx * B - fz * W * q, (b.y || 0) + H, b.z - fz * B + fx * W * q, brake ? 0.75 : 0.5, TAIL, (brake ? 0.8 : 0.4) * Math.min(1, (-f - 0.1) * 2)); }
  }
  update(life, me) {
    if (!(U.uNight.value > 0.35)) { this.mesh.visible = false; return; } const far = this.eng.tier ? FAR : 80;
    if (Math.hypot(me.x - this.x, me.z - this.z) > 4) { this.x = me.x; this.z = me.z; this.n = 0; const near = []; for (const o of this.still) { const d = Math.hypot(o.x - me.x, o.z - me.z); if (d < far) near.push([d, o]); } near.sort((a, b) => a[0] - b[0]); for (const [, o] of near.slice(0, CAP - 60)) this.put(o.x, o.y, o.z, o.r, o.c, o.k); this.base = this.n; }
    this.n = this.base; if (me.k.car && !me.unseen) this.car(me.kind, me, me.brake > 0.1); for (const { b } of life.patrol) this.car(b.kind, b, b.brake > 0.1); for (const a of life.a) if (a.kind === 'car') this.car(a.m, a, a.brake);
    this.g.instanceCount = this.n; this.mesh.visible = this.n > 0; for (const q of [this.a, this.c]) { q.clearUpdateRanges?.(); q.addUpdateRange?.(0, this.n * 4); q.needsUpdate = true; }
  }
}
