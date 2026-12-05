/* three.js view of a Tide War match, plus its 2D overlay (health bars, damage numbers,
   minimap). Reads the simulation; only empties `m.fx`. */
import * as T from '../../vendor/three.js';
import { ISLANDS } from '../data/islands.js';
import { crewById } from '../data/crew.js';
import { FX } from '../sim/run.js';
import { buildCaptain, vtoon } from '../render/models.js';
import { crewModel, geometries, outlineMaterial } from '../render/assets.js';
import { createAbilityLayer } from '../render/effects.js';
import { HALF, BASES, LANES, UNITS } from './data.js';
import { laneProject, lanePoint, vulnerable } from './sim.js';

const TEAM_NAME = ['blue', 'red'];
const TEAM_CSS = ['#4fb4ff', '#ff5a4f'];
const css = c => `rgb(${c.map(v => Math.round(v * 255)).join(',')})`;
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const SIZE = HALF * 2 + 12;

/* the battlefield painted once: sand, three roads, the river and two home plazas */
function paintGround(theme) {
  const c = document.createElement('canvas'), N = 1024;
  c.width = c.height = N;
  const g = c.getContext('2d'), k = N / SIZE, p = v => (v + SIZE / 2) * k;
  g.fillStyle = css(theme.land[0]);
  g.fillRect(0, 0, N, N);
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = css(theme.land[1]);
    g.globalAlpha = 0.25 + hash(i, 3) * 0.4;
    g.beginPath();
    g.ellipse(hash(i, 1) * N, hash(i, 2) * N, 4 + hash(i, 4) * 22, 3 + hash(i, 5) * 12, hash(i, 6) * 3, 0, 7);
    g.fill();
  }
  g.globalAlpha = 1;
  g.lineCap = g.lineJoin = 'round';
  const line = (pts, width, color) => {
    g.strokeStyle = color; g.lineWidth = width * k;
    g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(p(x), p(y)) : g.moveTo(p(x), p(y))));
    g.stroke();
  };
  const river = [];
  for (let i = -HALF; i <= HALF; i += 4) river.push([i + Math.sin(i * 0.22) * 1.6, i - Math.sin(i * 0.22) * 1.6]);
  line(river, 7.5, css(theme.edge));
  line(river, 6.4, css(theme.pool[0]));
  line(river, 3, css(theme.pool[1]));
  for (const lane of LANES) line(lane, 5, 'rgba(70,45,30,0.35)');
  for (const lane of LANES) line(lane, 4, 'rgb(190,160,118)');
  for (let i = 0; i < 1500; i++) {
    const l = i % 3, [x, y] = lanePoint(l, hash(i, 9) * 120);
    g.fillStyle = hash(i, 10) > 0.5 ? 'rgba(120,95,70,0.55)' : 'rgba(225,205,165,0.6)';
    g.beginPath();
    g.arc(p(x + (hash(i, 11) - 0.5) * 3.4), p(y + (hash(i, 12) - 0.5) * 3.4), 2 + hash(i, 13) * 4, 0, 7);
    g.fill();
  }
  BASES.forEach(([x, y], team) => {
    g.fillStyle = 'rgb(155,148,136)';
    g.beginPath(); g.arc(p(x), p(y), 6.5 * k, 0, 7); g.fill();
    g.strokeStyle = TEAM_CSS[team]; g.lineWidth = 0.45 * k;
    for (const r of [6.4, 4]) { g.beginPath(); g.arc(p(x), p(y), r * k, 0, 7); g.stroke(); }
  });
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function createWarView(canvas, overlay, quality) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: quality.antialias, powerPreference: 'high-performance' });
  renderer.setPixelRatio(quality.pixelRatio);
  renderer.outputColorSpace = T.SRGBColorSpace;
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(34, 1, 0.5, 300);
  const sun = new T.DirectionalLight(0xfff1d6, 2.2);
  const hemi = new T.HemisphereLight(0xcff6ff, 0xe8c78f, 1.3);
  sun.position.set(-6, 14, 8);
  scene.add(sun, hemi);
  const g = overlay.getContext('2d');
  const dummy = new T.Object3D();

  const ground = new T.Mesh(new T.PlaneGeometry(SIZE, SIZE).rotateX(-Math.PI / 2), new T.MeshBasicMaterial());
  const sea = new T.Mesh(new T.PlaneGeometry(400, 400).rotateX(-Math.PI / 2), new T.MeshBasicMaterial());
  sea.position.y = -0.05;
  scene.add(sea, ground);

  const instanced = (geo, mat, count) => {
    const mesh = new T.InstancedMesh(geo, mat, count);
    mesh.frustumCulled = false; mesh.count = 0;
    scene.add(mesh);
    return mesh;
  };
  const shadows = instanced(new T.CircleGeometry(1, 20).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: 0x14202c, transparent: true, opacity: 0.28, depthWrite: false }), 260);
  const rings = instanced(new T.RingGeometry(0.78, 1, 32).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ transparent: true, opacity: 0.9, depthWrite: false }), 8);
  rings.instanceColor = new T.InstancedBufferAttribute(new Float32Array(24).fill(1), 3);
  const reach = instanced(new T.RingGeometry(0.975, 1, 64).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: 0xff4a3a, transparent: true, opacity: 0.6, depthWrite: false }), 4);

  /* ---------- models ---------- */
  const models = {};
  const paint = vtoon(), flat = new T.MeshBasicMaterial({ vertexColors: true }), ink = outlineMaterial(0.03);
  const CAPS = { tower: 12, keep: 2, fountain: 2, melee: 120, ranged: 60, ruin: 14, tree: 220, rock: 120, torch: 24, shot: 160 };
  const ready = geometries('moba').then(geos => {
    for (const [name, geo] of Object.entries(geos)) {
      const cap = CAPS[name.split('_')[0]] || 16;
      const mesh = instanced(geo, geo.groups.length > 1 ? [paint, flat] : geo.userData.paintCount ? paint : flat, cap);
      mesh.instanceColor = new T.InstancedBufferAttribute(new Float32Array(cap * 3).fill(1), 3);
      const line = instanced(geo, ink, cap);
      line.instanceMatrix = mesh.instanceMatrix;
      line.visible = name !== 'shot';
      models[name] = { mesh, line, n: 0, cap };
    }
    placeScenery();
  }).catch(err => console.warn('war models', err.message));

  function put(name, x, y, h, turn, sx = 1, sy = sx, tint = 1) {
    const m = models[name];
    if (!m || m.n >= m.cap) return;
    dummy.position.set(x, h, y); dummy.rotation.set(0, turn, 0); dummy.scale.set(sx, sy, sx); dummy.updateMatrix();
    m.mesh.setMatrixAt(m.n, dummy.matrix);
    m.mesh.instanceColor.setXYZ(m.n++, tint, tint, tint);
  }
  function flush(names) {
    for (const name of names) {
      const m = models[name];
      if (!m) continue;
      m.mesh.count = m.line.count = m.n;
      m.mesh.instanceMatrix.needsUpdate = true; m.mesh.instanceColor.needsUpdate = true;
    }
  }
  const SCENERY = ['tree', 'rock', 'torch', 'fountain_blue', 'fountain_red'];
  function placeScenery() {
    for (const name of SCENERY) if (models[name]) models[name].n = 0;
    for (let gy = -SIZE / 2; gy < SIZE / 2; gy += 3.2) {
      for (let gx = -SIZE / 2; gx < SIZE / 2; gx += 3.2) {
        const x = gx + hash(gx, gy) * 2.4, y = gy + hash(gy, gx) * 2.4;
        if (BASES.some(([bx, by]) => Math.hypot(x - bx, y - by) < 8.5)) continue;
        if ([0, 1, 2].some(l => { const [lx, ly] = lanePoint(l, laneProject(l, x, y)); return Math.hypot(x - lx, y - ly) < 4.2; })) continue;
        if (Math.abs(x - y) < 6) continue;
        const edge = Math.max(Math.abs(x), Math.abs(y)) > HALF;
        if (!edge && hash(x, y) > 0.55) continue;
        put(hash(y, x) < 0.72 ? 'tree' : 'rock', x, y, 0, hash(x * 3, y) * 6, 0.8 + hash(y * 2, x) * 0.5);
      }
    }
    LANES.forEach((_, l) => { for (const d of [14, 28, 42, 56]) { const [x, y] = lanePoint(l, d); put('torch', x + 2.4, y + 2.4, 0, 0); } });
    BASES.forEach(([x, y], team) => put(`fountain_${TEAM_NAME[team]}`, x + (team ? 3.6 : -3.6), y + (team ? -3.6 : 3.6), 0, 0));
    flush(SCENERY);
  }

  /* ---------- captains ---------- */
  let heroes = [], token = 0;
  function setMatch(m, island) {
    const theme = ISLANDS[island].theme;
    ground.material.map?.dispose();
    ground.material.map = paintGround(theme);
    ground.material.needsUpdate = true;
    sea.material.color.setRGB(...theme.pool[1], T.SRGBColorSpace);
    scene.background = new T.Color(theme.sky);
    sun.color.set(theme.light);
    hemi.color.set(theme.hemi[0]); hemi.groundColor.set(theme.hemi[1]);
    for (const h of heroes) scene.remove(h.obj);
    const mine = ++token;
    heroes = m.heroes.map(unit => {
      const entry = { unit, obj: buildCaptain(crewById(unit.crew)), rig: null, swing: 0, mana: unit.ctx.mana };
      scene.add(entry.obj);
      crewModel(unit.crew).then(rig => {
        if (mine !== token) return;
        scene.remove(entry.obj);
        entry.obj = rig.root; entry.rig = rig;
        scene.add(rig.root);
      }).catch(err => console.warn('crew model', unit.crew, err.message));
      return entry;
    });
    numbers.length = 0; bursts.length = 0; waves.length = 0;
    camX = m.player.x; camY = m.player.y;
    for (const w of waveMeshes) w.visible = false;
  }

  /* ---------- little effects ---------- */
  const abilities = createAbilityLayer(scene);
  const partMesh = instanced(new T.BoxGeometry(1, 1, 1), new T.MeshBasicMaterial(), 300);
  partMesh.instanceColor = new T.InstancedBufferAttribute(new Float32Array(900).fill(1), 3);
  const bursts = [], numbers = [], waves = [], tmp = new T.Color();
  function burst(x, y, h, count, color, speed, size, life) {
    for (let i = 0; i < count && bursts.length < 300; i++) {
      const a = Math.random() * 6.28, sp = speed * (0.4 + Math.random());
      bursts.push({ x, y, h, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, vh: 2 + Math.random() * 3, t: life, max: life, size, color });
    }
  }
  const waveMeshes = Array.from({ length: 12 }, () => {
    const mesh = new T.Mesh(new T.RingGeometry(0.86, 1, 48).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ transparent: true, depthWrite: false }));
    mesh.visible = false; mesh.position.y = 0.1;
    scene.add(mesh);
    return mesh;
  });
  let waveIdx = 0;
  function ring(x, y, r, color, dur = 0.45) {
    const mesh = waveMeshes[waveIdx++ % waveMeshes.length];
    mesh.visible = true; mesh.position.x = x; mesh.position.z = y;
    mesh.material.color.set(color);
    mesh.userData = { t: 0, r, dur };
  }

  let viewH = 10, camX = 0, camY = 0, shake = 0, W = 1, H = 1, allowShake = true;
  function resize(w, h) {
    W = w; H = h;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    viewH = Math.max(8.5, 6.2 / camera.aspect);
    camera.updateProjectionMatrix();
  }

  const near = (x, y) => Math.abs(x - camX) < viewH * camera.aspect + 5 && Math.abs(y - camY) < viewH + 6;

  /* consumes the match's events; `sound(name)` is only asked for what is on screen */
  function read(m, sound, showNumbers) {
    for (const f of m.fx) {
      const mine = f.type === FX.hurt ? f.x2 === 1 : false;
      if (!near(f.x, f.y) && f.type !== FX.warn) continue;
      switch (f.type) {
        case FX.hit:
          if (Math.random() < 0.4) burst(f.x, f.y, 0.6, 1, 0xffffff, 2, 0.08, 0.18);
          if (showNumbers && f.x2 === 1 && numbers.length < 40) numbers.push({ x: f.x + (Math.random() - 0.5) * 0.6, y: f.y, v: Math.round(f.a), t: 0 });
          break;
        case FX.hurt: if (mine) { sound('hurt'); burst(f.x, f.y, 0.9, 3, 0xff4040, 3, 0.1, 0.3); } break;
        case FX.pop: burst(f.x, f.y, 0.5, 8, f.x2 ? 0xff7a6a : 0x7ac8ff, 3.5, 0.13, 0.5); sound('pop'); break;
        case FX.slam: ring(f.x, f.y, f.a, 0xffe9b0, 0.6); burst(f.x, f.y, 0.6, f.a > 3 ? 60 : 18, 0xffc070, f.a > 3 ? 9 : 5, 0.22, 0.8); if (f.a > 3) shake = 0.6; sound('slam'); break;
        case FX.warn: ring(f.x, f.y, 7, 0xff3b30, 1); sound('warn'); break;
        case FX.blast: burst(f.x, f.y, 0.4, 12, 0xffa640, 5, 0.15, 0.45); ring(f.x, f.y, f.a, 0xffc070, 0.35); sound('blast'); break;
        case FX.quake: ring(f.x, f.y, f.a, 0x5ad1ff, 0.5); sound('blast'); break;
        case FX.heal: burst(f.x, f.y, 0.7, 10, 0x7dff8a, 1.5, 0.12, 0.7); sound('heal'); break;
        case FX.levelup: ring(f.x, f.y, 2.2, 0xffd84a, 0.6); burst(f.x, f.y, 0.4, 20, 0xffe27a, 2, 0.12, 0.9); sound('levelup'); break;
        case FX.cast: ring(f.x, f.y, 1.6, 0x7fd8ff, 0.3); sound('cast'); break;
        case FX.bolt: burst(f.x, f.y, 0.7, 5, 0xbff6ff, 2.5, 0.1, 0.25); sound('bolt'); break;
        default: break;
      }
    }
    m.fx.length = 0;
  }

  function render(m, dt, time) {
    const me = m.player;
    const focus = me.dead ? BASES[0] : [me.x, me.y];
    camX += (focus[0] - camX) * Math.min(1, dt * 7);
    camY += (focus[1] - camY) * Math.min(1, dt * 7);
    shake = Math.max(0, shake - dt * 2.5);
    const dist = viewH / Math.tan((camera.fov * Math.PI) / 360);
    const amp = allowShake ? shake : 0, sx = (Math.random() - 0.5) * amp, sy = (Math.random() - 0.5) * amp;
    camera.position.set(camX + sx, dist * 0.725, camY + dist * 0.689 + sy);
    camera.lookAt(camX + sx, 0, camY + sy);

    const MOVERS = ['tower_blue', 'tower_red', 'keep_blue', 'keep_red', 'melee_blue', 'melee_red', 'ranged_blue', 'ranged_red', 'ruin', 'shot'];
    for (const name of MOVERS) if (models[name]) models[name].n = 0;
    let sh = 0, rg = 0, rn = 0;
    const shadow = (x, y, r) => {
      if (sh >= 260) return;
      dummy.position.set(x, 0.02, y); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(r); dummy.updateMatrix();
      shadows.setMatrixAt(sh++, dummy.matrix);
    };
    for (const u of m.units) {
      if (u.kind === 'hero') continue;
      const def = UNITS[u.kind], tint = u.flash > 0.05 ? 2.6 : u.stun > 0 ? 0.65 : 1;
      if (def.structure) {
        if (u.dead) { put('ruin', u.x, u.y, 0, u.uid, u.kind === 'keep' ? 2 : 1); continue; }
        put(`${u.kind}_${TEAM_NAME[u.team]}`, u.x, u.y, 0, 0, 1, 1 + (u.flash > 0.08 ? 0.02 : 0), tint > 1 ? 1.7 : 1);
        shadow(u.x, u.y, u.radius * 1.15);
        /* show how far a hostile tower reaches when the player gets close */
        if (u.team !== me.team && rn < 4 && vulnerable(m, u) && Math.hypot(u.x - me.x, u.y - me.y) < u.range + 4) {
          dummy.position.set(u.x, 0.07, u.y); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(u.range); dummy.updateMatrix();
          reach.setMatrixAt(rn++, dummy.matrix);
        }
        continue;
      }
      const walking = u.cd <= 0 && u.stun <= 0;
      const lunge = u.swing > 0 ? Math.sin((u.swing / 0.2) * Math.PI) * 0.18 : 0;
      put(`${u.kind}_${TEAM_NAME[u.team]}`, u.x + Math.sin(u.face) * lunge, u.y + Math.cos(u.face) * lunge,
        walking ? Math.abs(Math.sin(time * 9 + u.uid)) * 0.09 : 0, u.face, 1, 1, tint);
      shadow(u.x, u.y, 0.42);
    }
    for (const s of m.shots) put('shot', s.x, s.y, s.h, time * 8, s.h > 2 ? 1.5 : 0.8, undefined, 1);
    flush(MOVERS);

    abilities.begin();
    for (const entry of heroes) {
      const u = entry.unit, obj = entry.obj;
      obj.visible = !u.dead;
      abilities.add(u.ctx.effects, !u.dead && u.ctx.shield > 0 ? u : null);
      if (u.dead) continue;
      obj.position.set(u.x, 0, u.y);
      obj.scale.setScalar(1.15);
      const d = Math.atan2(Math.sin(u.face - obj.rotation.y), Math.cos(u.face - obj.rotation.y));
      obj.rotation.y += d * Math.min(1, dt * 14);
      if (entry.rig) {
        entry.rig.play(u.moving ? 'run' : 'idle');
        if (u.swing > entry.swing + 0.05 || u.ctx.mana < entry.mana - 5) entry.rig.play('attack', true);
        entry.rig.update(dt);
      }
      entry.swing = u.swing || 0;
      entry.mana = u.ctx.mana;
      shadow(u.x, u.y, 0.55);
      dummy.position.set(u.x, 0.05, u.y); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(u.isPlayer ? 0.85 : 0.7); dummy.updateMatrix();
      rings.setMatrixAt(rg, dummy.matrix);
      tmp.set(u.isPlayer ? '#ffe27a' : TEAM_CSS[u.team]);
      rings.instanceColor.setXYZ(rg++, tmp.r, tmp.g, tmp.b);
    }
    abilities.end(time);
    for (const [mesh, n] of [[shadows, sh], [rings, rg], [reach, rn]]) { mesh.count = n; mesh.instanceMatrix.needsUpdate = true; }
    rings.instanceColor.needsUpdate = true;

    let w = 0;
    for (const p of bursts) {
      p.t -= dt;
      if (p.t <= 0) continue;
      p.vh -= 12 * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.h = Math.max(0.05, p.h + p.vh * dt);
      bursts[w] = p;
      dummy.position.set(p.x, p.h, p.y); dummy.rotation.set(p.t * 6, p.t * 4, 0); dummy.scale.setScalar(p.size * (0.3 + 0.7 * p.t / p.max)); dummy.updateMatrix();
      partMesh.setMatrixAt(w, dummy.matrix);
      tmp.set(p.color);
      partMesh.instanceColor.setXYZ(w++, tmp.r, tmp.g, tmp.b);
    }
    bursts.length = w;
    partMesh.count = w; partMesh.instanceMatrix.needsUpdate = true; partMesh.instanceColor.needsUpdate = true;
    for (const mesh of waveMeshes) {
      if (!mesh.visible) continue;
      const u = mesh.userData;
      u.t += dt;
      const k = u.t / u.dur;
      if (k >= 1) { mesh.visible = false; continue; }
      mesh.scale.setScalar(u.r * (0.2 + 0.8 * Math.sqrt(k)));
      mesh.material.opacity = 1 - k;
    }
    renderer.render(scene, camera);
  }

  /* ---------- overlay ---------- */
  const pv = new T.Vector3();
  function toScreen(x, y, h) {
    pv.set(x, h, y).project(camera);
    return [(pv.x * 0.5 + 0.5) * W, (-pv.y * 0.5 + 0.5) * H];
  }
  function bar(x, y, width, height, k, color) {
    g.fillStyle = 'rgba(15,10,20,0.75)';
    g.fillRect(x - width / 2 - 1, y - 1, width + 2, height + 2);
    g.fillStyle = color;
    g.fillRect(x - width / 2, y, width * Math.max(0, k), height);
  }

  /* `map` is where the minimap goes, in CSS pixels: { x, y, size } */
  function draw(m, dt, map) {
    g.clearRect(0, 0, W, H);
    for (const u of m.units) {
      if (u.dead || !near(u.x, u.y)) continue;
      const structure = !!UNITS[u.kind]?.structure, hero = u.kind === 'hero';
      if (!hero && !structure && u.hp >= u.maxHp) continue;
      const [x, y] = toScreen(u.x, u.y, structure ? (u.kind === 'keep' ? 6 : 5.3) : hero ? 2.35 : 1.35);
      const color = u.isPlayer ? '#69e36b' : TEAM_CSS[u.team];
      bar(x, y, structure ? 70 : hero ? 48 : 24, structure ? 7 : hero ? 6 : 3, u.hp / u.maxHp, structure && !vulnerable(m, u) ? '#8d8a99' : color);
      if (hero) {
        bar(x, y + 8, 48, 2, u.ctx.mana / u.ctx.maxMana, '#6aa8ff');
        g.font = '700 11px system-ui, sans-serif';
        g.textAlign = 'center';
        g.fillStyle = '#fff';
        g.strokeStyle = 'rgba(15,10,20,0.85)';
        g.lineWidth = 3;
        const label = `${u.level} · ${crewById(u.crew).name.split(' ')[0]}`;
        g.strokeText(label, x, y - 4); g.fillText(label, x, y - 4);
      }
    }
    g.textAlign = 'center';
    for (let i = numbers.length - 1; i >= 0; i--) {
      const n = numbers[i];
      n.t += dt;
      if (n.t > 0.7) { numbers.splice(i, 1); continue; }
      const [x, y] = toScreen(n.x, n.y, 1.4 + n.t * 1.6);
      g.globalAlpha = 1 - Math.max(0, n.t - 0.4) / 0.3;
      g.font = `800 ${n.v >= 100 ? 18 : 13}px system-ui, sans-serif`;
      g.lineWidth = 3; g.strokeStyle = '#24121c'; g.fillStyle = n.v >= 100 ? '#ffd84a' : '#fff';
      g.strokeText(n.v, x, y); g.fillText(n.v, x, y);
    }
    g.globalAlpha = 1;
    if (map) minimap(m, map);
  }

  function minimap(m, { x, y, size }) {
    const k = size / (HALF * 2), p = (ux, uy) => [x + (ux + HALF) * k, y + (uy + HALF) * k];
    g.fillStyle = 'rgba(12,28,40,0.78)';
    g.fillRect(x, y, size, size);
    g.strokeStyle = 'rgba(230,205,160,0.55)';
    g.lineWidth = 3;
    for (const lane of LANES) {
      g.beginPath();
      lane.forEach(([lx, ly], i) => { const [a, b] = p(lx, ly); if (i) g.lineTo(a, b); else g.moveTo(a, b); });
      g.stroke();
    }
    for (const u of m.units) {
      if (u.dead) continue;
      const [a, b] = p(u.x, u.y);
      g.fillStyle = u.isPlayer ? '#ffe27a' : TEAM_CSS[u.team];
      if (u.kind === 'tower' || u.kind === 'keep') { const s = u.kind === 'keep' ? 9 : 5; g.fillRect(a - s / 2, b - s / 2, s, s); }
      else { g.beginPath(); g.arc(a, b, u.kind === 'hero' ? 3.6 : 1.3, 0, 7); g.fill(); }
    }
    g.strokeStyle = '#fff';
    g.lineWidth = 1;
    g.strokeRect(x + 0.5, y + 0.5, size - 1, size - 1);
  }

  const clear = () => g.clearRect(0, 0, W, H);

  return { setMatch, resize, read, render, draw, clear, ready, setPixelRatio: r => renderer.setPixelRatio(r), setShake: on => { allowShake = on; } };
}
