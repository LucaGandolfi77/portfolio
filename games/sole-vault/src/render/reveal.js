/* Fans through pulled cards one by one: tap (or swipe) to flip the next, hold a Grail to step inside it. */
import { T } from './stage.js';
import { Spring } from '../ui/spring.js';
import { stepTilt, tilt } from '../ui/tilt.js';

const HOLD_MS = 650;

function springs(x, y, z, r, s) {
  const o = { stiffness: 140, damping: 16 };
  return { x: new Spring(x, o), y: new Spring(y, o), z: new Spring(z, o), r: new Spring(r, { stiffness: 110, damping: 13 }), s: new Spring(s, o) };
}

export class Reveal {
  constructor(host, cards, { onReveal, onHold, onDone, onOpen, sneakers }) {
    this.host = host;                 // a SceneBase
    this.cards = cards;               // from makeCard
    this.sneakers = sneakers;
    this.onReveal = onReveal;
    this.onHold = onHold;
    this.onDone = onDone;
    this.onOpen = onOpen;
    this.group = new T.Group();
    host.scene.add(this.group);
    this.i = -1;
    this.done = false;
    this.active = false;
    this.sp = cards.map((c, k) => {
      c.group.position.set(0, -1.6, -0.02 * k);
      c.group.rotation.y = Math.PI;
      this.group.add(c.group);
      return springs(0, -1.6, -0.02 * k, Math.PI, 1);
    });
    this.press = null;
  }

  /** Cards rise out of the pack / crate and settle in a face-down stack. */
  start() {
    this.active = true;
    this.sp.forEach((s, k) => {
      s.y.to(0.06 + k * 0.004);
      s.z.to(-0.012 * k);
      s.x.to(0);
    });
  }

  fanSlot(k, n) {
    const gap = Math.min(0.36, 1.8 / n);
    return { x: (k - (n - 1) / 2) * gap, y: -0.78, s: 0.36 };
  }

  next() {
    if (!this.active || this.done) return;
    const n = this.cards.length;
    if (this.i >= 0) {
      const f = this.fanSlot(this.i, n);
      const s = this.sp[this.i];
      s.x.to(f.x); s.y.to(f.y); s.s.to(f.s); s.z.to(0.02 * this.i);
    }
    this.i += 1;
    if (this.i >= n) return this.finish();
    const s = this.sp[this.i];
    s.r.to(0); s.z.to(0.25); s.y.to(0.12); s.s.to(1.06);
    this.onReveal?.(this.cards[this.i], this.i);
  }

  finish() {
    this.done = true;
    const n = this.cards.length;
    this.sp.forEach((s, k) => {
      const gap = Math.min(0.42, 2.1 / n);
      s.x.to((k - (n - 1) / 2) * gap);
      s.y.to(0.16);
      s.z.to(0.01 * k);
      s.s.to(n > 3 ? 0.44 : 0.6);
      s.r.to(0);
    });
    this.onDone?.();
  }

  current() { return this.i >= 0 && this.i < this.cards.length ? this.cards[this.i] : null; }

  pointerDown(e) {
    this.press = { t: performance.now(), x: e.clientX, y: e.clientY, held: false };
  }

  pointerUp(e) {
    const p = this.press;
    this.press = null;
    if (!p || p.held || !this.active) return;
    if (this.done) {
      const hit = this.host.pick(e, this.cards.map((c) => c.group));
      if (hit) {
        let o = hit.object;
        while (o && !o.userData.sku) o = o.parent;
        if (o) this.onOpen?.(o.userData.sku);
      }
      return;
    }
    this.next();
  }

  update(dt, t) {
    const tv = stepTilt(dt);
    if (this.press && !this.press.held && performance.now() - this.press.t > HOLD_MS) {
      const cur = this.current();
      if (cur && this.sneakers.get(cur.sku)?.rarity === 'GRAIL') {
        this.press.held = true;
        this.onHold?.(cur.sku);
      }
    }
    this.cards.forEach((c, k) => {
      const s = this.sp[k];
      const g = c.group;
      g.position.set(s.x.step(dt), s.y.step(dt), s.z.step(dt));
      const sc = s.s.step(dt);
      g.scale.setScalar(sc);
      const focus = k === this.i && !this.done;
      g.rotation.y = s.r.step(dt) + (focus ? tv.x * 0.35 : 0);
      g.rotation.x = focus ? -tv.y * 0.3 : 0;
      c.update(dt, t, focus || this.done ? tv : { x: Math.sin(t + k) * 0.2, y: 0 });
    });
    if (tilt.source === 'pointer' && !this.press) { /* pointer tilt comes from pointermove */ }
  }

  dispose() {
    for (const c of this.cards) c.dispose();
  }
}
