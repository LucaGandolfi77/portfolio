/* Vetralia — scena Three.js. Legge lo stato della partita, non lo modifica mai. */

import * as THREE from 'three';
import { GLTFLoader } from '../../_vendor/three-addons/GLTFLoader.js';
import { mergeGeometries } from '../../_vendor/three-addons/BufferGeometryUtils.js';
import { HEROES, HERO_IDS, RULES, SPRING } from './config.js';
import { W, H, cell, toWorld, BASES } from './map.js';
import { tracePath } from './sim.js';

export const TEAM = ['#3f86dd', '#e4573d'];
const TAU = Math.PI * 2;
const C = (h) => new THREE.Color(h);

export async function createRenderer(canvas) {
  const gl = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  gl.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  scene.background = C('#173f49');
  scene.fog = new THREE.Fog('#173f49', 34, 62);
  const camera = new THREE.PerspectiveCamera(40, 1, 1, 90);
  scene.add(new THREE.HemisphereLight('#f4f1ff', '#4f4a68', 1.75));
  const sun = new THREE.DirectionalLight('#ffe9cc', 2.0);
  sun.position.set(-6, 14, 7);
  scene.add(sun);

  const models = await loadModels();
  const field = buildField(scene, models);
  const fx = buildEffects(scene, models);
  const view = { units: [], dpr: 1, shake: 0, focus: new THREE.Vector3(), zoom: 1, time: 0 };

  function resize() {
    const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
    gl.setPixelRatio(view.dpr);
    gl.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    // almeno 10,2 m in altezza e 10 m in larghezza, in qualunque orientamento
    const tan = Math.tan((camera.fov * Math.PI) / 360);
    view.dist = Math.max(10.2 / (2 * tan), 10 / camera.aspect / (2 * tan));
  }
  const maxDpr = Math.min(devicePixelRatio || 1, 2);
  view.dpr = maxDpr;
  resize();

  /* Risoluzione adattiva: scende se il telefono fatica, risale con prudenza. */
  const perf = { t: 0, n: 0, good: 0 };
  function adapt(dt) {
    perf.t += dt; perf.n++;
    if (perf.t < 1.5) return;
    const fps = perf.n / perf.t; perf.t = 0; perf.n = 0;
    view.fps = fps;
    if (fps < 45 && view.dpr > 0.8) { view.dpr = Math.max(0.8, view.dpr - 0.25); perf.good = -6; resize(); }
    else if (fps > 57 && view.dpr < maxDpr && ++perf.good > 3) { view.dpr = Math.min(maxDpr, view.dpr + 0.25); perf.good = 0; resize(); }
  }

  function setMatch(m) {
    for (const u of view.units) scene.remove(u.root);
    view.units = m.units.map((u) => {
      const a = makeAutomaton(models[u.hero], TEAM[u.team], u);
      scene.add(a.root);
      return a;
    });
    fx.clear();
    const p = m.units[0];
    view.focus.set(p.x, 0, p.z);
  }

  function draw(m, dt, { player = null, aim = null, wide = false, reduce = false } = {}) {
    view.time += dt;
    for (const a of view.units) poseAutomaton(a, m, dt, view.time, player, fx, reduce);
    field.update(m, dt, view.time);
    fx.update(m, dt, view.time, player, aim);

    const goal = player ? new THREE.Vector3(player.x, 0, player.z) : new THREE.Vector3(Math.sin(view.time * 0.12) * 7, 0, 0);
    if (player && aim && aim.on) goal.add(new THREE.Vector3(aim.ax * 1.4, 0, aim.az * 1.4));
    goal.x = Math.max(-W / 2 + 6, Math.min(W / 2 - 6, goal.x));
    goal.z = Math.max(-H / 2 + 4.5, Math.min(H / 2 - 4, goal.z));
    view.focus.lerp(goal, 1 - Math.exp(-6 * dt));
    view.shake = Math.max(0, view.shake - dt * 2.4);
    const s = reduce ? 0 : view.shake * view.shake * 0.35;
    const d = view.dist * (wide ? 1.35 : 1);
    camera.position.set(view.focus.x + (Math.random() - 0.5) * s, d * 0.84, view.focus.z + d * 0.54 + (Math.random() - 0.5) * s);
    camera.lookAt(view.focus.x, 0.4, view.focus.z);
    gl.render(scene, camera);
  }

  const tmp = new THREE.Vector3();
  function project(x, y, z) {
    tmp.set(x, y, z).project(camera);
    return { x: (tmp.x * 0.5 + 0.5) * canvas.clientWidth, y: (-tmp.y * 0.5 + 0.5) * canvas.clientHeight, off: tmp.z > 1 || Math.abs(tmp.x) > 1.05 || Math.abs(tmp.y) > 1.1 };
  }
  /** Punto del terreno sotto un pixel, per la mira col mouse. */
  const ray = new THREE.Raycaster(), ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.6);
  function pick(px, py) {
    ray.setFromCamera(new THREE.Vector2((px / canvas.clientWidth) * 2 - 1, 1 - (py / canvas.clientHeight) * 2), camera);
    return ray.ray.intersectPlane(ground, tmp) ? { x: tmp.x, z: tmp.z } : null;
  }

  return {
    setMatch, draw, resize, adapt, project, pick, fx, view,
    shake: (k) => { view.shake = Math.min(1, view.shake + k); },
    portraits: () => portraits(models),
    info: () => ({ calls: gl.info.render.calls, triangles: gl.info.render.triangles, dpr: view.dpr, fps: view.fps })
  };
}

