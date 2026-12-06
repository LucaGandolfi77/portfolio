/* The pack carousel on the Drops screen: four themed packs on a ring.
 * Swipe sideways to turn the ring, drag up/down to spin the front pack (look for the bent corner),
 * tap the front pack to rip it. The page scrolls over it, so it follows the scroll position. */
import { T, disposeTree } from './stage.js';
import { buildPack, PACK_H, oddsLines } from './pack.js';
import { Spring } from '../ui/spring.js';
import { slotOdds } from '../logic/drops.js';

const CORNERS = [[1, 1], [-1, 1], [1, -1], [-1, -1]];

export class Carousel {
  constructor({ cat, input, anchor, onChange, onTap, onSpin }) {
    this.cat = cat;
    this.anchor = anchor;
    this.onChange = onChange;
    this.onTap = onTap;
    this.onSpin = onSpin;
    this.scene = new T.Scene();
    this.camera = new T.PerspectiveCamera(30, 1, 0.05, 30);
    this.scene.add(new T.HemisphereLight(0xffffff, 0x303040, 1.1));
    const key = new T.DirectionalLight(0xffffff, 2.6);
    key.position.set(1.5, 2.2, 3);
    this.scene.add(key);
    this.rim = new T.PointLight(0xffffff, 6, 6);
    this.rim.position.set(-1.2, 0.6, -0.6);
    this.scene.add(this.rim);
    this.ring = new T.Group();
    this.scene.add(this.ring);
    this.ring.position.z = -1.05;
    this.step = (Math.PI * 2) / cat.packs.length;
    this.radius = 1.05;
    this.angle = new Spring(0, { stiffness: 120, damping: 17 });
    this.spin = new Spring(0, { stiffness: 60, damping: 9 });
    this.odds = oddsLines(cat, slotOdds(cat));
    this.packs = [];
    this.index = 0;
    this.rebuild();
    this.bind(input);
    this.scroll = 0;
  }

  rebuild() {
    for (const p of this.packs) { this.ring.remove(p.group); disposeTree(p.group); }
    this.packs = this.cat.packs.map((def, i) => {
      const bent = Math.random() < 0.35 ? CORNERS[Math.floor(Math.random() * 4)] : null;
      const p = buildPack(def, { bent, odds: this.odds });
      const a = i * this.step;
      p.group.position.set(Math.sin(a) * this.radius, 0, Math.cos(a) * this.radius);
      p.group.rotation.y = a;
      this.ring.add(p.group);
      return p;
    });
  }

  /** Re-rolls the bent corner of one pack (after it is ripped, a new one takes its place). */
  replace(i) {
    const old = this.packs[i];
    this.ring.remove(old.group);
    disposeTree(old.group);
    const bent = Math.random() < 0.35 ? CORNERS[Math.floor(Math.random() * 4)] : null;
    const p = buildPack(this.cat.packs[i], { bent, odds: this.odds });
    p.group.position.copy(old.group.position);
    p.group.rotation.copy(old.group.rotation);
    this.ring.add(p.group);
    this.packs[i] = p;
  }

  front() { return this.packs[this.index]; }

  go(delta) {
    this.select(this.index + delta);
  }

  select(i) {
    const n = this.packs.length;
    const target = Math.round(-this.angle.target / this.step) + (i - this.index);
    this.index = ((i % n) + n) % n;
    this.angle.to(-target * this.step);
    this.spin.to(Math.round(this.spin.target / (Math.PI * 2)) * Math.PI * 2);
    this.onChange?.(this.index);
  }

  bind(el) {
    let start = null;
    el.addEventListener('pointerdown', (e) => {
      start = { x: e.clientX, y: e.clientY, a: this.angle.target, s: this.spin.target, t: performance.now(), mode: null };
      el.setPointerCapture?.(e.pointerId);
    });
    el.addEventListener('pointermove', (e) => {
      if (!start) return;
      const dx = e.clientX - start.x, dy = e.clientY - start.y;
      if (!start.mode && Math.hypot(dx, dy) > 8) start.mode = Math.abs(dx) > Math.abs(dy) ? 'ring' : 'spin';
      if (start.mode === 'ring') this.angle.to(start.a + dx * 0.006);
      if (start.mode === 'spin') { this.spin.to(start.s + dy * 0.02); this.onSpin?.(); }
      if (start.mode) e.preventDefault();
    });
    const end = (e) => {
      if (!start) return;
      const dx = e.clientX - start.x;
      if (start.mode === 'ring') {
        const n = this.packs.length;
        const k = Math.round(-this.angle.target / this.step - Math.sign(dx) * 0.2);
        this.angle.to(-k * this.step);
        this.index = ((k % n) + n) % n;
        this.onChange?.(this.index);
      } else if (start.mode === 'spin') {
        const turns = Math.round(this.spin.target / Math.PI);
        this.spin.to(turns * Math.PI);
      } else if (performance.now() - start.t < 400) {
        this.onTap?.(this.index);
      }
      start = null;
    };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', () => { start = null; });
    el.style.touchAction = 'pan-y';
  }

  resize(size) {
    this.size = size;
    this.camera.aspect = size.aspect;
    const r = this.anchor.getBoundingClientRect();
    const heroH = Math.max(200, r.height);
    const vfov = T.MathUtils.degToRad(this.camera.fov);
    this.wpp = PACK_H / (0.78 * heroH);
    const d = (this.wpp * size.h) / (2 * Math.tan(vfov / 2));
    this.camera.position.set(0, 0, d);
    this.camera.lookAt(0, 0, 0);
    this.camera.updateProjectionMatrix();
    this.centerPx = r.top + scrollY + heroH / 2;
  }

  update(dt, t) {
    const a = this.angle.step(dt);
    this.ring.rotation.y = a;
    const s = this.spin.step(dt);
    this.packs.forEach((p, i) => {
      const front = i === this.index;
      p.group.rotation.y = i * this.step + (front ? s : 0) + Math.sin(t * 0.8 + i) * 0.04;
      p.group.position.y = Math.sin(t * 1.1 + i * 1.7) * 0.012;
    });
    this.rim.color.set(this.cat.packs[this.index].colors[1]);
    this.scroll = scrollY;
    if (this.size) this.ring.position.y = (this.size.h / 2 - (this.centerPx - this.scroll)) * this.wpp;
  }

  dispose() {}
  destroy() { for (const p of this.packs) disposeTree(p.group); }
}
