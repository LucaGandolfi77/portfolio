/** Nives' arms and l'Ago, seen by her. They stand in the world, in front of the camera, so the day lights them. */
import * as T from '../../vendor/three.js';
import { solid } from './shaders.js';
const ease = (t) => t * t * (3 - 2 * t), clamp = (x) => Math.max(0, Math.min(1, x));
export class Hands {
  constructor(lib, engine) {
    this.e = engine; this.root = new T.Group(); this.gun = new T.Group(); this.root.add(this.gun); this.mat = solid({ dirt: 0, tex: lib.things.ago.geo.userData.tex }); /* drawn with the world, in the same pass (a second one costs a phone 3 ms): own lens, and the nearest slice of depth kept for them */ this.mat.uniforms.uLensP = { value: engine.hcam.projectionMatrix }; this.mat.vertexShader = `uniform mat4 uLensP;\n${this.mat.vertexShader.replaceAll('projectionMatrix', 'uLensP')}`; const gl = engine.r.getContext(), part = (n) => { const m = new T.Mesh(lib.things[n].geo, this.mat); m.frustumCulled = false; m.renderOrder = -5; m.onBeforeRender = () => gl.depthRange(0, .01); m.onAfterRender = () => gl.depthRange(0, 1); return m; };
    this.ago = part('ago'); this.leva = part('leva'); this.leva.position.set(.004, .030, -.045); this.right = part('destra'); this.left = part('sinistra'); this.dardo = part('dardo'); this.dardo.visible = false; this.gun.add(this.ago, this.leva, this.right, this.left, this.dardo); engine.hand.add(this.root); this.vx = this.vy = this.kick = this.kv = 0; this.y0 = this.p0 = null; this.t = 0; this.low = 1;
  }
  shot() { this.kv = 5.2; }
  update(S, dt, lift, mode) {
    const g = S.gun, cam = this.e.cam, h = this.e.hcam, a = this.gun; this.t += dt; h.position.copy(cam.position); h.quaternion.copy(cam.quaternion); this.root.position.copy(cam.position); this.root.quaternion.copy(cam.quaternion); h.updateMatrixWorld(); if (this.y0 == null) { this.y0 = g.yaw; this.p0 = g.pitch; }
    /* the weight of it: it arrives a little after the eye */ const lim = (x) => Math.max(-.05, Math.min(.05, x)); this.vx += (lim((g.yaw - this.y0) * .8) - this.vx) * Math.min(1, dt * 9); this.vy += (lim((g.pitch - this.p0) * .8) - this.vy) * Math.min(1, dt * 9); this.y0 = g.yaw; this.p0 = g.pitch;
    this.kv += (-this.kick * 260 - this.kv * 20) * dt; this.kick += this.kv * dt; const down = g.moving > 0 || mode === 'glass'; this.low += ((down ? 1 : 0) - this.low) * Math.min(1, dt * 7); const up = ease(clamp(lift / .55)), q = 1 - up, br = Math.sin(this.t * 1.5) * .0022 * q, wide = Math.min(1, this.e.w / this.e.h / 1.9), x = (.135 * wide) * q, y = -.150 * q - .098 * up + br - this.low * .34, z = -.36 + .13 * up + this.kick * .55;
    a.position.set(x - this.vx * .9, y + this.vy * .7 + this.kick * .05, z); a.rotation.set(-.012 * q - this.low * .5 + this.kick * .55 + this.vy * .8, .085 * q * wide - this.vx * 1.3, -.05 * q, 'YXZ');
    /* a new bolt, a full magazine */ const R = 2.1, r = g.reload > 0 ? clamp(1 - g.reload / R) : 0, b = g.bolt > 0 ? clamp(1 - g.bolt / Math.max(.01, g.boltT || .9)) : 0, wave = (t, p, w) => ease(clamp(1 - Math.abs(t - p) / w)), pull = g.reload > 0 ? wave(r, .84, .10) : wave(b, .45, .34); this.leva.position.z = -.045 + pull * .062; this.leva.rotation.z = Math.min(1, pull * 3) * .75; const hand = g.reload > 0 ? wave(r, .84, .15) : wave(b, .45, .5); this.right.position.set(hand * .018, hand * .034, hand * (.012 + pull * .05)); this.right.rotation.z = -hand * .12;
    const go = g.reload > 0 ? clamp(Math.min(r / .16, (.74 - r) / .14)) : 0, k = ease(go), beat = g.reload > 0 && go >= 1 ? Math.max(0, Math.sin((r - .16) / .44 * Math.PI * 2 * 2.5)) : 0; this.left.position.set(k * (.015 - beat * .03), k * (.030 - beat * .10), k * (.235 + beat * .05)); this.left.rotation.set(k * .10, 0, k * -.18); this.dardo.visible = k > .9 && beat < .75; this.dardo.position.set(this.left.position.x + .008, this.left.position.y + .012, this.left.position.z - .335); a.rotation.z += k * .16; a.rotation.x += k * .05;
  }
  dispose() { this.mat.dispose(); this.root.removeFromParent(); }
}
