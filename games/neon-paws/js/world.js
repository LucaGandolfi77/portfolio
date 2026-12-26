/* Three.js layer: renderer, lights, scenery boxes, the animated cat, the follow camera. Kept thin on purpose:
   all gameplay maths lives in the pure modules. */
import { pushOut, clearView } from './move.js';
import * as THREE from '../../_vendor/three.module.js';
import { GLTFLoader } from '../../_vendor/three-addons/GLTFLoader.js';
import * as SkeletonUtils from '../../_vendor/three-addons/SkeletonUtils.js';
import { buildLevel } from './level-data.js';
import { U, loadShared, loadLight, levelMaterial, setDetail, drawOrder, createSkyDome, probeLit } from './surface.js';

export const QUALITY = {
  bare: { pr: 0.75, shadow: false, fog: 40, mites: 16, rain: 160, shine: false, mirror: 0, bare: true },   // the browser draws with the processor (no graphics chip, or acceleration switched off): picked by itself, never offered in the settings
  low: { pr: 0.75, shadow: false, fog: 40, mites: 16, rain: 320, shine: false, mirror: 0 },
  medium: { pr: 1.25, shadow: false, fog: 60, mites: 28, rain: 700, shine: true, mirror: 0.3 },
  high: { pr: 2, shadow: true, fog: 80, mites: 40, rain: 1100, shine: true, mirror: 0.5 },
};
const ONCE = new Set(['jump_up', 'land', 'meow', 'knock', 'sit', 'idle_look', 'startled']);

/** Goes into the address of every model and picture, so that new scripts can never be handed last version's art by a worker that is not yet replaced (a test keeps it equal to version.json). */
export const ART = '1.10.0';
THREE.DefaultLoadingManager.setURLModifier((u) => (/\.(glb|webp)$/.test(u) ? `${u}?v=${ART}` : u));
const loader = new GLTFLoader(), cache = new Map();
export function loadModel(url) { if (!cache.has(url)) cache.set(url, loader.loadAsync(url)); return cache.get(url); }

/** An animated actor: clones the skinned scene and offers play(name) with crossfades. */
export async function createActor(url, { variant = null, tint = null } = {}) {
  const gltf = await loadModel(url), root = SkeletonUtils.clone(gltf.scene), mixer = new THREE.AnimationMixer(root), actions = {};
  for (const clip of gltf.animations) {
    const a = mixer.clipAction(clip); actions[clip.name] = a;
    if (ONCE.has(clip.name)) { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; }
  }
  root.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = true; o.frustumCulled = false; if (o.material && o.geometry.attributes.color) o.material.vertexColors = true;
    if (variant && o.name.startsWith('Tinker_')) {                         // one shared rig, four bodies: show ours and tint its own copy of the material
      o.visible = o.name === 'Tinker_' + variant[0].toUpperCase() + variant.slice(1);
      if (o.visible) { o.material = o.material.clone(); if (tint) o.material.color.set(tint); }
    }
    if (o.name === 'Collar') o.visible = false;
  });
  let current = null;
  function play(name, { fade = 0.18, speed = 1, restart = false } = {}) {
    const next = actions[name]; if (!next) return false;
    next.timeScale = speed;
    if (current === next && !restart) return true;
    next.reset().play(); if (current && current !== next) current.crossFadeTo(next, fade, false); else next.fadeIn(fade);
    current = next; return true;
  }
  return { root, mixer, actions, play, get name() { return current?._clip?.name || null; }, names: Object.keys(actions), update: (dt) => mixer.update(dt),
    free() { root.removeFromParent(); mixer.stopAllAction(); mixer.uncacheRoot(root); root.traverse((o) => o.skeleton?.dispose()); } };   // its bones live in a small texture of their own; shapes are shared and stay
}


/** Loads a level: its GLB (invisible colliders, data nodes and the art, already welded into a handful of meshes) and its light map. Returns a Three group,
 *  the gameplay data (buildLevel), handles to the meshes the story moves or hides (knock objects, doors, `for` props) and the light around every step. */
