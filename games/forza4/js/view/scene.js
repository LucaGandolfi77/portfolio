// The 3D table. It knows nothing about rules or turns: quota.js tells it what to show.
// It draws only while something moves, so a waiting game costs almost no battery.
import {
  ACESFilmicToneMapping, AmbientLight, BoxGeometry, CanvasTexture, CatmullRomCurve3, Color, DirectionalLight, GLTFLoader, Group,
  HemisphereLight, Mesh, MeshBasicMaterial, MeshStandardMaterial, MirroredRepeatWrapping, PCFShadowMap, PerspectiveCamera, PlaneGeometry,
  PMREMGenerator, PointLight, Scene, SRGBColorSpace, TextureLoader, TubeGeometry, Vector3, WebGLRenderer,
} from '../../vendor/three.js';

const COLS = 7, ROWS = 6, BASE = 1.2, TOP = 7.55;        // BASE: height of the lowest cell centre
const G = 46;                                            // gravity, in cells per second squared
const LIGHT = {
  dawn: { key: '#ffe3c8', k: 2.7, sky: '#b9cbe8', ground: '#6b4a38', h: 1.0, lamp: 10, pos: [6, 13, 10], env: ['#ffd9b8', '#9fb8dc'] },
  dusk: { key: '#ffbe85', k: 2.6, sky: '#8d86b8', ground: '#5a3426', h: .85, lamp: 26, pos: [-7, 12, 10], env: ['#ffb271', '#7d7fb5'] },
  night: { key: '#ffcf98', k: 2.0, sky: '#5f7cb8', ground: '#3b2620', h: .8, lamp: 40, pos: [-7, 11, 9], env: ['#ffc07a', '#4a68a8'] },
};
const cellX = c => c - 3, cellY = r => r + BASE;
const ease = t => 1 - (1 - t) ** 3, inOut = t => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;

