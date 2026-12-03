/* Three.js scene for Rally Beans (procedural for now: the Blender courts and Beans arrive in M5 and will
   replace these meshes, keeping this same API). Loaded lazily, only when a match starts.
   API: const w = await createWorld(canvas); w.render(game, now); w.swing(ev, hand); w.burst(color); w.resize(); w.dispose(). */
import * as THREE from '../../_vendor/three.module.js';
import { COURT } from './marathon.js';

const BALL_SCALE = 5;                       // the real ball is tiny at 14 m: draw it bigger
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function courtTexture() {
  const W = 1024, H = 2048, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  const X = (x) => ((x + 7) / 14) * W, Z = (z) => ((z + 6.5) / 20) * H;      // world -> texture (x: -7..7, z: -6.5..13.5)
  g.fillStyle = '#2f7a46'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#2b69a6'; g.fillRect(X(-5), Z(-6.5), X(5) - X(-5), Z(13.5) - Z(-6.5));
  g.fillStyle = '#2f79bb'; g.fillRect(X(-4.115), Z(-6.5), X(4.115) - X(-4.115), Z(11.885) - Z(-6.5));
  g.strokeStyle = '#fff'; g.lineWidth = 6; g.lineCap = 'square';
  const line = (x1, z1, x2, z2) => { g.beginPath(); g.moveTo(X(x1), Z(z1)); g.lineTo(X(x2), Z(z2)); g.stroke(); };
  line(-4.115, -6.5, -4.115, 11.885); line(4.115, -6.5, 4.115, 11.885); line(-4.115, 11.885, 4.115, 11.885);
  line(-4.115, 6.4, 4.115, 6.4); line(0, 0, 0, 6.4); line(-0.2, 11.885, 0.2, 11.885);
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
  return { root, arm, racket };
}

