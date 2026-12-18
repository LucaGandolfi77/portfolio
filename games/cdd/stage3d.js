/* Cena della Ditta 2026 — Red Curtain Edition
 * Real-time 3D theatre stage (Blender GLB + Three.js r160).
 * Boots in the background, never throws: if WebGL or the GLB is unavailable
 * the app falls back to the 2D curtain backdrop (html[data-cdd-stage="2d"]).
 */

const MODEL_URL = './assets/models/cdd-theatre.glb';
const THREE_URL = '../_vendor/three.module.js';
const GLTF_URL = '../_vendor/three-addons/GLTFLoader.js';

function prefersReducedMotion() {
  try {
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  } catch (e) {
    return false;
  }
}

/* Visible stage width (world units) by viewport aspect: portrait crops the
 * wings to keep the central arch, marquee and table large; landscape opens
 * the whole theatre. */
const FIT_POINTS = [
  [0.40, 5.8],
  [0.46, 6.0],
  [0.62, 7.6],
  [0.80, 9.2],
  [1.10, 11.6],
  [1.33, 13.2],
  [1.60, 15.4],
  [1.78, 16.2],
  [2.60, 17.0]
];

function fitWidth(aspect) {
  if (aspect <= FIT_POINTS[0][0]) return FIT_POINTS[0][1];
  for (let i = 1; i < FIT_POINTS.length; i++) {
    const [a1, w1] = FIT_POINTS[i];
    const [a0, w0] = FIT_POINTS[i - 1];
    if (aspect <= a1) return w0 + ((aspect - a0) / (a1 - a0)) * (w1 - w0);
  }
  return FIT_POINTS[FIT_POINTS.length - 1][1];
}

function stageEvent(mode) {
  try {
    window.dispatchEvent(new CustomEvent('cdd:stage', { detail: { mode } }));
  } catch (e) { /* noop */ }
}

/* Software rasterisers (SwiftShader on CI, llvmpipe on GPU-less VMs) can run
 * the 3D stage, but at a reduced internal resolution and frame rate. */
function probeSoftwareGL() {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return true;
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const gpu = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    const lose = gl.getExtension('WEBGL_lose_context');
    if (lose) lose.loseContext();
    return /swiftshader|llvmpipe|software|basic render/i.test(String(gpu));
  } catch (e) {
    return true;
  }
}

