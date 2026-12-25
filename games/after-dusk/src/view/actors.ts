/** The unanswered, and how they move: bones posed by code, held for a few frames at a time so they never look filmed. */
import * as THREE from 'three';
import type { Stage } from './stage';
import type { Shade } from '../sim/shades';
import type { ShadeKind } from '../sim/types';
import * as SH from './shaders';

export class Rig {
  readonly mesh: THREE.SkinnedMesh; readonly bones: Record<string, THREE.Bone> = {}; readonly mat: THREE.ShaderMaterial;
  constructor(stage: Stage, name: string, def: string, opt: THREE.ShaderMaterialParameters = {}) {
    const q = stage.part(name), m = stage.material(`SKIN ${def}`, opt); m.uniforms.uLo.value.fromArray(q.p.lo); m.uniforms.uExt.value.fromArray(q.p.ext); this.mat = m; m.uniforms.uWarp = { value: 0 }; const list = q.p.bones!.map((b) => { const o = new THREE.Bone(); o.name = b.name; o.position.fromArray(b.p); this.bones[b.name] = o; return o; }); q.p.bones!.forEach((b, i) => { if (b.parent >= 0) list[b.parent].add(list[i]); });
    this.mesh = new THREE.SkinnedMesh(q.g, m); this.mesh.add(list[0]); list[0].updateMatrixWorld(true); this.mesh.bind(new THREE.Skeleton(list), new THREE.Matrix4()); this.mesh.frustumCulled = false; stage.shadowed(this.mesh, true);
  }
  set(n: string, x: number, y = 0, z = 0): void { this.bones[n]?.rotation.set(x, y, z); }
}
/** colour of the held pose: rest rotation is zero for every joint */
export class Actor {
  readonly group = new THREE.Group(); private rig: Rig | null = null; private stain: THREE.Mesh[] = []; private pose = 0; private held = 0; ghost = 0; dead = 0; private phase = Math.random() * 9; private sx = 0; private sz = 0; private syaw = 0; private init = false;
  constructor(private stage: Stage, readonly kind: ShadeKind) {
    if (kind === 'spill') { for (let i = 0; i < 2; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ vertexShader: SH.GLASS_VERT, fragmentShader: SH.STAIN_FRAG.replace('vU - .5', 'vU / vec2(2.6) - .5'), uniforms: { ...stage.u, uDir: { value: new THREE.Vector2(0, 1) }, uAlpha: { value: .97 }, uSeed: { value: Math.random() * 50 } }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, side: THREE.DoubleSide })); m.scale.setScalar(2.6); m.renderOrder = 3; this.stain.push(m); this.group.add(m); } this.stain[0].rotation.x = -Math.PI / 2; this.stain[0].position.y = .02; this.stain[1].visible = false; }
    else { this.rig = new Rig(stage, kind, 'DYN SHADE'); this.group.add(this.rig.mesh); }
    stage.dyn.add(this.group);
  }
  update(s: Shade | null, t: number, dt: number, wall?: { x: number; z: number; ax: 'x' | 'z'; s: number } | null, torch = false): void {
    if (s) { if (!this.init) { this.sx = s.x; this.sz = s.z; this.syaw = s.yaw; this.init = true; } this.ghost += (1 - this.ghost) * Math.min(1, dt * 2.2); } else { this.ghost -= dt * 1.6; if (this.ghost <= 0) this.dead = 1; }
    this.held -= dt; const step = this.held <= 0; if (step) this.held = s?.mode === 'hunt' ? .05 : .085; if (s && step) { this.sx = s.x; this.sz = s.z; this.syaw = s.yaw; } this.group.position.set(this.sx, 0, this.sz);
    if (this.kind === 'spill') {
      const m = this.stain[0], w = this.stain[1], u = (m.material as THREE.ShaderMaterial).uniforms; const a = this.syaw; const dir = u.uDir.value as THREE.Vector2; dir.lerp(new THREE.Vector2(-Math.sin(a), Math.cos(a)), .2); u.uAlpha.value = .97 * this.ghost * (s ? Math.max(.25, 1 - s.burn * .5) : 1); m.scale.setScalar(2.6 * (.75 + .25 * this.ghost) * (s && s.mode === 'burn' ? .8 : 1));
      if (wall) { w.visible = true; w.position.set(wall.ax === 'x' ? 0 : wall.x - this.sx, 1.25, wall.ax === 'x' ? wall.z - this.sz : 0); w.rotation.y = wall.ax === 'x' ? 0 : Math.PI / 2; w.scale.set(1.9, 2.6, 1); const q = (w.material as THREE.ShaderMaterial).uniforms; q.uDir.value.set(0, 1); q.uAlpha.value = u.uAlpha.value * wall.s; } else w.visible = false; return;
    }
    const r = this.rig!; r.mat.uniforms.uGhost.value = this.ghost; this.group.rotation.y = this.syaw; if (!step) return; this.pose += (s?.moving ?? 0) * this.held * 2.2; const p = this.pose * 2.6, k = Math.min(1, (s?.moving ?? 0) / 1.2), n = (f: number, o = 0) => Math.sin(t * f + this.phase + o) * .6 + Math.sin(t * f * 2.7 + o * 3) * .4;
    if (this.kind === 'waiting') {   // it does not walk: it is a little nearer, and has just stopped moving
      const seen = Math.min(1, (s?.seen ?? 0) * .5); r.set('spine', -.05 + n(.5) * .03, 0, n(.3) * .03); r.set('neck', .35 - seen * .75, n(.4, 2) * .1, n(.7) * .06 + seen * .25); r.set('head', .3 - seen * .5, 0, seen * .35); r.set('armL', .06 + k * Math.sin(p) * .12 - seen * .35, 0, -.05); r.set('armR', .05 - k * Math.sin(p) * .12 - seen * .22, 0, .05); r.set('foreL', -.1 - seen * .5, 0, n(1.3) * .04); r.set('foreR', -.12 - seen * .35, 0, n(1.1, 4) * .04); r.set('handL', -.2, 0, n(3) * .12); r.set('handR', -.2, 0, n(3.3, 1) * .12);
    } else if (this.kind === 'receiver') {
      const hunt = s?.mode === 'hunt', listen = s?.mode === 'listen' ? 1 : 0; r.set('hip', hunt ? -.45 : -.06, Math.sin(p) * .1 * k, 0); r.set('spine', hunt ? -.3 : .08, 0, n(.4) * .05); r.set('chest', 0, listen * n(.9) * .7, 0); r.set('neck', 0, n(.6, 1) * .15 + listen * .5, .12 + n(.5) * .08 - listen * .3); r.set('head', n(2.2) * .05, 0, n(1.7) * .07); r.set('legL', Math.sin(p) * .75 * k, 0, 0); r.set('kneeL', Math.max(0, -Math.cos(p)) * -1.1 * k, 0, 0); r.set('legR', -Math.sin(p) * .75 * k, 0, 0); r.set('kneeR', Math.max(0, Math.cos(p)) * -1.1 * k, 0, 0); r.set('armR', -Math.sin(p) * .5 * k - (hunt ? .9 : 0), 0, .1 + n(.8) * .06); r.set('foreR', hunt ? -.7 : -.25, 0, 0); r.set('handR', n(4) * .2, 0, 0); r.set('foreL', n(1.2, 2) * .05, 0, 0); r.set('handL', 0, 0, n(5) * .12); r.bones.hip.position.y = .98 - (hunt ? .16 : 0) + Math.abs(Math.sin(p)) * .03 * k;
    } else {   // back first, on its toes, telephone at the ear
      r.set('legL', -Math.sin(p) * .35 * k); r.set('legR', Math.sin(p) * .35 * k); r.set('spine', .04, 0, n(.35) * .03); r.set('neck', .1, 0, n(.5) * .06 - .1); r.set('head', .12, n(.25) * .12, -.12); r.set('foreR', n(.9) * .03, 0, 0); r.set('armL', n(.6) * .05, 0, 0); r.set('handL', n(3) * .15, 0, 0);
    }
    r.mat.uniforms.uWarp.value = torch ? .012 : .005;
  }
  remove(): void { this.stage.dyn.remove(this.group); this.rig?.mat.dispose(); this.stain.forEach((m) => { m.geometry.dispose(); (m.material as THREE.Material).dispose(); }); }
}
