/* One card, big, in the hand: tilt it (gyro or pointer), tap to flip it into the 3D inspector,
 * hold a Grail to step into its diorama. A hidden UV lamp exists for some cards. */
import { T } from './stage.js';
import { SceneBase, ease, clamp01 } from './base.js';
import { stepTilt, pointerTilt } from '../ui/tilt.js';
import { Spring } from '../ui/spring.js';
import { sfx } from '../ui/audio.js';

const RIM = { GR: 0x9aa0a6, QS: 0x4fb3ff, T0: 0xdfe6ee, COLLAB: 0xff5fd2, SAMPLE: 0x3d7bff, FNF: 0xffc94a, GRAIL: 0xffffff };

export class CardView extends SceneBase {
  constructor({ card, sneaker, input, onFlip, onHold }) {
    super();
    this.card = card;
    this.sneaker = sneaker;
    this.onFlip = onFlip;
    this.onHold = onHold;
    this.scene.background = new T.Color(0x0c0c10);
    const glow = new T.Mesh(new T.CircleGeometry(1.4, 48), new T.MeshBasicMaterial({ color: RIM[sneaker.rarity], transparent: true, opacity: 0.08 }));
    glow.position.z = -0.6;
    this.scene.add(glow);
    const rim = new T.PointLight(RIM[sneaker.rarity], 4, 4);
    rim.position.set(0, 0.6, -0.5);
    this.scene.add(rim, card.group);
    this.fit(0.8, 1.7, -0.22);
    this.flip = new Spring(0, { stiffness: 120, damping: 14 });
    this.uv = new Spring(0, { stiffness: 60, damping: 12 });
    this.state = 'idle';
    this.press = null;
    this.bind(input);
  }

  setUv(on) {
    this.uv.to(on ? 1 : 0);
    if (on) sfx.holoShimmer(0);
  }

  bind(el) {
    this.on(el, 'pointerdown', (e) => { this.press = { t: performance.now(), x: e.clientX, y: e.clientY, held: false }; });
    this.on(el, 'pointermove', (e) => pointerTilt((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1));
    this.on(el, 'pointerup', (e) => {
      const p = this.press;
      this.press = null;
      if (!p || p.held || this.state !== 'idle') return;
      if (Math.hypot(e.clientX - p.x, e.clientY - p.y) > 20) return;
      if (!this.pick(e, [this.card.group])) return;
      this.state = 'flipping';
      sfx.flip();
      this.flip.to(1);
      setTimeout(() => this.onFlip?.(), 520);
    });
  }

  update(dt, t) {
    const tv = stepTilt(dt);
    if (this.press && !this.press.held && this.sneaker.rarity === 'GRAIL' && performance.now() - this.press.t > 650) {
      this.press.held = true;
      this.state = 'diving';
      this.onHold?.();
    }
    const f = this.flip.step(dt);
    const g = this.card.group;
    g.rotation.y = f * Math.PI + tv.x * 0.45 * (1 - f);
    g.rotation.x = -tv.y * 0.35 * (1 - f);
    g.position.y = 0.1 + Math.sin(t * 1.2) * 0.01;
    g.position.z = f * 0.35;
    const dive = this.state === 'diving' ? clamp01((this._dive = (this._dive ?? 0) + dt) / 0.6) : 0;
    g.scale.setScalar(1 + ease.inOut(dive) * 2.5);
    this.card.uniforms.uUv.value = this.uv.step(dt);
    this.card.uniforms.uGlow.value = dive * 0.8;
    this.card.update(dt, t, tv);
  }

  dispose() {
    this.scene.remove(this.card.group);
    this.card.dispose();
    super.dispose();
  }
}
