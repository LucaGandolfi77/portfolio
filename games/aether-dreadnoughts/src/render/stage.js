/* The three.js stage: sky, cloud sea, islands with waterfalls, beacons, ship views, projectiles, particles. */
import * as T from '../../vendor/three.js';
import { CLOUD_TOP, SEA_Y } from '../sim/data.js';
import { makeSky, makeCloudSea, applySkyLook, applySeaLook } from './sky.js';
import { makeOcean, applyOceanLook, makeIslet } from './ocean.js';
import { LOOKS } from './themes.js';
import { Particles } from './particles.js';
import { Fx } from './fx.js';
import { ShipView } from './shipview.js';
import { MATS as M } from './materials.js';
import { LEVELS } from './quality.js';

const BEACON_COL = [0x4fd0ff, 0xff4b45, 0xffc860];
const _o = new T.Object3D();

export class Stage {
  constructor(canvas, assets, quality) {
    this.assets = assets; this.quality = quality;
    this.renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = T.ACESFilmicToneMapping; this.renderer.toneMappingExposure = 1.05;
    this.scene = new T.Scene();
    this.camera = new T.PerspectiveCamera(62, 1, 1, 30000);
    this.time = 0;
    const sunDir = new T.Vector3(-0.55, 0.16, 0.8).normalize();
    this.sky = makeSky(sunDir); this.scene.add(this.sky.mesh);
    this.clouds = makeCloudSea(); this.scene.add(this.clouds.sea, this.clouds.mist);
    this.ocean = makeOcean(); this.ocean.mesh.visible = false; this.scene.add(this.ocean.mesh); this.naval = false; this.isletViews = [];
    this.sun = new T.DirectionalLight(0xffc88a, 3.2); this.sun.position.copy(sunDir).multiplyScalar(1000); this.scene.add(this.sun);
    this.hemi = new T.HemisphereLight(0xb7c6e8, 0xd88a50, 1.2); this.scene.add(this.hemi);
    this.scene.fog = new T.FogExp2(0xe9a560, 0.000085);
    this.soft = new Particles(3200, false); this.add = new Particles(4200, true);
    this.scene.add(this.soft.mesh, this.add.mesh);
    this.fx = new Fx(this.soft, this.add);
    this.worldGroup = new T.Group(); this.scene.add(this.worldGroup);
    this.views = new Map(); this.islandViews = []; this.beaconViews = [];
    this.shellMesh = new T.InstancedMesh(new T.BoxGeometry(1.4, 1.4, 9), new T.MeshBasicMaterial({ color: 0xffd27a }), 420);
    this.shellMesh.frustumCulled = false; this.shellMesh.count = 0; this.worldGroup.add(this.shellMesh);
    this.torpMesh = new T.InstancedMesh(new T.IcosahedronGeometry(4.5, 1), M.brass, 40);
    this.torpMesh.frustumCulled = false; this.torpMesh.count = 0; this.worldGroup.add(this.torpMesh);
    this.torpGlow = new T.InstancedMesh(new T.IcosahedronGeometry(2, 0), new T.MeshBasicMaterial({ color: 0xff7a30 }), 40);
    this.torpGlow.frustumCulled = false; this.torpGlow.count = 0; this.worldGroup.add(this.torpGlow);
    this.dock = null; this.env = null; this.flashT = 0; this.nextFlash = 6;
    this.theaterId = 'sunset'; this.look = LOOKS.sunset; this.hzViews = []; this.envRT = null;
    this.hazardGroup = new T.Group(); this.scene.add(this.hazardGroup);
    this.resize();
    this.buildEnv();
    this.applyQuality();
  }

