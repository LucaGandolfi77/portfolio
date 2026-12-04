/* Three.js scene for Rally Beans (procedural for now: the Blender courts and Beans arrive in M5 and will
   replace these meshes, keeping this same API). Loaded lazily, only when a match starts.
   API: const w = await createWorld(canvas); w.render(game, now); w.swing(ev, hand); w.burst(color); w.resize(); w.dispose(). */
import * as THREE from '../../_vendor/three.module.js';
import { COURT } from './marathon.js';
import { COURTS, BEAN_URL, GEAR_URL, loadGLB } from './assets.js';
import { readCourt, checkCourt } from './court-meta.js';
import { M } from './match.js';

const REDUCE = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;     // no screen shake / crowd wave
const BALL_SCALE = 5;                       // the real ball is tiny at 14 m: draw it bigger
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function courtTexture() {
  const W = 1024, H = 2194, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  const X = (x) => ((x + 7) / 14) * W, Z = (z) => ((z + 15) / 30) * H;      // world -> texture (x: -7..7, z: -15..15)
  g.fillStyle = '#2f7a46'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#2b69a6'; g.fillRect(X(-5.6), Z(-14), X(5.6) - X(-5.6), Z(14) - Z(-14));
  g.fillStyle = '#2f79bb'; g.fillRect(X(-4.115), Z(-11.885), X(4.115) - X(-4.115), Z(11.885) - Z(-11.885));
  g.strokeStyle = '#fff'; g.lineWidth = 6; g.lineCap = 'square';
  const line = (x1, z1, x2, z2) => { g.beginPath(); g.moveTo(X(x1), Z(z1)); g.lineTo(X(x2), Z(z2)); g.stroke(); };
  line(-4.115, -11.885, -4.115, 11.885); line(4.115, -11.885, 4.115, 11.885);
  line(-4.115, 11.885, 4.115, 11.885); line(-4.115, -11.885, 4.115, -11.885);
  line(-4.115, 6.4, 4.115, 6.4); line(-4.115, -6.4, 4.115, -6.4); line(0, -6.4, 0, 6.4);
  line(-0.2, 11.885, 0.2, 11.885); line(-0.2, -11.885, 0.2, -11.885);
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; t.colorSpace = THREE.SRGBColorSpace; return t;
}
function wallTexture() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 400; const g = c.getContext('2d');
  g.fillStyle = '#243a4d'; g.fillRect(0, 0, 1024, 400);
  g.strokeStyle = 'rgba(255,255,255,.07)'; g.lineWidth = 2;
  for (let y = 0; y < 400; y += 40) { g.beginPath(); g.moveTo(0, y); g.lineTo(1024, y); g.stroke(); for (let x = (y / 40) % 2 ? 0 : 40; x < 1024; x += 80) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 40); g.stroke(); } }
  const ty = 400 - (COURT.tin / COURT.wallH) * 400;                              // the "tin": below this line the ball is out
  g.fillStyle = '#fff'; g.fillRect(0, ty - 4, 1024, 8);
  g.fillStyle = 'rgba(255,90,60,.35)'; g.fillRect(0, ty, 1024, 400 - ty);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function dotTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d');
  const r = g.createRadialGradient(16, 16, 0, 16, 16, 16); r.addColorStop(0, '#fff'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 32, 32); return new THREE.CanvasTexture(c);
}
function makeBean(color) {
  const root = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.55 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.42, 24, 16), mat); body.scale.set(1, 1.35, 0.9); body.position.y = 0.72; root.add(body);
  const white = new THREE.MeshStandardMaterial({ color: 0xffffff }), black = new THREE.MeshStandardMaterial({ color: 0x111111 });
  for (const sx of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), white); eye.position.set(0.15 * sx, 1.0, -0.33); root.add(eye);
    const pup = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), black); pup.position.set(0.15 * sx, 1.0, -0.43); root.add(pup);
    const foot = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), mat); foot.scale.set(1, 0.6, 1.4); foot.position.set(0.18 * sx, 0.08, -0.05); root.add(foot);
  }
  // racket arm: pivot at the shoulder, +x side (flipped for left hand)
  const arm = new THREE.Group(); arm.position.set(0.38, 0.95, 0); root.add(arm);
  const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.34, 4, 8), mat); sleeve.position.set(0.1, -0.12, 0); sleeve.rotation.z = -0.5; arm.add(sleeve);
  const racket = new THREE.Group(); racket.position.set(0.28, -0.3, -0.1); arm.add(racket);
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.32, 8), new THREE.MeshStandardMaterial({ color: 0x222222 })); handle.position.y = 0.16; racket.add(handle);
  const head = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.02, 8, 24), new THREE.MeshStandardMaterial({ color: 0xffd23f })); head.scale.set(0.85, 1.1, 1); head.position.y = 0.47; racket.add(head);
  const strings = new THREE.Mesh(new THREE.CircleGeometry(0.16, 20), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.25, side: THREE.DoubleSide })); strings.scale.set(0.85, 1.1, 1); strings.position.y = 0.47; racket.add(strings);
  racket.rotation.z = 0.6; racket.rotation.x = -0.3;
  return { root, arm, racket, setColor: (c) => mat.color.setHex(c) };
}

