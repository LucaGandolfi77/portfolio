/* The stage: baked sets with two lightings, skinned cast sharing one set of acting clips, camera set-ups
   composed for a phone held upright, an inspection bench for props, and the 3D replay of the true script. */
import { apart } from './flat.js';
import * as THREE from '../../_vendor/three.module.js';
import { GLTFLoader } from '../../_vendor/three-addons/GLTFLoader.js';
import { MeshoptDecoder } from '../vendor/meshopt_decoder.module.js';

const MODELS = new URL('../models/', import.meta.url).href;
const C = (h) => new THREE.Color(h);
/* light on the cast, matched by eye to the bake of each set */
const LIGHTS = {
  foro:      { scena: { key: ['#ffc78a', 3.4, [-6, 3.2, 4]], sky: ['#9fb8cc', '#7d6244', 1.5], rim: ['#ffd9a8', 1.1] }, servizio: { key: ['#f4f3ee', 1.7, [2, 6, 5]], sky: ['#dfe6ec', '#8c8070', 2.1], rim: ['#ffffff', .25], tint: '#cfd6da' } },
  sartoria:  { scena: { key: ['#ffd29a', 3.0, [2.5, 5, 3]], sky: ['#6d84a4', '#4a3228', 1.0], rim: ['#8fb4e0', .9] }, servizio: { key: ['#f1f3ee', 1.8, [0, 6, 3]], sky: ['#d9e0dc', '#8f8474', 1.9], rim: ['#ffffff', .2], tint: '#ffffff' } },
  western:   { scena: { key: ['#ffb36a', 2.6, [3, 3, 4]], sky: ['#4a6a9a', '#3a2a22', 1.1], rim: ['#7fa6e8', 1.5] }, servizio: { key: ['#eef2ff', 2.0, [-2, 7, 4]], sky: ['#b9c4d4', '#6a5a4a', 1.5], rim: ['#ffffff', .3], tint: '#8d99ab' } },
  teatro3:   { scena: { key: ['#9fc0f0', 2.2, [-3, 6, 1]], sky: ['#4a6288', '#2a2422', 1.0], rim: ['#ff7a4a', .9] }, servizio: { key: ['#ffe9c8', 2.0, [2, 5, 4]], sky: ['#c4c8c6', '#6a6058', 1.6], rim: ['#ffffff', .25], tint: '#ffffff' } },
  moviola:   { scena: { key: ['#ffcf90', 2.8, [2, 3, 3]], sky: ['#4f7a86', '#4a3022', 1.0], rim: ['#7fd0d8', .8] }, servizio: { key: ['#fff4e0', 1.8, [0, 5, 4]], sky: ['#d0d4d0', '#807464', 1.8], rim: ['#ffffff', .2], tint: '#ffffff' } }
};
const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
const glb = new Map(), tex = new Map(), tl = new THREE.TextureLoader();
const load = (n) => { if (!glb.has(n)) glb.set(n, loader.loadAsync(`${MODELS}${n}.glb`).catch((e) => { glb.delete(n); throw e; })); return glb.get(n); };
const loadTex = (n) => { if (!tex.has(n)) tex.set(n, tl.loadAsync(`${MODELS}${n}.webp`).then((t) => { t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 4; return t; }).catch((e) => { tex.delete(n); throw e; })); return tex.get(n); };
const ease = (t) => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

export function webglOk() { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; } }

