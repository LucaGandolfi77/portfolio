/* Small effects on top of the scene: the ball's trail, footprints, sand puffs, confetti, and the two marks on the sand
   (where the ball will land, where the player is aiming). All pools have a fixed size: nothing is allocated while playing. */
import * as THREE from '../../_vendor/three.module.js';

const canvasTex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
const flat = (tex, color, opacity = 1) => new THREE.MeshBasicMaterial({ map: tex, color, transparent: true, opacity, depthWrite: false, fog: false, toneMapped: false });

export function createFx(scene) {
  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), o3 = new THREE.Object3D(), col = new THREE.Color();

  /* ---- trail: a ribbon turned to the camera */
  const N = 22, pos = new Float32Array(N * 6), cols = new Float32Array(N * 8), idx = []; for (let i = 0; i < N - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); tg.setAttribute('color', new THREE.BufferAttribute(cols, 4)); tg.setIndex(idx);
  const trailMesh = new THREE.Mesh(tg, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, toneMapped: false })); trailMesh.frustumCulled = false; scene.add(trailMesh);
  const hist = []; let heat = 0, power = 0;
  function trail(p, cam) {
    if (!p) { hist.length = 0; trailMesh.visible = false; return; }
    const h0 = hist[0]; if (h0 && Math.hypot(h0[0] - p[0], h0[1] - p[1], h0[2] - p[2]) > 2.5) hist.length = 0;
    hist.unshift([p[0], p[1], p[2]]); if (hist.length > N) hist.length = N;
    trailMesh.visible = hist.length > 2 && power > 0.02; if (!trailMesh.visible) return;
    for (let i = 0; i < N; i++) {
      const a = hist[Math.min(i, hist.length - 1)], b = hist[Math.min(i + 1, hist.length - 1)], k = 1 - i / (N - 1), w = 0.1 * k * (0.6 + power * 0.6);
      tmp.set(a[0] - b[0], a[1] - b[1], a[2] - b[2]); tmp2.set(cam.position.x - a[0], cam.position.y - a[1], cam.position.z - a[2]); tmp.cross(tmp2); if (tmp.lengthSq() < 1e-8) tmp.set(1, 0, 0); tmp.normalize().multiplyScalar(w);
      pos.set([a[0] + tmp.x, a[1] + tmp.y, a[2] + tmp.z, a[0] - tmp.x, a[1] - tmp.y, a[2] - tmp.z], i * 6);
      const al = i >= hist.length ? 0 : k * k * 0.75 * power, g = heat ? 0.35 + 0.55 * k : 1, bl = heat ? 0.08 + 0.2 * k * k : 1; cols.set([1, g, bl, al, 1, g, bl, al], i * 8);
    }
    tg.attributes.position.needsUpdate = tg.attributes.color.needsUpdate = true;
  }

  /* ---- footprints and slide marks: the oldest one is reused */
  const PR = 180, printTex = canvasTex(32, 48, (g) => { const r = g.createRadialGradient(16, 24, 2, 16, 24, 15); r.addColorStop(0, 'rgba(70,45,20,.75)'); r.addColorStop(0.7, 'rgba(80,52,24,.4)'); r.addColorStop(1, 'rgba(90,60,30,0)'); g.translate(0, -12); g.scale(1, 1.5); g.fillStyle = r; g.fillRect(0, 0, 32, 48); });
  const pg = new THREE.PlaneGeometry(1, 1); pg.rotateX(-Math.PI / 2); const prints = new THREE.InstancedMesh(pg, flat(printTex, 0xffffff, 0.5), PR); prints.frustumCulled = false; prints.renderOrder = -3; scene.add(prints);
  o3.scale.setScalar(0); o3.updateMatrix(); for (let i = 0; i < PR; i++) prints.setMatrixAt(i, o3.matrix); let pi = 0;
  function print(x, z, ry, sx = 0.17, sz = 0.36) { o3.position.set(x, 0.008 + (pi % 7) * 0.0004, z); o3.rotation.set(0, ry, 0); o3.scale.set(sx, 1, sz); o3.updateMatrix(); prints.setMatrixAt(pi, o3.matrix); prints.instanceMatrix.needsUpdate = true; pi = (pi + 1) % PR; }

  /* ---- sand puffs */
  const puffTex = canvasTex(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 1, 32, 32, 31); r.addColorStop(0, 'rgba(255,255,255,.95)'); r.addColorStop(0.45, 'rgba(255,255,255,.5)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
  const puffs = []; const puffCol = new THREE.Color(0xf3dcae);
  for (let i = 0; i < 40; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, color: puffCol, transparent: true, depthWrite: false })); s.visible = false; scene.add(s); puffs.push({ s, life: 0, max: 1, v: new THREE.Vector3(), grain: false }); }
  function puff(x, z, n = 10, k = 1) {
    for (const p of puffs) {
      if (n <= 0) break; if (p.life > 0) continue; n--;
      const a = Math.random() * Math.PI * 2, sp = (0.5 + Math.random() * 1.4) * k; p.grain = n % 3 !== 0; p.life = p.max = p.grain ? 0.55 + Math.random() * 0.3 : 0.8;
      p.v.set(Math.cos(a) * sp, (p.grain ? 1.8 + Math.random() * 2.2 : 0.5 + Math.random() * 0.6) * k, Math.sin(a) * sp); p.s.position.set(x, 0.08, z); p.s.scale.setScalar(p.grain ? 0.07 : 0.28); p.s.visible = true;
    }
  }

  /* ---- confetti */
  const CN = 140, conf = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.11, 0.07), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false }), CN), cs = []; conf.visible = false; conf.frustumCulled = false; scene.add(conf);
  for (let i = 0; i < CN; i++) { conf.setColorAt(i, col.set(['#ff5a3c', '#ffc83d', '#3ec6e0', '#2fbf8f', '#ffffff', '#f07ab8'][i % 6])); cs.push({ p: new THREE.Vector3(), v: new THREE.Vector3(), r: 0 }); }
  let confT = 0;
  function confetti(x = 0, z = 0) { confT = 6; conf.visible = true; for (const c of cs) { c.p.set(x + (Math.random() - 0.5) * 9, 4 + Math.random() * 6, z + (Math.random() - 0.5) * 7); c.v.set((Math.random() - 0.5) * 1.2, -0.7 - Math.random() * 0.9, (Math.random() - 0.5) * 1.2); c.r = Math.random() * 6; } }

  /* ---- marks on the sand */
  const ringTex = canvasTex(128, 128, (g) => { g.lineWidth = 9; g.strokeStyle = '#fff'; g.beginPath(); g.arc(64, 64, 54, 0, 7); g.stroke(); g.globalAlpha = 0.28; g.fillStyle = '#fff'; g.beginPath(); g.arc(64, 64, 50, 0, 7); g.fill(); });
  const aimTex = canvasTex(128, 128, (g) => { g.lineWidth = 8; g.strokeStyle = '#fff'; for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(64, 64, 52, i * Math.PI / 2 + 0.25, i * Math.PI / 2 + 1.32); g.stroke(); } g.beginPath(); g.moveTo(64, 44); g.lineTo(64, 84); g.moveTo(44, 64); g.lineTo(84, 64); g.stroke(); });
  const mark = (tex, color) => { const m = new THREE.Mesh(pg, flat(tex, color)); m.visible = false; m.renderOrder = -2; scene.add(m); return m; };
  const land = mark(ringTex, '#ffffff'), aims = [0, 1, 2].map(() => mark(aimTex, '#ffc83d'));
  /** Where the ball will come down: {x, z, k (seconds left), mine}. null hides it. */
  function landing(m) { land.visible = !!m; if (!m) return; const s = 0.55 + Math.min(1.4, m.k) * 0.9; land.position.set(m.x, 0.022, m.z); land.scale.set(s, 1, s); land.material.color.set(m.mine ? '#ffc83d' : '#ffffff'); land.material.opacity = 0.35 + 0.5 * Math.max(0, 1 - m.k); }
  /** The spots an attack or a serve can go to; the chosen one is bright. list: [[x, z], ...], on: index. */
  function aiming(list, on = -1, t = 0) { aims.forEach((m, i) => { const p = list?.[i]; m.visible = !!p; if (!p) return; const s = i === on ? 1.7 + Math.sin(t * 9) * 0.12 : 1.05; m.position.set(p[0], 0.026, p[1]); m.rotation.y = i === on ? t * 1.5 : 0; m.scale.set(s, 1, s); m.material.opacity = i === on ? 1 : 0.42; m.material.color.set(i === on ? '#ffc83d' : '#ffffff'); }); }

  function step(dt) {
    power = Math.max(0, power - dt * 0.55);
    for (const p of puffs) {
      if (p.life <= 0) continue; p.life -= dt; if (p.grain) p.v.y -= 7 * dt; else p.v.multiplyScalar(1 - 2.2 * dt);
      p.s.position.addScaledVector(p.v, dt); if (p.s.position.y < 0.03) p.s.position.y = 0.03; if (!p.grain) p.s.scale.addScalar(dt * 1.1); p.s.material.opacity = Math.max(0, p.life / p.max) * (p.grain ? 0.95 : 0.5); if (p.life <= 0) p.s.visible = false;
    }
    if (confT > 0) {
      confT -= dt; if (confT <= 0) conf.visible = false;
      cs.forEach((c, i) => { c.r += dt * 5; c.p.addScaledVector(c.v, dt); c.p.x += Math.sin(c.r) * dt * 0.6; if (c.p.y < 0.03) { c.p.y = 0.03; c.r -= dt * 5; } o3.position.copy(c.p); o3.rotation.set(c.p.y <= 0.03 ? Math.PI / 2 : c.r, c.r * 0.7, 0); o3.scale.setScalar(Math.min(1, confT)); o3.updateMatrix(); conf.setMatrixAt(i, o3.matrix); }); conf.instanceMatrix.needsUpdate = true;
    }
  }
  return { trail, print, puff, confetti, landing, aiming, step, setTrail(k, hot = false) { power = Math.max(power, k); heat = hot ? 1 : 0; }, puffColor: (c) => { for (const p of puffs) p.s.material.color.set(c); }, clear() { hist.length = 0; power = 0; landing(null); aiming(null); confT = 0; conf.visible = false; } };
}
