/* three.js view of the open world, the films' actors, the 2D overlay and the map.
   Reads the story simulation; only empties `m.fx`. */
import * as T from '../../vendor/three.js';
import { ISLANDS, ENEMIES, ENEMY_TYPES } from '../data/islands.js';
import { crewById } from '../data/crew.js';
import { buildCaptain, vtoon, enemyGeometries } from '../render/models.js';
import { crewModel, geometries, outlineMaterial } from '../render/assets.js';
import { createAbilityLayer } from '../render/effects.js';
import { createWeaponLayer } from '../render/weapons.js';
import { createFxKit } from '../render/fxkit.js';
import { attackOf } from '../moba/sim.js';
import { WORLD, REGIONS, LANDMARKS, CAMPS, NPCS, isOpen, regionAt } from './data.js';
import { objective, pickups, npcsFor, talkTo, nearNpc } from './sim.js';

const MARGIN = 14;
const css = c => `rgb(${c.map(v => Math.round(v * 255)).join(',')})`;
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const DECOR = {
  harbour: { set: 'shoals', list: ['palm_a', 'palm_b', 'rock_a', 'barrel', 'shells', 'starfish'] },
  coast: { set: 'shoals', list: ['palm_a', 'coral_a', 'coral_b', 'rock_b', 'wreck', 'shells'] },
  marsh: { set: 'fogbone', list: ['deadtree', 'grave', 'bones', 'mossrock', 'mossrock'] },
  ember: { set: 'ember', list: ['basalt', 'lavarock', 'vent', 'charred', 'crystal'] },
  frost: { set: 'frostmast', list: ['snowrock', 'icespike', 'mast', 'crate', 'floe'] },
  fortress: { set: 'fortress', list: ['pillar', 'gear', 'cannon', 'banner', 'ironcrate'] },
};
/* the road the story follows */
const ROAD = [[-97, 62], [-80, 52], [-62, 40], [-36, 38], [-14, 58], [8, 44], [36, 50], [62, 52], [84, 22], [84, -2], [76, -14], [60, -28], [36, -24], [8, -22], [-20, -30], [-36, -24], [-60, -40], [-80, -60]];

function paintWorld() {
  const W = WORLD.w + MARGIN * 2, H = WORLD.h + MARGIN * 2, k = 8;
  const c = document.createElement('canvas');
  c.width = W * k; c.height = H * k;
  const g = c.getContext('2d'), X = x => (x + W / 2) * k, Y = y => (y + H / 2) * k;
  g.fillStyle = css(ISLANDS.shoals.theme.pool[1]);
  g.fillRect(0, 0, c.width, c.height);
  REGIONS.forEach((r, n) => {
    const th = ISLANDS[r.theme].theme, [x0, y0, x1, y1] = r.rect;
    g.fillStyle = css(th.edge);
    g.fillRect(X(x0) - 12, Y(y0) - 12, (x1 - x0) * k + 24, (y1 - y0) * k + 24);
    g.fillStyle = css(th.land[0]);
    g.fillRect(X(x0), Y(y0), (x1 - x0) * k, (y1 - y0) * k);
    g.save();
    g.beginPath(); g.rect(X(x0), Y(y0), (x1 - x0) * k, (y1 - y0) * k); g.clip();
    for (let i = 0; i < 700; i++) {
      g.globalAlpha = 0.2 + hash(i, n) * 0.4;
      g.fillStyle = css(th.land[1]);
      g.beginPath();
      g.ellipse(X(x0 + hash(i, n + 1) * (x1 - x0)), Y(y0 + hash(i, n + 2) * (y1 - y0)), 6 + hash(i, n + 3) * 30, 4 + hash(i, n + 4) * 16, hash(i, n + 5) * 3, 0, 7);
      g.fill();
    }
    g.globalAlpha = 1;
    for (let i = 0; i < 7; i++) {
      const px = X(x0 + 6 + hash(n, i + 20) * (x1 - x0 - 12)), py = Y(y0 + 6 + hash(i + 40, n) * (y1 - y0 - 12)), s = (2 + hash(i, n + 9) * 3.5) * k;
      for (const [f, col] of [[1.18, th.edge], [1, th.pool[0]], [0.55, th.pool[1]]]) {
        g.fillStyle = css(col);
        g.beginPath(); g.ellipse(px, py, s * f * 1.4, s * f, hash(i, n) * 3, 0, 7); g.fill();
      }
    }
    g.restore();
  });
  g.lineCap = g.lineJoin = 'round';
  for (const [w, col] of [[4.2, 'rgba(60,40,25,0.35)'], [3.2, 'rgb(188,160,122)']]) {
    g.strokeStyle = col; g.lineWidth = w * k;
    g.beginPath();
    ROAD.forEach(([x, y], i) => (i ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y))));
    g.stroke();
  }
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  return { tex, W, H };
}

