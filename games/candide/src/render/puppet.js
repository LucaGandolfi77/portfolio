/* Gestures: every puppet has the same joints, so the same small set of poses and moods moves all of them.
   Joints follow their goals like pieces on a string: a little late, a little past the mark. */
import { load, T } from './engine.js';
const J = ['hips', 'torso', 'head', 'armL', 'foreL', 'armR', 'foreR', 'legL', 'shinL', 'legR', 'shinR'], ZERO = [0, 0, 0];
/* x forward is negative for arms and legs, positive for torso, head and knees */
export const POSES = {
  stand: { armL: [0, 0, .13], armR: [0, 0, -.13], foreL: [-.25, 0, 0], foreR: [-.25, 0, 0] },
  sit: { y: -.27, legL: [-1.45, 0, .08], legR: [-1.45, 0, -.08], shinL: [1.4, 0, 0], shinR: [1.4, 0, 0], armL: [-.55, 0, .12], armR: [-.55, 0, -.12], foreL: [-.75, .3, 0], foreR: [-.75, -.3, 0] },
  proud: { torso: [-.1, 0, 0], armL: [.35, 0, .3], foreL: [-1.1, .9, 0], armR: [-.15, 0, -.2], foreR: [-.4, 0, 0], head: [-.12, 0, 0] },
  lecture: { armR: [-1.1, 0, -.35], foreR: [-1.25, 0, 0], armL: [.3, 0, .25], foreL: [-1, .8, 0], torso: [-.05, 0, 0] },
  point: { armR: [-1.35, 0, -.25], foreR: [-.15, 0, 0], armL: [0, 0, .15], foreL: [-.2, 0, 0] },
  sad: { torso: [.2, 0, 0], head: [.34, 0, 0], armL: [-.1, 0, .05], armR: [-.1, 0, -.05], foreL: [-.15, 0, 0], foreR: [-.15, 0, 0] },
  pray: { armL: [-.75, 0, -.12], armR: [-.75, 0, .12], foreL: [-1.35, -.5, 0], foreR: [-1.35, .5, 0], head: [.15, 0, 0] },
  open: { armL: [-.55, 0, .75], armR: [-.55, 0, -.75], foreL: [-.6, 0, 0], foreR: [-.6, 0, 0], head: [-.08, 0, 0] },
  shrug: { armL: [-.35, 0, .5], armR: [-.35, 0, -.5], foreL: [-1.3, .8, 0], foreR: [-1.3, -.8, 0], head: [0, 0, .15] },
  hold: { armL: [-.7, 0, .05], armR: [-.7, 0, -.05], foreL: [-.95, -.2, 0], foreR: [-.95, .2, 0] },
  kneel: { y: -.30, legL: [-.25, 0, .05], legR: [-1.3, 0, -.05], shinL: [1.55, 0, 0], shinR: [1.3, 0, 0], torso: [.25, 0, 0], armL: [-.7, 0, .1], armR: [-.8, 0, -.1], foreL: [-.5, 0, 0], foreR: [-.4, 0, 0] },
  lie: { y: -.50, hips: [-1.45, 0, 0], head: [.35, 0, 0], armL: [0, 0, .25], armR: [0, 0, -.25], legL: [0, 0, .06], legR: [0, 0, -.06] },
  slump: { y: -.52, hips: [-.30, 0, 0], torso: [.12, 0, 0], head: [.12, 0, .1], legL: [-1.25, 0, .12], legR: [-1.2, 0, -.1], shinL: [.1, 0, 0], shinR: [.25, 0, 0], armL: [-.1, 0, .22], armR: [-.4, 0, -.1], foreL: [-.3, 0, 0], foreR: [-.7, .3, 0] },
  carry: { armL: [-1.15, 0, .05], armR: [-1.15, 0, -.05], foreL: [-.45, 0, 0], foreR: [-.45, 0, 0], torso: [-.06, 0, 0] }
};
/* work: [pose, function of time] */
const WORKS = {
  dig: (t, g) => { const s = Math.sin(t * 2.6); g.torso = [.28 + .16 * s, .1, 0]; g.armL = [-.75 + .3 * s, 0, 0]; g.armR = [-.95 + .3 * s, 0, 0]; g.foreL = [-.6, 0, 0]; g.foreR = [-.5, 0, 0]; g.legL = [-.2, 0, 0]; },
  knead: (t, g) => { const s = Math.sin(t * 3); g.torso = [.2 + .08 * s, 0, 0]; g.armL = [-.8 - .2 * s, 0, 0]; g.armR = [-.8 - .2 * s, 0, 0]; g.foreL = [-.6 + .25 * s, 0, 0]; g.foreR = [-.6 + .25 * s, 0, 0]; g.head = [.25, 0, 0]; },
  sew: (t, g) => { const s = Math.sin(t * 2.2); g.armL = [-.6, 0, 0]; g.foreL = [-1.1, -.3, 0]; g.armR = [-.6, 0, -.1 - .2 * Math.max(0, s)]; g.foreR = [-1.15 - .35 * Math.max(0, s), .2, 0]; g.head = [.32, .1 * s, 0]; },
  plane: (t, g) => { const s = Math.sin(t * 2.4); g.torso = [.24 + .14 * s, .2, 0]; g.armL = [-.9 - .25 * s, 0, 0]; g.armR = [-.9 - .25 * s, 0, 0]; g.foreL = [-.35 + .2 * s, 0, 0]; g.foreR = [-.35 + .2 * s, 0, 0]; g.head = [.2, 0, 0]; },
  hang: (t, g) => { const s = Math.sin(t * 1.4); g.armL = [-2.3 + .15 * s, 0, .1]; g.armR = [-2.3 - .15 * s, 0, -.1]; g.foreL = [-.4, 0, 0]; g.foreR = [-.4, 0, 0]; g.head = [-.25, 0, 0]; },
  weed: (t, g) => { const s = Math.sin(t * 2); g.y = -.30; g.legL = [-.25, 0, .05]; g.legR = [-1.3, 0, -.05]; g.shinL = [1.55, 0, 0]; g.shinR = [1.3, 0, 0]; g.torso = [.45, 0, 0]; g.armL = [-.8 + .25 * s, 0, 0]; g.armR = [-.8 - .25 * s, 0, 0]; g.head = [.1, 0, 0]; },
  read: (t, g) => { g.armL = [-.7, 0, 0]; g.armR = [-.7, 0, 0]; g.foreL = [-1.0, -.2, 0]; g.foreR = [-1.0, .2, 0]; g.head = [.3, Math.sin(t * .8) * .12, 0]; },
  row: (t, g) => { const s = Math.sin(t * 1.5); g.torso = [.05 + .3 * s, 0, 0]; g.armL = [-1.1 - .2 * s, 0, 0]; g.armR = [-1.1 - .2 * s, 0, 0]; g.foreL = [-.5 + .4 * s, 0, 0]; g.foreR = [-.5 + .4 * s, 0, 0]; },
  drink: (t, g) => { const s = Math.max(0, Math.sin(t * .8)); g.armR = [-.6 - .7 * s, 0, .1]; g.foreR = [-1.1 - .8 * s, 0, 0]; g.head = [-.15 * s, 0, 0]; }
};
/* brow height, brow slope (+ = worried), lid, mouth corners by head tilt */
const MOODS = { calm: [.004, .04, -.42], happy: [.022, .10, -.50], sad: [.006, .42, -.12], worry: [.016, .36, -.45], angry: [-.014, -.42, -.22], surprise: [.040, .1, -.75], sour: [-.008, -.2, .02], proud: [.026, -.08, 0], tired: [-.002, .18, .12] };

