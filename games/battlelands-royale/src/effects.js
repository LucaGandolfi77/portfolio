/* Battlelands Royale - bullets with glowing tails and impact effects, pooled so nothing is allocated mid-game.
 * Meshes come from models/characters.json (props: bullet, rocket, flame, spark, ring, blast, puff). */
(function (root) {
  'use strict';

  function create(scene, opts) {
    const low = !!(opts && opts.lowEnd);
    const G = (n) => BattleChars.geometry(n);
    const addMat = (color) => new THREE.MeshBasicMaterial({ vertexColors: true, color, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false });

    const tracerMats = { player: addMat(0xffd54f), enemy: addMat(0xff5a36), sniper: addMat(0xa6ecff) };
    const rocketMat = new THREE.MeshBasicMaterial({ vertexColors: true });
    const flameMat = addMat(0xff9a2e);
    const sparkMats = { warm: addMat(0xffc860), hit: addMat(0xff5a4a), white: addMat(0xffffff) };

    const BULLET_Y = 2.55;
    const pools = { tracer: [], rocket: [] };
    const sparks = [], rings = [], puffs = [], blasts = [];
    const sparkFree = [], ringFree = [], puffFree = [], blastFree = [];

    // ---------------------------------------------------------------- bullets
    function bulletVisual(kind, isEnemy, speed) {
      if (kind === 'rocket') {
        const v = pools.rocket.pop() || (() => {
          const g = new THREE.Group();
          const body = new THREE.Mesh(G('rocket'), rocketMat);
          const flame = new THREE.Mesh(G('flame'), flameMat);
          body.frustumCulled = flame.frustumCulled = false;
          g.add(body); g.add(flame);
          g.userData.flame = flame;
          scene.add(g);
          return { obj: g, kind: 'rocket' };
        })();
        v.obj.visible = true; v.smokeT = 0;
        return v;
      }
      const v = pools.tracer.pop() || (() => {
        const m = new THREE.Mesh(G('bullet'), tracerMats.player);
        m.frustumCulled = false;
        scene.add(m);
        return { obj: m, kind: 'tracer' };
      })();
      const sniper = !isEnemy && speed > 1.1;
      v.obj.material = isEnemy ? tracerMats.enemy : sniper ? tracerMats.sniper : tracerMats.player;
      v.obj.scale.set(sniper ? 1.3 : 1, sniper ? 1.3 : 1, sniper ? 2.2 : 1 + Math.min(1.2, speed * 0.7));
      v.obj.visible = true;
      return v;
    }
    function bulletUpdate(v, x, z, vx, vz, dt) {
      v.obj.position.set(x, BULLET_Y, z);
      v.obj.rotation.y = Math.atan2(vx, vz);
      if (v.kind === 'rocket') {
        const f = v.obj.userData.flame;
        f.scale.set(1, 1, 0.8 + Math.random() * 0.6);
        v.smokeT -= dt;
        if (v.smokeT <= 0) { v.smokeT = 0.045; puff(x - Math.sin(v.obj.rotation.y) * 0.6, BULLET_Y, z - Math.cos(v.obj.rotation.y) * 0.6, 0.35, 0.55, 0x9e9e9e); }
      }
    }
    function bulletRelease(v) {
      v.obj.visible = false;
      pools[v.kind].push(v);
    }

    // -------------------------------------------------------------- particles
    function spark(x, y, z, vx, vy, vz, life, kind, size) {
      let s = sparkFree.pop();
      if (!s) {
        if (sparks.length >= (low ? 28 : 64)) return;
        const m = new THREE.Mesh(G('spark'), sparkMats.warm);
        m.rotation.order = 'YXZ'; m.frustumCulled = false;
        scene.add(m);
        s = { m };
      }
      s.m.material = sparkMats[kind] || sparkMats.warm;
      s.m.visible = true;
      s.m.position.set(x, y, z);
      s.vx = vx; s.vy = vy; s.vz = vz; s.life = s.max = life; s.size = size || 1;
      sparks.push(s);
    }
    function ring(x, y, z, r0, r1, life, color, flat) {
      let q = ringFree.pop();
      if (!q) {
        if (rings.length >= 8) return;
        q = { m: new THREE.Mesh(G('ring'), addMat(0xffffff)) };
        q.m.frustumCulled = false;
        scene.add(q.m);
      }
      q.m.material.color.set(color);
      q.m.visible = true;
      q.m.position.set(x, y, z);
      q.m.rotation.set(flat ? -Math.PI / 2 : 0, 0, 0);
      q.r0 = r0; q.r1 = r1; q.life = q.max = life; q.base = new THREE.Color(color);
      rings.push(q);
    }
    function puff(x, y, z, size, life, color) {
      let p = puffFree.pop();
      if (!p) {
        if (puffs.length >= (low ? 10 : 22)) return;
        p = { m: new THREE.Mesh(G('puff'), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false })) };
        p.m.frustumCulled = false;
        scene.add(p.m);
      }
      p.m.material.color.set(color);
      p.m.material.opacity = 0.7;
      p.m.visible = true;
      p.m.position.set(x, y, z);
      p.size = size; p.life = p.max = life;
      p.vy = 1.2 + Math.random();
      puffs.push(p);
    }
    function blast(x, y, z, radius) {
      let b = blastFree.pop();
      if (!b) {
        if (blasts.length >= 4) return;
        b = { m: new THREE.Mesh(G('blast'), addMat(0xff9a2e)) };
        b.m.frustumCulled = false;
        scene.add(b.m);
      }
      b.m.visible = true;
      b.m.position.set(x, y, z);
      b.radius = radius; b.life = b.max = 0.4;
      blasts.push(b);
    }

    // ----------------------------------------------------------------- impacts
    const rnd = (a) => (Math.random() - 0.5) * a;
    function impactWall(x, z, dx, dz) {
      const n = low ? 3 : 6;
      const l = Math.hypot(dx, dz) || 1;
      for (let i = 0; i < n; i++) spark(x, 2.4, z, -dx / l * (3 + Math.random() * 4) + rnd(5), 1.5 + Math.random() * 3, -dz / l * (3 + Math.random() * 4) + rnd(5), 0.28 + Math.random() * 0.15, 'warm', 0.8);
      puff(x, 2.2, z, 0.5, 0.45, 0xbdbdbd);
    }
    function impactBody(x, z, dx, dz, color) {
      const n = low ? 4 : 8;
      const l = Math.hypot(dx, dz) || 1;
      for (let i = 0; i < n; i++) spark(x, 2.3 + rnd(0.8), z, dx / l * (2 + Math.random() * 5) + rnd(5), 1 + Math.random() * 4, dz / l * (2 + Math.random() * 5) + rnd(5), 0.3 + Math.random() * 0.2, i % 2 ? 'hit' : 'white', 1);
      ring(x, 2.4, z, 0.2, 1.6, 0.22, color || 0xff5a4a, false);
    }
    function explosion(x, z, radius) {
      blast(x, 2.2, z, radius * 0.5);
      ring(x, 1.15, z, 0.5, radius * 1.1, 0.45, 0xffb74d, true);
      const n = low ? 8 : 16;
      for (let i = 0; i < n; i++) {
        const a = Math.random() * 6.283, sp = 4 + Math.random() * 8;
        spark(x, 2.2, z, Math.cos(a) * sp, 3 + Math.random() * 6, Math.sin(a) * sp, 0.5 + Math.random() * 0.3, 'warm', 1.4);
      }
      for (let i = 0; i < (low ? 3 : 6); i++) puff(x + rnd(radius), 2 + Math.random(), z + rnd(radius), 1.4 + Math.random(), 0.9, 0x8d8d8d);
    }

    // ------------------------------------------------------------------ update
    function update(dt) {
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.life -= dt;
        if (s.life <= 0) { s.m.visible = false; sparkFree.push(s); sparks.splice(i, 1); continue; }
        s.vy -= 16 * dt;
        const p = s.m.position;
        p.x += s.vx * dt; p.y += s.vy * dt; p.z += s.vz * dt;
        if (p.y < 1.05) { p.y = 1.05; s.vy *= -0.3; s.vx *= 0.6; s.vz *= 0.6; }
        s.m.rotation.y = Math.atan2(s.vx, s.vz);
        s.m.rotation.x = -Math.atan2(s.vy, Math.hypot(s.vx, s.vz));
        const k = s.life / s.max * s.size;
        s.m.scale.set(k, k, k * 1.6);
      }
      for (let i = rings.length - 1; i >= 0; i--) {
        const q = rings[i];
        q.life -= dt;
        if (q.life <= 0) { q.m.visible = false; ringFree.push(q); rings.splice(i, 1); continue; }
        const t = 1 - q.life / q.max;
        const r = q.r0 + (q.r1 - q.r0) * (1 - (1 - t) * (1 - t));
        q.m.scale.set(r, r, r);
        q.m.material.color.copy(q.base).multiplyScalar(1 - t);
      }
      for (let i = puffs.length - 1; i >= 0; i--) {
        const p = puffs[i];
        p.life -= dt;
        if (p.life <= 0) { p.m.visible = false; puffFree.push(p); puffs.splice(i, 1); continue; }
        const t = 1 - p.life / p.max;
        p.m.position.y += p.vy * dt * (1 - t);
        const sc = p.size * (0.5 + t);
        p.m.scale.set(sc, sc, sc);
        p.m.material.opacity = 0.7 * (1 - t);
      }
      for (let i = blasts.length - 1; i >= 0; i--) {
        const b = blasts[i];
        b.life -= dt;
        if (b.life <= 0) { b.m.visible = false; blastFree.push(b); blasts.splice(i, 1); continue; }
        const t = 1 - b.life / b.max;
        const sc = b.radius * (0.4 + t * 1.1);
        b.m.scale.set(sc, sc, sc);
        b.m.material.color.setRGB(1, 0.6, 0.18).multiplyScalar(1 - t * t);
      }
    }

    return { bulletVisual, bulletUpdate, bulletRelease, impactWall, impactBody, explosion, puff, spark, update, BULLET_Y };
  }

  root.BattleFx = { create };
})(typeof self !== 'undefined' ? self : this);
