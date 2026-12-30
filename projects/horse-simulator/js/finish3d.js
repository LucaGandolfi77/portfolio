/**
 * finish3d.js — fotofinish 3D con cavalli Blender (models/royal-horse.glb),
 * Three.js r170, OrbitControls, bloom leggero e fallback procedurale.
 */

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { coatForHorse } from './coats.js';
import { HORSE_PARTS } from './config.js';

const MODEL_URL = new URL('../models/royal-horse.glb', import.meta.url).href;
const TARTAN = ['#7a1f2b', '#123c2d', '#d5b24c', '#f0e6d2', '#1a2f52', '#3d5f45'];

const ANGLES = {
  front: { pos: [5.4, 5.2, 24], look: [-1.7, 2.0, -1] },
  low: { pos: [-11, 2.9, 17.5], look: [-1.5, 1.25, 0] },
  aerial: { pos: [-8, 36, 26], look: [-3.5, 0, -2] },
  trackside: { pos: [-4, 2.2, 12.6], look: [-1.2, 1.35, 0] }
};

let templatePromise = null;
let templateWarned = false;

function loadHorseTemplate() {
  if (!templatePromise) {
    const loader = new GLTFLoader();
    templatePromise = loader.loadAsync(MODEL_URL).then((gltf) => gltf.scene).catch((error) => {
      if (!templateWarned && typeof console !== 'undefined') {
        templateWarned = true;
        console.warn('Royal Derby: GLB non disponibile, uso il cavallo di riserva.', error);
      }
      return null;
    });
  }
  return templatePromise;
}

function canvasTexture(width, height, paint, repeatX = 1, repeatY = 1) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  paint(ctx, width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeatX, repeatY);
  return texture;
}

function skyTexture() {
  return canvasTexture(32, 512, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#0c1e3a');
    g.addColorStop(0.38, '#2c5178');
    g.addColorStop(0.58, '#d99a70');
    g.addColorStop(0.72, '#f7d3a0');
    g.addColorStop(0.84, '#d9a56d');
    g.addColorStop(1, '#5f6f5f');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
}

function grassTexture() {
  return canvasTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#2d5c3c';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 12; i += 1) {
      ctx.fillStyle = i % 2 ? '#336744' : '#285436';
      ctx.fillRect(0, (i * h) / 12, w, h / 12);
    }
    for (let i = 0; i < 900; i += 1) {
      ctx.fillStyle = i % 3 ? 'rgba(255,255,255,.045)' : 'rgba(0,0,0,.07)';
      ctx.fillRect((i * 97) % w, (i * 53) % h, 1, 2);
    }
  }, 8, 5);
}

function turfTexture() {
  return canvasTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#9b7352';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 2200; i += 1) {
      const c = ['#a77f5c', '#8e6849', '#b08a66', '#7c5b41'][i % 4];
      ctx.fillStyle = c;
      ctx.globalAlpha = 0.35;
      ctx.fillRect((i * 61) % w, (i * 37) % h, 2, 1);
    }
    ctx.globalAlpha = 1;
    for (let i = 0; i < 8; i += 1) {
      ctx.fillStyle = 'rgba(255,255,255,.04)';
      ctx.fillRect(0, (i * h) / 8, w, 2);
    }
  }, 8, 2);
}

function tartanTexture() {
  return canvasTexture(128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#123c2d';
    ctx.fillRect(0, 0, w, h);
    const drawBand = (pos, width, color, alpha, horizontal) => {
      ctx.fillStyle = color;
      ctx.globalAlpha = alpha;
      if (horizontal) ctx.fillRect(0, pos, w, width);
      else ctx.fillRect(pos, 0, width, h);
    };
    [0.12, 0.62].forEach((p) => {
      drawBand(p * h, 20, '#1a2f52', 0.85, true);
      drawBand(p * w, 20, '#1a2f52', 0.85, false);
    });
    [0.32, 0.82].forEach((p) => {
      drawBand(p * h, 12, '#7a1f2b', 0.9, true);
      drawBand(p * w, 12, '#7a1f2b', 0.9, false);
    });
    [0.07, 0.57].forEach((p) => {
      drawBand(p * h, 3, '#d5b24c', 0.95, true);
      drawBand(p * w, 3, '#d5b24c', 0.95, false);
    });
    [0.45, 0.95].forEach((p) => {
      drawBand(p * h, 2, '#f0e6d2', 0.85, true);
      drawBand(p * w, 2, '#f0e6d2', 0.85, false);
    });
    ctx.globalAlpha = 1;
  }, 1, 1);
}

