/* Pocket Tails: the cosy room (a diorama seen from the front) and the window that shows the real sky and weather.
   Structure comes from room.glb when it exists (Blender); this module also builds the same room procedurally so the game runs without it. */
import { THREE, toon } from './gfx.js';
import { makeProp } from './props.js';
import { DECOR } from './data.js';
import { sky as skyAt } from './weather.js';

export const ROOM = { x: 1.4, zBack: -2.2, zFront: 1.6, h: 2.3 };
export const FLOOR = { x0: -1.0, x1: 1.0, z0: -1.65, z1: 1.3 };

/* where each slot goes: [x, y, z, rotY] */
export const SPOTS = {
  rug: [0, 0, 0.1, 0], bed: [-0.8, 0, -1.55, 0.3], bedCat: [0.75, 0, -1.6, -0.2], post: [1.1, 0, -0.5, -0.3], plant: [-1.15, 0, -1.95, 0], lamp: [1.15, 0, -1.95, 0],
  art: [-0.95, 1.45, -2.17, 0], shelf: [-1.37, 1.2, -0.9, Math.PI / 2], box: [-0.85, 0, 0.55, 0.4], bowlFood: [-0.3, 0, -1.95, 0], bowlWater: [0.1, 0, -1.95, 0], egg: [1.0, 0, 0.75, 0],
};

function plankTexture() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256; const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 6; i++) { const y = i * 42.67; g.fillStyle = `rgba(150,100,70,${0.07 + (i % 2) * 0.05})`; g.fillRect(0, y, 256, 42.67); g.fillStyle = 'rgba(120,80,60,.18)'; g.fillRect(0, y, 256, 2); const off = (i * 71) % 200; g.fillRect(off, y, 2, 42.67); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 1.6); t.anisotropy = 2;
  return t;
}

