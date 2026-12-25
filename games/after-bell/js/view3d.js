/* The three.js layer: toon-shaded Blender models (with procedural stand-ins), the dungeon built from kit pieces,
   a follow camera, and the battle stage. Gameplay lives in dungeon.js / combat.js; this file only draws and animates. */
import * as THREE from '../../_vendor/three.module.js';
import { GLTFLoader } from '../../_vendor/three-addons/GLTFLoader.js';
import * as SkeletonUtils from '../../_vendor/three-addons/SkeletonUtils.js';
import { CELL, toWorld, isFloorAt } from './dungeon.js';
import { DUNGEONS } from './data/dungeons.js';

const loader = new GLTFLoader(), cache = new Map();
const load = (url) => { if (!cache.has(url)) cache.set(url, loader.loadAsync(url).catch(() => null)); return cache.get(url); };
const grad = (() => { const t = new THREE.DataTexture(new Uint8Array([70, 150, 255]), 3, 1, THREE.RedFormat); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; })();
const OUTLINE = new THREE.MeshBasicMaterial({ color: 0x0e1424, side: THREE.BackSide });
OUTLINE.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed += normalize(objectNormal) * 0.028;'); };
const toon = (m, { glow = 0 } = {}) => { const n = new THREE.MeshToonMaterial({ color: m.color || 0xffffff, map: m.map || null, gradientMap: grad, side: m.side, transparent: m.transparent, opacity: m.opacity }); if (m.emissive) { n.emissive = m.emissive.clone(); n.emissiveIntensity = m.emissiveIntensity || 0; } if (glow) n.emissiveIntensity += glow; return n; };
const shared = new Map();
const toonShared = (m) => { if (!shared.has(m.uuid)) shared.set(m.uuid, toon(m)); return shared.get(m.uuid); };
const rad = (d) => d * Math.PI / 180;

/* ---------- procedural stand-ins (used when a .glb is missing) ---------- */
function standIn(color = '#f7b500', enemy = false) {
  const root = new THREE.Group(), hips = new THREE.Group(); hips.name = 'Hips'; hips.position.y = 0.55; root.add(hips);
  const mat = new THREE.MeshToonMaterial({ color, gradientMap: grad }), dark = new THREE.MeshToonMaterial({ color: '#14233f', gradientMap: grad });
  const mk = (geo, m, x, y, z, name) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); if (name) o.name = name; return o; };
  const torso = mk(new THREE.CapsuleGeometry(0.28, 0.35, 4, 10), mat, 0, 0.45, 0, 'Torso');
  const head = mk(new THREE.SphereGeometry(0.34, 14, 10), new THREE.MeshToonMaterial({ color: enemy ? '#f4ead2' : '#e8b88a', gradientMap: grad }), 0, 1.15, 0, 'Head');
  const legL = new THREE.Group(), legR = new THREE.Group(); legL.name = 'LegL'; legR.name = 'LegR'; legL.position.set(-0.14, 0, 0); legR.position.set(0.14, 0, 0);
  legL.add(mk(new THREE.BoxGeometry(0.14, 0.5, 0.14), dark, 0, -0.25, 0)); legR.add(mk(new THREE.BoxGeometry(0.14, 0.5, 0.14), dark, 0, -0.25, 0));
  const armL = new THREE.Group(), armR = new THREE.Group(); armL.name = 'ArmL'; armR.name = 'ArmR'; armL.position.set(-0.38, 0.75, 0); armR.position.set(0.38, 0.75, 0);
  armL.add(mk(new THREE.BoxGeometry(0.12, 0.45, 0.12), mat, 0, -0.2, 0)); armR.add(mk(new THREE.BoxGeometry(0.12, 0.45, 0.12), mat, 0, -0.2, 0));
  hips.add(torso, head, legL, legR, armL, armR);
  return root;
}