function checkeredTexture() {
  return canvasTexture(64, 256, (ctx, w, h) => {
    const rows = 8;
    const cols = 2;
    const cw = w / cols;
    const ch = h / rows;
    for (let y = 0; y < rows; y += 1) {
      for (let x = 0; x < cols; x += 1) {
        ctx.fillStyle = (x + y) % 2 ? '#12130f' : '#fffaf0';
        ctx.fillRect(x * cw, y * ch, cw, ch);
      }
    }
  });
}

function makeHorse(color) {
  /* Procedural fallback: used only if the Blender GLB cannot be loaded. */
  const group = new THREE.Group();
  const coat = new THREE.MeshStandardMaterial({ color: 0x5b3320, roughness: 0.5 });
  const silk = new THREE.MeshStandardMaterial({ color: new THREE.Color(color), roughness: 0.45 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1b1411, roughness: 0.7 });

  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.55, 1.6, 4, 10), coat);
  body.rotation.z = Math.PI / 2;
  body.position.y = 1.3;
  group.add(body);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.38, 1.15, 8), coat);
  neck.position.set(0.88, 1.84, 0);
  neck.rotation.z = -0.55;
  group.add(neck);
  const head = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.5, 4, 8), coat);
  head.position.set(1.42, 2.08, 0);
  head.rotation.z = -0.95;
  group.add(head);

  const legs = [];
  [[-0.65, -0.3], [-0.65, 0.3], [0.55, -0.3], [0.55, 0.3]].forEach(([x, z]) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.065, 1.2, 8), coat);
    leg.position.set(x, 0.62, z);
    group.add(leg);
    legs.push(leg);
  });
  const mane = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.9, 0.14), dark);
  mane.position.set(0.74, 2.05, 0);
  mane.rotation.z = -0.55;
  group.add(mane);
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.1, 1.0, 8), dark);
  tail.position.set(-1.25, 1.15, 0);
  tail.rotation.z = 0.55;
  group.add(tail);

  const rider = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.5, 4, 8), silk);
  rider.position.set(0.05, 2.15, 0);
  rider.rotation.z = -0.5;
  group.add(rider);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), silk);
  cap.position.set(0.46, 2.58, 0);
  group.add(cap);
  const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.12, 0.78), silk);
  saddle.position.set(0.02, 1.72, 0);
  group.add(saddle);

  group.traverse((node) => { if (node.isMesh) node.castShadow = true; });
  group.userData.legs = legs;
  group.userData.kind = 'fallback';
  return group;
}

function makeGlbHorse(template, color, coatId) {
  const wrapper = new THREE.Group();
  const model = template.clone(true);
  const parts = {};
  const coat = coatForHorse(coatId);
  const cloned = new Map();
  model.traverse((node) => {
    if (HORSE_PARTS.includes(node.name)) parts[node.name] = node;
    if (!node.isMesh) return;
    node.castShadow = true;
    node.receiveShadow = false;
    const mat = node.material;
    if (mat && !cloned.has(mat.uuid)) {
      const copy = mat.clone();
      cloned.set(mat.uuid, copy);
      const name = String(copy.name || '');
      if (name.startsWith('Coat')) {
        copy.color.set(coat.coat);
        copy.roughness = Math.min(0.62, copy.roughness ?? 0.5);
      }
      if (name.startsWith('Mane')) copy.color.set(coat.mane);
      if (name.startsWith('Silk')) copy.color.set(color);
      if (name.startsWith('SilkTrim')) copy.color.set('#e0b75a');
      node.material = copy;
    } else if (mat && cloned.has(mat.uuid)) {
      node.material = cloned.get(mat.uuid);
    }
  });
  model.scale.setScalar(1.3);
  wrapper.add(model);
  wrapper.userData.kind = 'glb';
  wrapper.userData.parts = parts;
  const base = {};
  HORSE_PARTS.forEach((name) => {
    if (parts[name]) {
      base[name] = {
        y: parts[name].position.y,
        x: parts[name].position.x,
        rx: parts[name].rotation.x,
        ry: parts[name].rotation.y,
        rz: parts[name].rotation.z
      };
    }
  });
  wrapper.userData.base = base;
  return wrapper;
}