export class Room {
  constructor() {
    this.group = new THREE.Group(); this.group.name = 'room';
    this.slots = {};                          // slot -> Object3D
    this.mats = { wall: toon('#ffd9c7'), floor: new THREE.MeshToonMaterial({ color: 0xe8c9a0, map: plankTexture(), gradientMap: toonRamp() }), trim: toon('#fff6ec') };
    this.build();
    this.windowCanvas = document.createElement('canvas'); this.windowCanvas.width = 128; this.windowCanvas.height = 160;
    this.windowTex = new THREE.CanvasTexture(this.windowCanvas); this.windowTex.colorSpace = THREE.SRGBColorSpace;
    this.glass.material = new THREE.MeshBasicMaterial({ map: this.windowTex });
    this.bowls = {};
    this.lights = {};
    this.lastSkyKey = '';
  }
  build() {
    const R = ROOM, g = this.group, m = this.mats;
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(R.x * 2, R.zFront - R.zBack), m.floor); floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, (R.zFront + R.zBack) / 2); g.add(floor); this.floor = floor;
    const back = new THREE.Mesh(new THREE.PlaneGeometry(R.x * 2, R.h), m.wall); back.position.set(0, R.h / 2, R.zBack); g.add(back); this.backWall = back;
    const left = new THREE.Mesh(new THREE.PlaneGeometry(R.zFront - R.zBack, R.h), m.wall); left.rotation.y = Math.PI / 2; left.position.set(-R.x, R.h / 2, (R.zFront + R.zBack) / 2); g.add(left);
    const right = new THREE.Mesh(new THREE.PlaneGeometry(R.zFront - R.zBack, R.h), m.wall); right.rotation.y = -Math.PI / 2; right.position.set(R.x, R.h / 2, (R.zFront + R.zBack) / 2); g.add(right);
    // baseboards and a chair rail make the box feel built
    const trim = (w, h, d, x, y, z, ry = 0) => { const t = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m.trim); t.position.set(x, y, z); t.rotation.y = ry; g.add(t); return t; };
    trim(R.x * 2, 0.14, 0.05, 0, 0.07, R.zBack + 0.025); trim(R.zFront - R.zBack, 0.14, 0.05, -R.x + 0.025, 0.07, (R.zFront + R.zBack) / 2, Math.PI / 2); trim(R.zFront - R.zBack, 0.14, 0.05, R.x - 0.025, 0.07, (R.zFront + R.zBack) / 2, Math.PI / 2);
    trim(R.x * 2, 0.05, 0.04, 0, 0.9, R.zBack + 0.02);
    // window with a sill and curtains
    const wx = 0.25, wy = 1.4, wz = R.zBack + 0.01;
    this.glass = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.25), new THREE.MeshBasicMaterial({ color: 0x9fd3ff })); this.glass.position.set(wx, wy, wz + 0.02); g.add(this.glass);
    const frame = toon('#fff6ec');
    for (const [w, h, x, y] of [[1.16, 0.08, 0, 0.65], [1.16, 0.08, 0, -0.65], [0.08, 1.38, 0.54, 0], [0.08, 1.38, -0.54, 0], [0.05, 1.3, 0, 0], [1.1, 0.05, 0, 0.05]]) { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.07), frame); b.position.set(wx + x, wy + y, wz + 0.05); g.add(b); }
    const sill = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.06, 0.2), frame); sill.position.set(wx, wy - 0.7, wz + 0.1); g.add(sill);
    const cur = toon('#ffb3c6');
    for (const sx of [-1, 1]) { const c = new THREE.Mesh(new THREE.BoxGeometry(0.3, 1.5, 0.08), cur); c.position.set(wx + sx * 0.72, wy - 0.02, wz + 0.1); g.add(c); const c2 = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), cur); c2.scale.set(1, 3.4, 0.5); c2.position.set(wx + sx * 0.72, wy - 0.1, wz + 0.12); g.add(c2); }
    // sunlight patch on the floor (shows during the day)
    this.sunPatch = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.4), new THREE.MeshBasicMaterial({ color: 0xfff3c2, transparent: true, opacity: 0.0, depthWrite: false }));
    this.sunPatch.rotation.x = -Math.PI / 2; this.sunPatch.position.set(0.6, 0.015, -0.6); this.sunPatch.rotation.z = 0.0; g.add(this.sunPatch);
    // bowls (always there: free, endless food and water)
    this.bowlFood = makeProp('bowl_food'); this.bowlWater = makeProp('bowl_water');
    this.place(this.bowlFood, SPOTS.bowlFood); this.place(this.bowlWater, SPOTS.bowlWater); g.add(this.bowlFood, this.bowlWater);
    this.bowlFoodFill = this.bowlFood.children[1]; this.bowlWaterFill = this.bowlWater.children[1];
    this.setBowl('food', 1); this.setBowl('water', 1);
  }
  place(o, s) { o.position.set(s[0], s[1], s[2]); o.rotation.y = s[3]; }
  setBowl(which, fill) { const f = which === 'food' ? this.bowlFoodFill : this.bowlWaterFill; if (f) f.visible = fill > 0.05; }
  /** The egg basket shows while an egg is waiting. */
  setEgg(egg) { if (egg && !this.eggNode) { this.eggNode = makeProp('egg_basket'); this.place(this.eggNode, SPOTS.egg); this.group.add(this.eggNode); } if (this.eggNode) this.eggNode.visible = !!egg; }
  /** A garland on the back wall that changes with the season, and the colour of the ground seen through the window. */
  setSeason(season, holiday = null) {
    const key = holiday || season;
    if (this.season === season && this.holiday === holiday) return; this.season = season; this.holiday = holiday; this.lastSkyKey = '';
    if (this.garland) this.group.remove(this.garland);
    this.garland = makeProp('garland_' + key); this.garland.position.set(0, 2.12, ROOM.zBack + 0.04); this.group.add(this.garland);
  }
  /** Applies the player's decoration (state.room) and the species present (for the default beds). */
  setDecor(room, species) {
    this.mats.wall.color.set(DECOR[room.wall]?.color || '#ffd9c7'); this.mats.floor.color.set(DECOR[room.floor]?.color || '#e8c9a0');
    for (const k of Object.keys(this.slots)) { this.group.remove(this.slots[k]); delete this.slots[k]; }
    const put = (slot, id, spot) => { if (!id) return; const o = makeProp(id); this.place(o, spot); this.group.add(o); this.slots[slot + ':' + id] = o; return o; };
    put('rug', room.rug, SPOTS.rug);
    if (room.bed) put('bed', room.bed, SPOTS.bed);
    else { if (species.has('dog')) put('bed', 'bed_dog', SPOTS.bed); if (species.has('cat')) put('bed', 'bed_cat', SPOTS.bedCat); }
    put('post', room.post, SPOTS.post); put('plant', room.plant, SPOTS.plant);
    const lamp = put('lamp', room.lamp, SPOTS.lamp); this.lampNode = lamp || null;
    put('art', room.art, SPOTS.art); put('shelf', room.shelf, SPOTS.shelf); put('box', room.box, SPOTS.box);
  }
  /** Draws the window (sky gradient, sun or moon, clouds, rain, snow) and returns the light settings for the scene. */
  setSky(hour, weather, now) {
    const s = skyAt(hour);
    const key = `${Math.floor(hour * 4)}|${weather.kind}|${this.season}`;
    if (key !== this.lastSkyKey) {
      this.lastSkyKey = key;
      const c = this.windowCanvas, g = c.getContext('2d'), W = c.width, H = c.height;
      const gr = g.createLinearGradient(0, 0, 0, H); const dull = weather.kind === 'clear' ? 0 : weather.kind === 'fog' ? 0.6 : 0.4;
      gr.addColorStop(0, mixHex(s.top, '#b8c2d0', dull)); gr.addColorStop(1, mixHex(s.hor, '#d8dde6', dull)); g.fillStyle = gr; g.fillRect(0, 0, W, H);
      const h = ((hour % 24) + 24) % 24;
      if (s.night) { g.fillStyle = '#fff'; for (let i = 0; i < 24; i++) { g.globalAlpha = weather.kind === 'clear' ? 0.9 : 0.25; g.fillRect((i * 53) % W, (i * 37) % (H * 0.7), 2, 2); } g.globalAlpha = 1; g.fillStyle = '#fff6d6'; g.beginPath(); g.arc(88, 40, 15, 0, 7); g.fill(); g.fillStyle = mixHex(s.top, '#000000', 0.0); g.beginPath(); g.arc(95, 36, 13, 0, 7); g.fill(); }
      else if (weather.kind === 'clear' || weather.kind === 'cloudy') { const a = ((h - 6) / 12) * Math.PI; g.fillStyle = '#fff3a8'; g.beginPath(); g.arc(W * (0.12 + 0.76 * (h - 6) / 14), H * (0.62 - Math.sin(Math.max(0, Math.min(Math.PI, a))) * 0.45), 16, 0, 7); g.fill(); }
      g.fillStyle = 'rgba(255,255,255,.92)';
      const nClouds = weather.kind === 'clear' ? 2 : weather.kind === 'cloudy' ? 5 : 6;
      for (let i = 0; i < nClouds; i++) { const x = (i * 47 + 20) % W, y = 18 + (i * 29) % 60; g.beginPath(); g.ellipse(x, y, 24, 9, 0, 0, 7); g.ellipse(x + 14, y - 5, 15, 8, 0, 0, 7); g.ellipse(x - 14, y - 3, 14, 7, 0, 0, 7); g.fill(); }
      if (weather.kind === 'rain') { g.strokeStyle = 'rgba(180,215,255,.85)'; g.lineWidth = 1.6; for (let i = 0; i < 40; i++) { const x = (i * 29) % W, y = (i * 53) % H; g.beginPath(); g.moveTo(x, y); g.lineTo(x - 4, y + 12); g.stroke(); } }
      if (weather.kind === 'snow') { g.fillStyle = '#fff'; for (let i = 0; i < 40; i++) { g.beginPath(); g.arc((i * 29) % W, (i * 53) % H, 1.8, 0, 7); g.fill(); } }
      if (weather.kind === 'fog') { g.fillStyle = 'rgba(235,240,245,.55)'; g.fillRect(0, 0, W, H); }
      // ground strip
      const gr1 = { spring: ['#8fd9a0', '#74c98a'], summer: ['#7fd37a', '#62bd68'], autumn: ['#dcb872', '#c99a55'], winter: ['#f2f6fb', '#dfe8f2'] }[this.season || 'spring'], snowy = weather.kind === 'snow' || this.season === 'winter';
      g.fillStyle = s.night ? '#2a3a4a' : snowy ? '#f2f6fb' : gr1[0]; g.fillRect(0, H - 26, W, 26); g.fillStyle = s.night ? '#1f2c39' : snowy ? '#dfe8f2' : gr1[1]; g.fillRect(0, H - 14, W, 14);
      this.windowTex.needsUpdate = true;
    }
    this.sunPatch.material.opacity = (!s.night && weather.kind === 'clear') ? 0.22 : weather.kind === 'cloudy' ? 0.08 : 0;
    return s;
  }
}

function mixHex(a, b, t) { const A = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16)), B = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16)); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); }

import { toonRamp } from './gfx.js';