export async function createWorld(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x8fd0ff); scene.fog = new THREE.Fog(0x8fd0ff, 25, 60);
  const cam = new THREE.PerspectiveCamera(60, 1, 0.1, 100);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x5a7a5a, 1.1));
  const sun = new THREE.DirectionalLight(0xffffff, 1.4); sun.position.set(-4, 9, 6); scene.add(sun);

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 30), new THREE.MeshStandardMaterial({ map: courtTexture(), roughness: 0.9 }));
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, 0); scene.add(floor);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(COURT.wallHalf * 2, COURT.wallH), new THREE.MeshStandardMaterial({ map: wallTexture(), roughness: 0.95 }));
  wall.position.set(0, COURT.wallH / 2, COURT.wallZ - 0.02); scene.add(wall);
  for (const sx of [-1, 1]) { const post = new THREE.Mesh(new THREE.BoxGeometry(0.2, COURT.wallH + 0.3, 0.4), new THREE.MeshStandardMaterial({ color: 0x14212c })); post.position.set(sx * (COURT.wallHalf + 0.1), (COURT.wallH + 0.3) / 2, COURT.wallZ); scene.add(post); }
  // crowd of tiny beans behind the player (they do the wave in M6)
  const crowdMat = [0xff8a5b, 0x6bd0ff, 0xffd23f, 0xb48cff].map((c) => new THREE.MeshStandardMaterial({ color: c }));
  for (let i = 0; i < 28; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8), crowdMat[i % 4]); m.scale.set(1, 1.3, 0.9); m.position.set(-7.5 + (i % 14) * 1.15, 0.5 + Math.floor(i / 14) * 0.6, 14 + Math.floor(i / 14) * 0.8); scene.add(m); }

  const wallGroup = new THREE.Group(); scene.add(wallGroup); wallGroup.add(wall);
  scene.children.filter((o) => o.geometry && (o.geometry.type === 'BoxGeometry' || o.geometry.type === 'SphereGeometry') && o !== wall).forEach((o) => { scene.remove(o); wallGroup.add(o); });
  // the net (match mode)
  const netGroup = new THREE.Group(); netGroup.visible = false; scene.add(netGroup);
  { const c = document.createElement('canvas'); c.width = 256; c.height = 32; const g = c.getContext('2d'); g.clearRect(0, 0, 256, 32);
    g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 1.5; for (let x = 0; x <= 256; x += 8) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 32); g.stroke(); } for (let y = 0; y <= 32; y += 8) { g.beginPath(); g.moveTo(0, y); g.lineTo(256, y); g.stroke(); }
    const tex = new THREE.CanvasTexture(c); const mesh = new THREE.Mesh(new THREE.PlaneGeometry(12.8, 0.914), new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide, opacity: 0.9 }));
    mesh.position.y = 0.457; netGroup.add(mesh);
    const band = new THREE.Mesh(new THREE.BoxGeometry(12.8, 0.07, 0.03), new THREE.MeshStandardMaterial({ color: 0xffffff })); band.position.y = 0.9; netGroup.add(band);
    for (const sx of [-1, 1]) { const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.07, 8), new THREE.MeshStandardMaterial({ color: 0x222222 })); post.position.set(sx * 6.4, 0.535, 0); netGroup.add(post); } }
  let opp = makeBean(0x6bd0ff); opp.root.rotation.y = Math.PI; opp.root.visible = false; scene.add(opp.root); opp.root.position.set(0, 0, -12.6);
  let bean = makeBean(0xff8a5b); scene.add(bean.root); bean.root.position.set(0, 0, COURT.playerZ);
  const skyMat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false });
  const targetMesh = new THREE.Group();                                  // Target Rally: a ring on the wall
  { const m = new THREE.MeshBasicMaterial({ color: 0xffd23f, side: THREE.DoubleSide, transparent: true, opacity: 0.9 });
    targetMesh.add(new THREE.Mesh(new THREE.RingGeometry(0.55, 0.75, 40), m), new THREE.Mesh(new THREE.RingGeometry(0.18, 0.3, 32), m), new THREE.Mesh(new THREE.CircleGeometry(0.1, 16), m));
    targetMesh.visible = false; scene.add(targetMesh); }
  let waveT = -1; const crowdMeshes = [];
  scene.traverse((o) => { if (o.geometry && o.geometry.type === 'SphereGeometry' && o.position.z >= 14) crowdMeshes.push(o); });
  crowdMeshes.forEach((o) => { o.userData.y0 = o.position.y; });
  const proc = { floor, wallGroup, netGroup };
  let glb = null, courtSource = 'procedural', beanSource = 'procedural', courtMeta = null, courtWarnings = [], glbCrowd = null;
  const courtScenes = new Map();
  const roleVisible = (m) => { if (!glb) return; for (const n of glb.roles.net) n.visible = m === 'match'; for (const n of glb.roles.wall) n.visible = m === 'marathon'; };
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.0335 * BALL_SCALE, 16, 12), new THREE.MeshStandardMaterial({ color: 0xd8ff3c, emissive: 0x566b00, roughness: 0.6 }));
  ball.visible = false; scene.add(ball);
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.14, 16), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.35 }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.012; scene.add(shadow);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.92, 1, 40), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, side: THREE.DoubleSide }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.02; ring.visible = false; scene.add(ring);
  const ring2 = ring.clone(); ring2.material = ring.material.clone(); ring2.visible = false; scene.add(ring2);

  const TRAIL = 28, trailPos = new Float32Array(TRAIL * 3), trailGeo = new THREE.BufferGeometry();
  trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPos, 3));
  const trail = new THREE.Line(trailGeo, new THREE.LineBasicMaterial({ color: 0xffa040, transparent: true, opacity: 0.7 })); trail.frustumCulled = false; scene.add(trail);
  let trailN = 0;
  const PN = 24, parts = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ color: 0xfff2a0, size: 0.16, map: dotTexture(), alphaTest: 0.05, transparent: true, opacity: 0.9, depthWrite: false }));
  const pPos = new Float32Array(PN * 3), pVel = new Float32Array(PN * 3); parts.geometry.setAttribute('position', new THREE.BufferAttribute(pPos, 3)); parts.visible = false; parts.frustumCulled = false; scene.add(parts);
  let pLife = 0;

  let look = null, lookToken = 0, preview = false;
  let swingT = -1, swingSide = 1, hand = 1, lastNow = 0, shake = 0, flipX = 1, oSwingT = -1, oSide = 1, mode = 'marathon', ballScale = BALL_SCALE;
  const setBallScale = (k) => { ballScale = k; ball.scale.setScalar(k / BALL_SCALE); };

  function resize() {
    const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false);
    cam.aspect = w / h; cam.fov = mode === 'match' ? (w / h < 0.8 ? 62 : 50) : (w / h < 0.8 ? 78 : w / h < 1.2 ? 66 : 54); cam.updateProjectionMatrix();
  }
  resize();

  function render(game, now) {
    const dt = Math.min(0.05, Math.max(0, (now - lastNow) / 1000)); lastNow = now;
    const v = game.view, b = v.ball;
    const pT = v.pTarget || { x: (v.phase === 'incoming' && v.contact) ? v.contact.x : bean.root.position.x, z: COURT.playerZ };
    const ringV = v.ring !== undefined ? v.ring : ((v.phase === 'incoming' && v.contact) ? { x: v.contact.x, z: COURT.playerZ, tc: v.tc, lead: 1100 } : null);
    const mv = (o, t) => { const x0 = o.position.x, z0 = o.position.z; o.position.x += clamp(t.x - o.position.x, -9 * dt, 9 * dt); o.position.z += clamp(t.z - o.position.z, -9 * dt, 9 * dt); o.userData.sp = dt > 0 ? Math.hypot(o.position.x - x0, o.position.z - z0) / dt / 9 : 0; };
    mv(bean.root, pT);
    if (v.oTarget) mv(opp.root, v.oTarget);
    // swing animation (0.32 s)
    if (swingT >= 0) {
      swingT += dt / 0.32; const k = Math.min(1, swingT), ease = Math.sin(k * Math.PI);
      bean.arm.rotation.y = swingSide * hand * (-1.1 + 2.2 * k); bean.arm.rotation.z = -0.2 + ease * 0.7; bean.root.rotation.y = swingSide * hand * (-0.5 + k) * 0.8;
      if (swingT >= 1.15) { swingT = -1; bean.arm.rotation.set(0, 0, 0); bean.root.rotation.y = 0; }
    } else bean.root.rotation.y *= 0.8;
    if (oSwingT >= 0) {
      oSwingT += dt / 0.32; const k = Math.min(1, oSwingT);
      opp.arm.rotation.y = oSide * (-1.1 + 2.2 * k); opp.arm.rotation.z = -0.2 + Math.sin(k * Math.PI) * 0.7;
      if (oSwingT >= 1.15) { oSwingT = -1; opp.arm.rotation.set(0, 0, 0); }
    }
    // squash and stretch (shape keys of the Blender Bean): a bob while running, a stretch through the swing
    for (const [b, sw] of [[bean, swingT], [opp, oSwingT]]) {
      if (!b.body || !b.body.morphTargetInfluences) continue;
      const run = (b.root.userData.sp || 0) * (0.5 + 0.5 * Math.sin(now * 0.02));
      const st = sw >= 0 ? Math.sin(Math.min(1, sw) * Math.PI) : 0;
      b.body.morphTargetInfluences[b.squashIdx] = clamp(run * 0.5, 0, 0.6); b.body.morphTargetInfluences[b.stretchIdx] = clamp(st * 0.7, 0, 0.8);
    }
    // ball + shadow + trail
    if (b) {
      ball.visible = true; ball.position.set(b.x, b.y, b.z);
      shadow.position.set(b.x, 0.012, b.z); const s = clamp(1.2 - b.y * 0.12, 0.35, 1.2); shadow.scale.set(s, s, s);
      if (trailN < TRAIL) trailN++;
      trailPos.copyWithin(3, 0, (TRAIL - 1) * 3); trailPos[0] = b.x; trailPos[1] = b.y; trailPos[2] = b.z;
      trailGeo.attributes.position.needsUpdate = true; trailGeo.setDrawRange(0, trailN);
      trail.material.color.setHex(b.wx * (b.vz > 0 ? -1 : 1) >= 0 ? 0xff9a3c : 0x5bb8ff);   // topspin orange, slice blue
    } else ball.visible = false;
    // timing ring around the contact point: shrinks to the feet at the moment of contact
    if (ringV) {
      const left = (ringV.tc - now) / 1000, k = clamp(left / (Math.max(300, ringV.lead) / 1000), 0, 1);
      ring.visible = true; ring.position.set(bean.root.position.x, 0.02, bean.root.position.z);
      const r = 0.45 + 1.9 * k; ring.scale.set(r, r, r);
      const near = Math.abs(left * 1000) <= game.win.perfect; ring.material.color.setHex(near ? 0x6dff8a : left < 0 ? 0xff6b6b : 0xffffff);
    } else ring.visible = false;
    if (v.ring2) {                                                    // two-player match: the far player's timing ring
      const left = (v.ring2.tc - now) / 1000, k = clamp(left / (Math.max(300, v.ring2.lead) / 1000), 0, 1);
      ring2.visible = true; ring2.position.set(opp.root.position.x, 0.02, opp.root.position.z);
      const r = 0.45 + 1.9 * k; ring2.scale.set(r, r, r);
      ring2.material.color.setHex(Math.abs(left * 1000) <= game.win.perfect ? 0x6dff8a : left < 0 ? 0xff6b6b : 0xffb36b);
    } else ring2.visible = false;
    if (pLife > 0) {
      pLife -= dt; parts.visible = pLife > 0; parts.material.opacity = clamp(pLife / 0.5, 0, 1);
      for (let i = 0; i < PN; i++) { pVel[i * 3 + 1] -= 9 * dt; for (let a = 0; a < 3; a++) pPos[i * 3 + a] += pVel[i * 3 + a] * dt; }
      parts.geometry.attributes.position.needsUpdate = true;
    }
    // camera: behind the bean, a little above; shakes after power shots
    shake = Math.max(0, shake - dt * 3);
    const jx = (Math.random() - 0.5) * shake * 0.2, jy = (Math.random() - 0.5) * shake * 0.2;
    if (preview) { bean.root.rotation.y = now * 0.0009; cam.position.set(bean.root.position.x, 1.0, bean.root.position.z + 3.6); cam.lookAt(bean.root.position.x, -0.3, bean.root.position.z); }
    else if (mode === 'match') { cam.position.set(bean.root.position.x * 0.5 + jx, 5.6 + jy, COURT.playerZ + 14.6); cam.lookAt(bean.root.position.x * 0.2, 0.6, -2.5); }
    else { cam.position.set(bean.root.position.x * 0.7 + jx, 3.9 + jy, COURT.playerZ + 7.4); cam.lookAt(bean.root.position.x * 0.35, 1.3, COURT.playerZ - 9); }
    if (game.target && mode === 'marathon') { targetMesh.visible = true; targetMesh.position.set(game.target.x, game.target.y, COURT.wallZ + 0.06); const k = 1 + 0.06 * Math.sin(now * 0.008); targetMesh.scale.set(k, k, 1); } else targetMesh.visible = false;
    if (waveT >= 0) {
      waveT += dt;
      const all = glbCrowd ? glbCrowd.children : crowdMeshes;
      all.forEach((o, i) => { if (o.userData.y0 === undefined) o.userData.y0 = o.position.y; const ph = waveT * 7 - (o.position.x + 9) * 0.45; o.position.y = o.userData.y0 + (ph > 0 && ph < Math.PI ? Math.sin(ph) * 0.7 : 0); });
      if (waveT > 4) { waveT = -1; all.forEach((o) => { o.position.y = o.userData.y0; }); }
    }
    renderer.render(scene, cam);
  }
  return {
    wave() { if (waveT < 0 && !REDUCE) waveT = 0; },
    render, resize,
    setHand(h) { hand = h === 'left' ? -1 : 1; },
    swing(ev) { swingT = 0; swingSide = ev.side === 'backhand' ? -1 : 1; },
    oppSwing(ev) { oSwingT = 0; oSide = ev && ev.side === 'backhand' ? -1 : 1; },
    /** 'marathon' (a wall at the far end) or 'match' (net, full court, an opponent). */
    setMode(m) {
      mode = m; preview = false; opp.root.visible = m === 'match';
      if (glb) roleVisible(m); else { wallGroup.visible = m === 'marathon'; netGroup.visible = m === 'match'; }
      setBallScale(m === 'match' ? 8 : BALL_SCALE); bean.root.position.set(0, 0, m === 'match' ? 12.6 : COURT.playerZ);
      if (!glb) { scene.fog.near = m === 'match' ? 45 : 25; scene.fog.far = m === 'match' ? 90 : 60; }
      cam.far = 260; cam.updateProjectionMatrix();
      cam.fov = innerWidth / innerHeight < 0.8 ? 62 : 50; cam.updateProjectionMatrix();
    },
    /** Dresses the player's Bean: {skin: '#rrggbb', hat: id|null, racket: id}. The skin works on both Beans; hats and rackets need gear.glb. */
    async setLook(l) {
      look = l; const mine = ++lookToken;
      if (bean.setColor) bean.setColor(parseInt(l.skin.slice(1), 16));
      for (const o of bean.gear || []) if (o.parent) o.parent.remove(o);
      bean.gear = []; bean.defaults = bean.defaults || [...bean.racket.children];
      bean.defaults.forEach((c) => { c.visible = true; });
      if (!l.hat && l.racket === 'classic') return 'default';
      try {
        const g = await loadGLB(GEAR_URL); if (mine !== lookToken) return 'stale';
        const add = (name, parent) => { const n = g.scene.getObjectByName(name); if (!n) return; const c = n.clone(true); parent.add(c); bean.gear.push(c); return c; };
        if (l.hat) add('Hat_' + l.hat, bean.root);
        if (l.racket !== 'classic' && add('Racket_' + l.racket, bean.racket)) bean.defaults.forEach((c) => { c.visible = false; });
        return 'gear';
      } catch (e) { console.warn('gear model unavailable:', e && e.message); return 'skin-only'; }
    },
    /** The wardrobe preview: the Bean turns on the spot, the camera comes close and the opponent is hidden. */
    setPreview(on) { preview = !!on; if (on) { opp.root.visible = false; } },
    setOppColor(c) { if (opp.setColor) opp.setColor(c); },
    get gearCount() { return (bean.gear || []).length; }, get courtSource() { return courtSource; }, get beanSource() { return beanSource; }, get courtMeta() { return courtMeta; }, get courtWarnings() { return courtWarnings; },
    /** Switches to court `id`: the Blender GLB when it loads, otherwise the procedural court. Never throws. */
    async useCourt(id) {
      let src = 'procedural';
      try {
        const g = await loadGLB(COURTS[id].url);
        let entry = courtScenes.get(id);
        if (!entry) {
          const root = g.scene; entry = { root, data: readCourt(root) };
          for (const n of entry.data.roles.sky) n.traverse((o) => { if (o.isMesh) { o.material = skyMat; o.renderOrder = -1; o.frustumCulled = false; } });
          const crowdMat = [0xff8a5b, 0x6bd0ff, 0xffd23f, 0xb48cff].map((c) => new THREE.MeshStandardMaterial({ color: c })), crowd = new THREE.Group();
          entry.data.crowd.forEach((p, i) => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8), crowdMat[i % 4]); m.scale.set(1, 1.3, 0.9); m.position.set(p.x, 0.4, p.z); m.userData.y0 = 0.4; crowd.add(m); });
          root.add(crowd); entry.crowd = crowd;
          courtScenes.set(id, entry);
        }
        glbCrowd = entry.crowd || null;
        if (glb && glb.root !== entry.root) scene.remove(glb.root);
        glb = { root: entry.root, ...entry.data }; if (!entry.root.parent) scene.add(entry.root);
        courtMeta = glb.info; courtWarnings = checkCourt(glb.info, { base: M.base, half: M.half, service: M.svc, net_height: 0.914, wall_z: COURT.wallZ });
        for (const w of courtWarnings) console.warn('court model differs from the game rules:', w);
        proc.floor.visible = false; proc.wallGroup.visible = false; proc.netGroup.visible = false;
        scene.background = new THREE.Color(glb.info.sky_horizon); scene.fog.color.set(glb.info.fog); scene.fog.near = 90; scene.fog.far = 230;
        roleVisible(mode); src = 'glb';
      } catch (e) {
        console.warn('court model unavailable, using the procedural court:', e && e.message);
        if (glb) { scene.remove(glb.root); glb = null; } glbCrowd = null;
        proc.floor.visible = true; proc.wallGroup.visible = mode === 'marathon'; proc.netGroup.visible = mode === 'match';
        scene.background = new THREE.Color(0x8fd0ff); scene.fog.color.set(0x8fd0ff); scene.fog.near = mode === 'match' ? 45 : 25; scene.fog.far = mode === 'match' ? 90 : 60;
        courtMeta = { ...readCourt({ userData: {}, children: [] }).info };
      }
      courtSource = src; return src;
    },
    /** Replaces the procedural Beans with the Blender Bean (shape keys, named parts). Never throws. */
    async upgradeBeans() {
      if (beanSource === 'glb') return 'glb';
      try {
        const g = await loadGLB(BEAN_URL);
        const make = (color) => {
          const root = g.scene.clone(true), find = (n) => { let r = null; root.traverse((o) => { if (o.name === n) r = o; }); return r; };
          const skins = [];
          root.traverse((o) => { if (o.isMesh && o.material && o.material.name === 'BeanSkin') { o.material = o.material.clone(); skins.push(o.material); } });
          const body = find('Bean_Body'), names = (body && body.geometry.morphAttributes.position) ? Object.keys(body.morphTargetDictionary || {}) : [];
          const b = { root, arm: find('ArmPivot'), racket: find('Racket'), body, squashIdx: body && body.morphTargetDictionary ? body.morphTargetDictionary.squash : 0, stretchIdx: body && body.morphTargetDictionary ? body.morphTargetDictionary.stretch : 1, setColor: (c) => skins.forEach((m) => m.color.setHex(c)) };
          if (!b.arm) throw new Error('Bean model has no ArmPivot'); b.setColor(color); return b;
        };
        const swap = (old, fresh) => { fresh.root.position.copy(old.root.position); fresh.root.rotation.copy(old.root.rotation); fresh.root.visible = old.root.visible; scene.remove(old.root); scene.add(fresh.root); return fresh; };
        bean = swap(bean, make(look ? parseInt(look.skin.slice(1), 16) : 0xff8a5b)); opp = swap(opp, make(0x6bd0ff));
        beanSource = 'glb'; if (look) this.setLook(look);
      } catch (e) { console.warn('Bean model unavailable, using the procedural Bean:', e && e.message); beanSource = 'procedural'; }
      return beanSource;
    },
    burst(color = 0xfff2a0, power = false) {
      const b = ball.position; for (let i = 0; i < PN; i++) { pPos.set([b.x, b.y, b.z], i * 3); pVel.set([(Math.random() - 0.5) * 5, Math.random() * 4, (Math.random() - 0.5) * 5], i * 3); }
      parts.material.color.setHex(color); pLife = 0.5; parts.visible = true; if (power && !REDUCE) shake = 1;
    },
    dispose() { renderer.dispose(); scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) { for (const m of [].concat(o.material)) { if (m.map) m.map.dispose(); m.dispose(); } } }); }
  };
}