/* ---------- Modelli ---------- */

async function loadModels() {
  const loader = new GLTFLoader();
  const names = [...HERO_IDS, 'props'];
  const files = await Promise.all(names.map((n) => loader.loadAsync(`./models/${n}.glb`)));
  return Object.fromEntries(files.map((f, i) => [names[i], f.scene]));
}

const PARTS = new Map();
/** Fonde i materiali di una parte in colori per vertice: una sola chiamata di
    disegno per parte, più una per le zone luminose. */
function bake(node, team) {
  const key = node.uuid + team;
  if (PARTS.has(key)) return PARTS.get(key);
  const lit = [], glow = [];
  const meshes = node.isMesh ? [node] : node.children.filter((c) => c.isMesh);
  for (const mesh of meshes) {
    const name = mesh.material.name;
    const color = name === 'team' ? C(team) : mesh.material.color;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', mesh.geometry.attributes.position);
    g.setAttribute('normal', mesh.geometry.attributes.normal);
    g.setIndex(mesh.geometry.index);
    const n = g.attributes.position.count, col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) color.toArray(col, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    (name.startsWith('glow') ? glow : lit).push(g);
  }
  const out = { lit: lit.length ? mergeGeometries(lit) : null, glow: glow.length ? mergeGeometries(glow) : null };
  PARTS.set(key, out);
  return out;
}
const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true });
const bodyMat = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.12 });

function build(model, team, mat) {
  const root = new THREE.Group(), parts = {};
  for (const node of model.children) {
    const g = new THREE.Group(), { lit, glow } = bake(node, team);
    if (lit) g.add(new THREE.Mesh(lit, mat));
    if (glow) g.add(new THREE.Mesh(glow, glowMat));
    g.position.copy(node.position);
    g.userData.base = node.position.clone();
    parts[node.name] = g;
    root.add(g);
  }
  return { root, parts };
}