  buildEnv() {
    try {
      const pm = new T.PMREMGenerator(this.renderer);
      const es = new T.Scene(); const sk = makeSky(new T.Vector3(-0.55, 0.16, 0.8).normalize()); applySkyLook(sk.uniforms, this.look); sk.uniforms.uStorm.value = this.sky.uniforms.uStorm.value; sk.mesh.scale.setScalar(0.5); es.add(sk.mesh);
      const rt = pm.fromScene(es, 0, 1, 20000);
      if (this.envRT) this.envRT.dispose();
      this.envRT = rt; this.scene.environment = rt.texture; this.scene.environmentIntensity = this.look.light.env; pm.dispose();
    } catch (e) { /* metals fall back to the lights only */ }
  }

  /* Re-skin the whole stage for a theater: sky, cloud sea, fog, lights, exposure, reflections. `storm` overrides the haze (0..1). */
  setTheater(id, storm) {
    const L = LOOKS[id] || LOOKS.sunset; this.theaterId = L === LOOKS[id] ? id : 'sunset'; this.look = L;
    applySkyLook(this.sky.uniforms, L); applySeaLook(this.clouds.uniforms, L);
    this.sky.uniforms.uStorm.value = this.clouds.uniforms.uStorm.value = storm;
    this.scene.fog.color.setHex(L.fog[0]); this.scene.fog.density = L.fog[1];
    this.naval = !!L.ocean;                                           // a sea theater swaps the cloud sea for the ocean
    this.clouds.sea.visible = !this.naval; this.clouds.mist.visible = !this.naval && this.quality.q.mist; this.ocean.mesh.visible = this.naval;
    if (this.naval) applyOceanLook(this.ocean.uniforms, L, L.fog[0], L.fog[1], (this.world && this.world.theater && this.world.theater.swell) ?? 0.4);
    const li = L.light, sd = this.sky.uniforms.uSun.value;
    this.sun.color.setHex(li.sun); this.sun.intensity = li.sunI; this.sun.position.copy(sd).multiplyScalar(1000);
    this.hemi.color.setHex(li.hemiSky); this.hemi.groundColor.setHex(li.hemiGnd); this.hemi.intensity = li.hemiI;
    this.renderer.toneMappingExposure = li.expo;
    this.buildEnv();
    this.nextFlash = id === 'thunderhead' ? 1.5 : 6;
  }

  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setPixelRatio(this.quality.pixelRatio);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    const scale = h * this.renderer.getPixelRatio() * 0.5 / Math.tan(this.camera.fov * Math.PI / 360);
    this.soft.uniforms.uScale.value = this.add.uniforms.uScale.value = scale;
    this.w = w; this.h = h;
  }

  applyQuality() {
    const q = this.quality.q;
    this.clouds.uniforms.uOct.value = q.oct; this.clouds.mist.visible = q.mist && !this.naval; this.ocean.uniforms.uOct.value = Math.min(4, q.oct); this.fx.k = q.fx;
    this.resize();
  }

  clearWorld() {
    for (const v of this.views.values()) v.dispose();
    this.views.clear();
    for (const o of this.islandViews) this.worldGroup.remove(o.group);
    for (const b of this.beaconViews) this.worldGroup.remove(b.group);
    for (const o of this.isletViews) this.worldGroup.remove(o.group);
    this.islandViews.length = 0; this.beaconViews.length = 0; this.isletViews.length = 0;
  }

  setWorld(w) {
    this.clearWorld();
    this.world = w; this.sea = !!w.sea;
    for (const o of w.islands) this.sea ? this.addIslet(o) : this.addIsland(o);
    for (const b of w.beacons) this.addBeacon(b);
    for (const s of w.ships) this.addShip(s);
    this.world = w;
    const v = w.vortex, U = this.clouds.uniforms.uVortex.value;
    if (v) U.set(v.x, v.z, 1, v.eye); else U.set(0, 0, 0, 300);
    for (const hv of this.hzViews) hv.group.visible = false;
  }

  addShip(s) {
    const v = new ShipView(this.assets, s, { skin: s.isPlayer && !this.noSkin ? this.skin : null }); v.acc = [0, 0, 0, 0, 0];
    if (s.cls === 'zeppelin') this.dressZeppelin(v);
    if (s.cls === 'colossus') this.dressColossus(v);
    if (s.cls === 'carrier') this.dressCarrier(v);
    this.views.set(s.id, v); this.worldGroup.add(v.group);
    return v;
  }

  /* The Leviathan's Aether Core: a pulsing halo round the glowing weak point under the keel, visible from afar. */
  dressColossus(v) {
    const mk = (r, o) => new T.Mesh(new T.SphereGeometry(r, 16, 12), new T.MeshBasicMaterial({ color: 0xffc860, transparent: true, opacity: o, depthWrite: false, blending: T.AdditiveBlending }));
    const core = mk(16, 0.5), halo = mk(46, 0.14);
    core.position.set(0, -36.6, 0); halo.position.copy(core.position); v.group.add(core, halo);
    v.coreGlow = [core, halo];
  }

  /* The Matriarch's Aegis: a faint ribbed dome that fades in while three or more drones fly. */
  dressCarrier(v) {
    const m = new T.MeshBasicMaterial({ color: 0x7fd0ff, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending });
    const dome = new T.Mesh(new T.SphereGeometry(1, 20, 14), m);
    const wire = new T.LineSegments(new T.WireframeGeometry(new T.IcosahedronGeometry(1, 2)), new T.LineBasicMaterial({ color: 0xbfe8ff, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending }));
    const g = new T.Group(); g.add(dome, wire); g.scale.set(86, 78, 178); g.position.set(0, 14, 0); g.visible = false; v.group.add(g);
    v.aegis = { g, m, wm: wire.material };
  }

  dressZeppelin(v) {
    const sc = 240 / 190; v.model.scale.set(sc, sc, sc);
    for (let i = 0; i < 6; i++) {
      const b = new T.Mesh(new T.BoxGeometry(10, 3, 5), new T.MeshStandardMaterial({ color: 0xffd24a, emissive: 0x805a10, emissiveIntensity: 0.8, metalness: 1, roughness: 0.25 }));
      b.position.set((i % 2 ? 1 : -1) * 6, -30, -60 + i * 22); v.group.add(b);
    }
  }

  /* Naval Command: a low rocky islet standing in the water. */
  addIslet(o) {
    const v = makeIslet(o, M.rock, M.grass); v.o = o; v.acc = 0;
    this.worldGroup.add(v.group); this.isletViews.push(v);
  }

  addIsland(o) {
    const g = new T.Group();
    const m = this.assets.island(o.kind);
    m.scale.set(o.r, o.top - o.bottom, o.r); m.rotation.y = o.seed * 0.37; g.add(m);
    g.position.set(o.x, o.top, o.z);
    const a = (o.seed % 628) / 100;
    const h = o.top - CLOUD_TOP - 20;
    const wf = new T.Mesh(new T.PlaneGeometry(Math.min(90, o.r * 0.3), h, 1, 1), new T.ShaderMaterial({
      transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: this.clouds.uniforms,
      vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader: `varying vec2 vU; uniform float uTime; float hh(float x){ return fract(sin(x*127.1)*43758.5); }
        void main(){ float s=vU.x*9.0; float id=floor(s); float line=smoothstep(0.0,0.3,fract(s))*smoothstep(1.0,0.7,fract(s));
          float flow=fract(vU.y*3.0+uTime*(0.6+hh(id)*0.5)+hh(id*3.0)); float a=line*(0.35+0.5*flow)*smoothstep(0.0,0.08,vU.y)*smoothstep(1.0,0.9,vU.y)*0.7;
          gl_FragColor=vec4(0.75,0.9,1.0,a); }` }));
    wf.position.set(Math.cos(a) * o.r * 0.78, -h / 2 + 4, Math.sin(a) * o.r * 0.78); wf.rotation.y = -a + Math.PI / 2;
    g.add(wf);
    this.worldGroup.add(g);
    this.islandViews.push({ group: g, o, a, acc: 0 });
  }

  addBeacon(b) {
    const g = new T.Group(); g.position.set(b.x, b.y, b.z);
    const mat = new T.MeshBasicMaterial({ color: 0xffc860, transparent: true, opacity: 0.22, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide });
    const sea = this.sea;
    const pillar = new T.Mesh(new T.CylinderGeometry(sea ? 12 : 20, sea ? 30 : 46, sea ? 360 : 900, 16, 1, true), mat); pillar.position.y = sea ? 150 : 300; g.add(pillar);
    const crystal = new T.Mesh(new T.OctahedronGeometry(sea ? 15 : 34, 0), new T.MeshStandardMaterial({ color: 0xffc860, emissive: 0xffc860, emissiveIntensity: 2.2, metalness: 0.3, roughness: 0.2 })); g.add(crystal);
    if (sea) {                                                                      // the anchorage buoy: a striped can with a lantern on a mast
      const can = new T.Mesh(new T.CylinderGeometry(9, 13, 20, 12), new T.MeshStandardMaterial({ color: 0xc8342c, roughness: 0.6 })); can.position.y = -14; g.add(can);
      const stripe = new T.Mesh(new T.CylinderGeometry(11, 11.6, 5, 12), new T.MeshStandardMaterial({ color: 0xeeeeee, roughness: 0.6 })); stripe.position.y = -12; g.add(stripe);
      const mast = new T.Mesh(new T.CylinderGeometry(0.8, 1.2, 22, 6), M.iron); mast.position.y = 6; g.add(mast);
    }
    const ringMat = new T.MeshStandardMaterial({ color: 0xd3a43c, metalness: 1, roughness: 0.28, emissive: 0x402a08 });
    const r1 = new T.Mesh(new T.TorusGeometry(b.r * 0.2, 5, 8, 40), ringMat), r2 = new T.Mesh(new T.TorusGeometry(b.r * 0.34, 4, 8, 48), ringMat);
    r1.rotation.x = Math.PI / 2; r2.rotation.x = Math.PI / 2; g.add(r1, r2);
    if (sea) { r1.position.y = r2.position.y = SEA_Y + 2 - b.y; }
    const cv = document.createElement('canvas'); cv.width = cv.height = 128;
    const cx = cv.getContext('2d'); cx.fillStyle = '#e8d9b0'; cx.font = 'bold 96px Georgia,serif'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.shadowColor = '#000'; cx.shadowBlur = 12; cx.fillText(b.name, 64, 70);
    const sp = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(cv), depthWrite: false, transparent: true })); sp.scale.set(130, 130, 1); sp.position.y = 150; g.add(sp);
    this.worldGroup.add(g);
    this.beaconViews.push({ group: g, b, mat, crystal, r1, r2, baseY: sea ? 20 : 0, amp: sea ? 2.5 : 6 });
  }

  /* One simulation frame -> scene. viewTeam < 0 shows everything. */
  sync(w, dt, viewTeam) {
    this.time += dt;
    const U = this.clouds.uniforms, S = this.sky.uniforms;
    U.uTime.value = this.time; S.uTime.value = this.time; U.uCam.value.copy(this.camera.position);
    this.nextFlash -= dt;
    if (this.nextFlash < 0 && S.uStorm.value > 0.3) { this.flashT = 0.35; this.nextFlash = (this.theaterId === 'thunderhead' ? 1.2 : 4) + Math.random() * (this.theaterId === 'thunderhead' ? 4 : 10); }
    this.flashT = Math.max(0, this.flashT - dt); S.uFlash.value = this.flashT > 0 ? Math.random() * this.flashT * 2 : 0;
    // ships
    for (const s of w.ships) {
      let v = this.views.get(s.id);
      if (!v) v = this.addShip(s);
      v.group.visible = viewTeam < 0 || s.team === viewTeam || w.isSpotted(viewTeam, s) || (!s.alive && s.y > CLOUD_TOP - 40 && w.isSpotted(viewTeam, s));
      if (s.cls === 'zeppelin') v.group.visible = v.group.visible || s.team === viewTeam;
      if (!v.group.visible) continue;
      if (!s.alive && s.y < (v.naval ? CLOUD_TOP - s.H : CLOUD_TOP - 100)) { v.group.visible = false; continue; }
      if (v.naval) v.swell = w.theater.swell ?? 0.4;
      v.update(s, this.time, dt);
      if (v.aegis) { const a = v.aegis, on = s.alive && s.aegis > 0; a.m.opacity += ((on ? 0.1 : 0) - a.m.opacity) * Math.min(1, dt * 3); a.wm.opacity = a.m.opacity * 3.2; a.g.visible = a.m.opacity > 0.008; a.g.rotation.y += dt * 0.1; }
      if (v.coreGlow) { const k = 1 + 0.18 * Math.sin(this.time * 3.2), hot = 1 - s.hp / s.maxHp; v.coreGlow[0].scale.setScalar(k); v.coreGlow[1].scale.setScalar(1 + 0.3 * Math.sin(this.time * 1.7) + hot * 0.4); v.coreGlow[0].material.color.setHex(hot > 0.66 ? 0xff5a3a : hot > 0.33 ? 0xff9a40 : 0xffc860); }
      v.group.updateMatrixWorld(true);
      this.fx.ship(v, s, dt, this.time);
    }
    // shells and torpedoes
    let n = 0;
    for (let i = 0; i < w.shells.length; i++) {
      const sh = w.shells[i]; if (!sh.alive) continue;
      _o.position.set(sh.x, sh.y, sh.z); _o.lookAt(sh.x + sh.vx, sh.y + sh.vy, sh.z + sh.vz);
      const big = (sh.pen > 100 ? 1.6 : sh.pen > 0 ? 1.1 : 1) * (sh === this.chaseShell ? 2.4 : 1); _o.scale.set(big, big, big * (sh.pen > 0 ? 1.4 : 1)); _o.updateMatrix();
      this.shellMesh.setMatrixAt(n++, _o.matrix);
      this.add.emit(sh.x, sh.y, sh.z, 0, 0, 0, 0.35, 7, 1, sh.pen > 0 ? 1 : 1, sh.pen > 0 ? 0.8 : 0.45, sh.pen > 0 ? 0.4 : 0.1, 0.8, 0);
    }
    this.shellMesh.count = n; this.shellMesh.instanceMatrix.needsUpdate = true;
    n = 0;
    for (let i = 0; i < w.torps.length; i++) {
      const tp = w.torps[i]; if (!tp.alive) continue;
      if (w.sea) {                                                                      // a surface torpedo: a slim brass cigar trailing bubbles
        _o.position.set(tp.x, tp.y, tp.z); _o.rotation.set(0, tp.h, 0); _o.scale.set(0.5, 0.5, 3.2); _o.updateMatrix();
        this.torpMesh.setMatrixAt(n, _o.matrix); _o.scale.setScalar(0.5); _o.updateMatrix(); this.torpGlow.setMatrixAt(n, _o.matrix); n++;
        this.soft.emit(tp.x - Math.sin(tp.h) * 8 + rnd2() * 3, SEA_Y + 1.2, tp.z - Math.cos(tp.h) * 8 + rnd2() * 3, rnd2() * 2, 0.5, rnd2() * 2, 5, 3, 9, 0.95, 0.98, 1, 0.5, 0.2);
        continue;
      }
      _o.position.set(tp.x, tp.y, tp.z); _o.rotation.set(0, tp.time || this.time * 3, 0); _o.scale.set(1, 1, 1); _o.updateMatrix();
      this.torpMesh.setMatrixAt(n, _o.matrix);
      _o.scale.setScalar(1 + 0.4 * Math.sin(this.time * 18 + i)); _o.updateMatrix(); this.torpGlow.setMatrixAt(n, _o.matrix); n++;
      this.add.emit(tp.x, tp.y, tp.z, rnd2(), rnd2(), rnd2(), 0.7, 6, 1, 1, 0.5, 0.15, 0.8, 1);
    }
    this.torpMesh.count = this.torpGlow.count = n; this.torpMesh.instanceMatrix.needsUpdate = true; this.torpGlow.instanceMatrix.needsUpdate = true;
    if (this.naval) {
      const o = this.ocean, cp = this.camera.position;
      o.uniforms.uTime.value = this.time; o.uniforms.uCam.value.copy(cp); o.uniforms.uSwell.value = w.theater.swell ?? 0.4; o.mesh.position.set(cp.x, SEA_Y, cp.z);
      for (const iv of this.isletViews) iv.foam.material.opacity = 0.3 + 0.18 * Math.sin(this.time * 0.9 + iv.o.seed);
    }
    // islands: waterfall mist (and orbiting rocks follow their simulation position)
    for (const iv of this.islandViews) {
      if (w.orbiters.length) iv.group.position.set(iv.o.x, iv.o.top, iv.o.z);
      iv.acc += dt * 2 * this.fx.k;
      if (iv.acc >= 1) { iv.acc = 0; const o = iv.o; this.fx.puff(o.x + Math.cos(iv.a) * o.r * 0.78, CLOUD_TOP + 20, o.z + Math.sin(iv.a) * o.r * 0.78, 0, 8, 0, 3, 40, 110, 0.95, 0.3); }
    }
    this.hazards(w);
    // beacons
    for (const bv of this.beaconViews) {
      const b = bv.b, col = b.owner >= 0 ? BEACON_COL[b.owner] : BEACON_COL[2];
      bv.mat.color.setHex(col); bv.crystal.material.color.setHex(col); bv.crystal.material.emissive.setHex(col);
      bv.crystal.rotation.y += dt; bv.r1.rotation.z += dt * 0.6; bv.r2.rotation.z -= dt * 0.4;
      bv.crystal.position.y = bv.baseY + Math.sin(this.time * 1.5) * bv.amp;
    }
    // smoke clouds keep puffing while alive
    for (const sm of w.smokes) {
      if (sm.life <= 0) continue;
      sm.acc = (sm.acc || 0) + dt * 6 * this.fx.k;
      while (sm.acc >= 1) { sm.acc -= 1; const a = Math.random() * 6.28, d = Math.sqrt(Math.random()) * sm.r * 0.8; this.soft.emit(sm.x + Math.cos(a) * d, sm.y + rnd2() * 30, sm.z + Math.sin(a) * d, rnd2() * 4, 3, rnd2() * 4, 5, 90, 150, 0.84, 0.82, 0.8, 0.45 * Math.min(1, sm.life / 5), 0.1); }
    }
    // fx
    for (const e of w.events) { this.fx.handle(e, this.views, w); if (e.t === 'strike' && e.k === 'bolt') this.flashT = 0.45; }
    this.soft.update(dt); this.add.update(dt);
  }

  /* Warning columns and falling meteors for the simulation's pending hazards. */
  makeHazardView() {
    const g = new T.Group();
    const mk = c => new T.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.2, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide });
    const col = new T.Mesh(new T.CylinderGeometry(1, 1, 1, 28, 1, true), mk(0xb8c8ff));
    const ring = new T.Mesh(new T.RingGeometry(0.86, 1, 56), mk(0xb8c8ff)); ring.rotation.x = -Math.PI / 2; ring.position.y = 8;
    const core = new T.Mesh(new T.RingGeometry(0.4, 0.46, 40), mk(0xffffff)); core.rotation.x = -Math.PI / 2; core.position.y = 9;
    const rock = new T.Mesh(new T.IcosahedronGeometry(1, 1), new T.MeshStandardMaterial({ color: 0x3a2418, emissive: 0xff5a1a, emissiveIntensity: 2.4, roughness: 0.9, flatShading: true }));
    g.add(col, ring, core, rock); this.hazardGroup.add(g);
    return { group: g, col, ring, core, rock };
  }

  hazards(w) {
    const hz = w.hazards;
    while (this.hzViews.length < hz.length) this.hzViews.push(this.makeHazardView());
    for (let i = 0; i < this.hzViews.length; i++) {
      const v = this.hzViews[i], h = hz[i];
      if (!h) { v.group.visible = false; continue; }
      const p = Math.min(1, h.t / h.T), meteor = h.k === 'meteor', pulse = h.k === 'pulse', c = meteor ? 0xff7a30 : pulse ? 0xff4a2a : 0xb8c8ff;
      v.group.visible = true; v.group.position.set(h.x, pulse ? h.y - 20 : CLOUD_TOP, h.z); v.col.visible = !pulse;
      v.col.scale.set(h.r, 1700, h.r); v.col.position.y = 850; v.ring.scale.set(h.r, h.r, 1); v.core.scale.set(h.r * (1.05 - 0.9 * p), h.r * (1.05 - 0.9 * p), 1);
      for (const m of [v.col, v.ring, v.core]) m.material.color.setHex(m === v.core ? 0xffffff : c);
      const flick = Math.sin(this.time * (12 + 26 * p)) * 0.5 + 0.5;
      v.col.material.opacity = 0.06 + 0.2 * p + 0.1 * flick * p; v.ring.material.opacity = 0.45 + 0.4 * flick; v.core.material.opacity = 0.3 + 0.6 * p;
      v.rock.visible = meteor;
      if (meteor) {
        const k = 1 - p, y = 420 + 2800 * k, x = h.x + h.ax * 2100 * k, z = h.z + h.az * 2100 * k;
        v.rock.position.set(x - h.x, y - CLOUD_TOP, z - h.z); v.rock.scale.setScalar(24 + 8 * p); v.rock.rotation.set(this.time * 2, this.time * 1.3, 0);
        for (let j = 0; j < 4; j++) this.add.emit(x + rnd2() * 20, y + rnd2() * 20, z + rnd2() * 20, h.ax * 90, 220, h.az * 90, 0.9, 70, 6, 1, 0.5 + 0.3 * Math.random(), 0.15, 0.85, 0.4);
        if (Math.random() < 0.5) this.soft.emit(x, y, z, h.ax * 60, 160, h.az * 60, 2.2, 40, 150, 0.25, 0.2, 0.18, 0.5, 0.3, 0);
      }
    }
  }

  render() { this.renderer.render(this.scene, this.camera); }

  /* -- drydock showcase: one ship on a brass gantry, backdrop of sunset clouds -- */
  enterDock() {
    if (this.dock) return;
    const g = new T.Group();
    const base = new T.Mesh(new T.CylinderGeometry(130, 150, 14, 36), M.iron); base.position.y = -4; g.add(base);
    const top = new T.Mesh(new T.CylinderGeometry(128, 128, 1.5, 36), new T.MeshStandardMaterial({ color: 0x7a5a2c, metalness: 0.8, roughness: 0.45 })); top.position.y = 3.5; g.add(top);
    const ring = new T.Mesh(new T.TorusGeometry(128, 3.5, 8, 48), M.brass); ring.rotation.x = Math.PI / 2; ring.position.y = 4; g.add(ring);
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * Math.PI * 2;
      const post = new T.Mesh(new T.CylinderGeometry(2.2, 3, 62, 8), M.brass); post.position.set(Math.cos(a) * 134, 31, Math.sin(a) * 134); g.add(post);
      const lamp = new T.Mesh(new T.SphereGeometry(5, 10, 8), new T.MeshBasicMaterial({ color: 0xffd9a0 })); lamp.position.set(Math.cos(a) * 134, 64, Math.sin(a) * 134); g.add(lamp);
    }
    const key = new T.PointLight(0xffd9a0, 4, 0, 1.2); key.position.set(60, 140, 100); g.add(key);
    g.position.set(0, 300, 0);
    this.dock = g; this.scene.add(g);
  }
  exitDock() { if (this.dock) { this.scene.remove(this.dock); this.dock = null; } if (this.dockShip) { this.dockShip.dispose(); this.dockShip = null; } }
}

function rnd2() { return Math.random() - 0.5; }
export { LEVELS };
