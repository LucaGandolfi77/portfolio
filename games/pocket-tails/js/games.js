/* Pocket Tails: mini-game views. The rules live in minigames.js (pure, tested); this file draws them and feeds touch input in.
   startGame(id, ctx) returns { update(dt), pointer(type, e), quit(), dispose() }. main.js owns the HUD frame; games set title/score/message. */
import { THREE, toon, damp, dampAngle, disposePet } from './gfx.js';
import { Actor } from './actor.js';
import { createModel } from './models.js';
import { BREEDS } from './data.js';
import { isNight } from './weather.js';
import * as MG from './minigames.js';

const V3 = THREE.Vector3;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const $ = (s) => document.querySelector(s);
let seedCounter = (Date.now() & 0xffff) + 1;

/* ------------------------------------------------------------------------------------------------------------------------------- */
/* shared plumbing: stage (outdoor scenery), HUD text, camera, pet driving, pointer helpers                                         */
function base(c, id, { room = false, fov = 50 } = {}) {
  const { G, THREE: T, camera, scene, actor: a } = c;
  const stage = new THREE.Group(); stage.name = 'stage'; scene.add(stage);
  c.room.group.visible = room;
  const saved = { fov: camera.fov, bounds: a.bounds, autonomy: a.autonomy, held: a.held };
  for (const x of G.actors) if (x !== a) x.group.visible = false;
  a.group.visible = true; a.autonomy = false; a.held = false; a.faceTo = null; a.look = null; a.bubble = null;
  a.bounds = { x0: -60, x1: 60, z0: -220, z1: 60 }; a.nameTag.style.display = 'none'; a.thought.style.display = 'none';
  camera.fov = fov; camera.updateProjectionMatrix();
  const hud = { title: $('#game-title'), score: $('#game-score'), mid: $('#game-mid'), how: $('#game-how') };
  hud.how.textContent = c.t('game.how.' + id); hud.how.classList.remove('faded'); hud.title.textContent = c.t('game.' + id); hud.score.textContent = '0';
  const sty = (c.LIFE && c.LIFE.SEASON_STYLE[c.season || 'spring']) || { grass: '#a8e6a8', tree: 'tree', fall: null };
  const style = { ...sty, ids: [sty.tree, sty.tree, sty.tree, 'bush', 'bush', sty.fall === 'snow' ? 'bush' : 'flower', sty.fall === 'snow' ? 'bush' : 'flower', 'bench'] };
  const st = { id, a, stage, hud, midT: 0, shown: '', t: 0, finished: false, saved, c, camera, canvas: c.canvas, style, fallT: 0 };
  st.say = (txt, secs = 0.9) => { hud.mid.textContent = txt; st.midT = secs; };
  st.setScore = (n) => { if (hud.score.textContent !== String(n)) { hud.score.textContent = String(n); hud.score.classList.remove('bump'); void hud.score.offsetWidth; hud.score.classList.add('bump'); } };
  st.setTitle = (s) => { if (s !== st.shown) { st.shown = s; hud.title.textContent = s; } };
  st.tick = (dt) => {
    st.t += dt; if (st.t > 7) hud.how.classList.add('faded'); if (st.midT > 0) { st.midT -= dt; if (st.midT <= 0) hud.mid.textContent = ''; }
    if (style.fall && c.particles && id !== 'laser' && id !== 'hide' && id !== 'concert') {          // autumn leaves and winter snow drift through the park
      st.fallT -= dt; if (st.fallT <= 0) { st.fallT = 0.09; const cp = camera.position, snow = style.fall === 'snow';
        c.particles.emit(snow ? c.PT.foam : c.PT.leaf, cp.x + (Math.random() - 0.5) * 11, cp.y + 3.5, cp.z - 1 - Math.random() * 13, (Math.random() - 0.5) * 0.5, snow ? -0.7 : -0.5, 0, snow ? 0xffffff : [0xf0883e, 0xe0572f, 0xffc24a][Math.floor(Math.random() * 3)], snow ? 0.09 : 0.14, 5, 0, 0, 0); }
    }
  };
  st.dispose = () => {
    scene.remove(stage); stage.traverse((o) => { if (o.geometry && !o.userData.shared) o.geometry.dispose(); });
    c.room.group.visible = true; camera.fov = saved.fov; camera.updateProjectionMatrix();
    a.bounds = saved.bounds; a.autonomy = saved.autonomy; a.held = false; hud.mid.textContent = ''; hud.score.classList.remove('bump'); hud.how.classList.remove('faded');
    if (st.friends) for (const f of st.friends) { f.dispose && f.dispose(); }
  };
  st.finish = (score, extra) => { if (st.finished) return; st.finished = true; hud.how.classList.add('faded'); hud.mid.textContent = ''; c.AUDIO.setMusicMood('day'); c.finish({ id, score: Math.max(0, Math.round(score)), actor: a, extra }); };
  return st;
}
const _rc = new THREE.Raycaster(), _pl = new THREE.Plane(new V3(0, 1, 0), 0), _hit = new V3(), _nd = new THREE.Vector2();
function floorPoint(st, e, y = 0) {
  const r = st.canvas.getBoundingClientRect(); _nd.set(((e.clientX - r.left) / r.width) * 2 - 1, -(((e.clientY - r.top) / r.height) * 2 - 1));
  _rc.setFromCamera(_nd, st.camera); _pl.constant = -y;
  return _rc.ray.intersectPlane(_pl, _hit) ? { x: _hit.x, z: _hit.z } : null;
}
function screenOf(st, v) { const p = v.clone().project(st.camera), r = st.canvas.getBoundingClientRect(); return { x: (p.x * 0.5 + 0.5) * r.width + r.left, y: (-p.y * 0.5 + 0.5) * r.height + r.top, behind: p.z > 1 }; }

/** Drive the pet from game state: position, heading (smoothed), clip. */
function drive(st, dt, x, z, headingTo, clip, speedScale = 1) {
  const a = st.a; a.mode = 'hold'; a.x = x; a.z = z;
  if (headingTo !== null) a.heading = dampAngle(a.heading, headingTo, 10, dt);
  if (clip && a.model.cur !== clip) { a.model.play(clip, { fade: 0.15 }); a.clip = clip; }
  a.model.speed = speedScale;
  a.update(dt, {}); a.mode = 'hold';
}
const restartClip = (st, clip) => { st.a.model.play(clip, { fade: 0.1, restart: true }); st.a.clip = clip; };

