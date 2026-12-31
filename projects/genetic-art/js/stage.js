/* Genetic Art — Three.js bioluminescent stage: renderer, bloom, 5 3D modes, raycast, PNG export */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { MAX_SEG, GENES, TYPE_IDS } from './config.js';
import { decodeGenome, rowArray, rowEmpty, mutatedSegsOf } from './genome.js';
import { clamp, wrap, mulberry32, hashStr } from './rng.js';

function hslColor(h, s, l) {
  const c = new THREE.Color();
  c.setHSL((((h % 360) + 360) % 360) / 360, clamp(s, 0, 1), clamp(l, 0, 1));
  return c;
}

export function createStage(opts) {
  const { mount, callbacks = {}, reducedMotion = false } = opts;
  let renderer, scene, camera, controls, composer, bloom, raycaster, clock;
  let staticLayer, dynLayer;
  let white, amber, picked, hueCol;
  const creatures = new Map();
  const treeNodes = new Map();
  let mode = 'evo';
  let paused = false;
  let reduce = !!reducedMotion;
  let raf = 0;
  let disposed = false;
  let pixelRatio = 1;
  let maxPixelRatio = 1;
  let fpsAcc = 0, fpsN = 0, fpsTimer = 0;
  let treeLines = null;
  let lastTime = 0;
  let frameCount = 0;
  let hoverRaf = 0;

  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  } catch (e) {
    return null;
  }

  function init() {
    maxPixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    pixelRatio = Math.min(maxPixelRatio, 1.5);
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.domElement.id = 'stageCanvas';
    renderer.domElement.setAttribute('aria-label', '3D evolution stage');
    renderer.domElement.setAttribute('role', 'img');
    mount.appendChild(renderer.domElement);

    scene = new THREE.Scene();
    scene.background = new THREE.Color('#02100c');
    scene.fog = new THREE.FogExp2('#02100c', 0.035);
    camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 120);
    camera.position.set(0, 5.6, 8.6);

    controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.target.set(0, 0.6, 0);
    controls.minDistance = 2.5;
    controls.maxDistance = 30;
    controls.maxPolarAngle = Math.PI * 0.55;
    controls.enablePan = false;

    raycaster = new THREE.Raycaster();
    clock = new THREE.Clock();
    white = new THREE.Color(1, 1, 1);
    amber = new THREE.Color(1, 0.78, 0.34);
    picked = new THREE.Vector2();
    hueCol = new THREE.Color();

    staticLayer = new THREE.Group();
    dynLayer = new THREE.Group();
    composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    bloom = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), reduce ? 0.32 : 0.5, 0.38, 0.3);
    composer.addPass(bloom);
    composer.addPass(new OutputPass());
    scene.add(staticLayer, dynLayer);
    buildParticles();

    window.addEventListener('resize', onResize);
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    document.addEventListener('visibilitychange', onVisibility);
    lastTime = performance.now();
    raf = requestAnimationFrame(loop);
  }

  function buildParticles() {
    const N = reduce ? 160 : 420;
    const pos = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 34;
      pos[i * 3 + 1] = Math.random() * 12 - 1;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 34;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      color: 0x3ee6ff, size: 0.05, transparent: true, opacity: 0.55,
      blending: THREE.AdditiveBlending, depthWrite: false
    });
    const pts = new THREE.Points(geo, mat);
    pts.userData.particles = true;
    staticLayer.add(pts);
  }

  function resize() {
    if (!renderer || disposed) return;
    const w = window.innerWidth, h = window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    composer.setSize(w, h);
  }

  function onResize() { resize(); }

  function onVisibility() {
    if (document.hidden) {
      controls.enabled = false;
    } else {
      controls.enabled = true;
      lastTime = performance.now();
    }
  }

  /* ---------------------------------------------------------------- pointer */

  let downX = 0, downY = 0, moved = false;

  function onPointerDown(e) {
    if (e.target !== renderer.domElement) return;
    downX = e.clientX;
    downY = e.clientY;
    moved = false;
  }

  function raycastAt(clientX, clientY) {
    picked.x = (clientX / window.innerWidth) * 2 - 1;
    picked.y = -(clientY / window.innerHeight) * 2 + 1;
    raycaster.setFromCamera(picked, camera);
    return raycaster.intersectObjects(dynLayer.children, true);
  }

  function onPointerMove(e) {
    if (e.target !== renderer.domElement) {
      if (callbacks.onHover) callbacks.onHover(null, e.clientX, e.clientY);
      return;
    }
    if (callbacks.onHover) callbacks.onHover({ raycast: true, ray: () => raycastAt(e.clientX, e.clientY), x: e.clientX, y: e.clientY });
  }

  function onPointerUp(e) {
    if (e.target !== renderer.domElement) return;
    if (Math.hypot(e.clientX - downX, e.clientY - downY) > 7) return;
    const hits = raycastAt(e.clientX, e.clientY);
    for (const h of hits) {
      const cid = cidOf(h.object);
      if (cid !== null) {
        callbacks.onCreatureClick?.(cid);
        return;
      }
      const tid = tidOf(h.object);
      if (tid !== null) {
        callbacks.onTreeSelect?.(tid);
        return;
      }
    }
  }

  function cidOf(o) {
    let x = o;
    while (x) {
      if (x.userData && x.userData.cid !== undefined) return x.userData.cid;
      x = x.parent;
    }
    return null;
  }

  function tidOf(o) {
    let x = o;
    while (x) {
      if (x.userData && x.userData.tid !== undefined) return x.userData.tid;
      x = x.parent;
    }
    return null;
  }

  /* ---------------------------------------------------------------- creatures */

  function buildCreatureMesh(seg) {
    const col = hslColor(seg.h, seg.st, seg.l);
    let mesh;
    const matOpts = { color: col, transparent: seg.o < 1, opacity: seg.o };
    if (seg.t === 0) {
      mesh = new THREE.Mesh(new THREE.SphereGeometry(seg.s * 0.45, 16, 12), new THREE.MeshBasicMaterial(matOpts));
    } else if (seg.t === 1) {
      mesh = new THREE.Mesh(new THREE.CylinderGeometry(seg.s * 0.06, seg.s * 0.13, seg.s, 6), new THREE.MeshBasicMaterial(matOpts));
      mesh.position.y = seg.s * 0.5;
    } else if (seg.t === 2) {
      const a = new THREE.Vector3(0, 0, 0);
      const b = new THREE.Vector3(seg.s, seg.s * seg.c * 0.6, 0);
      const c2 = new THREE.Vector3(seg.s * 0.5, seg.s * seg.c * 1.2, 0);
      const curve = new THREE.QuadraticBezierCurve3(a, b, c2);
      mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 9, seg.s * 0.05, 6, false), new THREE.MeshBasicMaterial(matOpts));
    } else if (seg.t === 3) {
      mesh = new THREE.Mesh(new THREE.TorusGeometry(seg.s * 0.38, seg.s * 0.1, 8, 20), new THREE.MeshBasicMaterial(matOpts));
    } else if (seg.t === 4) {
      mesh = new THREE.Mesh(new THREE.ConeGeometry(seg.s * 0.22, seg.s * 0.75, 4), new THREE.MeshBasicMaterial(matOpts));
      mesh.position.y = seg.s * 0.375;
    } else {
      const rnd = mulberry32(Math.floor(seg.h * 13.37 + seg.s * 7919 + seg.c * 4093) >>> 0);
      const geo = new THREE.IcosahedronGeometry(seg.s * 0.34, 0);
      const p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const dx = p.getX(i), dy = p.getY(i), dz = p.getZ(i);
        const k = 1 + (rnd() - 0.5) * 0.55;
        p.setXYZ(i, dx * k, dy * k, dz * k);
      }
      geo.computeVertexNormals();
      mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial(matOpts));
    }
    mesh.userData.base = col.clone();
    return mesh;
  }

  function buildCreature(g, id) {
    const segs = decodeGenome(g);
    const group = new THREE.Group();
    const meshes = {};
    const groups = {};
    const sizes = {};
    let rootCount = 0;
    for (const s of segs) if (s.p < 0) rootCount++;
    const rnd = mulberry32(hashStr(String(id)) + 17);
    const rootAngle = rnd() * Math.PI * 2;
    let rootI = 0;
    for (const s of segs) {
      const sub = new THREE.Group();
      const mesh = buildCreatureMesh(s);
      sub.add(mesh);
      meshes[s.idx] = mesh;
      sizes[s.idx] = s.s;
      const parentGroup = (s.p >= 0 && groups[s.p]) ? groups[s.p] : group;
      if (s.p < 0) {
        const ang = rootAngle + rootI * (Math.PI * 2 / Math.max(1, rootCount));
        rootI++;
        sub.position.set(Math.cos(ang) * 0.32 * s.d, 0, Math.sin(ang) * 0.32 * s.d);
        sub.rotation.y = ang;
      } else {
        const ps = sizes[s.p] || 0.5;
        sub.position.set(Math.cos(s.a) * s.d * ps, Math.sin(s.a) * s.d * ps * 0.65, 0);
        sub.rotation.z = s.a;
        sub.rotation.x = s.c * 0.9;
      }
      parentGroup.add(sub);
      groups[s.idx] = sub;
    }
    group.userData.cid = id;
    let sx = 0, sy = 0, sw = 0;
    for (const s of segs) {
      const rad = s.h * Math.PI / 180;
      sx += Math.cos(rad) * s.s;
      sy += Math.sin(rad) * s.s;
      sw += s.s;
    }
    const domHue = sw ? wrap(Math.atan2(sy, sx) * 180 / Math.PI, 0, 360) : 160;
    group.userData.domHue = domHue;
    const box = new THREE.Box3().setFromObject(group);
    const dim = box.getSize(new THREE.Vector3());
    const maxDim = Math.max(dim.x, dim.y, dim.z, 0.001);
    const fit = Math.min(1, 2.1 / maxDim);
    group.scale.setScalar(fit);
    return { group, meshes, segs, domHue, fit };
  }

  function disposeObject(obj) {
    if (!obj) return;
    obj.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) {
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of mats) {
          if (!m) continue;
          if (m.map && typeof m.map.dispose === 'function') m.map.dispose();
          m.dispose();
        }
      }
    });
  }

  function disposeCreature(cr) {
    if (!cr) return;
    disposeObject(cr.group);
    if (cr.pedestal) disposeObject(cr.pedestal);
  }

  function clearDyn() {
    creatures.clear();
    treeNodes.clear();
    treeLines = null;
    disposeObject(dynLayer);
    dynLayer.clear();
  }

  function makeRing() {
    const m = new THREE.Mesh(
      new THREE.TorusGeometry(0.4, 0.03, 8, 32),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    m.rotation.x = Math.PI / 2;
    return m;
  }

  /* ---------------------------------------------------------------- modes */

  function showEvolution(individuals) {
    mode = 'evo';
    clearDyn();
    const ids = individuals.slice(0, 12);
    const cols = Math.min(4, Math.max(2, Math.ceil(Math.sqrt(ids.length * 1.6))));
    ids.forEach((ind, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const x = (col - (cols - 1) / 2) * 3.1;
      const z = (row - Math.ceil(ids.length / cols - 1) / 2) * 3.1;
      const cr = buildCreature(ind.g, ind.id);
      cr.group.position.set(x, 0.7, z);
      cr.baseScale = cr.fit * 0.85;
      cr.homeY = 0.7;
      cr.group.scale.setScalar(cr.baseScale);
      addPedestal(cr, x, z, ind);
      dynLayer.add(cr.group);
      creatures.set(ind.id, cr);
      if (ind.fx) {
        cr.fx = { t: 0, mutated: (ind.fx.mutated || []).filter((v) => v >= 0 && v < MAX_SEG), ring: makeRing(), active: !reduce };
        dynLayer.add(cr.fx.ring);
        if (reduce) cr.fx.active = false;
      }
    });
    if (camera && controls) {
      camera.position.set(0, 5.6, 8.6);
      controls.target.set(0, 0.6, 0);
      controls.update();
    }
  }

  function addPedestal(cr, x, z, ind) {
    const dish = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.15, 0.08, 24), new THREE.MeshBasicMaterial({ color: 0x03170f }));
    dish.position.set(x, -0.02, z);
    dish.userData.cid = ind.id;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.02, 8, 40), new THREE.MeshBasicMaterial({ color: hslColor(ind.domHue || 160, 0.9, 0.55) }));
    ring.position.set(x, 0.05, z);
    ring.rotation.x = Math.PI / 2;
    ring.userData.cid = ind.id;
    const bar = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.06, 0.05), new THREE.MeshBasicMaterial({ color: hslColor(115 - ind.f * 115, 0.95, 0.55) }));
    bar.position.set(x, 0.14, z);
    bar.scale.x = Math.max(0.05, ind.f);
    bar.userData.cid = ind.id;
    cr.pedestal = new THREE.Group();
    cr.pedestal.add(dish, ring, bar);
    cr.pedestal.userData.cid = ind.id;
    dynLayer.add(cr.pedestal);
  }

  function showTree(individuals) {
    mode = 'tree';
    clearDyn();
    if (!individuals.length) return;
    const maxGen = Math.max(...individuals.map((i) => i.gen));
    const visible = individuals.filter((i) => i.gen >= maxGen - 11);
    const genMap = {};
    visible.forEach((i) => { (genMap[i.gen] = genMap[i.gen] || []).push(i); });
    const posById = {};
    for (const g of Object.keys(genMap)) {
      const arr = genMap[g];
      const yy = parseInt(g, 10) * 1.05;
      arr.forEach((ind, i) => {
        posById[ind.id] = { x: (i - (arr.length - 1) / 2) * 1.5, y: yy, z: 0 };
      });
    }
    for (const ind of visible) {
      const p = posById[ind.id];
      const node = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), new THREE.MeshBasicMaterial({ color: hslColor(ind.domHue || 160, 0.9, 0.6) }));
      node.position.set(p.x, p.y, p.z);
      node.userData.tid = ind.id;
      const fr = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.015, 6, 24), new THREE.MeshBasicMaterial({ color: hslColor(115 - ind.f * 115, 0.95, 0.55), transparent: true, opacity: 0.8 }));
      fr.position.copy(node.position);
      fr.userData.tid = ind.id;
      fr.rotation.x = Math.PI / 2;
      fr.scale.setScalar(Math.max(0.3, ind.f));
      treeNodes.set(ind.id, { node, fr, pos: p, creature: null });
      dynLayer.add(node, fr);
    }
    const lines = [], cols = [];
    const byId = new Map(individuals.map((i) => [i.id, i]));
    for (const ind of visible) {
      for (const pid of ind.p) {
        const pp = posById[pid];
        if (!pp) continue;
        const c = posById[ind.id];
        lines.push(pp.x, pp.y, pp.z, c.x, c.y, c.z);
        const a = hslColor(ind.domHue || 160, 0.8, 0.5);
        const b = hslColor(byId.get(pid)?.domHue || 160, 0.8, 0.5);
        cols.push(b.r, b.g, b.b, a.r, a.g, a.b);
      }
    }
    if (lines.length) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(lines), 3));
      geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(cols), 3));
      const mat = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.4 });
      treeLines = new THREE.LineSegments(geo, mat);
      dynLayer.add(treeLines);
    }
    const maxY = Math.max(0, ...visible.map((i) => i.gen));
    if (camera && controls) {
      const camY = Math.min(3, maxY * 0.75) + 1.6;
      camera.position.set(0, camY, 9);
      controls.target.set(0, maxY * 0.6, 0);
      controls.update();
    }
  }

  function expandTree(ind) {
    if (!ind) return;
    for (const [, entry] of treeNodes) {
      if (entry.creature) {
        dynLayer.remove(entry.creature.group);
        disposeCreature(entry.creature);
        entry.creature = null;
      }
    }
    const t = treeNodes.get(ind.id);
    if (!t) return;
    const cr = buildCreature(ind.g, ind.id);
    cr.group.position.set(t.pos.x, t.pos.y + 0.4, t.pos.z);
    cr.baseScale = cr.fit * 0.3;
    cr.homeY = t.pos.y + 0.4;
    cr.group.scale.setScalar(cr.baseScale);
    dynLayer.add(cr.group);
    t.creature = cr;
  }

  function showDiorama(individuals) {
    mode = 'diorama';
    clearDyn();
    const ids = individuals.slice(0, 16);
    ids.forEach((ind, i) => {
      const cr = buildCreature(ind.g, ind.id);
      const seed = hashStr('dio-' + ind.id) % 100;
      const rnd = mulberry32(seed * 7919 + 3);
      const x = (rnd() - 0.5) * 14;
      const y = 1 + rnd() * 6;
      const z = (rnd() - 0.5) * 14;
      cr.group.position.set(x, y, z);
      cr.baseScale = cr.fit * (0.5 + rnd() * 0.7);
      cr.group.scale.setScalar(cr.baseScale);
      cr.diorama = { seed, baseY: y, rot: rnd() * 6.28 };
      dynLayer.add(cr.group);
      creatures.set(ind.id, cr);
      void i;
    });
    if (camera && controls) {
      camera.position.set(0, 5, 12);
      controls.target.set(0, 3, 0);
      controls.update();
    }
  }

  function showDetail(ind) {
    mode = 'detail';
    clearDyn();
    if (!ind) return;
    const cr = buildCreature(ind.g, ind.id);
    cr.group.position.set(0, 0.6, 0);
    cr.baseScale = cr.fit * 0.95;
    cr.homeY = 0.6;
    cr.group.scale.setScalar(cr.baseScale);
    const dish = new THREE.Mesh(new THREE.CylinderGeometry(2, 2.2, 0.1, 32), new THREE.MeshBasicMaterial({ color: 0x03170f }));
    dish.position.y = -0.02;
    dish.userData.cid = ind.id;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.9, 0.03, 8, 48), new THREE.MeshBasicMaterial({ color: hslColor(ind.domHue || 160, 0.9, 0.6) }));
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.06;
    ring.userData.cid = ind.id;
    dynLayer.add(dish, ring, cr.group);
    creatures.set(ind.id, cr);
    if (camera && controls) {
      camera.position.set(0, 1.6, 4.4);
      controls.target.set(0, 0.6, 0);
      controls.update();
    }
  }

  function makeLabel(line1, line2, color) {
    const cv = document.createElement('canvas');
    cv.width = 512; cv.height = 96;
    const cx = cv.getContext('2d');
    cx.fillStyle = 'rgba(2,16,12,0.82)';
    cx.fillRect(0, 0, 512, 96);
    cx.textAlign = 'center';
    cx.textBaseline = 'middle';
    cx.font = '700 30px -apple-system,Segoe UI,sans-serif';
    cx.fillStyle = '#' + ('00000' + color.toString(16)).slice(-6);
    cx.fillText(line1, 256, 34);
    cx.font = '500 22px -apple-system,Segoe UI,sans-serif';
    cx.fillStyle = '#9fe8d0';
    cx.fillText(line2, 256, 70);
    const tex = new THREE.CanvasTexture(cv);
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
    const sp = new THREE.Sprite(mat);
    sp.scale.set(2.7, 0.5, 1);
    return sp;
  }

  function showCompare(child, parents, labels) {
    mode = 'compare';
    clearDyn();
    if (!child) return;
    const slots = [];
    if (parents.length === 2) {
      slots.push({ ind: parents[0], x: -3.4, label: labels.parent1 });
      slots.push({ ind: child, x: 0, label: labels.child });
      slots.push({ ind: parents[1], x: 3.4, label: labels.parent2 });
    } else if (parents.length === 1) {
      slots.push({ ind: parents[0], x: -3.4, label: labels.parent1Single });
      slots.push({ ind: child, x: 0, label: labels.child });
    } else {
      slots.push({ ind: child, x: 0, label: labels.childSeed });
    }
    for (const s of slots) {
      const cr = buildCreature(s.ind.g, s.ind.id);
      cr.group.position.set(s.x, 0.9, 0);
      cr.baseScale = cr.fit * 0.85;
      cr.homeY = 0.9;
      cr.group.scale.setScalar(cr.baseScale);
      const dish = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.9, 0.1, 28), new THREE.MeshBasicMaterial({ color: 0x03170f }));
      dish.position.set(s.x, -0.02, 0);
      dish.userData.cid = s.ind.id;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.62, 0.03, 8, 44), new THREE.MeshBasicMaterial({ color: hslColor(s.ind.domHue || 160, 0.9, 0.6) }));
      ring.rotation.x = Math.PI / 2;
      ring.position.set(s.x, 0.07, 0);
      ring.userData.cid = s.ind.id;
      const bar = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.07, 0.05), new THREE.MeshBasicMaterial({ color: hslColor(115 - s.ind.f * 115, 0.95, 0.55) }));
      bar.position.set(s.x, 0.17, 0);
      bar.scale.x = Math.max(0.05, s.ind.f);
      bar.userData.cid = s.ind.id;
      dynLayer.add(dish, ring, bar, cr.group);
      creatures.set(s.ind.id, cr);
      const lab = makeLabel(s.label, `${s.ind.n} · fit ${s.ind.f.toFixed(2)}`, s.ind.id === child.id ? 0x00ffd0 : 0x9fe8d0);
      lab.position.set(s.x, 3.15, 0);
      dynLayer.add(lab);
      if (s.ind.id === child.id && parents.length) cr.highlight = mutatedSegsOf(child.g, parents.map((p) => p.g));
    }
    if (parents.length) {
      const pts = [];
      for (const par of parents) {
        const slot = slots.find((s) => s.ind.id === par.id);
        if (slot) pts.push(0, 2.2, 0, slot.x, 2.2, 0);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pts), 3));
      const mat = new THREE.LineBasicMaterial({ color: 0x3ee6ff, transparent: true, opacity: 0.35 });
      dynLayer.add(new THREE.LineSegments(geo, mat));
    }
    if (camera && controls) {
      camera.position.set(0, 2.5, 7.6);
      controls.target.set(0, 0.8, 0);
      controls.update();
    }
  }

  /* ---------------------------------------------------------------- animation */

  function animateCreature(cr, t, dt) {
    const segs = cr.segs;
    let k = 0;
    for (const s of segs) {
      const mesh = cr.meshes[s.idx];
      if (!mesh) continue;
      const pulse = reduce ? 1 : 1 + s.pu * 0.16 * Math.sin(t * 1.4 + s.ph + k * 0.4);
      mesh.scale.setScalar(pulse);
      k++;
    }
    if (cr.fx && cr.fx.active) {
      cr.fx.t += dt;
      const ft = cr.fx.t;
      const base = cr.baseScale || 0.85;
      const homeY = cr.homeY !== undefined ? cr.homeY : 0.7;
      const homeX = cr.group.userData.homeX !== undefined ? cr.group.userData.homeX : cr.group.position.x;
      const trem = (ft < 0.4) ? Math.sin(ft * 70) * 0.05 * (1 - ft / 0.4) : 0;
      cr.group.position.y = homeY + trem * 2;
      cr.group.position.x = homeX + trem;
      const g = Math.min(1, ft / 0.6);
      const el = g < 1 ? (Math.pow(2, -10 * g) * Math.sin((g * 10 - 0.75) * 2.09) + 1) : 1;
      cr.group.scale.setScalar(base * Math.max(0.01, el));
      for (const mi of cr.fx.mutated) {
        const m = cr.meshes[mi];
        if (!m) continue;
        const kf = Math.max(0, 1 - ft / 0.8);
        m.material.color.copy(m.userData.base).lerp(white, kf * 0.85);
      }
      if (cr.fx.ring) {
        cr.fx.ring.visible = true;
        const rp = ft * 2.6;
        cr.fx.ring.position.set(cr.group.position.x, 0.25, cr.group.position.z);
        cr.fx.ring.scale.setScalar(1 + rp);
        cr.fx.ring.material.opacity = Math.max(0, 1 - ft / 0.9);
        if (ft > 0.9) cr.fx.ring.visible = false;
      }
      if (ft > 1.2) {
        cr.fx.active = false;
        cr.group.scale.setScalar(base);
        cr.group.position.y = homeY;
      }
    }
  }

  function loop(now) {
    if (disposed) return;
    raf = requestAnimationFrame(loop);
    const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
    lastTime = now;
    if (paused || document.hidden) return;
    frameCount++;
    const t = reduce ? 0 : now / 1000;
    for (const [id, cr] of creatures) {
      if (mode === 'diorama' && cr.diorama) {
        const d = cr.diorama;
        cr.group.position.x = Math.sin(t * 0.25 + d.seed) * 5;
        cr.group.position.y = d.baseY + Math.sin(t * 0.4 + d.seed * 2) * 0.8;
        cr.group.position.z = Math.cos(t * 0.3 + d.seed * 1.7) * 5;
        cr.group.rotation.y = t * 0.1 + d.rot;
        cr.group.rotation.z = Math.sin(t * 0.2 + d.seed) * 0.15;
      } else if (cr.group.userData.cid !== undefined && cr.fx && cr.fx.active) {
        if (cr.group.userData.homeX === undefined) cr.group.userData.homeX = cr.group.position.x;
      }
      animateCreature(cr, t, dt);
      void id;
    }
    for (const child of staticLayer.children) {
      if (child.userData.particles) {
        if (!reduce) child.rotation.y = t * 0.01;
        child.position.y = reduce ? 0 : Math.sin(t * 0.2) * 0.3;
      }
    }
    if (mode === 'tree') {
      for (const [id, n] of treeNodes) {
        n.node.scale.setScalar(reduce ? 1 : 1 + Math.sin(t * 2 + id) * 0.15);
        if (n.creature) animateCreature(n.creature, t, dt);
      }
    }
    if (mode === 'compare') {
      const pulse = 0.5 + 0.5 * Math.sin(t * 6);
      for (const [, cr] of creatures) {
        if (!cr.highlight || !cr.highlight.size) continue;
        for (const i of cr.highlight) {
          const m = cr.meshes[i];
          if (!m) continue;
          m.material.color.copy(m.userData.base).lerp(amber, pulse * 0.85);
        }
      }
    }
    controls.update();
    composer.render();

    // Adaptive resolution.
    fpsAcc += dt;
    fpsN++;
    if (fpsAcc >= 2) {
      const fps = fpsN / fpsAcc;
      fpsAcc = 0; fpsN = 0;
      if (fps < 36 && pixelRatio > 0.75) {
        pixelRatio = Math.max(0.75, pixelRatio - 0.25);
        renderer.setPixelRatio(pixelRatio);
        resize();
      } else if (fps > 55 && pixelRatio < maxPixelRatio) {
        pixelRatio = Math.min(maxPixelRatio, pixelRatio + 0.25);
        renderer.setPixelRatio(pixelRatio);
        resize();
      }
    }
  }

  function exportPNG(ind) {
    if (!ind) return null;
    const S = 1024;
    const prevSize = { w: window.innerWidth, h: window.innerHeight };
    const prevPR = renderer.getPixelRatio();
    dynLayer.visible = false;
    const cr = buildCreature(ind.g, ind.id);
    cr.group.position.set(0, 0.9, 0);
    cr.group.scale.setScalar(cr.fit * 1.15);
    scene.add(cr.group);
    const prevCam = camera.position.clone();
    const prevTarget = controls.target.clone();
    renderer.setPixelRatio(1);
    renderer.setSize(S, S, false);
    composer.setSize(S, S);
    camera.aspect = 1;
    camera.updateProjectionMatrix();
    camera.position.set(0, 1.3, 3.6);
    camera.lookAt(0, 0.5, 0);
    renderer.render(scene, camera);
    let url = null;
    try { url = renderer.domElement.toDataURL('image/png'); } catch (e) { url = null; }
    scene.remove(cr.group);
    disposeCreature(cr);
    dynLayer.visible = true;
    renderer.setPixelRatio(prevPR);
    renderer.setSize(prevSize.w, prevSize.h, false);
    composer.setSize(prevSize.w, prevSize.h);
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    camera.position.copy(prevCam);
    controls.target.copy(prevTarget);
    controls.update();
    return url;
  }

  function setPaused(v) { paused = !!v; if (!paused) lastTime = performance.now(); }
  function setReducedMotion(v) {
    reduce = !!v;
    if (bloom) bloom.strength = reduce ? 0.32 : 0.5;
  }
  function dispose() {
    disposed = true;
    cancelAnimationFrame(raf);
    clearDyn();
    disposeObject(staticLayer);
    window.removeEventListener('resize', onResize);
    window.removeEventListener('pointerdown', onPointerDown);
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerup', onPointerUp);
    document.removeEventListener('visibilitychange', onVisibility);
    controls?.dispose();
    composer?.dispose?.();
    renderer?.dispose?.();
    renderer?.domElement?.remove();
  }

  init();

  return {
    showEvolution,
    showTree,
    expandTree,
    showDiorama,
    showDetail,
    showCompare,
    clearDynamic: clearDyn,
    exportPNG,
    setPaused,
    setReducedMotion,
    resize,
    dispose,
    get mode() { return mode; },
    get info() {
      return {
        mode, creatures: creatures.size, treeNodes: treeNodes.size, frames: frameCount,
        pixelRatio, paused, renderer: renderer ? 'webgl' : 'none', hasTreeLines: !!treeLines,
        types: TYPE_IDS.length, maxSeg: MAX_SEG, genes: GENES
      };
    }
  };
}