export async function loadLevel(url) {
  const lightUrl = url.replace('models/level-', 'textures/light-').replace('.glb', '.webp'), [gltf] = await Promise.all([loader.loadAsync(url), loadShared(sharedSize)]), root = gltf.scene; root.updateMatrixWorld(true);
  const nodes = [], movable = { knock: {}, door: {}, forId: {} }, group = new THREE.Group(), glows = [], trams = [], all = []; let meta = null; root.traverse((o) => { if (o !== root) all.push(o); });
  for (const o of all) {
    const x = o.userData || {}, node = { name: o.name, extras: x, pos: [o.position.x, o.position.y, o.position.z], rotated: Math.abs(o.quaternion.w) < 1 - 1e-5, bounds: null };
    if (o.isMesh && x.kind === 'solid') { o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox; node.bounds = { min: [b.min.x, b.min.y, b.min.z], max: [b.max.x, b.max.y, b.max.z] }; }
    nodes.push(node);
    if (x.kind === 'glows') for (let i = 0; i < x.list.length; i += 6) { const c = new THREE.Color(x.list[i + 4]).getRGB({ r: 0, g: 0, b: 0 }, THREE.SRGBColorSpace); glows.push({ x: x.list[i], y: x.list[i + 1], z: x.list[i + 2], size: x.list[i + 3], color: [c.r, c.g, c.b], a: x.list[i + 5] }); }
    if (x.kind === 'lightmap') meta = x;
    if (!o.isMesh || !x.art) continue;                                 // colliders are never drawn
    o.material = levelMaterial(x.art); o.renderOrder = drawOrder(x.art); o.frustumCulled = false; o.receiveShadow = true; if (x.art === 'soft') o.layers.set(1); o.castShadow = !!(x.kind === 'knock' || x.for); group.add(o);
    if (x.tram) trams.push({ m: o, t: x.tram });
    if ((x.kind || x.part) === 'knock') (movable.knock[x.id] ? movable.knock[x.id].attach(o) : (movable.knock[x.id] = o));
    else if (x.door) { if (movable.door[x.door]) movable.door[x.door].attach(o); else movable.door[x.door] = o; }
    else if (x.for) (movable.forId[x.for] ||= []).push(o);
  }
  const light = await loadLight(lightUrl, meta);
  return { group, level: buildLevel(nodes), movable, glows, light, trams, look: meta.look, wet: meta.wet || 0, steam: meta.steam || [], drips: meta.drips || [] };
}
let sharedSize = 256;

/** Shows Pip's collar tinted with `hex`, or hides it when hex is null. */
export function setCollar(actor, hex) {
  const c = actor.root.getObjectByName('Collar'); if (!c) return;
  c.visible = !!hex; if (!hex) return;
  if (!c.userData.own) { c.material = c.material.clone(); c.userData.own = true; }
  c.material.color.set(hex);
}

