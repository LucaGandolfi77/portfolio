// Draws the simulation. Reads it every frame, never changes it.
import * as THREE from '../../vendor/three.js';
import { U, solid, leaf, plain, ghost, haloTexture } from './shade.js';
import { Sky } from './sky.js';
import { terrain, water, fixed, plants, horizon } from './land.js';
import { load, statics, Actor } from './assets.js';
import { lighten } from './crowd.js';
import { Far } from './far.js';
import { Paese } from './paese.js';
import { BELL, NODES, nodeReady, WRECK, ROOM } from '../sim/sim.js';
import * as W from '../sim/world.js';
import { SPECIES } from '../data/species.js';
import { OBJECTS } from '../data/items.js';
import { PEOPLE, FOLK } from '../data/people.js';
import { BELL_AT } from '../data/quests.js';
import { FEASTS, POINTS as SPOTS } from '../data/feasts.js';

const SIZE = { olmo: 0.76, ide: 0.93, ettore: 1.06, zeno: 1.05, tosca: 0.97, amedeo: 1.03, lia: 0.8, celeste: 0.98, oreste: 1.09 };
const V = THREE.Vector3, lerp = (a, b, t) => a + (b - a) * t, ang = (a, b, t) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t;
export const TIERS = [{ px: 1, sh: 0, plants: 0.45 }, { px: 1.3, sh: 512, plants: 0.7 }, { px: 1.6, sh: 1024, plants: 1 }, { px: 2, sh: 1024, plants: 1 }];