/* ---- scenery ------------------------------------------------------------------------------------------------------------------ */
const bright = (col) => { const m = toon(col); m.emissive = new THREE.Color(col).multiplyScalar(0.38); return m; };
function makeGround(st, { zMin, zMax, width = 40, path = 0, grass = st.style.grass, night = false }) {
  const len = zMax - zMin, cz = (zMin + zMax) / 2;
  const g = new THREE.Mesh(new THREE.PlaneGeometry(width, len), bright(night ? '#6fa0b0' : grass)); g.rotation.x = -Math.PI / 2; g.position.set(0, -0.002, cz); st.stage.add(g);
  if (path) { const p = new THREE.Mesh(new THREE.PlaneGeometry(path, len), bright(night ? '#9d96b8' : '#f6e2bc')); p.rotation.x = -Math.PI / 2; p.position.set(0, 0.002, cz); st.stage.add(p); }
  return g;
}
function scatter(st, c, { zMin, zMax, xMin = 2.6, xMax = 7, density = 0.55, seed = 7, ids = st.style.ids }) {
  let r = seed >>> 0; const rnd = () => { r = (Math.imul(r, 1664525) + 1013904223) >>> 0; return r / 4294967296; };
  for (let z = zMin; z < zMax; z += 2.2) for (const side of [-1, 1]) {
    if (rnd() > density) continue;
    const id = ids[Math.floor(rnd() * ids.length)], p = c.makeProp(id), x = side * (xMin + rnd() * (xMax - xMin)), s = id.startsWith('tree') ? 1.3 + rnd() * 0.8 : 0.9 + rnd() * 0.6;
    p.position.set(x, 0, z + rnd() * 1.6); p.scale.setScalar(s); p.rotation.y = rnd() * 6.28; if (id === 'bench') p.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2; st.stage.add(p);
  }
}
function clouds(st, c, zc) {
  for (let i = 0; i < 6; i++) { const p = c.makeProp('cloud'); p.position.set(-14 + i * 5.5, 7 + (i % 3) * 1.2, zc - 6 - (i % 2) * 5); p.scale.setScalar(2.4 + (i % 3) * 0.6); st.stage.add(p); st.cloudNodes = st.cloudNodes || []; st.cloudNodes.push(p); }
}
function driftClouds(st, dt) { if (st.cloudNodes) for (const p of st.cloudNodes) { p.position.x += dt * 0.25; if (p.position.x > 16) p.position.x = -16; } }

/** A stranger pet for walks: a random breed, standing and waving. Returns { root, play, update, dispose }. */
function makeFriend(seed) {
  const species = seed % 2 ? 'cat' : 'dog', list = BREEDS[species], b = list[seed % list.length], m = createModel(species);
  m.setLook({ coat: { base: b.coat.base, patch: b.coat.patch, cream: b.coat.cream }, pattern: b.pattern, morph: b.morph, size: b.size * 1.4 });
  const root = new THREE.Group(); root.add(m.root); m.play('sitidle'); root.rotation.y = 0.5;
  return { species, model: m, root, dispose() { disposePet(root); }, update(dt) { m.update(dt); } };
}

/* ------------------------------------------------------------------------------------------------------------------------------- */
/* Frisbee                                                                                                                         */
function frisbee(c) {
  const st = base(c, 'frisbee', { fov: 52 }), a = st.a, night = isNight(c.hour);
  makeGround(st, { zMin: -14, zMax: 8, width: 30, path: 0, night });
  scatter(st, c, { zMin: -13, zMax: 3, xMin: 2.2, xMax: 7, density: 0.9, seed: 11 }); scatter(st, c, { zMin: -10, zMax: 2, xMin: 0.6, xMax: 2.0, density: 0.35, seed: 5, ids: st.style.fall === 'snow' ? ['bush'] : ['flower', 'flower', 'flower', 'bush'] }); clouds(st, c, -8);
  const fence = []; for (let x = -3.6; x <= 3.6; x += 1.2) { const f = c.makeProp('fence'); f.position.set(x, 0, -10.2); st.stage.add(f); fence.push(f); }
  const g = MG.frisbeeNew(), disc = c.makeProp('frisbee'); disc.scale.setScalar(1.6); disc.visible = false; st.stage.add(disc);
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.18, 14), new THREE.MeshBasicMaterial({ color: 0x3a6a4a, transparent: true, opacity: 0.35 })); shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.01; shadow.visible = false; st.stage.add(shadow);
  a.x = 0; a.z = 0; a.heading = Math.PI; a.model.play('sitidle');
  let down = null, lastMsg = '', jumpT = 0, finishT = 0, intro = 1.1; st.say(c.t('game.go'), 1.0);
  const cam = new V3(0, 2.7, 6.2), look = new V3(0, 0.6, -4.5);
  camera(st, cam, look, 1);
  function camera(s, p, l, k) { s.camera.position.lerp(p, k); s.camera.lookAt(l); }
  const prev = { x: 0, z: 0 };
  return {
    update(dt) {
      st.tick(dt); driftClouds(st, dt);
      if (intro > 0) intro -= dt; else MG.frisbeeStep(g, dt);
      const d = g.disc, dog = g.dog;
      const dx = dog.x - prev.x, dz = dog.z - prev.z, mv = Math.hypot(dx, dz) / Math.max(dt, 1e-3); prev.x = dog.x; prev.z = dog.z;
      let clip = 'sitidle', heading = Math.PI, spd = 1;
      if (g.phase === 'flying' || g.phase === 'chase') { clip = mv > 0.4 ? 'run' : 'idle'; heading = mv > 0.4 ? Actor.headingTo(dx, dz) : null; spd = 0.8 + clamp(mv / 6, 0, 0.6); if (d && d.y > 0.35 && Math.hypot(d.x - dog.x, d.z - dog.z) < 1.4) { clip = 'jump'; } }
      else if (g.phase === 'return') { clip = mv > 0.3 ? 'walk' : 'idle'; heading = mv > 0.3 ? Actor.headingTo(dx, dz) : null; spd = 1.5; }
      else if (g.phase === 'ready') { clip = 'sitidle'; heading = Math.PI; }
      if (clip === 'jump' && a.model.cur !== 'jump') { restartClip(st, 'jump'); c.AUDIO.sfx.whoosh(); }
      drive(st, dt, dog.x, dog.z, heading, clip === 'jump' ? null : clip, spd);
      if (d) { disc.visible = true; disc.position.set(d.x, d.y, d.z); disc.rotation.y += dt * 14; disc.rotation.z = Math.sin(st.t * 3) * 0.2; shadow.visible = !dog.carry; shadow.position.set(d.x, 0.01, d.z); const s = clamp(1.2 - d.y * 0.25, 0.4, 1.2); shadow.scale.setScalar(s); }
      else { disc.visible = false; shadow.visible = false; }
      if (g.msg !== lastMsg) {
        lastMsg = g.msg;
        if (g.msg === 'air' || g.msg === 'catch') { st.say(`${g.msg === 'air' ? c.t('game.air') : c.t('game.catch')} +${g.lastPts}`, 1.1); c.AUDIO.sfx[g.msg === 'air' ? 'good' : 'coin'](); c.emitAt(c.PT.star, new V3(dog.x, 1.0, dog.z), g.msg === 'air' ? 10 : 5, 0xffe27a, 0.18, 1.0, 1.0); a.excite = 1; if (g.msg === 'air') c.AUDIO.sfx.bark(1); }
        else if (g.msg === 'miss') { st.say(c.t('game.miss'), 0.9); c.AUDIO.sfx.oops(); }
      }
      st.setScore(g.score); st.setTitle(`${c.t('game.frisbee')} · ${c.t('game.throws')} ${Math.min(g.throws, MG.FRISBEE.throws)}/${MG.FRISBEE.throws}`);
      const fz = Math.min(0, dog.z); st.camera.position.lerp(cam.set(clamp(dog.x * 0.25, -0.8, 0.8), 2.7 + fz * 0.06, 6.2 + fz * 0.3), 1 - Math.exp(-3 * dt)); st.camera.lookAt(look.set(clamp(dog.x * 0.3, -1, 1), 0.6, -4.5 + fz * 0.45));
      if (g.done) { finishT += dt; if (finishT > 1.4) st.finish(g.score); }
    },
    pointer(type, e) {
      if (type === 'down') down = { x: e.clientX, y: e.clientY, t: performance.now(), pts: [{ x: e.clientX, y: e.clientY }] };
      else if (type === 'move' && down) down.pts.push({ x: e.clientX, y: e.clientY });
      else if (type === 'up' && down) {
        const dxp = e.clientX - down.x, dyp = e.clientY - down.y, len = Math.hypot(dxp, dyp), H = st.canvas.getBoundingClientRect().height;
        if (len > 36 && dyp < -20) {
          const mid = down.pts[Math.floor(down.pts.length / 2)] || down.pts[0], bend = ((mid.x - down.x) - dxp / 2) / Math.max(len, 1);
          if (MG.frisbeeThrow(g, clamp(len / (H * 0.4), 0, 1), clamp(Math.atan2(dxp, -dyp), -0.5, 0.5), clamp(-bend * 2.5, -1, 1))) { c.AUDIO.sfx.whoosh(); restartClip(st, 'idle'); }
        }
        down = null;
      }
    },
    quit() { st.finish(g.score); }, dispose: st.dispose,
  };
}

