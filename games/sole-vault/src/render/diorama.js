/* 1-of-1 Grail dioramas: a short camera move through an original miniature scene, ending on the shoe.
 * tunnel  — a 1980s arena players' tunnel opening onto a lit court
 * queue   — a boutique queue at night, 2000s, rain and a glowing window
 * rooftop — a fashion-week runway on a roof above the city
 * city    — a retro-futuristic city with a neon grid */
import { T } from './stage.js';
import { SceneBase, ease, clamp01 } from './base.js';
import { motion } from '../ui/spring.js';

const DURATION = 5.2;

function emissive(color, k = 1) {
  return new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(k) });
}

function std(color, rough = 0.7, metal = 0) {
  return new T.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
}

function signTex(text, fg, bg = 'rgba(0,0,0,0)', w = 512, h = 128) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.fillStyle = fg; g.font = `900 ${h * 0.55}px "Arial Narrow", Arial`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.shadowColor = fg; g.shadowBlur = 18;
  g.fillText(text, w / 2, h / 2);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  return t;
}

function tunnel(s) {
  s.background = new T.Color(0x07070a);
  s.fog = new T.Fog(0x07070a, 2, 14);
  const wall = std(0x2b2b33, 0.8);
  const floor = std(0x3a2e24, 0.6);
  for (const x of [-1.1, 1.1]) { const m = new T.Mesh(new T.BoxGeometry(0.1, 2.4, 14), wall); m.position.set(x, 1.2, -6); s.add(m); }
  const f = new T.Mesh(new T.PlaneGeometry(2.3, 14), floor); f.rotation.x = -Math.PI / 2; f.position.z = -6; s.add(f);
  const ceil = new T.Mesh(new T.PlaneGeometry(2.3, 14), wall); ceil.rotation.x = Math.PI / 2; ceil.position.set(0, 2.4, -6); s.add(ceil);
  for (let z = 0; z > -12; z -= 2) {
    const strip = new T.Mesh(new T.BoxGeometry(1.4, 0.04, 0.2), emissive(0xfff3d6, 1.4)); strip.position.set(0, 2.36, z); s.add(strip);
    const p = new T.PointLight(0xffe7c2, 3, 4); p.position.set(0, 2.1, z); s.add(p);
  }
  for (let z = -1; z > -11; z -= 2.5) for (const x of [-1.04, 1.04]) {
    const banner = new T.Mesh(new T.PlaneGeometry(0.9, 0.5), std(z % 5 ? 0x8b1e2d : 0x1d2b55));
    banner.position.set(x, 1.5, z); banner.rotation.y = x < 0 ? Math.PI / 2 : -Math.PI / 2; s.add(banner);
  }
  const court = new T.Mesh(new T.PlaneGeometry(6, 4), emissive(0xfff8e8, 2.2)); court.position.set(0, 1.2, -13); s.add(court);
  const wood = new T.Mesh(new T.PlaneGeometry(6, 4), std(0xc58b4c, 0.4)); wood.rotation.x = -Math.PI / 2; wood.position.set(0, 0.001, -12); s.add(wood);
  return { from: new T.Vector3(0, 1.3, 2.5), to: new T.Vector3(0, 0.7, -9.2), look: new T.Vector3(0, 0.5, -11), stand: new T.Vector3(0, 0.25, -10.8), spot: 0xfff3d6 };
}

