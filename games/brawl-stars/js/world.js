/* Three.js presentation layer: arena, brawler clones, projectiles, FX and camera.
   Reads the pure simulation state; never writes gameplay state. */
import * as THREE from '../../_vendor/three.module.js';
import { GLTFLoader } from '../../_vendor/three-addons/GLTFLoader.js';
import { clone as cloneSkeleton } from '../../_vendor/three-addons/SkeletonUtils.js';
import { inBush } from './arena.js';

const loader = new GLTFLoader();
const cache = new Map();
const load = (url) => {
  if (!cache.has(url)) cache.set(url, loader.loadAsync(url));
  return cache.get(url);
};

const LOOPS = new Set(['idle', 'run', 'victory']);
const ACTOR_SCALE = 0.8;
const HEAD_SCALE = 1.22;
const TEAM_COLORS = [0x3a8ee8, 0xe85a4a];
const teamColor = (team) => team === 0 ? TEAM_COLORS[0] : TEAM_COLORS[1];
const gradient = (() => {
  const data = new Uint8Array([70, 140, 210, 255]);
  const tex = new THREE.DataTexture(data, 4, 1, THREE.RedFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  return tex;
})();

function toonMaterial(source, tint, vertexColors) {
  const color = source?.color ? source.color.clone() : new THREE.Color(0xffffff);
  if (tint && source?.name === 'Team') color.set(tint);
  const m = new THREE.MeshToonMaterial({
    color,
    gradientMap: gradient,
    vertexColors: !!vertexColors,
    transparent: false
  });
  if (source?.name === 'Team' && tint) m.color.set(tint);
  return m;
}

function toonify(root, tint) {
  root.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = false;
    o.receiveShadow = false;
    o.frustumCulled = false;
    const hasColor = !!o.geometry.attributes.color;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    const next = mats.map((m) => toonMaterial(m, tint, hasColor));
    o.material = Array.isArray(o.material) ? next : next[0];
  });
}

function makeBar() {
  const canvas = document.createElement('canvas');
  canvas.width = 160; canvas.height = 24;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.minFilter = THREE.LinearFilter;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false }));
  sprite.scale.set(1.34, 0.21, 1);
  sprite.renderOrder = 20;
  return { canvas, ctx, tex, sprite, last: -1 };
}

function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  ctx.lineTo(x + rr, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
  ctx.lineTo(x, y + rr);
  ctx.quadraticCurveTo(x, y, x + rr, y);
  ctx.closePath();
}

function paintBar(bar, pct, color, label = '') {
  const p = Math.max(0, Math.min(1, pct));
  if (Math.abs(bar.last - p) < 0.004 && !label) return;
  bar.last = p;
  const { ctx, canvas } = bar;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = 'rgba(4,8,18,0.82)';
  roundRect(ctx, 2, 2, 156, 20, 8); ctx.fill();
  ctx.fillStyle = color;
  roundRect(ctx, 5, 5, Math.max(0.1, 150 * p), 14, 6); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.38)'; ctx.lineWidth = 2;
  roundRect(ctx, 2, 2, 156, 20, 8); ctx.stroke();
  if (label) {
    ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.font = 'bold 10px Inter, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(label, 80, 16);
  }
  bar.tex.needsUpdate = true;
}