/* ------------------------------------------------------------------------------------------------------------------------------- */
/* Laser dot chase (in the room)                                                                                                   */
function laser(c) {
  const st = base(c, 'laser', { room: true, fov: c.camera.fov }), a = st.a;
  c.camTarget.set(0, 0.45, -0.35); c.placeCamera();
  const g = MG.laserNew(), F = { x: 0.8, z0: -1.5, z1: 1.0 };
  const dot = new THREE.Mesh(new THREE.CircleGeometry(0.07, 18), new THREE.MeshBasicMaterial({ color: 0xff2d4a })); dot.rotation.x = -Math.PI / 2; dot.position.y = 0.03; st.stage.add(dot);
  const glow = new THREE.Mesh(new THREE.CircleGeometry(0.16, 18), new THREE.MeshBasicMaterial({ color: 0xff8a9a, transparent: true, opacity: 0.45, depthWrite: false })); glow.rotation.x = -Math.PI / 2; glow.position.y = 0.025; st.stage.add(glow);
  g.cat.x = a.x = clamp(a.x, -F.x, F.x); g.cat.z = a.z = clamp(a.z, F.z0, F.z1); g.dot.x = 0; g.dot.z = 0.3;
  let lastMsg = '', held = false, last = { x: g.cat.x, z: g.cat.z }, finishT = 0, tail = 0; st.say(c.t('game.go'), 1.0);
  const setDot = (e) => { const p = floorPoint(st, e, 0); if (p) MG.laserSetDot(g, clamp(p.x, -F.x, F.x), clamp(p.z, F.z0, F.z1)); };
  return {
    update(dt) {
      st.tick(dt); MG.laserStep(g, dt);
      const cat = g.cat; cat.x = clamp(cat.x, -F.x, F.x); cat.z = clamp(cat.z, F.z0, F.z1);
      const dx = cat.x - last.x, dz = cat.z - last.z, mv = Math.hypot(dx, dz) / Math.max(dt, 1e-3); last = { x: cat.x, z: cat.z };
      const clip = cat.state === 'pounce' ? 'pounce' : mv > 2.4 ? 'run' : mv > 0.25 ? 'walk' : 'idle';
      if (clip === 'pounce' && a.model.cur !== 'pounce') restartClip(st, 'pounce');
      const toDot = Actor.headingTo(g.dot.x - cat.x, g.dot.z - cat.z);
      drive(st, dt, cat.x, cat.z, cat.state === 'pounce' || mv < 0.3 ? toDot : Actor.headingTo(dx, dz), clip === 'pounce' ? null : clip, clip === 'run' ? 0.9 : 1.1);
      dot.position.set(g.dot.x, 0.03, g.dot.z); glow.position.set(g.dot.x, 0.025, g.dot.z); glow.scale.setScalar(1 + 0.15 * Math.sin(st.t * 12));
      if (g.msg !== lastMsg) {
        lastMsg = g.msg;
        if (g.msg === 'got') { st.say(c.t('game.got') + (g.combo > 1 ? ` x${g.combo}` : ''), 0.9); c.AUDIO.sfx.coin(); c.emitAt(c.PT.star, new V3(cat.x, 0.4, cat.z), 8, 0xffe27a, 0.16, 0.8, 1); a.excite = 1; c.AUDIO.sfx.mew(1); }
        else if (g.msg === 'oops') { st.say(c.t('game.miss'), 0.7); }
      }
      st.setScore(g.score); st.setTitle(`${c.t('game.laser')} · ⏱ ${Math.ceil(g.time)}`);
      if (g.done) { finishT += dt; if (finishT > 0.8) st.finish(g.score); }
    },
    pointer(type, e) { if (type === 'down') { held = true; setDot(e); } else if (type === 'move' && held) setDot(e); else if (type === 'up') held = false; },
    quit() { st.finish(g.score); }, dispose: st.dispose,
  };
}

