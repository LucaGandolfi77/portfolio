/**
 * DarkOrbit Reborn — 2.5D Three.js Renderer + Blender GLB Animation Engine
 */
import * as THREE from '../../_vendor/three.module.js';
import { GLTFLoader } from '../../_vendor/three-addons/GLTFLoader.js';
import { clone as cloneSkinned } from '../../_vendor/three-addons/SkeletonUtils.js';
import { MAPS, ORES, WORLD } from './data.js';

export const WORLD_SCALE = 0.05; // 3600x2600 -> 180x130 Three.js units

const MODEL_PATHS = {
  // Ships & Drones
  phoenix:      './assets/models/ships/phoenix.glb',
  liberator:    './assets/models/ships/liberator.glb',
  piranha:      './assets/models/ships/piranha.glb',
  vengeance:    './assets/models/ships/vengeance.glb',
  bigboy:       './assets/models/ships/bigboy.glb',
  hecate:       './assets/models/ships/hecate.glb',
  goliath:      './assets/models/ships/goliath.glb',
  citadel:      './assets/models/ships/citadel.glb',
  drone_iris:   './assets/models/ships/drone_iris.glb',
  // Aliens & Bosses
  streuner:     './assets/models/aliens/streuner.glb',
  lordakia:     './assets/models/aliens/lordakia.glb',
  saimon:       './assets/models/aliens/saimon.glb',
  mordon:       './assets/models/aliens/mordon.glb',
  devolarium:   './assets/models/aliens/devolarium.glb',
  sibelon:      './assets/models/aliens/sibelon.glb',
  kristallin:   './assets/models/aliens/kristallin.glb',
  kristallon:   './assets/models/aliens/kristallon.glb',
  cubikon:      './assets/models/aliens/cubikon.glb',
  singularitas: './assets/models/aliens/singularitas.glb',
  // Structures
  portal:       './assets/models/structures/portal.glb',
  station:      './assets/models/structures/station.glb',
  blackhole:    './assets/models/structures/blackhole.glb',
  // Props
  asteroid_prometium: './assets/models/props/asteroid_prometium.glb',
  asteroid_endurium:  './assets/models/props/asteroid_endurium.glb',
  asteroid_terbium:   './assets/models/props/asteroid_terbium.glb',
  asteroid_palladium: './assets/models/props/asteroid_palladium.glb',
  bonus_box:          './assets/models/props/bonus_box.glb',
  cargo_box:          './assets/models/props/cargo_box.glb',
};

export class SpaceRenderer {
  constructor(canvas, overlayCanvas) {
    this.canvas = canvas;
    this.overlay = overlayCanvas;
    this.ctx2d = overlayCanvas.getContext('2d');
    this.templates = new Map();
    this.instances = new Map(); // id -> { group, mixer, kind }
    this.dmgNums = [];
    this.particles = [];
    this.shockwaves = [];
    this.shake = 0;
    this.currentMapId = null;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x050816);
    this.scene.fog = new THREE.FogExp2(0x050816, 0.0042);

    this.camera = new THREE.PerspectiveCamera(44, 1, 0.5, 420);
    this.camera.position.set(0, 34, 24);

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.25;

    this._setupLights();
    this._setupEnvironment();

    this.worldGroup = new THREE.Group();
    this.vfxGroup = new THREE.Group();
    this.scene.add(this.worldGroup);
    this.scene.add(this.vfxGroup);

    this.laserPool = [];
    this.raycaster = new THREE.Raycaster();
    this.groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

