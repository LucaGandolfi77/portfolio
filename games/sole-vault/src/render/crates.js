/* Drop crates. Procedural models with the same node names a Blender crate uses, so either one animates:
 *   cardboard: lid, tissue_l, tissue_r · acrylic: front · flight: lid, dial_0..2, latch_l, latch_r · vault: door, wheel */
import { T } from './stage.js';
import { SceneBase, ease, clamp01 } from './base.js';
import { Reveal } from './reveal.js';
import { sfx } from '../ui/audio.js';
import { pointerTilt } from '../ui/tilt.js';

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  return t;
}

function pivot(name, mesh, at) {
  const p = new T.Group();
  p.name = name;
  p.position.copy(at);
  mesh.position.sub(at);
  p.add(mesh);
  return p;
}

function tissue(name, w, d, color = 0xf7f4ee) {
  const g = new T.PlaneGeometry(w, d, 12, 8);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 31) * 0.006 + Math.cos(p.getY(i) * 23 + p.getX(i) * 9) * 0.008);
  g.computeVertexNormals();
  const m = new T.Mesh(g, new T.MeshPhysicalMaterial({ color, roughness: 0.9, transmission: 0, transparent: true, opacity: 0.93, side: T.DoubleSide, sheen: 0.5 }));
  m.name = name;
  m.rotation.x = -Math.PI / 2;
  return m;
}