/* ------------------------------------------------------------------------------------------------------------------------------- */
/* Track runner: agility course and park walk                                                                                      */
function track(c, kind) {
  const st = base(c, kind, { fov: 56 }), a = st.a, night = isNight(c.hour), walk = kind === 'walk';
  const seed = (seedCounter += 7919); const g = MG.trackNew(kind, seed), L = MG.TRACK.length;
  makeGround(st, { zMin: -L - 20, zMax: 12, width: 40, path: 4.4, night });
  scatter(st, c, { zMin: -L - 10, zMax: 8, xMin: 3.4, xMax: 8.5, density: walk ? 0.75 : 0.5, seed });
  if (walk) { for (let z = -4; z > -L; z -= 9) for (const s of [-1, 1]) { const f = c.makeProp('fence'); f.position.set(s * 2.45, 0, z); f.rotation.y = Math.PI / 2; st.stage.add(f); } }
  clouds(st, c, -30);
  // finish arch
  const arch = new THREE.Group(); for (const s of [-1, 1]) { const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 2.2, 8), toon('#ff8fa0')); pole.position.set(s * 1.9, 1.1, 0); arch.add(pole); }
  const bar = new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.3, 0.1), toon('#fff1f4')); bar.position.y = 2.25; arch.add(bar); arch.position.z = -L; st.stage.add(arch);
  const nodes = new Map(); st.friends = [];
  for (const it of g.items) {
    let n;
    const x = it.lane === 99 ? 0 : MG.TRACK.lanes[it.lane];
    if (it.type === 'coin') { n = c.makeProp('coin'); n.scale.setScalar(1.5); }
    else if (it.type === 'bone') { n = c.makeProp('bone_item'); n.scale.setScalar(1.5); }
    else if (it.type === 'hurdle') { n = c.makeProp('hurdle'); n.scale.setScalar(1.15); }
    else if (it.type === 'tunnel') { n = c.makeProp('tunnel'); n.scale.set(1, 1, 1); n.scale.x = 3.4; }
    else if (it.type === 'pole') { n = c.makeProp('pole'); n.scale.setScalar(1.4); }
    else if (it.type === 'puddle') { n = c.makeProp('puddle'); n.scale.setScalar(1.6); }
    else if (it.type === 'friend') { const f = makeFriend(it.id + 1); st.friends.push(f); n = f.root; n.userData.friend = f; }
    if (!n) continue;
    n.position.set(x + (it.type === 'friend' ? (it.lane === 2 ? 0.2 : -0.2) : 0), 0, -it.z); st.stage.add(n); nodes.set(it, n);
  }
  a.x = 0; a.z = 0; a.heading = 0; a.model.play('run'); a.clip = 'run';
  const cam = new V3(), look = new V3(); let lastMsg = '', down = null, finishT = 0, jumpClip = 0, intro = 1.0, lastHits = 0, lastCoinScore = 0, friendTap = null;
  st.say(c.t('game.go'), 1.0);
  const frame = (dt, snap = false) => {
    const k = snap ? 1 : 1 - Math.exp(-6 * dt);
    cam.set(g.laneX * 0.45, 2.15, -g.z + 4.2); look.set(g.laneX * 0.45, 0.55, -g.z - 4.2);
    st.camera.position.lerp(cam, k); st.camera.lookAt(look);
  };
  frame(0, true);
  const handleMsg = () => {
    if (g.msg === lastMsg && g.hits === lastHits) return; const m = g.msg; lastMsg = m;
    if (g.hits !== lastHits) { lastHits = g.hits; st.say(c.t('game.stumble'), 0.8); c.AUDIO.sfx.oops(); restartClip(st, 'shake'); a.model.speed = 1.4; jumpClip = 0.5; return; }
    if (m === 'clean') { st.say(c.t('game.clean'), 0.7); c.AUDIO.sfx.good(); c.emitAt(c.PT.star, new V3(a.x, 0.9, a.z), 6, 0xffe27a, 0.16, 0.8, 0.9); }
    else if (m === 'weave') { c.AUDIO.sfx.tap(); }
    else if (m === 'friend') { st.say(c.t('game.friend'), 1.1); c.AUDIO.sfx.good(); }
    else if (m === 'splash') { c.AUDIO.sfx.splash(); c.emitAt(c.PT.drop, new V3(a.x, 0.15, a.z), 8, 0x8cc4ff, 0.12, 0.8, 0.8); }
    else if (m === 'finish') { st.say(c.t('game.finish'), 1.2); c.AUDIO.sfx.good(); }
  };
  return {
    update(dt) {
      st.tick(dt); driftClouds(st, dt);
      if (intro > 0) { intro -= dt; } else MG.trackStep(g, dt);
      for (const [it, n] of nodes) {
        if (it.type === 'coin' || it.type === 'bone') { n.rotation.y += dt * 3; if (it.done && n.visible) { n.visible = false; if (g.msg === 'coin' && Math.abs(n.position.z + g.z) < 1.2) { c.AUDIO.sfx.coin(); c.emitAt(c.PT.spark, new V3(n.position.x, 0.4, n.position.z), 4, 0xfff0a0, 0.12, 0.6, 0.6); } } }
        else if (it.type === 'friend') { n.userData.friend.update(dt); const near = it.z > g.z - 0.5 && it.z < g.z + 5 && !it.greeted; if (near && !n.userData.hint) { n.userData.hint = true; } if (it.greeted && !n.userData.greeted) { n.userData.greeted = true; n.userData.friend.model.play('happy'); c.emitAt(c.PT.heart, new V3(n.position.x, 0.9, n.position.z), 7, 0xff7a9a, 0.2, 0.8, 1.4); (n.userData.friend.species === 'dog' ? c.AUDIO.sfx.yip : c.AUDIO.sfx.mew)(1.1); } }
      }
      handleMsg();
      const airborne = g.jump > 0, crawling = g.crawl > 0;
      jumpClip = Math.max(0, jumpClip - dt);
      if (airborne && a.model.cur !== 'jump') restartClip(st, 'jump');
      const clip = jumpClip > 0 ? a.model.cur : airborne ? 'jump' : crawling ? 'bow' : 'run';
      const lanePush = (MG.TRACK.lanes[g.lane] - g.laneX);
      drive(st, dt, g.laneX, -g.z, clamp(-lanePush * 0.5, -0.5, 0.5), clip, 0.7 + g.speed * 0.12);
      a.model.root.position.y = airborne ? Math.sin(clamp(g.jump / 0.62, 0, 1) * Math.PI) * 0.45 : 0;
      frame(dt);
      st.setScore(g.score);
      st.setTitle(walk ? `${c.t('game.walk')} · ${Math.min(100, Math.round((g.z / L) * 100))}%` : `${c.t('game.agility')} · ${'❤️'.repeat(Math.max(0, 3 - g.hits))}${'🤍'.repeat(Math.min(3, g.hits))}`);
      if (g.done) { finishT += dt; if (finishT > 1.2) st.finish(g.score); }
    },
    pointer(type, e) {
      if (type === 'down') down = { x: e.clientX, y: e.clientY, t: performance.now(), done: false };
      else if (type === 'move' && down && !down.done) {
        const dx = e.clientX - down.x, dy = e.clientY - down.y;
        if (Math.max(Math.abs(dx), Math.abs(dy)) > 26) {
          down.done = true;
          if (Math.abs(dx) > Math.abs(dy)) { MG.trackLane(g, dx > 0 ? 1 : -1); c.AUDIO.sfx.tap(); } else if (dy < 0) { if (g.jump <= 0 && g.crawl <= 0) c.AUDIO.sfx.whoosh(); MG.trackJump(g); } else MG.trackCrawl(g);
        }
      } else if (type === 'up' && down) {
        if (!down.done && walk) { if (MG.trackGreet(g)) { /* handled in handleMsg */ } }
        else if (!down.done && !walk) { MG.trackJump(g); c.AUDIO.sfx.whoosh(); }
        down = null;
      }
    },
    quit() { st.finish(g.score); }, dispose: st.dispose,
  };
}

