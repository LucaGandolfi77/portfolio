/* Battlelands Royale - runtime for the Blender-built characters (models/characters.json).
 *
 * Needs the global THREE (r128). Rigs are six small meshes (hips, torso+head, two arms, two legs) plus a gun,
 * posed every frame from the baked Blender clips: idle / walk / run loop, aim holds the gun up, and the
 * one-shots shoot, punch, hit_front, hit_back and death are layered on top. No glTF loader, no skinning.
 */
(function (root) {
  'use strict';

  let data = null;
  const meshData = {};
  const geoCache = new Map();
  let loadPromise = null;

  function b64ToBuffer(b64) {
    const bin = atob(b64);
    const u8 = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    return u8.buffer;
  }

  function decode(json) {
    data = json;
    const q = json.quant;
    const all = Object.assign({}, json.meshes, json.props);
    for (const k of Object.keys(all)) {
      const m = all[k];
      const i16 = new Int16Array(b64ToBuffer(m.pos));
      const pos = new Float32Array(i16.length);
      for (let i = 0; i < i16.length; i++) pos[i] = i16[i] / q;
      meshData[k] = { pos, col: new Uint8Array(b64ToBuffer(m.col)) };
    }
    for (const c of Object.values(json.clips)) {
      c.data = {};
      for (const part of Object.keys(c.tracks)) c.data[part] = new Float32Array(b64ToBuffer(c.tracks[part]));
      c.duration = c.frames / c.fps;
    }
  }

  function load(url) {
    if (!loadPromise) {
      loadPromise = fetch(url).then((r) => { if (!r.ok) throw new Error('characters.json ' + r.status); return r.json(); })
        .then((j) => { decode(j); return true; });
      loadPromise.catch(() => {});
    }
    return loadPromise;
  }

  /** Geometry for one mesh; the two sentinel colours become the skin colour (cached per colour). */
  function geometry(name, team) {
    const key = name + '|' + (team == null ? '' : team);
    let g = geoCache.get(key);
    if (g) return g;
    const src = meshData[name];
    g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(src.pos, 3));
    let col = src.col;
    if (team != null) {
      col = new Uint8Array(src.col.length);
      const tr = (team >> 16) & 255, tg = (team >> 8) & 255, tb = team & 255;
      for (let i = 0; i < col.length; i += 3) {
        const r = src.col[i], gg = src.col[i + 1], b = src.col[i + 2];
        if (r === 255 && gg === 0 && b === 255) { col[i] = tr; col[i + 1] = tg; col[i + 2] = tb; }
        else if (r === 128 && gg === 0 && b === 128) { col[i] = tr * 0.62; col[i + 1] = tg * 0.62; col[i + 2] = tb * 0.62; }
        else { col[i] = r; col[i + 1] = gg; col[i + 2] = b; }
      }
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3, true));
    g.computeVertexNormals();     // non-indexed -> flat shading
    g.computeBoundingSphere();
    geoCache.set(key, g);
    return g;
  }

  // ---- pose maths (7 floats per part: x y z qx qy qz qw)
  const PARTS = ['hips', 'torso', 'armL', 'armR', 'legL', 'legR'];
  const UPPER = ['torso', 'armL', 'armR'];

  function sampleInto(out, clip, part, time) {
    const tr = clip.data[part];
    if (!tr) return false;
    const n = clip.frames;
    let f = time * clip.fps;
    let i0, i1, a;
    if (clip.loop) { f = ((f % n) + n) % n; i0 = Math.floor(f); i1 = (i0 + 1) % n; a = f - i0; }
    else { if (f >= n - 1) { i0 = i1 = n - 1; a = 0; } else { i0 = Math.floor(f); i1 = i0 + 1; a = f - i0; } }
    const o0 = i0 * 7, o1 = i1 * 7;
    for (let k = 0; k < 3; k++) out[k] = tr[o0 + k] + (tr[o1 + k] - tr[o0 + k]) * a;
    let dot = 0;
    for (let k = 3; k < 7; k++) dot += tr[o0 + k] * tr[o1 + k];
    const s = dot < 0 ? -1 : 1;
    let l = 0;
    for (let k = 3; k < 7; k++) { out[k] = tr[o0 + k] + (s * tr[o1 + k] - tr[o0 + k]) * a; l += out[k] * out[k]; }
    l = 1 / Math.sqrt(l);
    for (let k = 3; k < 7; k++) out[k] *= l;
    return true;
  }

  function mixInto(dst, src, w) {
    if (w <= 0) return;
    if (w >= 1) { for (let k = 0; k < 7; k++) dst[k] = src[k]; return; }
    for (let k = 0; k < 3; k++) dst[k] += (src[k] - dst[k]) * w;
    let dot = 0;
    for (let k = 3; k < 7; k++) dot += dst[k] * src[k];
    const s = dot < 0 ? -1 : 1;
    let l = 0;
    for (let k = 3; k < 7; k++) { dst[k] += (s * src[k] - dst[k]) * w; l += dst[k] * dst[k]; }
    l = 1 / Math.sqrt(l);
    for (let k = 3; k < 7; k++) dst[k] *= l;
  }

  const smooth = (x) => { x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); };

  const GUN_SCALE = { pistol: 0.7, smg: 0.85, rifle: 1.0, shotgun: 1.05, sniper: 1.4, launcher: 1.25 };
  const WEAPON_CLASS = {
    peacemaker: 'pistol', peacemakerLegendary: 'pistol', smg: 'smg', smgLegendary: 'smg', assaultRifle: 'rifle', assaultRifleLegendary: 'rifle',
    scar: 'rifle', minigun: 'rifle', shotgun: 'shotgun', shotgunLegendary: 'shotgun', doubleShotgun: 'shotgun',
    sniper: 'sniper', kar99: 'sniper', kar99Legendary: 'sniper', bazooka: 'launcher', quadzooka: 'launcher',
  };

  let flashMat = null;

  /**
   * opts: { variant: 'player'|'rusher'|'gunner'|'sniper', team: 0xRRGGBB, golden: bool, shadows: bool, goldMaterial }
   */
  function createRig(opts) {
    const team = opts.team;
    const variant = opts.variant || 'gunner';
    const group = new THREE.Group();
    const mat = opts.golden && opts.goldMaterial ? opts.goldMaterial.clone() : new THREE.MeshLambertMaterial({ vertexColors: true });
    const baseEmissive = mat.emissive ? mat.emissive.clone() : new THREE.Color(0);
    const baseEmissiveI = mat.emissiveIntensity == null ? 1 : mat.emissiveIntensity;

    const parts = {};
    const mk = (name, meshName) => {
      const m = new THREE.Mesh(geometry(meshName, team), mat);
      m.castShadow = !!opts.shadows && (name === 'torso' || name === 'legL' || name === 'legR');
      parts[name] = m;
      return m;
    };
    parts.hips = new THREE.Group();
    mk('torso', 'torso_' + variant); mk('armL', 'armL'); mk('armR', 'armR'); mk('gun', 'gun'); mk('legL', 'leg'); mk('legR', 'leg');
    for (const name of data.parts) {
      const r = data.rest[name];
      const o = parts[name];
      o.position.set(r.pos[0], r.pos[1], r.pos[2]);
      o.quaternion.set(r.quat[0], r.quat[1], r.quat[2], r.quat[3]);
      if (r.parent) parts[r.parent].add(o); else group.add(o);
    }
    parts.gun.visible = false;

    // muzzle flash sits on the gun's barrel
    if (!flashMat) flashMat = new THREE.MeshBasicMaterial({ vertexColors: true, color: 0xffcf70, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false });
    const muzzle = new THREE.Mesh(geometry('flash'), flashMat);
    muzzle.position.set(data.muzzle[0], data.muzzle[1], data.muzzle[2]);
    muzzle.visible = false;
    muzzle.frustumCulled = false;
    parts.gun.add(muzzle);

    const pose = {}, tmp = {}, work = {};
    for (const p of PARTS) { pose[p] = new Float32Array(7); tmp[p] = new Float32Array(7); work[p] = new Float32Array(7); }

    const rig = {
      group, parts, mat, muzzle,
      loco: { name: 'idle', t: Math.random() },
      prev: null, fade: 0,
      aimW: 0, aimT: Math.random(),
      shootT: -1, punchT: -1, hitT: -1, hitClip: 'hit_front', deathT: -1,
      flashT: 0, flashDur: 0.18, flashColor: new THREE.Color(0xff3b30), muzzleT: 0,
      armed: false, weaponClass: 'rifle', dead: false,
      time: 0,

      setWeapon(key) {
        const cls = WEAPON_CLASS[key];
        rig.armed = !!cls;
        parts.gun.visible = rig.armed;
        if (cls) {
          const sc = GUN_SCALE[cls];
          rig.weaponClass = cls;
          parts.gun.scale.set(cls === 'launcher' ? 1.7 : 1, cls === 'launcher' ? 1.5 : 1, sc);
          muzzle.position.z = data.muzzle[2] * sc;
        }
      },
      /** From the front (true) = knocked back, from behind = pitched forward. */
      hit(fromFront) {
        if (rig.dead) return;
        rig.hitT = 0; rig.hitClip = fromFront ? 'hit_front' : 'hit_back';
        rig.flash(0xff3b30, 0.2);
      },
      shoot() { rig.shootT = 0; rig.muzzleT = 0.06; muzzle.visible = true; muzzle.rotation.z = Math.random() * 6.28; const s = 0.8 + Math.random() * 0.5; muzzle.scale.set(s, s, s * (0.8 + Math.random() * 0.6)); },
      punch() { rig.punchT = 0; },
      die() { if (!rig.dead) { rig.dead = true; rig.deathT = 0; rig.hitT = rig.shootT = rig.punchT = -1; muzzle.visible = false; } },
      flash(color, dur) { rig.flashT = dur; rig.flashDur = dur; rig.flashColor.set(color); },

      /** inp: { speed (units/s), aiming (bool) } */
      update(dt, inp) {
        rig.time += dt;
        const clips = data.clips;
        // --- locomotion selection with hysteresis
        const sp = inp.speed;
        const cur = rig.loco.name;
        let want = cur;
        if (cur === 'idle') want = sp > 0.9 ? 'walk' : 'idle';
        else if (cur === 'walk') want = sp < 0.4 ? 'idle' : sp > 4.8 ? 'run' : 'walk';
        else want = sp < 3.6 ? 'walk' : 'run';
        if (want !== cur) {
          rig.prev = { name: cur, t: rig.loco.t };
          rig.fade = 0.16;
          const oldDur = clips[cur].duration, newDur = clips[want].duration;
          rig.loco = { name: want, t: (cur === 'idle' || want === 'idle') ? 0 : (rig.loco.t % oldDur) / oldDur * newDur };
        }
        const rate = want === 'walk' ? Math.min(1.6, Math.max(0.7, sp / 3.0)) : want === 'run' ? Math.min(1.7, Math.max(0.8, sp / 6.2)) : 1;
        rig.loco.t += dt * rate;
        const lc = clips[rig.loco.name];
        for (const p of PARTS) sampleInto(pose[p], lc, p, rig.loco.t);
        if (rig.fade > 0 && rig.prev) {
          rig.fade -= dt;
          rig.prev.t += dt * rate;
          const w = Math.max(0, rig.fade) / 0.16;
          for (const p of PARTS) { sampleInto(tmp[p], clips[rig.prev.name], p, rig.prev.t); mixInto(pose[p], tmp[p], w); }
        }
        // --- aim layer (upper body)
        const aimTarget = inp.aiming && rig.armed ? 1 : 0;
        rig.aimW += (aimTarget - rig.aimW) * Math.min(1, dt * 11);
        rig.aimT += dt;
        if (rig.aimW > 0.01) {
          const ac = clips.aim;
          for (const p of UPPER) { sampleInto(tmp[p], ac, p, rig.aimT); mixInto(pose[p], tmp[p], rig.aimW); }
        }
        // --- one shots
        if (rig.shootT >= 0) {
          rig.shootT += dt;
          const sc = clips.shoot;
          if (rig.shootT >= sc.duration) rig.shootT = -1;
          else for (const p of UPPER) { sampleInto(tmp[p], sc, p, rig.shootT); mixInto(pose[p], tmp[p], Math.min(1, rig.shootT / 0.025)); }
        }
        if (rig.punchT >= 0) {
          rig.punchT += dt;
          const pc = clips.punch;
          if (rig.punchT >= pc.duration) rig.punchT = -1;
          else {
            const w = Math.min(1, rig.punchT / 0.04) * (1 - smooth((rig.punchT / pc.duration - 0.7) / 0.3));
            for (const p of PARTS) { if (sampleInto(tmp[p], pc, p, rig.punchT)) mixInto(pose[p], tmp[p], w); }
          }
        }
        if (rig.hitT >= 0) {
          rig.hitT += dt;
          const hc = clips[rig.hitClip];
          if (rig.hitT >= hc.duration) rig.hitT = -1;
          else {
            const w = Math.min(1, rig.hitT / 0.04) * (1 - smooth((rig.hitT / hc.duration - 0.55) / 0.45));
            for (const p of PARTS) { sampleInto(tmp[p], hc, p, rig.hitT); mixInto(pose[p], tmp[p], w); }
          }
        }
        if (rig.deathT >= 0) {
          rig.deathT += dt;
          const dc = clips.death;
          const w = Math.min(1, rig.deathT / 0.1);
          for (const p of PARTS) { sampleInto(tmp[p], dc, p, Math.min(rig.deathT, dc.duration - 1e-3)); mixInto(pose[p], tmp[p], w); }
        }
        // --- apply
        for (const p of PARTS) {
          const o = parts[p], v = pose[p];
          o.position.set(v[0], v[1], v[2]);
          o.quaternion.set(v[3], v[4], v[5], v[6]);
        }
        // --- flashes
        if (rig.muzzleT > 0) { rig.muzzleT -= dt; if (rig.muzzleT <= 0) muzzle.visible = false; }
        if (rig.flashT > 0) {
          rig.flashT -= dt;
          const k = Math.max(0, rig.flashT / rig.flashDur);
          if (mat.emissive) { mat.emissive.copy(rig.flashColor).multiplyScalar(k); mat.emissiveIntensity = 1; }
          if (rig.flashT <= 0 && mat.emissive) { mat.emissive.copy(baseEmissive); mat.emissiveIntensity = baseEmissiveI; }
        }
      },
      dispose() { mat.dispose(); },
    };
    // start in a sane idle pose
    rig.update(0, { speed: 0, aiming: false });
    return rig;
  }

  root.BattleChars = {
    load, createRig, geometry,
    isReady: () => !!data,
    props: () => Object.keys(data.props),
    deathDuration: () => (data ? data.clips.death.duration : 1),
    hitDuration: () => (data ? data.clips.hit_front.duration : 0.5),
    WEAPON_CLASS,
  };
})(typeof self !== 'undefined' ? self : this);