/* ---------- actors ---------- */
export async function makeActor(url, { color = '#f7b500', enemy = false, scale = 1, outline = true } = {}) {
  const gltf = url ? await load(url) : null;
  const root = new THREE.Group(), model = gltf ? SkeletonUtils.clone(gltf.scene) : standIn(color, enemy);
  const mats = [];
  model.traverse((o) => {
    if (!o.isMesh) return;
    o.material = toon(o.material); mats.push(o.material); o.frustumCulled = false;
    if (outline && !(o.material.emissiveIntensity > 0.9)) { const hull = new THREE.Mesh(o.geometry, OUTLINE); hull.frustumCulled = false; o.add(hull); }
  });
  root.add(model); root.scale.setScalar(scale);
  const by = {}; model.traverse((o) => { if (o.name) by[o.name] = o; });
  const parts = { hips: by.Hips || by.Body, body: by.Body || by.Hips, head: by.Head || by.Face, face: by.Face, armL: by.ArmL, armR: by.ArmR, legL: by.LegL, legR: by.LegR, torso: by.Torso };
  const rest = {}; for (const [k, o] of Object.entries(parts)) if (o) rest[k] = { p: o.position.clone(), r: o.rotation.clone() };
  const A = { root, parts, rest, mats, ph: Math.random() * 6, mode: 'idle', alertTilt: 0, flashT: 0, enemy,
    /** locomotion: speed 0..1 (walk), crouch lowers the body */
    pose(dt, speed = 0, crouch = false, extra = {}) {
      A.ph += dt * (3 + speed * 8); const s = Math.sin(A.ph), c = Math.cos(A.ph * 0.5);
      const set = (k, rx = 0, rz = 0, y = 0) => { const o = parts[k]; if (!o) return; o.rotation.x = rest[k].r.x + rx; o.rotation.z = rest[k].r.z + rz; o.position.y = rest[k].p.y + y; };
      set('legL', s * 0.8 * speed); set('legR', -s * 0.8 * speed); set('armL', -s * 0.7 * speed + 0.04 * c, 0); set('armR', s * 0.7 * speed - 0.04 * c, 0);
      const bob = Math.abs(s) * 0.07 * speed + c * 0.012 - (crouch ? 0.28 : 0);
      if (parts.hips && parts.hips !== parts.body) { parts.hips.position.y = rest.hips.p.y + bob; parts.hips.rotation.x = (crouch ? 0.35 : 0) + (extra.lean || 0); }
      else if (parts.body) { parts.body.position.y = rest.body.p.y + bob * 0.8 + Math.abs(Math.sin(A.ph * 0.5)) * (enemy ? 0.05 : 0); parts.body.rotation.x = crouch ? 0.3 : 0; }
      if (A.flashT > 0) { A.flashT -= dt; const k = Math.max(0, A.flashT / 0.25); for (const m of A.mats) m.emissive.copy(A.flashColor).multiplyScalar(k); }
    },
    flash(color = '#ffffff', t = 0.25) { A.flashColor = new THREE.Color(color); A.flashT = t; },
    arm(a) { if (parts.armR) parts.armR.rotation.x = rest.armR.r.x + a; },
  };
  A.flashColor = new THREE.Color('#ffffff');
  return A;
}
const modelUrl = (id) => `models/${id}.glb`;
export const charModel = (id) => (id === 'you' || id === 'me') ? 'me' : id;