/* ------------------------------------------------------------------------------------------------------------------------------- */
/* Hide and seek (in the room)                                                                                                     */
const HIDE_SPOTS = [[-0.1, -1.2], [0.72, -1.05], [-0.65, -0.2], [0.62, 0.4], [-0.35, 0.7]];
function hide(c) {
  const st = base(c, 'hide', { room: true, fov: c.camera.fov }), a = st.a;
  c.camTarget.set(0, 0.45, -0.35); c.placeCamera();
  const g = MG.hideNew(seedCounter += 31, 5, 5), tints = ['#ffd9a8', '#cfe6ff', '#ffd0da', '#d9f2c9', '#e6ddf5'];
  const spots = HIDE_SPOTS.map(([x, z], i) => {
    const grp = new THREE.Group(), blanket = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), toon(tints[i])); blanket.scale.set(0.34, 0.3, 0.3);
    const flower = c.makeProp('flower'); flower.position.set(0, 0.27, 0); flower.scale.setScalar(0.8); grp.add(blanket, flower); grp.position.set(x, 0, z); st.stage.add(grp);
    return { grp, x, z, shake: 0 };
  });
  let phase = 'show', phaseT = 0, finishT = 0, lastRound = 0;
  const toSpot = () => spots[g.spot];
  const begin = () => { phase = 'hiding'; phaseT = 0; a.group.visible = true; a.x = 0; a.z = 0.9; a.heading = 0; a.model.play('run'); st.say(c.t('game.round', { n: g.round, m: g.rounds }), 1.1); };
  begin();
  const reveal = () => { const s = toSpot(); a.x = s.x; a.z = s.z + 0.5; a.heading = Math.PI; a.group.visible = true; restartClip(st, 'happy'); c.emitAt(c.PT.heart, new V3(s.x, 0.6, s.z), 8, 0xff7a9a, 0.2, 0.8, 1.4); };
  return {
    update(dt) {
      st.tick(dt); phaseT += dt;
      if (phase === 'hiding') {
        const s = toSpot(), dx = s.x - a.x, dz = s.z - a.z, d = Math.hypot(dx, dz);
        if (d < 0.18) { phase = 'seek'; a.group.visible = false; c.AUDIO.sfx.pop && c.AUDIO.sfx.pop(); }
        else { const sp = 2.4; a.x += (dx / d) * sp * dt; a.z += (dz / d) * sp * dt; a.model.speed = 1.2; drive(st, dt, a.x, a.z, Actor.headingTo(dx, dz), 'run', 1.1); }
      } else if (phase === 'found') {
        drive(st, dt, a.x, a.z, Math.PI, null, 1);
        if (phaseT > 1.7) { MG.hideNext(g); if (g.done) { finishT += dt; if (finishT > 0.1) st.finish(g.score); } else begin(); }
      } else if (phase === 'seek') { a.update(dt, {}); a.mode = 'hold'; }
      for (const s of spots) { s.shake = Math.max(0, s.shake - dt); s.grp.rotation.z = Math.sin(st.t * 40) * 0.12 * Math.min(1, s.shake * 3); }
      st.setScore(g.score); st.setTitle(`${c.t('game.hide')} · ${g.round}/${g.rounds} ${'🐾'.repeat(Math.max(0, g.tapsLeft || 0))}`);
    },
    pointer(type, e) {
      if (type !== 'up' || phase !== 'seek') return;
      let best = -1, bd = 70 * 70;
      spots.forEach((s, i) => { const p = screenOf(st, new V3(s.x, 0.25, s.z)); const d = (p.x - e.clientX) ** 2 + (p.y - e.clientY) ** 2; if (d < bd && !g.tried.includes(i)) { bd = d; best = i; } });
      if (best < 0) return;
      MG.hideTap(g, best); c.AUDIO.sfx.tap(); spots[best].shake = 0.45;
      if (g.msg === 'found') { phase = 'found'; phaseT = 0; reveal(); st.say(c.t('game.found'), 1.2); c.AUDIO.sfx.good(); (a.species === 'dog' ? c.AUDIO.sfx.yip : c.AUDIO.sfx.mew)(1); }
      else if (g.msg === 'out') { phase = 'found'; phaseT = 0; reveal(); st.say(c.t('game.miss'), 1); c.AUDIO.sfx.oops(); }
      else { st.say(c.t('game.cold'), 0.8); c.AUDIO.sfx.squeak && c.AUDIO.sfx.squeak(); }
    },
    quit() { st.finish(g.score); }, dispose: st.dispose,
  };
}