function queue(s, rng) {
  s.background = new T.Color(0x060814);
  s.fog = new T.FogExp2(0x060814, 0.09);
  const street = new T.Mesh(new T.PlaneGeometry(30, 30), std(0x15161c, 0.25, 0.4)); street.rotation.x = -Math.PI / 2; s.add(street);
  const curb = new T.Mesh(new T.BoxGeometry(30, 0.12, 2.2), std(0x2a2a30, 0.8)); curb.position.set(0, 0.06, -1.6); s.add(curb);
  const shop = new T.Mesh(new T.BoxGeometry(5, 3.2, 1), std(0x1c1c22, 0.7)); shop.position.set(1.2, 1.6, -3.2); s.add(shop);
  const win = new T.Mesh(new T.PlaneGeometry(2.4, 1.6), emissive(0xffe6b0, 1.5)); win.position.set(1.6, 1.3, -2.69); s.add(win);
  const sign = new T.Mesh(new T.PlaneGeometry(2.4, 0.6), new T.MeshBasicMaterial({ map: signTex('BOUTIQUE', '#ff4f8b'), transparent: true })); sign.position.set(1.2, 2.75, -2.68); s.add(sign);
  const light = new T.PointLight(0xffd9a0, 10, 6); light.position.set(1.6, 1.4, -1.8); s.add(light);
  const neon = new T.PointLight(0xff4f8b, 6, 5); neon.position.set(1.2, 2.8, -2.2); s.add(neon);
  const body = new T.CapsuleGeometry(0.17, 0.85, 4, 8);
  for (let i = 0; i < 14; i++) {
    const m = new T.Mesh(body, std([0x2a2d3a, 0x3a2a2a, 0x1f2f2a, 0x343434][i % 4], 0.9));
    m.position.set(-0.6 - i * 0.55 + rng() * 0.12, 0.62, -1.4 + rng() * 0.2);
    s.add(m);
    const head = new T.Mesh(new T.SphereGeometry(0.13, 10, 8), m.material); head.position.set(m.position.x, 1.32, m.position.z); s.add(head);
  }
  for (const x of [-6, -2]) {
    const pole = new T.Mesh(new T.CylinderGeometry(0.04, 0.05, 3.4, 8), std(0x444, 0.5, 0.6)); pole.position.set(x, 1.7, -0.6); s.add(pole);
    const lamp = new T.PointLight(0x9fb8ff, 5, 5); lamp.position.set(x, 3.3, -0.6); s.add(lamp);
  }
  const drops = new Float32Array(900 * 3);
  for (let i = 0; i < 900; i++) { drops[i * 3] = (rng() - 0.5) * 16; drops[i * 3 + 1] = rng() * 6; drops[i * 3 + 2] = (rng() - 0.6) * 10; }
  const rain = new T.Points(new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(drops, 3)), new T.PointsMaterial({ color: 0x9fb8ff, size: 0.025, transparent: true, opacity: 0.6 }));
  rain.name = 'rain';
  s.add(rain);
  return { from: new T.Vector3(-8, 1.6, 2.5), to: new T.Vector3(1.2, 1.25, -0.4), look: new T.Vector3(1.6, 1.1, -2.6), stand: new T.Vector3(1.6, 0.85, -2.45), spot: 0xffe6b0, rain };
}

function rooftop(s, rng) {
  s.background = new T.Color(0x0a0812);
  s.fog = new T.Fog(0x0a0812, 6, 30);
  const roof = new T.Mesh(new T.PlaneGeometry(8, 16), std(0x1a1a20, 0.5, 0.2)); roof.rotation.x = -Math.PI / 2; roof.position.z = -5; s.add(roof);
  const runway = new T.Mesh(new T.PlaneGeometry(1.2, 12), std(0xf2e9ff, 0.15, 0.1)); runway.rotation.x = -Math.PI / 2; runway.position.set(0, 0.01, -5); s.add(runway);
  for (let z = 0.5; z > -11; z -= 0.8) for (const x of [-0.7, 0.7]) {
    const bulb = new T.Mesh(new T.SphereGeometry(0.03, 8, 6), emissive(0xf2e9ff, 2)); bulb.position.set(x, 0.04, z); s.add(bulb);
  }
  const win = new T.MeshBasicMaterial({ color: 0xffd48a });
  for (let i = 0; i < 70; i++) {
    const h = 2 + rng() * 9;
    const b = new T.Mesh(new T.BoxGeometry(1 + rng() * 2, h, 1 + rng() * 2), std(0x15131c, 0.8));
    const a = rng() * Math.PI * 2, r = 9 + rng() * 12;
    b.position.set(Math.cos(a) * r, h / 2 - 3, Math.sin(a) * r - 6);
    s.add(b);
    for (let k = 0; k < 4; k++) { const w = new T.Mesh(new T.PlaneGeometry(0.2, 0.3), win); w.position.set(b.position.x + (rng() - 0.5), -3 + rng() * h, b.position.z + 1.01 + rng() * 0.5); s.add(w); }
  }
  for (let i = 0; i < 6; i++) { const seat = new T.Mesh(new T.BoxGeometry(0.4, 0.45, 0.4), std(0x2a2a30)); seat.position.set(i % 2 ? -1.6 : 1.6, 0.22, -1 - i * 1.6); s.add(seat); }
  return { from: new T.Vector3(0, 1.4, 3), to: new T.Vector3(0, 0.9, -7.2), look: new T.Vector3(0, 0.4, -9.5), stand: new T.Vector3(0, 0.3, -9.2), spot: 0xf2e9ff };
}