/* ---------- the view ---------- */
export function createView(canvas) {
  const R = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  const touch = matchMedia('(pointer:coarse)').matches;          // phones: 1.5x is sharp enough and much cheaper than 3x
  R.setPixelRatio(Math.min(window.devicePixelRatio || 1, touch ? 1.5 : 2));
  const V = { R, mode: 'explore', frameFns: new Set(), running: false, t: 0 };
  const mkScene = () => { const s = new THREE.Scene(); const hemi = new THREE.HemisphereLight(0xffffff, 0x44485a, 1.1), sun = new THREE.DirectionalLight(0xffffff, 1.6); sun.position.set(-4, 9, 5); s.add(hemi, sun, sun.target); s.userData = { hemi, sun }; return s; };
  const ex = mkScene(), bt = mkScene();
  const cam = new THREE.PerspectiveCamera(48, 1, 0.1, 120), bcam = new THREE.PerspectiveCamera(40, 1, 0.1, 80);
  V.cam = cam; V.bcam = bcam;
  const lamp = new THREE.PointLight(0xffe2a8, 14, 12, 1.4); lamp.position.set(0, 3.4, 0); ex.add(lamp);

  V.theme = (dg) => {
    const p = DUNGEONS[dg]?.palette || DUNGEONS.gym.palette;
    for (const s of [ex, bt]) { s.background = new THREE.Color(p.fog); s.fog = new THREE.Fog(p.fog, s === ex ? 14 : 14, s === ex ? 34 : 40); s.userData.hemi.color.set(p.light); s.userData.hemi.groundColor.set(p.wall); s.userData.sun.color.set(p.light); }
    lamp.color.set(p.light);
  };
  V.resize = () => {
    const w = innerWidth, hgt = innerHeight; R.setSize(w, hgt, false); cam.aspect = bcam.aspect = w / hgt;
    cam.fov = w / hgt < 0.8 ? 60 : 48; bcam.fov = w / hgt < 0.62 ? 50 : w / hgt < 0.8 ? 56 : 40; cam.updateProjectionMatrix(); bcam.updateProjectionMatrix();
  };
  addEventListener('resize', V.resize); V.resize();

  /* ----- dungeon floor ----- */
  let floor = null, mobActors = new Map(), player = null, chestObjs = new Map(), kitCache = {};
  const markTex = (txt, col) => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.font = '900 108px Arial Black, Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 14; g.strokeStyle = '#0e1424'; g.strokeText(txt, 64, 70); g.fillStyle = col; g.fillText(txt, 64, 70); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
  const TEX = { '!': markTex('!', '#ff4a30'), '?': markTex('?', '#ffd04d') };
  async function kit(dg) {
    const D = DUNGEONS[dg], p = D.palette, key = `${D.kit || dg}:${p.floor}:${p.wall}`;      // the daily run swaps kit and palette every day
    if (kitCache[key]) return kitCache[key];
    const gltf = await load(modelUrl('kit_' + (D.kit || dg))), pieces = {};
    if (gltf) for (const n of ['floor', 'wall', 'pillar', 'door', 'cover_a', 'cover_b', 'cover_c', 'deco_a', 'deco_b', 'deco_c', 'chest', 'safe', 'stairs', 'bossdoor', 'exit']) { const o = gltf.scene.getObjectByName(n); if (o) pieces[n] = o; }
    const box = (w, hh, d, col, y) => { const g = new THREE.Group(), m = new THREE.Mesh(new THREE.BoxGeometry(w, hh, d), new THREE.MeshToonMaterial({ color: col, gradientMap: grad })); m.position.y = y; g.add(m); return g; };
    const fb = { floor: () => box(CELL, 0.2, CELL, p.floor, -0.1), wall: () => box(CELL, 3, 0.5, p.wall, 1.5), pillar: () => box(0.7, 3, 0.7, p.accent, 1.5), cover_a: () => box(1.8, 1, 0.9, p.accent, 0.5), cover_b: () => box(1.8, 1, 0.9, p.accent, 0.5), cover_c: () => box(1.8, 1, 0.9, p.accent, 0.5), deco_a: () => box(0.6, 1.4, 0.6, p.wall, 0.7), deco_b: () => box(0.6, 1.4, 0.6, p.wall, 0.7), deco_c: () => box(0.6, 1.4, 0.6, p.wall, 0.7), chest: () => box(0.7, 0.6, 0.5, '#f2c230', 0.3), safe: () => box(1, 0.2, 1, '#2ea89b', 0.1), stairs: () => box(1.2, 0.6, 1.2, '#f4ead2', 0.3), bossdoor: () => box(2, 3, 0.4, '#c4412b', 1.5), exit: () => box(1, 0.2, 1, '#f7b500', 0.1) };
    for (const n of Object.keys(fb)) if (!pieces[n]) pieces[n] = fb[n]();
    return (kitCache[key] = { pieces, real: !!gltf });
  }
  function inst(piece, mats, parent) {
    piece.updateMatrixWorld(true); const inv = new THREE.Matrix4().copy(piece.matrixWorld).invert();
    piece.traverse((o) => { if (!o.isMesh || !mats.length) return; const local = inv.clone().multiply(o.matrixWorld); const im = new THREE.InstancedMesh(o.geometry, toonShared(o.material), mats.length); mats.forEach((m, i) => im.setMatrixAt(i, m.clone().multiply(local))); im.instanceMatrix.needsUpdate = true; im.frustumCulled = false; parent.add(im); });
  }
  const M = (x, y, z, ry = 0, sy = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rad(ry)), new THREE.Vector3(1, sy, 1));
  V.loadFloor = async (F, E) => {
    V.theme(F.dg); if (floor) ex.remove(floor); floor = new THREE.Group(); ex.add(floor);
    for (const a of mobActors.values()) ex.remove(a.root); mobActors.clear(); chestObjs.clear();
    const K = await kit(F.dg), P = K.pieces, floorM = [], wallM = [], pillM = [], cov = { a: [], b: [], c: [] }, dec = { a: [], b: [], c: [] };
    const corner = new Set();
    for (let y = 0; y < F.h; y++) for (let x = 0; x < F.w; x++) {
      if (!isFloorAt(F, x, y)) continue; const cx = toWorld(x), cz = toWorld(y); floorM.push(M(cx, 0, cz));
      for (const [dx, dz, ry] of [[0, -1, 0], [0, 1, 0], [-1, 0, 90], [1, 0, 90]]) if (!isFloorAt(F, x + dx, y + dz)) {
        wallM.push(M(cx + dx * CELL / 2, 0, cz + dz * CELL / 2, ry, dz > 0 ? 0.28 : 1));       // walls on the camera side are cut down so we can see in
        corner.add(`${x + (dx > 0 || dz > 0 ? 1 : 0)},${y + (dz > 0 || dx > 0 ? 1 : 0)}`);
      }
    }
    for (let y = 0; y <= F.h; y++) for (let x = 0; x <= F.w; x++) { const f = [isFloorAt(F, x - 1, y - 1), isFloorAt(F, x, y - 1), isFloorAt(F, x - 1, y), isFloorAt(F, x, y)], n = f.filter(Boolean).length; if (n > 0 && n < 4) pillM.push(M(x * CELL, 0, y * CELL, 0, y > 0 && !f[0] && !f[1] ? 0.28 : 1)); }
    inst(P.floor, floorM, floor); inst(P.wall, wallM, floor); if (pillM.length) inst(P.pillar, pillM, floor);
    for (const c of F.covers) cov[c.kind].push(M(toWorld(c.x), 0, toWorld(c.y), c.rot));
    for (const c of F.decos) dec[c.kind].push(M(toWorld(c.x) + 0.7, 0, toWorld(c.y) - 0.7, c.rot));
    for (const k of 'abc') { inst(P['cover_' + k], cov[k], floor); inst(P['deco_' + k], dec[k], floor); }
    const place = (name, c, ox = 0, oz = 0, ry = 0) => { const o = SkeletonUtils.clone(P[name]); o.traverse((q) => { if (q.isMesh) q.material = toonShared(q.material); }); o.position.set(toWorld(c[0]) + ox, 0, toWorld(c[1]) + oz); o.rotation.y = rad(ry); floor.add(o); return o; };
    place('safe', F.safe, 1.0, -1.0); if (F.exit) place('exit', F.exit, -1.0, -1.0); if (F.stairs) place('stairs', F.stairs); if (F.bossdoor) place('bossdoor', F.bossdoor, 0, 0.6);
    F.chests.forEach((c, i) => { const o = place('chest', [c.x, c.y]); chestObjs.set(i, o); if (E.openChests.has(i)) V.openChest(i, true); });
    // actors
    if (!player) player = await makeActor(modelUrl('me'), { color: '#f7b500' }); ex.add(player.root); player.root.position.set(E.px, 0, E.pz);
    for (const m of E.mobs) await addMob(m);
    snapCamera(E);
  };
  V.openChest = (i, quiet) => { const o = chestObjs.get(i); if (!o) return; const lid = o.getObjectByName('Lid'); if (lid) { lid.rotation.x = -1.0; lid.position.y += 0.08; } else o.scale.y = 0.6; void quiet; };
  async function addMob(m) {
    const sp = m.e.group[0].sp, id = (await import('./data/echoes.js')).SPECIES[sp]?.model || sp;
    const a = await makeActor(modelUrl('e_' + id), { enemy: true, color: '#e0553a', scale: m.e.elite ? 1.35 : 1 });
    a.root.position.set(m.x, 0, m.z); ex.add(a.root); mobActors.set(m.id, a); a.mob = m;
    const cone = new THREE.Mesh(coneGeo, new THREE.MeshBasicMaterial({ color: 0xffd04d, transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide })); cone.position.y = 0.05; ex.add(cone); a.cone = cone;
    const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX['?'], transparent: true, depthTest: false })); spr.scale.set(0.9, 0.9, 1); spr.position.y = 2.6; spr.visible = false; a.root.add(spr); a.spr = spr;
  }
  const coneGeo = (() => { const g = new THREE.BufferGeometry(), pts = [0, 0, 0], idx = [], n = 14, fov = Math.PI * 0.62, r = 8; for (let i = 0; i <= n; i++) { const a = -fov / 2 + fov * i / n; pts.push(Math.sin(a) * r, 0, Math.cos(a) * r); if (i) idx.push(0, i, i + 1); } g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); g.setIndex(idx); return g; })();
  V.removeMob = (id) => { const a = mobActors.get(id); if (a) { ex.remove(a.root); ex.remove(a.cone); mobActors.delete(id); } };
  function snapCamera(E) { cam.position.set(E.px, 12.5, E.pz + 9.5); cam.lookAt(E.px, 0.5, E.pz); }
  /** per-frame: sync actors with the exploration state and the camera */
  V.syncExplore = (E, dt) => {
    if (!player) return;
    player.root.position.set(E.px, 0, E.pz); let dy = E.face - player.root.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); player.root.rotation.y += dy * Math.min(1, dt * 14);
    player.pose(dt, E.moving ? (E.crouch ? 0.5 : 1) : 0, E.crouch);
    lamp.position.set(E.px, 3.6, E.pz + 0.5);
    for (const a of mobActors.values()) {
      const m = a.mob; if (!E.mobs.includes(m)) { V.removeMob(m.id); continue; }
      a.root.position.set(m.x, 0, m.z); let d = m.dir - a.root.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); a.root.rotation.y += d * Math.min(1, dt * 10);
      const mv = m.state === 'chase' ? 1 : m.stun > 0 || m.wait > 0 ? 0 : 0.5; a.pose(dt, mv, false);
      a.cone.position.set(m.x, 0.06, m.z); a.cone.rotation.y = m.dir; a.cone.visible = m.state !== 'gone' && m.stun <= 0; a.cone.material.color.set(m.state === 'chase' ? 0xff4a30 : m.alert > 0.3 ? 0xffa030 : 0xffd04d); a.cone.material.opacity = m.state === 'chase' ? 0.28 : 0.16 + m.alert * 0.1;
      a.spr.visible = m.alert > 0.15 || m.state === 'chase'; if (a.spr.visible) { a.spr.material.map = m.state === 'chase' ? TEX['!'] : TEX['?']; a.spr.scale.setScalar(0.5 + (m.state === 'chase' ? 0.6 : m.alert * 0.5) + Math.sin(V.t * 12) * 0.03); }
    }
    const tx = E.px, tz = E.pz, k = Math.min(1, dt * 5);
    cam.position.x += (tx - cam.position.x) * k; cam.position.z += (tz + 9.5 - cam.position.z) * k; cam.position.y = 12.5;
    cam.lookAt(cam.position.x, 0.4, cam.position.z - 9.5);
  };

  /* ----- battle stage ----- */
  let stageGroup = null; const actors = new Map();
  V.stageBuild = async ({ allies, foes, dg }) => {
    V.theme(dg); if (stageGroup) bt.remove(stageGroup); stageGroup = new THREE.Group(); bt.add(stageGroup); actors.clear();
    const p = DUNGEONS[dg]?.palette || DUNGEONS.gym.palette;
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(9, 9, 0.3, 40), new THREE.MeshToonMaterial({ color: p.floor, gradientMap: grad })); disc.position.y = -0.15; stageGroup.add(disc);
    const stripe = new THREE.Mesh(new THREE.RingGeometry(3.2, 3.5, 48), new THREE.MeshBasicMaterial({ color: p.accent, side: THREE.DoubleSide })); stripe.rotation.x = -Math.PI / 2; stripe.position.y = 0.02; stageGroup.add(stripe);
    for (let i = 0; i < 9; i++) { const pil = new THREE.Mesh(new THREE.BoxGeometry(0.8, 5 + (i % 3), 0.8), new THREE.MeshToonMaterial({ color: p.wall, gradientMap: grad })); const a = -0.9 + i * 0.225; pil.position.set(Math.sin(a * 2.2) * 10, 2.4, -9 - Math.cos(a) * 2); stageGroup.add(pil); }
    const sx = (n, i, gap) => (i - (n - 1) / 2) * gap;
    const mk = async (c, x, z, ry, enemy) => { const a = await makeActor(enemy ? modelUrl('e_' + c.model) : modelUrl(charModel(c.id)), { enemy, color: enemy ? '#e0553a' : '#f7b500', scale: c.tier === 'boss' ? 1.9 : c.tier === 'elite' ? 1.35 : 1 }); a.root.position.set(x, 0, z); a.root.rotation.y = ry; a.home = a.root.position.clone(); a.homeRy = ry; stageGroup.add(a.root); actors.set(c.id, a); };
    await Promise.all([...allies.map((c, i) => mk(c, sx(allies.length, i, 1.9) + (i % 2 ? 0.4 : -0.4), 2.9 + (i % 2) * 0.5, Math.PI, false)), ...foes.map((c, i) => mk(c, sx(foes.length, i, c.tier === 'boss' ? 3 : 2.4), -2.6 - (i % 2) * 0.7, 0, true))]);
    bcam.position.set(0, 5.2, 10.6); bcam.lookAt(0, 0.6, -0.8);
  };
  V.actor = (id) => actors.get(id);
  V.screenOf = (id, dy = 1.4) => { const a = actors.get(id); if (!a) return { x: innerWidth / 2, y: innerHeight / 2 }; const v = new THREE.Vector3(a.root.position.x, dy * (a.root.scale.y), a.root.position.z).project(bcam); return { x: (v.x * 0.5 + 0.5) * innerWidth, y: (-v.y * 0.5 + 0.5) * innerHeight }; };
  V.tween = (ms, fn) => new Promise((res) => { const t0 = performance.now(); const step = () => { const k = Math.min(1, (performance.now() - t0) / ms); fn(k); if (k < 1) requestAnimationFrame(step); else res(); }; step(); });
  V.camKick = (amt = 0.35) => V.tween(260, (k) => { bcam.position.z = 10.6 - Math.sin(k * Math.PI) * amt * 4; bcam.position.x = Math.sin(k * 30) * amt * (1 - k); });
  V.camLook = (x, z, ms = 500) => { const from = bcam.position.clone(); return V.tween(ms, (k) => { const e = k * k * (3 - 2 * k); bcam.position.set(from.x + (x - from.x) * e, 3.6, from.z + (z - from.z) * e); bcam.lookAt(x * 0.3, 1.1, -1); }); };
  V.camHome = () => V.tween(450, (k) => { const e = k * k * (3 - 2 * k); bcam.position.lerp(new THREE.Vector3(0, 5.2, 10.6), e); bcam.lookAt(0, 0.6, -0.8); });
  V.lunge = async (a, b, ms = 380) => { const A = actors.get(a), Bt = actors.get(b); if (!A || !Bt) return; const from = A.root.position.clone(), to = Bt.root.position.clone().sub(from).setLength(Math.max(0, from.distanceTo(Bt.root.position) - 1.4)).add(from); A.root.rotation.y = Math.atan2(Bt.root.position.x - from.x, Bt.root.position.z - from.z); await V.tween(ms, (k) => { const e = k < 0.5 ? k * 2 : 2 - k * 2; A.root.position.lerpVectors(from, to, e * e); A.arm(-2.2 * Math.sin(k * Math.PI)); }); A.arm(0); A.root.position.copy(from); A.root.rotation.y = A.homeRy; };
  V.cast = async (a, ms = 450) => { const A = actors.get(a); if (!A) return; await V.tween(ms, (k) => { A.root.position.y = Math.sin(k * Math.PI) * 0.5; A.arm(-2.6 * Math.sin(k * Math.PI)); A.root.scale.setScalar((A.root.scale.x) ); }); A.arm(0); A.root.position.y = 0; };
  V.hit = async (id, color = '#ffffff', ms = 320) => { const A = actors.get(id); if (!A) return; A.flash(color, 0.3); const x0 = A.root.position.x; await V.tween(ms, (k) => { A.root.position.x = x0 + Math.sin(k * 40) * 0.18 * (1 - k); }); A.root.position.x = x0; };
  V.topple = (id, on = true) => { const A = actors.get(id); if (!A) return; const z0 = A.root.rotation.z, z1 = on ? (id.startsWith('e') ? -1.35 : 1.35) : 0; return V.tween(260, (k) => { A.root.rotation.z = z0 + (z1 - z0) * k; A.root.position.y = on ? 0.35 * k : 0; }); };
  V.vanish = async (id, up = false) => { const A = actors.get(id); if (!A) return; await V.tween(500, (k) => { A.root.scale.setScalar(Math.max(0.001, (1 - k)) * (A.root.userData.s || 1)); A.root.position.y = up ? k * 3 : 0; A.root.rotation.y += 0.3; }); A.root.visible = false; };
  V.revive = (id) => { const A = actors.get(id); if (!A) return; A.root.visible = true; A.root.scale.setScalar(1); A.root.rotation.set(0, A.homeRy, 0); A.root.position.copy(A.home); };
  V.setLoop = (fn) => { V.frameFns.clear(); if (fn) V.frameFns.add(fn); };

  /* ----- main loop ----- */
  let last = 0;
  const tick = (now) => {
    if (!V.running) return; requestAnimationFrame(tick);
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now; V.t += dt;
    for (const f of V.frameFns) f(dt);
    if (V.mode === 'battle') { for (const a of actors.values()) { a.pose(dt, 0, false); if (!a.root.userData.s) a.root.userData.s = a.root.scale.x; } R.render(bt, bcam); } else R.render(ex, cam);
  };
  V.start = (mode) => { V.mode = mode; document.body.classList.add('in3d'); V.resize(); if (!V.running) { V.running = true; last = performance.now(); requestAnimationFrame(tick); } };
  V.stop = () => { V.running = false; document.body.classList.remove('in3d'); };
  return V;
}