/* ------------------------------------------------------------------------------------------------------------------------------- */
/* Pond fishing                                                                                                                    */
function pond(c) {
  const st = base(c, 'pond', { fov: 50 }), a = st.a, night = isNight(c.hour);
  makeGround(st, { zMin: -16, zMax: 10, width: 34, night });
  const rim = new THREE.Mesh(new THREE.CircleGeometry(1, 40), bright('#f0dcae')); rim.rotation.x = -Math.PI / 2; rim.scale.set(4.3, 3.7, 1); rim.position.set(0, 0.003, -4.3); st.stage.add(rim);
  const water = new THREE.Mesh(new THREE.CircleGeometry(1, 40), bright(night ? '#4f7fb8' : st.style.fall === 'snow' ? '#9fd0ea' : '#6ec3f0')); water.rotation.x = -Math.PI / 2; water.scale.set(3.9, 3.3, 1); water.position.set(0, 0.006, -4.3); st.stage.add(water);
  scatter(st, c, { zMin: -14, zMax: 6, xMin: 4.8, xMax: 8, density: 0.85, seed: 17 });
  for (let i = 0; i < 6; i++) { const l = c.makeProp('lily'); l.position.set(-2.6 + i * 1.05, 0.012, -5.8 + ((i * 7) % 3) * 0.9); st.stage.add(l); }
  for (let i = 0; i < 7; i++) { const r = c.makeProp('reed'); r.position.set(-3.6 + i * 1.2, 0, -7.9 - (i % 2) * 0.3); r.scale.setScalar(1.1 + (i % 3) * 0.2); st.stage.add(r); }
  clouds(st, c, -10);
  const g = MG.pondNew(seedCounter += 13), nodes = new Map();
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.26, 24), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.visible = false; st.stage.add(ring);
  a.x = 0; a.z = 0; a.heading = Math.PI * 0; a.model.play('sitidle'); a.clip = 'sitidle';
  let lastMsg = '', finishT = 0, ripple = 0, carryNode = null; st.say(c.t('game.go'), 1.0);
  const cam = new V3(0, 3.5, 6.2), look = new V3(0, 0, -3.8); st.camera.position.copy(cam); st.camera.lookAt(look);
  return {
    update(dt) {
      st.tick(dt); driftClouds(st, dt); MG.pondStep(g, dt);
      for (const it of g.items) {
        let n = nodes.get(it.id); if (!n) { n = c.makeProp('pond_' + it.type); n.scale.setScalar(it.type === 'gold' ? 1.5 : 1.3); st.stage.add(n); nodes.set(it.id, n); }
        n.position.set(it.x, 0.02 + Math.sin(it.bob) * 0.018, it.z); n.rotation.y = it.vx > 0 ? -Math.PI / 2 : Math.PI / 2; n.rotation.z = Math.sin(it.bob * 0.8) * 0.06;
      }
      for (const [id, n] of nodes) if (!g.items.some((i) => i.id === id)) {
        if (g.dog.carry && g.dog.carry.id === id) { carryNode = n; } else { st.stage.remove(n); } nodes.delete(id);
      }
      const d = g.dog, tgt = g.items.find((i) => i.id === d.target);
      ring.visible = d.state === 'swim' && !!tgt; if (tgt) { ring.position.set(tgt.x, 0.03, tgt.z); ring.scale.setScalar(1 + 0.15 * Math.sin(st.t * 10)); }
      if (carryNode && !d.carry) { st.stage.remove(carryNode); carryNode = null; }
      let clip = 'sitidle', heading = null;
      if (d.state === 'swim') { clip = 'run'; heading = d.face !== undefined ? -d.face + Math.PI * 0 : null; }
      else if (d.state === 'back') { clip = 'walk'; }
      if (d.state === 'idle') heading = Math.PI;
      const swimming = d.state !== 'idle' && d.z < -0.8;
      if (d.state !== 'idle' && d.face !== undefined) heading = Actor.headingTo(Math.sin(d.face), -Math.cos(d.face));
      drive(st, dt, d.x, d.z, heading, clip, d.state === 'swim' ? 0.9 : 1.0);
      a.model.root.position.y = swimming ? -0.16 : 0;
      if (swimming) { ripple -= dt; if (ripple <= 0) { ripple = 0.12; c.emitAt(c.PT.drop, new V3(d.x + (Math.random() - 0.5) * 0.3, 0.05, d.z + 0.1), 1, 0xbfe6ff, 0.1, 0.4, 0.7); } }
      if (carryNode && d.carry) carryNode.position.set(d.x, swimming ? 0.22 : 0.5, d.z - 0.15);
      if (g.msg !== lastMsg) {
        lastMsg = g.msg;
        if (g.msg === 'got' && g.lastItem) { st.say(`+${g.lastItem.value}`, 0.9); c.AUDIO.sfx[g.lastItem.value >= 8 ? 'good' : 'coin'](); c.haptic.tap(); c.emitAt(c.PT.star, new V3(d.x, 0.7, d.z), g.lastItem.value >= 8 ? 14 : 6, 0xffe27a, 0.18, 1.0, 1.0); a.excite = 1; (a.species === 'dog' ? c.AUDIO.sfx.yip : c.AUDIO.sfx.mew)(1.1); }
        else if (g.msg === 'lost') { st.say(c.t('game.miss'), 0.8); c.AUDIO.sfx.oops(); }
        else if (g.msg === 'nothing') { c.AUDIO.sfx.tap(); }
      }
      st.setScore(g.score); st.setTitle(`${c.t('game.pond')} · ⏱ ${Math.ceil(g.time)}`);
      st.camera.position.lerp(cam.set(clamp(d.x * 0.12, -0.5, 0.5), 3.5, 6.2), 1 - Math.exp(-3 * dt)); st.camera.lookAt(look);
      if (g.done) { finishT += dt; if (finishT > 1.0) st.finish(g.score, { fishCaught: g.fish }); }
    },
    pointer(type, e) {
      if (type !== 'down') return;
      const p = floorPoint(st, e, 0); if (!p) return;
      const it = MG.pondTap(g, p.x, p.z);
      if (it) { c.AUDIO.sfx.splash(); c.haptic.tap(); restartClip(st, 'run'); c.emitAt(c.PT.drop, new V3(0, 0.1, 0), 6, 0xbfe6ff, 0.12, 0.6, 0.8); }
    },
    quit() { st.finish(g.score, { fishCaught: g.fish }); }, dispose: st.dispose,
  };
}