function city(s, rng) {
  s.background = new T.Color(0x0a0420);
  s.fog = new T.Fog(0x0a0420, 8, 40);
  const grid = new T.GridHelper(60, 60, 0xff2bd6, 0x7a1fff); grid.position.y = 0; s.add(grid);
  const sunC = document.createElement('canvas'); sunC.width = sunC.height = 256;
  const g = sunC.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#ffe14a'); gr.addColorStop(1, '#ff2bd6');
  g.fillStyle = gr; g.beginPath(); g.arc(128, 128, 120, 0, 7); g.fill();
  g.globalCompositeOperation = 'destination-out';
  for (let y = 140; y < 256; y += 18) g.fillRect(0, y, 256, 5 + (y - 140) / 14);
  const sunT = new T.CanvasTexture(sunC); sunT.colorSpace = T.SRGBColorSpace;
  const sun = new T.Mesh(new T.PlaneGeometry(14, 14), new T.MeshBasicMaterial({ map: sunT, transparent: true, fog: false })); sun.position.set(0, 5, -34); s.add(sun);
  for (let i = 0; i < 40; i++) {
    const h = 2 + rng() * 10;
    const tower = new T.Mesh(new T.BoxGeometry(1 + rng() * 1.5, h, 1 + rng() * 1.5), std(0x120a2a, 0.4, 0.6));
    const side = i % 2 ? 1 : -1;
    tower.position.set(side * (3 + rng() * 10), h / 2, -4 - rng() * 26);
    s.add(tower);
    const edge = new T.LineSegments(new T.EdgesGeometry(tower.geometry), new T.LineBasicMaterial({ color: i % 3 ? 0x1ff2ff : 0xff2bd6 }));
    edge.position.copy(tower.position);
    s.add(edge);
  }
  const pad = new T.Mesh(new T.CylinderGeometry(0.6, 0.7, 0.08, 40), new T.MeshBasicMaterial({ color: 0x1ff2ff })); pad.position.set(0, 0.04, -8); s.add(pad);
  return { from: new T.Vector3(0, 2.2, 6), to: new T.Vector3(0, 0.9, -5.6), look: new T.Vector3(0, 0.5, -8), stand: new T.Vector3(0, 0.45, -8), spot: 0x1ff2ff, hover: true };
}

const BUILDERS = { tunnel, queue, rooftop, city };

export class Diorama extends SceneBase {
  constructor({ kind, shoe, input, onDone }) {
    super({ fov: 50 });
    let seed = 7;
    const rng = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    this.hemi.intensity = 0.35;
    this.key.intensity = 0.4;
    this.cfg = (BUILDERS[kind] ?? tunnel)(this.scene, rng);
    this.shoe = shoe;
    shoe.position.copy(this.cfg.stand);
    shoe.scale.setScalar(0.001);
    this.scene.add(shoe);
    const spot = new T.SpotLight(this.cfg.spot, 25, 5, 0.5, 0.6);
    spot.position.copy(this.cfg.stand).add(new T.Vector3(0.3, 2.2, 1));
    spot.target = shoe;
    this.scene.add(spot);
    this.t = motion.reduced ? DURATION : 0;
    this.onDone = onDone;
    this.done = false;
    this.on(input, 'pointerup', () => { if (this.t < DURATION) this.t = DURATION; });
  }

  resize(size) {
    this.size = size;
    this.camera.aspect = size.aspect;
    this.camera.fov = size.aspect < 0.8 ? 62 : 50;
    this.camera.updateProjectionMatrix();
  }

  update(dt, t) {
    this.t += dt;
    const p = ease.inOut(clamp01(this.t / DURATION));
    this.camera.position.lerpVectors(this.cfg.from, this.cfg.to, p);
    this.camera.position.y += Math.sin(t * 1.4) * 0.02 * (1 - p);
    this.camera.lookAt(this.cfg.look);
    const reveal = ease.back(clamp01((this.t - DURATION * 0.72) / 0.9));
    this.shoe.scale.setScalar(Math.max(0.001, reveal * 0.55));
    this.shoe.rotation.y = t * 0.6;
    if (this.cfg.hover) this.shoe.position.y = this.cfg.stand.y + 0.08 + Math.sin(t * 2) * 0.03;
    const rain = this.cfg.rain;
    if (rain) {
      const a = rain.geometry.attributes.position;
      for (let i = 0; i < a.count; i++) { let y = a.getY(i) - dt * 7; if (y < 0) y += 6; a.setY(i, y); }
      a.needsUpdate = true;
    }
    if (!this.done && this.t > DURATION + 0.6) { this.done = true; this.onDone?.(); }
  }

  dispose() {
    this.scene.remove(this.shoe);
    super.dispose();
  }
}