function makeBunting(scene, tartanTex) {
  const count = 42;
  const geo = new THREE.PlaneGeometry(0.48, 0.36);
  const mat = new THREE.MeshStandardMaterial({ map: tartanTex, side: THREE.DoubleSide, roughness: 0.8, color: 0xffffff });
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < count; i += 1) {
    const x = -84 + (i / (count - 1)) * 168;
    dummy.position.set(x, 2.3 + Math.sin(i * 1.7) * 0.08, -18.4);
    dummy.rotation.set(0, 0, (i % 3 - 1) * 0.12);
    dummy.scale.set(1, 0.85, 1);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  }
  mesh.instanceMatrix.needsUpdate = true;
  scene.add(mesh);
}

function makeFlowerBeds(scene) {
  const count = 60;
  const geo = new THREE.SphereGeometry(0.16, 6, 4);
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.8 });
  const flowers = new THREE.InstancedMesh(geo, mat, count);
  const green = new THREE.InstancedMesh(new THREE.SphereGeometry(0.28, 6, 4), new THREE.MeshStandardMaterial({ color: 0x245038, roughness: 1 }), count);
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  const palette = ['#d9b24c', '#c9475d', '#f0e6d2', '#8d6cc4'];
  for (let i = 0; i < count; i += 1) {
    const z = -20.2;
    const x = -82 + (i / (count - 1)) * 164;
    dummy.position.set(x, 0.22, z);
    dummy.updateMatrix();
    green.setMatrixAt(i, dummy.matrix);
    dummy.position.set(x + 0.05, 0.5, z - 0.04);
    dummy.scale.setScalar(0.8 + (i % 3) * 0.15);
    dummy.updateMatrix();
    flowers.setMatrixAt(i, dummy.matrix);
    color.set(palette[i % palette.length]);
    flowers.setColorAt(i, color);
  }
  scene.add(green);
  scene.add(flowers);
}

function makeHedges(scene) {
  const mat = new THREE.MeshStandardMaterial({ color: 0x1f4a32, roughness: 1 });
  const geo = new THREE.BoxGeometry(10, 1.7, 1.5);
  const count = 32;
  const hedges = new THREE.InstancedMesh(geo, mat, count);
  const dummy = new THREE.Object3D();
  let n = 0;
  [-22.2, 22.2].forEach((z) => {
    for (let i = 0; i < 16; i += 1) {
      dummy.position.set(-165 + i * 22, 0.85, z);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      hedges.setMatrixAt(n, dummy.matrix);
      n += 1;
    }
  });
  hedges.receiveShadow = true;
  scene.add(hedges);
}

function makeRailPosts(scene, railMaterial) {
  const geo = new THREE.BoxGeometry(0.16, 1.2, 0.16);
  const count = 2 * 31;
  const posts = new THREE.InstancedMesh(geo, railMaterial, count);
  const dummy = new THREE.Object3D();
  let n = 0;
  [-18, 18].forEach((z) => {
    for (let i = 0; i < 31; i += 1) {
      dummy.position.set(-180 + i * 12, 0.55, z);
      dummy.updateMatrix();
      posts.setMatrixAt(n, dummy.matrix);
      n += 1;
    }
  });
  scene.add(posts);
}