/* ------------------------------------------------------------------------------------------------------------------------------- */
/* Concert: notes fall in three lanes (a DOM layer on top of the stage); every tap is a note sung by the pet                         */
function concert(c) {
  const st = base(c, 'concert', { fov: 44 }), a = st.a;
  c.room.group.visible = false;
  const floor = new THREE.Mesh(new THREE.CircleGeometry(3.2, 40), bright('#ffd0dd')); floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0.004, 0); st.stage.add(floor);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(14, 6), bright('#ffe9f1')); wall.position.set(0, 2.4, -2.4); st.stage.add(wall);
  for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) { const cu = c.makeProp('stage_curtain'); cu.position.set(sx * (2.1 + i * 0.5), 0, -2.2 + i * 0.1); cu.scale.set(1.1, 1.2, 1); st.stage.add(cu); }
  const spot = new THREE.Mesh(new THREE.ConeGeometry(1.4, 4.6, 24, 1, true), new THREE.MeshBasicMaterial({ color: 0xfff2c4, transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide })); spot.position.set(0, 2.3, 0); st.stage.add(spot);
  a.x = 0; a.z = 0.3; a.heading = Math.PI; a.model.play('sitidle'); a.clip = 'sitidle';
  const cam = new V3(0, 1.3, 4.8), look = new V3(0, -0.15, 0); st.camera.position.copy(cam); st.camera.lookAt(look);
  const lvl = MG.concertLevel((c.plays || {}).concert || 0), g = MG.concertNew(seedCounter += 29, { level: lvl, relaxed: !!(c.settings && c.settings.relaxed), offset: ((c.settings && c.settings.latency) || 0) / 1000 });
  /* the falling-note layer */
  const layer = document.createElement('div'); layer.id = 'rhythm'; layer.setAttribute('aria-label', c.t('game.concert'));
  const lanes = [0, 1, 2].map((i) => { const el = document.createElement('div'); el.className = 'lane l' + i; const tg = document.createElement('i'); tg.className = 'target'; tg.textContent = ['🎵', '🎶', '🎵'][i]; const fb = document.createElement('b'); fb.className = 'fb'; el.append(tg, fb); layer.append(el); return { el, tg, fb }; });
  document.querySelector('#game-hud').append(layer);
  const noteEls = g.notes.map((n) => { const el = document.createElement('span'); el.className = 'note n' + n.lane; el.textContent = '●'; lanes[n.lane].el.append(el); return el; });
  const press = (lane, e) => {
    e.preventDefault(); e.stopPropagation();
    const n = MG.concertTap(g, lane), L0 = lanes[lane];
    L0.tg.classList.remove('hit'); void L0.tg.offsetWidth; L0.tg.classList.add('hit');
    if (n) { L0.fb.textContent = c.t('game.' + n.state); L0.fb.className = 'fb show ' + n.state; c.AUDIO.sfx.note(lane, a.species, a.pitch || 1, n.state); restartClip(st, 'speak'); c.emitAt(c.PT.note, new V3((lane - 1) * 0.35, 1.1, 0.4), n.state === 'perfect' ? 3 : 1, [0xff8fa0, 0xffd45c, 0x8cc4ff][lane], 0.2, 0.5, 1.2); if (n.state === 'perfect') { c.haptic.tap(); if (g.combo % 5 === 0) a.excite = 1; } }
    else { c.AUDIO.sfx.tap(); L0.fb.textContent = '·'; L0.fb.className = 'fb show'; }
  };
  lanes.forEach((L0, i) => L0.el.addEventListener('pointerdown', (e) => press(i, e)));
  let lastBeat = -1, lastMiss = 0, finishT = 0; st.say(c.t('game.go'), 1.0); g.time = -2;                // two seconds of count-in
  return {
    update(dt) {
      st.tick(dt); MG.concertStep(g, dt);
      const beat = Math.floor(g.time / g.spb);
      if (g.time >= 0 && beat !== lastBeat) { lastBeat = beat; if (beat % 2 === 0) c.AUDIO.sfx.kick(); else c.AUDIO.sfx.hat(); if (beat % 4 === 0) c.AUDIO.sfx.bass(beat >> 2); }
      const H = layer.clientHeight, ty = H * 0.84;
      g.notes.forEach((n, i) => { const el = noteEls[i], k = 1 - (n.t - g.time) / g.fall; el.style.transform = `translateY(${(k * ty).toFixed(1)}px)`; const gone = n.state !== 'pending'; el.style.opacity = gone ? 0 : k < 0 ? 0 : 1; });
      if (g.miss !== lastMiss) { lastMiss = g.miss; const f = lanes[1].fb; f.textContent = c.t('game.miss'); f.className = 'fb show miss'; }
      const bob = Math.sin(st.t * (Math.PI * 2 / g.spb)) * 0.5 + 0.5; a.model.root.position.y = g.combo > 3 ? bob * 0.06 : 0;
      st.camera.position.lerp(cam.set(Math.sin(st.t * 0.4) * 0.3, 1.3, 4.8), 1 - Math.exp(-2 * dt)); st.camera.lookAt(look);
      drive(st, dt, 0, 0.3, Math.PI, null, 1); if (a.model.cur === 'speak' && a.model.clipDone) { a.model.play('sitidle', { fade: 0.15 }); a.clip = 'sitidle'; }
      st.setScore(g.score); st.setTitle(`${c.t('song.' + g.song)} · ${g.combo > 1 ? '🔥×' + g.combo : '♪'}`);
      if (g.done) { finishT += dt; if (finishT > 1.2) { st.finish(MG.concertFinal(g), { concertPerfect: g.perfect }); } }
    },
    pointer() { /* the lanes take the touches */ },
    quit() { st.finish(MG.concertFinal(g), { concertPerfect: g.perfect }); },
    dispose() { layer.remove(); st.dispose(); },
  };
}