function makeAutomaton(model, team, u) {
  const mat = bodyMat();
  const { root, parts } = build(model, team, mat);
  const rig = new THREE.Group();
  rig.add(...root.children);
  rig.scale.setScalar(1.2);   // più grandi dell'ingombro reale, per leggerli su uno schermo piccolo
  const holder = new THREE.Group();
  holder.add(rig);
  holder.position.set(u.x, 0, u.z);

  const disc = new THREE.Mesh(new THREE.CircleGeometry(u.def.radius + 0.12, 24), new THREE.MeshBasicMaterial({ color: '#1a1020', transparent: true, opacity: 0.38, depthWrite: false }));
  disc.rotation.x = -Math.PI / 2; disc.position.y = 0.02;
  const ring = new THREE.Mesh(new THREE.RingGeometry(u.def.radius + 0.12, u.def.radius + 0.22, 28), new THREE.MeshBasicMaterial({ color: team, transparent: true, opacity: 0.9, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.03;
  holder.add(disc, ring);

  // ingranaggi portati sopra la testa
  const cargo = [0, 1].map((i) => {
    const g = new THREE.Mesh(gearGeo(model), gearMat);
    g.position.set((i - 0.5) * 0.42, 2.3, 0); g.scale.setScalar(0.8); g.visible = false;
    holder.add(g);
    return g;
  });

  let shield = null;
  if (u.def.full.kind === 'shield') {
    const f = u.def.full, slats = [];
    for (let i = 0; i < 9; i++) {
      const a = (i / 8 - 0.5) * 2 * f.arc;
      const g = new THREE.BoxGeometry(0.3, 1.15, 0.05);
      g.rotateY(a); g.translate(Math.sin(a) * f.reach, 0.72, Math.cos(a) * f.reach);
      slats.push(g);
    }
    shield = new THREE.Mesh(mergeGeometries(slats), new THREE.MeshStandardMaterial({ color: '#f3cf7a', roughness: 0.3, metalness: 0.3, transparent: true, opacity: 0.85 }));
    shield.visible = false;
    rig.add(shield);
  }
  return { root: holder, rig, parts, mat, u, cargo, shield, ring, walk: 0, flash: 0, kick: 0, fall: 0, spin: 0, join: 1, act: 0, puff: 0, was: true };
}

let sharedGear = null;
const gearMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.25, emissive: '#5a3a08', emissiveIntensity: 0.6 });
const gearGeo = () => sharedGear;

const turn = (from, to, k) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * k;

/* Posa del braccio per ogni tipo di colpo: rinculo, soffio, getto… */
const ACT = { fan: [0.5, 0], twin: [-0.5, 0.12], lob: [-0.9, -0.1], steam: [0.12, 0.1], bounce: [0.22, 0], bubble: [-0.3, 0.12] };

function poseAutomaton(a, m, dt, time, player, fx, reduce) {
  const { u, parts: p } = a, k = 1 - Math.exp(-26 * dt);
  const jump = Math.hypot(u.x - a.root.position.x, u.z - a.root.position.z) > 2.5;
  a.root.position.x += (u.x - a.root.position.x) * (jump ? 1 : k);
  a.root.position.z += (u.z - a.root.position.z) * (jump ? 1 : k);
  a.rig.rotation.y = turn(a.rig.rotation.y, u.face, 1 - Math.exp(-16 * dt));

  // chi cade si sfascia: le parti si aprono e affondano
  a.fall = u.alive ? 0 : Math.min(1, a.fall + dt * 1.6);
  a.root.visible = u.alive || a.fall < 1;
  // al rientro le parti cadono dall'alto e si rimontano
  if (u.alive && !a.was) a.join = 0;
  a.was = u.alive;
  a.join = Math.min(1, a.join + dt * 1.7);
  const won = m.over && m.over.winner === u.team && u.alive, lost = m.over && m.over.winner === 1 - u.team;
  const speed = Math.hypot(u.vx, u.vz) / u.def.speed, slow = u.spring <= 0;
  a.walk += dt * (6 + speed * 8);
  a.kick = Math.max(0, a.kick - dt * 5); a.flash = Math.max(0, a.flash - dt * 6);
  const s = Math.sin(a.walk) * Math.min(1, speed) * 0.75;
  // la carica rimasta si vede: con la molla scarica l'automa si affloscia
  const droop = lost ? 1 : u.spring < SPRING.low ? 1 - u.spring / SPRING.low : 0;
  const cheer = won && !reduce ? Math.abs(Math.sin(time * 5.5 + u.id)) : 0;
  const [lift, lean] = ACT[u.def.attack.kind], casting = u.aimHold > 0.36 ? 1 : 0;
  a.act += (casting - a.act) * (1 - Math.exp(-12 * dt));
  const breath = Math.sin(time * 2.2 + u.id * 1.7) * 0.018;
  const tick = u.winding > 0 ? Math.sin(time * 42) * 0.03 : 0;
  if (p.legL) { p.legL.rotation.x = s; p.legR.rotation.x = -s; }
  if (p.armL) { p.armL.rotation.x = -s * 0.6 + droop * 0.5 - cheer * 2.6 - a.act * 1.3; p.armR.rotation.x = s * 0.25 + a.kick * lift + droop * 0.5 - cheer * 2.2 - a.act * 0.9; }
  p.head.rotation.set(droop * 0.45, Math.sin(time * 1.3 + u.id) * 0.08, tick);
  p.body.scale.setScalar(1);
  p.body.rotation.set(speed * 0.1 - a.kick * 0.12 + a.kick * lean, won ? Math.sin(time * 5.5) * 0.25 : 0, Math.sin(a.walk) * 0.045 * speed + tick);
  a.spin += dt * (u.winding > 0.05 ? 13 : slow ? 0 : -1.6 - speed * 1.5);
  if (p.key) p.key.rotation.z = a.spin;
  a.rig.position.y = cheer * 0.45 + Math.abs(Math.sin(a.walk)) * 0.07 * Math.min(1, speed) - droop * 0.05;
  for (const [name, part] of Object.entries(p)) {
    const b = part.userData.base, f = a.fall, i = name.length + name.charCodeAt(name.length - 1);
    const order = (i * 7 % 5) / 5 * 0.45, j = Math.max(0, Math.min(1, (a.join - order) / 0.55)), up = (1 - j) * (1 - j);
    part.position.set(b.x * (1 + f * 2.4) + Math.sin(i * 7) * f * 0.8, Math.max(0.05, b.y * (1 - f) + Math.sin(f * Math.PI) * 0.7) + up * 3.2, b.z + Math.cos(i * 5) * f * 0.8);
    if (f) part.rotation.x += f * 3;
    part.scale.setScalar((1 - f * f * 0.9) * (j > 0 ? 1 : 0.001));
    if (!f) part.scale.y *= 1 + (name === 'body' ? breath - a.kick * 0.07 : 0);
  }
  const wet = u.slowT > 0 || u.flooded > 0;
  a.mat.emissive.set(u.safe > 0 ? '#5c7f8f' : a.flash > 0.1 ? '#ffffff' : wet ? '#1f9fc4' : '#ffffff');
  a.mat.emissiveIntensity = u.safe > 0 ? 0.35 + Math.sin(time * 12) * 0.2 : a.flash > 0.1 ? a.flash * 0.6 : wet ? 0.45 : 0;
  // sbuffi: dalla schiena mentre si carica, dalla testa quando la molla è agli sgoccioli
  a.puff -= dt;
  if (u.alive && a.puff <= 0 && !reduce) {
    a.puff = 0.16;
    const bx = u.x - Math.sin(u.face) * 0.55, bz = u.z - Math.cos(u.face) * 0.55;
    if (u.winding > SPRING.windDelay) fx.puff(bx, 1, bz, { vy: 1.2, size: 0.13, life: 0.5 });
    else if (u.hero === 'ghisa') fx.puff(u.x + Math.cos(u.face) * 0.32, 2, u.z - Math.sin(u.face) * 0.32, { vy: 1.1, size: 0.13, life: 0.8 });
    else if (droop > 0.3) fx.puff(u.x, 1.8, u.z, { vy: 0.8, size: 0.1, life: 0.6, tint: '#c9c2cc' });
  }
  a.cargo.forEach((g, i) => { g.visible = u.alive && u.gears > i; g.position.x = u.gears > 1 ? (i - 0.5) * 0.46 : 0; g.rotation.y = time * 2 + i; });
  if (a.shield) { a.shield.visible = u.alive && u.shieldT > 0; a.shield.material.opacity = 0.35 + 0.55 * Math.max(0, u.shield / u.def.full.absorb); }
  a.ring.scale.setScalar(u === player ? 1.08 : 1);
}

/* ---------- Campo ---------- */

function buildField(scene, models) {
  for (const n of models.props.children) if (n.name === 'gear') sharedGear = bake(n, '#fff').lit;
  const floor = [], tall = [], cabinet = [], glass = [], canal = [];
  for (let cz = 0; cz < H; cz++) for (let cx = 0; cx < W; cx++) {
    const c = cell(cx, cz), p = toWorld(cx, cz);
    if (c === '~') { canal.push(p); continue; }
    floor.push({ ...p, cx, cz });
    if (c === '#') tall.push(p);
    if (c === 'c') { cabinet.push(p); glass.push({ ...p, cx, cz }); }
  }
  const inst = (geo, mat, list, place) => {
    const mesh = new THREE.InstancedMesh(geo, mat, list.length), o = new THREE.Object3D(), col = new THREE.Color();
    list.forEach((p, i) => {
      o.position.set(p.x, 0, p.z); o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1);
      const tint = place(o, p, i); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix);
      mesh.setColorAt(i, col.set(tint || '#ffffff'));
    });
    mesh.frustumCulled = false;
    scene.add(mesh);
    return mesh;
  };
  const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.75, ...o });
  const hash = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5; return s - Math.floor(s); };
  const stones = ['#9fa3a8', '#989ca3', '#a7aaad', '#93989f'];   // pietra fredda: l'ottone degli ingranaggi risalta
  const slab = new THREE.BoxGeometry(1, 0.6, 1);
  inst(slab, std({}), floor, (o, p) => {
    o.position.y = -0.3 - hash(p.cx, p.cz) * 0.018;
    const r = Math.hypot(p.x, p.z);
    if (r < 3.6) return hash(p.cx, p.cz) < 0.5 ? '#8d5a52' : '#83524c';           // cotto attorno alla fornace
    for (let t = 0; t < 2; t++) if (Math.hypot(p.x - BASES[t].x, p.z - BASES[t].z) < 2.6) return t ? '#b98a80' : '#7f9dbb';
    return (p.cz + 2) % 6 === 0 ? '#878c95' : stones[Math.floor(hash(p.cx, p.cz) * 4)];
  });
  inst(new THREE.BoxGeometry(1, 1.1, 1), std({}), tall, (o, p) => { o.position.y = 0.5; return Math.round(p.x + p.z) % 2 ? '#9c5644' : '#a8604a'; });
  inst(new THREE.BoxGeometry(1.08, 0.16, 1.08), std({}), tall, (o) => { o.position.y = 1.1; return '#d8cdb8'; });
  // vetrine: legno, vetro colorato, cornicione d'ottone
  inst(new THREE.BoxGeometry(0.98, 0.4, 0.98), std({}), cabinet, (o) => { o.position.y = 0.2; return '#6d4430'; });
  const hues = ['#58c4b6', '#e8a13c', '#d5608a', '#6e9be0'];
  inst(new THREE.BoxGeometry(0.9, 0.62, 0.9), std({ roughness: 0.12, emissive: '#ffffff', emissiveIntensity: 0.06 }), glass, (o, p) => { o.position.y = 0.7; return hues[Math.floor(hash(p.cx, p.cz) * 4)]; });
  inst(new THREE.BoxGeometry(1, 0.1, 1), std({ roughness: 0.35 }), cabinet, (o) => { o.position.y = 1.05; return '#5c4a5e'; });

  // l'acqua passa sotto i canali e circonda l'isola
  const water = new THREE.Mesh(new THREE.PlaneGeometry(140, 110, 1, 1), new THREE.ShaderMaterial({
    uniforms: { t: { value: 0 } },
    vertexShader: 'varying vec2 p; void main(){ vec4 w = modelMatrix * vec4(position,1.0); p = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: 'uniform float t; varying vec2 p; void main(){ float a = sin(p.x*1.7+t)+sin(p.y*2.3-t*1.3)+sin((p.x+p.y)*1.1+t*.7); float l = smoothstep(1.5,2.4,a); vec3 c = mix(vec3(.055,.30,.34), vec3(.10,.45,.46), .5+.2*a); c = mix(c, vec3(.55,.85,.78), l*.5); float r = length(p*vec2(.03,.042)); c = mix(c, vec3(.09,.247,.286), smoothstep(.5,1.1,r)); gl_FragColor = vec4(c,1.0); }'
  }));
  water.rotation.x = -Math.PI / 2; water.position.y = -0.26;
  scene.add(water);

  const node = (n) => models.props.children.find((c) => c.name === n);
  const place = (name, team, x, z) => {
    const { lit, glow } = bake(node(name), team), g = new THREE.Group();
    g.add(new THREE.Mesh(lit, bodyMat())); if (glow) g.add(new THREE.Mesh(glow, glowMat));
    g.position.set(x, 0, z); scene.add(g);
    return g;
  };
  const furnace = place('furnace', '#fff', 0, 0);
  const light = new THREE.PointLight('#ff9a3c', 22, 9, 1.7);
  light.position.set(0, 2.6, 0); scene.add(light);

  const bases = BASES.map((b, t) => {
    place('carillon', TEAM[t], b.x, b.z);
    const drum = place('drum', TEAM[t], b.x, b.z);
    const zone = new THREE.Mesh(new THREE.RingGeometry(RULES.baseRadius - 0.07, RULES.baseRadius, 48), new THREE.MeshBasicMaterial({ color: TEAM[t], transparent: true, opacity: 0.8, depthWrite: false }));
    zone.rotation.x = -Math.PI / 2; zone.position.set(b.x, 0.035, b.z); scene.add(zone);
    const gears = Array.from({ length: RULES.goal }, (_, i) => {
      const a = (i / RULES.goal) * TAU, g = new THREE.Mesh(gearGeo(), gearMat);
      g.position.set(b.x + Math.cos(a) * 0.72, 0.38, b.z + Math.sin(a) * 0.72); g.scale.setScalar(0.75); scene.add(g);
      return g;
    });
    return { drum, zone, gears, pop: Array(RULES.goal).fill(0) };
  });

  const free = new THREE.InstancedMesh(gearGeo(), gearMat, 20); free.frustumCulled = false; scene.add(free);
  const halo = new THREE.InstancedMesh(new THREE.RingGeometry(0.42, 0.52, 24), new THREE.MeshBasicMaterial({ color: '#ffe08a', transparent: true, opacity: 0.75, depthWrite: false }), 20);
  halo.frustumCulled = false; scene.add(halo);
  const o = new THREE.Object3D();

  return {
    update(m, dt, time) {
      water.material.uniforms.t.value = time;
      light.intensity = 21 + Math.sin(time * 9) * 3 + Math.sin(time * 23) * 2;
      const puff = m.eject < 0.8 ? Math.sin(time * 40) * 0.025 : 0;
      furnace.scale.set(1 + puff, 1 - puff, 1 + puff);
      bases.forEach((b, t) => {
        const busy = m.units.some((u) => u.alive && u.working && u.work > 0 && Math.hypot(u.x - BASES[t].x, u.z - BASES[t].z) < RULES.baseRadius);
        b.drum.rotation.y += dt * (0.25 + m.score[t] * 0.12 + (busy ? 4 : 0));
        b.zone.material.opacity = busy ? 0.55 + Math.sin(time * 14) * 0.4 : 0.75;
        b.gears.forEach((g, i) => {
          const want = m.score[t] > i ? 1 : 0;
          b.pop[i] += (want - b.pop[i]) * (1 - Math.exp(-9 * dt));
          g.visible = b.pop[i] > 0.02; g.scale.setScalar(0.75 * b.pop[i]); g.rotation.y = (i % 2 ? -1 : 1) * time * 0.9;
        });
      });
      free.count = halo.count = Math.min(20, m.gears.length);
      m.gears.slice(0, 20).forEach((g, i) => {
        const k = g.wait > 0 ? 1 - g.wait / 0.7 : 1;
        o.position.set(g.fx + (g.x - g.fx) * k, 0.5 + Math.sin(k * Math.PI) * 2.6 + Math.sin(time * 3 + g.id) * 0.08, g.fz + (g.z - g.fz) * k);
        o.rotation.set(0.5, time * 2 + g.id, 0); o.scale.setScalar(1.05); o.updateMatrix(); free.setMatrixAt(i, o.matrix);
        o.position.set(g.x, 0.04, g.z); o.rotation.set(-Math.PI / 2, 0, 0); o.scale.setScalar(1 + Math.sin(time * 4 + g.id) * 0.1); o.updateMatrix(); halo.setMatrixAt(i, o.matrix);
      });
      free.instanceMatrix.needsUpdate = halo.instanceMatrix.needsUpdate = true;
    }
  };
}