export async function createWorld(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', alpha: false });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x090d1c);
  scene.fog = new THREE.Fog(0x090d1c, 26, 46);

  const backdrop = new THREE.Mesh(
    new THREE.PlaneGeometry(90, 90),
    new THREE.MeshBasicMaterial({ color: 0x10172b })
  );
  backdrop.rotation.x = -Math.PI / 2;
  backdrop.position.y = -0.08;
  scene.add(backdrop);
  const grid = new THREE.GridHelper(80, 40, 0x1e2b4a, 0x141d33);
  grid.position.y = -0.06;
  scene.add(grid);

  const hemi = new THREE.HemisphereLight(0xbcd8ff, 0x3a2a18, 1.6);
  scene.add(hemi);
  const key = new THREE.DirectionalLight(0xffe6bc, 2.4);
  key.position.set(-8, 18, 12);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x6a9aff, 1.0);
  rim.position.set(10, 8, -14);
  scene.add(rim);

  const camera = new THREE.OrthographicCamera(-8, 8, 8, -8, 0.1, 80);
  camera.position.set(0, 14, 10);
  camera.lookAt(0, 0, 0);

  const [arenaGltf, propsGltf, brawlersGltf] = await Promise.all([
    load('models/arena.glb'), load('models/props.glb'), load('models/brawlers.glb')
  ]);
  const propTemplates = {};
  propsGltf.scene.updateMatrixWorld(true);
  propsGltf.scene.children.forEach((child) => { propTemplates[child.name] = child; });
  toonify(arenaGltf.scene);
  toonify(propsGltf.scene);

  const arenaRoot = new THREE.Group();
  const actorRoot = new THREE.Group();
  const fxRoot = new THREE.Group();
  scene.add(arenaRoot, actorRoot, fxRoot);

  let game = null;
  let size = { w: 1, h: 1 };
  const actorViews = new Map();
  const crateViews = new Map();
  const gemViews = new Map();
  const pickupViews = new Map();
  const projectileViews = new Map();
  const effectViews = new Map();
  let zoneMesh = null;
  const raycaster = new THREE.Raycaster();
  const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

  function resize(w = innerWidth, h = innerHeight) {
    size = { w, h };
    renderer.setSize(w, h, false);
    const aspect = w / Math.max(1, h);
    const view = aspect < 1 ? 15.2 : 12.2;
    camera.left = -view * aspect / 2;
    camera.right = view * aspect / 2;
    camera.top = view / 2;
    camera.bottom = -view / 2;
    camera.updateProjectionMatrix();
  }
  resize();
  addEventListener('resize', () => resize());

  function prop(name) {
    const src = propTemplates[name];
    return src ? src.clone(true) : null;
  }

  function clearGroup(group) {
    while (group.children.length) group.remove(group.children[0]);
  }

  function buildArena(arena) {
    clearGroup(arenaRoot);
    const base = arenaGltf.scene.clone(true);
    base.traverse((o) => {
      if (!arena.mine && o.name.startsWith('GemMine')) o.visible = false;
      if (arena.id !== 'gemgrab' && /^Spawn_(Blue|Red)/.test(o.name)) o.visible = false;
    });
    arenaRoot.add(base);
    for (const w of arena.walls) {
      const isB = w.kind === 'B';
      const mesh = prop(isB ? 'Prop_Wall_B' : 'Prop_Wall_A');
      if (!mesh) continue;
      mesh.position.set(w.x, 0, w.z);
      mesh.scale.set(isB ? w.w / 3 : w.w / 2, 1, isB ? w.d / 1 : w.d / 2);
      toonify(mesh);
      arenaRoot.add(mesh);
    }
    for (const b of arena.bushes) {
      const mesh = prop('Prop_Bush');
      if (!mesh) continue;
      mesh.position.set(b.x, 0, b.z);
      const s = b.r / 1.2;
      mesh.scale.set(s, s, s);
      mesh.rotation.y = (b.x * 13 + b.z * 7) % 6.28;
      toonify(mesh);
      arenaRoot.add(mesh);
    }
    for (const [x, z] of [[-11.5, -6.5], [11.5, 6.5], [-11.5, 6.5], [11.5, -6.5]]) {
      const rock = prop('Prop_Rock');
      if (rock) { rock.position.set(x, 0, z); toonify(rock); arenaRoot.add(rock); }
    }
  }

  function makeActorView(actor) {
    const root = cloneSkeleton(brawlersGltf.scene);
    root.scale.setScalar(ACTOR_SCALE);
    const bodyName = 'Brawler_' + actor.brawler[0].toUpperCase() + actor.brawler.slice(1);
    root.traverse((o) => {
      if (o.isMesh && o.name.startsWith('Brawler_')) {
        o.visible = o.name === bodyName || o.name.startsWith(bodyName + '_');
      }
      // Chibi proportions: keep the body small but let the head keep its size.
      if (o.isBone && o.name === 'head') o.scale.setScalar(HEAD_SCALE);
    });
    toonify(root, teamColor(actor.team));
    const group = new THREE.Group();
    group.add(root);
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.34, 0.47, 28),
      new THREE.MeshBasicMaterial({ color: actor.dummy ? 0x888888 : teamColor(actor.team), transparent: true, opacity: 0.82, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.018;
    group.add(ring);
    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.34, 20),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.24, depthWrite: false })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.008;
    group.add(shadow);
    const bar = makeBar();
    bar.sprite.position.y = 1.84;
    group.add(bar.sprite);
    actorRoot.add(group);
    const mixer = new THREE.AnimationMixer(root);
    const actions = {};
    for (const clip of brawlersGltf.animations) {
      const a = mixer.clipAction(clip);
      a.setLoop(LOOPS.has(clip.name) ? THREE.LoopRepeat : THREE.LoopOnce, 1);
      a.clampWhenFinished = !LOOPS.has(clip.name);
      actions[clip.name] = a;
    }
    const view = { group, root, mixer, actions, bar, current: null, currentAction: null, oneShot: 0, dead: false, wasAlive: true, flash: 0 };
    play(view, 'spawn');
    return view;
  }

  function play(view, name, fade = 0.12) {
    if (view.current === name && LOOPS.has(name)) return;
    const next = view.actions[name];
    if (!next) return;
    next.reset();
    next.timeScale = 1;
    next.play();
    if (view.currentAction && view.currentAction !== next) view.currentAction.crossFadeTo(next, fade, false);
    else next.fadeIn(fade);
    view.current = name;
    view.currentAction = next;
    view.oneShot = LOOPS.has(name) ? 0 : next.getClip().duration;
  }

  function createCrateView(c) {
    const mesh = prop('Prop_Crate');
    if (!mesh) return null;
    mesh.scale.set(1.15, 1.15, 1.15);
    toonify(mesh);
    fxRoot.add(mesh);
    return mesh;
  }

  function createGemView(g) {
    const mesh = prop('Prop_Gem');
    if (!mesh) return null;
    mesh.scale.set(0.95, 0.95, 0.95);
    toonify(mesh);
    fxRoot.add(mesh);
    return mesh;
  }

  const pickupProp = { health: 'Prop_Health', shield: 'Prop_Shield', speed: 'Prop_Speed', damage: 'Prop_Damage', cube: 'Prop_Cube' };
  function createPickupView(p) {
    const mesh = prop(pickupProp[p.type] || 'Prop_Cube');
    if (!mesh) return null;
    mesh.scale.set(1.3, 1.3, 1.3);
    toonify(mesh);
    fxRoot.add(mesh);
    return mesh;
  }

  function createProjectileView(p) {
    const geo = new THREE.SphereGeometry(Math.max(0.08, p.radius * 1.7), 10, 8);
    const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(p.color || '#ffd36a') });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.renderOrder = 5;
    fxRoot.add(mesh);
    return mesh;
  }

  function effectMesh(e) {
    let mesh;
    if (e.type === 'rail') {
      const len = Math.hypot(e.x2 - e.x, e.z2 - e.z);
      mesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.1, 0.1, len),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(e.color || '#c8f6ff'), transparent: true, opacity: 0.95 })
      );
      mesh.position.set((e.x + e.x2) / 2, 0.7, (e.z + e.z2) / 2);
      mesh.rotation.y = Math.atan2(e.x2 - e.x, e.z2 - e.z);
      return mesh;
    }
    if (e.type === 'heal' || e.type === 'burn') {
      mesh = new THREE.Mesh(
        new THREE.CircleGeometry(1, 36),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(e.color || '#8ff0e8'), transparent: true, opacity: 0.24, side: THREE.DoubleSide, depthWrite: false })
      );
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(e.x, 0.035, e.z);
      return mesh;
    }
    const inner = e.type === 'blast' ? 0.25 : 0.4;
    mesh = new THREE.Mesh(
      new THREE.RingGeometry(inner, 1, 36),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(e.color || '#ffcf6a'), transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false })
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(e.x, 0.06, e.z);
    return mesh;
  }

  function setGame(next) {
    game = next;
    actorViews.clear();
    crateViews.clear();
    gemViews.clear();
    pickupViews.clear();
    projectileViews.clear();
    effectViews.clear();
    clearGroup(actorRoot);
    clearGroup(fxRoot);
    for (const child of [...fxRoot.children]) fxRoot.remove(child);
    if (zoneMesh) { scene.remove(zoneMesh); zoneMesh = null; }
    buildArena(game.arena);
    for (const a of game.actors) actorViews.set(a.id, makeActorView(a));
    for (const c of game.crates) { const v = createCrateView(c); if (v) crateViews.set(c.id, v); }
    if (game.zone) {
      zoneMesh = new THREE.Mesh(
        new THREE.RingGeometry(1, 1.035, 64),
        new THREE.MeshBasicMaterial({ color: 0xc05aff, transparent: true, opacity: 0.8, side: THREE.DoubleSide })
      );
      zoneMesh.rotation.x = -Math.PI / 2;
      zoneMesh.position.y = 0.04;
      scene.add(zoneMesh);
    }
    const p = game.player;
    if (p) {
      camera.position.set(p.x, 14, p.z + 10);
      camera.lookAt(p.x, 0.3, p.z);
    }
  }

  function sync(dt) {
    if (!game) return;
    const t = performance.now() / 1000;
    for (const a of game.actors) {
      let view = actorViews.get(a.id);
      if (!view) { view = makeActorView(a); actorViews.set(a.id, view); }
      view.group.position.set(a.x, 0, a.z);
      view.group.rotation.y = -a.facing - Math.PI / 2;
      if (!a.alive) {
        if (view.wasAlive) { play(view, 'defeat', 0.08); view.dead = true; view.bar.sprite.visible = false; }
        view.wasAlive = false;
      } else {
        if (!view.wasAlive) { play(view, 'spawn', 0.08); view.dead = false; view.wasAlive = true; view.bar.sprite.visible = true; }
        if (!view.dead) {
          if (view.oneShot > 0) view.oneShot -= dt;
          else play(view, Math.hypot(a.x - (view.lastX ?? a.x), a.z - (view.lastZ ?? a.z)) > 0.002 ? 'run' : 'idle', 0.15);
        }
        view.bar.sprite.visible = a.invis <= 0 || a.team === game.player.team;
        const pct = a.hp / a.maxHp;
        const col = a.dummy ? '#a8a8b8' : a.team === 0 ? '#4de08a' : '#ff6a6a';
        paintBar(view.bar, pct, col, a.dummy ? 'TARGET' : '');
        view.bar.sprite.position.y = 1.84;
        const hidden = a.invis > 0 || (a.team !== game.player.team && inBush(a.x, a.z, game.arena));
        view.group.visible = !hidden;
      }
      view.lastX = a.x; view.lastZ = a.z;
      view.mixer.update(dt);
      if (a.hitFlash > 0 && view.flash <= 0) {
        view.flash = 0.08;
      }
      if (view.flash > 0) {
        view.flash -= dt;
        view.group.scale.setScalar(1 + Math.max(0, view.flash) * 0.5);
      } else view.group.scale.setScalar(1);
    }
    for (const [id, view] of actorViews) if (!game.actors.find((a) => a.id === id)) { actorRoot.remove(view.group); actorViews.delete(id); }

    for (const c of game.crates) {
      let v = crateViews.get(c.id);
      if (!v) { v = createCrateView(c); if (v) crateViews.set(c.id, v); }
      if (!v) continue;
      v.visible = c.alive;
      v.position.set(c.x, 0, c.z);
    }

    for (const g of game.gems) {
      let v = gemViews.get(g.id);
      if (!v) { v = createGemView(g); if (v) gemViews.set(g.id, v); }
      if (!v) continue;
      const carrier = g.carrier ? game.actors.find((a) => a.id === g.carrier) : null;
      if (carrier && carrier.alive) {
        v.position.set(carrier.x, 1.85 + Math.sin(t * 4 + g.bob) * 0.06, carrier.z);
        v.scale.set(0.55, 0.55, 0.55);
      } else {
        v.position.set(g.x, 0.3 + Math.sin(t * 3 + g.bob) * 0.12, g.z);
        v.scale.set(0.95, 0.95, 0.95);
        v.rotation.y = t * 1.6;
      }
    }
    for (const [id, v] of gemViews) if (!game.gems.find((g) => g.id === id)) { fxRoot.remove(v); gemViews.delete(id); }

    for (const p of game.pickups) {
      let v = pickupViews.get(p.id);
      if (!v) { v = createPickupView(p); if (v) pickupViews.set(p.id, v); }
      if (!v) continue;
      v.position.set(p.x, 0.15 + Math.sin(t * 3.5 + p.x) * 0.1, p.z);
      v.rotation.y = t * 1.4;
    }
    for (const [id, v] of pickupViews) if (!game.pickups.find((p) => p.id === id)) { fxRoot.remove(v); pickupViews.delete(id); }

    for (const p of game.projectiles) {
      let v = projectileViews.get(p.id);
      if (!v) { v = createProjectileView(p); projectileViews.set(p.id, v); }
      v.position.set(p.x, p.type === 'lob' ? 0.45 + p.arc : 0.72, p.z);
      v.rotation.y += dt * 10;
      v.scale.setScalar(p.type === 'lob' ? 1.25 : 1);
    }
    for (const [id, v] of projectileViews) if (!game.projectiles.find((p) => p.id === id)) {
      fxRoot.remove(v);
      v.geometry.dispose();
      v.material.dispose();
      projectileViews.delete(id);
    }

    for (const e of game.effects) {
      let v = effectViews.get(e);
      if (!v) { v = effectMesh(e); effectViews.set(e, v); fxRoot.add(v); }
      const k = Math.max(0, Math.min(1, e.time / e.duration));
      if (e.type === 'rail') {
        v.material.opacity = 1 - k;
      } else if (e.type === 'heal' || e.type === 'burn') {
        v.scale.setScalar(e.r || 1);
        v.material.opacity = (e.type === 'heal' ? 0.22 : 0.18) * (1 - k * 0.5);
      } else {
        const r = e.type === 'wave' ? e.r : (e.r || 1) * (0.55 + k * 0.8);
        v.scale.setScalar(r);
        v.material.opacity = 0.9 * (1 - k);
      }
    }
    for (const [e, v] of effectViews) if (!game.effects.includes(e)) {
      fxRoot.remove(v);
      v.geometry.dispose();
      v.material.dispose();
      effectViews.delete(e);
    }

    if (zoneMesh && game.zone) {
      zoneMesh.position.set(game.zone.x, 0.04, game.zone.z);
      zoneMesh.scale.setScalar(game.zone.r);
      zoneMesh.material.opacity = 0.55 + Math.sin(t * 3) * 0.12;
    }

    const p = game.player;
    if (p) {
      const target = new THREE.Vector3(p.x, 0, p.z);
      const desired = target.clone().add(new THREE.Vector3(0, 14, 10));
      camera.position.lerp(desired, 1 - Math.pow(0.0015, dt));
      camera.lookAt(target.x, 0.35, target.z);
    }
    renderer.render(scene, camera);
  }

  function screenToGround(clientX, clientY) {
    const rect = renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1
    );
    raycaster.setFromCamera(ndc, camera);
    const hit = new THREE.Vector3();
    return raycaster.ray.intersectPlane(groundPlane, hit) ? hit : null;
  }

  function playActor(id, name) {
    const view = actorViews.get(id);
    if (view && view.actions[name]) play(view, name, 0.06);
  }

  return { scene, camera, renderer, setGame, sync, resize, screenToGround, playActor, get game() { return game; } };
}