export function createWorld(box, { quality = 'auto', reduced = false } = {}) {
  const canvas = document.createElement('canvas'); canvas.className = 'stage-canvas'; canvas.setAttribute('role', 'img'); box.append(canvas);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: quality !== 'low', powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.AgXToneMapping; renderer.toneMappingExposure = 1.15; renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.info.autoReset = false;
  const prMax = Math.min(window.devicePixelRatio || 1, quality === 'low' ? 1 : quality === 'high' ? 2 : 2); let pr = quality === 'auto' ? Math.min(prMax, 1.75) : prMax; renderer.setPixelRatio(pr);
  const layer = document.createElement('div'); layer.className = 'hotspots'; box.append(layer);
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(52, .5, .05, 160);
  const hemi = new THREE.HemisphereLight(), key = new THREE.DirectionalLight(), rim = { value: C('#fff') }, rimK = { value: 1 }; scene.add(hemi, key, key.target);
  const bench = new THREE.Scene(), bcam = new THREE.PerspectiveCamera(34, .5, .1, 20); bcam.position.set(0, 0, 5.4);
  { bench.background = C('#1c2422'); bench.add(new THREE.HemisphereLight('#b9d0d6', '#4a3826', 1.7)); const a = new THREE.DirectionalLight('#ffe2b4', 3.6); a.position.set(-2.4, 3, 3.4); const b = new THREE.DirectionalLight('#7fc4d0', 2); b.position.set(3.4, -.6, -1.4); bench.add(a, b); }
  const U = { a: { value: null }, b: { value: null }, mixv: { value: 0 }, dim: { value: 1 }, tint: { value: C('#fff') } };
  const setMat = new THREE.ShaderMaterial({ uniforms: { a: U.a, b: U.b, mixv: U.mixv, dim: U.dim }, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vUv2; void main(){ vUv2 = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'uniform sampler2D a, b; uniform float mixv, dim; varying vec2 vUv2; void main(){ vec3 c = mix(texture2D(a, vUv2).rgb, texture2D(b, vUv2).rgb, mixv); gl_FragColor = vec4(c * dim, 1.); \n#include <colorspace_fragment>\n }' });
  const skyMat = new THREE.ShaderMaterial({ uniforms: { tint: U.tint, mixv: U.mixv, dim: U.dim }, side: THREE.DoubleSide, depthWrite: false, vertexColors: true,
    vertexShader: 'varying vec3 vC; void main(){ vC = color.rgb; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'uniform vec3 tint; uniform float mixv, dim; varying vec3 vC; void main(){ float g = dot(vC, vec3(.3,.6,.1)); gl_FragColor = vec4(mix(vC, mix(vec3(g), vec3(1.), .35) * tint, mixv * .85) * dim, 1.); \n#include <colorspace_fragment>\n }' });
  const skin = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  skin.onBeforeCompile = (s) => { s.uniforms.rimC = rim; s.uniforms.rimK = rimK; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 rimC; uniform float rimK;').replace('#include <opaque_fragment>', 'float rf = pow(1. - clamp(abs(dot(normalize(vViewPosition), normal)), 0., 1.), 3.); outgoingLight += rimC * rimK * rf * (.35 + diffuseColor.rgb);\n#include <opaque_fragment>'); };
  const propMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5, metalness: .08, side: THREE.DoubleSide });
  const shadowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 2, 32, 32, 31); g.addColorStop(0, 'rgba(0,0,0,.6)'); g.addColorStop(.55, 'rgba(0,0,0,.28)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const boxGeo = new THREE.BoxGeometry(.42, .34, .34), boxShade = new THREE.PlaneGeometry(.72, .6), boxMat = new THREE.MeshLambertMaterial({ color: '#8a6238' });
  const shadowMat = new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2 });

  const S = { root: null, name: '', shots: [], pois: new Map(), spots: new Map(), people: new Map(), shot: 0, mode: 'scena', running: false, talk: null, pick: () => {}, shotCb: () => {}, lostCb: () => {}, gone: false, propCb: () => {}, props: null, prop: null, still: reduced, clips: null, api: null };
  const V = { pos: new THREE.Vector3(), tgt: new THREE.Vector3(), fov: 52, yaw: 0, pitch: 0, vy: 0 }; let tw = null, w = 0, h = 0, inset = 0, insetT = 0;
  const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), q1 = new THREE.Quaternion(), fr = new THREE.Frustum(), m4 = new THREE.Matrix4(), ball = new THREE.Sphere(new THREE.Vector3(), 1.25);

  /* ---- camera ---- */
  function fly(pos, tgt, fov, ms = 1000) {
    V.yaw = V.pitch = 0;
    if (S.still || !ms) { V.pos.copy(pos); V.tgt.copy(tgt); V.fov = fov; tw = null; return; }
    tw = { p0: V.pos.clone(), t0: V.tgt.clone(), f0: V.fov, p1: pos.clone(), t1: tgt.clone(), f1: fov, s: performance.now(), ms };
  }
  const goShot = (i, ms) => { const s = S.shots[i]; if (!s) return; S.shot = i; S.talk = null; insetT = 0; fly(s.pos, s.tgt, s.fov, ms); S.shotCb(i); };
  function placeCam(now) {
    if (tw) { const k = Math.min(1, (now - tw.s) / tw.ms), e = ease(k); V.pos.lerpVectors(tw.p0, tw.p1, e); V.tgt.lerpVectors(tw.t0, tw.t1, e); V.fov = tw.f0 + (tw.f1 - tw.f0) * e; if (k >= 1) tw = null; }
    inset += (insetT - inset) * (S.still ? 1 : .12);
    const sway = S.still ? 0 : 1, t = now / 1000; v1.subVectors(V.tgt, V.pos); const d = v1.length();
    v1.applyAxisAngle(cam.up, V.yaw + sway * Math.sin(t * .31) * .004); v2.crossVectors(v1, cam.up).normalize(); v1.applyAxisAngle(v2, V.pitch + sway * Math.sin(t * .23) * .003);
    cam.position.copy(V.pos); cam.lookAt(v2.copy(V.pos).addScaledVector(v1.normalize(), d));
    const asp = w / h, f = asp > .8 ? V.fov * .82 : V.fov * clamp(.557 / asp, 1, 1.25) ** .5; if (Math.abs(cam.fov - f) > .01 || cam.aspect !== asp) { cam.fov = f; cam.aspect = asp; }
    if (inset > .5) cam.setViewOffset(w, h, 0, inset, w, h); else if (cam.view) cam.clearViewOffset(); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  }
  /* ---- one thumb: drag looks around, a decided swipe changes set-up; on the bench it turns the prop ---- */
  const ptr = new Map(); let sx = 0, sy = 0, st = 0, moved = 0, pinch = 0;
  canvas.addEventListener('pointerdown', (e) => { canvas.setPointerCapture?.(e.pointerId); ptr.set(e.pointerId, [e.clientX, e.clientY]); sx = e.clientX; sy = e.clientY; st = performance.now(); moved = 0; if (ptr.size === 2) { const [a, b] = [...ptr.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); } });
  canvas.addEventListener('pointermove', (e) => {
    const p = ptr.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
    if (S.prop) { if (ptr.size === 2) { const [a, b] = [...ptr.values()], n = Math.hypot(a[0] - b[0], a[1] - b[1]); S.prop.zoom = clamp(S.prop.zoom * n / (pinch || n), .7, 1.7); pinch = n; return; } turn(dx * .011, dy * .011); S.prop.touched = true; S.prop.vx = dx * .011; S.prop.vy = dy * .011; return; }
    if (S.talk || S.replay) return; V.yaw = clamp(V.yaw + dx * .0032, -.36, .36); V.pitch = clamp(V.pitch + dy * .0024, -.16, .2);
  });
  const end = (e) => { if (!ptr.delete(e.pointerId) || S.prop || S.talk || S.replay) return; const dx = e.clientX - sx, dt = performance.now() - st; if (e.type === 'pointerup' && dt < 320 && Math.abs(dx) > 60 && Math.abs(dx) > 1.6 * Math.abs(e.clientY - sy)) api.nextShot(dx < 0 ? 1 : -1); };
  canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);
  canvas.addEventListener('wheel', (e) => { if (S.prop) { S.prop.zoom = clamp(S.prop.zoom * (1 - Math.sign(e.deltaY) * .08), .7, 1.7); e.preventDefault(); } }, { passive: false });
  function turn(rx, ry) { const o = S.prop.obj; q1.setFromAxisAngle(v1.set(0, 1, 0), rx); o.quaternion.premultiply(q1); q1.setFromAxisAngle(v1.set(1, 0, 0), ry); o.quaternion.premultiply(q1); }

  /* ---- cast ---- */
  async function person(id, model) {
    if (S.people.has(id)) return S.people.get(id);
    const g = await load(`c_${model || id}`); if (!S.clips) S.clips = new Map((await load('anims')).animations.map((a) => [a.name, a]));
    const obj = g.scene; let face = null; const bones = {};
    obj.traverse((o) => { if (o.isBone || /^(head|neck|eye[LR]|chest|hips)$/.test(o.name)) bones[o.name] = o; if (o.isSkinnedMesh || o.isMesh) { o.material = skin; o.frustumCulled = false; if (o.morphTargetInfluences) face = o; } });
    let hgt = 1; g.scene.traverse((o) => { if (o.userData?.h) hgt = o.userData.h; }); obj.scale.setScalar(hgt);
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(.95, .8), shadowMat); sh.rotation.x = -Math.PI / 2; sh.position.y = .012; const hold = new THREE.Group(); hold.add(obj, sh);
    const P = { id, hold, obj, face, bones, mixer: new THREE.AnimationMixer(obj), act: null, clip: '', base: 'idle', mood: {}, m: {}, talkT: 0, blink: 1 + Math.random() * 3, look: true, ph: Math.random() * 9, k: 0 };
    P.idx = face?.morphTargetDictionary || {};
    S.people.set(id, P); play(P, 'idle', true); P.mixer.update(Math.random() * 3); return P;
  }
  function play(P, name, now = false) {
    const clip = S.clips.get(name); if (!clip) return; const loop = !['shrug', 'deny', 'stop', 'shock', 'anger', 'point', 'nod', 'stab', 'hit', 'fall', 'place', 'take', 'shoot', 'smash'].includes(name);
    const a = P.mixer.clipAction(clip); if (P.act === a && loop) return; a.reset(); a.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce); a.clampWhenFinished = true; a.enabled = true; a.setEffectiveWeight(1).play();
    if (P.act && P.act !== a && !now) a.crossFadeFrom(P.act, .32, false); else if (P.act && P.act !== a) P.act.stop();
    P.act = a; P.clip = name; P.until = loop ? 0 : clip.duration;
  }
  const FACE = { neutral: { smile: .18 }, happy: { smile: .8, browUp: .3 }, sad: { sad: .9 }, angry: { browDown: 1, sad: .25 }, worried: { sad: .7, browUp: .55 }, shock: { browUp: 1, open: .35 }, proud: { smile: .5, browUp: .5, blink: .22 }, sly: { smile: .55, browDown: .45, blink: .18 }, tired: { blink: .38, sad: .3 } };
  function animate(P, dt, now) {
    if (P.hq) P.bones.head.quaternion.copy(P.hq);      // undo last frame's look-at: the mixer skips unchanged tracks
    P.mixer.update(S.still && !S.replay ? 0 : dt); if (P.bones.head) (P.hq ||= new THREE.Quaternion()).copy(P.bones.head.quaternion); if (P.until) { P.k += dt; if (P.k >= P.until && !P.stay) { P.until = 0; P.k = 0; play(P, P.base); } } else P.k = 0;
    const f = P.face, want = FACE[P.mood] || FACE.neutral, talking = now < P.talkT; if (!f) return;
    P.blink -= dt; let b = 0; if (P.blink < 0) { b = P.blink > -.16 ? Math.sin(-P.blink / .16 * Math.PI) : 0; if (P.blink < -.16) P.blink = 1.6 + Math.random() * 3.6; }
    for (const [n, i] of Object.entries(P.idx)) { let t = want[n] || 0; if (n === 'blink') t = Math.max(t, b); if (n === 'open' && talking) t = Math.max(t, Math.abs(Math.sin(now * .0131 + P.ph) * Math.sin(now * .0077)) * .95); if (n === 'browUp' && talking) t += Math.max(0, Math.sin(now * .0021 + P.ph)) * .25; const c = f.morphTargetInfluences; c[i] += (t - c[i]) * (n === 'blink' ? 1 : n === 'open' ? .5 : .14); }
    if (P.look && P.bones.head && !P.stay) {     // eyes and head follow the camera a little
      P.bones.head.getWorldPosition(v1); v2.copy(cam.position).sub(v1); q1.copy(P.hold.quaternion).invert(); v2.applyQuaternion(q1); const y = Math.atan2(v2.x, v2.z), p = Math.atan2(v2.y, Math.hypot(v2.x, v2.z)), k = S.talk === P.id ? 1 : .45, off = Math.sin(now * .0004 + P.ph) > .82 ? .5 : 0;
      P.ly = (P.ly || 0) + ((Math.abs(y) < 1.3 ? clamp(y, -.7, .7) * k * .5 : 0) + off * .25 - (P.ly || 0)) * .05; P.bones.head.rotateOnWorldAxis(cam.up, P.ly);
      for (const e of [P.bones.eyeL, P.bones.eyeR]) if (e) { e.userData.q ||= e.quaternion.clone(); e.quaternion.copy(e.userData.q); e.rotateOnWorldAxis(cam.up, clamp(y - P.ly, -.42, .42) * k + off * .3); v1.set(1, 0, 0).applyQuaternion(P.hold.quaternion); e.rotateOnWorldAxis(v1, -clamp(p, -.25, .25) * k); }
    }
  }
  function put(P, at, ry) { P.hold.position.copy(at); P.hold.rotation.set(0, ry, 0); if (!P.hold.parent) scene.add(P.hold); P.hold.visible = true; }

  /* the one thing on the sets that is not baked: a chipped enamel bowl with some milk */
  function bowl([x, , z]) {
    const g = new THREE.Group(), pts = [[0, 0], [.09, 0], [.15, .075], [.165, .08], [.15, .06], [.1, .02]].map((q) => new THREE.Vector2(...q)); g.add(new THREE.Mesh(new THREE.LatheGeometry(pts, 24), new THREE.MeshLambertMaterial({ color: '#d9d2bd', side: THREE.DoubleSide })));
    const milk = new THREE.Mesh(new THREE.CircleGeometry(.135, 24), new THREE.MeshLambertMaterial({ color: '#f6f1e2' })); milk.rotation.x = -Math.PI / 2; milk.position.y = .045; const shade = new THREE.Mesh(new THREE.CircleGeometry(.21, 24), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: .4, depthWrite: false })); shade.rotation.x = -Math.PI / 2; shade.position.y = .004; g.add(milk, shade); g.position.set(x, .012, z); return g;
  }
  /* ---- hotspots ---- */
  function hotspots() {
    const show = !S.talk && !S.prop && !S.replay && !tw && !S.quiet, put2 = [];
    for (const [, p] of S.pois) {
      if (!p.btn) continue; let on = show && p.on && p.shots.includes(S.shot + 1) && (!p.light || p.light === S.mode);
      if (on) { v1.copy(p.pos).project(cam); const x = (v1.x + 1) / 2 * w, y = (1 - v1.y) / 2 * h; on = v1.z < 1 && x > -w * .22 && x < w * 1.22 && y > -h * .2 && y < h * 1.9; if (on) { const [X, Y] = apart(put2, clamp(x, 30, w - 30), clamp(y, 92, h - 154), w, h); put2.push([X, Y]); p.btn.style.transform = `translate3d(${X.toFixed(1)}px,${Y.toFixed(1)}px,0)`; } }   // always within the thumb's reach
      if (p.vis !== on) { p.vis = on; p.btn.classList.toggle('on', on); p.btn.tabIndex = on ? 0 : -1; p.btn.setAttribute('aria-hidden', String(!on)); }
    }
  }
  /* ---- loop with automatic quality ---- */
  let last = 0, acc = 0, n = 0, slow = 0; const stats = { frames: 0, fps: 0, calls: 0, tris: 0 };
  function frame(now) {
    if (!S.running) return; requestAnimationFrame(frame); if (document.hidden) { last = now; return; }
    const dt = Math.min(.06, (now - last) / 1000 || .016); last = now; tick(now, dt);
    acc += dt; if (++n === 60) { stats.fps = 60 / acc; if (quality === 'auto') { if (stats.fps < 50 && pr > 1 && ++slow > 1) { pr = Math.max(1, pr - .25); renderer.setPixelRatio(pr); size(); slow = 0; } else if (stats.fps > 57) slow = 0; } acc = n = 0; }
  }
  function tick(now, dt) {
    renderer.info.reset(); stats.frames++;
    if (S.prop) { const p = S.prop; if (!ptr.size) { if (!p.touched && !S.still) turn(dt * .35, 0); else if (Math.abs(p.vx) + Math.abs(p.vy) > .0004) { turn(p.vx, p.vy); p.vx *= .92; p.vy *= .92; } } const wide = w / h > .8; p.obj.scale.setScalar(p.zoom * (wide ? .8 : Math.min(.86, w / h * 1.6))); bcam.aspect = w / h; bcam.setViewOffset(w, h, wide ? w * .18 : 0, wide ? 0 : h * .24, w, h); bcam.updateProjectionMatrix(); if (p.dir && !p.found) { v1.copy(p.dir).applyQuaternion(p.obj.quaternion); if (v1.z > .82) { p.t = (p.t || 0) + dt; if (p.t > .35) { p.found = true; S.propCb('detail'); } } else p.t = 0; } renderer.render(bench, bcam); }
    else { const m = S.mode === 'servizio' ? 1 : 0; if (Math.abs(U.mixv.value - m) > .002) { U.mixv.value += (m - U.mixv.value) * (S.still ? 1 : Math.min(1, dt * 7)); relight(); } if (S.replay) S.replay(now, dt); placeCam(now); portrait(); fr.setFromProjectionMatrix(m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); for (const P of S.people.values()) if (P.hold.parent && P.hold.visible) { ball.center.copy(P.hold.position); ball.center.y += .9; P.obj.visible = fr.intersectsSphere(ball); if (P.obj.visible) animate(P, dt, now); } renderer.render(scene, cam); hotspots(); }
    stats.calls = Math.max(renderer.info.render.calls, 0); stats.tris = renderer.info.render.triangles;
  }
  /* in conversation the key light moves beside the camera, as an electrician would do, so a face is never lost in the set's shadow */
  let tk = 0; const base = new THREE.Vector3(...LIGHTS.foro.scena.key[2]); let baseI = 1, baseH = 1;
  function portrait() {
    const to = S.talk ? 1 : 0; if (!to && tk < .01) { if (tk) { tk = 0; key.position.copy(base); key.intensity = baseI; hemi.intensity = baseH; } return; }
    tk += (to - tk) * (S.still ? 1 : .09); cam.getWorldDirection(v1); v2.crossVectors(v1, cam.up).normalize(); const side = base.dot(v2) >= 0 ? 1 : -1;
    key.position.copy(base).normalize().multiplyScalar(1 - tk).add(v2.multiplyScalar(side * .85 * tk)).addScaledVector(v1, -1.05 * tk); key.position.y += .75 * tk; key.intensity = baseI + (Math.max(2.7, baseI * .95) - baseI) * tk; hemi.intensity = baseH + (Math.max(1.35, baseH) - baseH) * tk;
  }
  function relight() {
    const L = LIGHTS[S.name] || LIGHTS.foro, a = L.scena, b = L.servizio, k = U.mixv.value, mixc = (t, x, y) => t.set(x).lerp(C(y), k), num = (x, y) => x + (y - x) * k;
    mixc(key.color, a.key[0], b.key[0]); key.intensity = num(a.key[1], b.key[1]); base.set(...a.key[2].map((x, i) => num(x, b.key[2][i]))); key.position.copy(base); baseI = key.intensity; mixc(hemi.color, a.sky[0], b.sky[0]); mixc(hemi.groundColor, a.sky[1], b.sky[1]); hemi.intensity = baseH = num(a.sky[2], b.sky[2]); mixc(rim.value, a.rim[0], b.rim[0]); rimK.value = num(a.rim[1], b.rim[1]); U.tint.value.set(b.tint || '#fff');
  }
  function size() { w = box.clientWidth || innerWidth; h = box.clientHeight || innerHeight; renderer.setSize(w, h, false); }
  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(size) : null; ro?.observe(box); addEventListener('resize', size);
  let lostT = 0;   // phones may take the 3D context away, typically after a long time in the background
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); S.running = false; clearTimeout(lostT); const wait = () => { lostT = setTimeout(() => document.hidden ? wait() : S.lostCb(), 2500); }; if (!S.gone) wait(); });
  canvas.addEventListener('webglcontextrestored', () => { clearTimeout(lostT); relight(); if (!document.hidden) start(); });
  const start = () => { if (!S.running && !S.gone && !renderer.getContext().isContextLost()) { S.running = true; last = performance.now(); requestAnimationFrame(frame); } };

  const api = {
    kind: '3d', canvas, stats, get shot() { return S.shot; }, get shots() { return S.shots.length; }, get mode() { return S.mode; }, get pixelRatio() { return pr; },
    async load(set, { finds = [], cast = [], people = {}, spots = {}, dress = null, light = 'scena' } = {}) {
      api.clear(); const [g, a, b] = await Promise.all([load(`set_${set}`), loadTex(`set_${set}_scena`), loadTex(`set_${set}_servizio`)]);
      S.name = set; S.root = g.scene; S.mode = light; U.a.value = a; U.b.value = b; U.mixv.value = light === 'servizio' ? 1 : 0; relight();
      g.scene.updateMatrixWorld(true); S.shots = []; S.spots.clear();
      g.scene.traverse((o) => {
        if (o.isMesh) { const sky = !!o.geometry.attributes.color; o.material = sky ? skyMat : setMat; o.renderOrder = sky ? -1 : 0; o.frustumCulled = false; }
        const m = /^(shot|spot|poi)_(.+)$/.exec(o.name); if (!m) return; const p = o.getWorldPosition(new THREE.Vector3());
        if (m[1] === 'shot') S.shots[+m[2] - 1] = { pos: p, tgt: new THREE.Vector3(...o.userData.target), fov: o.userData.fov };
        if (m[1] === 'spot') S.spots.set(m[2], { pos: p, ry: o.userData.ry });
        if (m[1] === 'poi') { const f = finds.filter((x) => (x.poi || x.id) === m[2]); for (const x of f) S.pois.set(x.id, { pos: x.at ? new THREE.Vector3(...x.at) : p, shots: [].concat(x.shot), light: x.light, on: true }); }
      });
      for (const [id, [x, z, ry]] of Object.entries(spots)) S.spots.set(id, { pos: new THREE.Vector3(x, 0, z), ry });
      for (const f of finds) { const p = S.pois.get(f.id); if (!p) continue; const b2 = document.createElement('button'); b2.type = 'button'; b2.className = 'hot'; b2.dataset.find = f.id; b2.innerHTML = '<i></i>'; b2.addEventListener('click', () => S.pick(f.id)); layer.append(b2); p.btn = b2; }
      if (S.dress) scene.remove(S.dress); S.dress = null; if (dress === 'bowl') scene.add(S.dress = bowl(finds.find((f) => f.at)?.at || [0, 0, 0]));
      scene.add(g.scene); size();
      await Promise.all(cast.map(async (id) => { try { const P = await person(id, people[id]?.model); const s = S.spots.get(id); if (s) put(P, s.pos, s.ry); } catch (e) { console.warn('cast', id, e); } }));
      goShot(0, 0); placeCam(performance.now()); renderer.compile(scene, cam); tick(performance.now(), .016); start();
    },
    clear() { canvas.classList.remove('hand'); for (const g of S.takes || []) scene.remove(g); S.takes = null; for (const P of S.people.values()) P.look = true; S.replay = null; S.talk = null; S.prop = null; if (S.root) scene.remove(S.root); for (const P of S.people.values()) { P.hold.removeFromParent(); P.stay = false; P.base = 'idle'; P.mood = 'neutral'; P.until = 0; if (P.clip !== 'idle') play(P, 'idle', true); } S.pois.clear(); layer.textContent = ''; S.root = null; insetT = inset = 0; },
    stopLoop() { S.running = false; },
    resume: start,
    onPick(f) { S.pick = f; }, onShot(f) { S.shotCb = f; }, onLost(f) { S.lostCb = f; },
    goShot: (i, ms = 900) => goShot(clamp(i, 0, S.shots.length - 1), ms), nextShot(d) { const k = (S.shot + d + S.shots.length) % S.shots.length; goShot(k, 900); },
    setMode(m) { S.mode = m; }, quiet(v) { S.quiet = v; }, setStill(v) { S.still = v; },
    mark(id, { on = true, done = false, label = '', hl = true } = {}) { const p = S.pois.get(id); if (!p?.btn) return; p.on = on; p.btn.classList.toggle('done', done); p.btn.classList.toggle('faint', !hl); p.btn.setAttribute('aria-label', label); },
    focus(id) { const p = S.pois.get(id); if (!p) return; const s = S.shots[S.shot]; v1.subVectors(s.pos, p.pos); const d = v1.length(); v1.normalize().multiplyScalar(clamp(d * .34, .55, 1.5)); if (v1.y < .25) v1.y = .25; insetT = h * .2; fly(v2.copy(p.pos).add(v1).clone(), p.pos, 44, 800); },
    back() { S.talk = null; insetT = 0; goShot(S.shot, 800); },
    async talk(id, model) {
      const P = await person(id, model).catch(() => null); if (!P) return; const s = S.spots.get(id); if (!P.hold.parent && s) put(P, s.pos, s.ry); if (!s) { for (const [k, q] of S.people) if (k !== id && !S.spots.get(k)) q.hold.removeFromParent(); P.hold.removeFromParent(); const c = S.shots[S.shot]; v1.subVectors(c.tgt, c.pos).setY(0).normalize(); put(P, v2.copy(c.pos).addScaledVector(v1, 2.2).setY(0).clone(), Math.atan2(-v1.x, -v1.z)); }
      S.talk = id; const hd = 1.6 * P.obj.scale.x, f = v1.set(Math.sin(P.hold.rotation.y + .2), 0, Math.cos(P.hold.rotation.y + .2)), wide = w / h > .8; const t = P.hold.position.clone().add(v2.set(0, hd - .1, 0)); insetT = h * (wide ? .1 : .235); fly(t.clone().addScaledVector(f, wide ? 1.75 : 1.62).add(v2.set(0, .03, 0)), t, 44, 800);
    },
    act(id, { clip, mood, say = 0, base } = {}) { const P = S.people.get(id); if (!P) return; if (mood) P.mood = mood; if (base) P.base = base; if (clip) { play(P, clip); if (!P.until) P.base = clip; } if (say) P.talkT = performance.now() + say; else P.talkT = 0; },
    has: (id) => S.people.has(id),
    async needProps() {
      if (S.props) return; { const g = await load('props'); S.props = new Map(); g.scene.updateMatrixWorld(true); g.scene.traverse((o) => { if (o.name.startsWith('p_')) S.props.set(o.name.slice(2), { o }); }); g.scene.traverse((o) => { if (o.name.startsWith('d_')) { const p = S.props.get(o.name.slice(2)); if (p) p.dir = new THREE.Vector3(...o.userData.dir); } }); for (const p of S.props.values()) p.o.traverse((m) => { if (m.isMesh) m.material = propMat; }); }
    },
    async prop(id, cb) {
      await api.needProps(); const p = S.props.get(id); if (!p) return false; canvas.classList.add('hand'); if (S.prop) bench.remove(S.prop.obj); const hold = new THREE.Group(); hold.add(p.o); hold.rotation.set(.28, -.35, 0); if (p.dir && p.dir.z > .55 && id !== 'pane' && id !== 'tape' && id !== 'can') hold.rotation.set(.3, 2.6, 0); bench.add(hold); S.prop = { obj: hold, dir: p.dir, zoom: 1, vx: 0, vy: 0, touched: false, id }; S.propCb = cb || (() => {}); start(); return true;
    },
    revealProp() { const p = S.prop; if (p?.dir) { p.touched = true; p.vx = p.vy = 0; p.obj.quaternion.setFromUnitVectors(p.dir, v1.set(.12, .1, 1).normalize()); } },
    closeProp() { if (S.prop) bench.remove(S.prop.obj); S.prop = null; canvas.classList.remove('hand'); },
    /** Replay: beats of { cam:[pos,target,fov] | shot, light, actors:[{id, model, at, to, face, clip, mood, delay}], ms }. */
    async replay(beats, onBeat) {
      const was = [...S.people.values()].map((P) => [P, P.hold.visible, P.hold.position.clone(), P.hold.rotation.y]); const ids = new Set(beats.flatMap((b) => (b.actors || []).map((a) => a.id))); for (const id of ids) await person(id).catch(() => {}); let stop = false; api.skipBeat = () => { stop = true; };
      for (const [i, b] of beats.entries()) {
        for (const P of S.people.values()) { P.hold.visible = false; P.stay = false; P.look = false; } if (b.light) S.mode = b.light;
        const A = (b.actors || []).map((a) => { const P = S.people.get(a.id); if (!P) return null; const at = new THREE.Vector3(...a.at); put(P, at, a.face ?? 0); P.mood = a.mood || 'neutral'; P.base = 'idle'; play(P, a.to ? (a.walk || 'walk') : a.delay ? 'idle' : a.clip || 'idle', true); P.stay = !!a.stay; return { a, P, at, to: a.to && new THREE.Vector3(...a.to), done: false }; }).filter(Boolean);
        if (b.cam) fly(new THREE.Vector3(...b.cam[0]), new THREE.Vector3(...b.cam[1]), b.cam[2] || 46, 0); else goShot(b.shot - 1, 0); if (b.push && !S.still) fly(new THREE.Vector3(...b.push), V.tgt.clone(), V.fov, b.ms);
        S.talk = null; stop = false; const t0 = performance.now(); let res; const over = new Promise((r) => { res = r; });
        S.replay = (now) => { const t = now - t0; for (const x of A) { const d = x.a.delay || 0; if (x.to) { const k = clamp((t - d) / (x.a.walkMs || b.ms * .7), 0, 1); x.P.hold.position.lerpVectors(x.at, x.to, k); if (k >= 1 && !x.done) { x.done = true; if (x.a.face2 != null) x.P.hold.rotation.y = x.a.face2; play(x.P, x.a.clip || 'idle'); } } else if (d && t > d && !x.done) { x.done = true; play(x.P, x.a.clip || 'idle'); } } if (t > b.ms || stop) res(); };
        onBeat?.(i, b); await over;
      }
      S.replay = null; for (const P of S.people.values()) { P.hold.removeFromParent(); P.stay = false; P.look = true; P.until = 0; play(P, 'idle', true); } for (const [P, vis, pos, ry] of was) if (P.hold && vis) { put(P, pos, ry); } goShot(S.shot, 0);
    },
    skipBeat() {},
    /* ---- the daily continuity exercise: the same shot dressed twice ---- */
    async dressTake(a, b) {
      await api.needProps(); for (const id of new Set([...a, ...b].filter((o) => o.type === 'person').map((o) => o.id))) await person(id);
      for (const P of S.people.values()) P.hold.removeFromParent(); S.takes = [a, b].map((list, k) => { const g = new THREE.Group(); g.visible = false; g.userData.list = list; for (const o of list) if (o.type === 'thing') { const box = new THREE.Mesh(boxGeo, boxMat), sh = new THREE.Mesh(boxShade, shadowMat); box.position.set(o.x, .17, o.z); sh.rotation.x = -Math.PI / 2; sh.position.set(o.x, .016, o.z); g.add(box, sh); if (o.id) { const m = S.props.get(o.id).o.clone(true); m.position.set(0, 0, 0); m.rotation.set(0, .3, 0); if (o.id === 'dagger') m.rotation.set(0, .3, -1.35); m.scale.setScalar(.25); m.updateMatrixWorld(true); const q = new THREE.Box3().setFromObject(m); m.position.set(o.x, .34 - q.min.y, o.z); g.add(m); } } scene.add(g); return g; });
      goShot(0, 0); insetT = inset = w / h > .8 ? 0 : h * .13; placeCam(performance.now()); api.showTake(0); start();
    },
    showTake(k) {
      S.take = k; S.takes.forEach((g, i) => { g.visible = i === k; }); for (const P of S.people.values()) P.hold.removeFromParent();
      for (const o of S.takes[k].userData.list) if (o.type === 'person' && o.id) { const P = S.people.get(o.id), at = v2.set(o.x, 0, o.z).clone(); put(P, at, Math.atan2(V.pos.x - o.x, V.pos.z - o.z) + o.turn); P.look = false; P.mood = 'neutral'; P.base = o.pose; P.until = 0; play(P, o.pose, true); P.mixer.setTime(.4); }
    },
    /** Where each mark is on screen, at least a thumb wide; nearer things on top. */
    takeRects() {
      cam.updateMatrixWorld(); return S.takes[0].userData.list.map((o) => { const man = o.type === 'person', hw = man ? .3 : .27, hh = man ? 1.75 : .78, d = V.pos.distanceTo(v1.set(o.x, .8, o.z)), P = (y) => { v1.set(o.x, y, o.z).project(cam); return [(v1.x + 1) / 2 * w, (1 - v1.y) / 2 * h]; }, [x, y0] = P(hh), [, y1] = P(0), px = Math.max(48, (y1 - y0) / hh * hw * 2), ph = Math.max(48, y1 - y0); return { key: o.key, x: Math.round(x - px / 2), y: Math.round((y0 + y1) / 2 - ph / 2), w: Math.round(px), h: Math.round(ph), z: Math.round(100 - d * 5) }; });
    },
    project(id) { const p = S.pois.get(id); if (!p) return null; v1.copy(p.pos).project(cam); return [(v1.x + 1) / 2, (1 - v1.y) / 2, v1.z < 1]; },
    dispose() { S.running = false; S.gone = true; clearTimeout(lostT); ro?.disconnect(); removeEventListener('resize', size); renderer.dispose(); canvas.remove(); layer.remove(); glb.clear(); tex.clear(); }
  };
  return api;
}