/* ------------------------------------------------------------------------------------------------------------------------------- */
/* Treasure hunt                                                                                                                   */
const HEAT_COLOR = { cold: 0x7fb8ff, warm: 0xffd166, hot: 0xff6b6b, found: 0x7fe08a };
function scent(c) {
  const st = base(c, 'scent', { fov: 66 }), a = st.a, night = isNight(c.hour);
  makeGround(st, { zMin: -14, zMax: 8, width: 30, night });
  scatter(st, c, { zMin: -12, zMax: 4, xMin: 3.7, xMax: 8, density: 0.9, seed: 29 });
  scatter(st, c, { zMin: -9, zMax: 0, xMin: 3.2, xMax: 3.8, density: 0.5, seed: 41, ids: st.style.fall === 'snow' ? ['bush'] : ['flower', 'bush'] });
  clouds(st, c, -10);
  const g = MG.scentNew(seedCounter += 17), SC = MG.SCENT;
  const marks = [], chest = c.makeProp('chest'); chest.visible = false; chest.scale.setScalar(1.5); st.stage.add(chest);
  const mound = c.makeProp('mound'); mound.visible = false; mound.scale.setScalar(1.5); st.stage.add(mound);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.18, 0.24, 24), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.visible = false; st.stage.add(ring);
  const edge = new THREE.Mesh(new THREE.RingGeometry(1, 1.04, 4), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.0 })); st.stage.add(edge);
  a.x = 0; a.z = 0; a.heading = Math.PI; a.model.play('sitidle'); a.clip = 'sitidle';
  const S = { phase: 'ready', tx: 0, tz: 0, t: 0, pending: null, wait: 0 };
  const cam = new V3(0, 4.8, 5.4), look = new V3(0, 0, -3.1); st.camera.position.copy(cam); st.camera.lookAt(look);
  let finishT = 0; st.say(c.t('game.go'), 1.0);
  const clearRound = () => { for (const m of marks) st.stage.remove(m); marks.length = 0; chest.visible = false; mound.visible = false; };
  const mark = (x, z, heat) => { const p = c.makeProp('paw_print'); p.traverse((o) => { if (o.material) o.material.color.setHex(HEAT_COLOR[heat]); }); p.position.set(x, 0.006, z); p.scale.setScalar(1.6); p.rotation.y = Math.random() * 6; st.stage.add(p); marks.push(p); return p; };
  const WORDS = { cold: '❄️ ' + c.t('game.cold'), warm: '🌤️ ' + c.t('game.warm'), hot: '🔥 ' + c.t('game.hot') };
  return {
    update(dt) {
      st.tick(dt); driftClouds(st, dt); S.t += dt;
      let clip = 'sitidle', heading = Math.PI;
      if (S.phase === 'walk') {
        const dx = S.tx - a.x, dz = S.tz - a.z, d = Math.hypot(dx, dz);
        if (d < 0.12) { S.phase = 'sniff'; S.t = 0; c.AUDIO.sfx.sniff(); restartClip(st, 'sniff'); }
        else { a.x += (dx / d) * 3.2 * dt; a.z += (dz / d) * 3.2 * dt; clip = 'run'; heading = Actor.headingTo(dx, dz); }
      }
      if (S.phase === 'sniff') {
        clip = null; heading = null;
        if (S.t > 1.1) {
          const r = MG.scentSniff(g, S.tx, S.tz); S.phase = 'ready'; ring.visible = false;
          if (r) {
            mark(r.x, r.z, r.heat); c.AUDIO.sfx.ping(r.warmth); c.haptic.tap();
            if (r.heat === 'found') { S.phase = 'dig'; S.t = 0; chest.position.set(g.treasure.x, 0, g.treasure.z); mound.position.set(g.treasure.x, 0, g.treasure.z); mound.visible = true; c.AUDIO.sfx.dig(); st.say(c.t('game.found'), 1.4); }
            else { st.say(WORDS[r.heat] || '', 1.0); if (g.msg === 'out') { S.phase = 'reveal'; S.t = 0; chest.position.set(g.treasure.x, 0, g.treasure.z); chest.visible = true; st.say(c.t('game.miss'), 1.2); c.AUDIO.sfx.oops(); } }
          }
        }
      }
      if (S.phase === 'dig') {
        clip = null; heading = null; if (a.model.cur !== 'pounce' && S.t < 0.1) restartClip(st, 'pounce');
        if (S.t > 0.9 && !chest.visible) { chest.visible = true; mound.visible = false; c.AUDIO.sfx.good(); c.haptic.big(); c.emitAt(c.PT.star, new V3(g.treasure.x, 0.5, g.treasure.z), 16, 0xffe27a, 0.22, 1.2, 1.4); restartClip(st, 'happy'); }
        if (S.t > 2.4) { MG.scentNext(g); clearRound(); S.phase = 'ready'; a.x = 0; a.z = 0; if (!g.done) st.say(c.t('game.round', { n: g.round, m: g.rounds }), 1.0); }
      }
      if (S.phase === 'reveal' && S.t > 2.0) { MG.scentNext(g); clearRound(); S.phase = 'ready'; a.x = 0; a.z = 0; if (!g.done) st.say(c.t('game.round', { n: g.round, m: g.rounds }), 1.0); }
      if (chest.visible) { chest.rotation.y = Math.sin(st.t * 2) * 0.2; }
      drive(st, dt, a.x, a.z, heading, clip, clip === 'run' ? 1.0 : 1);
      st.setScore(g.score); st.setTitle(`${c.t('game.scent')} · ${g.round}/${g.rounds} · 🐾×${Math.max(0, g.sniffsLeft)}`);
      if (g.done) { finishT += dt; if (finishT > 0.8) st.finish(g.score, { treasures: g.found }); }
    },
    pointer(type, e) {
      if (type !== 'down' || S.phase !== 'ready' || g.done || g.over) return;
      const p = floorPoint(st, e, 0); if (!p) return;
      S.tx = clamp(p.x, -SC.x, SC.x); S.tz = clamp(p.z, SC.zMin, SC.zMax); S.phase = 'walk'; ring.visible = true; ring.position.set(S.tx, 0.03, S.tz); c.AUDIO.sfx.tap();
    },
    quit() { st.finish(g.score, { treasures: g.found }); }, dispose: st.dispose,
  };
}

export function startGame(id, c) {
  c.AUDIO.setMusicMood('play');
  if (id === 'frisbee') return frisbee(c);
  if (id === 'laser') return laser(c);
  if (id === 'agility') return track(c, 'agility');
  if (id === 'walk') return track(c, 'walk');
  if (id === 'hide') return hide(c);
  if (id === 'pond') return pond(c);
  if (id === 'concert') return concert(c);
  if (id === 'scent') return scent(c);
  return { update() {}, quit() { c.finish({ id, score: 0, actor: c.actor }); }, dispose() {} };
}