/* ---------- Colpi, particelle, mira ---------- */

function buildEffects(scene, models) {
  const MAX = 220, o = new THREE.Object3D(), col = new THREE.Color();
  const many = (geo, mat, n) => { const x = new THREE.InstancedMesh(geo, mat, n); x.frustumCulled = false; x.setColorAt(0, col.set('#fff')); x.count = 0; scene.add(x); return x; };
  const flat = (geo) => { geo.rotateX(-Math.PI / 2); return geo; };
  const basic = (p = {}) => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, ...p });
  const bits = many(new THREE.BoxGeometry(0.13, 0.13, 0.13), new THREE.MeshBasicMaterial(), MAX);
  const bolts = many(new THREE.BoxGeometry(0.15, 0.15, 0.5), new THREE.MeshBasicMaterial(), 80);
  const blobs = many(new THREE.SphereGeometry(0.24, 14, 10), new THREE.MeshBasicMaterial(), 40);
  const marks = many(flat(new THREE.RingGeometry(0.9, 1, 32)), basic({ opacity: 0.8 }), 40);
  const pools = many(flat(new THREE.CircleGeometry(1, 28)), basic({ opacity: 0.55 }), 24);
  const waves = many(flat(new THREE.RingGeometry(0.82, 1, 36)), basic({ opacity: 0.75 }), 24);
  const shards = many(new THREE.TetrahedronGeometry(0.17), new THREE.MeshStandardMaterial({ roughness: 0.08, metalness: 0.2, transparent: true, opacity: 0.85, emissive: '#6fd6cf', emissiveIntensity: 0.25 }), 90);
  const steam = many(new THREE.SphereGeometry(1, 9, 7), new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: '#9aa6b5', transparent: true, opacity: 0.42, depthWrite: false }), 160);
  const bubbles = many(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshStandardMaterial({ roughness: 0.05, transparent: true, opacity: 0.62, emissive: '#4fb7d6', emissiveIntensity: 0.35, depthWrite: false }), 30);
  const tides = many(flat(new THREE.CircleGeometry(1, 40)), basic({ opacity: 0.5 }), 8);
  const node = models.props.children.find((c) => c.name === 'mirror');
  const mirrors = Array.from({ length: 4 }, () => { const { lit } = bake(node, '#fff'), g = new THREE.Mesh(lit, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.12, metalness: 0.3, emissive: '#3b7f86', emissiveIntensity: 0.3 })); g.visible = false; scene.add(g); return g; });
  // tratti della mira che rimbalza
  const legs = [0, 1].map(() => { const g = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 1).rotateX(-Math.PI / 2).translate(0, 0, 0.5), null); g.visible = false; g.renderOrder = 3; scene.add(g); return g; });
  let particles = [], rings = [], puffs = [], glassy = [];

  // anello della molla attorno ai piedi del giocatore
  const SEG = 60;
  const arc = new THREE.Mesh(flat(new THREE.RingGeometry(0.8, 0.95, SEG, 1, Math.PI / 2, -TAU)), basic({ color: '#ffd76a', side: THREE.DoubleSide }));
  const arcBack = new THREE.Mesh(flat(new THREE.RingGeometry(0.78, 0.97, SEG)), basic({ color: '#1f1622', opacity: 0.45 }));
  arc.position.y = 0.055; arcBack.position.y = 0.045; arcBack.renderOrder = 1; arc.renderOrder = 2;
  scene.add(arcBack, arc);

  const aims = {};
  const aimMat = basic({ color: '#fff3c4', opacity: 0.32, side: THREE.DoubleSide });
  for (const h of Object.values(HEROES)) {
    const a = h.attack;
    if (a.kind === 'bounce') continue;
    const g = a.kind === 'fan' || a.kind === 'steam' ? flat(new THREE.RingGeometry(0.7, a.range, 24, 1, -Math.PI / 2 - (a.arc || a.spread / 2 + 0.05), 2 * (a.arc || a.spread / 2 + 0.05)))
      : a.kind !== 'lob' ? new THREE.PlaneGeometry(a.kind === 'bubble' ? 0.8 : 0.62, a.range - 0.6).rotateX(-Math.PI / 2).translate(0, 0, a.range / 2 + 0.3)
      : flat(new THREE.CircleGeometry(a.blast, 32));
    aims[h.id] = new THREE.Mesh(g, aimMat); aims[h.id].visible = false; aims[h.id].renderOrder = 3; scene.add(aims[h.id]);
  }

  for (const l of legs) l.material = aimMat;

  const put = (mesh, i, tint) => { o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); mesh.setColorAt(i, col.set(tint)); };
  const seal = (mesh, n) => { mesh.count = n; mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true; };

  return {
    clear() { particles = []; rings = []; puffs = []; glassy = []; },
    puff(x, y, z, { vx = 0, vy = 0.8, vz = 0, size = 0.2, life = 0.7, tint = '#ffffff' } = {}) { if (puffs.length < 160) puffs.push({ x, y, z, vx, vy, vz, size, life, tint, t: 0 }); },
    /** Cono di vapore di Ghisa. */
    jet(x, z, face, arc, range) {
      for (let i = 0; i < 9; i++) {
        const a = face + (Math.random() * 2 - 1) * arc, v = range * (2.2 + Math.random() * 1.6);
        this.puff(x + Math.sin(face) * 0.8, 1, z + Math.cos(face) * 0.8, { vx: Math.sin(a) * v, vz: Math.cos(a) * v, vy: 0.3, size: 0.2 + Math.random() * 0.2, life: 0.42, tint: i % 3 ? '#ffffff' : '#cfe9f2' });
      }
    },
    shatter(x, z, tints, n = 12, speed = 5, y = 0.4) {
      for (let i = 0; i < n && glassy.length < 90; i++) { const a = Math.random() * TAU, v = speed * (0.3 + Math.random() * 0.7); glassy.push({ x, y, z, vx: Math.cos(a) * v, vy: 2 + Math.random() * 4, vz: Math.sin(a) * v, t: 0, life: 0.6 + Math.random() * 0.5, tint: tints[i % tints.length], s: 0.5 + Math.random(), r: Math.random() * 9 }); }
    },
    burst(x, z, tint, n = 10, speed = 4, y = 0.7) {
      for (let i = 0; i < n && particles.length < MAX; i++) {
        const a = Math.random() * TAU, v = speed * (0.4 + Math.random() * 0.6);
        particles.push({ x, y, z, vx: Math.cos(a) * v, vy: 1.5 + Math.random() * 3.5, vz: Math.sin(a) * v, t: 0, life: 0.35 + Math.random() * 0.4, tint: Array.isArray(tint) ? tint[i % tint.length] : tint, s: 0.6 + Math.random() * 0.9 });
      }
    },
    wave(x, z, r, tint) { if (rings.length < 24) rings.push({ x, z, r, tint, t: 0 }); },
    update(m, dt, time, player, aim) {
      let n = 0;
      particles = particles.filter((p) => (p.t += dt) < p.life);
      for (const p of particles) {
        p.vy -= 12 * dt; p.x += p.vx * dt; p.y = Math.max(0.05, p.y + p.vy * dt); p.z += p.vz * dt;
        o.position.set(p.x, p.y, p.z); o.rotation.set(p.t * 9, p.t * 7, 0); o.scale.setScalar(p.s * (1 - p.t / p.life)); put(bits, n++, p.tint);
      }
      seal(bits, n);

      n = 0;
      glassy = glassy.filter((p) => (p.t += dt) < p.life);
      for (const p of glassy) {
        p.vy -= 14 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        if (p.y < 0.08) { p.y = 0.08; p.vy *= -0.35; p.vx *= 0.6; p.vz *= 0.6; }
        o.position.set(p.x, p.y, p.z); o.rotation.set(p.r + p.t * 8, p.r * 2 + p.t * 6, 0); o.scale.setScalar(p.s * Math.min(1, (p.life - p.t) * 4)); put(shards, n++, p.tint);
      }
      seal(shards, n);

      n = 0;
      puffs = puffs.filter((p) => (p.t += dt) < p.life);
      for (const p of puffs) {
        const k = p.t / p.life, drag = Math.exp(-3.2 * dt);
        p.vx *= drag; p.vz *= drag; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        o.position.set(p.x, p.y, p.z); o.rotation.set(0, 0, 0); o.scale.setScalar(p.size * (0.7 + k * 1.6) * (1 - k * k)); put(steam, n++, p.tint);
      }
      seal(steam, n);

      n = 0; let w = 0;
      for (const s of m.shots.slice(0, 80)) {
        if (s.kind === 'bubble') {
          if (w >= 30) continue;
          const q = 1 + Math.sin(time * 16 + s.id) * 0.09;
          o.position.set(s.x, 0.85, s.z); o.rotation.set(0, 0, 0); o.scale.set(s.r * q, s.r / q, s.r * q); put(bubbles, w++, s.by.team ? '#ffc0ae' : '#c4ecff');
          continue;
        }
        o.position.set(s.x, 0.8, s.z); o.rotation.set(0, Math.atan2(s.dx, s.dz), 0); o.scale.set(1, 1, 1).multiplyScalar(s.kind === 'fan' ? 0.9 : 1.15); if (s.kind === 'bounce') o.scale.z = 2.6;
        put(bolts, n++, s.by.team ? '#ffb09a' : '#bfe0ff');
      }
      seal(bolts, n); seal(bubbles, w);

      n = 0;
      for (const k of m.tides.slice(0, 8)) {
        const grow = Math.min(1, (k.dur - k.left) * 3, k.left * 2);
        o.position.set(k.x, 0.05 + n * 0.002, k.z); o.rotation.set(0, 0, 0); o.scale.setScalar(k.r * grow); put(tides, n++, k.by.team ? '#b0503f' : '#2f8fc0');
        if (Math.random() < dt * 9) { const a = Math.random() * TAU, d = Math.sqrt(Math.random()) * k.r; rings.length < 24 && rings.push({ x: k.x + Math.cos(a) * d, z: k.z + Math.sin(a) * d, r: 0.8, tint: k.by.team ? '#ffb5a3' : '#bfeaff', t: 0 }); }
      }
      seal(tides, n);
      mirrors.forEach((g, i) => {
        const k = m.mirrors[i]; g.visible = !!k;
        if (k) { g.position.set(k.x, 0, k.z); g.rotation.y = time * 2.6; g.scale.setScalar(Math.min(1.25, k.left * 5)); }
      });

      n = 0; let k = 0;
      for (const l of m.lobs.slice(0, 40)) {
        const t = Math.min(1, l.t / l.dur);
        o.rotation.set(0, 0, 0);
        o.position.set(l.x + (l.tx - l.x) * t, l.sky ? 8 * (1 - t) + 0.2 : 0.9 * (1 - t) + Math.sin(t * Math.PI) * 2.6, l.z + (l.tz - l.z) * t);
        o.scale.setScalar(1); put(blobs, n++, l.by.team ? '#ff8a5c' : '#ffd27a');
        o.position.set(l.tx, 0.06, l.tz); o.scale.setScalar(l.blast * (1.15 - t * 0.15)); put(marks, k++, l.by.team ? '#ff6a4a' : '#8ec5ff');
      }
      for (const r of m.rains.slice(0, 4)) if (k < 40) { o.rotation.set(0, 0, 0); o.position.set(r.x, 0.06, r.z); o.scale.setScalar(r.f.radius + 0.8); put(marks, k++, r.by.team ? '#ff6a4a' : '#8ec5ff'); }
      seal(blobs, n); seal(marks, k);

      n = 0;
      for (const p of m.pools.slice(0, 24)) {
        o.position.set(p.x, 0.04 + n * 0.0015, p.z); o.rotation.set(0, 0, 0); o.scale.setScalar(p.r * Math.min(1, p.left * 2) * (1 + Math.sin(time * 6 + p.id) * 0.03)); put(pools, n++, p.by.team ? '#ff5a30' : '#ffae3d');
      }
      seal(pools, n);

      n = 0;
      rings = rings.filter((r) => (r.t += dt * 2.6) < 1);
      for (const r of rings) { o.position.set(r.x, 0.09, r.z); o.rotation.set(0, 0, 0); o.scale.setScalar(r.r * (0.3 + 0.7 * r.t)); put(waves, n++, r.tint); }
      seal(waves, n);

      const on = !!player && player.alive;
      arc.visible = arcBack.visible = on;
      for (const id in aims) aims[id].visible = false;
      for (const l of legs) l.visible = false;
      if (!on) return;
      const f = player.spring / SPRING.max;
      arc.position.x = arcBack.position.x = player.x; arc.position.z = arcBack.position.z = player.z;
      arc.geometry.setDrawRange(0, Math.round(SEG * f) * 6);
      arc.material.color.set(player.winding > 0 ? '#fffbe0' : f * SPRING.max < SPRING.low ? (Math.sin(time * 14) > 0 ? '#ff5a3c' : '#ffb39a') : '#ffd76a');
      if (aim && aim.on) {
        const g = aims[player.hero], a = player.def.attack;
        aimMat.color.set(player.spring < a.cost ? '#ff7a5c' : '#fff3c4'); aimMat.opacity = aim.fire ? 0.42 : 0.26;
        if (a.kind === 'bounce') {
          const path = tracePath(player.x, player.z, aim.ax, aim.az, a.range, a.bounces);
          legs.forEach((l, i) => {
            const p = path[i], q = path[i + 1];
            if (!q) return;
            const len = Math.hypot(q.x - p.x, q.z - p.z);
            l.visible = len > 0.1; l.position.set(p.x, 0.07, p.z); l.rotation.y = Math.atan2(q.x - p.x, q.z - p.z); l.scale.set(1, 1, Math.max(0.01, len));
          });
          return;
        }
        g.visible = true; g.position.set(player.x, 0.07, player.z); g.rotation.y = Math.atan2(aim.ax, aim.az);
        if (a.kind === 'lob') { const d = a.range * Math.max(0.35, aim.reach); g.position.x += aim.ax * d; g.position.z += aim.az * d; }
      }
    }
  };
}

/* ---------- Ritratti per la scelta dell'eroe ---------- */

function portraits(models) {
  const gl = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  gl.setSize(320, 320);
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(26, 1, 0.1, 20), out = {};
  scene.add(new THREE.HemisphereLight('#fff4de', '#6a5560', 2.4));
  const sun = new THREE.DirectionalLight('#ffe3b4', 3); sun.position.set(-3, 5, 4); scene.add(sun);
  cam.position.set(1.0, 1.7, 4.3); cam.lookAt(0, 0.82, 0);
  for (const id of HERO_IDS) {
    const { root } = build(models[id], TEAM[0], bodyMat());
    root.rotation.y = -0.12; scene.add(root); gl.render(scene, cam); out[id] = gl.domElement.toDataURL('image/png'); scene.remove(root);
  }
  gl.dispose(); gl.forceContextLoss();
  return out;
}
