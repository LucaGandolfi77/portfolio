/* Runway playback: models walk in sequence, pause at the end, turn and go back; then a finale lap
 * and a bow. A camera director cuts between Pit, Front Row POV, Drone Overhead and Detail Close-Up. */
import * as T from '../../vendor/three.js';
import { RUNWAY } from './venues.js';

const SPEED = 1.25, GAP = 4.4, PAUSE = 1.5, TURN = 0.8, FINALE_GAP = 1.3;
export const CAMERAS = [
  { id: 'pit', name: 'Pit Photographer' },
  { id: 'front', name: 'Front Row POV' },
  { id: 'drone', name: 'Drone Overhead' },
  { id: 'detail', name: 'Detail Close-Up' }
];

/* A walker's position along its path at local time t. Returns null before start / after exit. */
export function walkerState(t, { lane = 0, pause = PAUSE } = {}) {
  const len = RUNWAY.end - RUNWAY.start;
  const tIn = len / SPEED;
  if (t < 0) return null;
  if (t < tIn) return { z: RUNWAY.start + t * SPEED, x: lane, yaw: 0, walking: 1, phase: t * SPEED * 3.6, stage: 'in' };
  if (t < tIn + pause) return { z: RUNWAY.end, x: lane, yaw: 0, walking: Math.max(0, 1 - (t - tIn) * 3), phase: tIn * SPEED * 3.6, stage: 'pose' };
  if (t < tIn + pause + TURN) {
    const k = (t - tIn - pause) / TURN;
    return { z: RUNWAY.end - k * 0.2, x: lane + k * 0.42, yaw: k * Math.PI, walking: 0.4, phase: (t - tIn - pause) * 6, stage: 'turn' };
  }
  const back = t - tIn - pause - TURN;
  const z = RUNWAY.end - 0.2 - back * SPEED;
  if (z < RUNWAY.start - 0.5) return null;
  return { z, x: lane + 0.42, yaw: Math.PI, walking: 1, phase: back * SPEED * 3.6, stage: 'out' };
}
export const walkDuration = () => (RUNWAY.end - RUNWAY.start) / SPEED * 2 + PAUSE + TURN + 0.6;

export class RunwayShow {
  /* models: Model[] in running order; designer: Model or null; opts.early: designer walks first */
  constructor({ models, designer, early = false, onLook, onEnd, onCut }) {
    this.models = models;
    this.designer = designer;
    this.onLook = onLook;
    this.onEnd = onEnd;
    this.onCut = onCut;
    this.t = 0;
    this.speed = 1;
    this.cam = 'auto';
    this.cut = 'pit';
    this.cutTimer = 0;
    this.announced = new Set();
    this.schedule = [];
    let t = 0;
    if (early && designer) { this.schedule.push({ who: designer, start: t, bow: true, look: -1 }); t += GAP + 2; }
    models.forEach((m, i) => { this.schedule.push({ who: m, start: t, look: i }); t += GAP; });
    const lastSolo = t - GAP + walkDuration();
    let f = lastSolo + 1;
    models.forEach((m, i) => { this.schedule.push({ who: m, start: f, look: i, finale: true }); f += FINALE_GAP; });
    if (designer && !early) this.schedule.push({ who: designer, start: f + 1, bow: true, look: -1, finale: true });
    this.end = (designer && !early ? f + 1 : f - FINALE_GAP) + walkDuration() + 0.5;
    for (const m of [...models, designer].filter(Boolean)) m.root.visible = false;
    this.featured = null;
    this.target = new T.Vector3();
  }

  setCamera(id) { this.cam = id; if (id !== 'auto') this.cut = id; this.cutTimer = 0; }
  skip() { this.t = this.end; }
  get progress() { return Math.min(1, this.t / this.end); }

  update(dt) {
    this.t += dt * this.speed;
    const active = new Map();
    for (const s of this.schedule) {
      const st = walkerState(this.t - s.start, { lane: s.finale ? -0.0 : 0, pause: s.finale ? 0.4 : s.bow ? 2 : PAUSE });
      if (!st) continue;
      if (active.has(s.who) && active.get(s.who).z > st.z) continue;
      active.set(s.who, { ...st, sched: s });
    }
    let featured = null;
    for (const m of [...this.models, this.designer].filter(Boolean)) {
      const st = active.get(m);
      m.root.visible = !!st;
      if (!st) continue;
      m.root.position.set(st.x, 0, st.z);
      m.root.rotation.y = st.yaw;
      m.pose(st.phase, st.walking);
      if (st.sched.bow && st.stage === 'pose') m.body.rotation.x = Math.sin(Math.min(1, (1 - st.walking)) * Math.PI) * 0.35;
      else m.body.rotation.x = 0;
      if ((st.stage === 'in' || st.stage === 'pose') && (!featured || st.z > featured.st.z)) featured = { m, st };
      if (st.stage === 'pose' && !st.sched.finale && st.sched.look >= 0 && !this.announced.has(st.sched.look)) {
        this.announced.add(st.sched.look);
        this.onLook?.(st.sched.look);
      }
    }
    if (featured) {
      this.featured = featured.m;
      featured.m.anchorWorld('anchor_torso', this.target);
    }
    if (this.cam === 'auto') {
      this.cutTimer += dt * this.speed;
      if (this.cutTimer > 3.6) {
        this.cutTimer = 0;
        const order = ['pit', 'front', 'detail', 'pit', 'drone'];
        this.cut = order[(order.indexOf(this.cut) + 1) % order.length];
        this.onCut?.(this.cut);
      }
    }
    if (this.t >= this.end && !this.done) {
      this.done = true;
      this.onEnd?.();
    }
  }

  /* Point the camera for the current cut. */
  frame(camera, dt) {
    const tg = this.target;
    const k = Math.min(1, dt * 5);
    let pos, fov, look = tg.clone();
    if (this.cut === 'pit') { pos = new T.Vector3(0.15, 1.5, RUNWAY.end + 6.5); fov = 24; look.y -= 0.35; }
    else if (this.cut === 'front') { pos = new T.Vector3(-1.75, 0.75, Math.min(RUNWAY.end, tg.z + 2.2)); fov = 48; look.y -= 0.15; }
    else if (this.cut === 'drone') { pos = new T.Vector3(1.2, 6.5, tg.z + 3.5); fov = 46; look.y -= 1; }
    else { pos = new T.Vector3(1.1, 1.35, tg.z + 1.6); fov = 22; }
    const snap = camera.userData.cut !== this.cut;
    camera.userData.cut = this.cut;
    if (snap) camera.position.copy(pos); else camera.position.lerp(pos, k);
    camera.fov += (fov - camera.fov) * (snap ? 1 : k);
    camera.updateProjectionMatrix();
    if (snap || !camera.userData.look) camera.userData.look = look.clone();
    camera.userData.look.lerp(look, Math.min(1, dt * 8));
    camera.lookAt(camera.userData.look);
  }
}