/** A little hat on Pip's head bone, or none (id null). Built from soft primitives so it needs no model file. */
const HAT_COLORS = { beanie: '#ff7a9a', bow: '#ff5d8f', flower: '#ffd45e', wizard: '#6b4fd6', sprout: '#7ed36b', crown: '#ffcc33', nightcap: '#8fa6ff', deerstalker: '#a07c52', laurel: '#6fae5a' };
export function setHat(root, id) {
  const head = root.getObjectByName('head'); if (!head) return;
  const old = head.getObjectByName('Hat'); if (old) { old.removeFromParent(); old.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); }
  if (!id || !HAT_COLORS[id]) return;
  const g = new THREE.Group(); g.name = 'Hat';
  const mat = (c, extra = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.75, metalness: 0, ...extra });
  const add = (geo, m, x, y, z, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = true; o.frustumCulled = false; g.add(o); return o; };
  const c = HAT_COLORS[id], white = mat('#fff7ea');
  if (id === 'beanie') { add(new THREE.SphereGeometry(0.105, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), mat(c), 0, 0, 0); add(new THREE.TorusGeometry(0.1, 0.018, 8, 20), mat('#fff7ea'), 0, 0.018, 0, Math.PI / 2); add(new THREE.SphereGeometry(0.028, 10, 8), white, 0, 0.108, 0); }
  if (id === 'bow') { add(new THREE.SphereGeometry(0.03, 10, 8), mat(c), 0, 0, 0); add(new THREE.ConeGeometry(0.04, 0.07, 10), mat(c), -0.06, 0, 0, 0, 0, Math.PI / 2); add(new THREE.ConeGeometry(0.04, 0.07, 10), mat(c), 0.06, 0, 0, 0, 0, -Math.PI / 2); }
  if (id === 'flower') { for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; add(new THREE.SphereGeometry(0.026, 10, 8), mat(c), Math.cos(a) * 0.1, 0, Math.sin(a) * 0.1); } add(new THREE.SphereGeometry(0.03, 10, 8), mat('#ff9ac2'), 0, 0.02, 0.1); }
  if (id === 'wizard') { add(new THREE.ConeGeometry(0.095, 0.2, 16), mat(c), 0, 0.1, 0); add(new THREE.CylinderGeometry(0.14, 0.14, 0.012, 20), mat(c), 0, 0, 0); add(new THREE.SphereGeometry(0.014, 8, 6), mat('#ffe08a', { emissive: '#ffe08a', emissiveIntensity: 0.6 }), 0.04, 0.09, 0.075); }
  if (id === 'sprout') { add(new THREE.CylinderGeometry(0.008, 0.01, 0.07, 6), mat('#4fa44a'), 0, 0.035, 0); add(new THREE.SphereGeometry(0.035, 10, 8), mat(c), -0.035, 0.08, 0); add(new THREE.SphereGeometry(0.035, 10, 8), mat(c), 0.035, 0.08, 0); }
  if (id === 'crown') { add(new THREE.CylinderGeometry(0.075, 0.08, 0.04, 12, 1, true), mat(c, { side: THREE.DoubleSide, metalness: 0.4, roughness: 0.4 }), 0, 0.02, 0); for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; add(new THREE.ConeGeometry(0.016, 0.04, 6), mat(c, { metalness: 0.4, roughness: 0.4 }), Math.cos(a) * 0.075, 0.06, Math.sin(a) * 0.075); } }
  if (id === 'laurel') { add(new THREE.TorusGeometry(0.092, 0.011, 8, 28), mat(c), 0, 0.012, 0, Math.PI / 2); for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; add(new THREE.SphereGeometry(0.02, 8, 6), mat('#86c46f'), Math.cos(a) * 0.092, 0.014, Math.sin(a) * 0.092); } add(new THREE.SphereGeometry(0.012, 8, 6), mat('#ffd45e'), 0, 0.03, 0.095); }
  if (id === 'deerstalker') { add(new THREE.SphereGeometry(0.1, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), mat(c), 0, 0, 0); add(new THREE.BoxGeometry(0.09, 0.012, 0.055), mat('#7b5a3b'), 0, 0.006, 0.105, -0.35); add(new THREE.BoxGeometry(0.09, 0.012, 0.055), mat('#7b5a3b'), 0, 0.006, -0.105, 0.35); add(new THREE.SphereGeometry(0.014, 8, 6), mat('#5a3d28'), 0, 0.103, 0); }
  if (id === 'nightcap') { add(new THREE.SphereGeometry(0.1, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), mat(c), 0, 0, 0); add(new THREE.ConeGeometry(0.07, 0.16, 12), mat(c), 0.02, 0.1, 0, 0, 0, -0.5); add(new THREE.SphereGeometry(0.03, 10, 8), white, 0.1, 0.17, 0); }
  const k = HAT_FIT; g.position.set(k.x, k.y, k.z); g.rotation.x = k.rx; g.scale.setScalar(k.s); head.add(g);
}
// The head bone's local Y points forward and slightly up, its Z points up and slightly back (Pip's rig), so the hat is tilted
// 65 degrees about X to stand upright and moved up the head. Tuned by eye in the customiser.
export const HAT_FIT = { x: 0, y: 0.1, z: 0.098, rx: 1.143, s: 1.7 };

