/* The one WebGL stage shared by every screen: the atelier studio, venue previews, the front row,
 * the runway show and lookbook captures. Owns the renderer, the quality scaler and the loop. */
import * as T from '../../vendor/three.js';
import { createScaler, isPhone } from './quality.js';
import { setPhysical } from './materials.js';
import { Model } from './assets.js';
import { buildVenue, RUNWAY, seatPosition } from './venues.js';
import { Atmosphere } from './atmos.js';
import { buildFrontRow } from './vips.js';
import { RunwayShow } from './runway.js';

const DESIGNER_LOOK = { base: 'rollneck', outerwear: 'no_outer', bottoms: 'cigarette', footwear: 'runner', accessory: 'no_acc', fabric: 'jersey', fabric2: 'deadstock', colour: 'black', colour2: 'black', fit: 'tailored', tweak: 'none' };

function envMap(renderer) {
  const s = new T.Scene();
  const room = new T.Mesh(new T.BoxGeometry(20, 10, 20), new T.MeshBasicMaterial({ color: '#4a4844', side: T.BackSide }));
  s.add(room);
  const panel = (w, h, pos, rot, c) => {
    const p = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: c, side: T.DoubleSide }));
    p.position.set(...pos);
    p.rotation.set(...rot);
    s.add(p);
  };
  panel(8, 3, [0, 4.9, 0], [Math.PI / 2, 0, 0], '#ffffff');
  panel(3, 6, [-9.9, 2, 2], [0, Math.PI / 2, 0], '#f2efe8');
  panel(3, 6, [9.9, 2, -3], [0, -Math.PI / 2, 0], '#cfd8e6');
  panel(10, 2, [0, 1, -9.9], [0, 0, 0], '#ffe6c8');
  const pm = new T.PMREMGenerator(renderer);
  const tex = pm.fromScene(s, 0.02).texture;
  pm.dispose();
  return tex;
}

export class Stage {
  constructor(canvas, { assets, quality = 'auto', onSecret, onFps } = {}) {
    this.canvas = canvas;
    this.assets = assets;
    this.onSecret = onSecret;
    this.onFps = onFps;
    this.renderer = new T.WebGLRenderer({ canvas, antialias: !isPhone(), powerPreference: 'high-performance' });
    this.renderer.toneMapping = T.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.outputColorSpace = T.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = T.PCFShadowMap;
    this.scene = new T.Scene();
    this.scene.environment = envMap(this.renderer);
    this.scene.environmentIntensity = 0.55;
    this.camera = new T.PerspectiveCamera(32, 1, 0.05, 220);
    this.last = performance.now();
    this.elapsed = 0;
    this.scaler = createScaler({ setting: quality, onChange: () => this.#applyTier() });
    this.mode = 'studio';
    this.orbit = { az: 0.35, el: 0.06, dist: 4.2, target: new T.Vector3(0, 0.95, 0), goal: new T.Vector3(0, 0.95, 0), distGoal: 4.2 };
    this.#buildStudio();
    this.#applyTier();
    this.#bindPointer();
    this.resize();
    new ResizeObserver(() => this.resize()).observe(canvas.parentElement);
    this.paused = false;
    this.renderer.setAnimationLoop(() => this.#tick());
  }

  get tier() { return this.scaler.settings; }

  #applyTier() {
    const t = this.tier;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, t.dpr));
    this.renderer.shadowMap.enabled = t.shadows;
    setPhysical(t.physical);
    this.resize();
    // rebuild what depends on the tier
    if (this.studioModel?.look) this.dressStudio(this.studioModel.look);
    if (this.atmos && this.venue) this.atmos.configure({ rig: this.setup.lights, venue: this.venue, fog: this.setup.fog, rain: this.setup.rain, tier: t });
    this.scene.traverse(o => { if (o.material) { const ms = Array.isArray(o.material) ? o.material : [o.material]; ms.forEach(m => { m.needsUpdate = true; }); } });
  }

