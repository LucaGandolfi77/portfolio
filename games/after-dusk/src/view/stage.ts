/** Draws the place the rules describe. It reads the world, it never changes it. */
import * as THREE from 'three';
import * as SH from './shaders';
import { geometry, lightmap, loadKit, surfaces, type Kit, type Part } from './assets';
import type { World } from '../sim/world';
import type { Lamp } from '../sim/place';
import type { ZoneId } from '../sim/types';

export type Quality = 'low' | 'medium' | 'high';
const Q = { low: { tex: 256, sh: 512, scale: .85, msaa: 0, rain: 700, dust: 60 }, medium: { tex: 512, sh: 768, scale: 1.2, msaa: 2, rain: 1400, dust: 120 }, high: { tex: 512, sh: 1024, scale: 1.6, msaa: 4, rain: 2200, dust: 180 } };
export interface Looks { gamma: number; grain: number; warp: number; shake: number; flash: number }
interface Loaded { id: ZoneId; group: THREE.Group; chunks: { mat: THREE.ShaderMaterial; groups: string[] }[]; bytes: number; dispose: () => void }
type U = Record<string, THREE.IUniform>;
const v3 = () => new THREE.Vector3();

export class Stage {
  readonly renderer: THREE.WebGLRenderer; readonly scene = new THREE.Scene(); readonly cam = new THREE.PerspectiveCamera(66, 1, .04, 90); readonly u: U; looks: Looks = { gamma: 1, grain: 1, warp: 1, shake: 1, flash: 1 };
  zone: Loaded | null = null; models!: Kit; private parts = new Map<string, { k: Kit; p: Part; g: THREE.BufferGeometry }>(); private rt!: THREE.WebGLRenderTarget; private b1!: THREE.WebGLRenderTarget; private b2!: THREE.WebGLRenderTarget; private c1!: THREE.WebGLRenderTarget; private c2!: THREE.WebGLRenderTarget; private sh!: THREE.WebGLRenderTarget; private shCam = new THREE.PerspectiveCamera(56, 1, .12, 22);
  private quad = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3))); private qs = new THREE.Scene(); private qc = new THREE.Camera(); private mBright; private mBlur; readonly mFinal; private sky: THREE.Mesh; private rain: THREE.Mesh; private dust: THREE.Points; readonly dyn = new THREE.Group(); private cache = new Map<ZoneId, Promise<Loaded>>(); exposure = 1.4; private flash = 0; scale = 1; private low = 0; private fps = 60; private depth: THREE.ShaderMaterial; hud = { panic: 0, near: 0, lids: 1, fade: 0, fadeC: new THREE.Color(0), time: 0 }; tier: Quality; lampsNear: Lamp[] = []; info = { calls: 0, tris: 0 };

  constructor(readonly host: HTMLElement, tier: Quality) {
    this.tier = tier; this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', stencil: false, depth: false }); this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace; this.renderer.autoClear = false; this.renderer.info.autoReset = false; host.appendChild(this.renderer.domElement);
    this.u = { uEye: { value: v3() }, uFogC: { value: v3() }, uFog: { value: .03 }, uTime: { value: 0 }, uRain: { value: 0 }, uAmb: { value: v3() }, uLp: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, -99, 0, 0)) }, uLc: { value: [0, 1, 2, 3].map(v3) }, uTp: { value: v3() }, uTd: { value: new THREE.Vector3(0, 0, -1) }, uTc: { value: new THREE.Vector3(1, .95, .86) }, uTm: { value: new THREE.Matrix4() }, uTorch: { value: 0 }, uFlash: { value: 0 }, uAlb: { value: null }, uNrm: { value: null }, uShadow: { value: null }, uShadowOn: { value: 1 }, uTexel: { value: 1 / 1024 }, uWarp: { value: .012 } };
    this.quad.frustumCulled = false; this.qs.add(this.quad); const raw = (f: string, u: U) => new THREE.ShaderMaterial({ vertexShader: SH.QUAD, fragmentShader: f, uniforms: u, depthTest: false, depthWrite: false });
    this.mBright = raw(SH.BRIGHT, { tA: { value: null }, uPx: { value: new THREE.Vector2() }, uExp: { value: 1 } }); this.mBlur = raw(SH.BLUR, { tA: { value: null }, uDir: { value: new THREE.Vector2() } });
    this.mFinal = raw(SH.FINAL, { tA: { value: null }, tB: { value: null }, tC: { value: null }, uExp: { value: 1 }, uTime: this.u.uTime, uPanic: { value: 0 }, uGrain: { value: 1 }, uWarp: { value: 1 }, uLids: { value: 1 }, uFade: { value: 0 }, uGamma: { value: 1 }, uAspect: { value: 1 }, uNear: { value: 0 }, uSat: { value: .92 }, uFadeC: { value: new THREE.Color(0) } });
    this.depth = this.solid({}, ''); this.depth.fragmentShader = SH.DEPTH_FRAG;
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(70, 24, 16), new THREE.ShaderMaterial({ vertexShader: SH.GLASS_VERT, fragmentShader: SH.SKY_FRAG, uniforms: { ...this.u, uOut: { value: 1 } }, side: THREE.BackSide, depthWrite: false })); this.sky.renderOrder = -5; this.sky.frustumCulled = false; this.scene.add(this.sky);
    this.rain = this.drops(Q[tier].rain); this.dust = this.motes(Q[tier].dust); this.scene.add(this.rain, this.dust, this.dyn); this.targets(); this.resize(); addEventListener('resize', () => this.resize());
  }
  private solid(extra: U, def: string, opt: THREE.ShaderMaterialParameters = {}): THREE.ShaderMaterial {
    const d: Record<string, string> = {}; for (const k of def.split(' ')) if (k) d[k] = ''; return new THREE.ShaderMaterial({ vertexShader: SH.VERT, fragmentShader: SH.FRAG, defines: d, uniforms: { ...this.u, uLo: { value: v3() }, uExt: { value: new THREE.Vector3(1, 1, 1) }, uLs: { value: new THREE.Vector4() }, uG: { value: [v3(), v3(), v3()] }, uE: { value: [v3(), v3(), v3()] }, uGhost: { value: 0 }, uTintAll: { value: new THREE.Vector3(1, 1, 1) }, uSelf: { value: 1 }, uLm: { value: null }, ...extra }, ...opt });
  }
  private drops(n: number): THREE.Mesh { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('off', new THREE.InstancedBufferAttribute(Float32Array.from({ length: n * 3 }, () => Math.random()), 3)); g.instanceCount = n; const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: SH.RAIN_VERT, fragmentShader: SH.RAIN_FRAG, uniforms: this.u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })); m.frustumCulled = false; m.renderOrder = 8; m.visible = false; return m; }
  private motes(n: number): THREE.Points { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('off', new THREE.BufferAttribute(Float32Array.from({ length: n * 3 }, () => Math.random()), 3)); const m = new THREE.Points(g, new THREE.ShaderMaterial({ vertexShader: SH.DUST_VERT, fragmentShader: SH.DUST_FRAG, uniforms: this.u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); m.frustumCulled = false; m.renderOrder = 9; return m; }
  private targets(): void { const q = Q[this.tier]; this.sh?.dispose(); this.sh = new THREE.WebGLRenderTarget(q.sh, q.sh, { depthTexture: new THREE.DepthTexture(q.sh, q.sh, THREE.UnsignedIntType), magFilter: THREE.NearestFilter, minFilter: THREE.NearestFilter }); this.u.uShadow.value = this.sh.depthTexture; this.u.uTexel.value = 1 / q.sh; }
  resize(): void {
    const w = Math.max(2, this.host.clientWidth || innerWidth), h = Math.max(2, this.host.clientHeight || innerHeight), q = Q[this.tier], dpr = Math.min(devicePixelRatio || 1, q.scale) * this.scale; this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); this.renderer.setSize(w, h); const W = Math.round(w * dpr), H = Math.round(h * dpr);
    for (const t of [this.rt, this.b1, this.b2, this.c1, this.c2]) t?.dispose(); const half = { type: THREE.HalfFloatType, depthBuffer: false } as const; this.rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: q.msaa }); const B = (k: number) => new THREE.WebGLRenderTarget(Math.max(1, W >> k), Math.max(1, H >> k), half); this.b1 = B(2); this.b2 = B(2); this.c1 = B(4); this.c2 = B(4);
    this.cam.aspect = w / h; this.cam.fov = w > h ? 62 : 74; this.cam.updateProjectionMatrix(); this.mFinal.uniforms.uAspect.value = w / h;
  }
  async init(): Promise<void> { const s = await surfaces(Q[this.tier].tex); this.u.uAlb.value = s.alb; this.u.uNrm.value = s.nrm; this.models = await loadKit('models.adk').catch((e) => { if (import.meta.env.DEV) { console.warn(e); return null as unknown as Kit; } throw e; }); if (this.models) for (const c of this.models.head.chunks) for (const p of c.parts) this.parts.set(c.name, { k: this.models, p, g: geometry(this.models, p) }); }
  hasModel(n: string): boolean { return this.parts.has(n); }
  part(n: string) { const q = this.parts.get(n); if (!q) throw new Error(`model ${n}`); return q; }
  /** a moving object, lit by the nearest lamps and the torch */
  model(n: string, def = 'DYN', opt: THREE.ShaderMaterialParameters = {}): THREE.Mesh { const q = this.part(n), m = this.solid({}, def, opt); (m.uniforms.uLo.value as THREE.Vector3).fromArray(q.p.lo); (m.uniforms.uExt.value as THREE.Vector3).fromArray(q.p.ext); const o = new THREE.Mesh(q.g, m); this.shadowed(o); return o; }
  shadowed(o: THREE.Mesh, skin = false): void { const m = (o.material as THREE.ShaderMaterial).uniforms, d = this.solid({ uLo: m.uLo, uExt: m.uExt }, skin ? 'SKIN' : ''); d.fragmentShader = SH.DEPTH_FRAG; d.side = THREE.DoubleSide; o.userData.depth = d; }
  material(def: string, opt: THREE.ShaderMaterialParameters = {}): THREE.ShaderMaterial { return this.solid({}, def, opt); }

  load(id: ZoneId): Promise<Loaded> {
    let p = this.cache.get(id); if (p) return p;
    p = (async () => {
      const k = await loadKit(`${id}.adk`), group = new THREE.Group(), chunks: Loaded['chunks'] = [], bin: { dispose(): void }[] = []; let bytes = k.data.byteLength;
      await Promise.all(k.head.chunks.map(async (c) => { for (const p of c.parts) { const g = geometry(k, p), m = this.solid({}, p.tag === 'L' ? 'LIT' : 'VLIT'); m.uniforms.uLo.value.fromArray(p.lo); m.uniforms.uExt.value.fromArray(p.ext); m.uniforms.uLs.value.fromArray(p.ls); if (p.tag === 'L') { const t = await lightmap(`${id}-${c.name}.webp`); m.uniforms.uLm.value = t; bytes += t.image.data!.byteLength; bin.push(t); } const o = new THREE.Mesh(g, m); o.name = c.name; o.matrixAutoUpdate = false; this.shadowed(o); group.add(o); chunks.push({ mat: m, groups: c.groups }); bin.push(g, m, o.userData.depth); } }));
      return { id, group, chunks, bytes, dispose: () => bin.forEach((b) => b.dispose()) };
    })(); this.cache.set(id, p); p.catch(() => this.cache.delete(id)); return p;
  }
  async show(id: ZoneId): Promise<void> {
    const z = await this.load(id); if (this.zone === z) return; if (this.zone) this.scene.remove(this.zone.group); this.zone = z; this.scene.add(z.group); this.renderer.compile(this.scene, this.cam);
    // the house and the street stay in memory, the rest goes when it is far
    if (this.tier !== 'high') for (const [k, p] of this.cache) if (k !== id && k !== 'house') { this.cache.delete(k); void p.then((q) => q.dispose()); }
  }
  strike(v: number): void { this.flash = Math.max(this.flash, v * this.looks.flash); }

  private lampColour(l: Lamp, out: THREE.Vector3, k: number): THREE.Vector3 { const [r, g, b] = l.def.rgb; return out.set(r * r, g * g, b * b).multiplyScalar(k * l.level); }
  light(w: World, dt: number, torch: { p: THREE.Vector3; d: THREE.Vector3; on: number }): void {
    const e = w.place.def.env, u = this.u; u.uFogC.value.fromArray(e.fogc); u.uAmb.value.fromArray(e.amb); u.uFog.value += (e.fog - u.uFog.value) * .1; u.uRain.value = e.outdoor && this.zone?.id === 'street' ? .35 + .65 * w.rain : 0; if (this.zone) for (const c of this.zone.chunks) c.groups.forEach((g, i) => { const l = w.place.lamps.get(g); if (!l || i > 2) return; const k = 1.35 * (l.def.kind === 'candle' ? .9 + .1 * Math.sin(this.hud.time * 7) * Math.sin(this.hud.time * 4.3) : l.def.kind === 'tv' ? .75 + .25 * Math.sin(this.hud.time * 2.3) * Math.sin(this.hud.time * 1.3) : 1); this.lampColour(l, c.mat.uniforms.uG.value[i], k); this.lampColour(l, c.mat.uniforms.uE.value[i], l.def.kind === 'street' ? 7 : l.def.kind === 'neon' ? 1.6 : l.def.kind === 'tv' ? .9 : 3.4); });
    const near = [...w.place.lamps.values()].filter((l) => l.level > .01).map((l) => ({ l, d: Math.hypot(l.def.p[0] - w.emma.x, l.def.p[2] - w.emma.z) - l.def.r })).sort((a, b) => a.d - b.d).slice(0, 4); this.lampsNear = near.map((n) => n.l);
    for (let i = 0; i < 4; i++) { const n = near[i]; const p = u.uLp.value[i] as THREE.Vector4, c = u.uLc.value[i] as THREE.Vector3; if (!n) { c.set(0, 0, 0); p.set(0, -99, 0, 0); continue; } const seen = e.outdoor || w.place.sees(w.emma.x, w.emma.z, n.l.def.p[0], n.l.def.p[2]) ? 1 : 0; const key = n.l.def.id; const old = p.w; if (this.slots[i] !== key) { this.slots[i] = key; p.w = seen; } else p.w = old + (seen - old) * Math.min(1, dt * 5); p.set(...n.l.def.p, p.w); this.lampColour(n.l, c, n.l.def.power * .0062 * (e.outdoor ? 1 : 1.6)); }
    this.flash = Math.max(0, this.flash - dt * 1.6); u.uFlash.value = this.flash; u.uTorch.value += (torch.on - u.uTorch.value) * Math.min(1, dt * 14); (u.uTp.value as THREE.Vector3).copy(torch.p); (u.uTd.value as THREE.Vector3).copy(torch.d);
    // the eye: quick to flinch, slow to open
    const at = (d: number) => { const x = w.emma.x - Math.sin(w.emma.yaw) * d, z = w.emma.z - Math.cos(w.emma.yaw) * d; return w.place.sees(w.emma.x, w.emma.z, x, z) ? w.place.light(x, z) : w.emma.lit; };
    // the eye opens for what it looks at, not for the lamp overhead
    const lum = Math.max(w.emma.lit * .2 + at(2.5) * .28 + at(5) * .3, u.uTorch.value * .38, this.flash), want = 4.1 - 3.15 * Math.min(1, lum * 1.15); this.exposure += (want - this.exposure) * Math.min(1, dt * (want < this.exposure ? 2.2 : .45)); this.rain.visible = e.outdoor && w.rain > .02; this.sky.visible = e.outdoor || this.zone?.id === 'house';
  }
  private slots: string[] = [];
  render(dt: number): void {
    const r = this.renderer, u = this.u; r.info.reset(); u.uTime.value = this.hud.time; u.uEye.value.copy(this.cam.position); this.sky.position.copy(this.cam.position);
    u.uShadowOn.value = u.uTorch.value > .02 ? 1 : 0;
    if (u.uShadowOn.value) { const c = this.shCam; c.position.copy(u.uTp.value); c.up.set(0, 1, .001); c.lookAt(c.position.clone().add(u.uTd.value)); c.updateMatrixWorld(); (u.uTm.value as THREE.Matrix4).multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); const back: [THREE.Mesh, THREE.Material][] = [], hide: THREE.Object3D[] = []; this.scene.traverse((o) => { const m = o as THREE.Mesh; if (!(m.isMesh || (o as THREE.Points).isPoints) || !o.visible) return; if (o.userData.depth) { back.push([m, m.material as THREE.Material]); m.material = o.userData.depth; } else { o.visible = false; hide.push(o); } }); r.setRenderTarget(this.sh); r.clear(); r.render(this.scene, c); back.forEach(([m, q]) => (m.material = q)); hide.forEach((o) => (o.visible = true)); }
    r.setRenderTarget(this.rt); r.setClearColor(new THREE.Color(...(u.uFogC.value as THREE.Vector3).toArray())); r.clear(); r.render(this.scene, this.cam);
    const pass = (m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null) => { this.quad.material = m; r.setRenderTarget(to); r.render(this.qs, this.qc); };
    this.mBright.uniforms.tA.value = this.rt.texture; this.mBright.uniforms.uPx.value.set(1 / this.rt.width, 1 / this.rt.height); this.mBright.uniforms.uExp.value = this.exposure; pass(this.mBright, this.b1);
    const blur = (a: THREE.WebGLRenderTarget, b: THREE.WebGLRenderTarget, x: number, y: number) => { this.mBlur.uniforms.tA.value = a.texture; this.mBlur.uniforms.uDir.value.set(x / a.width, y / a.height); pass(this.mBlur, b); }; blur(this.b1, this.b2, 1, 0); blur(this.b2, this.b1, 0, 1); blur(this.b1, this.c1, 2, 0); blur(this.c1, this.c2, 0, 1); blur(this.c2, this.c1, 2, 0); blur(this.c1, this.c2, 0, 2);
    const f = this.mFinal.uniforms, h = this.hud; f.tA.value = this.rt.texture; f.tB.value = this.b1.texture; f.tC.value = this.c2.texture; f.uExp.value = this.exposure; f.uPanic.value = h.panic; f.uNear.value = h.near; f.uGrain.value = this.looks.grain; f.uWarp.value = this.looks.warp; f.uGamma.value = this.looks.gamma; f.uLids.value = h.lids; f.uFade.value = h.fade; f.uFadeC.value.copy(h.fadeC); pass(this.mFinal, null); this.info = { calls: r.info.render.calls, tris: r.info.render.triangles }; this.govern(dt);
  }
  /** lowers the resolution when the phone cannot keep up; a steady 30 (low power mode) is left alone */
  private govern(dt: number): void { if (dt <= 0 || dt > .25) return; this.fps += (1 / dt - this.fps) * .04; const capped = Math.abs(this.fps - 30) < 1.6; this.low = this.fps < 46 && !capped ? this.low + dt : Math.max(0, this.low - dt); if (this.low > 2.5 && this.scale > .62) { this.low = 0; this.scale = Math.max(.62, this.scale - .12); this.resize(); } }
  get rate(): number { return this.fps; }
}
