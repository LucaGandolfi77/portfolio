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
  const sparks = new T.Points(sparkGeo, new T.PointsMaterial({ map: glowTexture(), color: 0xffd36a, size: 0.2, transparent: true, blending: T.AdditiveBlending, depthWrite: false }));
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
  const beamGold = beamMat.color.getHex();
  function sunBeam(x0, y, z0, x1, z1, color = beamGold) {
    beamMat.color.setHex(color);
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
      s.material.color.setHex(q.kind === 'isfet' || q.kind === 'fire_arrow' ? 0xff5a2a : q.kind === 'arrow' ? 0xfff0c0 : q.kind === 'venom' ? 0x8aff6a : 0xffe070);
      s.scale.setScalar(q.kind === 'isfet' ? 1.4 : q.kind === 'arrow' ? 0.45 : q.kind === 'fire_arrow' ? 0.7 : 1.1);
    }
  }

  /* sword arcs: a crescent of light along the swing, bright at the leading edge */
  const arcTex = (() => {
    const c = document.createElement('canvas'); c.width = 128; c.height = 32;
    const g = c.getContext('2d');
    const h = g.createLinearGradient(0, 0, 128, 0);
    h.addColorStop(0, 'rgba(255,220,140,0)'); h.addColorStop(0.75, 'rgba(255,236,180,0.55)'); h.addColorStop(1, 'rgba(255,255,240,1)');
    g.fillStyle = h; g.fillRect(0, 0, 128, 32);
    const v = g.createLinearGradient(0, 0, 0, 32);
    v.addColorStop(0, 'rgba(0,0,0,1)'); v.addColorStop(0.55, 'rgba(0,0,0,0.2)'); v.addColorStop(1, 'rgba(0,0,0,0)');
    g.globalCompositeOperation = 'destination-out'; g.fillStyle = v; g.fillRect(0, 0, 128, 32);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
  })();
  const arcGeo = (() => {
    const seg = 24, a0 = -1.25, a1 = 1.25, r0 = 1.0, r1 = 2.35;
    const posA = [], uv = [], idx = [];
    for (let i = 0; i <= seg; i++) {
      const u = i / seg, a = a0 + (a1 - a0) * u;
      posA.push(Math.sin(a) * r0, 0, Math.cos(a) * r0, Math.sin(a) * r1, 0, Math.cos(a) * r1);
      uv.push(u, 0, u, 1);
      if (i < seg) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(posA, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    return g;
  })();
  const arcs = Array.from({ length: 4 }, () => {
    const holder = new T.Group();
    const m = new T.Mesh(arcGeo, new T.MeshBasicMaterial({ map: arcTex, color: 0xffe2a0, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false }));
    holder.add(m);
    holder.visible = false;
    holder.userData = { t: 0, life: 0, spin: 0, mesh: m };
    group.add(holder);
    return holder;
  });
  /* kind: 'light' (diagonal, side = ±1), 'heavy' (vertical), 'riposte' (wide and white) */
  function slash(x, y, z, yaw, kind = 'light', side = 1) {
    const h = arcs.find(a => !a.visible) || arcs[0];
    h.visible = true; h.position.set(x, y, z);
    h.rotation.set(0, yaw, 0);
    const m = h.userData.mesh;
    m.rotation.set(0, 0, 0);
    if (kind === 'heavy') m.rotation.set(0, 0, Math.PI / 2);
    else m.rotation.set(0, 0, side * 0.45);
    m.scale.setScalar(kind === 'riposte' ? 1.25 : kind === 'heavy' ? 1.1 : 0.9);
    m.material.color.setHex(kind === 'riposte' ? 0xffffff : 0xffe2a0);
    h.userData.t = 0; h.userData.life = kind === 'heavy' ? 0.24 : 0.17; h.userData.spin = (kind === 'heavy' ? 1 : -side) * 1.2;
  }

  /* sand kicked up by heavy blows and slams: soft sprites, normal blending */
  const dustMat = () => new T.SpriteMaterial({ map: glowTexture(), color: 0xd9bf8c, transparent: true, opacity: 0, depthWrite: false });
  const dusts = Array.from({ length: 24 }, () => {
    const s = new T.Sprite(dustMat());
    s.visible = false; s.userData = { t: 0, life: 1, size: 1, vx: 0, vz: 0 };
    group.add(s);
    return s;
  });
  function dust(x, y, z, n = 6, spread = 1) {
    for (let k = 0; k < n; k++) {
      const s = dusts.find(d => !d.visible) || dusts[k % dusts.length];
      const a = Math.random() * Math.PI * 2;
      s.visible = true; s.position.set(x + Math.cos(a) * 0.3 * spread, y + 0.25, z + Math.sin(a) * 0.3 * spread);
      Object.assign(s.userData, { t: 0, life: 0.7 + Math.random() * 0.5, size: (0.8 + Math.random() * 0.8) * spread, vx: Math.cos(a) * 1.4 * spread, vz: Math.sin(a) * 1.4 * spread });
    }
  }

  /* Ka: motes of light that rise from a fallen enemy and stream into the player */
  const motes = Array.from({ length: 40 }, () => {
    const s = glowSprite(0xffd86a, 0.35, 0);
    s.visible = false;
    s.userData = { t: 0, life: 1, x0: 0, y0: 0, z0: 0, ox: 0, oz: 0 };
    group.add(s);
    return s;
  });
  let moteTarget = null;
  function kaMotes(x, y, z, n, target) {
    moteTarget = target;
    for (let k = 0; k < n; k++) {
      const s = motes.find(m => !m.visible) || motes[k % motes.length];
      s.visible = true;
      Object.assign(s.userData, { t: -k * 0.03, life: 0.9 + Math.random() * 0.3, x0: x, y0: y, z0: z, ox: (Math.random() - 0.5) * 2.4, oz: (Math.random() - 0.5) * 2.4 });
      s.position.set(x, y, z);
    }
  }

  return {
    group, flash, spray, sunBeam, ring, syncProjectiles, markers, slash, dust, kaMotes,
    update(dt) {
      for (const h of arcs) {
        if (!h.visible) continue;
        const u = h.userData;
        u.t += dt;
        const k = u.t / u.life;
        if (k >= 1) { h.visible = false; continue; }
        h.userData.mesh.rotation.y = u.spin * (k - 0.5);
        h.userData.mesh.material.opacity = Math.sin(Math.min(1, k * 1.6) * Math.PI * 0.5) * (1 - k) * 1.6;
      }
      for (const s of dusts) {
        if (!s.visible) continue;
        const u = s.userData;
        u.t += dt;
        const k = u.t / u.life;
        if (k >= 1) { s.visible = false; continue; }
        s.position.x += u.vx * dt * (1 - k); s.position.z += u.vz * dt * (1 - k); s.position.y += dt * 0.5;
        s.scale.setScalar(u.size * (0.5 + k));
        s.material.opacity = 0.55 * (1 - k);
      }
      for (const s of motes) {
        if (!s.visible) continue;
        const u = s.userData;
        u.t += dt;
        if (u.t < 0) continue;
        const k = Math.min(1, u.t / u.life);
        const tx = moteTarget ? moteTarget.x : u.x0, ty = moteTarget ? moteTarget.y + 1.2 : u.y0, tz = moteTarget ? moteTarget.z : u.z0;
        const e = k * k * (3 - 2 * k), lift = Math.sin(k * Math.PI) * 1.6;
        s.position.set(u.x0 + u.ox * Math.sin(k * Math.PI) + (tx - u.x0) * e, u.y0 + lift + (ty - u.y0) * e, u.z0 + u.oz * Math.sin(k * Math.PI) + (tz - u.z0) * e);
        s.material.opacity = Math.min(1, k * 4) * (k < 0.9 ? 1 : (1 - k) * 10);
        if (k >= 1) s.visible = false;
      }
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
