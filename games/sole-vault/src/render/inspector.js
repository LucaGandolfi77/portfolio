/* Turntable inspector: the shoe on its tissue paper in front of an open shoebox.
 * Drag to turn, pinch or scroll to zoom; it turns by itself when left alone.
 * Double-click (or double-tap) the tissue paper for a smell test. */
import { T } from './stage.js';
import { SceneBase, ease, clamp01 } from './base.js';
import { Spring, motion } from '../ui/spring.js';
import { isDoubleTap } from '../logic/eggs.js';
import { sfx } from '../ui/audio.js';

function crumpled(w, d, seed) {
  const g = new T.PlaneGeometry(w, d, 18, 12);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i);
    p.setZ(i, Math.sin(x * 17 + seed) * 0.008 + Math.sin(y * 23 + x * 7 + seed) * 0.01 + Math.abs(Math.sin(x * 5 + y * 3)) * 0.012);
  }
  g.computeVertexNormals();
  return g;
}

export class Inspector extends SceneBase {
  constructor({ shoe, sneaker, input, onSmell, intro = true }) {
    super({ fov: 32 });
    this.sneaker = sneaker;
    this.onSmell = onSmell;
    this.scene.background = new T.Color(0x121216);
    this.scene.fog = new T.Fog(0x121216, 3, 8);
    this.key.intensity = 2.8;
    const fill = new T.DirectionalLight(0xdfe8ff, 0.9);
    fill.position.set(-2, 1, -1);
    this.scene.add(fill);

    // plinth, tissue, open shoebox behind
    const plinth = new T.Mesh(new T.CylinderGeometry(0.75, 0.8, 0.08, 64), new T.MeshStandardMaterial({ color: 0x1d1d22, roughness: 0.35, metalness: 0.4 }));
    plinth.position.y = -0.04;
    this.scene.add(plinth);
    const tissueMat = new T.MeshPhysicalMaterial({ color: 0xf6f3ec, roughness: 0.92, sheen: 0.6, sheenColor: new T.Color(0xffffff), side: T.DoubleSide, transparent: true, opacity: 0.95 });
    this.tissues = [];
    for (let i = 0; i < 3; i++) {
      const m = new T.Mesh(crumpled(0.9, 0.62, i * 2.1), tissueMat);
      m.rotation.set(-Math.PI / 2, 0, (i - 1) * 0.5);
      m.position.set((i - 1) * 0.12, 0.005 + i * 0.003, (i - 1) * 0.06);
      m.name = 'tissue';
      this.tissues.push(m);
      this.scene.add(m);
    }
    const boxMat = new T.MeshStandardMaterial({ color: 0xe8671e, roughness: 0.85 });
    const box = new T.Mesh(new T.BoxGeometry(1.25, 0.42, 0.7), boxMat);
    box.position.set(0, 0.21, -1.05);
    const lid = new T.Mesh(new T.BoxGeometry(1.3, 0.08, 0.74), boxMat);
    lid.position.set(0, 0.55, -1.45);
    lid.rotation.x = -1.2;
    this.scene.add(box, lid);

    this.turn = new T.Group();
    this.scene.add(this.turn);
    this.shoe = shoe;
    shoe.position.set(0, 0.012, 0);
    this.turn.add(shoe);
    this.yaw = new Spring(-0.6, { stiffness: 40, damping: 10 });
    this.pitch = new Spring(0.28, { stiffness: 40, damping: 10 });
    this.zoom = new Spring(1, { stiffness: 60, damping: 12 });
    this.idle = 0;
    this.introT = intro ? 0 : 1;
    this.fit(2.5, 2.1, 0.04);
    this.bind(input);
    this.lastTap = null;
  }

  resize(size) {
    super.resize(size);
    this.baseDist = this.camera.position.z;
  }

  bind(el) {
    const pts = new Map();
    let drag = null;
    let pinch = null;
    this.on(el, 'pointerdown', (e) => {
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      el.setPointerCapture?.(e.pointerId);
      if (pts.size === 1) drag = { x: e.clientX, y: e.clientY, yaw: this.yaw.target, pitch: this.pitch.target, t: performance.now(), moved: 0 };
      if (pts.size === 2) {
        const [a, b] = [...pts.values()];
        pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), z: this.zoom.target };
        drag = null;
      }
    });
    this.on(el, 'pointermove', (e) => {
      if (!pts.has(e.pointerId)) return;
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pinch && pts.size === 2) {
        const [a, b] = [...pts.values()];
        this.zoom.to(Math.max(0.55, Math.min(1.8, pinch.z * (pinch.d / Math.max(20, Math.hypot(a.x - b.x, a.y - b.y))))));
      } else if (drag) {
        const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
        drag.moved = Math.max(drag.moved, Math.hypot(dx, dy));
        this.yaw.to(drag.yaw + dx * 0.01);
        this.pitch.to(Math.max(-0.1, Math.min(1.1, drag.pitch + dy * 0.006)));
        this.idle = 0;
      }
    });
    const up = (e) => {
      pts.delete(e.pointerId);
      if (pts.size < 2) pinch = null;
      if (drag && drag.moved < 8 && performance.now() - drag.t < 350) this.tap(e);
      drag = null;
    };
    this.on(el, 'pointerup', up);
    this.on(el, 'pointercancel', (e) => { pts.delete(e.pointerId); drag = null; pinch = null; });
    this.on(el, 'wheel', (e) => { e.preventDefault(); this.zoom.to(Math.max(0.55, Math.min(1.8, this.zoom.target * (1 + e.deltaY * 0.001)))); }, { passive: false });
    this.on(el, 'dblclick', (e) => { if (this.pick(e, this.tissues)) this.smell(); });
  }

  tap(e) {
    const now = { x: e.clientX, y: e.clientY, t: performance.now() };
    if (e.pointerType !== 'mouse' && isDoubleTap(this.lastTap, now) && this.pick(e, this.tissues)) {
      this.lastTap = null;
      this.smell();
      return;
    }
    this.lastTap = now;
    if (this.pick(e, this.tissues)) sfx.tissueRustle(0.3);
  }

  smell() {
    sfx.sniff();
    this.onSmell?.();
  }

  update(dt, t) {
    this.idle += dt;
    if (this.idle > 2.5 && !motion.reduced) this.yaw.to(this.yaw.target + dt * 0.45);
    if (this.introT < 1) this.introT = Math.min(1, this.introT + dt / 0.9);
    const k = ease.back(clamp01(this.introT));
    this.turn.rotation.y = this.yaw.step(dt) + (1 - k) * 3;
    this.shoe.scale.setScalar(0.25 + 0.75 * k);
    this.shoe.position.y = 0.012 + (1 - k) * 0.5;
    const swing = this.shoe.getObjectByName('deadstock-tag')?.userData.swing;
    if (swing) swing.rotation.z = 0.12 + Math.sin(t * 2.2) * 0.12;
    const pitch = this.pitch.step(dt);
    const dist = (this.baseDist ?? 2.5) * this.zoom.step(dt);
    this.camera.position.set(0, 0.18 + Math.sin(pitch) * dist, Math.cos(pitch) * dist);
    this.camera.lookAt(0, 0.14, 0);
  }

  dispose() {
    this.turn.remove(this.shoe);
    super.dispose();
  }
}
