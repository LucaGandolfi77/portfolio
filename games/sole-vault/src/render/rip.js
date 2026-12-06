/* Ripping a pack: swipe across the top seal to tear the foil, the strip peels and flies off,
 * the five cards rise out and the reveal takes over. */
import { T } from './stage.js';
import { SceneBase, clamp01 } from './base.js';
import { buildPack, PACK_W, PACK_H, STRIP } from './pack.js';
import { Reveal } from './reveal.js';
import { pointerTilt } from '../ui/tilt.js';
import { sfx } from '../ui/audio.js';
import { Spring } from '../ui/spring.js';

export class RipScene extends SceneBase {
  /** cardsPromise resolves to card objects (makeCard) once their art is ready. */
  constructor({ cat, packDef, bent, input, cardsPromise, god, hooks }) {
    super({ background: null });
    this.cat = cat;
    this.hooks = hooks;
    this.god = god;
    this.scene.background = new T.Color(packDef.colors[0]).multiplyScalar(0.35);
    this.scene.fog = new T.Fog(this.scene.background, 3, 9);
    const rim = new T.PointLight(new T.Color(packDef.colors[1]), 8, 6);
    rim.position.set(-1, 1, -0.8);
    this.scene.add(rim);
    this.floorGrid(packDef.colors[1]);
    this.pack = buildPack(packDef, { bent });
    this.scene.add(this.pack.group);
    this.fit(1.1, 1.55, -0.1);
    this.state = 'seal';
    this.progress = 0;
    this.lift = new Spring(0, { stiffness: 80, damping: 12 });
    this.packY = new Spring(-0.05, { stiffness: 70, damping: 12 });
    this.strip = { vx: 0, vy: 0, vr: 0, flying: false };
    this.cardsPromise = cardsPromise;
    this.hooks.hint('Swipe across the top seal to tear it open');
    this.bindInput(input);
  }

  floorGrid(color) {
    const grid = new T.GridHelper(8, 32, new T.Color(color), 0x333333);
    grid.position.y = -1.05;
    grid.material.transparent = true;
    grid.material.opacity = 0.25;
    this.scene.add(grid);
  }

  /** Pack-local x of a pointer, if it is on the seal band. */
  sealX(e) {
    const ray = new T.Raycaster();
    ray.setFromCamera(this.ndc(e), this.camera);
    const plane = new T.Plane(new T.Vector3(0, 0, 1), -0.03);
    const p = new T.Vector3();
    if (!ray.ray.intersectPlane(plane, p)) return null;
    const top = this.pack.group.position.y + PACK_H / 2;
    const band = STRIP * 1.8;
    if (p.y < top - STRIP - band * 0.6 || p.y > top + band) return null;
    return p.x;
  }

  bindInput(el) {
    let drag = null;
    this.on(el, 'pointerdown', (e) => {
      el.setPointerCapture?.(e.pointerId);
      if (this.state === 'seal') {
        const x = this.sealX(e);
        drag = x == null ? null : { min: x, max: x, last: x };
      } else if (this.reveal) this.reveal.pointerDown(e);
    });
    this.on(el, 'pointermove', (e) => {
      pointerTilt((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1);
      if (this.state !== 'seal' || !drag) return;
      const x = this.sealX(e) ?? drag.last;
      const moved = Math.abs(x - drag.last);
      drag.min = Math.min(drag.min, x);
      drag.max = Math.max(drag.max, x);
      drag.last = x;
      const p = clamp01((drag.max - drag.min) / (PACK_W * 0.92));
      if (p > this.progress) {
        if (moved > 0.004) sfx.foilTear(Math.min(1.5, moved * 30));
        this.progress = p;
        this.hooks.vibrate?.(4);
      }
      if (this.progress >= 0.86) this.tear(Math.sign(x - drag.min || 1));
    });
    const up = (e) => {
      drag = null;
      if (this.reveal && this.state !== 'seal') this.reveal.pointerUp(e);
    };
    this.on(el, 'pointerup', up);
    this.on(el, 'pointercancel', () => { drag = null; });
  }

  async tear(dir) {
    if (this.state !== 'seal') return;
    this.state = 'tearing';
    this.progress = 1;
    sfx.foilRip();
    this.hooks.vibrate?.([10, 30, 10]);
    this.hooks.hint('');
    Object.assign(this.strip, { flying: true, vx: 1.6 * dir, vy: 2.4, vr: -4 * dir });
    if (this.god) await this.hooks.godPack();
    const cards = await this.cardsPromise;
    this.reveal = new Reveal(this, cards, {
      sneakers: this.cat,
      onReveal: (c, i) => this.hooks.onReveal(c, i),
      onHold: (sku) => this.hooks.onHold(sku),
      onDone: () => this.hooks.onDone(),
      onOpen: (sku) => this.hooks.onOpen(sku),
    });
    this.packY.to(-2.6);
    setTimeout(() => {
      this.state = 'reveal';
      this.reveal.start();
      this.hooks.hint('Tap to flip the next card');
    }, 350);
  }

  update(dt, t) {
    const g = this.pack.group;
    g.position.y = this.packY.step(dt);
    if (this.state === 'seal') {
      g.rotation.y = Math.sin(t * 0.7) * 0.08;
      g.rotation.x = Math.sin(t * 0.5) * 0.03;
      this.lift.to(this.progress);
    }
    const lift = this.lift.step(dt);
    const s = this.pack.strip;
    if (!this.strip.flying) {
      s.rotation.z = lift * 0.32;
      s.position.y = s.userData.base.y + lift * 0.02;
    } else {
      this.strip.vy -= 6 * dt;
      s.position.x += this.strip.vx * dt;
      s.position.y += this.strip.vy * dt;
      s.rotation.z += this.strip.vr * dt;
      s.rotation.x += 2 * dt;
    }
    this.reveal?.update(dt, t);
  }

  dispose() {
    this.reveal?.dispose();
    super.dispose();
  }
}
