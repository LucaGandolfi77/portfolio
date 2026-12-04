/* The three.js hangar: menu backdrop, look-around preview and the flight cameras. */
import { LEVELS } from '../worlds/index.js';
import { actorAt } from '../sim/env.js';
import { BALL } from '../missions/modes.js';
import { makeActor, makeCrack, makeDrone, makeGate, makeHangar, makeOutdoor } from './fallback.js';
import { pickQuality, pixelRatioFor } from './quality.js';
import { createFisheye } from './fpvfx.js';
import { loadModels } from './models.js';

export async function createWorld(canvas) {
  const hub = LEVELS.hangar;
  let level = hub;
  const T = await import('../../vendor/three.js');
  const quality = pickQuality({
    width: innerWidth, height: innerHeight, dpr: devicePixelRatio || 1,
    coarse: matchMedia('(pointer: coarse)').matches, cores: navigator.hardwareConcurrency
  });
  const renderer = new T.WebGLRenderer({ canvas, antialias: quality.antialias });
  renderer.setPixelRatio(quality.pixelRatio);
  const scene = new T.Scene();
  scene.background = new T.Color(0x070b18);
  scene.fog = new T.Fog(0x070b18, 30, 90);
  const camera = new T.PerspectiveCamera(65, 1, 0.05, 260);

  const sky = new T.HemisphereLight(0xbfd4ff, 0x1a1430, 1.6);
  scene.add(sky);
  const sun = new T.DirectionalLight(0xfff0d6, 1.4);
  sun.position.set(8, 18, 10);
  scene.add(sun);
  const portalLight = new T.PointLight(0x8fb8ff, 220, 45);
  portalLight.position.set(level.crack.x, level.crack.y, level.crack.z + 3);
  scene.add(portalLight);

  const stage = new T.Group();      // everything that belongs to the hangar
  scene.add(stage);
  const room = makeHangar(T, hub);
  stage.add(room);
  const place = (gate, where, parent) => where.gates.map(g => {
    const one = gate();
    one.position.set(g.x, g.y, g.z);
    one.rotation.y = g.yaw;
    parent.add(one);
    return one;
  });
  let hubGates = place(() => makeGate(T), hub, stage);
  let gates = hubGates;
  const { crack, rings, core } = makeCrack(T);
  crack.position.set(level.crack.x, level.crack.y, level.crack.z);
  stage.add(crack);
  // `drone` is the craft the cameras follow; its child is the stand-in or the model
  const drone = new T.Group();
  const standIn = makeDrone(T);
  let props = standIn.props;
  drone.add(standIn.drone);
  scene.add(drone);
  let source = 'procedural';
  let models = null;
  const worlds = new Map();     // id -> { group, gates, actors }

  /* swap the stand-ins for the Blender models, all or nothing */
  function dress(loaded) {
    const craft = loaded.drone('freestyle');
    const set = [loaded.hangar];
    for (const c of hub.crates) {
      const crate = loaded.prop('crate');
      crate.scale.setScalar(c.s);
      crate.position.set(c.x, 0, c.z);
      set.push(crate);
    }
    const pad = loaded.prop('pad');
    pad.position.set(hub.spawn.x, 0, hub.spawn.z);
    set.push(pad, ...loaded.lineup(hub.bays));
    const lit = hubGates.map(g => g.userData.light.color.getHex());
    stage.remove(room, ...hubGates);
    stage.add(...set);
    const current = gates === hubGates;
    hubGates = place(loaded.gate, hub, stage);
    hubGates.forEach((g, i) => g.userData.light.color.setHex(lit[i]));
    if (current) gates = hubGates;
    drone.clear();
    drone.add(craft.drone);
    props = craft.props;
    models = loaded;
    if (level === hub) sky.intensity = 2.8;      // the painted pieces are darker than the stand-ins
    source = 'models';
  }
  const ready = loadModels(T).then(dress).catch(error => console.warn('[CHRONODRONE] using procedural models', error));

  /* An open-air world: stand-ins at once, its Blender kit when it arrives. */
  function build(next) {
    const group = new T.Group();
    const scenery = makeOutdoor(T, next);
    group.add(scenery);
    const actors = next.actors.map(data => {
      const node = new T.Group();
      node.add(makeActor(T));
      group.add(node);
      return { data, node };
    });
    const entry = { group, actors, gates: place(() => makeGate(T), next, group) };
    scene.add(group);
    ready.then(async () => {
      if (!models) return;
      const kit = await models.world(next.id);
      const lit = entry.gates.map(g => g.userData.light.color.getHex());
      for (const { data, node } of actors) {
        const model = kit.getObjectByName(`actor_${data.kind}`);
        if (model) { node.clear(); node.add(model.clone()); }
      }
      for (const child of [...kit.children]) if (child.name.startsWith('actor_')) kit.remove(child);
      group.remove(scenery, ...entry.gates);
      group.add(kit);
      const old = entry.gates;
      entry.gates = place(models.gate, next, group);
      entry.gates.forEach((g, i) => g.userData.light.color.setHex(lit[i]));
      if (gates === old) gates = entry.gates;
      else if (level === next && course) for (const g of entry.gates) g.visible = false;
    }).catch(error => console.warn(`[CHRONODRONE] ${next.id}: using the stand-in`, error));
    return entry;
  }

  function setLevel(id) {
    level = LEVELS[id];
    const outdoor = Boolean(level.outdoor);
    if (outdoor && !worlds.has(id)) worlds.set(id, build(level));
    for (const [key, entry] of worlds) entry.group.visible = key === id;
    stage.visible = !outdoor;
    gates = outdoor ? worlds.get(id).gates : hubGates;
    const style = level.look ?? { sky: 0x070b18, near: 30, far: 90, sun: 1.4, hemi: models ? 2.8 : 1.6 };
    scene.background.setHex(style.sky);
    scene.fog.color.setHex(style.sky);
    scene.fog.near = style.near;
    scene.fog.far = style.far;
    sun.intensity = style.sun;
    sky.intensity = style.hemi;
    sky.groundColor.setHex(style.bounce ?? 0x1a1430);     // light coming back off the ground
    portalLight.visible = !outdoor;
    markers.clear();
  }

  const spot = {};
  function moveActors(t) {
    for (const { data, node } of worlds.get(level.id)?.actors ?? []) {
      actorAt(data, t, spot);
      node.position.set(spot.x, spot.y, spot.z);
      node.rotation.y = spot.yaw;
    }
  }

  const look = { yaw: 0, pitch: 0.12, free: false };
  const fisheye = createFisheye(T, renderer, quality.antialias ? 4 : 0);
  const tilt = new T.Quaternion(), RIGHT = new T.Vector3(1, 0, 0), offset = new T.Vector3(), heading = new T.Vector3();

  function setFov(vertical) {
    if (Math.abs(camera.fov - vertical) < 0.01) return;
    camera.fov = vertical;
    camera.updateProjectionMatrix();
  }
  let calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  /* gate colours: the second set stays apart for red-green and blue-yellow colour blindness */
  const PALETTES = { standard: { idle: 0x4de8ff, next: 0xff6bb0, passed: 0xffd166 }, safe: { idle: 0x2f5bff, next: 0xff9a00, passed: 0xffffff } };
  let paint = PALETTES.standard;
  /* the player's accessibility and quality choices */
  function configure({ palette, reducedMotion, tier }) {
    paint = PALETTES[palette] ?? PALETTES.standard;
    calm = reducedMotion ?? calm;
    renderer.setPixelRatio(tier && tier !== 'auto' ? pixelRatioFor(tier, devicePixelRatio || 1) : quality.pixelRatio);
    resize();
  }

  function resize() {
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
  }

  function spinRings(t) {
    for (const [i, r] of rings.entries()) r.rotation.z = t * (i % 2 ? -0.5 : 0.35) * (1 + i * 0.3);
    core.scale.y = 1 + Math.sin(t * 3) * 0.12;
  }

  /* view: 'fpv' | 'chase' | 'los'. `blend` interpolates between the last two sim steps. */
  function flight(seconds, quad, blend, { view, uptilt, fov, lens, time = 0 }) {
    moveActors(time);
    spinRings(calm ? 0 : seconds);
    for (const m of markers.children) if (m.userData.kind !== 'floor') m.rotation.y = seconds * 1.2;
    const x = quad.prev.x + (quad.pos.x - quad.prev.x) * blend;
    const y = quad.prev.y + (quad.pos.y - quad.prev.y) * blend;
    const z = quad.prev.z + (quad.pos.z - quad.prev.z) * blend;
    drone.scale.setScalar(1);
    drone.position.set(x, y - 0.16, z);
    drone.quaternion.set(quad.q.x, quad.q.y, quad.q.z, quad.q.w);
    drone.visible = view !== 'fpv';
    for (const [i, p] of props.entries()) p.rotation.y += quad.armed ? (0.5 + quad.motor) * (i % 3 ? 1 : -1) : 0;

    if (view === 'fpv') {
      // `fov` is horizontal, as FPV cameras are sold; keep it sensible on very wide screens
      const vertical = 2 * Math.atan(Math.tan(fov * Math.PI / 360) / camera.aspect) * 180 / Math.PI;
      setFov(Math.max(55, Math.min(115, vertical)));
      camera.position.set(x, y, z);
      camera.quaternion.copy(drone.quaternion).multiply(tilt.setFromAxisAngle(RIGHT, uptilt * Math.PI / 180));
    } else if (view === 'orbit') {
      setFov(60);
      const a = calm ? 0.8 : time * 0.7;
      camera.position.set(x + Math.sin(a) * 2.6, Math.max(0.4, y + 0.9), z + Math.cos(a) * 2.6);
      camera.lookAt(x, y, z);
    } else if (view === 'chase') {
      setFov(70);
      heading.set(0, 0, -1).applyQuaternion(drone.quaternion).setY(0);
      if (heading.lengthSq() > 0.05) offset.copy(heading.normalize()).multiplyScalar(-1.6);
      else if (offset.lengthSq() === 0) offset.set(0, 0, 1.6);
      camera.position.set(x + offset.x, Math.max(0.4, y + 0.55), z + offset.z);
      camera.lookAt(x, y, z);
    } else {
      setFov(45);
      camera.position.set(0, 1.7, level.outdoor ? level.spawn.z + 5 : level.size.depth / 2 - 1.5);
      camera.lookAt(x, y, z);
    }
    if (view === 'fpv' && lens && !calm) fisheye.render(scene, camera);
    else renderer.render(scene, camera);
  }

  function frame(seconds) {
    const t = calm ? 0 : seconds;
    const hover = level.spawn.y + 1.35 + Math.sin(t * 2.1) * 0.12;
    setFov(65);
    drone.visible = true;
    drone.scale.setScalar(5);
    drone.position.set(level.spawn.x, hover, level.spawn.z - 3);
    drone.rotation.set(Math.sin(t * 1.3) * 0.08, t * 0.4 + 0.6, Math.sin(t * 1.7) * 0.07);
    for (const [i, p] of props.entries()) p.rotation.y = t * (i % 3 ? 41 : -37);
    spinRings(t);
    // a tall screen needs to stand further back to keep the room in view
    const back = camera.aspect < 1 ? 4 : 0;
    const yaw = look.free ? look.yaw : Math.sin(t * 0.12) * 0.35;
    camera.position.set(Math.sin(yaw) * (8 + back), 3.2 + (look.free ? look.pitch * 6 : 0), level.spawn.z - 3 + Math.cos(yaw) * (8 + back));
    camera.lookAt(0, 2.6, 0);
    renderer.render(scene, camera);
  }

  addEventListener('resize', resize);
  resize();
  const passed = i => gates[i].userData.light.color.setHex(paint.passed);
  const markers = new T.Group();
  scene.add(markers);
  const shapes = {
    ring: new T.TorusGeometry(1, 0.045, 6, 36),
    floor: new T.TorusGeometry(1, 0.06, 4, 40),
    spark: new T.OctahedronGeometry(1)
  };
  const markerMaterial = new T.MeshBasicMaterial({ color: 0xff6bb0, transparent: true, opacity: 0.85 });
  /* where the mission wants you; `nextGate` is lit pink */
  function setMarkers(list, nextGate) {
    markers.clear();
    for (const m of list) {
      const mesh = new T.Mesh(shapes[m.kind], markerMaterial);
      mesh.position.set(m.x, m.y, m.z);
      mesh.scale.setScalar(m.r);
      if (m.kind === 'floor') mesh.rotation.x = -Math.PI / 2;
      mesh.userData.kind = m.kind;
      markers.add(mesh);
    }
    gates.forEach((g, i) => g.userData.light.color.setHex(i === nextGate ? paint.next : paint.idle));
  }
  const clearGates = () => { for (const g of gates) g.userData.light.color.setHex(paint.idle); };
  /* Things only some missions have: jumpers, the ball, a parcel, hoops and ghost craft.
   * Each item is { key, kind, x, y, z, yaw?, open?, color? }; nodes are reused by key. */
  const extras = new Map();
  const ghostPaint = new T.MeshBasicMaterial({ color: 0x9fe8ff, transparent: true, opacity: 0.45, depthWrite: false });
  const solidPaint = color => new T.MeshBasicMaterial({ color });
  function makeExtra({ kind, color, size }) {
    const node = new T.Group();
    const mesh = (geometry, material) => node.add(new T.Mesh(geometry, material));
    const model = (name, scale) => {
      const m = models?.prop(name);
      if (!m) return false;
      m.scale.setScalar(scale);
      node.add(m);
      return true;
    };
    if (kind === 'ball') { if (!model('ball', BALL.radius / 0.18)) mesh(new T.IcosahedronGeometry(BALL.radius, 1), solidPaint(0xe8edf7)); }
    else if (kind === 'parcel') { if (!model('package', 2.5)) mesh(new T.BoxGeometry(0.4, 0.28, 0.5), solidPaint(0xc2925a)); }
    else if (kind === 'diver') {
      if (!model('skydiver', 1)) mesh(new T.BoxGeometry(0.5, 0.3, 1), solidPaint(0xff7a33));
      if (!model('canopy', 1)) { const top = new T.Mesh(new T.BoxGeometry(3.5, 0.15, 1.2), solidPaint(0xff6bb0)); top.position.y = 3; node.add(top); }
    } else if (kind === 'hoop') mesh(new T.TorusGeometry(1.5, 0.08, 6, 32), new T.MeshBasicMaterial({ color, transparent: true }));
    else if (kind === 'hazard') {
      mesh(new T.IcosahedronGeometry(size, 1), solidPaint(0x5a2a20));
      mesh(new T.IcosahedronGeometry(size * 1.04, 0), new T.MeshBasicMaterial({ color: 0xff7a33, wireframe: true }));
    }
    else if (kind === 'goal') mesh(new T.TorusGeometry(BALL.goal, 0.12, 6, 40), solidPaint(0xffd166));
    else mesh(new T.OctahedronGeometry(0.2), ghostPaint);
    scene.add(node);
    return node;
  }
  function setExtras(list) {
    const seen = new Set();
    for (const item of list) {
      let node = extras.get(item.key);
      if (!node) extras.set(item.key, node = makeExtra(item));
      seen.add(item.key);
      node.position.set(item.x, item.y, item.z);
      node.rotation.y = item.yaw ?? 0;
      if (item.kind === 'diver' && node.children[1]) node.children[1].visible = Boolean(item.open);
      if (item.kind === 'hoop') node.children[0].material.opacity = item.faint ? 0.18 : 1;
    }
    for (const [key, node] of extras) if (!seen.has(key)) { scene.remove(node); extras.delete(key); }
  }
  /* the Paradox eras: the same place, washed warm or cold */
  function setEra(era) {
    const base = (level.look ?? { sky: 0x070b18 }).sky;
    scene.background.setHex(base);
    if (era) scene.background.lerp(new T.Color(era === 'past' ? 0x1f4a8a : 0x8a1f5c), 0.55);
    scene.fog.color.copy(scene.background);
  }
  /* a custom track replaces the world's own gates; call after setLevel */
  let course = null;
  function setCourse(list) {
    if (course) {
      scene.remove(course.group);
      course = null;
    }
    const own = level.outdoor ? worlds.get(level.id).gates : hubGates;
    for (const g of own) g.visible = !list;
    gates = own;
    if (!list) return;
    const group = new T.Group();
    scene.add(group);
    course = { group, gates: place(models ? models.gate : () => makeGate(T), { gates: list }, group) };
    gates = course.gates;
  }
  return { frame, flight, passed, clearGates, setMarkers, setExtras, setEra, setLevel, setCourse, configure, canvas, look, quality, get source() { return source; } };
}
