// Everything that moves: the king, the horde, arrows, pickups, guards, aim markers and particles.
// Positions come straight from the simulation through stage.place(), so each model's image is centred on its
// hit circle whatever its depth.
import * as THREE from '../vendor/three.js';
import { PHYSICS, clamp, launchSpeedFor, windMaxFor } from './config.js';
import { PICKUPS } from './content.js';
import { slotMaterial } from './materials.js';
import { PX, TILT, UP } from './stage.js';

const TAU = Math.PI * 2;
const ENEMY_RIG = { slime: 'slime', bat: 'bat', runner: 'imp', brute: 'brute', boss: 'warlord' };
// the warlord and the brute are broad: shrunk so head and torso sit inside the hit circle
const FIT = { slime: 0.96, bat: 1, runner: 1, brute: 0.92, boss: 0.86 };
const LIFT = { slime: 0, bat: 2.6, runner: 0, brute: 0, boss: 0 };
const BOSS_TINT = [[1, 1, 1], [0.78, 0.86, 1.05], [0.72, 1.0, 0.78], [1.15, 0.66, 0.6]];
const AWAY = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI, 0));

export function createActors(stage, core) {
  const { scene, view, place } = stage;
  const v = new THREE.Vector3();
  const w = new THREE.Vector3();
  const s = new THREE.Vector3();
  const q = new THREE.Quaternion();
  const m4 = new THREE.Matrix4();
  const color = new THREE.Color();
  const tilt = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), TILT);
  let time = 0;
  let calm = false;

  const charMat = (opts = {}) => slotMaterial({ normalMap: core.normals, rim: 0.55, bias: 0.012, normalScale: 1, ...opts });

  // --- rigged characters ---------------------------------------------------------------------------

  function rigged(name, material) {
    const source = core.rigs[name];
    const root = THREE.cloneSkinned(source.scene);
    root.traverse((node) => {
      if (!node.isMesh) return;
      node.material = material;
      node.castShadow = node.receiveShadow = true;
      node.frustumCulled = false;
    });
    const mixer = new THREE.AnimationMixer(root);
    const clips = {};
    for (const clip of source.animations) {
      const action = mixer.clipAction(clip);
      action.play();
      action.weight = 0;
      action.paused = true;
      clips[clip.name] = action;
    }
    /** Shows one clip at an absolute time, so animation follows the simulation clock. */
    const pose = (clip, t, loop = true) => {
      for (const [key, action] of Object.entries(clips)) action.weight = key === clip ? 1 : 0;
      const action = clips[clip];
      const d = action.getClip().duration;
      action.time = loop ? ((t % d) + d) % d : clamp(t, 0, d - 1e-3);
      mixer.update(0);
    };
    return { root, clips, pose, material, u: material.userData.u };
  }

  // --- king ------------------------------------------------------------------------------------------

  const king = rigged('king', charMat({ rim: 0.6, bias: 0.004 }));
  const bone = {};
  king.root.traverse((node) => {
    if (node.isBone) bone[node.name] = node;
  });
  const bowMat = charMat({ bias: 0.02, rim: 0.3 });
  let bow = null;
  const strings = [];
  {
    bow = THREE.cloneSkinned(core.rigs.bow.scene);
    let string = null;
    bow.traverse((n) => {
      if (!n.isMesh) return;
      n.material = bowMat;
      n.frustumCulled = false;
      if (n.name === 'string') string = n;
    });
    string.removeFromParent();
    scene.add(bow);
    for (let i = 0; i < 2; i += 1) {
      const line = new THREE.Mesh(string.geometry, bowMat);
      line.frustumCulled = false;
      strings.push(line);
      scene.add(line);
    }
  }
  const nocked = new THREE.Mesh(core.props.arrow, slotMaterial({ rim: 0.3, bias: 0.022 }));
  nocked.frustumCulled = false;
  scene.add(king.root, nocked);

  // resting directions of the arm bones, for the two-bone reach
  king.root.updateWorldMatrix(true, true);
  const rest = {};
  for (const [name, child] of [['armL', 'foreL'], ['foreL', null], ['armR', 'foreR'], ['foreR', null]]) {
    const b = bone[name];
    const quat = b.getWorldQuaternion(new THREE.Quaternion());
    rest[name] = { quat, dir: new THREE.Vector3(0, 1, 0).applyQuaternion(quat), child };
  }
  const UPPER = bone.foreL.position.length();
  const LOWER = 1.52;
  const k = { clip: 'idle', t: 0, draw: 0, angle: -Math.PI / 2, side: 1, recoil: 0, yaw: 0, shift: 0 };

  function playKing(clip) {
    k.clip = clip;
    k.t = 0;
  }

  const a0 = new THREE.Vector3();
  const a1 = new THREE.Vector3();
  const a2 = new THREE.Vector3();
  const pq = new THREE.Quaternion();
  const dq = new THREE.Quaternion();

  function aimBone(name, dir) {
    const b = bone[name];
    b.parent.getWorldQuaternion(pq);
    dq.copy(king.root.getWorldQuaternion(q)).multiply(rest[name].quat);
    a2.copy(rest[name].dir).applyQuaternion(q);
    w.copy(dir).normalize();
    const swing = new THREE.Quaternion().setFromUnitVectors(a2, w);
    b.quaternion.copy(pq.invert()).multiply(swing.multiply(dq));
    b.updateMatrixWorld(true);
  }

  function reach(upper, fore, target, pole, scale) {
    bone[upper].getWorldPosition(a0);
    a1.copy(target).sub(a0);
    const l1 = UPPER * scale;
    const l2 = LOWER * scale;
    const d = clamp(a1.length(), Math.abs(l1 - l2) + 0.05, (l1 + l2) * 0.995);
    a1.normalize();
    const along = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
    const off = Math.sqrt(Math.max(0, l1 * l1 - along * along));
    const side = pole.clone().addScaledVector(a1, -pole.dot(a1)).normalize();
    const elbow = a0.clone().addScaledVector(a1, along).addScaledVector(side, off);
    const hand = a0.clone().addScaledVector(a1, d);
    aimBone(upper, v.copy(elbow).sub(a0));
    bone[fore].getWorldPosition(a0);
    aimBone(fore, v.copy(hand).sub(a0));
    return hand;
  }

  function updateKing(run, dt) {
    const active = Boolean(run?.aim.active);
    const title = stage.title;
    const want = active ? run.aim.angle : title ? -2.42 : run ? run.lastAim.angle : -Math.PI / 2;
    const ease = 1 - Math.exp(-dt * (active ? 26 : 8));
    k.angle += (want - k.angle) * ease;
    const ready = !run || run.cooldown <= 0.03;
    const wantDraw = title ? 0.55 : active && ready ? 0.35 + 0.65 * run.aim.power : 0.06;
    k.draw += (wantDraw - k.draw) * (1 - Math.exp(-dt * (wantDraw < k.draw ? 40 : 14)));
    const dx = Math.cos(k.angle);
    const dy = -Math.sin(k.angle);
    if (dx > 0.12) k.side = 1;
    else if (dx < -0.12) k.side = -1;
    k.t += dt;
    const clip = king.clips[k.clip].getClip();
    if (k.clip !== 'idle' && k.clip !== 'fall' && k.t > clip.duration) playKing('idle');
    king.pose(k.clip, k.clip === 'idle' ? (calm ? 0 : time) : k.t, k.clip === 'idle');

    // stance: he turns side-on and steps off the line of fire so the shaft passes his cheek
    const target = title ? 0 : -k.side * (0.55 + 0.75 * Math.max(0, dy));
    k.shift += (target - k.shift) * (1 - Math.exp(-dt * 10));
    const yawTo = title ? -0.15 : -dx * 0.85;
    k.yaw += (yawTo - k.yaw) * (1 - Math.exp(-dt * 12));
    const f = stage.wall.scale.x;
    v.set(k.shift, 0.66, 0).multiplyScalar(f).applyQuaternion(tilt).add(stage.wall.position);
    king.root.position.copy(v);
    king.root.quaternion.copy(tilt).multiply(AWAY).multiply(q.setFromAxisAngle(w.set(0, 1, 0), k.yaw));
    king.root.scale.setScalar(f);
    king.root.updateMatrixWorld(true);

    // bow: centred on the simulation's launch point and lying in the aiming plane
    const origin = new THREE.Vector3();
    const dir = new THREE.Vector3();
    const face = new THREE.Vector3(0, 0, 1);
    if (title) {
      bone.chest.getWorldPosition(origin);
      origin.addScaledVector(UP, 0.35 * f);
      const m = stage.wall.matrixWorld;
      dir.set(-1, 0.16, -0.34).transformDirection(m);
      face.set(-0.55, 0.15, -1).transformDirection(m);
      origin.addScaledVector(face, 0.9);
    } else {
      place(view.w / 2, view.wallTop - 26, 11.5, origin);
      dir.set(dx, dy, 0);
      face.set(-dx * 0.25, -dy * 0.25, 1).normalize();
    }
    const grip = origin.clone().addScaledVector(dir, (title ? 2.2 : 1.5) * f);
    const nock = grip.clone().addScaledVector(dir, -(0.86 + 1.55 * k.draw) * f);
    const x = new THREE.Vector3().crossVectors(dir, face).normalize();
    const z = new THREE.Vector3().crossVectors(x, dir).normalize();
    // the model's arrow axis is +Y (up) with limbs along X
    m4.makeBasis(x, dir, z);
    bow.quaternion.setFromRotationMatrix(m4);
    bow.position.copy(grip);
    bow.scale.setScalar(f * (title ? 0.95 : 0.82));
    const flex = 0.10 + k.draw * 0.42;
    bow.traverse((n) => {
      if (n.name === 'limbL') n.rotation.z = -flex;
      if (n.name === 'limbR') n.rotation.z = flex;
    });
    bow.updateMatrixWorld(true);
    const size = bow.scale.x;
    [1, -1].forEach((side, i) => {
      // limb tip in the limb's own frame, turned with it
      const lx = 0.45 + Math.cos(flex) * 2.0 - Math.sin(flex) * 0.82;
      const ly = -Math.cos(flex) * 0.82 - Math.sin(flex) * 2.0;
      v.copy(grip).addScaledVector(x, side * lx * size).addScaledVector(dir, ly * size);
      w.copy(v).sub(nock);
      const line = strings[i];
      line.position.copy(nock);
      line.scale.set(f * 0.6, w.length(), f * 0.6);
      line.quaternion.setFromUnitVectors(s.set(0, 1, 0), w.normalize());
    });
    nocked.visible = (title || ready) && k.clip !== 'fall';
    nocked.quaternion.copy(bow.quaternion);
    nocked.scale.setScalar(f * 1.05);
    nocked.position.copy(nock).addScaledVector(dir, 2.05 * f);

    const fallen = k.clip === 'fall';
    const lead = title ? 'L' : k.side > 0 ? 'R' : 'L';     // seen from behind, his right hand is on our right
    const other = lead === 'L' ? 'R' : 'L';
    const pole = new THREE.Vector3(0, -1, title ? -0.2 : 0.15).applyQuaternion(tilt);
    if (!fallen) {
      reach(`arm${lead}`, `fore${lead}`, grip, pole, f);
      reach(`arm${other}`, `fore${other}`, nock, pole.addScaledVector(UP, 0.9).addScaledVector(dir, -0.8).normalize(), f);
    }
    bow.visible = !fallen;
    for (const line of strings) line.visible = !fallen;
  }

  // --- horde -----------------------------------------------------------------------------------------

  const pools = {};
  const live = new Map();
  const dying = [];

  function take(type) {
    const pool = (pools[type] ||= []);
    const actor = pool.pop() || Object.assign(rigged(ENEMY_RIG[type], charMat({
      rim: type === 'boss' ? 0.45 : 0.6,
      bias: type === 'bat' ? 0.03 : 0.02,
      mist: 0.7
    })), { type });
    if (type === 'boss') {
      actor.gear = [];
      actor.root.traverse((n) => {
        const hit = /^gear(\d)/.exec(n.name);
        if (hit && n.isMesh) actor.gear[Number(hit[1])] = n;
      });
    }
    scene.add(actor.root);
    actor.u.uFlash.value = 0;
    actor.state = null;
    return actor;
  }

  function release(actor) {
    actor.root.removeFromParent();
    pools[actor.type].push(actor);
  }

  function setBody(actor, sx, sy, r, yaw, roll, sc = 1, squash = 1) {
    const size = r * PX * FIT[actor.type];
    const z = size * 0.52 + 0.1 + LIFT[actor.type];
    const f = place(sx, sy, z, actor.root.position);
    actor.root.quaternion.copy(tilt).multiply(q.setFromEuler(new THREE.Euler(0, yaw, roll)));
    actor.root.scale.set(size * f * sc, size * f * sc * squash, size * f * sc);
  }

  function updateHorde(run, dt) {
    const seen = new Set();
    for (const enemy of run?.enemies || []) {
      if (enemy.dead) continue;
      seen.add(enemy);
      let actor = live.get(enemy);
      const type = ENEMY_RIG[enemy.type] ? enemy.type : 'slime';
      if (!actor) {
        actor = take(type);
        live.set(enemy, actor);
        actor.px = enemy.x;
        actor.yaw = 0;
        actor.throwT = 9;
        actor.roarT = enemy.isBoss ? 0 : 9;
        actor.timer = enemy.boulderT;
        if (enemy.isBoss) {
          const kind = Math.max(0, ['Ogre Warlord', 'Iron Tusker', 'The Grave Marshal', 'Ash-Horned Tyrant'].indexOf(enemy.name));
          actor.gear.forEach((mesh, i) => {
            mesh.visible = i === kind;
          });
          actor.u.uTintBy.value.setRGB(...BOSS_TINT[kind]);
        }
      }
      const vx = dt > 0 ? clamp((enemy.x - actor.px) / dt / 60, -1, 1) : 0;
      actor.px = enemy.x;
      actor.yaw += (vx * 0.7 - actor.yaw) * (1 - Math.exp(-dt * 8));
      const phase = enemy.phase;
      if (enemy.isBoss) {
        actor.roarT += dt;
        actor.throwT += dt;
        if (enemy.boulderT < 0.32 && actor.throwT > 1.2) actor.throwT = 0.32 - enemy.boulderT;
        if (actor.throwT < 1) actor.pose('throw', actor.throwT, false);
        else if (actor.roarT < 1.5) actor.pose('roar', actor.roarT, false);
        else actor.pose('move', enemy.t);
      } else {
        actor.pose('move', enemy.t + phase);
      }
      const bob = enemy.type === 'bat' ? vx * -0.3 : 0;
      setBody(actor, enemy.x, enemy.y, enemy.r, actor.yaw, bob);
      actor.u.uFlash.value = clamp(enemy.flash / 0.12, 0, 1) * 0.85;
      actor.x = enemy.x;
      actor.y = enemy.y;
      actor.r = enemy.r;
    }
    for (const [enemy, actor] of live) {
      if (seen.has(enemy)) continue;
      live.delete(enemy);
      // only kills squash; anything else (wave reset, wall breach) goes at once
      if (run && enemy.dead && enemy.hp <= 0 && !calm) {
        actor.state = 0;
        dying.push(actor);
      } else {
        release(actor);
      }
    }
    for (let i = dying.length - 1; i >= 0; i -= 1) {
      const actor = dying[i];
      actor.state += dt / (actor.type === 'boss' ? 0.55 : 0.24);
      const t = actor.state;
      if (t >= 1 || !run) {
        dying.splice(i, 1);
        release(actor);
        continue;
      }
      actor.u.uFlash.value = 0.8 * (1 - t);
      setBody(actor, actor.x, actor.y, actor.r, actor.yaw + t * 1.5, 0, (1 + 0.35 * Math.sin(t * Math.PI)) * (1 - t * t), 1 - 0.55 * t);
    }
  }

  // --- wall guards: one shield bearer per blocked hit left --------------------------------------------

  const guards = [-1, 1].map((side) => {
    const g = rigged('guard', charMat({ rim: 0.45 }));
    g.side = side;
    g.show = 0;
    g.block = 9;
    scene.add(g.root);
    return g;
  });

  function updateGuards(run, dt) {
    guards.forEach((g, i) => {
      const on = (run?.guard || 0) > i && !stage.title;
      g.block += dt;
      const target = on || g.block < 0.55 ? 1 : 0;
      g.show += (target - g.show) * (1 - Math.exp(-dt * 9));
      g.root.visible = g.show > 0.02;
      if (!g.root.visible) return;
      if (g.block < 0.6) g.pose('block', g.block, false);
      else g.pose('idle', calm ? 0 : time + i);
      const f = stage.wall.scale.x;
      g.root.position.set(g.side * 6.6, 0, -1.4).multiplyScalar(f).applyQuaternion(tilt).add(stage.wall.position);
      g.root.quaternion.copy(tilt).multiply(AWAY).multiply(q.setFromAxisAngle(w.set(0, 1, 0), g.side * 0.25));
      g.root.scale.setScalar(f * g.show);
    });
  }

  // --- instanced things ---------------------------------------------------------------------------------

  const plain = slotMaterial({ rim: 0.35, bias: 0.018 });
  const top = slotMaterial({ rim: 0.2, bias: 0.05 });
  function batch(name, n, material = plain, tinted = false, shadow = false) {
    const mesh = new THREE.InstancedMesh(core.props[name], material, n);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    if (tinted) for (let i = 0; i < n; i += 1) mesh.setColorAt(i, color.set('#fff'));
    mesh.castShadow = shadow;
    mesh.frustumCulled = false;
    mesh.count = 0;
    scene.add(mesh);
    return mesh;
  }
  const arrows = batch('arrow', 48, plain, false, true);
  const boulders = batch('boulder', 16, plain, false, true);
  const dots = batch('dot', 24, top, true);
  const reticle = batch('reticle', 1, top);
  const halos = batch('halo', 16, plain, false, true);
  const hpBack = batch('hpback', 24, top);
  const hpFill = batch('hpfill', 24, slotMaterial({ rim: 0, bias: 0.06 }));
  const gusts = batch('swoosh', 9, slotMaterial({ rim: 0.5, bias: 0.004, transparent: true, opacity: 0.34, depthWrite: false }), true);
  const pickups = Object.fromEntries(Object.keys(PICKUPS).map((id) => [id, batch(`pick_${id}`, 8, plain, false, true)]));

  const aimQuat = (angle) => q.setFromAxisAngle(w.set(0, 0, 1), -angle - Math.PI / 2);
  const push = (mesh, pos, quat, sx, sy = sx, sz = sx) => {
    if (mesh.count >= mesh.instanceMatrix.count) return -1;
    mesh.setMatrixAt(mesh.count, m4.compose(pos, quat, s.set(sx, sy, sz)));
    mesh.count += 1;
    mesh.instanceMatrix.needsUpdate = true;
    return mesh.count - 1;
  };

  function updateBatches(run, accent) {
    for (const mesh of [arrows, boulders, dots, reticle, halos, hpBack, hpFill, gusts, ...Object.values(pickups)]) mesh.count = 0;
    if (!run || stage.title) return;
    for (const arrow of run.arrows) {
      if (arrow.dead) continue;
      let z = 2.2;
      let angle = arrow.angle;
      if (arrow.stuck) {
        angle = Math.PI / 2 - 0.25 + ((arrow.x * 7) % 10) * 0.05;
        z = 4.5;
      } else {
        const gone = Math.hypot(arrow.x - view.w / 2, arrow.y - (view.wallTop - 26)) * PX;
        z += 9 * Math.max(0, 1 - gone / 14);
      }
      const f = place(arrow.x, arrow.y, z, v);
      const spin = aimQuat(angle).multiply(pq.setFromAxisAngle(w.set(0, 1, 0), arrow.life * 9));
      const size = f * (arrow.volley ? 1.25 : 1.05);
      push(arrows, v, spin, size * (arrow.pierce ? 1.35 : 1), size);
    }
    for (const boulder of run.boulders) {
      if (boulder.dead) continue;
      const f = place(boulder.x, boulder.y, 1.6, v);
      q.setFromEuler(new THREE.Euler(boulder.t * 5, boulder.x, boulder.t * 2.2));
      push(boulders, v, q, boulder.r * PX * f);
    }
    for (const pickup of run.pickups) {
      if (pickup.dead || !pickups[pickup.id]) continue;
      const bob = calm ? 0 : Math.sin(time * 3 + pickup.y) * 3;
      const f = place(pickup.x, pickup.y + bob, 2.4, v);
      const spin = calm ? 0 : Math.sin(time * 1.5 + pickup.x) * 0.55;
      q.copy(tilt).multiply(pq.setFromAxisAngle(w.set(0, 1, 0), spin));
      push(pickups[pickup.id], v, q, f * (1 + (calm ? 0 : 0.05 * Math.sin(time * 4 + pickup.x))));
      q.setFromEuler(new THREE.Euler(0.15, 0, calm ? 0 : time * 0.8));
      push(halos, v, q, f * 0.94);
    }
    q.identity();
    for (const enemy of run.enemies) {
      if (enemy.dead || enemy.type !== 'brute' || enemy.hp >= enemy.maxHp) continue;
      const width = enemy.r * 2 * PX;
      let f = place(enemy.x, enemy.y - enemy.r * 1.5, 3, v);
      push(hpBack, v, q.identity(), (width / 2.5) * f * 1.06, f * 1.15, f);
      f = place(enemy.x - enemy.r, enemy.y - enemy.r * 1.5, 3, v);
      push(hpFill, v, q, width * f * clamp(enemy.hp / enemy.maxHp, 0.02, 1), f, f);
    }
    drawAim(run, accent);
    drawWind(run, accent);
  }

  /** The dotted arc: same integration, spacing and cut-offs as the simulation's preview has always had. */
  function drawAim(run) {
    if (!run.aim.active) return;
    const speed = launchSpeedFor(view.h, run.aim.power);
    const windFactor = Math.pow(0.5, run.upgrades.windreader || 0);
    let x = view.w / 2;
    let y = run.wallTop - 26;
    let vx = Math.cos(run.lastAim.angle) * speed;
    let vy = Math.sin(run.lastAim.angle) * speed;
    const dt = 0.032;
    for (let i = 0; i < 68; i += 1) {
      vx += run.wind * windFactor * dt;
      vy += PHYSICS.gravity * 1000 * dt;
      x += vx * dt;
      y += vy * dt;
      if (y >= run.wallTop + 10 || y < -20 || x < 0 || x > view.w) break;
      if (i % 3 !== 0) continue;
      const f = place(x, y, 2.6, v);
      const n = push(dots, v, q.identity(), Math.max(1.3, 3.6 - i * 0.025) * PX * f);
      if (n >= 0) dots.setColorAt(n, color.setScalar(Math.max(0.35, 1 - i * 0.011)));
    }
    if (dots.instanceColor) dots.instanceColor.needsUpdate = true;
    const f = place(run.aim.x, run.aim.y, 2.8, v);
    push(reticle, v, q.setFromAxisAngle(w.set(0, 0, 1), calm ? 0 : time * 0.6), (10 + run.aim.power * 6) * PX * f);
  }

  function drawWind(run) {
    const strength = Math.abs(run.wind);
    if (strength < 3) return;
    const power = clamp(strength / Math.max(1, windMaxFor(run.wave)), 0, 1);
    const way = Math.sign(run.wind);
    const span = view.w + 160;
    for (let i = 0; i < 9; i += 1) {
      const lane = (i * 0.37 + run.wave * 0.13) % 1;
      const speed = (26 + power * 75) * (0.8 + ((i * 31) % 10) * 0.04);
      const at = (((i * 173 + time * speed * way) % span) + span) % span - 80;
      const f = place(at, 80 + lane * view.h * 0.5, 4.5, v);
      const size = f * (0.55 + 0.5 * power) * (0.8 + (i % 3) * 0.2);
      q.setFromAxisAngle(w.set(0, 1, 0), way > 0 ? 0 : Math.PI);
      const n = push(gusts, v, q, size);
      if (n >= 0) gusts.setColorAt(n, color.setScalar(0.5 + 0.5 * power));
    }
    gusts.instanceColor.needsUpdate = true;
  }

  // --- particles: solid chunks, dust puffs and glowing sparks ---------------------------------------------

  const KINDS = {
    chunk: { mesh: batch('chunk', 110, slotMaterial({ rim: 0.3, bias: 0.022 }), true, true), list: [] },
    splash: { mesh: batch('splash', 90, slotMaterial({ rim: 0.8, bias: 0.022, roughness: 0.2 }), true), list: [] },
    puff: { mesh: batch('puff', 36, slotMaterial({ rim: 0.4, bias: 0.016, transparent: true, opacity: 0.6, depthWrite: false }), true), list: [] },
    spark: { mesh: batch('spark', 90, slotMaterial({ rim: 0, bias: 0.05 }), true), list: [] }
  };
  const rings = { mesh: batch('reticle', 6, slotMaterial({ rim: 0, bias: 0.045, transparent: true, opacity: 0.8 })), list: [] };

  function burst(kind, x, y, tint, { count = 10, speed = 120, size = 3, gravity = 260, life = 0.6, z = 2.4, up = 0.35, glow = 1 } = {}) {
    const { mesh, list } = KINDS[kind];
    const n = calm ? Math.ceil(count * 0.35) : count;
    const c = new THREE.Color(tint).multiplyScalar(glow);
    for (let i = 0; i < n; i += 1) {
      const a = Math.random() * TAU;
      const sp = speed * (0.25 + Math.random() * 0.9);
      list.push({ x, y, z: z + Math.random(), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - speed * up, vz: (Math.random() - 0.2) * speed * PX * 0.6,
        t: 0, life: life * (0.6 + Math.random() * 0.8), size: size * (0.5 + Math.random() * 0.8) * PX, gravity, c, spin: Math.random() * 12 - 6, a });
    }
    if (list.length > mesh.instanceMatrix.count) list.splice(0, list.length - mesh.instanceMatrix.count);
  }

  function shock(x, y, size, life = 0.35) {
    if (!calm) rings.list.push({ x, y, size, life, t: 0 });
  }

  function updateParticles(dt) {
    for (const [kind, { mesh, list }] of Object.entries(KINDS)) {
      mesh.count = 0;
      for (let i = list.length - 1; i >= 0; i -= 1) {
        const p = list[i];
        p.t += dt;
        if (p.t >= p.life) {
          list.splice(i, 1);
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z = Math.max(0.3, p.z + p.vz * dt);
        p.vy += p.gravity * dt;
        p.vx *= 1 - 1.4 * dt;
        const u = p.t / p.life;
        const f = place(p.x, p.y, p.z, v);
        const size = p.size * f * (kind === 'puff' ? 0.5 + 1.3 * Math.sqrt(u) : 1) * (kind === 'puff' ? 1 - u * u : 1 - u ** 3);
        if (kind === 'spark') q.setFromAxisAngle(w.set(0, 0, 1), p.a + p.spin * p.t);
        else q.setFromEuler(new THREE.Euler(p.a + p.spin * p.t, p.a * 2, p.spin * p.t));
        const n = push(mesh, v, q, size);
        if (n >= 0) mesh.setColorAt(n, p.c);
      }
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
    rings.mesh.count = 0;
    for (let i = rings.list.length - 1; i >= 0; i -= 1) {
      const r = rings.list[i];
      r.t += dt;
      if (r.t >= r.life) {
        rings.list.splice(i, 1);
        continue;
      }
      const u = r.t / r.life;
      const f = place(r.x, r.y, 3, v);
      const size = r.size * PX * f * (0.3 + 0.9 * Math.sqrt(u));
      push(rings.mesh, v, q.identity(), size, size, size * (1 - u) * 0.6);
    }
  }

  // --- things adrift in the air: leaves, embers, bubbles ---------------------------------------------------

  const DRIFT = {
    royal: ['dot', '#ffd58a', 0.9, 20, -9], neon: ['spark', '#ff7be0', 0.7, 22, -12],
    forest: ['leaf', '#ffffff', 2.6, 20, 13], ocean: ['bubble', '#cfffff', 2.4, 24, -20]
  };
  const drifters = {};
  for (const name of ['dot', 'spark', 'leaf', 'bubble']) {
    drifters[name] = batch(name, 24, slotMaterial(name === 'bubble' ? { rim: 1.4, transparent: true, opacity: 0.45, depthWrite: false } : { rim: 0.3, side: THREE.DoubleSide }), true);
  }
  const motes = Array.from({ length: 24 }, (_, i) => ({ u: (i * 0.618) % 1, h: (i * 0.377) % 1, p: i * 1.7, s: 0.6 + ((i * 7) % 10) / 14 }));

  function updateDrift(run, dt) {
    for (const mesh of Object.values(drifters)) mesh.count = 0;
    const [name, tint, size, n, fall] = DRIFT[view.theme] || DRIFT.royal;
    const mesh = drifters[name];
    const blow = run ? run.wind * 0.5 : 8;
    for (let i = 0; i < (calm ? 8 : n); i += 1) {
      const m = motes[i];
      if (!calm) {
        m.h = (m.h + (fall * m.s * dt) / view.h + 1) % 1;
        m.u = (m.u + ((blow + Math.sin(time * 0.7 + m.p) * 12) * dt) / view.w + 1) % 1;
      }
      if (stage.title) {
        v.set((m.u - 0.5) * 26, m.h * -14 + 11, -6 - (i % 5) * 1.5).applyMatrix4(stage.wall.matrixWorld);
      } else {
        place(m.u * view.w, m.h * view.h, 3 + (i % 5), v);
      }
      q.setFromEuler(new THREE.Euler(time * m.s + m.p, m.p, time * 0.8 * m.s));
      const k2 = push(mesh, v, q, size * PX * m.s * (stage.title ? 0.7 : 1.5));
      if (k2 >= 0) mesh.setColorAt(k2, color.set(tint).multiplyScalar(0.8 + 0.5 * Math.sin(time * 2 + m.p)));
    }
    mesh.instanceColor.needsUpdate = true;
  }

  return {
    burst, shock, playKing,
    setCalm(value) {
      calm = value;
    },
    guardBlock() {
      // the charge is already spent, so the guard that just left is the one at the new count
      const g = guards[Math.min(1, view.guard || 0)];
      g.block = 0;
      return g;
    },
    reset() {
      for (const { list } of Object.values(KINDS)) list.length = 0;
      rings.list.length = 0;
      playKing('idle');
    },
    update(run, dt, now, moving) {
      time = now;
      const step = moving ? dt : 0;
      view.guard = run?.guard || 0;
      updateKing(run, dt);
      updateHorde(run, step);
      updateGuards(run, dt);
      updateBatches(run);
      updateParticles(step || (run ? 0 : dt));
      updateDrift(run, dt);
    }
  };
}