  resize() {
    const p = this.canvas.parentElement;
    const w = Math.max(1, p.clientWidth), h = Math.max(1, p.clientHeight);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  /* ---------- studio (atelier, archive viewer, lookbook) ---------- */

  #buildStudio() {
    const g = new T.Group();
    g.name = 'studio';
    const paper = new T.MeshStandardMaterial({ color: '#e7e3da', roughness: 0.95 });
    const floor = new T.Mesh(new T.CircleGeometry(9, 48), paper);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    g.add(floor);
    const cyc = new T.Mesh(new T.CylinderGeometry(9, 9, 9, 48, 1, true, Math.PI * 0.6, Math.PI * 0.8), new T.MeshStandardMaterial({ color: '#e7e3da', emissive: '#d9d4c9', emissiveIntensity: 0.55, roughness: 0.95, side: T.BackSide }));
    cyc.position.y = 4.5;
    g.add(cyc);
    const plinth = new T.Mesh(new T.CylinderGeometry(0.55, 0.58, 0.05, 40), new T.MeshStandardMaterial({ color: '#0a0a0a', roughness: 0.3 }));
    plinth.position.y = 0.025;
    plinth.receiveShadow = true;
    g.add(plinth);
    const key = new T.SpotLight('#fff8ee', 55, 20, Math.PI / 6, 0.6, 1.4);
    key.position.set(2.6, 4.6, 3.2);
    key.target.position.set(0, 0.9, 0);
    key.castShadow = true;
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.02;
    const fill = new T.HemisphereLight('#f4f1ea', '#5d5a55', 1.1);
    const rim = new T.DirectionalLight('#dfe7ff', 1.6);
    rim.position.set(-3, 3, -4);
    g.add(key, key.target, fill, rim);
    this.studioKey = key;
    this.studio = g;
    this.scene.add(g);
    this.studioModel = new Model(this.assets, { segs: this.tier.segments });
    this.studioModel.root.position.y = 0.05;
    g.add(this.studioModel.root);
    this.scene.background = new T.Color('#e7e3da');
  }

  dressStudio(look) {
    this.studioModel.segs = this.tier.segments;
    this.studioModel.dress(look);
    this.studioKey.shadow.mapSize.set(this.tier.shadowSize || 512, this.tier.shadowSize || 512);
    this.studioKey.castShadow = this.tier.shadows;
    if (this.studioKey.shadow.map) { this.studioKey.shadow.map.dispose(); this.studioKey.shadow.map = null; }
  }

  showStudio(look) {
    this.#leaveShow();
    this.mode = 'studio';
    this.studio.visible = true;
    this.scene.background = new T.Color('#e7e3da');
    this.scene.fog = null;
    if (look) this.dressStudio(look);
  }

  /* Point the studio camera at a part of the body. */
  focus(part = 'full') {
    const presets = { full: [0.95, 4.2], head: [1.55, 1.3], base: [1.25, 1.7], outerwear: [1.15, 2.4], accessory: [1.3, 1.8], bottoms: [0.6, 2.0], footwear: [0.18, 1.2] };
    const [y, d] = presets[part] || presets.full;
    this.orbit.goal.set(0, y, 0);
    this.orbit.distGoal = d;
  }

  #bindPointer() {
    const c = this.canvas;
    const pts = new Map();
    let moved = 0, startDist = 0, startOrbit = 0;
    c.addEventListener('pointerdown', e => {
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      moved = 0;
      if (pts.size === 2) {
        const [a, b] = [...pts.values()];
        startDist = Math.hypot(a.x - b.x, a.y - b.y);
        startOrbit = this.orbit.distGoal;
      }
      c.setPointerCapture?.(e.pointerId);
    });
    c.addEventListener('pointermove', e => {
      const p = pts.get(e.pointerId);
      if (!p) return;
      const dx = e.clientX - p.x, dy = e.clientY - p.y;
      moved += Math.abs(dx) + Math.abs(dy);
      p.x = e.clientX;
      p.y = e.clientY;
      if (pts.size === 2) {
        const [a, b] = [...pts.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        this.orbit.distGoal = Math.max(0.9, Math.min(5, startOrbit * startDist / Math.max(20, d)));
      } else if (this.mode !== 'show') {
        this.orbit.az -= dx * 0.008;
        this.orbit.el = Math.max(-0.25, Math.min(0.9, this.orbit.el + dy * 0.004));
      }
    });
    const up = e => {
      if (pts.size === 1 && moved < 8) this.#click(e);
      pts.delete(e.pointerId);
    };
    c.addEventListener('pointerup', up);
    c.addEventListener('pointercancel', e => pts.delete(e.pointerId));
    c.addEventListener('wheel', e => {
      e.preventDefault();
      this.orbit.distGoal = Math.max(0.9, Math.min(5, this.orbit.distGoal * (1 + Math.sign(e.deltaY) * 0.1)));
    }, { passive: false });
  }