export class Table {
  constructor(canvas, { reduced = false, quality = 'auto' } = {}) {
    this.canvas = canvas; this.reduced = reduced; this.auto = quality === 'auto';
    this.r = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'default' });
    this.r.outputColorSpace = SRGBColorSpace; this.r.toneMapping = ACESFilmicToneMapping; this.r.toneMappingExposure = 1.05;
    this.r.shadowMap.enabled = true; this.r.shadowMap.type = PCFShadowMap; this.r.shadowMap.autoUpdate = false;
    this.scene = new Scene(); this.cam = new PerspectiveCamera(40, 1, 1, 80);
    this.level = quality === 'low' ? 0 : quality === 'mid' ? 1 : 2; this.tweens = new Set(); this.pieces = new Map(); this.loose = new Set();
    this.frames = []; this.raf = 0; this.last = 0; this.handlers = {}; this.layout = null; this.stats = { frames: 0 };
    this.tick = this.tick.bind(this);
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; this.handlers.lost?.(); });
  }

  async load(base, onProgress) {
    const gl = new GLTFLoader(), names = ['board', 'pieces', 'table', 'figures']; let n = 0;
    const got = await Promise.all(names.map(f => gl.loadAsync(`${base}${f}.glb`).then(g => { onProgress?.(++n / names.length); return g.scene; })));
    const [board, pieces, table, figures] = got, s = this.scene;
    board.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } });
    table.traverse(o => { if (o.isMesh) { o.receiveShadow = true; o.castShadow = o.material.name !== 'table'; } });
    s.add(board, table); this.flame = table.getObjectByName('flame'); this.dish = table.getObjectByName('bowl');
    this.kind = [null, pieces.getObjectByName('quartz'), pieces.getObjectByName('enamel')];
    for (const k of [1, 2]) { this.kind[k].position.set(0, 0, 0); this.kind[k].traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); }
    this.figs = {};
    for (const f of [...figures.children]) { const g = new Group(); f.position.set(0, 0, 0); g.add(f); g.visible = false; s.add(g); f.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.material.envMapIntensity = .5; } }); this.figs[f.name] = { g, body: f, head: f.getObjectByName(f.name + '_head') }; }
    this.key = new DirectionalLight('#fff', 2.5); this.key.castShadow = true; const c = this.key.shadow.camera;
    Object.assign(c, { left: -9, right: 9, top: 9, bottom: -7, near: 2, far: 34 }); this.key.shadow.bias = -.0006; this.key.shadow.normalBias = .03; this.key.shadow.radius = 3;
    this.key.target.position.set(0, 3, 1); s.add(this.key, this.key.target);
    this.hemi = new HemisphereLight('#fff', '#000', 1); this.lamp = new PointLight('#ffb060', 20, 16, 1.8); this.lamp.position.set(-6, 1.7, -1); s.add(this.hemi, this.lamp);
    this.back = new Mesh(new PlaneGeometry(70, 40), new MeshBasicMaterial({ toneMapped: false, depthWrite: false })); this.back.position.set(0, 7.6, -9); this.back.renderOrder = -1; s.add(this.back);
    this.textures = {}; this.base = base;
    // Hand-held pieces resting in the bowl.
    this.bowl = [[-.2, .34, -.15], [.25, .36, .12], [-.03, .5, .2], [.15, .62, -.1]].map(([x, y, z], i) => { const m = this.kind[1].clone(); m.position.set(x, y, z); m.rotation.set(-1.2 + i * .5, i * 1.7, .4 * i); m.scale.setScalar(.82); this.dish.add(m); return m; });
    this.held = [null, 1, 2].map(k => { if (!k) return null; const m = this.kind[k].clone(); m.visible = false; s.add(m); return m; });
    this.glow = new Mesh(new PlaneGeometry(1, 6), new MeshBasicMaterial({ color: '#ffd9a0', transparent: true, opacity: 0, depthWrite: false, map: this.glowMap() })); this.glow.position.set(0, 3.7, .262); s.add(this.glow);
    this.ringMat = new MeshBasicMaterial({ color: '#ffe2ae', transparent: true, depthWrite: false, map: this.ringMap(), toneMapped: false }); this.marks = [];
    this.setLevel(this.level); await this.setRoom('dusk');
  }
  glowMap() { const c = document.createElement('canvas'); c.width = 32; c.height = 64; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 64); g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(1, 'rgba(255,255,255,.12)'); x.fillStyle = g; x.fillRect(0, 0, 32, 64); return new CanvasTexture(c); }
  ringMap() { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.strokeStyle = '#fff'; x.lineWidth = 9; x.shadowColor = '#fff'; x.shadowBlur = 10; x.beginPath(); x.arc(64, 64, 50, 0, 7); x.stroke(); return new CanvasTexture(c); }

  async setRoom(name) {
    if (this.room === name) return; this.room = name; const L = LIGHT[name];
    const t = this.textures[name] ||= await new TextureLoader().loadAsync(`${this.base}room-${name}.webp`).then(t => { t.colorSpace = SRGBColorSpace; t.wrapS = t.wrapT = MirroredRepeatWrapping; t.repeat.set(70 / 28, 40 / 28); t.offset.set(-21 / 28, -6 / 28); return t; });
    if (this.room !== name) return;
    this.back.material.map = t; this.back.material.needsUpdate = true;
    this.key.color.set(L.key); this.key.intensity = L.k; this.key.position.set(...L.pos); this.hemi.color.set(L.sky); this.hemi.groundColor.set(L.ground); this.hemi.intensity = L.h; this.lamp.intensity = L.lamp;
    // Small room of light panels for the reflections on quartz, enamel and brass.
    const e = new Scene(); e.background = new Color('#1c1512'); e.add(new AmbientLight('#fff', 1));
    const panel = (color, k, sx, sy, x, y, z) => { const m = new Mesh(new BoxGeometry(sx, sy, .1), new MeshBasicMaterial({ color: new Color(color).multiplyScalar(k) })); m.position.set(x, y, z); m.lookAt(0, 0, 0); e.add(m); };
    panel(L.env[0], 7, 4, 3, -5, 5, 5); panel(L.env[1], 3.2, 6, 4, 6, 3, 4); panel(L.env[1], 2.2, 9, 5, 0, 3, -8); panel(L.env[0], 1.2, 10, 10, 0, -6, 0);
    const p = new PMREMGenerator(this.r); this.env?.dispose(); this.env = p.fromScene(e, .03); this.scene.environment = this.env.texture; this.scene.environmentIntensity = .75; p.dispose();
    this.shadow(); this.wake();
  }
  setLevel(n) {
    this.level = n; const size = [512, 1024, 2048][n]; if (this.key.castShadow !== n > 0) this.key.castShadow = n > 0; // no moving shadows on the lightest level
    if (this.key.shadow.mapSize.x !== size) { this.key.shadow.mapSize.set(size, size); this.key.shadow.map?.dispose(); this.key.shadow.map = null; }
    this.resize(true);
  }
  shadow() { this.r.shadowMap.needsUpdate = true; }

  // --- framing ---------------------------------------------------------------------------------
  /** area: the free rectangle in CSS pixels { x, y, w, h } between the top bar and the buttons. */
  setArea(area) { if (this.area && Object.keys(area).every(k => area[k] === this.area[k]) && innerWidth === this.w && innerHeight === this.h) return; this.area = area; this.resize(true); }
  resize(force) {
    const w = innerWidth, h = innerHeight; if (!force && w === this.w && h === this.h) return; this.w = w; this.h = h;
    this.r.setPixelRatio(Math.min(devicePixelRatio || 1, [1, 1.5, 2][this.level])); this.r.setSize(w, h, false);
    const a = this.area || { x: 0, y: 0, w, h }, tall = a.w / a.h < 1.05; this.tall = tall;
    // Choose the angle so that the wanted box fills the free area, then slide the picture onto it.
    const D = 19, need = tall ? a.board ? { w: 8.7, h: 9.6, cy: 4.2 } : { w: 8.7, h: 12.4, cy: 3.1 } : { w: 14.6, h: 9.6, cy: 4.05 };
    const unit = Math.max(need.w / a.w, need.h / a.h);                 // world units per pixel at the board
    this.cam.fov = 2 * Math.atan(unit * h / 2 / D) * 180 / Math.PI; this.cam.aspect = w / h;
    this.cam.position.set(0, 9.2, 18); this.cam.lookAt(0, need.cy, 0);
    const bx = tall ? 0 : -2.0;                                      // landscape leaves room for the opponent
    const spare = tall ? a.h - need.h / unit : 0;
    this.cam.setViewOffset(w, h, w / 2 - (a.x + a.w / 2) - bx * -1 / unit * -1, h / 2 - (a.y + a.h / 2 - spare * .12), w, h);
    this.cam.updateProjectionMatrix(); this.cam.updateMatrixWorld();
    const [FX, FZ] = this.at = tall ? [-2.15, 5.4, 2.7] : [6.1, .9, 3.9];
    for (const f of Object.values(this.figs || {})) { f.g.position.set(FX, .03, FZ); f.g.rotation.y = tall ? .3 : -.42; f.g.scale.setScalar(tall ? 1.15 : 1.5); }
    this.dish?.position.set(tall ? 2.35 : -6.3, 0, tall ? 5.2 : 1.6);
    this.layout = this.measure(); this.handlers.layout?.(this.layout); if (this.key) { this.shadow(); this.wake(); }
  }
  project(x, y, z) { const v = new Vector3(x, y, z).project(this.cam); return { x: (v.x + 1) / 2 * this.w, y: (1 - v.y) / 2 * this.h }; }
  measure() {
    const tl = this.project(-3.5, TOP + .5, .25), br = this.project(3.5, .7, .25);
    return { columns: Array.from({ length: COLS + 1 }, (_, i) => this.project(i - 3.5, 3.7, .25).x), top: tl.y, bottom: br.y, tall: this.tall,
      board: { l: this.project(-3.95, 4, .3).x, r: this.project(3.95, 4, .3).x, t: this.project(0, 7.3, .3).y, b: this.project(0, .2, 1).y },
      head: this.project(this.at[0], this.at[2], this.at[1]), feet: this.project(this.at[0], 0, this.at[1] + .5), beside: this.project(this.at[0] + 1.1, 1.3, this.at[1]) };
  }

  // --- drawing only when needed ------------------------------------------------------------------
  wake() { if (!this.raf && !this.lost && !document.hidden) { this.last = 0; this.raf = requestAnimationFrame(this.tick); } }
  tick(now) {
    this.raf = 0; const raw = this.last ? now - this.last : 16, dt = Math.min(raw, 250) / 1000; this.last = now;
    for (const t of [...this.tweens]) { t.t += dt; if (t.step(Math.min(t.t / t.d, 1), t.t, dt) === false || t.t >= t.d) { this.tweens.delete(t); t.end?.(); } }
    this.r.render(this.scene, this.cam); this.stats.frames++;
    if (this.tweens.size) { this.measureSpeed(raw); this.raf = requestAnimationFrame(this.tick); }
  }
  measureSpeed(ms) {
    if (!this.auto || !this.level ) return; this.frames.push(ms); const n = this.frames.length;
    const last = k => n >= k ? Math.min(...this.frames.slice(-k)) : 0, slow = last(6) > 70 || last(2) > 350;   // hopeless: go straight to the lightest
    if (!slow && n < 50) return;
    const m = this.frames.sort((a, b) => a - b)[n >> 1]; this.frames = []; if (slow) this.setLevel(0); else if (m > 21) this.setLevel(this.level - 1);
  }
  tween(d, step, end) {
    if (this.lost) { step(1, d, 0); end?.(); return Promise.resolve(); }
    // The game waits for these promises, so they end on the clock even when frames are late or missing.
    return new Promise(res => {
      const tw = { d, t: 0, step, end: () => { clearTimeout(late); end?.(); res(); } };
      const late = setTimeout(() => { if (!this.tweens.delete(tw)) return; step(1, d, 0); tw.end(); this.wake(); }, d * 1000 + 150);
      this.tweens.add(tw); this.wake();
    });
  }
  /** Ends every running animation at once: used when a new position replaces the old one. */
  settle() { for (const t of [...this.tweens]) { this.tweens.delete(t); if (!t.idle) t.step(1, t.d, 0); t.end?.(); } }

  // --- pieces ---------------------------------------------------------------------------------------
  make(kind, col, row) { const m = this.kind[kind].clone(); m.position.set(cellX(col), cellY(row), 0); m.rotation.z = ((col * 37 + row * 61) % 12) * .16; m.userData.kind = kind; this.scene.add(m); return m; }
  show(cells) {
    this.settle(); for (const m of this.pieces.values()) this.scene.remove(m); for (const m of this.loose) this.scene.remove(m);
    this.pieces.clear(); this.loose.clear(); this.unmark(); this.hold(null);
    for (let i = 0; i < 42; i++) if (cells[i]) this.pieces.set(i, this.make(cells[i], i % COLS, (i / COLS) | 0));
    this.shadow(); this.wake();
  }
  hold(kind, col) {
    if (!this.held) return; for (const k of [1, 2]) this.held[k].visible = k === kind;
    this.glow.material.opacity = kind ? .13 : 0;
    if (kind) { const m = this.held[kind], x = cellX(col); this.glow.position.x = x;
      if (this.heldAt === undefined || this.reduced) m.position.set(x, TOP, 0); else { const from = this.heldAt; if (from !== x) this.tween(.12, t => { m.position.set(from + (x - from) * ease(t), TOP, 0); m.rotation.z = (from - x) * .12 * Math.sin(t * Math.PI); }); else m.position.set(x, TOP, 0); }
      this.heldAt = x; } else this.heldAt = undefined;
    this.shadow(); this.wake();
  }
  /** Drops a piece; onHit(strength, index) fires at every knock. Resolves when it rests. */
  drop(kind, col, row, onHit) {
    const m = this.make(kind, col, row), y1 = cellY(row), spin = m.rotation.z; this.pieces.set(row * COLS + col, m);
    if (this.reduced) { onHit?.(1, 0); this.shadow(); return this.tween(.01, () => {}); }
    const h = TOP - y1, t1 = Math.sqrt(2 * h / G), v1 = G * t1, e1 = .26, e2 = .4, t2 = 2 * v1 * e1 / G, t3 = t2 * e2; let hits = 0;
    m.position.y = TOP;
    return this.tween(t1 + t2 + t3 + .12, (_, t) => {
      let y = y1, n = 0;
      if (t < t1) y = TOP - G * t * t / 2; else if (t < t1 + t2) { const q = t - t1; y = y1 + v1 * e1 * q - G * q * q / 2; n = 1; } else if (t < t1 + t2 + t3) { const q = t - t1 - t2; y = y1 + v1 * e1 * e2 * q - G * q * q / 2; n = 2; } else n = 3;
      while (hits < n) { hits++; onHit?.([0, 1, .3, .12][hits] * Math.min(1, v1 / 24), hits - 1); if (hits === 1) this.knock(col, row, Math.min(1, v1 / 24)); }
      m.position.y = Math.max(y1, y); m.position.z = n && n < 3 ? .03 * Math.sin(t * 70) * (3 - n) / 3 : 0; m.rotation.z = spin + (t < t1 ? (1 - t / t1) * .9 : 0); this.shadow();
    }, () => { m.position.set(cellX(col), y1, 0); m.rotation.z = spin; this.shadow(); });
  }
  knock(col, row, k) {                     // neighbours below feel the blow
    for (let r = row - 1; r >= Math.max(0, row - 2); r--) { const m = this.pieces.get(r * COLS + col); if (!m) continue; const z = m.rotation.z; this.tween(.22, t => { m.rotation.z = z + Math.sin(t * Math.PI * 3) * (1 - t) * .05 * k; }, () => { m.rotation.z = z; }); }
  }
  /** The bottom row melts away and everything above comes down one step. */
  async thaw(onDrip, onLand) {
    this.unmark(); const low = [], up = [];
    for (const [i, m] of this.pieces) (i < COLS ? low : up).push([i, m]);
    const next = new Map(up.map(([i, m]) => [i - COLS, m])); this.pieces = next; low.forEach(([, m]) => this.loose.add(m));
    if (!this.reduced) {
      onDrip?.();
      await this.tween(.62, t => { low.forEach(([i, m]) => { const q = Math.min(1, Math.max(0, t * 1.6 - (i * .085))); const s = Math.max(.001, 1 - inOut(q)); m.scale.set(1 + .1 * Math.sin(q * Math.PI), s, s); m.position.y = cellY(0) - .43 * (1 - s); }); this.shadow(); });
      const T = Math.sqrt(2 / G) * 1.25; let hit = false;
      low.forEach(([, m]) => { this.scene.remove(m); this.loose.delete(m); });
      await this.tween(T + .2, (_, t) => { up.forEach(([i, m]) => { const y = cellY(((i / COLS) | 0) - 1), q = t < T ? 1 - (t / T) ** 2 : Math.max(0, .06 * Math.sin((t - T) / .2 * Math.PI)); m.position.y = y + q; }); if (t >= T && !hit) { hit = true; onLand?.(); } this.shadow(); });
    }
    low.forEach(([, m]) => { this.scene.remove(m); this.loose.delete(m); });
    up.forEach(([i, m]) => { m.position.y = cellY(((i / COLS) | 0) - 1); }); if (this.reduced) onLand?.(); this.shadow(); this.wake();
  }
  /** A red climbing rope runs through the winning pieces. */
  win(line, runs) {
    const S = this.scene; this.unmark(); const mat = new MeshStandardMaterial({ color: '#d8432b', roughness: .7 }), g = new Group(); this.rope = g; S.add(g);
    const tubes = runs.map(l => {
      const P = l.map(i => new Vector3(cellX(i % COLS), cellY((i / COLS) | 0), .4)), d = P[3].clone().sub(P[0]).normalize(); const pts = [P[0].clone().addScaledVector(d, -.36)]; pts[0].z = .3;
      P.forEach((p, k) => { pts.push(p); if (k < 3) { const q = p.clone().lerp(P[k + 1], .5); q.z = .33; q.y -= .05; pts.push(q); } }); const e = P[3].clone().addScaledVector(d, .36); e.z = .3; pts.push(e);
      const m = new Mesh(new TubeGeometry(new CatmullRomCurve3(pts), 90, .062, 8), mat); m.castShadow = true; m.geometry.setDrawRange(0, 0); g.add(m); return m;
    });
    const all = line.map(i => this.pieces.get(i)).filter(Boolean);
    return this.tween(this.reduced ? .01 : .95, t => { tubes.forEach(m => m.geometry.setDrawRange(0, Math.floor(inOut(t) * m.geometry.index.count / 48) * 48)); all.forEach((m, k) => { const q = Math.min(1, Math.max(0, t * 1.8 - k * .16)); m.position.z = .16 * ease(q); m.scale.setScalar(1 + .05 * Math.sin(q * Math.PI)); }); this.shadow(); });
  }
  mark(cells) {
    this.unmark(); for (const i of cells) { const m = new Mesh(new PlaneGeometry(1.1, 1.1), this.ringMat); m.position.set(cellX(i % COLS), cellY((i / COLS) | 0), .29); this.scene.add(m); this.marks.push(m); }
    if (cells.length && !this.reduced) this.tween(1.5, t => { this.ringMat.opacity = .55 + .45 * Math.cos(t * Math.PI * 4); }, () => { this.ringMat.opacity = 1; }); else { this.ringMat.opacity = 1; this.wake(); }
  }
  unmark() { for (const m of this.marks) { this.scene.remove(m); m.geometry.dispose(); } this.marks = []; if (this.rope) { this.scene.remove(this.rope); this.rope.children.forEach(m => m.geometry.dispose()); this.rope = null; for (const m of this.pieces.values()) { m.position.z = 0; m.scale.setScalar(1); } } this.wake(); }
  /** The sill opens and the pieces fall out onto the table. */
  async empty(onHit) {
    this.unmark(); this.hold(null); const all = [...this.pieces]; this.pieces.clear(); if (!all.length) return;
    all.forEach(([, m]) => this.loose.add(m)); let n = 0;
    if (!this.reduced) await this.tween(.62, (_, t) => { for (const [i, m] of all) { const q = Math.max(0, t - (i % COLS) * .018), y = cellY((i / COLS) | 0) - G * q * q / 2; m.position.y = y; if (y < .55 && m.visible) { m.visible = false; if (n++ % 4 === 0) onHit?.(.5, n); } } this.shadow(); });
    all.forEach(([, m]) => { this.scene.remove(m); this.loose.delete(m); }); this.shadow(); this.wake();
  }

  // --- the opponent ------------------------------------------------------------------------------------
  setFigure(id) { for (const [k, f] of Object.entries(this.figs)) f.g.visible = k === id; this.fig = this.figs[id] || null; this.shadow(); this.wake(); }
  /** idle | look | think | move | happy | sad | nod */
  gesture(kind, col = 3) {
    const f = this.fig; if (!f || this.reduced) return; const { body: b, head: h } = f, y0 = 0;
    for (const t of [...this.tweens]) if (t.fig) this.tweens.delete(t);
    const run = (d, step) => { const t = { d, t: 0, fig: true, idle: true, step, end: () => { b.position.y = y0; b.rotation.set(0, 0, 0); b.scale.setScalar(1); h.rotation.set(0, 0, 0); } }; this.tweens.add(t); this.wake(); };
    const arc = t => Math.sin(t * Math.PI), side = this.tall ? 1 : -1;
    if (kind === 'idle') { const s = Math.random() < .5 ? -1 : 1; run(1.3, t => { h.rotation.y = arc(t) * .35 * s; h.rotation.z = arc(t) * .06 * s; this.shadow(); }); }
    else if (kind === 'look') run(1.1, t => { h.rotation.y = arc(t) * (side * .75 + (col - 3) * .06); h.rotation.x = -arc(t) * .22; this.shadow(); });
    else if (kind === 'think') run(1.6, t => { h.rotation.z = arc(t) * .2; h.rotation.x = -arc(t) * .12; h.rotation.y = arc(t) * side * .5; this.shadow(); });
    else if (kind === 'move') run(.5, t => { b.rotation.x = arc(t) * .12; h.rotation.x = arc(t) * .22; b.position.y = arc(t) * .08; this.shadow(); });
    else if (kind === 'happy') run(1.5, t => { const q = Math.abs(Math.sin(t * Math.PI * 3)); b.position.y = q * .42 * (1 - t * .4); b.scale.set(1 + (1 - q) * .05, 1 - (1 - q) * .07, 1 + (1 - q) * .05); h.rotation.z = Math.sin(t * Math.PI * 6) * .12; this.shadow(); });
    else if (kind === 'sad') run(2.2, t => { const q = Math.min(1, arc(t) * 1.6); h.rotation.x = q * .42; b.scale.y = 1 - q * .05; h.rotation.y = Math.sin(t * Math.PI * 5) * .16 * q; this.shadow(); });
    else run(.9, t => { h.rotation.x = Math.sin(t * Math.PI * 4) * .14 * (1 - t); this.shadow(); });
  }
  dispose() { cancelAnimationFrame(this.raf); this.r.dispose(); }
}