function makeGrandstand(scene, tartanTex) {
  const stone = new THREE.MeshStandardMaterial({ color: 0x24354c, roughness: 0.85 });
  const timber = new THREE.MeshStandardMaterial({ color: 0x1d3b2f, roughness: 0.7 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xc9a44a, roughness: 0.35, metalness: 0.55 });
  const cream = new THREE.MeshStandardMaterial({ color: 0xf0e6d2, roughness: 0.75 });

  const base = new THREE.Mesh(new THREE.BoxGeometry(240, 8, 11), stone);
  base.position.set(-25, 4, -46);
  base.castShadow = true;
  scene.add(base);
  [1, 2, 3].forEach((tier) => {
    const step = new THREE.Mesh(new THREE.BoxGeometry(212 - tier * 14, 2.2, 4.2), tier % 2 ? stone : timber);
    step.position.set(-25, 8 + tier * 2.0, -41.6 - tier * 1.2);
    step.castShadow = true;
    scene.add(step);
  });
  const roof = new THREE.Mesh(new THREE.BoxGeometry(170, 0.65, 13), timber);
  roof.position.set(-15, 17.2, -45);
  roof.rotation.x = -0.08;
  roof.castShadow = true;
  scene.add(roof);
  const fascia = new THREE.Mesh(new THREE.BoxGeometry(172, 0.35, 0.35), gold);
  fascia.position.set(-15, 16.8, -38.4);
  scene.add(fascia);
  for (let i = 0; i < 8; i += 1) {
    const column = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 10.5, 8), cream);
    column.position.set(-96 + i * 23, 11.8, -38.8);
    scene.add(column);
  }
  // Royal box projecting over the paddock rail.
  const royal = new THREE.Mesh(new THREE.BoxGeometry(28, 5.5, 5), timber);
  royal.position.set(-8, 13.7, -38.2);
  scene.add(royal);
  const royalTrim = new THREE.Mesh(new THREE.BoxGeometry(29, 0.4, 5.2), gold);
  royalTrim.position.set(-8, 16.5, -38.2);
  scene.add(royalTrim);
  const royalFront = new THREE.Mesh(new THREE.PlaneGeometry(26, 2.6), new THREE.MeshBasicMaterial({ map: tartanTex }));
  royalFront.position.set(-8, 13.6, -35.65);
  scene.add(royalFront);
  // Gold rail / glass canopy strip.
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(160, 0.12, 0.6), gold);
  canopy.position.set(-15, 16.6, -38.4);
  scene.add(canopy);

  // Crowd in the stands.
  const crowdCount = 170;
  const crowdGeo = new THREE.BoxGeometry(0.65, 1.15, 0.6);
  const crowdMat = new THREE.MeshStandardMaterial({ roughness: 0.9 });
  const crowd = new THREE.InstancedMesh(crowdGeo, crowdMat, crowdCount);
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  const palette = ['#7a1f2b', '#123c2d', '#d5b24c', '#f0e6d2', '#1a2f52', '#8a5a3c', '#d47d58'];
  for (let i = 0; i < crowdCount; i += 1) {
    const col = i % 34;
    const row = Math.floor(i / 34);
    dummy.position.set(-118 + col * 6.1 + (row % 2) * 1.6, 9.1 + (row % 4) * 2.0, -42.1 + (row % 3) * 1.3);
    const s = 0.82 + ((i * 7) % 5) * 0.06;
    dummy.scale.set(s, s, s);
    dummy.rotation.y = ((i * 13) % 7 - 3) * 0.08;
    dummy.updateMatrix();
    crowd.setMatrixAt(i, dummy.matrix);
    color.set(palette[i % palette.length]);
    crowd.setColorAt(i, color);
  }
  scene.add(crowd);

  // Flags along the far rail.
  [-58, -30, 30, 58].forEach((x, i) => {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 11, 6), cream);
    pole.position.set(x, 5.5, -30);
    scene.add(pole);
    const flagMat = new THREE.MeshStandardMaterial({ map: tartanTex, color: new THREE.Color(TARTAN[(i + 1) % TARTAN.length]), side: THREE.DoubleSide, roughness: 0.8 });
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 2.6), flagMat);
    flag.position.set(x + 2.3, 9.8, -30);
    scene.add(flag);
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), gold);
    finial.position.set(x, 11.1, -30);
    scene.add(finial);
  });

  // Floodlight masts far behind the stand (bloom catches the warm lamps).
  [-82, 58].forEach((x) => {
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.3, 26, 8), stone);
    mast.position.set(x, 13, -54);
    scene.add(mast);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(5, 0.5, 0.5), gold);
    bar.position.set(x, 26, -54);
    scene.add(bar);
    for (let i = -2; i <= 2; i += 1) {
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.4, 10, 8), new THREE.MeshStandardMaterial({
        color: 0xffe8bd, emissive: 0xffc978, emissiveIntensity: 2.4, roughness: 0.4
      }));
      lamp.position.set(x + i * 0.9, 26.6, -53.6);
      scene.add(lamp);
    }
  });
}