export class Puppet {
  constructor(lib, id) {
    this.id = id; this.o = lib.make(id); this.o.position.set(0, 0, 0); this.j = {}; this.o.traverse((n) => { this.j[n.name.split('/')[1] || 'root'] = n; });
    for (const k of ['jaw', 'eyeL', 'eyeR', 'lidL', 'lidR', 'browL', 'browR']) this.j[k]?.traverse((n) => { n.castShadow = false; });
    this.rest = {}; for (const k in this.j) this.rest[k] = this.j[k].position.clone();
    this.a = {}; this.v = {}; for (const k of J) { this.a[k] = [0, 0, 0]; this.v[k] = [0, 0, 0]; } this.y = 0; this.vy = 0; this.t = Math.random() * 20; this.blink = 1 + Math.random() * 3; this.poseName = 'stand'; this.moodName = 'calm'; this.face = [0, 0, 0]; this.jaw = 0; this.speed = 1.5; this.turnTo = null; this.nod = 0; this.pop = 0;
  }
  at(x, z, ry = 0, y = 0) { const p = this.path; this.path = this.turnTo = null; p?.ok(); this.o.position.set(x, y, z); this.o.rotation.y = ry; this.base = y; return this; }
  pose(p, mood) { this.poseName = p; this.work = null; if (mood) this.moodName = mood; return this; }
  mood(m) { this.moodName = m; return this; }
  doing(w) { this.work = w; return this; }
  talk(on) { this.talking = on; if (on) this.nod = 1; return this; }
  look(v) { this.gaze = v; return this; }
  face_(ry) { this.turnTo = ry; return this; }
  walk(x, z, done, speed) { return new Promise((ok) => { this.path = { x, z, ok: () => { done?.(); ok(); }, s: speed || this.speed }; }); }
  hop() { this.vy += 2.0; return this; }
  update(dt) {
    dt = Math.min(dt, .05); const t = (this.t += dt), g = {}, P = POSES[this.poseName] || POSES.stand; for (const k of J) g[k] = P[k] || (this.poseName === 'stand' ? ZERO : ZERO); let y = P.y || 0; const o = this.o; let walking = 0;
    if (this.path) {
      const p = this.path, dx = p.x - o.position.x, dz = p.z - o.position.z, d = Math.hypot(dx, dz), s = p.s * dt;
      if (d <= s + .001) { o.position.x = p.x; o.position.z = p.z; this.path = null; p.ok(); } else { o.position.x += (dx / d) * s; o.position.z += (dz / d) * s; this.turnTo = Math.atan2(dx, dz); walking = 1; }
    }
    if (this.turnTo != null) { let d = this.turnTo - o.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); o.rotation.y += d * Math.min(1, dt * 8); if (Math.abs(d) < .01 && !this.path) this.turnTo = null; }
    if (this.work && WORKS[this.work]) { const q = {}; WORKS[this.work](t, q); if (q.y !== undefined) y = q.y; for (const k of J) if (q[k]) g[k] = q[k]; }
    const add = (k, x, yy, z) => { g[k] = [g[k][0] + x, g[k][1] + yy, g[k][2] + z]; };
    if (walking) { const s = Math.sin(t * 9.5), c = Math.cos(t * 9.5); g.legL = [-.55 * s, 0, 0]; g.legR = [.55 * s, 0, 0]; g.shinL = [.5 * Math.max(0, c), 0, 0]; g.shinR = [.5 * Math.max(0, -c), 0, 0]; if (this.poseName !== 'carry' && this.poseName !== 'hold') { g.armL = [.5 * s, 0, .12]; g.armR = [-.5 * s, 0, -.12]; } add('torso', .05, .07 * s, .05 * c); y = Math.abs(c) * .035; }
    else { add('torso', Math.sin(t * 1.3) * .014, Math.sin(t * .6) * .03, Math.sin(t * .9) * .012); add('head', Math.sin(t * 1.1 + 1) * .022, Math.sin(t * .5) * .06, Math.sin(t * .7) * .03); add('armL', Math.sin(t * 1.2) * .03, 0, 0); add('armR', Math.sin(t * 1.2 + 1) * .03, 0, 0); }
    if (this.talking) { const b = Math.sin(t * 7.3) * Math.sin(t * 2.1 + 1); add('head', .06 * b, .08 * Math.sin(t * 2.4), .05 * Math.sin(t * 3.1)); if (!this.work && ['stand', 'open', 'lecture', 'shrug', 'proud'].includes(this.poseName)) { add('armR', -.25 - .22 * Math.sin(t * 3.2), 0, -.08); add('foreR', -.45 - .3 * Math.sin(t * 3.2 + .8), 0, 0); add('armL', -.12 * Math.sin(t * 2.2), 0, .05); } }
    let ex = 0, ey = 0;
    if (this.gaze) { const h = this.j.head.getWorldPosition(TMP), G = this.gaze.isVector3 ? this.gaze : this.gaze.o ? this.gaze.j.head.getWorldPosition(TMP2) : TMP2.set(...this.gaze); const yaw = Math.atan2(G.x - h.x, G.z - h.z) - o.rotation.y, w = Math.atan2(Math.sin(yaw), Math.cos(yaw)), pit = Math.atan2(h.y - G.y, Math.hypot(G.x - h.x, G.z - h.z)); const c = Math.max(-1, Math.min(1, w)); add('head', Math.max(-.4, Math.min(.5, pit)) * .6, c * .7, 0); ex = Math.max(-1, Math.min(1, c)) * .5; ey = -Math.max(-.5, Math.min(.5, pit)) * .5; }
    const K = 95, D = 13; for (const k of J) { const n = this.j[k]; if (!n) continue; const a = this.a[k], v = this.v[k]; for (let i = 0; i < 3; i++) { v[i] += ((g[k][i] - a[i]) * K - v[i] * D) * dt; a[i] += v[i] * dt; } n.rotation.set(a[0], a[1], a[2]); }
    this.vy += ((y - this.y) * 160 - this.vy * 15) * dt; this.y += this.vy * dt; this.j.hips.position.y = this.rest.hips.y + this.y;
    // face
    const M = MOODS[this.moodName] || MOODS.calm, f = this.face; for (let i = 0; i < 3; i++) f[i] += (M[i] - f[i]) * Math.min(1, dt * 9);
    this.blink -= dt; let lid = f[2]; if (this.asleep) lid = 1.25; else if (this.blink < .14) { lid = Math.max(lid, 1.25 * Math.sin((Math.max(0, this.blink) / .14) * Math.PI)); if (this.blink < 0) this.blink = 1.6 + Math.random() * 3.6; }
    for (const [s, q] of [['L', 1], ['R', -1]]) { const b = this.j['brow' + s], l = this.j['lid' + s], e = this.j['eye' + s]; if (b) { b.position.y = this.rest['brow' + s].y + f[0] + (this.talking ? .008 * Math.sin(t * 4) : 0); b.rotation.z = -q * f[1] * .9; } if (l) l.rotation.x = lid; if (e) { e.position.x = this.rest['eye' + s].x + ex * .026; e.position.y = this.rest['eye' + s].y + ey * .022; } }
    const want = this.talking ? Math.max(0, Math.sin(t * 13) * .6 + Math.sin(t * 8.3 + 1) * .5) : this.moodName === 'surprise' ? .5 : 0; this.jaw += (want - this.jaw) * Math.min(1, dt * 22); if (this.j.jaw) { this.j.jaw.position.y = this.rest.jaw.y - this.jaw * .034; this.j.jaw.rotation.x = this.jaw * .18; }
  }
}
const TMP = new T.Vector3(), TMP2 = new T.Vector3();
const HOME = {}; export function where(map) { Object.assign(HOME, map); }
export async function puppet(group, id) { return new Puppet(await load(group), id); }