/* where decor may stand: away from the road, people, camps and landmarks */
function scatter() {
  const keep = [...NPCS.map(n => [n.x, n.y, 4]), ...LANDMARKS.map(l => [l.x, l.y, 5]), ...CAMPS.map(c => [c.x, c.y, 5])];
  const roadDist = (x, y) => Math.min(...ROAD.slice(1).map(([bx, by], i) => {
    const [ax, ay] = ROAD[i], dx = bx - ax, dy = by - ay, f = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
    return Math.hypot(x - ax - dx * f, y - ay - dy * f);
  }));
  const out = [];
  for (let gy = -WORLD.h / 2 - 8; gy < WORLD.h / 2 + 8; gy += 5) {
    for (let gx = -WORLD.w / 2 - 8; gx < WORLD.w / 2 + 8; gx += 5) {
      const x = gx + hash(gx, gy) * 4, y = gy + hash(gy, gx) * 4;
      const region = regionAt(x, y);
      if (!region || hash(x, y) > 0.62) continue;
      if (roadDist(x, y) < 3.5 || keep.some(([a, b, r]) => Math.hypot(x - a, y - b) < r)) continue;
      const list = DECOR[region.id].list;
      out.push({ x, y, key: `${DECOR[region.id].set}:${list[Math.floor(hash(y * 3, x) * list.length)]}`, s: 0.8 + hash(x * 2, y) * 0.5, turn: hash(x, y * 2) * 6 });
    }
  }
  return out;
}

