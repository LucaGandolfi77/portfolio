/* Loading, light and the one material: painted wood that knows cloth, brass, leaves and candlelight. */
import * as T from '../../vendor/three.js';
import { bytes } from '../net.js';
export { T };

export const U = { uTime: { value: 0 }, uLens: { value: new T.Vector2(0, 0) }, uFlat: { value: 0 }, uWind: { value: 1 }, uNight: { value: 0 } };
const VERT_HEAD = `attribute vec4 aPaint; varying vec4 vPaint; varying vec3 vObj; uniform float uTime, uWind;\n`;
const FRAG_HEAD = `varying vec4 vPaint; varying vec3 vObj; uniform float uTime, uNight; uniform vec2 uLens;
float h3(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float vn(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
`;
/* The two pairs of glasses tint what is drawn: rose and gold for Pangloss, cold slate for Martin. */
const LENS = `
  { vec3 c=gl_FragColor.rgb; float l=dot(c,vec3(.3,.59,.11));
    vec3 a=mix(c,vec3(l),.25)*vec3(1.16,.98,.80)+vec3(.07,.035,.01); vec3 b=mix(c,vec3(l),.72)*vec3(.70,.80,.94);
    c=mix(c,a,uLens.x); c=mix(c,b,uLens.y); gl_FragColor.rgb=c; }`;
export function material(o = {}) {
  const m = new T.MeshStandardMaterial({ roughness: .8, metalness: 0, side: o.side ?? T.DoubleSide, transparent: !!o.transparent, opacity: o.opacity ?? 1 });
  if (o.shadowSide !== undefined) m.shadowSide = o.shadowSide;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U); s.uniforms.uTint = m.userData.tint = m.userData.tint || { value: new T.Vector4(1, 1, 1, 0) };
    s.vertexShader = VERT_HEAD + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vPaint=aPaint; vObj=position; float kd=floor(aPaint.w*255.+.5);
      if(kd==3.){ vec4 w=modelMatrix*vec4(position,1.); float q=uTime*1.3+w.x*.9+w.z*.7; transformed.x+=sin(q)*.018*uWind; transformed.y+=sin(q*1.7+2.)*.008*uWind; }`);
    s.fragmentShader = FRAG_HEAD + 'uniform vec4 uTint;\n' + s.fragmentShader
      .replace('#include <color_fragment>', `vec3 pc=vPaint.rgb; pc=mix(pc/12.92,pow((pc+.055)/1.055,vec3(2.4)),step(.04045,pc)); float kd=floor(vPaint.w*255.+.5);
        float g=vn(vObj*vec3(38.,7.,38.))*.6+vn(vObj*vec3(90.,16.,90.))*.4; if(kd==5.) g=vn(vObj*70.); pc*=.90+.20*g; pc=mix(pc,uTint.rgb,uTint.w); diffuseColor.rgb*=pc;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=roughness; if(kd==1.) roughnessFactor=.32; if(kd==2.) roughnessFactor=.36; if(kd==5.) roughnessFactor=.96; if(kd==6.) roughnessFactor=.25;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=kd==2.?.35:0.;')
      .replace('#include <emissivemap_fragment>', `if(kd==4.) totalEmissiveRadiance+=pc*(.55+.9*uNight); if(kd==3.) totalEmissiveRadiance+=pc*.10; if(kd==2.) totalEmissiveRadiance+=pc*.16;`)
      .replace('#include <dithering_fragment>', `#include <dithering_fragment>${LENS}`);
  };
  return m;
}
export const WOOD = material();
const shared = { solid: WOOD };

const cache = new Map();
/** Reads one .bin: returns { names, make(id) }. Geometry is shared by every copy. */
export function load(name, tell) {
  if (!cache.has(name)) cache.set(name, bytes(new URL(`../../models/${name}.bin`, import.meta.url), tell).then(parse).catch((e) => { cache.delete(name); throw e; }));
  return cache.get(name);
}
function parse(buf) {
  const n = new DataView(buf).getUint32(0, true), J = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), v0 = 4 + n, i0 = v0 + J.vb, by = new Map(), kids = new Map();
  for (const d of J.nodes) {
    by.set(d.n, d); if (d.p) (kids.get(d.p) || kids.set(d.p, []).get(d.p)).push(d.n); if (!d.v) continue;
    const [a, c] = d.v, S = new Int16Array(buf, v0 + a * 16, c * 8), B = new Uint8Array(buf, v0 + a * 16, c * 16), P = new Float32Array(c * 3), N = new Int8Array(c * 4), K = new Uint8Array(c * 4), f = d.s / 32767;
    for (let i = 0; i < c; i++) { for (let k = 0; k < 3; k++) { P[i * 3 + k] = S[i * 8 + k] * f; N[i * 4 + k] = B[i * 16 + 8 + k]; K[i * 4 + k] = B[i * 16 + 12 + k]; } K[i * 4 + 3] = B[i * 16 + 11]; }
    const g = d.geo = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 4, true)); g.setAttribute('aPaint', new T.BufferAttribute(K, 4, true));
    g.setIndex(new T.BufferAttribute(d.w ? new Uint32Array(buf.slice(i0 + d.i[0], i0 + d.i[0] + d.i[1] * 4)) : new Uint16Array(buf.slice(i0 + d.i[0], i0 + d.i[0] + d.i[1] * 2)), 1)); g.computeBoundingSphere();
  }
  const make = (id, at = null) => {
    const d = by.get(id); if (!d) throw new Error('no model ' + id);
    const o = d.geo ? new T.Mesh(d.geo, shared.solid) : new T.Group(); o.name = id; o.userData.tag = d.g; if (d.geo) { o.castShadow = o.receiveShadow = true; }
    const q = d.p && by.get(d.p); o.position.set(d.t[0] - (at && q ? q.t[0] : 0), d.t[1] - (at && q ? q.t[1] : 0), d.t[2] - (at && q ? q.t[2] : 0));
    for (const k of kids.get(id) || []) o.add(make(k, 1)); return o;
  };
  return { names: [...by.keys()], roots: J.nodes.filter((d) => !d.p).map((d) => d.n), has: (id) => by.has(id), make };
}
export const dispose = (o) => { o.removeFromParent(); };