export async function createWorld(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x8fd0ff); scene.fog = new THREE.Fog(0x8fd0ff, 25, 60);
  const cam = new THREE.PerspectiveCamera(60, 1, 0.1, 100);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x5a7a5a, 1.1));
  const sun = new THREE.DirectionalLight(0xffffff, 1.4); sun.position.set(-4, 9, 6); scene.add(sun);

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 20), new THREE.MeshStandardMaterial({ map: courtTexture(), roughness: 0.9 }));
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, 3.5); scene.add(floor);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(COURT.wallHalf * 2, COURT.wallH), new THREE.MeshStandardMaterial({ map: wallTexture(), roughness: 0.95 }));
  wall.position.set(0, COURT.wallH / 2, COURT.wallZ - 0.02); scene.add(wall);
  for (const sx of [-1, 1]) { const post = new THREE.Mesh(new THREE.BoxGeometry(0.2, COURT.wallH + 0.3, 0.4), new THREE.MeshStandardMaterial({ color: 0x14212c })); post.position.set(sx * (COURT.wallHalf + 0.1), (COURT.wallH + 0.3) / 2, COURT.wallZ); scene.add(post); }
  // crowd of tiny beans behind the player (they do the wave in M6)
  const crowdMat = [0xff8a5b, 0x6bd0ff, 0xffd23f, 0xb48cff].map((c) => new THREE.MeshStandardMaterial({ color: c }));
  for (let i = 0; i < 28; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8), crowdMat[i % 4]); m.scale.set(1, 1.3, 0.9); m.position.set(-7.5 + (i % 14) * 1.15, 0.5 + Math.floor(i / 14) * 0.6, 14 + Math.floor(i / 14) * 0.8); scene.add(m); }

  const bean = makeBean(0xff8a5b); scene.add(bean.root); bean.root.position.set(0, 0, COURT.playerZ);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.0335 * BALL_SCALE, 16, 12), new THREE.MeshStandardMaterial({ color: 0xd8ff3c, emissive: 0x566b00, roughness: 0.6 }));
  ball.visible = false; scene.add(ball);
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.14, 16), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.35 }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.012; scene.add(shadow);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.92, 1, 40), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, side: THREE.DoubleSide }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.02; ring.visible = false; scene.add(ring);

  const TRAIL = 28, trailPos = new Float32Array(TRAIL * 3), trailGeo = new THREE.BufferGeometry();
  trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPos, 3));
  const trail = new THREE.Line(trailGeo, new THREE.LineBasicMaterial({ color: 0xffa040, transparent: true, opacity: 0.7 })); trail.frustumCulled = false; scene.add(trail);
  let trailN = 0;
  const PN = 24, parts = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ color: 0xfff2a0, size: 0.16, map: dotTexture(), alphaTest: 0.05, transparent: true, opacity: 0.9, depthWrite: false }));
  const pPos = new Float32Array(PN * 3), pVel = new Float32Array(PN * 3); parts.geometry.setAttribute('position', new THREE.BufferAttribute(pPos, 3)); parts.visible = false; parts.frustumCulled = false; scene.add(parts);
  let pLife = 0;

  let swingT = -1, swingSide = 1, hand = 1, lastNow = 0, shake = 0, flipX = 1;

  function resize() {
    const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false);
    cam.aspect = w / h; cam.fov = w / h < 0.8 ? 78 : w / h < 1.2 ? 66 : 54; cam.updateProjectionMatrix();
  }
  resize();

  function render(game, now) {
    const dt = Math.min(0.05, Math.max(0, (now - lastNow) / 1000)); lastNow = now;
    const v = game.view, b = v.ball;
    // bean runs to where the ball will be
    const tx = (v.phase === 'incoming' && v.contact) ? v.contact.x : bean.root.position.x;
    bean.root.position.x += clamp(tx - bean.root.position.x, -9 * dt, 9 * dt);
    flipX = hand; bean.arm.position.x = 0.38 * flipX; bean.arm.scale.x = flipX;
    // swing animation (0.32 s)
    if (swingT >= 0) {
      swingT += dt / 0.32; const k = Math.min(1, swingT), ease = Math.sin(k * Math.PI);
      bean.arm.rotation.y = swingSide * hand * (-1.1 + 2.2 * k); bean.arm.rotation.z = -0.2 + ease * 0.7; bean.root.rotation.y = swingSide * hand * (-0.5 + k) * 0.8;
      if (swingT >= 1.15) { swingT = -1; bean.arm.rotation.set(0, 0, 0); bean.root.rotation.y = 0; }
    } else bean.root.rotation.y *= 0.8;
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
    if (v.phase === 'incoming' && v.contact) {
      const left = (v.tc - now) / 1000, k = clamp(left / 1.1, 0, 1);
      ring.visible = true; ring.position.set(bean.root.position.x, 0.02, COURT.playerZ);
      const r = 0.45 + 1.9 * k; ring.scale.set(r, r, r);
      const near = Math.abs(left * 1000) <= game.win.perfect; ring.material.color.setHex(near ? 0x6dff8a : left < 0 ? 0xff6b6b : 0xffffff);
    } else ring.visible = false;
    if (pLife > 0) {
      pLife -= dt; parts.visible = pLife > 0; parts.material.opacity = clamp(pLife / 0.5, 0, 1);
      for (let i = 0; i < PN; i++) { pVel[i * 3 + 1] -= 9 * dt; for (let a = 0; a < 3; a++) pPos[i * 3 + a] += pVel[i * 3 + a] * dt; }
      parts.geometry.attributes.position.needsUpdate = true;
    }
    // camera: behind the bean, a little above; shakes after power shots
    shake = Math.max(0, shake - dt * 3);
    cam.position.set(bean.root.position.x * 0.7 + (Math.random() - 0.5) * shake * 0.2, 3.9 + (Math.random() - 0.5) * shake * 0.2, COURT.playerZ + 7.4);
    cam.lookAt(bean.root.position.x * 0.35, 1.3, COURT.playerZ - 9);
    renderer.render(scene, cam);
  }
  return {
    render, resize,
    setHand(h) { hand = h === 'left' ? -1 : 1; },
    swing(ev) { swingT = 0; swingSide = ev.side === 'backhand' ? -1 : 1; },
    burst(color = 0xfff2a0, power = false) {
      const b = ball.position; for (let i = 0; i < PN; i++) { pPos.set([b.x, b.y, b.z], i * 3); pVel.set([(Math.random() - 0.5) * 5, Math.random() * 4, (Math.random() - 0.5) * 5], i * 3); }
      parts.material.color.setHex(color); pLife = 0.5; parts.visible = true; if (power) shake = 1;
    },
    dispose() { renderer.dispose(); scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) { for (const m of [].concat(o.material)) { if (m.map) m.map.dispose(); m.dispose(); } } }); }
  };
}