    // Target reticle & waypoint beacon
    const retGeo = new THREE.RingGeometry(1.4, 1.7, 24);
    retGeo.rotateX(-Math.PI / 2);
    this.reticle = new THREE.Mesh(
      retGeo,
      new THREE.MeshBasicMaterial({ color: 0xf43f5e, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
    );
    this.reticle.visible = false;
    this.scene.add(this.reticle);

    const wpGeo = new THREE.RingGeometry(0.6, 0.85, 16);
    wpGeo.rotateX(-Math.PI / 2);
    this.waypointMesh = new THREE.Mesh(
      wpGeo,
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
    );
    this.waypointMesh.visible = false;
    this.scene.add(this.waypointMesh);

    const invGeo = new THREE.IcosahedronGeometry(2.1, 1);
    this.invulnBubble = new THREE.Mesh(
      invGeo,
      new THREE.MeshBasicMaterial({ color: 0xfacc15, wireframe: true, transparent: true, opacity: 0.55 })
    );
    this.invulnBubble.visible = false;
    this.scene.add(this.invulnBubble);

    const brGeo = new THREE.RingGeometry(0.98, 1.0, 64);
    brGeo.rotateX(-Math.PI / 2);
    this.royaleRing = new THREE.Mesh(
      brGeo,
      new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide, transparent: true, opacity: 0.65 })
    );
    this.royaleRing.visible = false;
    this.scene.add(this.royaleRing);