function addFinishPosts(scene, tartanTex) {
  const gold = new THREE.MeshStandardMaterial({ color: 0xd5b24c, roughness: 0.3, metalness: 0.7 });
  const cream = new THREE.MeshStandardMaterial({ color: 0xf0e6d2, roughness: 0.6 });
  [-18.8].forEach((z) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 7.4, 10), cream);
    post.position.set(0, 3.7, z);
    post.castShadow = true;
    scene.add(post);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), gold);
    cap.position.set(0, 7.5, z);
    scene.add(cap);
    const banner = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 2.8), new THREE.MeshStandardMaterial({ map: tartanTex, side: THREE.DoubleSide, roughness: 0.8 }));
    banner.position.set(0.02, 5.3, z - 0.9);
    banner.rotation.y = Math.PI / 2;
    scene.add(banner);
  });
}

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export function createFinishScene(canvas, { onEnd } = {}) {
  let renderer, scene, camera, sun, controls, composer, bloomPass;
  let samples = [];
  let horses = new Map();
  let visible = false;
  let playing = false;
  let speed = 0.5;
  let cursor = 0;
  let angle = 'front';
  let confetti = [];
  let lastFinished = false;
  let glbTemplate = null;
  let glbRequested = false;
  let modelLoaded = false;
  let glbReady = false;
  let readyCallbacks = [];
  let tween = null;
  let rafResize = 0;

  function init() {
    if (renderer) return;
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
    renderer.setClearColor(0x142b40, 1);
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.04;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    scene = new THREE.Scene();
    scene.fog = new THREE.Fog(0xc79f78, 110, 250);
    camera = new THREE.PerspectiveCamera(40, 1, 0.1, 700);

    const hemi = new THREE.HemisphereLight(0xffe9c4, 0x2c4a34, 1.12);
    scene.add(hemi);
    sun = new THREE.DirectionalLight(0xffd3a0, 2.5);
    sun.position.set(-36, 52, 25);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.left = -38;
    sun.shadow.camera.right = 38;
    sun.shadow.camera.top = 30;
    sun.shadow.camera.bottom = -24;
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 140;
    sun.shadow.bias = -0.0006;
    scene.add(sun);
    const fill = new THREE.DirectionalLight(0xb9d4ff, 0.55);
    fill.position.set(22, 18, 30);
    scene.add(fill);
    const warmRim = new THREE.DirectionalLight(0xffb07a, 0.4);
    warmRim.position.set(-20, 12, -30);
    scene.add(warmRim);

    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(380, 24, 16),
      new THREE.MeshBasicMaterial({ map: skyTexture(), side: THREE.BackSide, fog: false, depthWrite: false })
    );
    scene.add(sky);
    const sunDisc = new THREE.Mesh(
      new THREE.SphereGeometry(13, 24, 16),
      new THREE.MeshBasicMaterial({ color: 0xffd28a, fog: false })
    );
    sunDisc.position.set(-96, 54, -250);
    scene.add(sunDisc);

    const tartanTex = tartanTexture();
    const grass = new THREE.Mesh(
      new THREE.PlaneGeometry(480, 330),
      new THREE.MeshStandardMaterial({ map: grassTexture(), roughness: 1 })
    );
    grass.rotation.x = -Math.PI / 2;
    grass.position.y = -0.07;
    grass.receiveShadow = true;
    scene.add(grass);

    const track = new THREE.Mesh(
      new THREE.PlaneGeometry(380, 36),
      new THREE.MeshStandardMaterial({ map: turfTexture(), roughness: 1 })
    );
    track.rotation.x = -Math.PI / 2;
    track.position.y = -0.02;
    track.receiveShadow = true;
    scene.add(track);

    const finish = new THREE.Mesh(
      new THREE.PlaneGeometry(4.2, 35),
      new THREE.MeshBasicMaterial({ map: checkeredTexture() })
    );
    finish.rotation.x = -Math.PI / 2;
    finish.position.y = 0.025;
    scene.add(finish);
    [-2.65, 2.65].forEach((x) => {
      const borderMat = new THREE.MeshBasicMaterial({ map: tartanTex.clone() });
      borderMat.map.wrapS = THREE.RepeatWrapping;
      borderMat.map.wrapT = THREE.RepeatWrapping;
      borderMat.map.repeat.set(1, 9);
      borderMat.map.needsUpdate = true;
      const border = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 35), borderMat);
      border.rotation.x = -Math.PI / 2;
      border.position.set(x, 0.03, 0);
      scene.add(border);
    });

    const railMaterial = new THREE.MeshStandardMaterial({ color: 0xf3ead7, roughness: 0.55 });
    [-18, 18].forEach((z) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(380, 0.32, 0.22), railMaterial);
      rail.position.set(0, 0.72, z);
      rail.castShadow = true;
      scene.add(rail);
      const lower = new THREE.Mesh(new THREE.BoxGeometry(380, 0.16, 0.14), railMaterial);
      lower.position.set(0, 0.34, z);
      scene.add(lower);
    });
    makeRailPosts(scene, railMaterial);
    makeHedges(scene);
    makeBunting(scene, tartanTex);
    makeFlowerBeds(scene);
    makeGrandstand(scene, tartanTex);
    addFinishPosts(scene, tartanTex);

    // Orbit controls for free inspection after the camera preset lands.
    try {
      controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = true;
      controls.dampingFactor = 0.08;
      controls.enablePan = false;
      controls.minDistance = 7;
      controls.maxDistance = 60;
      controls.maxPolarAngle = Math.PI * 0.49;
      controls.minPolarAngle = 0.12;
      controls.enabled = false;
    } catch (e) {
      controls = null;
    }
    renderer.domElement.addEventListener('pointerdown', () => {
      tween = null;
      if (controls) controls.enabled = true;
    }, true);

    // Subtle bloom; silently falls back to direct rendering if unavailable.
    try {
      composer = new EffectComposer(renderer);
      composer.addPass(new RenderPass(scene, camera));
      bloomPass = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.34, 0.42, 0.84);
      composer.addPass(bloomPass);
      composer.addPass(new OutputPass());
    } catch (e) {
      composer = null;
      bloomPass = null;
    }

    resize();
    requestModel();
  }

  function requestModel() {
    if (glbRequested) return;
    glbRequested = true;
    loadHorseTemplate().then((template) => {
      glbTemplate = template;
      glbReady = !!template;
      modelLoaded = true;
      if (template && scene) rebuildHorses();
      readyCallbacks.forEach((fn) => {
        try { fn({ ready: true, kind: glbReady ? 'glb' : 'fallback' }); } catch (e) { /* ignore */ }
      });
      readyCallbacks = [];
    });
  }

  function resize() {
    if (!renderer) return;
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(120, rect.width), h = Math.max(120, rect.height);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    if (composer) composer.setSize(w, h);
  }

  function placeCamera(targetAngle = angle) {
    const preset = ANGLES[targetAngle] || ANGLES.front;
    angle = ANGLES[targetAngle] ? targetAngle : 'front';
    camera.position.set(...preset.pos);
    if (controls) {
      controls.target.set(...preset.look);
      controls.enabled = true;
      controls.update();
    } else {
      camera.lookAt(...preset.look);
    }
    tween = null;
  }

  function moveCamera(nextAngle) {
    if (!ANGLES[nextAngle]) nextAngle = 'front';
    angle = nextAngle;
    if (!camera) return;
    const preset = ANGLES[nextAngle];
    const look = new THREE.Vector3(...preset.look);
    tween = {
      fromPos: camera.position.clone(),
      fromLook: controls ? controls.target.clone() : look.clone(),
      toPos: new THREE.Vector3(...preset.pos),
      toLook: look,
      t0: performance.now(),
      dur: 720
    };
    if (controls) controls.enabled = false;
  }

  function updateCamera(now = performance.now()) {
    if (!camera) return;
    if (tween) {
      const k = Math.min(1, (now - tween.t0) / tween.dur);
      const e = easeInOutCubic(k);
      camera.position.lerpVectors(tween.fromPos, tween.toPos, e);
      if (controls) {
        controls.target.lerpVectors(tween.fromLook, tween.toLook, e);
        camera.lookAt(controls.target);
      } else {
        const look = tween.fromLook.clone().lerp(tween.toLook, e);
        camera.lookAt(look);
      }
      if (k >= 1) {
        tween = null;
        if (controls) {
          controls.enabled = true;
          controls.update();
        }
      }
    } else if (controls) {
      controls.update();
    }
  }

  function buildHorse(h, index) {
    let group;
    if (glbTemplate && glbReady) {
      group = makeGlbHorse(glbTemplate, h.color, h.id);
    } else {
      group = makeHorse(h.color);
      group.userData.coatIndex = index;
    }
    group.position.set(-260, 0, (h.lane - 3.5) * 2.4);
    group.userData.phaseOffset = index * 1.37;
    group.userData.horseId = h.id;
    return group;
  }

  function removeHorseGroup(group) {
    scene.remove(group);
    const ownGeometry = group.userData.kind !== 'glb';
    group.traverse((node) => {
      if (!node.isMesh) return;
      if (ownGeometry) node.geometry?.dispose?.();
      const mats = Array.isArray(node.material) ? node.material : [node.material];
      mats.forEach((mat) => {
        if (!mat) return;
        if (ownGeometry) {
          Object.values(mat).forEach((value) => {
            if (value && value.isTexture) value.dispose();
          });
        }
        mat.dispose?.();
      });
    });
  }

  function populateHorses() {
    if (!scene) return;
    horses.forEach((entry) => removeHorseGroup(entry.group));
    horses = new Map();
    const first = samples[0] || { horses: [] };
    first.horses.forEach((h, index) => {
      const group = buildHorse(h, index);
      scene.add(group);
      horses.set(h.id, { group, kind: group.userData.kind, lane: h.lane, color: h.color, id: h.id });
    });
  }

  function rebuildHorses() {
    if (!samples.length || !scene) return;
    populateHorses();
  }

  function setSamples(list, race) {
    init();
    samples = Array.isArray(list) ? list.slice() : [];
    cursor = samples.length ? samples[0].t : 0;
    playing = samples.length > 1;
    lastFinished = false;
    confetti.forEach((piece) => scene.remove(piece.mesh));
    confetti = [];
    populateHorses();
    placeCamera(angle);
    void race;
  }

  function spawnConfetti() {
    const colors = [0xd5b24c, 0xf0e6d2, 0x7a1f2b, 0x123c2d, 0x1a2f52, 0xc9475d, 0x3ee6b4];
    const count = 120;
    for (let i = 0; i < count; i += 1) {
      const mesh = new THREE.Mesh(
        new THREE.PlaneGeometry(0.28, 0.5),
        new THREE.MeshBasicMaterial({ color: colors[i % colors.length], side: THREE.DoubleSide })
      );
      mesh.position.set(-2 + (Math.random() - 0.5) * 22, 11 + Math.random() * 9, (Math.random() - 0.5) * 34);
      scene.add(mesh);
      confetti.push({ mesh, vy: -0.12 - Math.random() * 0.22, vx: (Math.random() - 0.5) * 0.16, spin: (Math.random() - 0.5) * 0.22, life: 190 });
    }
  }

  function interpolate(t) {
    if (!samples.length) return null;
    let index = 0;
    while (index < samples.length - 1 && samples[index + 1].t < t) index += 1;
    const a = samples[index], b = samples[index + 1] || a;
    const span = Math.max(1e-6, b.t - a.t);
    const k = Math.max(0, Math.min(1, (t - a.t) / span));
    const map = new Map(a.horses.map((h) => [h.id, h]));
    return {
      horses: b.horses.map((bh) => {
        const ah = map.get(bh.id) || bh;
        return {
          id: bh.id, name: bh.name, color: bh.color, lane: bh.lane,
          progress: ah.progress + (bh.progress - ah.progress) * k,
          speed: ah.speed + (bh.speed - ah.speed) * k
        };
      })
    };
  }

  function setPart(parts, base, name, patch) {
    const node = parts[name];
    if (!node) return;
    const b = base[name];
    if (!b) return;
    if (patch.x !== undefined) node.position.x = b.x + patch.x;
    if (patch.y !== undefined) node.position.y = b.y + patch.y;
    if (patch.rz !== undefined) node.rotation.z = b.rz + patch.rz;
    if (patch.rx !== undefined) node.rotation.x = b.rx + patch.rx;
    if (patch.ry !== undefined) node.rotation.y = b.ry + patch.ry;
  }

  function animateHorse(entry, h, now, dt) {
    const group = entry.group;
    group.position.x = (h.progress - 1) * 260;
    group.position.z = (h.lane - 3.5) * 2.4;
    if (group.userData.kind !== 'glb') {
      (group.userData.legs || []).forEach((leg, i) => {
        leg.rotation.z = Math.sin(now / 90 + i * 1.8) * 0.55;
      });
      return;
    }
    const parts = group.userData.parts || {};
    const base = group.userData.base || {};
    const phase = cursor * (7.2 + Math.min(3, (h.speed || 16) * 0.08)) + entry.group.userData.phaseOffset;
    const stride = Math.min(1.2, 0.85 + (h.speed || 16) * 0.012);
    const bob = Math.abs(Math.sin(phase)) * 0.055 * stride;
    setPart(parts, base, 'BodyPivot', { y: bob, rz: Math.sin(phase) * 0.022 });
    setPart(parts, base, 'Neck', { rz: Math.sin(phase + 0.55) * 0.085 + 0.03 });
    setPart(parts, base, 'Head', { rz: Math.sin(phase + 1.1) * 0.065 - 0.02 });
    setPart(parts, base, 'Tail', { rz: Math.sin(phase * 0.8 + 0.4) * 0.16 - 0.04, ry: Math.sin(phase * 0.55 + now / 900) * 0.12 });
    setPart(parts, base, 'Jockey', { y: bob * 0.7, rz: Math.sin(phase + 0.35) * 0.035 });
    const legs = [
      ['LegFL', 'LegFL_Knee', 0.0],
      ['LegFR', 'LegFR_Knee', 0.42],
      ['LegHL', 'LegHL_Knee', Math.PI],
      ['LegHR', 'LegHR_Knee', Math.PI + 0.42]
    ];
    legs.forEach(([upper, knee, offset]) => {
      const swing = Math.sin(phase + offset);
      const fold = Math.max(0, -Math.sin(phase + offset - 0.35));
      setPart(parts, base, upper, { rz: swing * 0.62 * stride });
      setPart(parts, base, knee, { rz: -fold * 0.95 * stride });
    });
    void dt;
  }

  function render(now, dt = 0.016) {
    if (!renderer || !visible) return;
    const end = samples.length ? samples[samples.length - 1].t : 0;
    if (playing && cursor < end) cursor = Math.min(end, cursor + dt * speed);
    if (playing && cursor >= end && !lastFinished) {
      lastFinished = true;
      playing = false;
      spawnConfetti();
      if (onEnd) onEnd();
    }
    const frame = interpolate(cursor) || { horses: [] };
    frame.horses.forEach((h) => {
      const entry = horses.get(h.id);
      if (entry) animateHorse(entry, h, now, dt);
    });
    for (let i = confetti.length - 1; i >= 0; i -= 1) {
      const piece = confetti[i];
      piece.mesh.position.x += piece.vx;
      piece.mesh.position.y += piece.vy;
      piece.mesh.rotation.z += piece.spin;
      piece.mesh.rotation.x += piece.spin * 0.7;
      piece.life -= 1;
      if (piece.life <= 0 || piece.mesh.position.y < 0) {
        scene.remove(piece.mesh);
        piece.mesh.geometry.dispose();
        piece.mesh.material.dispose();
        confetti.splice(i, 1);
      }
    }
    updateCamera(now);
    if (composer) composer.render();
    else renderer.render(scene, camera);
  }

  function onVisibility() {
    if (document.hidden) {
      if (rafResize) cancelAnimationFrame(rafResize);
    } else if (visible) {
      resize();
    }
  }

  if ('ResizeObserver' in window) {
    try {
      new ResizeObserver(() => {
        if (!visible) return;
        if (rafResize) cancelAnimationFrame(rafResize);
        rafResize = requestAnimationFrame(() => { rafResize = 0; resize(); });
      }).observe(canvas);
    } catch (e) { /* optional */ }
  }
  document.addEventListener('visibilitychange', onVisibility);

  return {
    init, resize, setSamples, render,
    onModelReady(fn) {
      if (typeof fn !== 'function') return;
      if (modelLoaded) {
        try { fn({ ready: true, kind: glbReady ? 'glb' : 'fallback' }); } catch (e) { /* ignore */ }
      } else {
        readyCallbacks.push(fn);
      }
    },
    show() {
      visible = true;
      init();
      requestAnimationFrame(() => { if (visible) resize(); });
      resize();
      placeCamera(angle);
    },
    hide() { visible = false; tween = null; },
    play() {
      if (cursor >= (samples[samples.length - 1]?.t || 0)) cursor = samples[0]?.t || 0;
      playing = true;
      lastFinished = false;
    },
    pause() { playing = false; },
    seek(fraction) {
      if (!samples.length) return;
      cursor = samples[0].t + Math.max(0, Math.min(1, fraction)) * (samples[samples.length - 1].t - samples[0].t);
      lastFinished = false;
    },
    progress() {
      if (samples.length < 2) return 0;
      return Math.max(0, Math.min(1, (cursor - samples[0].t) / Math.max(1e-6, samples[samples.length - 1].t - samples[0].t)));
    },
    time() {
      return cursor;
    },
    setSpeed(value) { speed = Math.max(0.1, Math.min(2, Number(value) || 1)); },
    setAngle(value) {
      if (!camera) { angle = ANGLES[value] ? value : 'front'; return; }
      moveCamera(value);
    },
    resetView() { placeCamera(angle); },
    dispose() {
      document.removeEventListener('visibilitychange', onVisibility);
      if (composer?.dispose) { try { composer.dispose(); } catch (e) { /* ignore */ } }
      if (controls?.dispose) { try { controls.dispose(); } catch (e) { /* ignore */ } }
      if (renderer) {
        renderer.dispose();
        renderer = null;
      }
      scene = null;
      camera = null;
      controls = null;
      composer = null;
    },
    info() {
      return {
        webgl: renderer ? 'webgl' : 'none',
        modelReady: modelLoaded,
        modelKind: glbReady ? 'glb' : 'fallback',
        horseCount: horses.size,
        angle,
        speed,
        progress: this.progress(),
        time: cursor,
        visible,
        canvasWidth: canvas.width,
        canvasHeight: canvas.height,
        bloom: !!composer
      };
    },
    get isVisible() { return visible; },
    get modelReady() { return modelLoaded; },
    get modelKind() { return glbReady ? 'glb' : 'fallback'; },
    get horseCount() { return horses.size; }
  };
}