/* ---------- the stage ---------- */
export class Stage {
  constructor(canvas) {
    this.canvas = canvas; const r = this.r = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; r.toneMapping = T.NeutralToneMapping; r.toneMappingExposure = 1.14;
    this.scene = new T.Scene(); this.cam = new T.PerspectiveCamera(30, 1, .5, 120);
    this.hemi = new T.HemisphereLight('#fff1da', '#8a6f5a', 1.55); this.sun = new T.DirectionalLight('#ffe2b4', 2.6); this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.bias = -.0004; this.sun.shadow.normalBias = .03; this.sun.shadow.radius = 3;
    this.fill = new T.DirectionalLight('#ffe0c4', .95); this.fill.position.set(.5, .35, 1.4); this.scene.add(this.hemi, this.sun, this.sun.target, this.fill); this.area(8, [0, 0, 0]); this.dpr = Math.min(devicePixelRatio || 1, 2); this.ms = 16; this.frames = 0; this.view = { x: 0, y: 0, w: 1, h: 1 };
  }
  area(s, c) { const k = this.sun.shadow.camera; Object.assign(k, { left: -s, right: s, top: s, bottom: -s, near: 1, far: s * 5 }); k.updateProjectionMatrix(); this.sun.target.position.set(...c); this.span = s; this.sunAt(this.dir || [-.55, .75, .5]); }
  sunAt(d) { this.dir = d; const v = new T.Vector3(...d).normalize().multiplyScalar(this.span * 2.4).add(this.sun.target.position); this.sun.position.copy(v); }
  /** The free part of the screen: what the interface leaves to the picture. */
  size(w, h, free) { if (w !== this.w || h !== this.h) this.off = null; this.w = w; this.h = h; this.free = free || { x: 0, y: 0, w, h }; this.r.setPixelRatio(this.dpr); this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.fit(); }
  /** Looks at `at` from direction `from`, so that a box `wide` x `tall` fills the free area. */
  frame(o) { this.shot = { at: [0, 1, 0], from: [0, .35, 1], wide: 6, tall: 6, fov: 30, ...o }; this.fit(); }
  fit() {
    const s = this.shot; if (!s || !this.w) return; const c = this.cam, f = this.free, t = Math.tan((s.fov * Math.PI) / 360); c.fov = s.fov; c.aspect = this.w / this.h;
    const d = Math.max((s.tall / 2) / (t * f.h / this.h), (s.wide / 2) / (t * c.aspect * f.w / this.w)); this.dist = d;
    this.goal = { p: new T.Vector3(...s.from).normalize().multiplyScalar(d).add(new T.Vector3(...s.at)), a: new T.Vector3(...s.at) };
    this.offTo = [-(f.x + f.w / 2 - this.w / 2), -(f.y + f.h / 2 - this.h / 2)]; if (!this.off || s.cut) this.off = [...this.offTo]; c.setViewOffset(this.w, this.h, ...this.off, this.w, this.h); c.near = Math.max(.3, d * .1); c.far = d + 90; c.updateProjectionMatrix();
    if (!this.pos || s.cut) { this.pos = this.goal.p.clone(); this.aim = this.goal.a.clone(); s.cut = false; }
  }
  render(dt) {
    U.uTime.value += dt; if (this.goal) { const k = 1 - Math.exp(-dt * 3.2); if (this.off && Math.hypot(this.off[0] - this.offTo[0], this.off[1] - this.offTo[1]) > .1) { this.off = this.off.map((v, i) => v + (this.offTo[i] - v) * k); this.cam.setViewOffset(this.w, this.h, ...this.off, this.w, this.h); } this.pos.lerp(this.goal.p, k); this.aim.lerp(this.goal.a, k); this.cam.position.copy(this.pos); if (this.sway) this.cam.position.add(this.sway); this.cam.lookAt(this.aim); }
    this.r.render(this.scene, this.cam);
  }
  /** Fewer pixels when the phone cannot keep up, never fewer than one per point. */
  pace(ms) { this.ms += (ms - this.ms) * .05; if (++this.frames < 90) return; if (this.ms > 22 && this.dpr > 1) { this.dpr = Math.max(1, this.dpr - .25); this.frames = 0; this.ms = 16; this.r.setPixelRatio(this.dpr); this.r.setSize(this.w, this.h, false); } }
  pick(x, y, list) { const n = new T.Vector2((x / this.w) * 2 - 1, 1 - (y / this.h) * 2); (this.ray ||= new T.Raycaster()).setFromCamera(n, this.cam); return this.ray.intersectObjects(list, true); }
  /** Where a finger points on the horizontal plane y (or the vertical plane z). */
  ground(x, y, h = 0, wall = false) { const n = new T.Vector2((x / this.w) * 2 - 1, 1 - (y / this.h) * 2), r = (this.ray ||= new T.Raycaster()); r.setFromCamera(n, this.cam); const p = new T.Plane(wall ? new T.Vector3(0, 0, 1) : new T.Vector3(0, 1, 0), -h); return r.ray.intersectPlane(p, new T.Vector3()); }
  screen(v) { const p = (v.isVector3 ? v.clone() : new T.Vector3(...v)).project(this.cam); return { x: (p.x + 1) / 2 * this.w, y: (1 - p.y) / 2 * this.h, z: p.z }; }
}
