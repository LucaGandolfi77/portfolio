/* Effects: glow sprites (the cheap bloom), sparks, solar flashes, sun beams, projectiles and
   rings. Everything is pooled and allocated once. */
import * as T from '../../vendor/three.js';

let glowTex = null;
export function glowTexture() {
  if (glowTex) return glowTex;
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,255,240,1)'); r.addColorStop(0.2, 'rgba(255,230,160,0.8)');
  r.addColorStop(0.5, 'rgba(255,190,80,0.25)'); r.addColorStop(1, 'rgba(255,170,40,0)');
  g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  glowTex = new T.CanvasTexture(c);
  glowTex.colorSpace = T.SRGBColorSpace;
  return glowTex;
}

export function glowSprite(color = 0xffd27a, size = 2, opacity = 0.9) {
  const s = new T.Sprite(new T.SpriteMaterial({ map: glowTexture(), color, transparent: true, opacity, blending: T.AdditiveBlending, depthWrite: false, fog: false }));
  s.scale.setScalar(size);
  s.renderOrder = 5;
  return s;
}

export function createFx(scene) {
  const group = new T.Group();
  scene.add(group);

  /* pooled flashes: sprites that grow and fade */
  const flashes = Array.from({ length: 24 }, () => {
    const s = glowSprite(0xffffff, 1, 0);
    s.visible = false;
    s.userData = { t: 0, life: 0, size: 1, op: 1 };
    group.add(s);
    return s;
  });
  function flash(x, y, z, color = 0xffe08a, size = 2, life = 0.35, op = 1) {
    const s = flashes.find(f => !f.visible) || flashes[0];
    s.visible = true; s.position.set(x, y, z);
    s.material.color.setHex(color);
    s.userData.t = 0; s.userData.life = life; s.userData.size = size; s.userData.op = op;
    return s;
  }

  /* sparks: one Points cloud, each spark has a velocity */
  const N = 160;
  const pos = new Float32Array(N * 3), vel = new Float32Array(N * 3), life = new Float32Array(N);
  const sparkGeo = new T.BufferGeometry();
  sparkGeo.setAttribute('position', new T.BufferAttribute(pos, 3));
  const sparks = new T.Points(sparkGeo, new T.PointsMaterial({ color: 0xffd36a, size: 0.09, transparent: true, blending: T.AdditiveBlending, depthWrite: false }));
  sparks.frustumCulled = false;
  group.add(sparks);
  let sparkHead = 0;
  for (let i = 0; i < N; i++) pos[i * 3 + 1] = -999;
  function spray(x, y, z, n = 14, speed = 5) {
    for (let k = 0; k < n; k++) {
      const i = sparkHead; sparkHead = (sparkHead + 1) % N;
      pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
      vel[i * 3] = (Math.random() - 0.5) * speed; vel[i * 3 + 1] = Math.random() * speed * 0.8; vel[i * 3 + 2] = (Math.random() - 0.5) * speed;
      life[i] = 0.4 + Math.random() * 0.4;
    }
  }

  /* sun beams (Uly-Ses) */
  const beamMat = new T.MeshBasicMaterial({ color: 0xffe9a0, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false });
  const beam = new T.Mesh(new T.CylinderGeometry(0.7, 0.7, 1, 12, 1, true), beamMat);
  beam.visible = false;
  group.add(beam);
  let beamT = 0;
  const up = new T.Vector3(0, 1, 0), dir = new T.Vector3();
  function sunBeam(x0, y, z0, x1, z1) {
    dir.set(x1 - x0, 0, z1 - z0);
    const len = dir.length();
    dir.normalize();
    beam.position.set((x0 + x1) / 2, y, (z0 + z1) / 2);
    beam.quaternion.setFromUnitVectors(up, dir);
    beam.scale.set(1, len, 1);
    beam.visible = true; beamT = 0.45;
  }

  /* expanding rings (Utterance of Ra, slams, pulses) */
  const rings = Array.from({ length: 6 }, () => {
    const m = new T.Mesh(new T.RingGeometry(0.85, 1, 40), new T.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide }));
    m.rotation.x = -Math.PI / 2;
    m.visible = false;
    m.userData = { t: 0, life: 0, r: 1 };
    group.add(m);
    return m;
  });
  function ring(x, y, z, radius, color = 0xffe08a, life = 0.5) {
    const m = rings.find(r => !r.visible) || rings[0];
    m.visible = true; m.position.set(x, y + 0.08, z);
    m.material.color.setHex(color);
    m.userData.t = 0; m.userData.life = life; m.userData.r = radius;
    return m;
  }

  /* telegraph markers: a warning disc under the attacker while it winds up */
  const markers = Array.from({ length: 8 }, () => {
    const m = new T.Mesh(new T.CircleGeometry(1, 32), new T.MeshBasicMaterial({ color: 0xff7a2a, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending }));
    m.rotation.x = -Math.PI / 2; m.visible = false;
    group.add(m);
    return m;
  });

  /* projectile visuals mirror world.projectiles by index */
  const shots = [];
  function syncProjectiles(list) {
    while (shots.length < list.length) {
      const s = glowSprite(0xffc040, 1.2, 1);
      s.visible = false;
      group.add(s);
      shots.push(s);
    }
    for (let i = 0; i < list.length; i++) {
      const q = list[i], s = shots[i];
      s.visible = q.on;
      if (!q.on) continue;
      s.position.set(q.x, q.y, q.z);
      s.material.color.setHex(q.kind === 'isfet' ? 0xff5a2a : 0xffe070);
      s.scale.setScalar(q.kind === 'isfet' ? 1.4 : 1.1);
    }
  }

  return {
    group, flash, spray, sunBeam, ring, syncProjectiles, markers,
    update(dt) {
      for (const s of flashes) {
        if (!s.visible) continue;
        const u = s.userData;
        u.t += dt;
        const k = u.t / u.life;
        if (k >= 1) { s.visible = false; continue; }
        s.scale.setScalar(u.size * (0.6 + k * 0.8));
        s.material.opacity = u.op * (1 - k);
      }
      for (let i = 0; i < N; i++) {
        if (life[i] <= 0) continue;
        life[i] -= dt;
        vel[i * 3 + 1] -= 9 * dt;
        pos[i * 3] += vel[i * 3] * dt; pos[i * 3 + 1] += vel[i * 3 + 1] * dt; pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
        if (life[i] <= 0) pos[i * 3 + 1] = -999;
      }
      sparkGeo.attributes.position.needsUpdate = true;
      if (beam.visible) {
        beamT -= dt;
        beamMat.opacity = Math.max(0, beamT / 0.45) * 0.9;
        if (beamT <= 0) beam.visible = false;
      }
      for (const m of rings) {
        if (!m.visible) continue;
        const u = m.userData;
        u.t += dt;
        const k = u.t / u.life;
        if (k >= 1) { m.visible = false; continue; }
        m.scale.setScalar(Math.max(0.01, u.r * k));
        m.material.opacity = 0.9 * (1 - k);
      }
    },
  };
}
