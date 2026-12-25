/** Emma's hands and her telephone: poses blended in code, a screen that shows the real call, battery and signal. */
import * as THREE from 'three';
import type { Stage } from './stage';
import { Rig } from './actors';

type Curl = [number, number, number];
interface Pose { p: [number, number, number]; r: [number, number, number]; f: [Curl, Curl, Curl, Curl]; t: [number, number, number, number]; w: number }
const same = (a: number, b: number, c: number): Pose['f'] => [[a, b, c], [a, b, c], [a, b, c], [a, b, c]];
// right hand: palm to her, the telephone across it
const HOLD: Pose['f'] = [[-.02, -.10, -.08], [-.02, -.14, -.10], [-.04, -.2, -.14], [-.08, -.3, -.2]];
export const RIGHT: Record<string, Pose> = {
  down: { p: [.21, -.47, -.30], r: [-.75, 3.0, .42], f: HOLD, t: [-.2, .1, -.35, -.2], w: 0 },
  torch: { p: [.125, -.245, -.38], r: [-.12, 3.05, .30], f: HOLD, t: [-.62, -.1, -.5, -.25], w: 0 },
  look: { p: [.075, -.205, -.36], r: [-.30, 3.10, .30], f: HOLD, t: [-.62, -.1, -.5, -.25], w: 0 },
  ear: { p: [.245, -.175, -.215], r: [.10, 1.95, .30], f: HOLD, t: [-.2, .1, -.3, -.2], w: 0 },
  land: { p: [.25, -.20, -.22], r: [.10, 1.95, .30], f: same(-.75, -1.1, -.7), t: [-.3, .1, -.5, -.3], w: 0 },
};
export const LEFT: Record<string, Pose> = {
  away: { p: [-.24, -.62, -.28], r: [-.5, 0, -.3], f: same(-.3, -.4, -.3), t: [-.1, 0, -.1, -.1], w: 0 },
  reach: { p: [-.09, -.19, -.47], r: [-.75, -.15, -.22], f: [[-.12, -.2, -.12], [-.05, -.2, -.1], [-.1, -.25, -.15], [-.2, -.35, -.2]], t: [0, .1, -.1, 0], w: 0 },
  chest: { p: [-.05, -.30, -.27], r: [-.25, 2.9, 1.15], f: same(-.12, -.22, -.15), t: [-.05, 0, -.1, 0], w: 0 },
  hold: { p: [-.16, -.26, -.44], r: [-.5, -.2, -.35], f: same(-.6, -.9, -.6), t: [-.3, 0, -.3, -.2], w: 0 },
};
const E = new THREE.Euler(), QA = new THREE.Quaternion();
class Hand {
  private q = new THREE.Quaternion(); private f: number[][] = same(-.3, -.4, -.3).map((c) => [...c]); private t = [0, 0, 0, 0]; readonly root = new THREE.Group();
  constructor(readonly rig: Rig, first: Pose) { this.root.add(rig.mesh); this.root.position.fromArray(first.p); this.q.setFromEuler(E.set(...first.r, 'YXZ')); }
  to(p: Pose, k: number, sway: THREE.Vector3, tremble: number, time: number): void {
    const g = this.root.position; g.x += (p.p[0] + sway.x - g.x) * k; g.y += (p.p[1] + sway.y - g.y) * k; g.z += (p.p[2] + sway.z - g.z) * k; this.q.slerp(QA.setFromEuler(E.set(...p.r, 'YXZ')), k); this.root.quaternion.copy(this.q);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { this.f[i][j] += (p.f[i][j] - this.f[i][j]) * k; this.rig.set(`f${i}${j}`, this.f[i][j] + tremble * Math.sin(time * (9 + i * 2.3) + i * 2 + j) * .05); }
    for (let i = 0; i < 4; i++) this.t[i] += (p.t[i] - this.t[i]) * k; this.rig.set('t0', this.t[0], 0, this.t[1]); this.rig.set('t1', this.t[2], 0, 0); this.rig.set('t2', this.t[3], 0, 0);
  }
}
export interface ScreenState { name: string; sub: string; battery: number; signal: number; clock: string; ringing: boolean; talking: boolean; torch: boolean; secs: number }
export class Hands {
  readonly group = new THREE.Group(); private r: Hand; private l: Hand; private phone = new THREE.Group(); private set: THREE.Mesh; private cv = document.createElement('canvas'); private tx: THREE.CanvasTexture; private last = ''; readonly led = new THREE.Vector3(); mirror = false; private sway = new THREE.Vector3();
  constructor(stage: Stage) {
    this.r = new Hand(new Rig(stage, 'handR', 'DYN'), RIGHT.down); this.l = new Hand(new Rig(stage, 'handL', 'DYN'), LEFT.away); const b = stage.model('smartphone'); this.cv.width = 160; this.cv.height = 340; this.tx = new THREE.CanvasTexture(this.cv); this.tx.flipY = true;
    const s = new THREE.Mesh(stage.part('screen').g.clone(), new THREE.ShaderMaterial({ uniforms: { t: { value: this.tx }, k: { value: .55 } }, vertexShader: 'uniform vec3 lo, ex; varying vec2 v; void main() { v = position.xy; vec3 p = vec3(-.0325, -.069, .0046) + vec3(position.xy, 0.) * vec3(.065, .138, 1.); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }', fragmentShader: 'uniform sampler2D t; uniform float k; varying vec2 v; void main() { vec3 c = texture2D(t, v).rgb; gl_FragColor = vec4(c * c * k, 1.); }' })); s.frustumCulled = false;
    this.phone.add(b, s); this.phone.position.set(.004, .055, -.034); this.phone.rotation.set(0, Math.PI, .30, 'YXZ'); this.r.root.add(this.phone); this.set = stage.model('handset'); this.set.position.set(0, .05, -.035); this.set.rotation.set(0, 0, 1.5); this.r.root.add(this.set); this.set.visible = false; this.group.add(this.r.root, this.l.root); for (const m of [this.r.rig.mesh, this.l.rig.mesh, b, this.set]) delete m.userData.depth; stage.cam.add(this.group); stage.scene.add(stage.cam);
  }
  update(dt: number, o: { right: keyof typeof RIGHT; left: keyof typeof LEFT; land: boolean; bob: number; bobAmp: number; panic: number; time: number; lagX: number; lagY: number; narrow: boolean }): void {
    this.sway.set(Math.sin(o.bob) * .006 * o.bobAmp + o.lagX * .05, -Math.abs(Math.cos(o.bob)) * .009 * o.bobAmp + o.lagY * .04 + Math.sin(o.time * 1.4) * .002, 0); const tr = Math.max(0, o.panic - .35) * 1.6; this.sway.x += Math.sin(o.time * 23) * .0012 * tr; this.sway.y += Math.sin(o.time * 27 + 1) * .0012 * tr; const k = Math.min(1, dt * 7);
    this.r.to(RIGHT[o.right], k, this.sway, tr, o.time); this.l.to(LEFT[o.left], Math.min(1, dt * 5.5), this.sway, tr, o.time + 5); this.phone.visible = !o.land; this.set.visible = o.land; this.group.scale.set(this.mirror ? -1 : 1, 1, 1); this.group.position.x = o.narrow ? (o.right === 'ear' || o.right === 'land' ? 0 : o.right === 'torch' ? -.16 : -.125) : 0;
  }
  screen(s: ScreenState): void {
    const key = JSON.stringify(s); if (key === this.last) return; this.last = key; const x = this.cv.getContext('2d')!, W = 160, H = 340; x.fillStyle = s.ringing ? '#0f2a24' : '#0a0f16'; x.fillRect(0, 0, W, H); const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(120,150,170,.28)'); g.addColorStop(1, 'rgba(20,30,40,0)'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    x.fillStyle = '#dfe8ea'; x.font = '600 13px system-ui'; x.textAlign = 'left'; x.fillText(s.clock, 10, 18); for (let i = 0; i < 4; i++) { x.globalAlpha = s.signal * 4 > i + .3 ? 1 : .25; x.fillRect(100 + i * 5, 18 - 3 - i * 2.5, 3.5, 3 + i * 2.5); } x.globalAlpha = 1; x.strokeStyle = '#dfe8ea'; x.lineWidth = 1.2; x.strokeRect(126, 8, 22, 10); x.fillStyle = s.battery < 15 ? '#e2664a' : '#dfe8ea'; x.fillRect(128, 10, 18 * s.battery / 100, 6); x.textAlign = 'center'; x.fillStyle = '#eef4f4';
    if (s.name) { x.beginPath(); x.arc(80, 110, 34, 0, 7); x.fillStyle = 'rgba(210,225,225,.16)'; x.fill(); x.fillStyle = '#eef4f4'; x.font = '500 34px system-ui'; x.fillText(s.name[0], 80, 122); x.font = '500 20px system-ui'; x.fillText(s.name, 80, 178); x.font = '12px system-ui'; x.fillStyle = '#a9bcbc'; x.fillText(s.talking ? `${Math.floor(s.secs / 60)}:${String(s.secs % 60).padStart(2, '0')}` : s.sub, 80, 198); if (s.ringing) { x.fillStyle = '#c14b3a'; x.beginPath(); x.arc(44, 282, 19, 0, 7); x.fill(); x.fillStyle = '#4fae84'; x.beginPath(); x.arc(116, 282, 19, 0, 7); x.fill(); } else { x.fillStyle = '#c14b3a'; x.beginPath(); x.arc(80, 282, 19, 0, 7); x.fill(); } }
    else { x.font = '200 46px system-ui'; x.fillText(s.clock, 80, 120); if (s.torch) { x.fillStyle = 'rgba(255,240,200,.9)'; x.beginPath(); x.arc(80, 282, 16, 0, 7); x.fill(); } } this.tx.needsUpdate = true;
  }
}