export const Stage3D = {
  status: 'idle',
  canvas: null,
  renderer: null,
  scene: null,
  camera: null,
  theatre: null,
  disco: null,
  keyLight: null,
  keyBase: 1,
  bulbMats: [],
  glowMats: [],
  trimMats: [],
  dust: null,
  dustSeeds: null,
  look: { x: 0, y: 3.35, z: -1.0 },
  baseY: 3.55,
  baseZ: 16,
  aspect: 1,
  active: true,
  reduced: false,
  lowPower: false,
  pixelRatio: 1,
  pointer: { x: 0, y: 0, tx: 0, ty: 0 },
  time: 0,
  pulseEnergy: 0,
  lastRender: 0,
  resizeHandler: null,
  pointerHandler: null,
  leaveHandler: null,
  lostHandler: null,
  _T: null,

  async init(canvas) {
    this.canvas = canvas || document.getElementById('stage3d');
    this.reduced = prefersReducedMotion();
    this.active = true;
    const root = document.documentElement;
    if (!this.canvas) {
      this.fallback('missing-canvas');
      return false;
    }
    root.dataset.cddStage = 'loading';

    try {
      const [THREE, { GLTFLoader }] = await Promise.all([import(THREE_URL), import(GLTF_URL)]);
      this._T = THREE;

      /* Fetch + parse the Blender GLB before touching WebGL, so a missing or
         broken model falls back to the 2D backdrop without creating a context. */
      const loader = new GLTFLoader();
      const gltf = await loader.loadAsync(MODEL_URL);

      this.lowPower = probeSoftwareGL();
      const renderer = new THREE.WebGLRenderer({
        canvas: this.canvas,
        alpha: false,
        antialias: !this.lowPower,
        powerPreference: 'high-performance'
      });
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.0;

      /* Software WebGL: smaller backing store (0.66x) + throttled frames. */
      this.pixelRatio = this.lowPower ? 0.66 : Math.min(window.devicePixelRatio || 1, 1.75);
      renderer.setPixelRatio(this.pixelRatio);

      const scene = new THREE.Scene();
      scene.background = new THREE.Color('#070203');
      scene.fog = new THREE.FogExp2('#070203', 0.012);

      const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 90);
      this.renderer = renderer;
      this.scene = scene;
      this.camera = camera;

      scene.environment = this.makeEnvironment(THREE, renderer);
      this.buildLights(THREE, scene);
      this.buildDust(THREE, scene);

      renderer.setClearColor('#070203', 1);
      this.resize();

      const theatre = gltf.scene;
      theatre.name = 'cdd_theatre_scene';
      this.theatre = theatre;
      scene.add(theatre);
      this.tuneMaterials(THREE, theatre, scene);
      this.addMarqueeSubtitle(THREE, scene, renderer);
      this.disco = theatre.getObjectByName('DiscoBall') || null;

      this.bindEvents();
      this.status = '3d';
      root.dataset.cddStage = '3d';
      stageEvent('3d');
      this.update(0.016);
      stageEvent('ready');
      return true;
    } catch (err) {
      console.warn('[CDD] 3D stage unavailable, using 2D backdrop:', err && err.message ? err.message : err);
      this.fallback(err && err.message);
      return false;
    }
  },

  makeEnvironment(THREE, renderer) {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 256;
    const ctx = c.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, '#0c0303');
    g.addColorStop(0.42, '#2c0708');
    g.addColorStop(0.62, '#170405');
    g.addColorStop(1, '#040102');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 256);
    const blobs = [
      [96, 86, 62, 'rgba(235, 176, 96, 0.55)'],
      [256, 72, 76, 'rgba(236, 164, 78, 0.5)'],
      [418, 90, 60, 'rgba(220, 96, 60, 0.4)'],
      [256, 148, 120, 'rgba(140, 22, 28, 0.32)'],
      [32, 120, 70, 'rgba(190, 60, 50, 0.24)']
    ];
    for (const [x, y, r, col] of blobs) {
      const rg = ctx.createRadialGradient(x, y, 0, x, y, r);
      rg.addColorStop(0, col);
      rg.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = rg;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    for (let i = 0; i < 40; i++) {
      const x = (i * 97.3) % 512;
      const y = 22 + ((i * 53.7) % 84);
      ctx.fillStyle = 'rgba(255, 214, 150, ' + (0.28 + (i % 5) * 0.07) + ')';
      ctx.beginPath();
      ctx.arc(x, y, 1.6 + (i % 3), 0, Math.PI * 2);
      ctx.fill();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.mapping = THREE.EquirectangularReflectionMapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    const pmrem = new THREE.PMREMGenerator(renderer);
    const target = pmrem.fromEquirectangular(tex);
    pmrem.dispose();
    tex.dispose();
    return target.texture;
  },

  buildLights(THREE, scene) {
    const hemi = new THREE.HemisphereLight('#ffc98a', '#1c0306', 0.34);
    scene.add(hemi);

    const key = new THREE.SpotLight('#ffc478', 160, 46, 0.62, 0.78, 1.6);
    key.position.set(0, 9.4, 9.0);
    key.target.position.set(0, 3.3, -1.4);
    scene.add(key);
    scene.add(key.target);
    this.keyLight = key;
    this.keyBase = key.intensity;

    const wash = new THREE.DirectionalLight('#ff5b66', 0.36);
    wash.position.set(-5, 4.5, 7);
    scene.add(wash);

    const left = new THREE.PointLight('#ff9a3d', 28, 24, 1.8);
    left.position.set(-5.2, 4.4, 2.2);
    scene.add(left);

    const right = new THREE.PointLight('#ff4a35', 22, 24, 1.8);
    right.position.set(5.2, 4.6, 2.0);
    scene.add(right);

    const foot = new THREE.PointLight('#ff8a2a', 11, 11, 1.8);
    foot.position.set(0, 1.5, 2.4);
    scene.add(foot);
  },

  buildDust(THREE, scene) {
    const count = 130;
    const positions = new Float32Array(count * 3);
    const seeds = [];
    for (let i = 0; i < count; i++) {
      const x = (Math.random() - 0.5) * 9.2;
      const y = 0.6 + Math.random() * 6.8;
      const z = -3.0 + Math.random() * 6.0;
      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;
      seeds.push({ x, y, z, speed: 0.08 + Math.random() * 0.22, phase: Math.random() * Math.PI * 2, amp: 0.1 + Math.random() * 0.22 });
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: '#ffd58a',
      size: 0.05,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    const points = new THREE.Points(geo, mat);
    points.frustumCulled = false;
    points.name = 'CDD_Dust';
    scene.add(points);
    this.dust = points;
    this.dustSeeds = seeds;
  },

  /* Crisp marquee subtitle ("19 DICEMBRE 2026 · VIA MICHELE LEONI") drawn as a
   * canvas texture plane: the same line cost ~37k triangles as Blender text. */
  addMarqueeSubtitle(THREE, scene, renderer) {
    const label = '19 DICEMBRE 2026  ·  VIA MICHELE LEONI';
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = 96;
    const ctx = c.getContext('2d');
    let fontPx = 58;
    const setFont = () => { ctx.font = `700 ${fontPx}px Georgia, "Times New Roman", serif`; };
    setFont();
    const measured = ctx.measureText(label).width;
    if (measured > 980) {
      fontPx = Math.max(34, Math.floor(fontPx * 980 / measured));
      setFont();
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
    ctx.shadowBlur = 6;
    ctx.shadowOffsetY = 2;
    ctx.fillStyle = '#f6e9d2';
    ctx.fillText(label, c.width / 2, c.height / 2 + 2);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy ? renderer.capabilities.getMaxAnisotropy() : 4);
    const em = 0.115;
    const h = em * (c.height / fontPx);
    const w = h * (c.width / c.height);
    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -2
    });
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    plate.name = 'MarqueeSubtitle';
    plate.position.set(0, 6.24, -1.085);
    plate.renderOrder = 2;
    scene.add(plate);
    this.subtitle = plate;
  },

  tuneMaterials(THREE, theatre, scene) {
    /* Restyle the Blender palette for the deep-red / warm-amber stage light. */
    const palette = {
      CDD_Velvet: '#7a1020',
      CDD_VelvetDeep: '#360810',
      CDD_Crimson: '#96182a',
      CDD_RunnerRed: '#8f1626',
      CDD_VelvetSeat: '#6e1020',
      CDD_Cloth: '#cdb792',
      CDD_ClothHi: '#e2cea9',
      CDD_Cream: '#dbc39a',
      CDD_Gold: '#c69232',
      CDD_Brass: '#8c6327',
      CDD_ChairGold: '#b3873a',
      CDD_Plaster: '#573429',
      CDD_PlasterDark: '#281412',
      CDD_Floor: '#190a08',
      CDD_TableWood: '#22110d',
      CDD_Black: '#0a0506',
      CDD_Silhouette: '#120a09',
      CDD_Candle: '#dcc8a2',
      CDD_Panettone: '#a9743c',
      CDD_PanettoneCrust: '#6b3d1e',
      CDD_Bottle: '#14311c',
      CDD_GreenGlass: '#153a20',
      CDD_WineGlass: '#7a1420',
      CDD_Yellow: '#ffd426',
      CDD_Bulb: '#ffd27a',
      CDD_Glow: '#4a1408',
      CDD_CandleFlame: '#ffb040',
      CDD_Mirror: '#cfd8e6'
    };
    const metallic = new Set(['CDD_Gold', 'CDD_Brass', 'CDD_ChairGold', 'CDD_Mirror']);
    const envLow = new Set(['CDD_Velvet', 'CDD_VelvetDeep', 'CDD_Crimson', 'CDD_Plaster', 'CDD_PlasterDark', 'CDD_Floor']);
    const seen = new Set();
    theatre.traverse((obj) => {
      if (!obj.isMesh || !obj.material) return;
      const list = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const mat of list) {
        if (!mat || seen.has(mat)) continue;
        seen.add(mat);
        const name = mat.name || '';
        const base = name.replace(/\.\d+$/, '');
        if (mat.isMeshStandardMaterial) {
          if (palette[base]) mat.color.set(palette[base]);
          mat.envMapIntensity = envLow.has(base) ? 0.26 : metallic.has(base) ? 0.95 : 0.4;
          if (/Velvet/i.test(base)) mat.side = THREE.DoubleSide;
          if (base === 'CDD_Floor') mat.roughness = 0.7;
          if (base === 'CDD_Mirror') {
            mat.metalness = 0.72;
            mat.roughness = 0.16;
            mat.emissive = new THREE.Color('#3a4a70');
            mat.emissiveIntensity = 0.42;
            mat.envMapIntensity = 1.15;
          }
        }
        if (!mat.emissive) continue;
        if (base === 'CDD_Yellow') {
          mat.emissive = new THREE.Color('#ffb000');
          mat.emissiveIntensity = 0.8;
        } else if (base === 'CDD_Bulb') {
          mat.emissive = new THREE.Color('#ffb347');
          mat.emissiveIntensity = 3.2;
        } else if (base === 'CDD_Glow') {
          mat.emissive = new THREE.Color('#ff4d10');
          mat.emissiveIntensity = 0.4;
        } else if (base === 'CDD_CandleFlame') {
          mat.emissive = new THREE.Color('#ff9a2a');
          mat.emissiveIntensity = 2.2;
        }
        const intensity = typeof mat.emissiveIntensity === 'number' && Number.isFinite(mat.emissiveIntensity)
          ? mat.emissiveIntensity : 1;
        const entry = { mat, base: intensity };
        if (base === 'CDD_Bulb' || base === 'CDD_CandleFlame' || base === 'CDD_Mirror') this.bulbMats.push(entry);
        else if (base === 'CDD_Glow') this.glowMats.push(entry);
        else if (base === 'CDD_Yellow') this.trimMats.push(entry);
      }
    });
  },

  bindEvents() {
    if (!this.resizeHandler) {
      this.resizeHandler = () => this.resize();
      window.addEventListener('resize', this.resizeHandler);
      window.addEventListener('orientationchange', this.resizeHandler);
    }
    if (!this.pointerHandler) {
      this.pointerHandler = (event) => {
        if (this.reduced) return;
        const w = window.innerWidth || 1;
        const h = window.innerHeight || 1;
        this.pointer.tx = Math.max(-1, Math.min(1, (event.clientX / w) * 2 - 1));
        this.pointer.ty = Math.max(-1, Math.min(1, -((event.clientY / h) * 2 - 1)));
      };
      this.leaveHandler = () => { this.pointer.tx = 0; this.pointer.ty = 0; };
      window.addEventListener('pointermove', this.pointerHandler, { passive: true });
      document.addEventListener('pointerleave', this.leaveHandler, { passive: true });
    }
    if (!this.lostHandler) {
      this.lostHandler = (event) => {
        event.preventDefault();
        this.fallback('context-lost');
      };
      this.canvas.addEventListener('webglcontextlost', this.lostHandler, false);
      window.addEventListener('pagehide', () => {
        try {
          if (this.renderer) {
            const gl = this.renderer.getContext();
            this.renderer.dispose();
            const lose = gl && gl.getExtension('WEBGL_lose_context');
            if (lose) lose.loseContext();
          }
        } catch (e) { /* noop */ }
      }, { once: true });
    }
  },

  resize() {
    if (!this.renderer || !this.camera || !this._T) return;
    const THREE = this._T;
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    const aspect = w / h;
    this.aspect = aspect;
    this.camera.aspect = aspect;
    this.camera.fov = 38;
    this.camera.updateProjectionMatrix();
    const tan = Math.tan(THREE.MathUtils.degToRad(this.camera.fov) / 2);
    const dist = fitWidth(aspect) / (2 * tan * aspect);
    this.baseZ = this.look.z + dist;
    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.setSize(w, h, false);
    this.lastRender = 0;
    if (this.status === '3d') this.render();
  },

  fallback(reason) {
    this.status = '2d';
    try { document.documentElement.dataset.cddStage = '2d'; } catch (e) { /* noop */ }
    if (this.canvas) {
      try { this.canvas.style.display = 'none'; } catch (e) { /* noop */ }
    }
    try {
      if (this.renderer) this.renderer.dispose();
    } catch (e) { /* noop */ }
    this.lastReason = reason || 'unavailable';
    stageEvent('2d');
  },

  setActive(active) {
    this.active = !!active;
    if (this.active) this.lastRender = 0;
  },

  pulse(strength = 1) {
    this.pulseEnergy = Math.min(1.8, this.pulseEnergy + Math.max(0, Number(strength) || 0));
  },

  update(dt) {
    if (this.status !== '3d' || !this.active || !this.renderer || !this.camera) return;
    const safeDt = Math.min(Math.max(dt || 0, 0), 0.08);
    this.time += safeDt;
    const eased = Math.min(1, safeDt * 3.4);
    this.pointer.x += (this.pointer.tx - this.pointer.x) * eased;
    this.pointer.y += (this.pointer.ty - this.pointer.y) * eased;
    this.pulseEnergy *= Math.exp(-safeDt * 2.6);
    if (this.pulseEnergy < 0.002) this.pulseEnergy = 0;

    const t = this.time;
    const rm = this.reduced;
    const pulse = this.pulseEnergy;

    if (this.disco && !rm) {
      this.disco.rotation.y += safeDt * 0.85;
      this.disco.rotation.x = Math.sin(t * 0.5) * 0.06;
    }

    if (this.dust && this.dustSeeds) {
      const pos = this.dust.geometry.attributes.position;
      const arr = pos.array;
      const seeds = this.dustSeeds;
      for (let i = 0; i < seeds.length; i++) {
        const s = seeds[i];
        if (!rm) {
          s.y += s.speed * safeDt;
          if (s.y > 7.5) s.y = 0.5;
        }
        arr[i * 3] = s.x + (rm ? 0 : Math.sin(t * 0.35 + s.phase) * s.amp);
        arr[i * 3 + 1] = s.y;
        arr[i * 3 + 2] = s.z + (rm ? 0 : Math.cos(t * 0.28 + s.phase) * s.amp * 0.6);
      }
      pos.needsUpdate = true;
    }

    const idle = rm ? 0 : Math.sin(t * 2.1) * 0.05;
    for (const entry of this.bulbMats) {
      entry.mat.emissiveIntensity = entry.base * (1 + idle + pulse * 1.7);
    }
    for (const entry of this.glowMats) {
      entry.mat.emissiveIntensity = entry.base * (1 + pulse * 0.95);
    }
    for (const entry of this.trimMats) {
      entry.mat.emissiveIntensity = entry.base * (1 + pulse * 0.55);
    }
    if (this.keyLight) {
      this.keyLight.intensity = this.keyBase * (1 + idle * 0.5 + pulse * 0.3);
    }

    const portrait = this.aspect < 0.8;
    const sway = rm ? 0 : Math.sin(t * 0.22) * (portrait ? 0.05 : 0.16);
    const bob = rm ? 0 : Math.sin(t * 0.17) * 0.07;
    this.camera.position.set(
      this.pointer.x * (portrait ? 0.42 : 0.65) + sway,
      this.baseY + this.pointer.y * (portrait ? 0.24 : 0.32) + bob,
      this.baseZ
    );
    this.camera.lookAt(this.look.x, this.look.y, this.look.z);

    const now = performance.now();
    if (this.lowPower && now - this.lastRender < 500) return;
    if (document.hidden) return;
    this.render();
    this.lastRender = now;
  },

  render() {
    if (!this.renderer || !this.scene || !this.camera) return;
    try {
      this.renderer.render(this.scene, this.camera);
    } catch (e) {
      this.fallback(e && e.message);
    }
  }
};