  #click(e) {
    if (this.mode !== 'studio') return;
    const r = this.canvas.getBoundingClientRect();
    const ndc = new T.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    const ray = new T.Raycaster();
    ray.setFromCamera(ndc, this.camera);
    const hits = ray.intersectObject(this.studioModel.root, true);
    if (hits.some(h => h.object.name === 'collar_secret')) {
      // only from behind: the camera must be looking at the back of the collar
      const back = new T.Vector3();
      this.camera.getWorldDirection(back);
      if (back.z > 0.2) this.#revealPaper();
      this.onSecret?.('collar', back.z > 0.2);
    }
  }

  #revealPaper() {
    const anchor = this.studioModel.rig.anchor_outerwear;
    if (anchor.getObjectByName('secret_paper')) return;
    const paper = new T.Mesh(new T.PlaneGeometry(0.07, 0.05), new T.MeshStandardMaterial({ color: '#f6f1e4', roughness: 0.9, side: T.DoubleSide }));
    paper.name = 'secret_paper';
    paper.position.set(0, 0.0, -0.135);
    paper.rotation.set(0.25, Math.PI, 0.08);
    anchor.add(paper);
  }

  /* ---------- venue, front row and show ---------- */

  #leaveShow() {
    if (this.venue) {
      this.scene.remove(this.venue.group);
      this.venue.group.traverse(o => { if (o.isMesh) { o.geometry.dispose(); } });
      this.venue = null;
    }
    if (this.frontRow) { this.scene.remove(this.frontRow); this.frontRow = null; }
    if (this.atmos) { this.atmos.dispose(); this.atmos = null; }
    if (this.showModels) { for (const m of this.showModels) m.dispose(); this.showModels = null; }
    this.show = null;
  }

  /* A staged venue with one model posing at the end of the runway. */
  showVenue(setup, look, seating, view = 'preview') {
    const venueChanged = !this.venue || this.venue.id !== setup.venue;
    if (venueChanged || this.mode === 'show') {
      this.#leaveShow();
      this.venue = buildVenue(setup.venue);
      this.scene.add(this.venue.group);
      this.atmos = new Atmosphere(this.scene);
    }
    this.mode = 'venue';
    this.view = view;
    this.studio.visible = false;
    this.setup = { ...setup };
    this.scene.background = this.venue.background;
    this.atmos.configure({ rig: setup.lights, venue: this.venue, fog: setup.fog, rain: setup.rain, tier: this.tier });
    if (this.frontRow) this.scene.remove(this.frontRow);
    this.frontRow = buildFrontRow(seating || []);
    this.scene.add(this.frontRow);
    if (!this.showModels) this.showModels = [new Model(this.assets, { segs: this.tier.segments })];
    const m = this.showModels[0];
    if (look) m.dress(look);
    this.scene.add(m.root);
    m.root.visible = true;
    m.root.position.set(0, 0, RUNWAY.end - 0.6);
    m.root.rotation.y = 0;
    m.pose(0, 0);
    this.previewT = 0;
  }

  setSeating(seating) {
    if (this.frontRow) this.scene.remove(this.frontRow);
    this.frontRow = buildFrontRow(seating);
    this.scene.add(this.frontRow);
  }

  /* Start the runway show. Returns the RunwayShow controller. */
  startShow(looks, setup, seating, { early = false, onLook, onEnd, onCut } = {}) {
    this.showVenue(setup, looks[0], seating, 'show');
    for (const m of this.showModels) m.dispose();
    this.showModels = looks.map(l => {
      const m = new Model(this.assets, { segs: Math.max(14, this.tier.segments - 6), finish: 'matte' });
      m.dress(l);
      this.scene.add(m.root);
      return m;
    });
    const designer = new Model(this.assets, { segs: 14, finish: 'lacquer' }).dress(DESIGNER_LOOK);
    this.scene.add(designer.root);
    this.showModels.push(designer);
    this.mode = 'show';
    this.camera.userData.cut = null;
    this.show = new RunwayShow({ models: this.showModels.slice(0, -1), designer, early, onLook, onEnd, onCut });
    return this.show;
  }

  /* ---------- loop ---------- */

  #tick() {
    const now = performance.now();
    const dt = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    this.elapsed += dt;
    this.scaler.sample(dt);
    if (this.onFps && (this.fpsT = (this.fpsT || 0) + dt) > 1) { this.fpsT = 0; this.onFps(this.scaler.fps, this.scaler.tier); }
    if (this.paused) return;
    const o = this.orbit;
    if (this.mode === 'studio') {
      o.target.lerp(o.goal, Math.min(1, dt * 4));
      o.dist += (o.distGoal - o.dist) * Math.min(1, dt * 4);
      this.camera.fov = 32;
      this.camera.updateProjectionMatrix();
      this.camera.position.set(o.target.x + Math.sin(o.az) * Math.cos(o.el) * o.dist, o.target.y + Math.sin(o.el) * o.dist, o.target.z + Math.cos(o.az) * Math.cos(o.el) * o.dist);
      this.camera.lookAt(o.target);
      this.studioModel.pose(this.elapsed * 0.8, 0);
    } else if (this.mode === 'venue') {
      this.previewT += dt;
      const m = this.showModels[0];
      const chest = m.anchorWorld('anchor_torso', new T.Vector3());
      if (this.view === 'frontrow') {
        const first = seatPosition(0), last = seatPosition(5);
        this.camera.fov = 46;
        this.camera.position.set(0.7, 1.55, first.z + 2.6);
        this.camera.lookAt(first.x, first.y + 0.35, (first.z + last.z) / 2 + 0.6);
      } else {
        const a = Math.sin(this.previewT * 0.15) * 0.5 + o.az * 0.3;
        this.camera.fov = 40;
        this.camera.position.set(Math.sin(a) * 6.5, 2.2 + Math.sin(this.previewT * 0.2) * 0.3, chest.z + Math.cos(a) * 6.5);
        this.camera.lookAt(chest.x, chest.y - 0.4, chest.z - 2);
      }
      this.camera.updateProjectionMatrix();
      this.atmos.update(dt, chest, this.camera);
    } else if (this.mode === 'show' && this.show) {
      const show = this.show;
      show.update(dt);
      if (this.show !== show) return;     // the show ended inside update and the screen moved on
      show.frame(this.camera, dt);
      this.atmos.update(dt, show.target, this.camera);
    }
    this.#render();
  }

  #render() {
    const r = this.renderer;
    if (this.venue?.reflect && this.tier.reflection && this.mode !== 'studio') {
      const models = this.showModels.filter(m => m.root.visible);
      r.autoClear = false;
      r.clear();
      this.venue.group.visible = false;
      if (this.frontRow) this.frontRow.visible = false;
      for (const m of models) { m.root.scale.y = -1; m.root.updateMatrixWorld(true); }
      r.render(this.scene, this.camera);
      for (const m of models) { m.root.scale.y = 1; m.root.updateMatrixWorld(true); }
      this.venue.group.visible = true;
      if (this.frontRow) this.frontRow.visible = true;
      r.clearDepth();
      r.render(this.scene, this.camera);
      r.autoClear = true;
    } else {
      r.render(this.scene, this.camera);
    }
  }

  /* ---------- lookbook capture ---------- */

  /* Render the studio model at w×h from a portrait camera and return a 2D canvas. */
  capture(look, w = 1080, h = 1350) {
    const prevMode = this.mode;
    const r = this.renderer;
    const ratio = r.getPixelRatio();
    this.showStudio(look);
    const cam = new T.PerspectiveCamera(24, w / h, 0.1, 50);
    const az = this.orbit.az;
    cam.position.set(Math.sin(az) * 5.6, 1.12, Math.cos(az) * 5.6);
    cam.lookAt(0, 0.98, 0);
    cam.setViewOffset(w, h, -w * 0.17, h * 0.02, w, h);   // push the model right, under the masthead
    this.studioModel.pose(0, 0);
    r.setPixelRatio(1);
    r.setSize(w, h, false);
    r.shadowMap.needsUpdate = true;
    r.render(this.scene, cam);
    const out = document.createElement('canvas');
    out.width = w;
    out.height = h;
    out.getContext('2d').drawImage(r.domElement, 0, 0, w, h);
    r.setPixelRatio(ratio);
    this.resize();
    if (prevMode !== 'studio') this.mode = prevMode;
    return out;
  }

  refreshAssets() {
    this.studioModel.remount();
  }
}