export function createStoryView(canvas, overlay, quality) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: quality.antialias, powerPreference: 'high-performance' });
  renderer.setPixelRatio(quality.pixelRatio);
  renderer.outputColorSpace = T.SRGBColorSpace;
  const scene = new T.Scene();
  scene.background = new T.Color(0x4fc6d6);
  const camera = new T.PerspectiveCamera(34, 1, 0.5, 600);
  const sun = new T.DirectionalLight(0xfff1d6, 2.2), hemi = new T.HemisphereLight(0xcff6ff, 0xe8c78f, 1.3);
  sun.position.set(-6, 14, 8);
  scene.add(sun, hemi);
  const g = overlay.getContext('2d');
  const dummy = new T.Object3D(), tmp = new T.Color();

  const { tex, W: GW, H: GH } = paintWorld();
  const ground = new T.Mesh(new T.PlaneGeometry(GW, GH).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: tex }));
  const sea = new T.Mesh(new T.PlaneGeometry(900, 900).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: new T.Color().setRGB(...ISLANDS.shoals.theme.pool[1], T.SRGBColorSpace) }));
  sea.position.y = -0.05;
  scene.add(sea, ground);

  const paint = vtoon(), flat = new T.MeshBasicMaterial({ vertexColors: true }), ink = outlineMaterial(0.028);
  const matFor = geo => (geo.groups.length > 1 ? [paint, flat] : geo.userData.paintCount ? paint : flat);
  /* a pool of instances for one geometry, with its outline */
  function pool(geo, cap, material, outline = true) {
    const mesh = new T.InstancedMesh(geo, material || matFor(geo), cap);
    mesh.instanceColor = new T.InstancedBufferAttribute(new Float32Array(cap * 3).fill(1), 3);
    mesh.frustumCulled = false; mesh.count = 0;
    scene.add(mesh);
    let line = null;
    if (outline) {
      line = new T.InstancedMesh(geo, ink, cap);
      line.instanceMatrix = mesh.instanceMatrix;
      line.frustumCulled = false; line.count = 0;
      scene.add(line);
    }
    return { mesh, line, n: 0, cap };
  }
  function put(m, x, h, y, turn = 0, s = 1, tint = 1) {
    if (!m || m.n >= m.cap) return;
    dummy.position.set(x, h, y); dummy.rotation.set(0, turn, 0); dummy.scale.setScalar(s); dummy.updateMatrix();
    m.mesh.setMatrixAt(m.n, dummy.matrix);
    m.mesh.instanceColor.setXYZ(m.n++, tint, tint, tint);
  }
  const reset = list => { for (const m of list) if (m) m.n = 0; };
  const flush = list => {
    for (const m of list) {
      if (!m) continue;
      m.mesh.count = m.n;
      if (m.line) m.line.count = m.n;
      m.mesh.instanceMatrix.needsUpdate = true; m.mesh.instanceColor.needsUpdate = true;
    }
  };

  /* ---------- decor, landmarks, walls ---------- */
  const spots = scatter(), decor = {};
  let decorKey = '';
  for (const set of new Set(Object.values(DECOR).map(d => d.set))) {
    geometries(set).then(geos => {
      for (const [name, geo] of Object.entries(geos)) decor[`${set}:${name}`] = pool(geo, 70);
      decorKey = '';
    }).catch(err => console.warn('decor', set, err.message));
  }
  function placeDecor(x, y, radius) {
    const key = `${Math.round(x / 8)},${Math.round(y / 8)},${Math.round(radius / 8)}`;
    if (key === decorKey) return;
    decorKey = key;
    const all = Object.values(decor);
    reset(all);
    for (const s of spots) if (Math.abs(s.x - x) < radius && Math.abs(s.y - y) < radius * 0.85) put(decor[s.key], s.x, 0, s.y, s.turn, s.s);
    flush(all);
  }

  const foes = {};
  const standIns = enemyGeometries();
  for (const type of ENEMY_TYPES) foes[type] = pool(standIns[type], ENEMIES[type].boss ? 2 : 24, vtoon(), false);
  Promise.all([geometries('enemies'), geometries('bosses')]).then(([a, b]) => {
    for (const [type, geo] of Object.entries({ ...a, ...b })) {
      if (!foes[type]) continue;
      scene.remove(foes[type].mesh);
      foes[type] = pool(geo, ENEMIES[type].boss ? 2 : 24);
    }
  }).catch(err => console.warn('creatures', err.message));

  let story = {}, walls = null, itemPool = null, markerPool = null, wallsFor = 0;
  const statics = [], people = new Map();
  geometries('story').then(geos => {
    story = geos;
    for (const l of LANDMARKS) {
      const geo = geos[l.model];
      if (!geo) continue;
      const mesh = new T.Mesh(geo, matFor(geo)), line = new T.Mesh(geo, ink);
      for (const o of [mesh, line]) { o.position.set(l.x, 0, l.y); o.rotation.y = l.turn || 0; scene.add(o); }
      statics.push(mesh);
    }
    walls = pool(geos.barrier, 420);
    itemPool = pool(geos.item, 24);
    markerPool = pool(geos.marker, 20, null, false);
    wallsFor = 0;
  }).catch(err => console.warn('story models', err.message));

  /* walls stand on every border between an open land and a closed one (or the sea) */
  function buildWalls(chapter) {
    if (!walls || wallsFor === chapter) return;
    wallsFor = chapter;
    walls.n = 0;
    for (const r of REGIONS) {
      if (!isOpen(r, chapter)) continue;
      const [x0, y0, x1, y1] = r.rect;
      const edge = (ax, ay, dx, dy, len, ox, oy) => {
        for (let d = 1; d < len; d += 2) {
          const x = ax + dx * d, y = ay + dy * d, next = regionAt(x + ox, y + oy);
          if (next && !isOpen(next, chapter)) put(walls, x, 0, y, dx ? 0 : Math.PI / 2, 0.9 + hash(x, y) * 0.3);
        }
      };
      edge(x0, y0, 1, 0, x1 - x0, 0, -1);
      edge(x0, y1, 1, 0, x1 - x0, 0, 1);
      edge(x0, y0, 0, 1, y1 - y0, -1, 0);
      edge(x1, y0, 0, 1, y1 - y0, 1, 0);
    }
    flush([walls]);
  }

  /* ---------- people ---------- */
  /* an animated captain or a static townsperson, kept by key */
  function person(key, crew, model) {
    let p = people.get(key);
    if (p) return p;
    p = { obj: null, rig: null, swing: 0, seen: true };
    people.set(key, p);
    if (crew) {
      p.obj = buildCaptain(crewById(crew));
      scene.add(p.obj);
      crewModel(crew).then(rig => {
        if (people.get(key) !== p) return;
        rig.root.position.copy(p.obj.position); rig.root.rotation.copy(p.obj.rotation);
        scene.remove(p.obj);
        p.obj = rig.root; p.rig = rig;
        scene.add(rig.root);
      }).catch(err => console.warn('crew model', crew, err.message));
    } else if (story[model]) {
      p.obj = new T.Group();
      p.obj.add(new T.Mesh(story[model], matFor(story[model])), new T.Mesh(story[model], ink));
      scene.add(p.obj);
    } else people.delete(key);
    return p;
  }
  function sweep() {
    for (const [key, p] of people) {
      if (p.seen) { p.seen = false; continue; }
      if (p.obj) scene.remove(p.obj);
      people.delete(key);
    }
  }
  function stand(p, x, y, face, dt, anim = 'idle') {
    if (!p?.obj) return;
    p.seen = true;
    p.obj.visible = true;
    p.obj.position.set(x, 0, y);
    const d = Math.atan2(Math.sin(face - p.obj.rotation.y), Math.cos(face - p.obj.rotation.y));
    p.obj.rotation.y += d * Math.min(1, dt * 12 || 1);
    p.obj.scale.setScalar(1.15);
    if (p.rig) { p.rig.play(anim); p.rig.update(dt); }
  }

  const instanced = (geo, mat, count) => {
    const mesh = new T.InstancedMesh(geo, mat, count);
    mesh.frustumCulled = false; mesh.count = 0;
    scene.add(mesh);
    return mesh;
  };
  const shadows = instanced(new T.CircleGeometry(1, 18).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: 0x14202c, transparent: true, opacity: 0.28, depthWrite: false }), 80);
  const markFill = instanced(new T.CircleGeometry(1, 40).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: 0xff3b30, transparent: true, opacity: 0.35, depthWrite: false }), 6);
  const markRim = instanced(new T.RingGeometry(0.92, 1, 40).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: 0xff2a20, transparent: true, depthWrite: false }), 6);
  const rain = instanced(new T.BoxGeometry(0.025, 0.9, 0.025), new T.MeshBasicMaterial({ color: 0xcfe8ff, transparent: true, opacity: 0.5 }), 260);
  const abilities = createAbilityLayer(scene), weapons = createWeaponLayer(scene), fx = createFxKit(scene);

  let W = 1, H = 1, viewH = 9, camX = 0, camY = 0, allowShake = true, themeNow = '';
  function resize(w, h) {
    W = w; H = h;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    viewH = Math.max(8, 5.6 / camera.aspect);
    camera.updateProjectionMatrix();
  }
  const near = (x, y) => Math.abs(x - camX) < viewH * camera.aspect + 6 && Math.abs(y - camY) < viewH + 8;

  function setTheme(id) {
    if (id === themeNow) return;
    themeNow = id;
    const th = ISLANDS[id].theme;
    sun.color.set(th.light);
    hemi.color.set(th.hemi[0]); hemi.groundColor.set(th.hemi[1]);
    scene.background.set(th.sky);
  }

  function setStory(m) {
    for (const p of people.values()) if (p.obj) scene.remove(p.obj);
    people.clear();
    fx.clear();
    camX = m.player.x; camY = m.player.y;
    wallsFor = 0; decorKey = ''; themeNow = '';
  }

  /* `film` = { x, y, zoom, cast: [[who, x, y]], rain } overrides the camera and actors */
  function render(m, dt, time, film) {
    const me = m.player;
    if (film) { camX = film.x; camY = film.y; }
    else { camX += (me.x - camX) * Math.min(1, dt * 7); camY += (me.y - camY) * Math.min(1, dt * 7); }
    const zoom = film ? film.zoom : 1;
    const dist = (viewH * zoom) / Math.tan((camera.fov * Math.PI) / 360);
    const amp = allowShake && !film ? fx.shake : 0, sx = (Math.random() - 0.5) * amp, sy = (Math.random() - 0.5) * amp;
    camera.position.set(camX + sx, dist * 0.725, camY + dist * 0.689 + sy);
    camera.lookAt(camX + sx, 0, camY + sy);
    setTheme(regionAt(camX, camY)?.theme || 'shoals');
    placeDecor(camX, camY, Math.min(90, viewH * zoom * Math.max(2, camera.aspect * 1.5) + 8));
    buildWalls(m.progress.chapter);

    let sh = 0;
    const shadow = (x, y, r) => {
      if (sh >= 80) return;
      dummy.position.set(x, 0.02, y); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(r); dummy.updateMatrix();
      shadows.setMatrixAt(sh++, dummy.matrix);
    };

    const creatures = Object.values(foes);
    reset(creatures);
    if (!film) {
      for (const u of m.units) {
        if (u.kind !== 'foe' || u.dead || !near(u.x, u.y)) continue;
        const fly = ENEMIES[u.type].fly || 0, face = Math.atan2(me.x - u.x, me.y - u.y);
        const lunge = u.swing > 0 ? Math.sin((u.swing / 0.2) * Math.PI) * 0.25 : 0;
        put(foes[u.type], u.x + Math.sin(face) * lunge, fly + Math.abs(Math.sin(time * 6 + u.uid)) * 0.08, u.y + Math.cos(face) * lunge, face, 1, u.flash > 0.05 ? 2.8 : u.stun > 0 ? 0.65 : 1);
        shadow(u.x, u.y, u.radius * 1.1);
      }
    }
    flush(creatures);

    abilities.begin();
    if (film) {
      for (const [who, x, y] of film.cast) {
        const tob = who === 'tobias';
        const other = film.cast.find(c => c[0] !== who);
        const face = other ? Math.atan2(other[1] - x, other[2] - y) : 0;
        stand(person(`film:${who}`, tob ? null : who, tob ? 'tobias' : null), x, y, face, dt);
        shadow(x, y, 0.55);
      }
    } else {
      for (const h of m.heroes) {
        const p = person(`hero:${h.crew}`, h.crew);
        abilities.add(h.ctx.effects, !h.dead && h.ctx.shield > 0 ? h : null);
        p.seen = true;
        if (h.dead) { p.obj.visible = false; continue; }
        if (p.rig && (h.swing > p.swing + 0.05 || h.ctx.mana < p.mana - 5)) p.rig.play('attack', true);
        p.swing = h.swing || 0; p.mana = h.ctx.mana;
        stand(p, h.x, h.y, h.face, dt, h.moving ? 'run' : 'idle');
        shadow(h.x, h.y, 0.55);
      }
      for (const n of npcsFor(m.progress)) {
        if (!near(n.x, n.y)) continue;
        const face = Math.hypot(me.x - n.x, me.y - n.y) < 8 ? Math.atan2(me.x - n.x, me.y - n.y) : 0;
        stand(person(`npc:${n.id}`, n.crew, n.model), n.x, n.y, face, dt);
        shadow(n.x, n.y, 0.55);
      }
    }
    abilities.end(time);
    weapons.draw(film ? { swings: [], shots: [], heroes: [] } : m, time, attackOf);
    sweep();

    reset([itemPool, markerPool]);
    if (!film) {
      for (const o of pickups(m.progress)) put(itemPool, o.x, 0.8 + Math.sin(time * 3 + o.i) * 0.15, o.y, time * 2, 1);
      for (const n of npcsFor(m.progress)) {
        const kind = talkTo(m, n).kind;
        if (kind === 'main' || kind === 'ask' || kind === 'thanks') put(markerPool, n.x, 2.1 + Math.sin(time * 4) * 0.12, n.y, time * 2, kind === 'main' ? 1.2 : 0.8);
      }
    }
    flush([itemPool, markerPool]);

    let mk = 0;
    for (const k of film ? [] : m.marks) {
      if (mk >= 6) break;
      for (const [mesh, r] of [[markFill, k.r * Math.min(1, k.t / k.delay)], [markRim, k.r]]) {
        dummy.position.set(k.x, 0.07, k.y); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(r); dummy.updateMatrix();
        mesh.setMatrixAt(mk, dummy.matrix);
      }
      mk++;
    }
    for (const [mesh, n] of [[markFill, mk], [markRim, mk], [shadows, sh]]) { mesh.count = n; mesh.instanceMatrix.needsUpdate = true; }

    const wet = film?.rain ? 260 : 0;
    const span = viewH * zoom * 2.4;
    for (let i = 0; i < wet; i++) {
      const fall = (time * (1.4 + hash(i, 1)) + hash(i, 2)) % 1;
      dummy.position.set(camX + (hash(i, 3) - 0.5) * span, (1 - fall) * 12, camY + (hash(i, 4) - 0.5) * span);
      dummy.rotation.set(0, 0, 0.18); dummy.scale.setScalar(1); dummy.updateMatrix();
      rain.setMatrixAt(i, dummy.matrix);
    }
    rain.count = wet; rain.instanceMatrix.needsUpdate = true;
    fx.update(dt);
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
  function label(text, x, y, color = '#fff') {
    g.font = '700 11px system-ui, sans-serif';
    g.textAlign = 'center';
    g.lineWidth = 3; g.strokeStyle = 'rgba(15,10,20,0.85)'; g.fillStyle = color;
    g.strokeText(text, x, y); g.fillText(text, x, y);
  }

  function draw(m, dt, { map, names }) {
    g.clearRect(0, 0, W, H);
    const me = m.player;
    for (const u of m.units) {
      if (u.dead || u.boss || !near(u.x, u.y)) continue;
      const hero = u.kind === 'hero';
      if (!hero && u.hp >= u.maxHp) continue;
      if (u.isPlayer) continue;
      const [x, y] = toScreen(u.x, u.y, hero ? 2.35 : 1.5);
      bar(x, y, hero ? 42 : 26, hero ? 4 : 3, u.hp / u.maxHp, hero ? '#69e36b' : '#ff5a4f');
    }
    for (const n of npcsFor(m.progress)) {
      if (!near(n.x, n.y)) continue;
      const [x, y] = toScreen(n.x, n.y, 1.75);
      label(names.npc(n), x, y, '#ffe9b0');
    }
    fx.drawNumbers(g, dt, toScreen);

    const o = objective(m);
    if (o) {
      /* an arrow around the captain towards the goal */
      const dx = o.x - me.x, dy = o.y - me.y, d = Math.hypot(dx, dy);
      if (d > 7) {
        const [px, py] = toScreen(me.x, me.y, 0.8), [qx, qy] = toScreen(me.x + (dx / d) * 4, me.y + (dy / d) * 4, 0.8);
        const a = Math.atan2(qy - py, qx - px), r = Math.min(W, H) * 0.22;
        g.save();
        g.translate(px + Math.cos(a) * r, py + Math.sin(a) * r);
        g.rotate(a);
        g.fillStyle = '#ffd23a'; g.strokeStyle = '#24121c'; g.lineWidth = 2;
        g.beginPath(); g.moveTo(16, 0); g.lineTo(-8, -11); g.lineTo(-2, 0); g.lineTo(-8, 11); g.closePath(); g.fill(); g.stroke();
        g.restore();
        label(`${Math.round(d)} m`, px + Math.cos(a) * (r - 24), py + Math.sin(a) * (r - 24));
      }
    }
    if (map) minimap(m, map, o);
  }

  /* shared by the corner minimap and the full map screen */
  function plot(ctx, m, o, box, view, dot) {
    const [vx, vy, vw, vh] = view, k = Math.min(box.w / vw, box.h / vh);
    const X = x => box.x + (x - vx) * k, Y = y => box.y + (y - vy) * k;
    for (const r of REGIONS) {
      const th = ISLANDS[r.theme].theme, [x0, y0, x1, y1] = r.rect, open = isOpen(r, m.progress.chapter);
      ctx.fillStyle = open ? css(th.land[0]) : '#33303f';
      ctx.fillRect(X(x0), Y(y0), (x1 - x0) * k, (y1 - y0) * k);
      ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.lineWidth = 1;
      ctx.strokeRect(X(x0), Y(y0), (x1 - x0) * k, (y1 - y0) * k);
    }
    ctx.strokeStyle = 'rgba(120,90,60,0.8)'; ctx.lineWidth = Math.max(1, 1.6 * k);
    ctx.beginPath();
    ROAD.forEach(([x, y], i) => (i ? ctx.lineTo(X(x), Y(y)) : ctx.moveTo(X(x), Y(y))));
    ctx.stroke();
    const spot = (x, y, color, size) => { ctx.fillStyle = color; ctx.strokeStyle = '#1b1020'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(X(x), Y(y), size, 0, 7); ctx.fill(); ctx.stroke(); };
    for (const u of m.units) if (u.kind === 'foe' && !u.dead) spot(u.x, u.y, '#ff5a4f', u.boss ? dot * 1.8 : dot * 0.6);
    for (const n of npcsFor(m.progress)) {
      const kind = talkTo(m, n).kind;
      if (kind === 'ask' || kind === 'thanks') spot(n.x, n.y, '#7fe9ff', dot);
    }
    for (const p of pickups(m.progress)) spot(p.x, p.y, '#fff2a8', dot * 0.8);
    for (const h of m.heroes) if (!h.dead) spot(h.x, h.y, h.isPlayer ? '#ffffff' : '#69e36b', h.isPlayer ? dot * 1.3 : dot * 0.8);
    if (o) spot(Math.max(vx + 3, Math.min(vx + vw - 3, o.x)), Math.max(vy + 3, Math.min(vy + vh - 3, o.y)), '#ffd23a', dot * 1.5);
    return { X, Y };
  }

  function minimap(m, { x, y, size }, o) {
    g.save();
    g.beginPath(); g.rect(x, y, size, size); g.clip();
    g.fillStyle = '#12304a'; g.fillRect(x, y, size, size);
    plot(g, m, o, { x, y, w: size, h: size }, [m.player.x - 32, m.player.y - 32, 64, 64], 3);
    g.restore();
    g.strokeStyle = '#fff'; g.lineWidth = 1; g.strokeRect(x + 0.5, y + 0.5, size - 1, size - 1);
  }

  /* the whole world on its own canvas */
  function drawMap(el, m, names) {
    const w = el.width, h = el.height, ctx = el.getContext('2d');
    ctx.fillStyle = '#12304a'; ctx.fillRect(0, 0, w, h);
    const { X, Y } = plot(ctx, m, objective(m), { x: 0, y: 0, w, h }, [-WORLD.w / 2, -WORLD.h / 2, WORLD.w, WORLD.h], 5);
    ctx.font = '800 17px system-ui, sans-serif';
    ctx.textAlign = 'center';
    for (const r of REGIONS) {
      const x = X((r.rect[0] + r.rect[2]) / 2), y = Y(r.rect[1] + 12), open = isOpen(r, m.progress.chapter);
      const text = open ? names.region(r.id) : `🔒 ${names.region(r.id)}`;
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(15,10,20,0.85)'; ctx.fillStyle = open ? '#fff' : '#b8b2c8';
      ctx.strokeText(text, x, y); ctx.fillText(text, x, y);
    }
  }

  return {
    setStory, resize, render, draw, drawMap, clear: () => g.clearRect(0, 0, W, H),
    read: (m, sound, showNumbers) => fx.read(m.fx, { near, sound, showNumbers }),
    setPixelRatio: r => renderer.setPixelRatio(r), setShake: on => { allowShake = on; },
  };
}