export class View {
  constructor(canvas, sim, opts) {
    this.sim = sim; this.canvas = canvas; this.o = opts; this.geo = {}; this.actors = {}; this.fauna = new Map(); this.nodeMesh = {}; this.placed = new Map(); this.halos = [];
    this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.r.shadowMap.enabled = true; this.r.shadowMap.type = THREE.PCFShadowMap; this.r.toneMapping = THREE.NoToneMapping;
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(46, 1, 0.5, 420);
    this.out = new THREE.Group(); this.inn = new THREE.Group(); this.inn.visible = false; this.scene.add(this.out, this.inn);
    this.sky = new Sky(this.scene);
    this.yaw = 0; this.zoom = 1; this.at = new V(sim.s.player.x, 1.5, sim.s.player.z); this.dist = 20; this.pitch = 0.66; this.shiftY = 0;
    this.tier = 2; this.frames = []; this.good = 0; this.cine = null; this.talkTo = null; this.t = 0; this.ray = new THREE.Raycaster();
    this.wheelSpin = 0; this.fx = []; this.haloTex = haloTexture();
  }
  async start(onStep) {
    await Promise.all([statics('mondo', this.geo).then(onStep), load('gente').then((g) => { this.people = g; onStep?.(); })]);
    const o = this.out;
    o.add(terrain()); this.water = water(this.sky); o.add(this.water); o.add(horizon());
    this.hz = o.children[o.children.length - 1];
    const { inst, scene } = fixed(this.geo, o); this.scenery = scene; this.flora = plants(this.geo, o, inst);
    this.wheel = new THREE.Mesh(this.geo.ruota, solid); this.wheel.position.set(-13.4, 2.9, -28.25); this.wheel.castShadow = true; o.add(this.wheel);
    this.me = new Actor(this.people, 'custode'); this.scene.add(this.me.root); this.me.play('idle');
    this.boat = new THREE.Mesh(this.geo.barca, solid); this.boat.castShadow = true; this.boat.scale.setScalar(0); o.add(this.boat);
    for (const id of FOLK) { const a = new Actor(this.people, id); a.root.scale.setScalar(SIZE[id] || 1); a.boat = new THREE.Mesh(this.geo.barcaposta, solid); a.boat.visible = false; a.boat.castShadow = true; o.add(a.root, a.boat); this.actors[id] = a; a.play('idle', { offset: id.length }); }
    this.mailboat = new THREE.Mesh(this.geo.barcaposta, solid); this.mailboat.castShadow = true; o.add(this.mailboat);
    for (const n of NODES) { if (n.type === 'miele') { const h = new THREE.Mesh(this.geo.alveare, solid); h.position.set(n.x, W.ground(n.x, n.z) - 0.03, n.z - 0.62); h.rotation.y = Math.sin(n.x * 5) * 0.5; h.castShadow = h.receiveShadow = true; o.add(h); } const m = new THREE.Mesh(this.geo['g_' + n.type], n.type === 'canna' || n.type === 'fiore' || n.type === 'erba' || n.type === 'rete' ? leaf : solid); m.position.set(n.x, n.type === 'rete' ? 1.72 : W.ground(n.x, n.z) - 0.02, n.z); m.rotation.y = n.x * 3; m.castShadow = true; m.visible = false; o.add(m); this.nodeMesh[n.id] = m; }
    this.bottle = new THREE.Mesh(this.geo.bottiglia, plain); this.bottle.position.set(WRECK[0], W.ground(...WRECK) + 0.05, WRECK[1]); this.bottle.rotation.z = 0.5; this.bottle.scale.setScalar(1.7); o.add(this.bottle);
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.52, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff6dc', transparent: true, opacity: 0.8, depthWrite: false, fog: false })); this.ring.renderOrder = 4; this.scene.add(this.ring);
    this.lights(); this.weather(); this.lumi(); this.places(); this.points = SPOTS; this.farStart();
    this.setTier(this.tier); this.resize();
    this.r.compile(this.scene, this.cam);
  }
  /** Second wave: furniture, room, animals. */
  async rest(onStep) {
    await statics('oggetti', this.geo); onStep?.(); await statics('stanza', this.geo); onStep?.();
    const room = new THREE.Mesh(this.geo.stanza, plain); room.receiveShadow = true; this.inn.add(room); this.feasts(); await this.villageStart(); onStep?.();
    this.ready2 = true;
    for (const sp of Object.keys(SPECIES)) { await load(sp); onStep?.(); }
  }
  halo(x, y, z, s, color, parent = this.out) {
    const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.haloTex, color, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false })); m.position.set(x, y, z); m.scale.setScalar(s); m.renderOrder = 5; parent.add(m);
    const g = new THREE.Mesh(this.discGeo ||= new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: this.haloTex, color, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false }));
    g.scale.setScalar(s * 1.5); g.renderOrder = 3; parent.add(g);
    const h = { m, g, s, ground: true }; this.halos.push(h); return h;
  }
  lights() {
    for (const b of W.BUILDINGS) if (['casa', 'ide', 'posta', 'mirta', 'bruna', 'nives', 'farocasa', 'casone', 'mulino', 'baracca', 'osservatorio', 'terme'].includes(b.id)) { const x = b.x + Math.sin(b.r) * (b.d / 2 + 0.6), z = b.z + Math.cos(b.r) * (b.d / 2 + 0.6); const h = this.halo(x, W.ground(x, z) + 1.25, z, 2.6, '#ffb45e'); h.g.position.set(x, W.ground(x, z + 0.6) + 0.06, z + 0.7); }
    const pl = W.BUILDINGS.find((b) => b.id === 'palafitta'); this.halo(pl.x - 0.4, W.ground(pl.x, pl.z) + 2.9, pl.z + 1.2, 2.6, '#ffb45e').ground = false;
    const f = this.halo(31.7, 2.3, 21.4, 3.4, '#ff8a3c'); f.g.position.set(31.7, 1.62, 22.6);
    const n = this.halo(-33.8, 6.7, 31.4, 4.5, '#ffd58a'); n.ground = false;
    for (const [k, px, pz, a = 0] of W.PROPS) if (k === 'lampione') { const x = px + Math.cos(a) * 0.46, z = pz - Math.sin(a) * 0.46, h = this.halo(x, W.ground(px, pz) + 2.1, z, 2.8, '#ffc676'); h.g.position.set(x, W.ground(x, z) + 0.06, z); }
    for (const sx of [-1, 1]) { const h = this.halo(W.DAM.gate + sx * 2.95, 3.05, W.DAM.z - 1.2, 1.6, sx < 0 ? '#ff7a5a' : '#8af0b0'); h.ground = false; }
    const c = this.halo(-61, W.ground(-61, -20.4) + 3.6, -16.4, 2.6, '#ffd08a'); c.ground = false;
  }
  /** Everything the missions show: marks, lost things, the great bell, the lighthouse beam. */
  places() {
    const o = this.out, put = (n, x, z, y, r = 0) => { const m = new THREE.Mesh(this.geo[n], ['panni', 'strappo', 'pennone'].includes(n) ? leaf : solid); m.position.set(x, y, z); m.rotation.y = r; m.castShadow = m.receiveShadow = true; o.add(m); return m; };
    const MODEL = { paratoia: 'paratoia', sfiato: 'sfiato', tacca0: 'tacca', tacca1: 'tacca', tacca2: 'tacca', stivale: 'stivale', grammofono: 'grammofono', ancora: 'ancora', bambola: 'marionetta', fior1: 'fiorsale', fior2: 'fiorsale', fior3: 'fiorsale', strappo1: 'strappo', strappo2: 'strappo', strappo3: 'strappo', arnia1: 'alveare', arnia2: 'alveare', arnia3: 'alveare', cero1: 'cero', cero2: 'cero', cero3: 'cero', cero4: 'cero', saracinesca: 'paratoia', vento1: 'anemometro', vento2: 'anemometro', vento3: 'anemometro', bandiera1: 'pennone', bandiera2: 'pennone', bandiera3: 'pennone', sacco1: 'sacchi', sacco2: 'sacchi', sacco3: 'sacchi', sacco4: 'sacchi', elmo: 'elmo', scarpone: 'scarpone', scrigno: 'scrigno', peso1: 'peso', peso2: 'peso', filo1: 'marionetta', filo2: 'marionetta', filo3: 'marionetta' };
    this.spotMesh = {}; this.flames = {};
    for (const [k, n] of Object.entries(MODEL)) { const S = SPOTS[k], deck = W.onDeck(S.x, S.z), y = deck ? W.DECK_Y : W.ground(S.x, S.z) - 0.02, side = n === 'strappo' ? 0.95 : n === 'tacca' || n === 'cero' || n === 'alveare' || n === 'anemometro' || n === 'pennone' || n === 'sacchi' ? 0.55 : 0; this.spotMesh[k] = put(n, S.x + (n === 'strappo' && k !== 'strappo1' ? side : 0), S.z - (k === 'strappo1' ? side : n === 'strappo' ? 0 : side), y, k === 'strappo1' ? -0.24 : n === 'strappo' ? Math.PI / 2 : n === 'cero' ? 0 : S.x);
      if (n === 'cero') { const f = new THREE.Mesh(this.geo.fiamma, plain); f.position.set(0, 1.12, 0); this.spotMesh[k].add(f); f.halo = this.halo(0, 1.2, 0, 1.7, '#ffbf6a', this.spotMesh[k]); f.halo.g.position.y = 0.05; this.flames[k] = f; } }
    { const m = this.spotMesh.saracinesca; m.position.z -= 1.5; m.position.y = W.ground(m.position.x, m.position.z) + 0.05; m.rotation.y = Math.PI; m.scale.setScalar(1.7); }
    // the lift net of Crooked Valley
    const [bx, bz] = [51.2, 60.9], by = W.DECK_Y; put('bilancia', bx, bz, by); this.retona = put('retona', bx, bz + 3.2, by + 3.8); this.retona.castShadow = false; this.netY = -2.4;
    // the great bell, its floats and its frame
    this.bell = new THREE.Group(); const b = new THREE.Mesh(this.geo.campanone, solid); b.castShadow = true; this.bell.add(b); this.bell.b = b; this.bell.f = new THREE.Mesh(this.geo.barilotti, solid); this.bell.add(this.bell.f); o.add(this.bell);
    this.frame = put('castello', 0, 0, 0); this.swing = 0;
    // the sail
    this.sail = new THREE.Mesh(this.geo.vela, solid); this.sail.castShadow = true; this.sail.visible = false; this.boat.add(this.sail);
    // the beam: two soft wedges of light, brighter at the lamp
    const F = W.BUILDINGS.find((q) => q.id === 'faro'), L = 58, g = new THREE.BufferGeometry(), p = [], a = []; const n = 10;
    for (const s of [1, -1]) for (let i = 0; i < n; i++) { const q = i / n * 6.2832, w = (i + 1) / n * 6.2832, R = 3.4; p.push(0, 0, 0, Math.cos(q) * R, Math.sin(q) * R - 5, s * L, Math.cos(w) * R, Math.sin(w) * R - 5, s * L); a.push(1, 0, 0); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('a', new THREE.Float32BufferAttribute(a, 1));
    this.beam = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { k: { value: 0 } }, vertexShader: 'attribute float a; varying float v; void main(){ v = a; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }', fragmentShader: 'uniform float k; varying float v; void main(){ gl_FragColor = vec4(1., .8, .46, k * (.02 + v * v * .2)); }' }));
    this.beam.position.set(F.x, W.ground(F.x, F.z) + 9.75, F.z); this.beam.frustumCulled = false; this.beam.renderOrder = 6; this.beam.visible = false; o.add(this.beam);
    this.lamp = this.halo(F.x, this.beam.position.y, F.z, 5.5, '#ffe2a0'); this.lamp.ground = false; this.lamp.off = true;
    this.marks = []; for (let i = 0; i < 5; i++) { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.spotTex ||= this.makeSpot(), transparent: true, depthWrite: false, fog: false })); m.scale.setScalar(0.72); m.renderOrder = 7; m.visible = false; o.add(m); this.marks.push(m); }
  }
  makeSpot() { // a small tide mark: something to do here
    const c = document.createElement('canvas'); c.width = c.height = 96; const g = c.getContext('2d'); g.translate(48, 48); g.fillStyle = '#f5efe0'; g.strokeStyle = '#c98f2e'; g.lineWidth = 6; g.lineJoin = 'round'; g.beginPath(); g.moveTo(0, -40); g.lineTo(36, 0); g.lineTo(0, 40); g.lineTo(-36, 0); g.closePath(); g.fill(); g.stroke();
    g.strokeStyle = '#2f6f73'; g.lineWidth = 6; g.lineCap = 'round'; for (const y of [-9, 7]) { g.beginPath(); g.moveTo(-17, y); g.quadraticCurveTo(-8, y - 10, 0, y); g.quadraticCurveTo(8, y + 10, 17, y); g.stroke(); } const x = new THREE.CanvasTexture(c); x.colorSpace = THREE.SRGBColorSpace; return x;
  }
  ringBell() { this.swing = 7; }
  /** The square on the four feast nights, and what the tide leaves. Built once, shown when it is time. */
  feasts() {
    const [cx, cz] = [W.PLACES.piazza[0], W.PLACES.piazza[1] + 0.6], put = (g, n, x, z, r = 0, y = null, mat = leaf) => { const m = new THREE.Mesh(this.geo[n], mat); m.position.set(x, y ?? W.ground(x, z) - 0.02, z); m.rotation.y = r; m.castShadow = n !== 'f_fiamme'; m.receiveShadow = true; g.add(m); return m; };
    this.fe = {}; this.feSpot = {};
    for (const [k, F] of Object.entries(FEASTS)) {
      const g = this.fe[k] = new THREE.Group(); g.visible = false; this.out.add(g); put(g, { nastri: 'f_palo', lumi: 'f_palo', sale: 'f_pesa', falo: 'f_falo' }[k], cx, cz, k === 'sale' ? 0.35 : 0);
      for (const [x, z, r] of [[-6.6, -4.2, 1.35], [6.6, -8.2, 0.5], [2.4, 2.9, -0.12]]) { const n = k === 'nastri' || k === 'sale' ? 'f_festoni' : 'f_filo'; put(g, n, x, z, r); if (n === 'f_filo') for (const q of [-1.3, 0, 1.3]) { const h = this.halo(x + Math.cos(r) * q, W.ground(x, z) + 2.1, z - Math.sin(r) * q, 1.7, '#ffb45e', g); h.g.position.set(x + Math.cos(r) * q, W.ground(x, z) + 0.06, z - Math.sin(r) * q); } }
      if (k === 'falo') { this.fire = put(g, 'f_fiamme', cx, cz, 0, null, plain); this.fire.halo = this.halo(cx, W.ground(cx, cz) + 1.2, cz, 7, '#ff8a3c', g); this.fire.halo.g.position.set(cx, W.ground(cx, cz) + 0.07, cz); }
      F.at.forEach(([x, z], i) => { const id = `${k}${i}`, S = this.feSpot[id] = { k, x, z };
        if (k === 'nastri') { S.after = put(g, 'f_barchetta', x, z, i); S.after.halo = this.halo(0, 0.3, 0, 1.6, '#ffbf6a', S.after); S.after.halo.ground = false; }
        if (k === 'lumi') { S.before = put(g, 'f_paletto', x, z, i); S.after = put(g, 'f_lampioncino', x, z, i); S.after.halo = this.halo(0.29, 1.15, 0, 2.6, '#ffb45e', S.after); S.after.halo.g.position.y = 0.06; }
        if (k === 'sale') S.after = put(g, 'f_cesta', x, z, i);
        if (k === 'falo') S.before = put(g, 'f_fascina', x, z, i * 1.3); });
    }
    const g = this.out; this.chest = put(g, 'f_cassa', 0, 0, 0.5); this.drift = new THREE.Mesh(this.geo.bottiglia, plain); this.drift.scale.setScalar(1.9); g.add(this.drift); this.shine = this.halo(0, 0, 0, 5, '#6ff0e0'); this.shine.off = true; this.chest.visible = this.drift.visible = false;
  }
  feastFrame(dt) {
    if (!this.fe) return; const sim = this.sim, s = sim.s, now = sim.feastNow(), f = now && s.feasts[now], done = f && f.day === s.day ? f.done : [], t = this.t, wy = sim.waterY;
    for (const [k, g] of Object.entries(this.fe)) g.visible = k === now;
    if (now) for (const [id, S] of Object.entries(this.feSpot)) if (S.k === now) { const d = done.includes(id); if (S.before) S.before.visible = !d; if (S.after) { S.after.visible = d; if (S.after.halo) S.after.halo.off = !d; if (d && now === 'nastri') { S.go = Math.min(1, (S.go || 0) + dt * 0.03); const x = S.x - S.go * 4 + Math.sin(t * 0.2 + S.z) * 0.4, z = S.z + S.go * 6; S.after.position.set(x, Math.max(wy, W.ground(x, z)) + 0.02 + Math.sin(t * 1.6 + S.z) * 0.02, z); S.after.rotation.y = 0.6 + Math.sin(t * 0.3 + S.z) * 0.4; } else S.go = 0; } }
    if (now === 'falo') { const k = done.length / 3, h = (0.3 + 0.75 * k) * (1 + 0.1 * Math.sin(t * 9) + 0.05 * Math.sin(t * 23)); this.fire.visible = k > 0; this.fire.halo.off = k === 0; this.fire.scale.set(0.5 + 0.5 * k, h, 0.5 + 0.5 * k); this.fire.rotation.y = Math.sin(t * 5) * 0.2; this.fire.halo.m.scale.setScalar(4 + 4 * k); if (k > 0 && Math.random() < dt * 9 * k) this.puff(this.fire.position.x, this.fire.position.y + 1.4, this.fire.position.z, '#ffb45e', 1, 1.9, 0.12); }
    const T = s.tide && SPOTS[s.tide], kind = s.tide?.slice(0, -1), up = T && sim.spotReady(s.tide), g = T && W.ground(T.x, T.z);
    this.chest.visible = kind === 'cassa' && up; this.drift.visible = kind === 'foglio' && up; this.shine.off = !(kind === 'lucciola' && up); if (!up) return;
    if (kind === 'cassa') this.chest.position.set(T.x, g - 0.06, T.z); else if (kind === 'foglio') { this.drift.position.set(T.x, Math.max(g, wy) - 0.12 + Math.sin(t * 1.4) * 0.04, T.z); this.drift.rotation.set(0.5 + Math.sin(t * 0.9) * 0.15, t * 0.2, 0.4); }
    else { this.shine.m.position.set(T.x, wy + 0.1, T.z); this.shine.g.position.set(T.x, wy + 0.05, T.z); this.shine.g.scale.setScalar(4 + Math.sin(t) * 0.5); if (Math.random() < dt * 5) { const a = Math.random() * 6.28, r = Math.random() * 2.4; this.puff(T.x + Math.sin(a) * r, wy + 0.05, T.z + Math.cos(a) * r, '#9ff8ec', 1, 0.3, 0.2); } }
  }
  missions(dt) {
    const sim = this.sim, s = sim.s, open = sim.spotsOpen(), t = this.t, wy = sim.waterY, near = (x, z, d) => Math.hypot(x - this.at.x, z - this.at.z) < d;
    for (const [k, m] of Object.entries(this.spotMesh)) { const S = SPOTS[k], show = S.show; m.visible = near(S.x, S.z, 60) && (show === 'always' || (show === 'wanted' ? k in open : show === 'after' ? sim.spotDone(k) : false)); if (k === 'paratoia') m.rotation.z = sim.spotDone(k) || !(k in open) ? 0 : 0.28; }
    for (const [k, f] of Object.entries(this.flames)) { const on = sim.spotDone(k) && U.glow.value > 0.25; f.visible = on; f.scale.set(1, 1 + 0.14 * Math.sin(t * 11 + f.id), 1); f.halo.off = !on; }
    let i = 0; if (!this.talkTo && !this.cine && !this.edit && !this.photo) for (const k of Object.keys(open)) { const S = SPOTS[k]; if (i >= this.marks.length || !near(S.x, S.z, 42) || this.focus?.id === k) continue; const m = this.marks[i++], ok = sim.spotReady(k); m.visible = true; m.material.opacity = ok ? 1 : 0.42; m.position.set(S.x, Math.max(this.footY(S.x, S.z, false), wy) + 2 + Math.sin(t * 2.2 + i) * 0.08, S.z); }
    for (; i < this.marks.length; i++) this.marks[i].visible = false;
    this.netY = lerp(this.netY, sim.spotDone('bilancia') ? 0 : -2.4, Math.min(1, dt * 0.8)); this.retona.position.y = W.DECK_Y + 3.8 + this.netY; this.retona.visible = near(51, 62, 80);
    // the bell: buried, floated, towed, hung
    const B = this.bell, at = s.flags.campana, dug = sim.spotDone('fango'), tied = sim.spotDone('botti'), towed = sim.spotDone('traino'), F = SPOTS.fango; B.visible = dug; B.f.visible = tied && !at; this.frame.visible = !!at && at !== 'borgo';
    if (at) { const [x, z] = BELL_AT[at], g = W.ground(x, z); if (at === 'borgo') B.position.set(x, g - 0.06 + 7.42, z); else { this.frame.position.set(x, g - 0.03, z); B.position.set(x, g + 2.76, z); } this.swing = Math.max(0, this.swing - dt); const q = Math.min(1, this.swing / 3); B.rotation.set(0, 0, Math.sin(t * 2.6) * 0.32 * q); }
    else if (towed) { B.position.set(8.2, Math.max(wy + 0.12, W.ground(8.2, 15) + 1.1), 15); B.rotation.set(Math.sin(t * 0.9) * 0.03, 0.5, Math.sin(t * 1.2) * 0.04); }
    else if (dug) { const g = W.ground(F.x, F.z), up = tied ? Math.max(g + 0.72, wy + 0.12) : g + 0.72, fl = up > g + 0.8; B.position.set(F.x, up, F.z - (tied ? 0 : 0.6)); B.rotation.set(fl ? Math.sin(t * 0.9) * 0.04 : 0.2, 0.5, fl ? Math.sin(t * 1.2) * 0.05 : 0.42); }
    this.sail.visible = !!s.flags.vela; this.sail.rotation.y = Math.sin(t * 0.8) * 0.05;
    const k = s.flags.faro ? U.glow.value : 0; this.beam.visible = k > 0.3; this.beam.material.uniforms.k.value = Math.max(0, k - 0.3) * 1.4; this.beam.rotation.y = t * 6.2832 / 22; this.lamp.off = !s.flags.faro;
  }
  weather() {
    const n = 420, p = new Float32Array(n * 6), k = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { const x = Math.random() * 26 - 13, y = Math.random() * 14, z = Math.random() * 26 - 13; p.set([x, y, z, x, y, z], i * 6); k[i * 2 + 1] = 1; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('k', new THREE.BufferAttribute(k, 1));
    this.rain = new THREE.LineSegments(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uTime: U.time, c: { value: new V() }, a: { value: 0 } }, vertexShader: 'attribute float k; uniform float uTime; uniform vec3 c; void main(){ vec3 p = position; p.y = mod(p.y - uTime * 15., 14.) + k * .42; p.x += p.y * .1; gl_Position = projectionMatrix * viewMatrix * vec4(p + c, 1.); }', fragmentShader: 'uniform float a; void main(){ gl_FragColor = vec4(.86,.92,.96,a); }' }));
    this.rain.frustumCulled = false; this.rain.renderOrder = 6; this.out.add(this.rain);
    const m = 90, q = new Float32Array(m * 3); for (let i = 0; i < m * 3; i++) q[i] = Math.random(); const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.BufferAttribute(q, 3));
    this.motes = new THREE.Points(mg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: U.time, c: { value: new V() }, col: { value: new THREE.Color() }, a: { value: 0.4 }, s: { value: 5 } },
      vertexShader: 'uniform float uTime,s; uniform vec3 c; varying float f; void main(){ vec3 p = position; float t = uTime * .05; p = fract(p + vec3(t * (.4 + position.y), sin(t * 3. + position.x * 9.) * .06, t * .3) - c / vec3(26., 5., 26.)) - .5; f = .5 + .5 * sin(uTime * (1. + position.x * 2.) + position.z * 40.); vec4 m = viewMatrix * vec4(p * vec3(26., 5., 26.) + c + vec3(0., 2., 0.), 1.); gl_Position = projectionMatrix * m; gl_PointSize = s * 22. / -m.z; }',
      fragmentShader: 'uniform vec3 col; uniform float a; varying float f; void main(){ float r = length(gl_PointCoord - .5); if (r > .5) discard; gl_FragColor = vec4(col, a * f * smoothstep(.5, .1, r)); }' }));
    this.motes.frustumCulled = false; this.motes.renderOrder = 6; this.out.add(this.motes);
  }
  lumi() { // paper lights on the water for the feast
    this.lum = new THREE.Group(); for (let i = 0; i < 16; i++) { const m = new THREE.Mesh(this.geo.lume, plain); const a = i * 0.7; m.userData = { x: 4 + Math.sin(a) * (3 + i * 0.7), z: 15 + Math.cos(a) * 3.6, p: i }; this.lum.add(m); const h = this.halo(0, 0.3, 0, 1.5, '#ffbf6a', m); h.ground = false; } 
    for (let i = 0; i < 9; i++) { const m = new THREE.Mesh(this.geo.lume, plain), a = i / 9 * 6.283; m.userData = { land: 1, x: Math.sin(a) * 4.6, z: -2.4 + Math.cos(a) * 3.9 }; m.position.set(m.userData.x, W.ground(m.userData.x, m.userData.z), m.userData.z); this.lum.add(m); const h = this.halo(0, 0.4, 0, 2.6, '#ffb45e', m); h.g.position.y = 0.06; }
    this.lum.visible = false; this.out.add(this.lum);
  }

  /* ---------- frame ---------- */
  setTier(t) {
    this.tier = Math.max(0, Math.min(TIERS.length - 1, t)); const T = TIERS[this.tier];
    this.r.setPixelRatio(Math.min(window.devicePixelRatio || 1, T.px)); this.sky.shadows(T.sh);
    if (this.flora) for (const l of Object.values(this.flora)) for (const c of l) c.density = T.plants;
    if (this.scenery) this.scenery.last[0] = 1e9;
    this.resize();
  }
  resize() {
    const w = this.o.w?.() ?? innerWidth, h = this.o.h?.() ?? innerHeight; this.w = w; this.h = h;
    this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.fov = w < h ? 46 : 34; this.cam.updateProjectionMatrix(); U.aspect.value = w / h;
  }
  /** Lowers the quality only if that really helps: a phone in low power mode is capped at 30 fps whatever we draw. */
  adapt(ms) {
    if (this.o.fixedTier || document.hidden || this.settled) return;
    this.played = (this.played || 0) + ms; if (this.played < 4000 || ms > 250) return;
    this.frames.push(ms); if (this.frames.length < 90) return;
    const m = [...this.frames].sort((a, b) => a - b)[60]; this.frames = [];
    if (this.trial) { const { from, was } = this.trial; this.trial = null; if (m > was * 0.88) { this.setTier(from); this.settled = true; return; } }
    if (m > 22 && this.tier > 0) { this.trial = { from: this.tier, was: m }; this.fell = this.tier; this.setTier(this.tier - 1); this.good = 0; }
    else if (m < 18 && this.tier < 3 && this.tier + 1 !== this.fell) { if (++this.good > 4) { this.good = 0; this.setTier(this.tier + 1); } } else this.good = 0;
  }
  footY(x, z, boat) { const c = W.cellOf(x, z); if (W.onDeck(x, z) && W.deck[c]) return W.DECK_Y; if (W.onDeck(x, z)) return W.DECK_Y; const g = W.ground(x, z); return boat ? Math.max(g, this.sim.waterY) : W.deck[c] ? Math.max(g, W.DECK_Y - 0.02) : g; }

  render(dt) {
    const sim = this.sim, s = sim.s, p = s.player; this.t += dt; const t = this.t, calm = this.o.calm?.() ? 0.25 : 1;
    U.time.value = t * (calm < 1 ? 0.5 : 1); U.water.value = sim.waterY;
    U.wet.value = sim.waterY > U.wet.value ? sim.waterY : Math.max(sim.waterY, U.wet.value - dt * 0.018);
    this.water.position.y = sim.waterY; this.water.material.uniforms.uFlow.value = lerp(this.water.material.uniforms.uFlow.value, sim.waterY === W.LEVEL_Y[s.level] ? 0 : 1, Math.min(1, dt * 2));
    const inn = this.inside(); this.out.visible = !inn; this.inn.visible = inn; this.me.root.visible = inn === p.in;
    this.player(dt); this.folk(dt); this.animals(dt); this.things(dt); this.missions(dt); this.farFrame(dt); this.feastFrame(dt); this.villageFrame(dt);
    this.camera(dt, calm); if (!inn) this.scenery.update(this.cam, this.at, this.wide > 0 || this.cine ? 1.5 : 1);
    this.sky.update(dt, this.photo?.hour ?? s.phase + s.t / BELL, s.weather, s.season, inn ? new V(0, 0, 0) : this.at, calm < 1, inn);
    if (inn) { this.sky.dome.visible = false; this.scene.background ||= new THREE.Color('#2a2320'); this.scene.fog.near = 90; this.scene.fog.far = 200; this.sky.sun.position.set(6, 16, 12); this.sky.sun.target.position.set(0, 0, 0); } else { this.sky.dome.visible = true; this.scene.background = null; }
    this.hz.material.color.copy(this.sky.hor).lerp(this.sky.deep, 0.42); this.hz.position.set(this.at.x, 0, this.at.z);
    const g = U.glow.value; for (const h of this.halos) { const k = g * (0.92 + 0.08 * Math.sin(t * 7 + h.s * 9)); h.m.material.opacity = k * 0.62; h.g.material.opacity = k * 0.4; h.m.visible = !h.off && k > 0.02; h.g.visible = !h.off && h.ground && k > 0.02; }
    const rn = this.rain.material.uniforms; rn.a.value = lerp(rn.a.value, s.weather === 'temporale' ? 0.6 : s.weather === 'pioggia' ? 0.34 : 0, dt); this.rain.visible = rn.a.value > 0.01; rn.c.value.set(this.at.x, this.at.y - 2, this.at.z);
    const mo = this.motes.material.uniforms, fly = g > 0.6 && s.season < 2; mo.c.value.copy(this.at); mo.col.value.set(fly ? '#d8f07a' : '#fff2cc'); mo.a.value = fly ? 0.95 : g > 0.6 ? 0.12 : 0.3; mo.s.value = fly ? 6 : 3.4;
    this.particles(dt);
    this.r.render(this.scene, this.cam);
  }
  player(dt) {
    const sim = this.sim, s = sim.s, p = s.player, a = this.me, boat = sim.boat, moving = (p.speed || 0) > 0.4;
    const y = p.in ? 0 : this.footY(p.x, p.z, boat) + (boat ? 0.12 + Math.sin(this.t * 1.6) * 0.03 : 0);
    if (this.wasIn !== p.in || Math.hypot(a.root.position.x - p.x, a.root.position.z - p.z) > 6) { a.root.position.set(p.x, y, p.z); this.wasIn = p.in; this.jump = true; }
    a.root.position.x = p.x; a.root.position.z = p.z; a.root.position.y = lerp(a.root.position.y, y, Math.min(1, dt * 11)); a.root.rotation.y = ang(a.root.rotation.y, this.photo?.pose && !boat && !p.sit ? this.photo.yaw : p.dir, Math.min(1, dt * 11));
    let clip = boat ? 'row' : moving ? 'run' : 'idle', speed = 1;
    if (moving && !boat) speed = Math.max(0.55, p.speed / 4.6); if (boat) speed = moving ? 1.05 : 0.22;
    if (sim.act) { clip = sim.act.type; if (clip === 'gather') speed = 1; } else if (this.photo?.pose && !boat && !p.sit) clip = this.photo.pose; else if (this.pose) clip = this.pose; else if (p.sit) clip = 'sit';
    a.play(clip, { once: clip === 'gather', speed }); a.mixer.update(dt);
    const seat = p.sit && s.placed.find((o) => o.id === p.sit); if (seat && clip === 'sit') a.root.position.y = (p.in ? 0 : W.ground(p.x, p.z)) + (OBJECTS[seat.k].seat || 0.46) - 0.44;
    a.hold(this.geo.remo, solid, 'handR', boat && clip === 'row'); a.hold(this.geo.quaderno, solid, 'handL', clip === 'draw'); a.hold(this.geo.matita, solid, 'handR', clip === 'draw');
    const k = lerp(this.boat.scale.x, boat ? 1 : 0, Math.min(1, dt * 9)); this.boat.scale.setScalar(k < 0.02 ? 0 : k); this.boat.visible = k > 0.02;
    this.boat.position.set(p.x, sim.waterY - 0.06 + Math.sin(this.t * 1.6) * 0.03, p.z); this.boat.rotation.set(Math.sin(this.t * 1.1) * 0.02, a.root.rotation.y, Math.sin(this.t * 1.4) * 0.03);
    this.water.material.uniforms.uPl.value.set(p.x, p.z, moving ? 1 : 0.25, boat ? 2.6 : W.LEVEL_Y[s.level] - W.ground(p.x, p.z) > 0.03 ? 1.4 : 0);
    if (moving && !boat && !p.in) { this.step = (this.step || 0) + dt * speed; if (this.step > 0.31) { this.step = 0; const wet = sim.waterY > W.ground(p.x, p.z) + 0.02 && !W.onDeck(p.x, p.z); this.puff(p.x, y + 0.06, p.z, wet ? '#eef6f2' : '#e6d8b8', wet ? 5 : 2, wet ? 1.5 : 0.5); this.o.onStep?.(wet ? 'acqua' : W.onDeck(p.x, p.z) ? 'legno' : 'terra'); } }
    if (moving && boat) { this.step = (this.step || 0) + dt; if (this.step > 1.6) { this.step = 0; this.o.onStep?.('remo'); } }
  }
  folk(dt) {
    const sim = this.sim, map = { gather: 'gather', rake: 'rake', mend: 'mend', sit: 'sit', look: 'look', idle: 'idle', talk: 'talk', react: 'react', walk: 'walk' };
    for (const id of FOLK) {
      const f = sim.folk[id], a = this.actors[id]; const off = Math.hypot(f.x - this.at.x, f.z - this.at.z) > 52; a.root.visible = !f.hidden && !off; a.boat.visible = !f.hidden && f.boat && !off; if (f.hidden) { a.fresh = true; if (a.mark) a.mark.visible = false; if (a.stool) a.stool.visible = false; continue; }
      a.mesh.low = Math.hypot(f.x - this.cam.position.x, f.z - this.cam.position.z) > 24;
      const y = this.footY(f.x, f.z, f.boat) + (f.boat ? 0.12 : 0), far = Math.hypot(f.x - this.at.x, f.z - this.at.z) > 26;
      if (a.fresh || Math.hypot(a.root.position.x - f.x, a.root.position.z - f.z) > 4) { a.root.position.set(f.x, y, f.z); a.fresh = false; }
      a.root.position.x = lerp(a.root.position.x, f.x, Math.min(1, dt * 14)); a.root.position.z = lerp(a.root.position.z, f.z, Math.min(1, dt * 14)); a.root.position.y = lerp(a.root.position.y, y, Math.min(1, dt * 9));
      const talking = this.talkTo === id; let act = f.boat ? 'row' : map[f.act] || 'idle'; if (talking) act = this.speaking === id ? 'talk' : 'idle';
      const seated = !talking && (act === 'sit' || act === 'mend');
      if (seated && !a.stool) { a.stool = new THREE.Mesh(this.stoolGeo ||= this.makeStool(), solid); a.stool.castShadow = true; this.out.add(a.stool); }
      if (a.stool) { a.stool.visible = seated; a.stool.position.copy(a.root.position); a.stool.position.y = y; a.stool.scale.setScalar(a.root.scale.x); }
      a.root.rotation.y = ang(a.root.rotation.y, f.dir, Math.min(1, dt * 7));
      if (!far) { a.play(act, { speed: act === 'row' ? (f.speed ? 0.9 : 0.25) : act === 'walk' ? 1.05 : act === 'gather' ? 0.4 : 1 }); a.mixer.update(dt); }
      const lead = sim.lead(id), up = (lead === 'new' || lead === 'ready' || lead === 'bond') && !this.talkTo && !this.cine && !this.photo && this.focus?.id !== id; if (up && !a.mark) { a.mark = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.markTex ||= this.makeMark(), transparent: true, depthWrite: false, fog: false })); a.mark.scale.setScalar(0.62); a.mark.renderOrder = 7; this.out.add(a.mark); }
      if (a.mark) { a.mark.visible = up; if (up) a.mark.material.map = lead === 'bond' ? this.heartTex ||= this.makeMark(1) : this.markTex ||= this.makeMark(); a.mark.position.set(a.root.position.x, y + 2.5 * a.root.scale.y + Math.sin(this.t * 2.2) * 0.07 - (seated ? 0.4 : 0), a.root.position.z); }
      a.hold(this.geo.remo, solid, 'handR', act === 'row'); a.hold(this.geo.rastrello, solid, 'handR', act === 'rake');
      if (a.boat.visible) { a.boat.position.set(a.root.position.x, sim.waterY - 0.06, a.root.position.z); a.boat.rotation.y = a.root.rotation.y; }
    }
    const e = sim.folk.ettore, free = !e.boat; this.mailboat.visible = free; const by = Math.max(sim.waterY - 0.06, W.ground(6.9, 10.6) + 0.02); this.mailboat.position.set(6.9, by, 10.6); this.mailboat.rotation.set(0, 0.2, sim.waterY < -1 ? 0.2 : Math.sin(this.t * 1.3) * 0.03);
  }
  /** A knot on a cord: somebody has something for you. Or three dots: somebody feels like talking. */
  makeMark(chat) {
    const c = document.createElement('canvas'); c.width = c.height = 96; const g = c.getContext('2d'); g.fillStyle = '#f5efe0'; g.strokeStyle = chat ? '#1f5b62' : '#a5412c'; g.lineWidth = 5; g.beginPath(); g.arc(48, 44, 36, 0, 7); g.fill(); g.stroke(); g.beginPath(); g.moveTo(38, 76); g.lineTo(48, 94); g.lineTo(58, 76); g.fillStyle = chat ? '#1f5b62' : '#a5412c'; g.fill(); if (chat) for (const i of [-1, 0, 1]) { g.beginPath(); g.arc(48 + i * 18, 45, 6, 0, 7); g.fill(); }
    if (!chat) { g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.moveTo(20, 46); g.bezierCurveTo(38, 46, 36, 24, 52, 26); g.bezierCurveTo(70, 28, 66, 56, 50, 58); g.bezierCurveTo(32, 60, 34, 38, 54, 42); g.bezierCurveTo(64, 44, 62, 48, 76, 46); g.stroke(); } const x = new THREE.CanvasTexture(c); x.colorSpace = THREE.SRGBColorSpace; return x;
  }
  makeStool() { const g = new THREE.BoxGeometry(0.42, 0.44, 0.36).toNonIndexed(); g.translate(0, 0.22, -0.02); const n = g.attributes.position.count, c = new Float32Array(n * 4), k = new THREE.Color('#8a6547'); for (let i = 0; i < n; i++) c.set([k.r, k.g, k.b, 1], i * 4); g.setAttribute('color', new THREE.BufferAttribute(c, 4)); return g; }
  animals(dt) {
    const sim = this.sim, seen = new Set();
    for (const f of sim.fauna) {
      if (f.gone) continue; let a = this.fauna.get(f.id);
      if (!a) { a = { wait: load(f.sp).then((g) => { if (!a.dead) { a.actor = new Actor(g); a.actor.play('idle', { offset: Math.random() * 3 }); this.out.add(a.actor.root); a.grow = 0; } }).catch(() => {}) }; this.fauna.set(f.id, a); }
      seen.add(f.id); const A = a.actor; if (!A) continue;
      const S = SPECIES[f.sp], g = W.ground(f.x, f.z), wy = sim.waterY; let y;
      if (f.y !== undefined) y = f.y; else if (S.home === 'acqua' || S.home === 'mare') y = wy + (f.sp === 'delfino' ? -0.1 : f.sp === 'cigno' ? 0.02 : f.sp === 'medusa' ? -0.02 : f.sp === 'cavalluccio' ? 0.02 : 0.0); else if (S.rig === 'fly') y = Math.max(g, wy) + 1.15 + Math.sin(this.t * 1.3 + f.hx) * 0.2; else if (['otter', 'turtle', 'crab', 'star'].includes(S.rig)) y = Math.max(g, wy - 0.12); else y = g;
      if (f.state === 'flee') { a.up = (a.up || 0) + dt; y = (a.y0 ?? y) + (['wader', 'bird', 'fly', 'swan'].includes(S.rig) ? a.up * 2.1 : S.home === 'acqua' ? -a.up * 0.5 : 0); } else a.y0 = y;
      a.grow = Math.min(1, a.grow + dt * 1.6); const sc = a.grow * (f.sp === 'granchio' || f.sp === 'libellula' ? 1.7 : f.sp === 'cavalluccio' || f.sp === 'martino' ? 1.6 : 1.3) * (f.state === 'flee' ? Math.max(0, Math.min(1, f.t / 0.7)) : 1);
      A.root.position.set(f.x, y, f.z); A.root.scale.setScalar(sc); A.root.rotation.y = ang(A.root.rotation.y, f.dir, Math.min(1, dt * 5));
      if (Math.hypot(f.x - this.at.x, f.z - this.at.z) < 24) { A.play(this.habit(a, f, A), { fade: f.state === 'flee' ? 0.2 : 0.45, offset: f.state === 'idle' && a.habit === 'idle' ? Math.random() * 4 : 0 }); A.mixer.update(dt); A.root.visible = true; } else A.root.visible = false;
    }
    for (const [id, a] of this.fauna) if (!seen.has(id)) { a.dead = true; a.actor?.dispose(); this.fauna.delete(id); }
  }
  things(dt) {
    const sim = this.sim, s = sim.s, p = s.player;
    for (const n of NODES) { const m = this.nodeMesh[n.id]; m.visible = Math.hypot(n.x - this.at.x, n.z - this.at.z) < 34 && (nodeReady(s, n) || (n.type === 'rete' && !s.taken[n.id])); }
    this.bottle.visible = sim.step === 'relitto';
    if (this.floraS !== s.season) { this.floraS = s.season; for (const c of this.flora.limonio) c.none = s.season === 3; for (const c of this.flora.astro) c.none = s.season !== 2 && s.season !== 1; this.scenery.last[0] = 1e9; }
    this.wheel.rotation.z = lerp(this.wheel.rotation.z, this.wheelSpin, Math.min(1, dt * 1.4));
    const night = (this.photo?.hour ?? s.phase) >= 3; this.lum.visible = (s.flags.fine && night) || sim.step === 'festa' && night; if (this.lum.visible) for (const m of this.lum.children) { const u = m.userData; if (u.land) continue; m.position.set(u.x + Math.sin(this.t * 0.1 + u.p) * 1.5, Math.max(sim.waterY, W.ground(u.x, u.z)) + 0.02 * Math.sin(this.t * 2 + u.p), u.z + Math.cos(this.t * 0.13 + u.p)); }
    if (this.ready2) {
      const keep = new Set();
      for (const o of s.placed) {
        keep.add(o.id); let m = this.placed.get(o.id); const key = `${o.x},${o.z},${o.r},${o.in}`;
        if (!m) { m = new THREE.Group(); const O = OBJECTS[o.k], b = new THREE.Mesh(this.geo['o_' + o.k], leaf); b.castShadow = b.receiveShadow = true; m.add(b); if (O.spins) { m.spin = new THREE.Mesh(this.geo.o_banderuola_p, solid); m.spin.castShadow = true; m.add(m.spin); } if (O.glow) { const h = o.k === 'lanterna' ? 1.55 : o.k === 'fanale' ? 1.35 : o.k === 'stufa' ? 0.45 : o.k === 'lampioncino' ? 1.06 : o.k === 'braciere' ? 0.7 : 0.35; m.halo = this.halo(o.k === 'lanterna' ? 0.24 : o.k === 'lampioncino' ? 0.26 : 0, h, o.k === 'stufa' ? 0.5 : 0, o.k === 'lanterna' ? 2.4 : 1.8, O.glow, m); m.halo.g.position.y = 0.05; } (o.in ? this.inn : this.out).add(m); m.pop = 0; m.k = o; this.placed.set(o.id, m); }
        if (m.key !== key) { m.key = key; m.pop = 0; m.position.set(o.x, o.in ? 0 : W.ground(o.x, o.z), o.z); m.rotation.y = o.r; (o.in ? this.inn : this.out).add(m); }
        if (OBJECTS[o.k].floats && !o.in) { m.position.y = Math.max(W.ground(o.x, o.z) + 0.24, sim.waterY); m.rotation.z = sim.waterY > W.ground(o.x, o.z) + 0.2 ? Math.sin(this.t * 1.5) * 0.1 : 0.35; }
        if (m.pop < 1) { m.pop = Math.min(1, m.pop + dt * 3); const q = m.pop, e = 1 + 2.2 * (q - 1) ** 3 + 1.2 * (q - 1) ** 2; m.scale.setScalar(Math.max(0.01, e)); }
        if (m.spin) m.spin.rotation.y = 0.9 + Math.sin(this.t * 0.7) * 0.5 * U.wind.value;
        m.visible = m.k.id !== this.hideId;
      }
      for (const [id, m] of this.placed) if (!keep.has(id)) { if (m.halo) { this.halos.splice(this.halos.indexOf(m.halo), 1); m.halo.m.material.dispose(); m.halo.g.material.dispose(); } m.removeFromParent(); this.placed.delete(id); }
    }
    const f = this.focus, R = this.ring; R.visible = !!f && !this.talkTo && !this.cine && !this.edit && f.type !== 'seat' && !sim.act;
    if (R.visible) { const fl = p.in ? 0.04 : f.type === 'gather' && f.mat === 'rete' || W.depth(W.cellOf(f.x, f.z), s.level) > 0 ? Math.max(sim.waterY, W.ground(f.x, f.z)) + 0.07 : this.footY(f.x, f.z, false) + 0.07, q = (f.type === 'draw' ? 1.5 : f.type === 'talk' ? 1.15 : f.type === 'gather' ? 1 : 1.3) * (1 + 0.07 * Math.sin(this.t * 4)); R.position.set(f.x, fl, f.z); R.scale.setScalar(q); R.material.color.set(f.type === 'draw' ? '#ffd27a' : '#fff6dc'); }
  }
  /* ---------- build ghost ---------- */
  showGhost(k, x, z, r, ok) {
    if (!this.g || this.g.k !== k) { this.hideGhost(); this.g = new THREE.Mesh(this.geo['o_' + k], ghost); this.g.k = k; this.g.renderOrder = 4; this.foot = new THREE.Mesh(this.discGeo, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.4, depthWrite: false })); this.foot.renderOrder = 3; this.scene.add(this.g, this.foot); }
    const inside = this.sim.s.player.in, y = inside ? 0 : OBJECTS[k].floats ? Math.max(W.ground(x, z), this.sim.waterY) : W.ground(x, z);
    this.g.position.set(x, y + 0.02, z); this.g.rotation.y = r; ghost.userData.tint.value.set(ok ? '#0a1a10' : '#4a0c04'); this.foot.position.set(x, y + 0.05, z); this.foot.scale.setScalar(OBJECTS[k].r); this.foot.material.color.set(ok ? '#e8ffe0' : '#ff8a6a');
  }
  hideGhost() { if (this.g) { this.g.removeFromParent(); this.foot.removeFromParent(); this.g = null; } }

  /* ---------- camera ---------- */
  camera(dt, calm) {
    const sim = this.sim, p = sim.s.player, port = this.w < this.h; let tx = p.x, tz = p.z, ty, dist = (port ? 16.5 : 16) * this.zoom, pitch = 0.62 + (this.zoom - 1) * 0.12, yaw = this.yaw, sh = port ? 0.07 : 0.03, sp = 4.5;
    ty = this.me.root.position.y + 1; if (this.wide > 0) { this.wide -= dt; dist *= 1.75; sp = 1.8; }
    if (this.inside()) { tx = p.x * 0.25; tz = p.z * 0.3 - 0.2; ty = 0.9; dist = port ? 19.5 : 13.5; pitch = 0.72; yaw = 0; sh = 0; if (this.guest) { tx = p.x * 0.5; dist *= 0.72; pitch = 0.5; sh = port ? 0.1 : 0.08; } }
    if (this.talkTo) {
      const duo = this.feast && (this.talkTo === 'ide' || this.talkTo === 'nives'), f = this.folkAt(duo ? 'ide' : this.talkTo), q = duo ? this.folkAt('nives') : p, solo = this.feast && !duo, m = duo ? 0.5 : solo ? 1 : 0.6;
      tx = lerp(q.x, f.x, m); tz = lerp(q.z, f.z, m); ty = f.y + 1.18; dist = port ? 6.8 : 5.6; pitch = 0.17; sh = port ? 0.1 : 0.06; sp = 3.2;
      const key = duo ? 'duo' : this.talkTo; if (this.shot?.key !== key) { const a = Math.atan2(f.x - q.x, f.z - q.z) + Math.PI, s = Math.sin(a) > 0 ? -1 : 1, F = this.sim.folk[this.talkTo].dir; this.shot = { key, yaw: this.clearYaw(tx, tz, dist, solo ? [F + 0.45, F - 0.45, F, F + 0.9, F - 0.9, F + 1.4, F - 1.4] : [a + 0.95 * s, a - 0.95 * s, a + 1.5 * s, a - 1.5 * s, a + 2.1 * s, a - 2.1 * s, a + 2.6 * s, a - 2.6 * s], duo ? ['ide', 'nives'] : solo ? [this.talkTo] : [this.talkTo, 'me']) }; }
      yaw = this.shot.yaw;
    } else this.shot = null;
    if (this.edit) { dist *= p.in ? 0.95 : 0.8; tx = this.edit.x; tz = this.edit.z; if (p.in) { tx *= 0.3; tz *= 0.3; } else ty = W.ground(tx, tz) + 0.6; pitch = 0.85; }
    if (this.cine) { const c = this.cine; c.t += dt; const k = Math.min(1, c.t / c.dur), e = k * k * (3 - 2 * k), n = c.keys.length - 1, i = Math.min(n - 1, Math.floor(e * n)), q = e * n - i, A = c.keys[i], B = c.keys[i + 1]; tx = lerp(A[0], B[0], q); tz = lerp(A[1], B[1], q); ty = lerp(A[2], B[2], q); dist = lerp(A[3], B[3], q); pitch = lerp(A[4], B[4], q); yaw = lerp(A[5], B[5], q); sh = c.sh || 0; sp = 3; if (c.t >= c.dur) { this.cine = null; c.done?.(); } }
    if (this.photo) { const f = this.photo; tx = f.x; tz = f.z; ty = f.y; dist = f.dist; pitch = f.pitch; yaw = f.yaw; sh = 0; sp = 14; }
    const k = this.jump ? 1 : Math.min(1, dt * sp), k8 = this.jump ? 1 : k * 0.8; this.jump = false;
    this.at.x = lerp(this.at.x, tx, k); this.at.z = lerp(this.at.z, tz, k); this.at.y = lerp(this.at.y, ty, k); this.dist = lerp(this.dist, dist, k8); this.pitch = lerp(this.pitch, pitch, k8); this.cy = ang(this.cy || 0, yaw, k8); this.shiftY = lerp(this.shiftY, sh, k);
    const c = this.cam, d = this.dist; c.position.set(this.at.x + Math.sin(this.cy) * Math.cos(this.pitch) * d, this.at.y + Math.sin(this.pitch) * d, this.at.z + Math.cos(this.cy) * Math.cos(this.pitch) * d);
    if (!this.inside()) c.position.y = Math.max(c.position.y, W.ground(c.position.x, c.position.z) + 0.6, sim.waterY + 0.5);
    c.lookAt(this.at); c.setViewOffset(this.w, this.h, 0, this.shiftY * this.h, this.w, this.h); c.updateMatrixWorld();
    const v = this.tmp ||= new V(); v.copy(this.me.root.position); v.y += 1; const z = -v.applyMatrix4(c.matrixWorldInverse).z; v.copy(this.me.root.position); v.y += 1; v.project(c); U.peek.value.set(v.x, v.y, z, this.inside() || this.cine || this.photo ? 0 : 0.2 * 16.5 / d);
  }
  /** The room is on the screen, unless a short shot is looking at something outside. */
  inside() { return this.sim.s.player.in && !this.cine?.out; }
  /* ---------- photo ---------- */
  photoStart() { const p = this.sim.s.player, inn = p.in; this.photo = { x: inn ? 0 : p.x, z: inn ? 0 : p.z, y: inn ? 0.9 : this.me.root.position.y + 1, dist: inn ? (this.w < this.h ? 14 : 10) : 8.5, pitch: inn ? 0.5 : 0.24, yaw: inn ? 0 : this.cy || 0, hour: null, pose: null, inn }; this.photoKeep(); }
  photoEnd() { this.photo = null; this.jump = true; }
  /** Anywhere around the keeper, never under the ground, never behind the walls of the room. */
  photoKeep() {
    const f = this.photo, p = this.sim.s.player, c = (v, a, b) => Math.max(a, Math.min(b, v)); if (f.inn) { f.yaw = c(f.yaw, -0.6, 0.6); f.pitch = c(f.pitch, 0.14, 1.2); f.dist = c(f.dist, 5, 20); f.x = c(f.x, -3, 3); f.z = c(f.z, -2.4, 2.4); f.y = c(f.y, 0.3, 2.4); return; }
    f.pitch = c(f.pitch, -0.12, 1.3); f.dist = c(f.dist, 2.6, 34); f.x = c(f.x, p.x - 12, p.x + 12); f.z = c(f.z, p.z - 12, p.z + 12); const g = Math.max(this.footY(f.x, f.z, false), this.sim.waterY); f.y = c(f.y, g + 0.3, g + 9);
  }
  photoDrag(dx, dy) { const f = this.photo; f.yaw -= dx * 0.006; f.pitch += dy * 0.005; this.photoKeep(); }
  photoPan(dx, dy) { const f = this.photo, k = f.dist * 0.0011; f.x -= Math.cos(f.yaw) * dx * k; f.z += Math.sin(f.yaw) * dx * k; f.y += dy * k; this.photoKeep(); }
  /** Drawn and read in the same breath: the canvas keeps nothing between two frames. */
  photoShoot() { return new Promise((ok) => { this.render(0); this.canvas.toBlob((b) => ok(b), 'image/jpeg', 0.92); }); }
  /** The first of these directions with nobody (and no house) between the camera and the people talking. */
  clearYaw(x, z, dist, yaws, who) {
    const crowd = Object.keys(this.sim.folk).filter((id) => !who.includes(id) && !this.sim.folk[id].hidden).map((id) => [this.folkAt(id).x, this.folkAt(id).z, 0.9]); if (!who.includes('me')) crowd.push([this.sim.s.player.x, this.sim.s.player.z, 0.9]);
    for (const b of W.BUILDINGS) crowd.push([b.x, b.z, Math.max(b.w, b.d) / 2 + 0.7, 3]);
    const hits = (y) => crowd.reduce((n, [cx, cz, r, cost = 1]) => { const dx = Math.sin(y), dz = Math.cos(y), k = Math.max(0.6, Math.min(dist + 0.5, (cx - x) * dx + (cz - z) * dz)); return n + (Math.hypot(cx - x - dx * k, cz - z - dz * k) < r ? cost : 0); }, 0);
    let best = yaws[0], least = 1e9; for (const y of yaws) { const h = hits(y); if (h < least) { least = h; best = y; } } return best;
  }
  folkAt(id) { return this.actors[id].root.position; }
  reveal(done) { this.cine = { t: 0, dur: 11.5, done, keys: [[-13.5, -27, 2.5, 11, 0.3, -0.35], [2, 6, 0, 34, 0.5, -0.25], [5, 13, -0.5, 36, 0.5, 0], [9, 15, -1, 24, 0.42, 0.25]] }; }
  /** Small picture of a model, drawn with the game's own renderer. sketch 1..3: ink only, light wash, full colour. */
  /** What an animal is doing: it freezes when it hears you, and now and then a pause becomes a meal. */
  habit(a, f, A) {
    if (f.state !== a.state) { a.state = f.state; a.meal = f.state === 'idle' && !!A.clips.feed && Math.random() < 0.6; }
    if (f.state === 'flee' || f.state === 'move') return (a.habit = f.state);
    if (A.clips.alert && f.fear > (a.habit === 'alert' ? 0.12 : 0.34)) return (a.habit = 'alert');
    return (a.habit = a.meal ? 'feed' : 'idle');
  }
  async icon(id, sketch = 0) {
    this.icons ||= new Map(); const key = id + sketch; if (this.icons.has(key)) return this.icons.get(key);
    const job = (async () => {
      const PL = { canna: 'canne', salicornia: 'salicornia', limonio: 'limonio', tamerice: 'tamerice', zostera: 'zostera', astro: 'astro' }, pre = id[1] === ':' ? id.slice(0, 2) : '', name = pre ? id.slice(2) : id;
      let ob, box = new THREE.Box3(), face = false, side = 0.6, act = null;
      if (pre === 'g:') ob = new THREE.Mesh(this.geo['g_' + name], leaf);
      else if (pre === 'o:') { if (!this.geo['o_' + name]) return ''; ob = new THREE.Mesh(this.geo['o_' + name], leaf); }
      else if (pre === 'p:') { act = new Actor(this.people, name); act.play('idle'); act.mixer.update(0.1); ob = act.root; face = true; side = 0.35; }
      else if (PL[name] && !pre) ob = new THREE.Mesh(this.geo[PL[name]], leaf);
      else { act = new Actor(await load(name)); act.play('idle'); act.mixer.update(name === 'delfino' ? 7.1 : 0.4); ob = act.root; side = 0.95; }
      const sc = this.iconScene ||= (() => { const q = new THREE.Scene(); q.add(new THREE.HemisphereLight('#ffffff', '#a89a86', 2.1)); const d = new THREE.DirectionalLight('#fff3dc', 2.4); d.position.set(2, 4, 3); q.add(d); return q; })();
      sc.add(ob); ob.updateMatrixWorld(true);
      if (face) box.set(new V(-0.3, 1.3, -0.3), new V(0.3, 2.02, 0.3)); else if (act) { const m = act.mesh; m.skeleton.update(); m.computeBoundingBox(); box.copy(m.boundingBox).applyMatrix4(m.matrixWorld); } else box.setFromObject(ob);
      const S = 176, ce = box.getCenter(new V()), rad = (face ? 0.46 : box.getSize(new V()).length() / 2 * 0.92), cam = new THREE.OrthographicCamera(-rad, rad, rad, -rad, 0.01, 100), el = face ? 0.08 : 0.42;
      cam.position.set(ce.x + Math.sin(side) * Math.cos(el) * 20, ce.y + Math.sin(el) * 20, ce.z + Math.cos(side) * Math.cos(el) * 20); cam.lookAt(ce);
      const rt = this.iconRT ||= new THREE.WebGLRenderTarget(S, S, { samples: 4 }), old = U.peek.value.w, w = U.wind.value, gl = U.glow.value, sh = this.r.shadowMap.enabled; U.peek.value.w = 0; U.wind.value = 0; U.glow.value = 0.3;
      const cc = this.r.getClearColor(new THREE.Color()), ca = this.r.getClearAlpha(); this.r.setClearColor(0, 0); this.r.shadowMap.autoUpdate = false;
      this.r.setRenderTarget(rt); this.r.clear(); this.r.render(sc, cam); const px = new Uint8Array(S * S * 4); this.r.readRenderTargetPixels(rt, 0, 0, S, S, px);
      this.r.setRenderTarget(null); this.r.setClearColor(cc, ca); this.r.shadowMap.autoUpdate = true; U.peek.value.w = old; U.wind.value = w; U.glow.value = gl; if (act) act.dispose(); else ob.removeFromParent();
      const c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), im = g.createImageData(S, S), d = im.data, lum = new Float32Array(S * S);
      for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = ((S - 1 - y) * S + x) * 4, o = (y * S + x) * 4, a = px[i + 3]; for (let k = 0; k < 3; k++) d[o + k] = a ? 255 * Math.min(1, px[i + k] / a) ** (1 / 2.2) : 0; d[o + 3] = a; lum[y * S + x] = a / 255 * (0.35 + 0.65 * (1 - (d[o] * 0.3 + d[o + 1] * 0.6 + d[o + 2] * 0.1) / 255)); }
      if (sketch) { const wash = [0, 0, 0.42, 0.9][sketch]; for (let y = 1; y < S - 1; y++) for (let x = 1; x < S - 1; x++) { const o = y * S + x, gx = lum[o + 1] - lum[o - 1], gy = lum[o + S] - lum[o - S], e = Math.min(1, Math.hypot(gx, gy) * 4.2), hat = sketch < 3 && lum[o] > 0.55 && (x + y) % 6 < 1 ? 0.35 : 0, ink = Math.max(e, hat * (d[o * 4 + 3] / 255)), al = d[o * 4 + 3] / 255 * wash; const A = ink + al * (1 - ink); for (let k = 0; k < 3; k++) d[o * 4 + k] = A ? ([58, 50, 48][k] * ink + d[o * 4 + k] * al * (1 - ink)) / A : 0; d[o * 4 + 3] = A * 255; } }
      g.putImageData(im, 0, 0); return c.toDataURL('image/png');
    })().catch(() => { this.icons.delete(key); return ''; });
    this.icons.set(key, job); return job;
  }
  /** Lanterns going out on the water, at the end of the story. */
  lanterns() { this.cine = { t: 0, dur: 14, feast: 1, keys: [[4, 11, 0.6, 15, 0.42, 0.5], [4.5, 14, 0.3, 19, 0.3, -0.35]] }; }
  toScreen(x, y, z) { const v = new V(x, y, z).project(this.cam); return v.z > 1 ? null : [(v.x + 1) / 2 * this.w, (1 - v.y) / 2 * this.h]; }
  /** Ground point under a finger. */
  pick(px, py) {
    this.ray.setFromCamera({ x: px / this.w * 2 - 1, y: 1 - py / this.h * 2 }, this.cam); const { origin: o, direction: d } = this.ray.ray, inside = this.sim.s.player.in;
    let t = 2; for (let i = 0; i < 400; i++) { const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t, h = inside ? 0 : W.onDeck(x, z) ? W.DECK_Y : Math.max(W.ground(x, z), this.sim.waterY); if (y <= h) return { x, z }; t += Math.max(0.05, (y - h) * 0.5); if (t > 160) break; } return null;
  }

  /* ---------- particles ---------- */
  puff(x, y, z, color, n = 4, v = 1, size = 0.16) {
    for (let i = 0; i < n; i++) { let q = this.fx.find((f) => f.t <= 0); if (!q) { if (this.fx.length > 70) return; const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.haloTex, transparent: true, depthWrite: false, fog: false })); m.renderOrder = 6; this.scene.add(m); q = { m, t: 0 }; this.fx.push(q); }
      q.t = q.T = 0.45 + Math.random() * 0.35; q.s = size * (0.7 + Math.random() * 0.8); q.v = [(Math.random() - 0.5) * v, (0.6 + Math.random()) * v, (Math.random() - 0.5) * v]; q.m.material.color.set(color); q.m.position.set(x + (Math.random() - 0.5) * 0.3, y, z + (Math.random() - 0.5) * 0.3); q.m.visible = true; }
  }
  particles(dt) {
    for (const f of this.fx) { if (f.t <= 0) continue; f.t -= dt; const k = Math.max(0, f.t / f.T); f.v[1] -= 3.2 * dt; f.m.position.x += f.v[0] * dt; f.m.position.y += f.v[1] * dt; f.m.position.z += f.v[2] * dt; f.m.material.opacity = k; f.m.scale.setScalar(f.s * (1.6 - k * 0.6)); if (f.t <= 0) f.m.visible = false; }
    this.gl = (this.gl || 0) - dt; if (this.gl < 0 && !this.sim.s.player.in) { this.gl = 0.28; const near = NODES.filter((n) => this.nodeMesh[n.id].visible && n.type !== 'canna' && Math.hypot(n.x - this.at.x, n.z - this.at.z) < 14); if (near.length) { const n = near[Math.random() * near.length | 0]; this.puff(n.x, this.nodeMesh[n.id].position.y + 0.35, n.z, '#fffbe6', 1, 0.25, 0.3); } }
  }
}
Object.assign(View.prototype, Far, Paese);