    this.resize();
  }

  _setupLights() {
    const hemi = new THREE.HemisphereLight(0x93c5fd, 0x0f172a, 1.1);
    this.scene.add(hemi);

    const dir = new THREE.DirectionalLight(0xffffff, 1.8);
    dir.position.set(25, 45, 20);
    this.scene.add(dir);

    const rim = new THREE.DirectionalLight(0x38bdf8, 0.9);
    rim.position.set(-30, 18, -25);
    this.scene.add(rim);
  }

  _setupEnvironment() {
    // Multi-depth starfield
    const count = 1400;
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 260 + (WORLD.WIDTH * WORLD_SCALE) / 2;
      pos[i * 3 + 1] = -4 - Math.random() * 48;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 220 + (WORLD.HEIGHT * WORLD_SCALE) / 2;
      const b = 0.55 + Math.random() * 0.45;
      col[i * 3] = b * (0.85 + Math.random() * 0.15);
      col[i * 3 + 1] = b * (0.88 + Math.random() * 0.12);
      col[i * 3 + 2] = b;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const stars = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.45, vertexColors: true, transparent: true, opacity: 0.9 }));
    this.scene.add(stars);

    // Subtle sector boundary frame
    const w = WORLD.WIDTH * WORLD_SCALE;
    const h = WORLD.HEIGHT * WORLD_SCALE;
    const pts = [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(w, 0, 0),
      new THREE.Vector3(w, 0, h),
      new THREE.Vector3(0, 0, h),
      new THREE.Vector3(0, 0, 0),
    ];
    const border = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(pts),
      new THREE.LineBasicMaterial({ color: 0x334155, transparent: true, opacity: 0.7 })
    );
    this.scene.add(border);
  }

  async preloadModels(onProgress) {
    const loader = new GLTFLoader();
    const entries = Object.entries(MODEL_PATHS);
    let done = 0;
    await Promise.all(
      entries.map(async ([key, url]) => {
        try {
          const gltf = await loader.loadAsync(url);
          this.templates.set(key, gltf);
        } catch (err) {
          console.warn(`[renderer] Fallback for ${key}:`, err);
        } finally {
          done++;
          if (onProgress) onProgress(done / entries.length);
        }
      })
    );
  }

  resize() {
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.overlay.width = Math.floor(w * dpr);
    this.overlay.height = Math.floor(h * dpr);
    this.ctx2d.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  screenToWorld(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1
    );
    this.raycaster.setFromCamera(ndc, this.camera);
    const hit = new THREE.Vector3();
    if (this.raycaster.ray.intersectPlane(this.groundPlane, hit)) {
      return { x: hit.x / WORLD_SCALE, y: hit.z / WORLD_SCALE };
    }
    return null;
  }

  _spawnInstance(id, modelKey, scale = 1.0) {
    const tpl = this.templates.get(modelKey);
    let group;
    let mixer = null;
    if (tpl) {
      group = cloneSkinned(tpl.scene);
      group.scale.setScalar(scale);
      if (tpl.animations && tpl.animations.length) {
        mixer = new THREE.AnimationMixer(group);
        for (const clip of tpl.animations) {
          const action = mixer.clipAction(clip);
          action.play();
        }
      }
    } else {
      group = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.9 * scale, 0),
        new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.4 })
      );
    }
    this.worldGroup.add(group);
    const rec = { group, mixer, modelKey };
    this.instances.set(id, rec);
    return rec;
  }

  _syncEntity(id, modelKey, x, y, angle, bank = 0, scale = 1.0, dt = 0.016, timeScale = 1.0) {
    let rec = this.instances.get(id);
    if (!rec || rec.modelKey !== modelKey) {
      if (rec) {
        this.worldGroup.remove(rec.group);
        this.instances.delete(id);
      }
      rec = this._spawnInstance(id, modelKey, scale);
    }
    rec.group.position.set(x * WORLD_SCALE, 0, y * WORLD_SCALE);
    rec.group.rotation.set(0, -angle - Math.PI / 2, bank);
    if (rec.mixer) {
      rec.mixer.timeScale = timeScale;
      rec.mixer.update(dt);
    }
    return rec;
  }

  handleEvents(events) {
    for (const ev of events) {
      if (ev.type === 'explosion') {
        this.shake = Math.min(1.2, this.shake + 0.45);
        this._spawnBurst(ev.x, ev.y, 0xf97316, 18);
      } else if (ev.type === 'nuke') {
        this.shake = 1.6;
        this._spawnBurst(ev.x, ev.y, 0xfacc15, 32);
      } else if (ev.type === 'dmgNum') {
        this.dmgNums.push({ x: ev.x, y: ev.y, txt: `${ev.amount}`, color: ev.color || '#fff', life: 0.9 });
      }
    }
  }

  _spawnBurst(wx, wy, color, count) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 2 + Math.random() * 8;
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.22, 0.22, 0.22),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1 })
      );
      mesh.position.set(wx * WORLD_SCALE, 0.2, wy * WORLD_SCALE);
      this.vfxGroup.add(mesh);
      this.particles.push({ mesh, vx: Math.cos(ang) * spd, vz: Math.sin(ang) * spd, vy: (Math.random() - 0.5) * 3, life: 0.55 });
    }
  }

  render(state, dt, timeNow) {
    if (!state) return;
    const m = MAPS[state.mapId];

    // Map switch background tint
    if (this.currentMapId !== state.mapId) {
      this.currentMapId = state.mapId;
      const tint = m.bgTint || 0x050816;
      this.scene.background.setHex(tint);
      this.scene.fog.color.setHex(tint);
    }

    const activeIds = new Set();

    // Player Ship
    const p = state.player;
    if (p.alive) {
      activeIds.add('player');
      const rec = this._syncEntity('player', state.shipId, p.x, p.y, p.angle, p.bank, 1.0, dt, p.boosting ? 2.2 : 1.0);
      rec.group.visible = p.cloakTimer <= 0 || Math.floor(timeNow * 10) % 2 === 0;

      // Drones orbiting player
      for (let i = 0; i < state.drones; i++) {
        const did = `drone_${i}`;
        activeIds.add(did);
        const ang = state.droneAngle + (i / state.drones) * Math.PI * 2;
        const dx = p.x + Math.cos(ang) * 58;
        const dy = p.y + Math.sin(ang) * 58;
        this._syncEntity(did, 'drone_iris', dx, dy, p.angle, 0, 0.9, dt, 1.0);
      }
    }

    // Invulnerability bubble
    this.invulnBubble.visible = p.alive && p.invulnTimer > 0;
    if (this.invulnBubble.visible) {
      this.invulnBubble.position.set(p.x * WORLD_SCALE, 0, p.y * WORLD_SCALE);
      this.invulnBubble.rotation.y += dt * 1.5;
    }

    // Wingmen
    state.wingmen.forEach((w) => {
      activeIds.add(w.id);
      this._syncEntity(w.id, 'liberator', w.x, w.y, w.angle, 0, 0.85, dt, 1.0);
    });

    // Station & Portals & Black Hole
    if (m.station) {
      const sid = `station_${m.id}`;
      activeIds.add(sid);
      this._syncEntity(sid, 'station', m.station.x, m.station.y, 0, 0, 2.2, dt, 1.0);
    }
    for (const portal of m.portals) {
      activeIds.add(portal.id);
      this._syncEntity(portal.id, 'portal', portal.x, portal.y, 0, 0, 1.5, dt, 1.0);
    }
    if (m.blackHole) {
      const bid = `bh_${m.id}`;
      activeIds.add(bid);
      this._syncEntity(bid, 'blackhole', m.blackHole.x, m.blackHole.y, 0, 0, 2.4, dt, 1.0);
    }

    // Aliens
    for (const a of state.aliens) {
      activeIds.add(a.id);
      this._syncEntity(a.id, a.model, a.x, a.y, a.angle, 0, a.size / 22, dt, a.attackAnim > 0 ? 2.4 : 1.0);
    }

    // Asteroids
    for (const ast of state.asteroids) {
      activeIds.add(ast.id);
      this._syncEntity(ast.id, `asteroid_${ast.ore}`, ast.x, ast.y, 0, 0, 1.1, dt, 0.6);
    }

    // Bonus / Cargo boxes
    for (const box of state.boxes) {
      activeIds.add(box.id);
      const mKey = box.kind === 'cargoBox' ? 'cargo_box' : 'bonus_box';
      this._syncEntity(box.id, mKey, box.x, box.y, 0, 0, 0.95, dt, 1.0);
    }

    // Convoy freighters
    if (state.event?.type === 'convoy') {
      for (const fr of state.event.freighters) {
        if (!fr.alive) continue;
        activeIds.add(fr.id);
        this._syncEntity(fr.id, 'bigboy', fr.x, fr.y, -Math.PI / 4, 0, 1.35, dt, 1.0);
      }
    }

    // Prune removed entities
    for (const [id, rec] of this.instances.entries()) {
      if (!activeIds.has(id)) {
        this.worldGroup.remove(rec.group);
        this.instances.delete(id);
      }
    }

    // Target reticle
    const tgt = state.aliens.find((a) => a.id === state.targetId) || state.asteroids.find((a) => a.id === state.targetId);
    if (tgt) {
      this.reticle.visible = true;
      this.reticle.position.set(tgt.x * WORLD_SCALE, 0.05, tgt.y * WORLD_SCALE);
      this.reticle.rotation.z = timeNow * 2.2;
    } else {
      this.reticle.visible = false;
    }

    // Waypoint
    if (state.waypoint) {
      this.waypointMesh.visible = true;
      this.waypointMesh.position.set(state.waypoint.x * WORLD_SCALE, 0.04, state.waypoint.y * WORLD_SCALE);
      const s = 1 + Math.sin(timeNow * 6) * 0.15;
      this.waypointMesh.scale.set(s, s, 1);
    } else {
      this.waypointMesh.visible = false;
    }

    // Battle Royale ring
    if (state.event?.type === 'royale') {
      this.royaleRing.visible = true;
      this.royaleRing.position.set(state.event.centerX * WORLD_SCALE, 0.06, state.event.centerY * WORLD_SCALE);
      this.royaleRing.scale.setScalar(state.event.radius * WORLD_SCALE);
    } else {
      this.royaleRing.visible = false;
    }

    // Lasers (rebuilt lightly each frame)
    while (this.laserPool.length) {
      this.vfxGroup.remove(this.laserPool.pop());
    }
    for (const l of state.lasers) {
      const pts = [
        new THREE.Vector3(l.x0 * WORLD_SCALE, 0.25, l.y0 * WORLD_SCALE),
        new THREE.Vector3(l.x1 * WORLD_SCALE, 0.25, l.y1 * WORLD_SCALE),
      ];
      const line = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(pts),
        new THREE.LineBasicMaterial({ color: l.color })
      );
      this.vfxGroup.add(line);
      this.laserPool.push(line);
    }

    // Rockets
    for (const pr of state.projectiles) {
      const dot = new THREE.Mesh(
        new THREE.SphereGeometry(0.28, 6, 6),
        new THREE.MeshBasicMaterial({ color: pr.color })
      );
      dot.position.set(pr.x * WORLD_SCALE, 0.3, pr.y * WORLD_SCALE);
      this.vfxGroup.add(dot);
      this.laserPool.push(dot);
    }

    // Particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      if (pt.life <= 0) {
        this.vfxGroup.remove(pt.mesh);
        this.particles.splice(i, 1);
      } else {
        pt.mesh.position.x += pt.vx * dt;
        pt.mesh.position.y += pt.vy * dt;
        pt.mesh.position.z += pt.vz * dt;
        pt.mesh.material.opacity = pt.life / 0.55;
      }
    }

    // Camera follow with subtle 2.5D tilt & screen shake
    const camX = p.x * WORLD_SCALE;
    const camZ = p.y * WORLD_SCALE;
    this.shake = Math.max(0, this.shake - dt * 3.5);
    const sx = (Math.random() - 0.5) * this.shake;
    const sz = (Math.random() - 0.5) * this.shake;
    const zoom = p.boosting ? 38 : 34;
    this.camera.position.lerp(new THREE.Vector3(camX + sx, zoom, camZ + 22 + sz), Math.min(1, dt * 8));
    this.camera.lookAt(camX, 0, camZ);

    this.renderer.render(this.scene, this.camera);
    this._renderOverlay(state, m, dt);
  }

  _project(wx, wy, heightOffset = 1.2) {
    const v = new THREE.Vector3(wx * WORLD_SCALE, heightOffset, wy * WORLD_SCALE);
    v.project(this.camera);
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    return {
      x: (v.x * 0.5 + 0.5) * w,
      y: (-v.y * 0.5 + 0.5) * h,
      visible: v.z < 1,
    };
  }

  _renderOverlay(state, m, dt) {
    const ctx = this.ctx2d;
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    ctx.clearRect(0, 0, w, h);

    // Portal labels
    ctx.font = '600 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    for (const portal of m.portals) {
      const sc = this._project(portal.x, portal.y, 2.2);
      if (!sc.visible) continue;
      ctx.fillStyle = '#38bdf8';
      ctx.fillText(`⬡ ${portal.label}`, sc.x, sc.y);
    }

    // Aliens HP/Shield bars & names
    for (const a of state.aliens) {
      const sc = this._project(a.x, a.y, 1.8);
      if (!sc.visible || sc.x < -60 || sc.x > w + 60 || sc.y < -40 || sc.y > h + 40) continue;
      const bw = 46;
      ctx.fillStyle = 'rgba(15,23,42,0.85)';
      ctx.fillRect(sc.x - bw / 2, sc.y - 10, bw, 7);
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(sc.x - bw / 2, sc.y - 10, bw * Math.max(0, a.hp / a.maxHp), 4);
      if (a.maxShield > 0) {
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(sc.x - bw / 2, sc.y - 6, bw * Math.max(0, a.shield / a.maxShield), 3);
      }
      ctx.fillStyle = a.id === state.targetId ? '#f43f5e' : '#cbd5e1';
      ctx.fillText(a.name, sc.x, sc.y - 14);
    }

    // Ore labels when targeted
    if (state.targetId) {
      const ast = state.asteroids.find((x) => x.id === state.targetId);
      if (ast) {
        const sc = this._project(ast.x, ast.y, 1.5);
        if (sc.visible) {
          ctx.fillStyle = ORES[ast.ore]?.color || '#facc15';
          ctx.fillText(ORES[ast.ore]?.name || ast.ore, sc.x, sc.y - 12);
        }
      }
    }

    // Floating damage numbers
    ctx.font = '700 13px system-ui, sans-serif';
    for (let i = this.dmgNums.length - 1; i >= 0; i--) {
      const d = this.dmgNums[i];
      d.life -= dt;
      d.y -= 28 * dt;
      if (d.life <= 0) {
        this.dmgNums.splice(i, 1);
        continue;
      }
      const sc = this._project(d.x, d.y, 2.0);
      if (!sc.visible) continue;
      ctx.globalAlpha = Math.max(0, d.life / 0.9);
      ctx.fillStyle = d.color;
      ctx.fillText(d.txt, sc.x, sc.y);
    }
    ctx.globalAlpha = 1;
  }
}