export function createWorld(canvas, quality = 'medium') {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: quality !== 'bare', powerPreference: 'high-performance' });
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(55, 1, 0.1, 120);
  scene.background = new THREE.Color(0xf2c4b0); scene.fog = new THREE.Fog(0xf2c4b0, 10, 60);
  renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  scene.add(new THREE.HemisphereLight(0xfff1e2, 0xf0bccb, 1.4));              // warm sky, rosy ground bounce
  const sun = new THREE.DirectionalLight(0xffe0b8, 1.7); sun.position.set(6, 12, 4); scene.add(sun);
  sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, near: 1, far: 40 }); sun.shadow.radius = 4; sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.03;
  const hemi = scene.children.find((c) => c.isHemisphereLight); scene.add(sun.target);
  /* a soft contact shadow under Pip and Dot: cheap, and it keeps the little ones grounded even where real shadows are off */
  const blobTex = (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(70,40,60,.55)'); gr.addColorStop(0.6, 'rgba(70,40,60,.22)'); gr.addColorStop(1, 'rgba(70,40,60,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(cv); })();
  const blobs = [0, 1].map(() => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, fog: false })); m.rotation.x = -Math.PI / 2; m.renderOrder = 2; m.visible = false; m.layers.set(1); scene.add(m); return m; });
  /** i = 0 (Pip) or 1 (Dot): a soft disc on the ground at (x, y, z), `s` metres wide, fading with `a`. */
  const setBlob = (i, x, y, z, s, a = 1) => { const m = blobs[i]; m.visible = a > 0.02; m.position.set(x, y + 0.02, z); m.scale.set(s, s, 1); m.material.opacity = a; };
  const torch = new THREE.PointLight(0xffe2b0, 0, 9, 2); scene.add(torch);
  const uvLight = new THREE.PointLight(0xc4a0ff, 0, 10, 2); scene.add(uvLight);
  const setUv = (k, x, y, z) => { uvLight.intensity = 60 * k; uvLight.position.set(x, y + 0.8, z); };
  const MAX_LIGHTS = 3; let levelLights = [], current = null; sharedSize = QUALITY[quality]?.shadow ? 512 : 256;
  const backdrop = createSkyDome(); backdrop.visible = false; scene.add(backdrop);

  /* standing water: the world drawn once more, upside down, into a small picture that the wet ground looks up */
  const mirrorRT = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, samples: 0 }), mirrorCam = new THREE.PerspectiveCamera(), blank = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); blank.needsUpdate = true; U.uRefl.value = blank; camera.layers.enable(1);
  const mt = new THREE.Vector3(), BIAS = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  function drawMirror() {
    U.uReflOn.value = 0; if (!current || !QUALITY[q].mirror || (U.uWet.value < 0.05 && !current.look.water) || camera.position.y < 0.5) return; const top = current.look.water || 0; const at = current.look.waterAt; if (at && U.uWet.value < 0.05 && Math.hypot(camera.position.x - at[0], camera.position.z - at[1]) > at[2]) return;
    camera.updateMatrixWorld(); camera.getWorldDirection(mt); mirrorCam.position.set(camera.position.x, 2 * top - camera.position.y, camera.position.z); mirrorCam.up.set(0, 1, 0); mirrorCam.lookAt(mirrorCam.position.x + mt.x, mirrorCam.position.y - mt.y, mirrorCam.position.z + mt.z);
    mirrorCam.projectionMatrix.copy(camera.projectionMatrix); mirrorCam.projectionMatrixInverse.copy(camera.projectionMatrixInverse); mirrorCam.updateMatrixWorld(); U.uReflM.value.copy(BIAS).multiply(mirrorCam.projectionMatrix).multiply(mirrorCam.matrixWorldInverse);
    U.uRefl.value = blank; const sh = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(mirrorRT); renderer.clear(); renderer.render(scene, mirrorCam); renderer.setRenderTarget(null); renderer.shadowMap.autoUpdate = sh; U.uRefl.value = mirrorRT.texture; U.uReflOn.value = 1;
  }

  let q = quality, size = { w: 1, h: 1 };
  function setQuality(name) {
    q = QUALITY[name] ? name : 'medium'; const Q = QUALITY[q];
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, Q.pr)); renderer.shadowMap.enabled = Q.shadow; sun.castShadow = Q.shadow;
    setDetail({ shine: Q.shine, mirror: Q.mirror > 0, bare: !!Q.bare }); if (current) setLook(current); resize(size.w, size.h);
  }
  function resize(w = innerWidth, h = innerHeight) { size = { w, h }; renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w / h < 0.8 ? 68 : 55; camera.updateProjectionMatrix(); const k = QUALITY[q].mirror * renderer.getPixelRatio(); if (k) mirrorRT.setSize(Math.max(2, Math.round(w * k)), Math.max(2, Math.round(h * k))); }
  setQuality(q);

  const levelGroup = new THREE.Group(); scene.add(levelGroup);
  /** Shows a loaded level: its light map, sky, fog and the neon lights from its `light` nodes (capped for speed). The one before it is freed. */
  function setLevel(res) {
    if (current) { levelGroup.remove(current.group); current.group.traverse((o) => o.geometry?.dispose?.()); current.light?.tex.dispose(); }
    levelLights.forEach((l) => scene.remove(l)); levelLights = []; current = res; levelGroup.clear(); levelGroup.add(res.group); U.uLight.value = res.light.tex; backdrop.visible = true;
    res.level.lights.slice(0, MAX_LIGHTS).forEach((L) => { const l = new THREE.PointLight(new THREE.Color(L.color), L.intensity * 0.35, L.dist, 2); l.position.set(L.x, L.y, L.z); l.userData.base = L.intensity * 0.35; scene.add(l); levelLights.push(l); });
    setLook(res);
  }
  function setLook(res) {
    const k = res.look; scene.background = scene.fog.color; scene.fog.near = k.near; scene.fog.far = Math.min(k.far, QUALITY[q].fog); base.bg.set(k.fog); k.sky.forEach((c, i) => base.sky[i].set(c)); base.ka = k.ka; base.kb = k.kb; base.wet = res.wet; base.indoor = !!k.indoor;
    sunBase.set(k.sun); hemi.color.set(k.sky[0]); hemi.groundColor.set(k.sky[2]); base.hemiC.copy(hemi.color); base.hemiG.copy(hemi.groundColor); base.hemiI = 0.12; base.sunI = k.sunI; applyGrade();
  }
  /* characters stand in the baked light of the spot where they are */
  const lit = [], P6 = new Float32Array(6);
  /** Gives an actor (its own copy of) materials that listen to the light around it. blob: width of a soft shadow for those that never move. */
  function adopt(root, { blob = 0, at = null } = {}) {
    const probe = { amb: new THREE.Color(), rim: new THREE.Color() }, seen = new Map(); root.traverse((o) => { if (o.isMesh && o.material?.isMeshStandardMaterial) { if (!seen.has(o.material)) { const own = o.userData.look ? o.material : o.material.clone(); seen.set(o.material, probeLit(own, probe)); } o.material = seen.get(o.material); } });
    let shade = null; if (blob) { shade = new THREE.Mesh(blobs[0].geometry, blobs[0].material.clone()); shade.rotation.x = -Math.PI / 2; shade.renderOrder = 2; shade.scale.set(blob, blob, 1); shade.layers.set(1); scene.add(shade); }
    lit.push({ root, probe, shade, at, mats: [...seen.values()] }); return root;
  }
  function lightActors() {
    if (!current?.light) return;
    for (let i = lit.length - 1; i >= 0; i--) {
      const a = lit[i]; if (!a.root.parent) { if (a.shade) { a.shade.removeFromParent(); a.shade.material.dispose(); } a.mats.forEach((m) => m.dispose()); lit.splice(i, 1); continue; }
      const p = (a.at && a.at()) || a.root.position; current.light.probe(p.x, p.z, P6); const A = U.uKA.value, B = U.uKB.value, r = P6[0] * A.r + P6[3] * B.r, g = P6[1] * A.g + P6[4] * B.g, b = P6[2] * A.b + P6[5] * B.b;
      a.probe.amb.setRGB(r * 0.7 + 0.03, g * 0.7 + 0.03, b * 0.7 + 0.04); a.probe.rim.setRGB(r * 0.3 + U.uSkyMid.value.r * 0.2, g * 0.3 + U.uSkyMid.value.g * 0.2, b * 0.3 + U.uSkyMid.value.b * 0.25);
      if (a.shade) { a.shade.position.set(p.x, p.y + 0.025, p.z); a.shade.visible = a.root.visible; }
    }
  }
  /* time of day: the level's own colours and lights, tinted (see js/weather.js); at "day" nothing changes */
  const base = { bg: new THREE.Color(), hemiC: new THREE.Color(), hemiG: new THREE.Color(), hemiI: 1.45, sunI: 1.7, sky: [new THREE.Color(), new THREE.Color(), new THREE.Color()], ka: 1, kb: 1, wet: 0, indoor: false }, sunBase = new THREE.Color(0xffe0b8), tmp = new THREE.Color();
  let grade = null, flash = 0;
  const rgb = { r: 0, g: 0, b: 0 };   // tints are multiplied in sRGB, where 0.5 looks like "half as bright" (in linear colour it would barely show)
  const tinted = (c, t) => { c.getRGB(rgb, THREE.SRGBColorSpace); return tmp.setRGB(Math.min(1, rgb.r * t[0]), Math.min(1, rgb.g * t[1]), Math.min(1, rgb.b * t[2]), THREE.SRGBColorSpace); };
  function applyGrade() {
    const g = grade || { tint: [1, 1, 1], sunTint: [1, 1, 1], hemi: 1, sun: 1, lamp: 1 };
    scene.fog.color.copy(tinted(base.bg, g.tint)); if (scene.background) scene.background.copy(scene.fog.color);
    U.uSkyTop.value.copy(tinted(base.sky[0], g.tint)); U.uSkyMid.value.copy(tinted(base.sky[1], g.tint)); U.uSkyLow.value.copy(tinted(base.sky[2], g.tint)); U.uStars.value = base.indoor ? 0 : 0.35 + 0.9 * (g.night || 0); U.uCloud.value = base.indoor ? 0 : 1;
    const t = g.tint, ka = base.ka * g.hemi * (0.55 + 0.45 * g.sun) + flash * 2; U.uKA.value.setRGB(Math.pow(t[0], 1.5) * ka, Math.pow(t[1], 1.5) * ka, Math.pow(t[2], 1.5) * ka); U.uKB.value.setScalar(base.kb * (0.55 + 0.45 * g.lamp)); U.uLamp.value = g.lamp;
    hemi.color.copy(tinted(base.hemiC, g.tint)); hemi.groundColor.copy(tinted(base.hemiG, g.tint)); hemi.intensity = base.hemiI * g.hemi + flash * 2.2;
    sun.color.copy(tinted(sunBase, g.sunTint)); sun.intensity = base.sunI * g.sun; for (const l of levelLights) l.intensity = (l.userData.base ?? l.intensity) * g.lamp;
  }
  /** g: a grade from js/weather.js (or null for the plain look); flash 0..1 is a lightning glow. */
  function setGrade(g, f = 0) { grade = g; flash = f; applyGrade(); }
  /* rain: streaks that stay put in the world and wrap around the camera, so running makes them rush by */
  let wetness = 0;
  const RAIN_MAX = 1100, RW = 18, RH = 11, rainPos = new Float32Array(RAIN_MAX * 6), rainDrops = Array.from({ length: RAIN_MAX }, (_, i) => ({ x: Math.random() * RW, z: Math.random() * RW, y: Math.random() * RH, v: 9 + Math.random() * 4 }));
  const rainGeo = new THREE.BufferGeometry(); rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3).setUsage(THREE.DynamicDrawUsage));
  const rainMesh = new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({ color: 0xdcebff, transparent: true, opacity: 0.5, depthWrite: false, fog: false })); rainMesh.layers.set(1); rainMesh.frustumCulled = false; rainMesh.visible = false; rainMesh.renderOrder = 5; scene.add(rainMesh);
  /** k 0..1 strength (0 hides it); cx, cy, cz where the cat is. */
  function setRain(k, dt, cx, cy, cz) {
    U.uWet.value = Math.max(base.wet, base.indoor ? 0 : Math.min(0.95, wetness += (Math.max(k, 0) - wetness) * Math.min(1, dt * (k > wetness ? 0.5 : 0.05))));
    if (k < 0.02) { rainMesh.visible = false; return; }
    rainMesh.visible = true; const n = Math.min(RAIN_MAX, Math.floor(QUALITY[q].rain * Math.min(1, 0.25 + k))), floor = cy - 1.2, wind = 0.12;
    for (let i = 0; i < n; i++) {
      const d = rainDrops[i]; d.y -= d.v * dt; if (d.y < 0) { d.y += RH; d.x = Math.random() * RW; d.z = Math.random() * RW; }
      const x = cx + ((((d.x - cx) % RW) + RW) % RW) - RW / 2 + (RH - d.y) * wind, z = cz + ((((d.z - cz) % RW) + RW) % RW) - RW / 2, y = floor + d.y, o = i * 6, len = 0.5 + 0.25 * k;
      rainPos[o] = x; rainPos[o + 1] = y; rainPos[o + 2] = z; rainPos[o + 3] = x + wind * len * 2; rainPos[o + 4] = y + len; rainPos[o + 5] = z;
    }
    rainGeo.setDrawRange(0, n * 2); rainGeo.attributes.position.needsUpdate = true; rainMesh.material.opacity = 0.3 + 0.4 * k;
  }
  const setTorch = (on, x, y, z) => { torch.intensity = on ? 16 : 0; torch.position.set(x, y, z); };
  /** Builds the test room from data. Real levels come from Blender GLBs (M2). */
  function buildRoom(boxes, { size: S = 14 } = {}) {
    levelGroup.clear();
    const cv = document.createElement('canvas'); cv.width = cv.height = 128; const g = cv.getContext('2d');
    g.fillStyle = '#1b1238'; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#4d3b9a'; g.lineWidth = 3; g.strokeRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(cv); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(S, S); tex.colorSpace = THREE.SRGBColorSpace;
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(S * 2, S * 2), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 }));
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; levelGroup.add(floor);
    const palette = [0x3b2a78, 0x5a2f7a, 0x2a4a7a, 0x4a3a5a];
    boxes.forEach((b, i) => {
      const w = b.maxx - b.minx, d = b.maxz - b.minz, h = b.top;
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color: palette[i % palette.length], roughness: 0.8 }));
      m.position.set((b.minx + b.maxx) / 2, h / 2, (b.minz + b.maxz) / 2); m.castShadow = m.receiveShadow = true; levelGroup.add(m);
      const e = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry), new THREE.LineBasicMaterial({ color: i % 2 ? 0x34e1ff : 0xff3fa4 })); e.position.copy(m.position); levelGroup.add(e);
    });
  }

  /* the sky of the finale: a gradient dome, stars and a moon that follow the camera, plus a light cone under the hatch */
  const sky = new THREE.Group(); sky.visible = false; scene.add(sky);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(150, 24, 16), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, transparent: true, depthWrite: false })); dome.renderOrder = -10;
  { const p = dome.geometry.attributes.position, c = new Float32Array(p.count * 3), top = new THREE.Color(0x0a1040), mid = new THREE.Color(0x3a2a8a), low = new THREE.Color(0xff9a6a);
    for (let i = 0; i < p.count; i++) { const h = p.getY(i) / 150, k = THREE.MathUtils.clamp(h, -0.1, 1), col = k < 0.25 ? low.clone().lerp(mid, Math.max(0, k + 0.1) / 0.35) : mid.clone().lerp(top, (k - 0.25) / 0.75); c.set([col.r, col.g, col.b], i * 3); }
    dome.geometry.setAttribute('color', new THREE.BufferAttribute(c, 3)); }
  const starPos = new Float32Array(420 * 3); for (let i = 0; i < 420; i++) { const a = Math.random() * 6.283, b = Math.acos(Math.random() * 0.95 + 0.05), r = 140; starPos.set([Math.sin(b) * Math.cos(a) * r, Math.cos(b) * r, Math.sin(b) * Math.sin(a) * r], i * 3); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, fog: false, transparent: true, depthWrite: false }));
  const moon = new THREE.Mesh(new THREE.CircleGeometry(9, 28), new THREE.MeshBasicMaterial({ color: 0xfff4d0, fog: false, transparent: true, depthWrite: false })); moon.position.set(40, 100, -60); moon.lookAt(0, 0, 0); sky.scale.setScalar(0.7);      // inside the far plane
  sky.add(dome, stars, moon);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 3.2, 6, 20, 1, true), new THREE.MeshBasicMaterial({ color: 0xcfe8ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); beam.visible = false; scene.add(beam);
  /** k 0..1 fades the sky in; at 0 it is hidden. */
  function setSky(k) { sky.visible = k > 0.001; for (const o of [dome, stars, moon]) o.material.opacity = k; }
  function setBeam(k, x, y, z) { beam.visible = k > 0.001; beam.material.opacity = 0.35 * k; beam.position.set(x, y - 3, z); }
  let shot = null;
  /** A scripted camera: {pos, look, fov} or null for the follow camera. */
  const setShot = (sh) => { shot = sh; if (!sh) { camera.fov = camera.aspect < 0.8 ? 68 : 55; camera.updateProjectionMatrix(); } };

  const cam = { yaw: 0, pitch: 0.42, dist: 3.6, x: 0, y: 0, z: 0, ready: false, near: 1 };
  /** Smooth follow camera orbiting the cat. */
  function follow(cat, dt, { lookX = 0, lookY = 0, sens = 1, invert = false, snap = false, bounds = null, boxes = null } = {}) {
    if (shot) { camera.position.set(...shot.pos); camera.lookAt(...shot.look); if (Math.abs(camera.fov - shot.fov) > 0.01) { camera.fov = shot.fov; camera.updateProjectionMatrix(); } return; }
    cam.yaw -= lookX * 0.006 * sens; cam.pitch = Math.max(0.08, Math.min(1.2, cam.pitch + lookY * 0.005 * sens * (invert ? -1 : 1)));
    sun.position.set(cat.x + 6, cat.y + 12, cat.z + 4); sun.target.position.set(cat.x, cat.y, cat.z);
    const tx = cat.x, ty = cat.y + 0.4, tz = cat.z, k = snap || !cam.ready ? 1 : 1 - Math.exp(-8 * dt);
    cam.x += (tx - cam.x) * k; cam.y += (ty - cam.y) * k; cam.z += (tz - cam.z) * k; cam.ready = true;
    const cp = Math.cos(cam.pitch);
    camera.position.set(cam.x + Math.sin(cam.yaw) * cam.dist * cp, cam.y + Math.sin(cam.pitch) * cam.dist, cam.z + Math.cos(cam.yaw) * cam.dist * cp);
    if (bounds) { camera.position.x = Math.min(bounds.maxx - 0.15, Math.max(bounds.minx + 0.15, camera.position.x)); camera.position.z = Math.min(bounds.maxz + 0.2, Math.max(bounds.minz + 0.15, camera.position.z)); }
    camera.position.y = Math.max(0.35, camera.position.y);
    if (boxes) {                                                        // a wall between Pip and the camera brings the camera closer: fast in, slowly out again
      const f = clearView(cam, camera.position, boxes); cam.near = snap ? f : f < cam.near ? f : cam.near + (f - cam.near) * (1 - Math.exp(-4 * dt)); camera.position.set(cam.x + (camera.position.x - cam.x) * cam.near, cam.y + (camera.position.y - cam.y) * cam.near, cam.z + (camera.position.z - cam.z) * cam.near); if (cam.near > 0.98) pushOut(camera.position, boxes, 0.2);
    }
    camera.lookAt(cam.x, cam.y + 0.1, cam.z);
  }
  const info = () => ({ calls: renderer.info.render.calls, tris: renderer.info.render.triangles, quality: q });
  const project = (x, y, z) => { camera.updateMatrixWorld(); const v = new THREE.Vector3(x, y, z), d = camera.position.distanceTo(v); v.project(camera); return v.z > 1 || v.z < -1 ? null : { nx: v.x, ny: v.y, depth: v.z, dist: d }; };
  let clock = 0, still = false;
  /** Moves what moves by itself: leaves, washing, clouds, the cable trams. reduce = the player asked for less motion. */
  function animate(dt, reduce = false) {
    still = reduce; if (!still) clock += dt; U.uTime.value = clock; U.uSway.value = still ? 0 : 1;
    for (const { m, t } of current?.trams || []) { const [x0, y, z0, x1, z1, T, ph, yaw] = t, k = (((clock + ph) / T) % 1 + 1) % 1; m.position.set(x0 + (x1 - x0) * k, y, z0 + (z1 - z0) * k); m.rotation.set(0, yaw, still ? 0 : Math.sin(clock * 0.9 + ph) * 0.03); }
  }
  function render() { if (sky.visible) sky.position.copy(camera.position); lightActors(); renderer.info.autoReset = false; renderer.info.reset(); drawMirror(); renderer.render(scene, camera); }
  return { renderer, scene, camera, cam, sun, project, adopt, animate, setBlob, buildRoom, setLevel, setGrade, setRain, setTorch, setUv, setSky, setBeam, setShot, follow, setQuality, resize, render, info };
}