export function buildCrate(id) {
  const g = new T.Group();
  g.name = id;
  if (id === 'cardboard') {
    const orange = canvasTex(512, 256, (c, w, h) => {
      c.fillStyle = '#e8671e'; c.fillRect(0, 0, w, h);
      c.fillStyle = 'rgba(0,0,0,0.08)'; for (let x = 0; x < w; x += 6) c.fillRect(x, 0, 2, h);
      c.fillStyle = '#1a1a1a'; c.font = '900 54px "Arial Narrow", Arial'; c.textAlign = 'center'; c.fillText('SOLE // VAULT', w / 2, 120);
      c.font = '700 18px monospace'; c.fillText('DROP CRATE · KEEP DRY · OG BOX', w / 2, 160);
      c.fillStyle = '#fff'; c.fillRect(w - 150, h - 80, 130, 60); c.fillStyle = '#111'; c.font = '700 13px monospace'; c.textAlign = 'left';
      c.fillText('US 9 · UK 8', w - 140, h - 56); c.fillText('QS+ INSIDE', w - 140, h - 36);
    });
    const card = new T.MeshStandardMaterial({ map: orange, roughness: 0.85 });
    const inner = new T.MeshStandardMaterial({ color: 0xc9783e, roughness: 0.95, side: T.BackSide });
    const base = new T.Mesh(new T.BoxGeometry(1, 0.36, 0.62), [card, card, inner, inner, card, card]);
    base.name = 'base';
    base.position.y = 0.18;
    const innerBox = new T.Mesh(new T.BoxGeometry(0.97, 0.35, 0.59), inner);
    innerBox.position.y = 0.185;
    const lidMesh = new T.Mesh(new T.BoxGeometry(1.03, 0.1, 0.65), card);
    lidMesh.position.set(0, 0.37, 0);
    const lid = pivot('lid', lidMesh, new T.Vector3(0, 0.33, -0.325));
    const tl = tissue('tissue_l', 0.5, 0.6); tl.position.set(-0.24, 0.355, 0);
    const tr = tissue('tissue_r', 0.5, 0.6, 0xfbf9f3); tr.position.set(0.24, 0.358, 0);
    g.add(base, innerBox, tl, tr, lid);
  } else if (id === 'acrylic') {
    const black = new T.MeshStandardMaterial({ color: 0x111114, roughness: 0.4, metalness: 0.3 });
    const clear = new T.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.05, transparent: true, opacity: 0.22, clearcoat: 1, side: T.DoubleSide });
    const base = new T.Mesh(new T.BoxGeometry(1.04, 0.06, 0.64), black); base.position.y = 0.03; base.name = 'base';
    const top = new T.Mesh(new T.BoxGeometry(1.04, 0.04, 0.64), black); top.position.y = 0.6;
    const back = new T.Mesh(new T.PlaneGeometry(1, 0.54), clear); back.position.set(0, 0.33, -0.31);
    const left = new T.Mesh(new T.PlaneGeometry(0.62, 0.54), clear); left.rotation.y = Math.PI / 2; left.position.set(-0.5, 0.33, 0);
    const right = left.clone(); right.position.x = 0.5;
    const roof = new T.Mesh(new T.PlaneGeometry(1, 0.62), clear); roof.rotation.x = -Math.PI / 2; roof.position.y = 0.58;
    const led = new T.Mesh(new T.BoxGeometry(0.96, 0.012, 0.012), new T.MeshBasicMaterial({ color: 0x7cf0ff }));
    led.position.set(0, 0.575, 0.28); led.name = 'led';
    const frontMesh = new T.Mesh(new T.PlaneGeometry(1, 0.54), clear); frontMesh.position.set(0, 0.33, 0.31);
    const handle = new T.Mesh(new T.BoxGeometry(0.2, 0.025, 0.02), black); handle.position.set(0, 0.55, 0.32);
    const front = pivot('front', frontMesh, new T.Vector3(0, 0.06, 0.31));
    handle.position.sub(front.position); front.add(handle);
    g.add(base, top, back, left, right, roof, led, front);
  } else if (id === 'flight') {
    const alu = new T.MeshStandardMaterial({ color: 0xc9cdd2, roughness: 0.32, metalness: 0.95 });
    const dark = new T.MeshStandardMaterial({ color: 0x18181b, roughness: 0.5, metalness: 0.4 });
    const base = new T.Mesh(new T.BoxGeometry(1.02, 0.3, 0.64), alu); base.position.y = 0.15; base.name = 'base';
    const rib = new T.Mesh(new T.BoxGeometry(1.05, 0.03, 0.67), dark); rib.position.y = 0.3;
    const lidMesh = new T.Mesh(new T.BoxGeometry(1.02, 0.16, 0.64), alu); lidMesh.position.y = 0.39;
    const lid = pivot('lid', lidMesh, new T.Vector3(0, 0.31, -0.32));
    for (const x of [-0.5, 0.5]) for (const z of [-0.31, 0.31]) for (const y of [0.02, 0.45]) {
      const c = new T.Mesh(new T.SphereGeometry(0.035, 8, 6), dark); c.position.set(x, y, z);
      if (y > 0.3) { c.position.sub(lid.position); lid.add(c); } else g.add(c);
    }
    const digits = canvasTex(256, 64, (c, w, h) => {
      c.fillStyle = '#e8e2cf'; c.fillRect(0, 0, w, h); c.fillStyle = '#111'; c.font = '900 22px monospace'; c.textAlign = 'center';
      for (let i = 0; i < 10; i++) c.fillText(String(i), (i + 0.5) * (w / 10), h / 2 + 8);
    });
    digits.wrapS = T.RepeatWrapping;
    const plate = new T.Mesh(new T.BoxGeometry(0.3, 0.1, 0.03), dark); plate.position.set(0, 0.24, 0.33);
    g.add(base, rib, lid, plate);
    for (let i = 0; i < 3; i++) {
      const d = new T.Mesh(new T.CylinderGeometry(0.03, 0.03, 0.05, 20), new T.MeshStandardMaterial({ map: digits, roughness: 0.6 }));
      d.rotation.z = Math.PI / 2;
      const holder = new T.Group(); holder.name = `dial_${i}`;
      holder.position.set(-0.07 + i * 0.07, 0.24, 0.355);
      holder.add(d);
      g.add(holder);
    }
    for (const [name, x] of [['latch_l', -0.34], ['latch_r', 0.34]]) {
      const m = new T.Mesh(new T.BoxGeometry(0.1, 0.12, 0.03), dark);
      m.position.set(x, 0.3, 0.335);
      const p = pivot(name, m, new T.Vector3(x, 0.25, 0.335));
      g.add(p);
    }
  } else {
    const steel = new T.MeshStandardMaterial({ color: 0x2d3036, roughness: 0.35, metalness: 0.9 });
    const brass = new T.MeshStandardMaterial({ color: 0xc8a24a, roughness: 0.25, metalness: 1 });
    const frame = new T.Mesh(new T.BoxGeometry(1.3, 1.3, 0.5), steel); frame.position.set(0, 0.65, -0.3); frame.name = 'base';
    const hole = new T.Mesh(new T.CylinderGeometry(0.5, 0.5, 0.06, 40), new T.MeshStandardMaterial({ color: 0x050506, roughness: 1 }));
    hole.rotation.x = Math.PI / 2; hole.position.set(0, 0.65, -0.04);
    const glow = new T.PointLight(0xff3344, 0, 3); glow.position.set(0, 0.65, -0.2); glow.name = 'glow';
    const doorMesh = new T.Mesh(new T.CylinderGeometry(0.52, 0.52, 0.12, 48), steel);
    doorMesh.rotation.x = Math.PI / 2; doorMesh.position.set(0, 0.65, 0.02);
    const door = pivot('door', doorMesh, new T.Vector3(-0.52, 0.65, 0.02));
    const wheel = new T.Group(); wheel.name = 'wheel';
    wheel.position.set(0.52, 0, 0.09);
    const rim = new T.Mesh(new T.TorusGeometry(0.2, 0.02, 8, 32), brass);
    wheel.add(rim);
    for (let i = 0; i < 4; i++) { const s = new T.Mesh(new T.BoxGeometry(0.4, 0.025, 0.025), brass); s.rotation.z = (i * Math.PI) / 4; wheel.add(s); }
    const hub = new T.Mesh(new T.CylinderGeometry(0.05, 0.05, 0.06, 16), brass); hub.rotation.x = Math.PI / 2; wheel.add(hub);
    door.add(wheel);
    const bolts = new T.Mesh(new T.TorusGeometry(0.46, 0.015, 6, 40), brass); bolts.position.set(0.52, 0, 0.065); door.add(bolts);
    g.add(frame, hole, glow, door);
  }
  return g;
}

