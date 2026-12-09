/* A pooled GPU point-sprite system. One for soft steam / smoke (normal blend), one for fire / plasma / sparks (additive).
 * Everything is typed arrays; emit() and update() allocate nothing. */
import * as T from '../../vendor/three.js';

const VERT = `
attribute vec4 aColor; attribute float aSize; varying vec4 vC; uniform float uScale;
void main(){ vC=aColor; vec4 mv=modelViewMatrix*vec4(position,1.0); gl_Position=projectionMatrix*mv;
  gl_PointSize=clamp(aSize*uScale/max(1.0,-mv.z),0.0,160.0); }`;
const FRAG = `
varying vec4 vC;
void main(){ vec2 p=gl_PointCoord-0.5; float d=dot(p,p)*4.0; if(d>1.0) discard; float a=pow(1.0-d,1.6)*vC.a; gl_FragColor=vec4(vC.rgb,a); }`;

export class Particles {
  constructor(max, additive) {
    this.max = max; this.head = 0;
    this.pos = new Float32Array(max * 3); this.col = new Float32Array(max * 4); this.siz = new Float32Array(max);
    this.vel = new Float32Array(max * 3); this.age = new Float32Array(max).fill(9); this.life = new Float32Array(max).fill(1);
    this.s0 = new Float32Array(max); this.s1 = new Float32Array(max); this.rgb = new Float32Array(max * 3); this.a0 = new Float32Array(max);
    this.drag = new Float32Array(max); this.grav = new Float32Array(max);
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(this.pos, 3).setUsage(T.DynamicDrawUsage));
    g.setAttribute('aColor', new T.BufferAttribute(this.col, 4).setUsage(T.DynamicDrawUsage));
    g.setAttribute('aSize', new T.BufferAttribute(this.siz, 1).setUsage(T.DynamicDrawUsage));
    this.uniforms = { uScale: { value: 800 } };
    this.mat = new T.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: this.uniforms, transparent: true, depthWrite: false,
      blending: additive ? T.AdditiveBlending : T.NormalBlending });
    this.mesh = new T.Points(g, this.mat);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = additive ? 12 : 10;
    this.geo = g;
  }
  emit(x, y, z, vx, vy, vz, life, s0, s1, r, g, b, a, drag = 0.5, grav = 0) {
    const i = this.head; this.head = (i + 1) % this.max;
    const k = i * 3;
    this.pos[k] = x; this.pos[k + 1] = y; this.pos[k + 2] = z;
    this.vel[k] = vx; this.vel[k + 1] = vy; this.vel[k + 2] = vz;
    this.rgb[k] = r; this.rgb[k + 1] = g; this.rgb[k + 2] = b;
    this.age[i] = 0; this.life[i] = life; this.s0[i] = s0; this.s1[i] = s1; this.a0[i] = a; this.drag[i] = drag; this.grav[i] = grav;
  }
  update(dt) {
    const n = this.max;
    for (let i = 0; i < n; i++) {
      const age = this.age[i];
      if (age >= this.life[i]) { this.siz[i] = 0; continue; }
      const a = age + dt; this.age[i] = a;
      const k = i * 3, d = 1 - this.drag[i] * dt;
      this.vel[k] *= d; this.vel[k + 1] = this.vel[k + 1] * d + this.grav[i] * dt; this.vel[k + 2] *= d;
      this.pos[k] += this.vel[k] * dt; this.pos[k + 1] += this.vel[k + 1] * dt; this.pos[k + 2] += this.vel[k + 2] * dt;
      const t = a / this.life[i], c = i * 4;
      this.siz[i] = this.s0[i] + (this.s1[i] - this.s0[i]) * t;
      this.col[c] = this.rgb[k]; this.col[c + 1] = this.rgb[k + 1]; this.col[c + 2] = this.rgb[k + 2];
      this.col[c + 3] = this.a0[i] * (1 - t) * Math.min(1, t * 8);
    }
    this.geo.attributes.position.needsUpdate = true; this.geo.attributes.aColor.needsUpdate = true; this.geo.attributes.aSize.needsUpdate = true;
  }
}