/** The Rustmite swarm as instanced meshes (one draw call per part). update(swarm, t) places every mite; the two leg sets swing in turns. */
export async function createMites(max = 40) {
  const gltf = await loadModel('models/rustmite.glb'), parts = [], group = new THREE.Group();
  gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse((o) => {
    if (!o.isMesh) return; const m = new THREE.InstancedMesh(o.geometry, o.material, max); m.frustumCulled = false; m.count = 0; m.castShadow = false;
    parts.push({ name: o.name, mesh: m, local: o.matrix.clone() }); group.add(m);
  });
  const M = new THREE.Matrix4(), P = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S = new THREE.Vector3(1.35, 1.35, 1.35);
  function update(swarm, time) {
    const list = swarm && swarm.mode !== 'off' ? swarm.mites : [], n = Math.min(max, list.length);
    for (let i = 0; i < n; i++) {
      const m = list[i], moving = m.spd > 0.2, ph = time * (moving ? 22 : 3) + m.ph, bob = moving ? Math.abs(Math.sin(ph)) * 0.012 : 0;
      for (const p of parts) {
        const swing = p.name === 'LegsA' ? Math.sin(ph) * 0.35 : p.name === 'LegsB' ? -Math.sin(ph) * 0.35 : 0;
        E.set(0, m.h + swing * (p.name.startsWith('Legs') ? 0.2 : 0), 0); Q.setFromEuler(E); V.set(m.x, bob, m.z); M.compose(V, Q, S); P.multiplyMatrices(M, p.local);
        p.mesh.setMatrixAt(i, P);
      }
    }
    for (const p of parts) { p.mesh.count = n; p.mesh.instanceMatrix.needsUpdate = true; }
  }
  return { group, update };
}