const CRATE_COPY = {
  cardboard: 'Tap to lift the lid',
  acrylic: 'Tap to drop the front panel',
  flight: 'Tap to dial the combination',
  vault: 'Tap to spin the wheel',
};

export class CrateScene extends SceneBase {
  constructor({ cat, crateId, model, input, cardsPromise, silica, hooks }) {
    super();
    this.cat = cat;
    this.crateId = crateId;
    this.hooks = hooks;
    this.silica = silica;
    this.combo = cat.crates.find((c) => c.id === crateId)?.combo ?? [1, 9, 8];
    this.scene.background = new T.Color(crateId === 'vault' ? 0x0a0608 : 0x101014);
    this.scene.fog = new T.Fog(this.scene.background, 3, 10);
    const floor = new T.Mesh(new T.CircleGeometry(3, 48), new T.MeshStandardMaterial({ color: 0x1b1b20, roughness: 0.6, metalness: 0.2 }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.6;
    this.scene.add(floor);
    const spot = new T.SpotLight(0xffffff, 18, 6, 0.6, 0.5);
    spot.position.set(0, 2.6, 1.2);
    spot.target.position.set(0, -0.4, 0);
    this.scene.add(spot, spot.target);
    this.crate = model ?? buildCrate(crateId);
    this.crate.position.y = -0.6;
    this.crate.rotation.y = -0.35;
    this.scene.add(this.crate);
    this.fit(1.3, 1.75, -0.05);
    this.cardsPromise = cardsPromise;
    this.state = 'closed';
    this.timeline = [];
    this.clock = 0;
    this.hooks.hint(CRATE_COPY[crateId]);
    this.bind(input);
  }

  node(name) { return this.crate.getObjectByName(name); }

  bind(el) {
    this.on(el, 'pointerdown', (e) => { if (this.reveal) this.reveal.pointerDown(e); });
    this.on(el, 'pointermove', (e) => pointerTilt((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1));
    this.on(el, 'pointerup', (e) => {
      if (this.state === 'closed') this.open();
      else if (this.reveal) this.reveal.pointerUp(e);
    });
  }

  tween(start, dur, fn) { this.timeline.push({ start: this.clock + start, dur, fn }); }

  open() {
    this.state = 'opening';
    this.hooks.hint('');
    const id = this.crateId;
    let end = 1.2;
    if (id === 'cardboard') {
      const lid = this.node('lid');
      sfx.cardboardLid();
      this.tween(0, 0.9, (p) => { lid.rotation.x = -2.1 * ease.back(p); lid.position.y = 0.33 + 0.15 * Math.sin(p * Math.PI); });
      this.tween(0.6, 0.1, () => sfx.tissueRustle());
      for (const [n, dir] of [['tissue_l', -1], ['tissue_r', 1]]) {
        const t = this.node(n);
        if (t) this.tween(0.7, 0.7, (p) => { t.rotation.z = dir * 1.9 * ease.out(p); t.position.x = dir * (0.24 + 0.24 * ease.out(p)); t.position.y = 0.355 + 0.12 * Math.sin(p * Math.PI); });
      }
      end = 1.5;
    } else if (id === 'acrylic') {
      const front = this.node('front');
      const led = this.node('led');
      sfx.click();
      this.tween(0, 1.0, (p) => { front.rotation.x = 1.45 * ease.back(clamp01(p)); });
      if (led) this.tween(0, 1.4, (p) => led.material.color.setHSL((p * 2) % 1, 0.9, 0.6));
      this.tween(0.1, 0.1, () => sfx.holoShimmer(1));
      end = 1.2;
    } else if (id === 'flight') {
      this.combo.forEach((digit, i) => {
        const d = this.node(`dial_${i}`);
        this.tween(i * 0.45, 0.4, (p) => { d.rotation.x = -((digit + 10) / 10) * Math.PI * 2 * ease.out(p); if (p >= 1) sfx.click(); });
      });
      this.hooks.hint(`${this.combo.join(' · ')}`);
      for (const n of ['latch_l', 'latch_r']) {
        const l = this.node(n);
        if (l) this.tween(1.45, 0.25, (p) => { l.rotation.x = 1.4 * ease.out(p); if (p >= 1) sfx.latch(); });
      }
      const lid = this.node('lid');
      this.tween(1.8, 1.0, (p) => { lid.rotation.x = -1.9 * ease.back(p); });
      end = 2.6;
    } else {
      const wheel = this.node('wheel');
      const door = this.node('door');
      const glow = this.node('glow');
      sfx.vault();
      this.tween(0, 1.3, (p) => { wheel.rotation.z = -Math.PI * 3 * ease.inOut(p); });
      this.tween(1.3, 1.2, (p) => { door.rotation.y = -1.9 * ease.out(p); if (glow) glow.intensity = 30 * p; });
      end = 2.3;
    }
    if (this.silica) {
      this.tween(end - 0.2, 0.01, () => this.popSilica());
      end += 1.6;
    }
    this.tween(end, 0.01, () => this.startReveal());
  }

  popSilica() {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 160;
    const g = c.getContext('2d');
    g.fillStyle = '#f4f4f0'; g.fillRect(0, 0, 256, 160);
    g.fillStyle = '#111'; g.font = '900 30px Arial'; g.textAlign = 'center';
    g.fillText('DO NOT EAT', 128, 60); g.font = '700 22px Arial'; g.fillText('SILICA GEL', 128, 96);
    g.font = '12px monospace'; g.fillText('THROW AWAY', 128, 128);
    const tex = new T.CanvasTexture(c);
    tex.colorSpace = T.SRGBColorSpace;
    const packet = new T.Mesh(new T.BoxGeometry(0.22, 0.14, 0.02), new T.MeshStandardMaterial({ map: tex, roughness: 0.7 }));
    packet.position.set(0, -0.2, 0.1);
    this.scene.add(packet);
    sfx.pop();
    this.tween(0, 1.4, (p) => { packet.position.y = -0.2 + 0.9 * Math.sin(Math.min(1, p * 1.3) * Math.PI * 0.6); packet.rotation.set(p * 6, p * 4, p * 2); packet.position.z = 0.1 + p * 0.5; });
    this.hooks.silica();
  }

  async startReveal() {
    const cards = await this.cardsPromise;
    this.reveal = new Reveal(this, cards, {
      sneakers: this.cat,
      onReveal: (c, i) => this.hooks.onReveal(c, i),
      onHold: (sku) => this.hooks.onHold(sku),
      onDone: () => this.hooks.onDone(),
      onOpen: (sku) => this.hooks.onOpen(sku),
    });
    this.state = 'reveal';
    this.reveal.start();
    this.hooks.hint('Tap to flip the next card');
  }

  update(dt, t) {
    this.clock += dt;
    for (const tw of this.timeline) {
      const p = clamp01((this.clock - tw.start) / Math.max(0.001, tw.dur));
      if (this.clock >= tw.start && !tw.done) { tw.fn(p); if (p >= 1) tw.done = true; }
    }
    if (this.state === 'closed') this.crate.rotation.y = -0.35 + Math.sin(t * 0.6) * 0.12;
    if (this.reveal) {
      this.crate.position.y += (-1.6 - this.crate.position.y) * Math.min(1, dt * 2);
      this.reveal.update(dt, t);
    }
  }

  dispose() {
    this.reveal?.dispose();
    super.dispose();
  }
}
