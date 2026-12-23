/**
 * Domus Studio — Cozy Procedural Parametric 3D Furniture, Hobby & Lighting Builder.
 * Supports 3 customizable material/color slots (primary, secondary, accent),
 * horizontal mirroring (flipX), per-item light toggles, and rich handcrafted cozy details.
 */

import * as THREE from '../../../../games/_vendor/three.module.js';
import { getCatalogItem } from '../core/catalog.js';
import { createGlassMaterial, createMirrorMaterial, getThreeMaterial } from './materials.js';

const customTexCache = new Map();
function getCustomImageMaterial(dataUrl) {
  if (!dataUrl) return null;
  if (customTexCache.has(dataUrl)) return customTexCache.get(dataUrl);
  const tex = new THREE.Texture();
  const img = new Image();
  img.onload = () => {
    tex.image = img;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
  };
  img.src = dataUrl;
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45 });
  customTexCache.set(dataUrl, mat);
  return mat;
}

function box(w, h, d, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(Math.max(0.01, w), Math.max(0.01, h), Math.max(0.01, d)), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

function cyl(rt, rb, h, segs, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(Math.max(0.005, rt), Math.max(0.005, rb), Math.max(0.01, h), segs), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

function sphere(r, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(Math.max(0.01, r), 14, 12), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

function addCozyTableProps(g, topY, accentMat, creamMat) {
  // Stacked art books + warm ceramic mug + tiny candle
  g.add(box(0.24, 0.026, 0.18, accentMat, -0.18, topY + 0.014, 0.04));
  const b2 = box(0.2, 0.022, 0.15, creamMat, -0.17, topY + 0.038, 0.04);
  b2.rotation.y = 0.22;
  g.add(b2);
  g.add(cyl(0.038, 0.034, 0.075, 12, creamMat, 0.16, topY + 0.038, -0.05));
  g.add(cyl(0.028, 0.028, 0.08, 10, new THREE.MeshStandardMaterial({ color: 0xf7e7c8, roughness: 0.5 }), 0.26, topY + 0.04, 0.06));
}

export function buildFurnitureItem3D(item, { lightsOn = true, selected = false, levelElevM = 0 } = {}) {
  const def = getCatalogItem(item.catalogId);
  const w = (item.dimensionsMm?.w || def?.w || 800) / 1000;
  const d = (item.dimensionsMm?.d || def?.d || 800) / 1000;
  const h = (item.dimensionsMm?.h || def?.h || 800) / 1000;
  const mt = def?.meshType || 'box';
  const isLit = lightsOn && item.lightOn !== false;

  const primaryMat = getThreeMaterial(item.materials?.primary || def?.materials?.primary || 'wood_honey', {
    customHex: item.colors?.primary || null
  });
  const secondaryMat = getThreeMaterial(item.materials?.secondary || def?.materials?.secondary || 'wood_walnut', {
    customHex: item.colors?.secondary || null
  });
  const accentMat = getThreeMaterial(item.materials?.accent || def?.materials?.accent || 'fabric_terracotta', {
    customHex: item.colors?.accent || null
  });

  const creamMat = getThreeMaterial('lacquer_cream');
  const chromeMat = getThreeMaterial('metal_anthracite');
  const brassMat = getThreeMaterial('metal_brass');
  const leafDark = new THREE.MeshStandardMaterial({ color: 0x487f4b, roughness: 0.8 });
  const leafBright = new THREE.MeshStandardMaterial({ color: 0x6ba665, roughness: 0.8 });

  const root = new THREE.Group();
  root.position.set(item.xMm / 1000, levelElevM + (item.zMm || 0) / 1000, item.yMm / 1000);
  root.rotation.y = -((item.rotationDeg || 0) * Math.PI) / 180;

  const g = new THREE.Group();
  if (item.flipX) g.scale.x = -1;
  root.add(g);

  // === COZY SOFAS & SEATING ===
  if (mt === 'sofa' || mt === 'sofa_cozy' || mt === 'armchair') {
    const legH = 0.11;
    const armW = Math.min(0.2, w * 0.15);
    const backD = Math.min(0.24, d * 0.26);
    const seatH = 0.3;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        g.add(cyl(0.026, 0.018, legH, 8, secondaryMat, sx * (w / 2 - 0.09), legH / 2, sz * (d / 2 - 0.09)));
      }
    }
    g.add(box(w - 0.02, 0.14, d - 0.02, primaryMat, 0, legH + 0.07, 0));
    const cushions = mt === 'armchair' ? 1 : w >= 2.0 ? 3 : 2;
    const cw = (w - armW * 2 - 0.04) / cushions;
    for (let i = 0; i < cushions; i++) {
      const cx = -((w - armW * 2) / 2) + cw / 2 + i * cw;
      g.add(box(cw - 0.025, seatH * 0.68, d - backD - 0.02, primaryMat, cx, legH + 0.23, backD / 2));
      g.add(box(cw - 0.035, h - legH - 0.34, backD * 0.88, primaryMat, cx, legH + 0.32 + (h - legH - 0.34) / 2, -d / 2 + backD * 0.8));
    }
    g.add(box(w, h - legH - 0.06, backD * 0.56, primaryMat, 0, legH + (h - legH) / 2, -d / 2 + backD * 0.28));
    g.add(box(armW, h * 0.66 - legH, d, primaryMat, -w / 2 + armW / 2, legH + (h * 0.66 - legH) / 2, 0));
    g.add(box(armW, h * 0.66 - legH, d, primaryMat, w / 2 - armW / 2, legH + (h * 0.66 - legH) / 2, 0));

    // Cozy accent throw pillows + draped blanket on armrest!
    const p1 = box(0.32, 0.3, 0.12, accentMat, -w / 2 + armW + 0.16, legH + 0.44, -d * 0.12);
    p1.rotation.set(-0.22, 0.35, -0.14);
    g.add(p1);
    if (mt !== 'armchair') {
      const p2 = box(0.32, 0.3, 0.12, accentMat, w / 2 - armW - 0.16, legH + 0.44, -d * 0.12);
      p2.rotation.set(-0.22, -0.35, 0.14);
      g.add(p2);
      // Draped throw blanket over right arm
      g.add(box(armW + 0.04, 0.035, d * 0.62, accentMat, w / 2 - armW / 2, h * 0.67, 0.05));
      g.add(box(0.035, h * 0.4, d * 0.58, accentMat, w / 2 + 0.01, h * 0.47, 0.05));
    }
  } else if (mt === 'sofa_corner') {
    const legH = 0.1;
    const mainD = Math.min(0.95, d * 0.54);
    const chaiseW = Math.min(1.0, w * 0.38);
    g.add(box(w, 0.36, mainD, primaryMat, 0, legH + 0.18, -d / 2 + mainD / 2));
    g.add(box(w, h - 0.14, 0.22, primaryMat, 0, legH + (h - 0.14) / 2, -d / 2 + 0.11));
    g.add(box(chaiseW, 0.36, d, primaryMat, -w / 2 + chaiseW / 2, legH + 0.18, 0));
    g.add(box(0.16, h * 0.68, d, primaryMat, -w / 2 + 0.08, legH + h * 0.34, 0));
    g.add(box(0.16, h * 0.68, mainD, primaryMat, w / 2 - 0.08, legH + h * 0.34, -d / 2 + mainD / 2));
    // Accent pillows
    const p1 = box(0.34, 0.3, 0.12, accentMat, -w / 2 + 0.34, legH + 0.46, -d / 2 + 0.34);
    p1.rotation.y = 0.4;
    const p2 = box(0.34, 0.3, 0.12, accentMat, w / 2 - 0.34, legH + 0.46, -d / 2 + 0.34);
    p2.rotation.y = -0.35;
    g.add(p1, p2);
  } else if (mt === 'rocking_chair') {
    // Curved rocker runners + frame + plush cushions
    for (const sx of [-1, 1]) {
      g.add(box(0.04, 0.04, d * 0.96, primaryMat, sx * (w * 0.42), 0.03, 0));
      g.add(box(0.04, 0.44, 0.04, primaryMat, sx * (w * 0.42), 0.25, -d * 0.25));
      g.add(box(0.04, 0.44, 0.04, primaryMat, sx * (w * 0.42), 0.25, d * 0.24));
      g.add(box(0.05, 0.04, d * 0.62, primaryMat, sx * (w * 0.42), 0.58, -0.02));
    }
    g.add(box(w * 0.82, 0.14, d * 0.66, secondaryMat, 0, 0.44, 0.02));
    const back = box(w * 0.8, h - 0.42, 0.13, secondaryMat, 0, 0.46 + (h - 0.42) / 2, -d * 0.28);
    back.rotation.x = -0.18;
    g.add(back);
    const throwP = box(0.3, 0.24, 0.1, accentMat, 0, 0.6, -d * 0.16);
    throwP.rotation.x = -0.25;
    g.add(throwP);
  } else if (mt === 'chaise') {
    g.add(box(w, 0.24, d, primaryMat, 0, 0.24, 0));
    const back = box(w, 0.48, 0.22, primaryMat, 0, 0.52, -d / 2 + 0.16);
    back.rotation.x = -0.38;
    g.add(back);
    g.add(cyl(0.09, 0.09, w * 0.82, 14, accentMat, 0, 0.44, -d / 2 + 0.34)).rotation.z = Math.PI / 2;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        g.add(cyl(0.025, 0.018, 0.14, 8, secondaryMat, sx * (w * 0.4), 0.07, sz * (d * 0.4)));
      }
    }
  } else if (mt === 'window_seat') {
    g.add(box(w, h * 0.68, d, primaryMat, 0, h * 0.34, 0));
    g.add(box(w - 0.04, 0.12, d - 0.04, secondaryMat, 0, h * 0.74, 0));
    for (const px of [-w * 0.36, 0, w * 0.36]) {
      const p = box(0.3, 0.28, 0.12, px === 0 ? accentMat : secondaryMat, px, h * 0.9, -d * 0.32);
      p.rotation.x = -0.15;
      g.add(p);
    }
  } else if (mt === 'hammock_chair') {
    // Arched metal stand + woven hanging egg chair
    g.add(cyl(w * 0.42, w * 0.45, 0.04, 24, accentMat, 0, 0.02, 0));
    g.add(cyl(0.028, 0.032, h * 0.96, 12, accentMat, 0, h * 0.48, -d * 0.38));
    g.add(box(0.05, 0.05, d * 0.44, accentMat, 0, h * 0.95, -d * 0.18));
    g.add(cyl(0.008, 0.008, 0.38, 6, brassMat, 0, h * 0.78, 0));
    const pod = sphere(w * 0.38, primaryMat, 0, h * 0.48, 0);
    pod.scale.set(1, 1.25, 0.85);
    g.add(pod);
    const cush = sphere(w * 0.3, secondaryMat, 0, h * 0.42, 0.09);
    cush.scale.set(1, 0.72, 0.9);
    g.add(cush);
  } else if (mt === 'pouf') {
    g.add(cyl(w / 2, w / 2 * 0.94, h * 0.88, 22, primaryMat, 0, h * 0.5, 0));
    g.add(cyl(w * 0.42, w * 0.42, h * 0.12, 16, secondaryMat, 0, h * 0.06, 0));
  } else if (mt === 'floor_cushion') {
    const c = cyl(w * 0.48, w * 0.5, h, 24, primaryMat, 0, h / 2, 0);
    g.add(c);
    g.add(cyl(w * 0.1, w * 0.1, h + 0.015, 12, accentMat, 0, h / 2, 0));
  } else if (mt === 'basket') {
    g.add(cyl(w * 0.48, w * 0.38, h * 0.84, 18, primaryMat, 0, h * 0.42, 0));
    // Rolled cozy blankets inside basket
    const r1 = cyl(w * 0.14, w * 0.14, h * 0.7, 12, secondaryMat, -w * 0.1, h * 0.66, 0);
    r1.rotation.z = 0.25;
    const r2 = cyl(w * 0.13, w * 0.13, h * 0.65, 12, accentMat, w * 0.11, h * 0.64, 0.04);
    r2.rotation.z = -0.22;
    g.add(r1, r2);
  } else if (mt === 'cat_tree') {
    g.add(box(w, 0.05, d, primaryMat, 0, 0.025, 0));
    // Cozy cat cubby
    g.add(box(w * 0.65, 0.34, d * 0.62, primaryMat, -w * 0.12, 0.22, 0));
    g.add(box(0.18, 0.2, 0.04, chromeMat, -w * 0.12, 0.2, d * 0.31));
    // Sisal scratching posts
    g.add(cyl(0.05, 0.05, h * 0.6, 12, secondaryMat, w * 0.24, h * 0.32, 0));
    g.add(cyl(0.05, 0.05, h * 0.58, 12, secondaryMat, -w * 0.12, 0.39 + h * 0.28, 0));
    // Mid & top plush perches
    g.add(box(w * 0.52, 0.05, d * 0.5, primaryMat, w * 0.2, h * 0.62, 0));
    g.add(cyl(w * 0.36, w * 0.36, 0.08, 18, primaryMat, -w * 0.12, h - 0.05, 0));
  } else if (mt === 'pet_bed') {
    g.add(cyl(w * 0.5, w * 0.5, h, 24, primaryMat, 0, h / 2, 0)).scale.set(1, 1, d / w);
    g.add(cyl(w * 0.38, w * 0.38, h * 0.72, 20, secondaryMat, 0, h * 0.52, 0)).scale.set(1, 1, d / w);
  } else if (mt === 'wood_stove') {
    // Cozy cast-iron hearth stove with flue pipe & stacked firewood!
    g.add(box(w * 0.92, 0.04, d * 0.92, secondaryMat, 0, 0.02, 0));
    // Stacked firewood niche
    for (let i = 0; i < 4; i++) {
      const log = cyl(0.045, 0.045, d * 0.55, 8, secondaryMat, -0.15 + i * 0.1, 0.11, 0);
      log.rotation.x = Math.PI / 2;
      g.add(log);
    }
    // Stove body
    g.add(box(w * 0.76, 0.74, d * 0.72, primaryMat, 0, 0.62, 0));
    // Glowing fire window
    const fireMat = new THREE.MeshBasicMaterial({ color: isLit ? 0xff8d2c : 0x262220 });
    g.add(box(w * 0.46, 0.38, 0.04, fireMat, 0, 0.66, d * 0.36));
    if (isLit) {
      const flame = sphere(0.11, new THREE.MeshBasicMaterial({ color: 0xffd166 }), 0, 0.62, d * 0.32);
      g.add(flame);
      const pl = new THREE.PointLight(0xff9b42, 1.9, 8.5, 1.6);
      pl.position.set(0, 0.72, d * 0.55);
      g.add(pl);
    }
    // Vertical flue pipe up toward ceiling
    g.add(cyl(0.085, 0.085, Math.max(0.5, h - 0.98), 14, primaryMat, 0, 0.98 + (h - 0.98) / 2, -0.05));
    // Copper kettle on stove top
    g.add(cyl(0.08, 0.1, 0.12, 14, accentMat, 0.12, 1.05, 0.06));
  } else if (mt === 'fireplace') {
    g.add(box(w, h, d, primaryMat, 0, h / 2, 0));
    // Warm timber mantel shelf
    g.add(box(w + 0.12, 0.08, d + 0.1, secondaryMat, 0, h + 0.03, 0.03));
    // Inner firebox
    g.add(box(w * 0.62, h * 0.5, d * 0.5, chromeMat, 0, h * 0.32, d * 0.28));
    if (isLit) {
      g.add(new THREE.Mesh(new THREE.BoxGeometry(w * 0.44, 0.16, 0.14), new THREE.MeshBasicMaterial({ color: 0xff8c30 }))).position.set(0, h * 0.18, d * 0.28);
      g.add(new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.26, 7), new THREE.MeshBasicMaterial({ color: 0xffd460 }))).position.set(0, h * 0.28, d * 0.28);
      const pl = new THREE.PointLight(0xff9a44, 1.9, 8.5, 1.6);
      pl.position.set(0, h * 0.35, d * 0.65);
      g.add(pl);
    }
    // Candles & mini plant on mantel
    g.add(cyl(0.03, 0.03, 0.14, 10, creamMat, -w * 0.34, h + 0.14, 0.04));
    g.add(cyl(0.03, 0.03, 0.1, 10, creamMat, -w * 0.26, h + 0.12, 0.04));
    g.add(sphere(0.11, leafBright, w * 0.34, h + 0.18, 0.02));
  } else if (mt === 'bookcase_arch') {
    // Cozy arched shelving alcove with colorful books & ceramics
    g.add(box(w, h * 0.82, d, primaryMat, 0, h * 0.41, 0));
    const archTop = cyl(w / 2, w / 2, d, 24, primaryMat, 0, h * 0.82, 0);
    archTop.rotation.x = Math.PI / 2;
    g.add(archTop);
    // Recessed cream backing + shelves + colorful books
    g.add(box(w - 0.12, h * 0.78, d * 0.3, secondaryMat, 0, h * 0.42, -d * 0.3));
    const bookCols = [0xc96b52, 0x5c806c, 0xd9a74e, 0x7c444d, 0x45637a, 0xd8b29a];
    for (let i = 1; i <= 5; i++) {
      const sy = (h * 0.78 * i) / 5.5;
      g.add(box(w - 0.1, 0.03, d * 0.88, primaryMat, 0, sy, 0.03));
      for (let b = 0; b < 5; b++) {
        const bm = new THREE.MeshStandardMaterial({ color: bookCols[(i * 3 + b) % bookCols.length], roughness: 0.78 });
        g.add(box(0.055, 0.19 + (b % 2) * 0.04, d * 0.55, bm, -w * 0.32 + b * 0.12, sy + 0.12, 0.04));
      }
      g.add(cyl(0.045, 0.06, 0.16, 12, accentMat, w * 0.28, sy + 0.1, 0.04));
    }
  } else if (mt === 'record_player') {
    const legH = 0.22;
    g.add(box(w, h - legH - 0.14, d, primaryMat, 0, legH + (h - legH - 0.14) / 2, 0));
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        g.add(cyl(0.022, 0.015, legH, 8, secondaryMat, sx * (w * 0.44), legH / 2, sz * (d * 0.4)));
      }
    }
    const topY = h - 0.14;
    // Turntable deck + black vinyl record + brass tonearm
    g.add(box(0.46, 0.06, 0.36, secondaryMat, -w * 0.18, topY + 0.03, 0));
    g.add(cyl(0.15, 0.15, 0.014, 24, chromeMat, -w * 0.2, topY + 0.068, 0));
    g.add(cyl(0.042, 0.042, 0.016, 16, accentMat, -w * 0.2, topY + 0.072, 0));
    g.add(box(0.015, 0.02, 0.22, brassMat, -w * 0.02, topY + 0.08, 0));
    // Warm speaker box beside turntable
    g.add(box(0.24, 0.22, 0.22, primaryMat, w * 0.3, topY + 0.11, 0));
    g.add(cyl(0.07, 0.07, 0.02, 16, chromeMat, w * 0.3, topY + 0.11, 0.11)).rotation.x = Math.PI / 2;
  } else if (mt === 'piano') {
    g.add(box(w, h, d * 0.62, primaryMat, 0, h / 2, -d * 0.18));
    // Keyboard desk + white & black keys
    g.add(box(w - 0.04, 0.12, d * 0.45, primaryMat, 0, 0.72, d * 0.22));
    g.add(box(w - 0.16, 0.035, 0.18, creamMat, 0, 0.79, d * 0.27));
    for (let k = -6; k <= 6; k++) {
      if (k % 3 !== 0) {
        g.add(box(0.022, 0.025, 0.1, chromeMat, k * 0.085, 0.81, d * 0.22));
      }
    }
    // Brass pedals + sheet music
    for (const px of [-0.09, 0, 0.09]) g.add(box(0.035, 0.025, 0.09, accentMat, px, 0.06, d * 0.16));
    g.add(box(0.38, 0.26, 0.015, creamMat, 0, 1.02, d * 0.14));
  } else if (mt === 'guitar') {
    // Tripod stand + warm acoustic body + neck
    g.add(cyl(0.015, 0.015, 0.55, 8, accentMat, 0, 0.28, -0.06));
    g.add(cyl(0.18, 0.18, 0.1, 20, primaryMat, 0, 0.34, 0.02)).rotation.x = Math.PI / 2;
    g.add(cyl(0.13, 0.13, 0.1, 18, primaryMat, 0, 0.56, 0.02)).rotation.x = Math.PI / 2;
    g.add(cyl(0.05, 0.05, 0.106, 14, secondaryMat, 0, 0.48, 0.02)).rotation.x = Math.PI / 2;
    g.add(box(0.055, 0.46, 0.03, secondaryMat, 0, 0.85, 0.01));
  } else if (mt === 'easel') {
    // A-frame wooden easel + painted warm artwork canvas
    const legL = box(0.04, h, 0.04, primaryMat, -w * 0.26, h / 2, 0);
    legL.rotation.z = -0.15;
    const legR = box(0.04, h, 0.04, primaryMat, w * 0.26, h / 2, 0);
    legR.rotation.z = 0.15;
    const legB = box(0.04, h * 0.94, 0.04, primaryMat, 0, h * 0.46, -d * 0.34);
    legB.rotation.x = -0.32;
    g.add(legL, legR, legB);
    g.add(box(w * 0.86, 0.045, 0.09, primaryMat, 0, h * 0.48, 0.08));
    // Canvas with cozy sunset painting
    const canvasG = new THREE.Group();
    canvasG.position.set(0, h * 0.68, 0.06);
    canvasG.rotation.x = -0.1;
    canvasG.add(box(w * 0.76, h * 0.38, 0.03, secondaryMat, 0, 0, 0));
    canvasG.add(sphere(0.09, accentMat, 0.08, 0.06, 0.01));
    canvasG.add(box(w * 0.72, h * 0.12, 0.035, leafDark, 0, -h * 0.12, 0.004));
    g.add(canvasG);
  } else if (mt === 'espresso_bar') {
    const cabH = 0.88;
    g.add(box(w, cabH, d, primaryMat, 0, cabH / 2, 0));
    g.add(box(w + 0.04, 0.045, d + 0.04, accentMat, 0, cabH + 0.02, 0));
    // Copper espresso machine + ceramic mugs
    g.add(box(0.36, 0.34, 0.32, secondaryMat, -w * 0.2, cabH + 0.21, -0.02));
    g.add(cyl(0.036, 0.032, 0.07, 10, accentMat, -w * 0.24, cabH + 0.08, 0.14));
    g.add(cyl(0.036, 0.032, 0.07, 10, accentMat, -w * 0.14, cabH + 0.08, 0.14));
    g.add(cyl(0.07, 0.07, 0.2, 12, chromeMat, w * 0.18, cabH + 0.14, 0));
    g.add(cyl(0.05, 0.05, 0.12, 12, secondaryMat, w * 0.34, cabH + 0.1, 0.04));
  } else if (mt === 'pantry') {
    g.add(box(w, h * 0.44, d, primaryMat, 0, h * 0.22, 0));
    g.add(box(w - 0.04, h * 0.56, d * 0.76, secondaryMat, 0, h * 0.44 + h * 0.28, -d * 0.1));
    // Glass doors & ceramic dish stacks inside
    g.add(box(w - 0.1, h * 0.5, 0.02, createGlassMaterial(), 0, h * 0.72, d * 0.28));
    for (let s = 0; s < 3; s++) {
      const sy = h * 0.54 + s * 0.32;
      g.add(box(w - 0.12, 0.025, d * 0.65, primaryMat, 0, sy, -d * 0.1));
      g.add(cyl(0.11, 0.11, 0.06, 14, creamMat, -w * 0.22, sy + 0.05, -d * 0.06));
      g.add(cyl(0.07, 0.07, 0.11, 12, accentMat, w * 0.2, sy + 0.07, -d * 0.06));
    }
  } else if (mt === 'wine_rack') {
    g.add(box(w, h, d, primaryMat, 0, h / 2, 0));
    for (let r = 0; r < 5; r++) {
      const ry = 0.2 + r * ((h - 0.32) / 4);
      g.add(box(w - 0.06, 0.025, d - 0.04, primaryMat, 0, ry, 0));
      for (let c = -2; c <= 2; c++) {
        const bottle = cyl(0.036, 0.038, d * 0.78, 10, secondaryMat, c * (w * 0.17), ry + 0.05, 0.03);
        bottle.rotation.x = Math.PI / 2;
        g.add(bottle);
      }
    }
  } else if (mt === 'bed' || mt === 'bed_canopy') {
    const baseH = 0.26;
    const mattH = 0.24;
    g.add(box(w, baseH, d, secondaryMat, 0, baseH / 2 + 0.04, 0));
    g.add(box(w + 0.04, 1.08, 0.09, secondaryMat, 0, 0.54, -d / 2 + 0.045));
    g.add(box(w - 0.08, mattH, d - 0.14, creamMat, 0, baseH + mattH / 2 + 0.02, 0.04));
    g.add(box(w - 0.04, mattH * 0.74, d * 0.66, primaryMat, 0, baseH + mattH * 0.76, d * 0.16));
    // Cozy folded throw blanket at foot of bed
    g.add(box(w + 0.02, 0.07, d * 0.22, accentMat, 0, baseH + mattH + 0.04, d * 0.36));
    const pCount = w >= 1.35 ? 2 : 1;
    const pw = (w - 0.3) / pCount - 0.06;
    for (let i = 0; i < pCount; i++) {
      const px = -((w - 0.3) / 2) + pw / 2 + i * (pw + 0.06);
      g.add(box(pw, 0.15, 0.4, creamMat, px, baseH + mattH + 0.08, -d / 2 + 0.34));
    }
    if (mt === 'bed_canopy') {
      // 4 tall timber corner posts + top canopy frame + flowing corner drapes
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          g.add(box(0.065, h, 0.065, secondaryMat, sx * (w / 2 - 0.02), h / 2, sz * (d / 2 - 0.02)));
          g.add(box(0.16, h - 0.25, 0.16, creamMat, sx * (w / 2 - 0.08), h / 2 + 0.08, sz * (d / 2 - 0.08)));
        }
      }
      g.add(box(w, 0.06, 0.06, secondaryMat, 0, h - 0.03, -d / 2 + 0.02));
      g.add(box(w, 0.06, 0.06, secondaryMat, 0, h - 0.03, d / 2 - 0.02));
      g.add(box(0.06, 0.06, d, secondaryMat, -w / 2 + 0.02, h - 0.03, 0));
      g.add(box(0.06, 0.06, d, secondaryMat, w / 2 - 0.02, h - 0.03, 0));
    }
  } else if (mt === 'crib') {
    g.add(box(w, 0.08, d, primaryMat, 0, 0.28, 0));
    g.add(box(w - 0.08, 0.14, d - 0.08, secondaryMat, 0, 0.39, 0));
    g.add(box(w - 0.1, 0.05, d * 0.5, accentMat, 0, 0.48, d * 0.18));
    // Corner posts + side rails + slats
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        g.add(box(0.045, h, 0.045, primaryMat, sx * (w / 2 - 0.025), h / 2, sz * (d / 2 - 0.025)));
      }
      g.add(box(0.035, 0.04, d, primaryMat, sx * (w / 2 - 0.025), h - 0.03, 0));
      for (let i = -4; i <= 4; i++) {
        g.add(cyl(0.01, 0.01, h - 0.32, 6, primaryMat, sx * (w / 2 - 0.025), 0.3 + (h - 0.32) / 2, i * (d * 0.1)));
      }
    }
    g.add(box(w, h - 0.28, 0.04, primaryMat, 0, 0.28 + (h - 0.28) / 2, -d / 2 + 0.02));
    g.add(box(w, h - 0.28, 0.04, primaryMat, 0, 0.28 + (h - 0.28) / 2, d / 2 - 0.02));
  } else if (mt === 'dressing_table') {
    const topY = 0.76;
    g.add(box(w, 0.12, d, primaryMat, 0, topY - 0.06, 0));
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        g.add(cyl(0.022, 0.016, topY - 0.12, 8, primaryMat, sx * (w * 0.44), (topY - 0.12) / 2, sz * (d * 0.4)));
      }
    }
    // Round brass-framed mirror
    const mRim = cyl(0.28, 0.28, 0.035, 24, secondaryMat, 0, topY + 0.34, -d * 0.38);
    mRim.rotation.x = Math.PI / 2;
    const mGlass = cyl(0.25, 0.25, 0.04, 24, createMirrorMaterial(), 0, topY + 0.34, -d * 0.375);
    mGlass.rotation.x = Math.PI / 2;
    g.add(mRim, mGlass);
    // Cushioned stool tucked in front
    g.add(cyl(0.19, 0.18, 0.42, 16, accentMat, 0, 0.21, d * 0.32));
  } else if (mt === 'table' || mt === 'desk' || mt === 'coffee_table_cozy' || mt === 'dining_table_cozy') {
    const topT = 0.045;
    const legH = mt === 'desk' ? 0.74 : h - topT;
    const topY = legH + topT / 2;
    g.add(box(w, topT, d, primaryMat, 0, topY, 0));
    const inset = 0.065;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        g.add(box(0.052, legH, 0.052, secondaryMat, sx * (w / 2 - inset), legH / 2, sz * (d / 2 - inset)));
      }
    }
    if (mt === 'desk') {
      g.add(box(0.18, 0.015, 0.14, secondaryMat, 0, topY + 0.03, -d * 0.22));
      g.add(box(0.04, 0.16, 0.04, secondaryMat, 0, topY + 0.1, -d * 0.24));
      g.add(box(Math.min(0.68, w * 0.55), 0.38, 0.028, chromeMat, 0, topY + 0.31, -d * 0.24));
      g.add(box(0.36, 0.014, 0.12, chromeMat, 0, topY + 0.028, 0.08));
    } else if (mt === 'coffee_table_cozy') {
      addCozyTableProps(g, topY + topT / 2, accentMat, creamMat);
    } else if (mt === 'dining_table_cozy') {
      // Linen table runner + centerpiece vase with greenery
      g.add(box(w * 0.84, 0.008, d * 0.28, accentMat, 0, topY + topT / 2 + 0.004, 0));
      g.add(cyl(0.055, 0.07, 0.18, 12, creamMat, 0, topY + topT / 2 + 0.09, 0));
      g.add(sphere(0.12, leafBright, 0, topY + topT / 2 + 0.24, 0));
    }
  } else if (mt === 'table_round') {
    const topT = 0.04;
    g.add(cyl(w / 2, w / 2, topT, 28, primaryMat, 0, h - topT / 2, 0));
    g.add(cyl(0.045, 0.055, h - topT, 14, secondaryMat, 0, (h - topT) / 2, 0));
    g.add(cyl(w * 0.28, w * 0.3, 0.025, 20, secondaryMat, 0, 0.013, 0));
    addCozyTableProps(g, h, accentMat, creamMat);
  } else if (mt === 'chair' || mt === 'office_chair') {
    const seatY = 0.45;
    g.add(box(w * 0.88, 0.055, d * 0.86, secondaryMat, 0, seatY, 0));
    g.add(box(w * 0.86, h - seatY, 0.055, primaryMat, 0, seatY + (h - seatY) / 2, -d * 0.41));
    if (mt === 'office_chair') {
      g.add(cyl(0.03, 0.03, seatY, 10, secondaryMat, 0, seatY / 2, 0));
      g.add(cyl(w * 0.42, w * 0.42, 0.04, 5, secondaryMat, 0, 0.04, 0));
    } else {
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          g.add(box(0.035, seatY, 0.035, primaryMat, sx * (w * 0.38), seatY / 2, sz * (d * 0.36)));
        }
      }
    }
  } else if (mt === 'stool') {
    g.add(cyl(w / 2, w / 2, 0.06, 18, primaryMat, 0, h - 0.03, 0));
    g.add(cyl(0.025, 0.03, h - 0.06, 10, secondaryMat, 0, (h - 0.06) / 2, 0));
    g.add(cyl(w * 0.42, w * 0.44, 0.02, 16, secondaryMat, 0, 0.01, 0));
  } else if (mt === 'tv_unit') {
    const cabH = 0.46;
    g.add(box(w, cabH - 0.08, d, primaryMat, 0, cabH / 2 + 0.04, 0));
    g.add(box(w * 0.94, 0.08, d * 0.86, secondaryMat, 0, 0.04, 0));
    const tvW = Math.min(w * 0.78, 1.45);
    const tvH = Math.min(h - cabH - 0.14, 0.82);
    g.add(box(0.26, 0.02, 0.18, secondaryMat, 0, cabH + 0.01, 0));
    g.add(box(0.06, 0.12, 0.04, secondaryMat, 0, cabH + 0.07, 0));
    g.add(box(tvW, tvH, 0.035, chromeMat, 0, cabH + 0.12 + tvH / 2, 0));
    const tvMat = getCustomImageMaterial(item.customImage);
    if (tvMat) {
      const screen = new THREE.Mesh(new THREE.PlaneGeometry(tvW - 0.05, tvH - 0.05), tvMat);
      screen.position.set(0, cabH + 0.12 + tvH / 2, 0.02);
      g.add(screen);
    }
  } else if (mt === 'bookcase') {
    const sideT = 0.035;
    g.add(box(sideT, h, d, secondaryMat, -w / 2 + sideT / 2, h / 2, 0));
    g.add(box(sideT, h, d, secondaryMat, w / 2 - sideT / 2, h / 2, 0));
    const shelves = Math.max(3, Math.round(h / 0.38));
    const bookColors = [0xc96b52, 0x567b69, 0xd8a852, 0x8b525c, 0x736357];
    for (let i = 0; i <= shelves; i++) {
      const sy = 0.05 + ((h - 0.08) * i) / shelves;
      g.add(box(w, 0.028, d, primaryMat, 0, sy, 0));
      if (i < shelves) {
        const bMat = new THREE.MeshStandardMaterial({ color: bookColors[i % bookColors.length], roughness: 0.75 });
        g.add(box(w * 0.3, 0.22, d * 0.65, bMat, -w * 0.2 + (i % 2) * w * 0.34, sy + 0.125, 0));
      }
    }
  } else if (mt === 'cabinet' || mt === 'wardrobe' || mt === 'wall_cabinet') {
    const kick = mt === 'wall_cabinet' ? 0 : 0.07;
    g.add(box(w, h - kick, d - 0.02, primaryMat, 0, kick + (h - kick) / 2, -0.01));
    if (kick > 0) g.add(box(w - 0.04, kick, d - 0.06, secondaryMat, 0, kick / 2, 0));
    const doors = w >= 1.5 ? 4 : w >= 0.9 ? 2 : 1;
    const dw = (w - 0.02) / doors;
    for (let i = 0; i < doors; i++) {
      const dx = -w / 2 + 0.01 + dw / 2 + i * dw;
      g.add(box(dw - 0.014, h - kick - 0.03, 0.02, primaryMat, dx, kick + (h - kick) / 2, d / 2 - 0.01));
      g.add(box(0.015, Math.min(0.22, h * 0.25), 0.025, secondaryMat, dx + (i % 2 === 0 ? dw * 0.35 : -dw * 0.35), kick + (h - kick) * 0.52, d / 2 + 0.01));
    }
  } else if (mt === 'kitchen_base' || mt === 'kitchen_sink' || mt === 'kitchen_stove') {
    const topH = 0.04;
    const kick = 0.1;
    g.add(box(w - 0.01, h - topH - kick, d - 0.03, primaryMat, 0, kick + (h - topH - kick) / 2, -0.01));
    g.add(box(w - 0.02, kick, d - 0.08, chromeMat, 0, kick / 2, -0.02));
    g.add(box(w, topH, d, secondaryMat, 0, h - topH / 2, 0));
    if (mt === 'kitchen_sink') {
      g.add(box(w * 0.62, 0.015, d * 0.62, chromeMat, 0, h + 0.005, 0.02));
      g.add(cyl(0.014, 0.016, 0.24, 10, brassMat, 0, h + 0.12, -d * 0.34));
      g.add(box(0.025, 0.025, 0.14, brassMat, 0, h + 0.23, -d * 0.27));
    } else if (mt === 'kitchen_stove') {
      g.add(box(w * 0.78, 0.015, d * 0.74, chromeMat, 0, h + 0.008, 0));
      g.add(box(w * 0.78, h * 0.5, 0.02, chromeMat, 0, h * 0.45, d / 2 - 0.01));
    }
  } else if (mt === 'fridge') {
    g.add(box(w, h, d, primaryMat, 0, h / 2, 0));
    g.add(box(w + 0.005, 0.015, 0.015, secondaryMat, 0, h * 0.34, d / 2));
    g.add(box(0.025, 0.42, 0.035, brassMat, -w * 0.4, h * 0.62, d / 2 + 0.02));
    g.add(box(0.025, 0.26, 0.035, brassMat, -w * 0.4, h * 0.2, d / 2 + 0.02));
  } else if (mt === 'vanity') {
    const cabH = 0.82;
    g.add(box(w, 0.52, d, primaryMat, 0, cabH - 0.28, 0));
    g.add(box(w + 0.02, 0.05, d + 0.02, secondaryMat, 0, cabH, 0));
    g.add(cyl(0.012, 0.012, 0.14, 8, brassMat, 0, cabH + 0.07, -d * 0.3));
    g.add(box(w * 0.88, 0.82, 0.03, primaryMat, 0, 1.46, -d / 2 + 0.02));
    g.add(box(w * 0.82, 0.76, 0.035, createMirrorMaterial(), 0, 1.46, -d / 2 + 0.025));
  } else if (mt === 'toilet' || mt === 'bidet') {
    if (mt === 'toilet') g.add(box(w * 0.92, h * 0.56, d * 0.28, primaryMat, 0, h * 0.7, -d / 2 + d * 0.14));
    g.add(cyl(w * 0.44, w * 0.34, 0.4, 16, primaryMat, 0, 0.2, d * 0.12));
    g.add(cyl(w * 0.46, w * 0.46, 0.04, 16, creamMat, 0, 0.41, d * 0.12));
  } else if (mt === 'shower') {
    g.add(box(w, 0.06, d, creamMat, 0, 0.03, 0));
    const glass = new THREE.Mesh(new THREE.BoxGeometry(w * 0.65, h - 0.06, 0.015), createGlassMaterial());
    glass.position.set(-w * 0.17, h / 2 + 0.03, d / 2 - 0.02);
    g.add(glass);
    g.add(box(0.03, h, 0.03, secondaryMat, w * 0.15, h / 2, d / 2 - 0.02));
    g.add(cyl(0.11, 0.11, 0.02, 16, secondaryMat, 0, h - 0.12, -d * 0.2));
  } else if (mt === 'bathtub' || mt === 'bathtub_spa') {
    const rim = 0.08;
    g.add(box(w, 0.08, d, primaryMat, 0, 0.04, 0));
    g.add(box(w, h, rim, primaryMat, 0, h / 2, -d / 2 + rim / 2));
    g.add(box(w, h, rim, primaryMat, 0, h / 2, d / 2 - rim / 2));
    g.add(box(rim, h, d, primaryMat, -w / 2 + rim / 2, h / 2, 0));
    g.add(box(rim, h, d, primaryMat, w / 2 - rim / 2, h / 2, 0));
    g.add(cyl(0.018, 0.018, 0.18, 10, accentMat, -w / 2 + 0.12, h + 0.08, 0));
    if (mt === 'bathtub_spa') {
      // Wooden bath caddy tray + glowing candle + book
      g.add(box(0.24, 0.03, d + 0.06, secondaryMat, 0.06, h + 0.015, 0));
      g.add(cyl(0.03, 0.03, 0.09, 10, creamMat, 0.06, h + 0.07, -0.15));
      if (isLit) g.add(sphere(0.022, new THREE.MeshBasicMaterial({ color: 0xffc855 }), 0.06, h + 0.13, -0.15));
      g.add(box(0.16, 0.02, 0.2, accentMat, 0.06, h + 0.04, 0.12));
    }
  } else if (mt === 'bath_stool') {
    g.add(cyl(w * 0.45, w * 0.45, 0.045, 16, primaryMat, 0, h * 0.72, 0));
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI * 2) / 3;
      g.add(cyl(0.02, 0.016, h * 0.72, 8, primaryMat, Math.cos(a) * w * 0.3, h * 0.36, Math.sin(a) * w * 0.3));
    }
    // Folded soft towels on top
    g.add(box(w * 0.68, 0.07, d * 0.56, secondaryMat, 0, h * 0.79, 0));
    g.add(box(w * 0.62, 0.06, d * 0.52, accentMat, 0, h * 0.88, 0));
  } else if (mt === 'washer') {
    g.add(box(w, h, d, primaryMat, 0, h / 2, 0));
    cyl(w * 0.3, w * 0.3, 0.04, 20, secondaryMat, 0, h * 0.48, d / 2).rotation.x = Math.PI / 2;
    const drum = cyl(w * 0.3, w * 0.3, 0.04, 20, secondaryMat, 0, h * 0.48, d / 2);
    drum.rotation.x = Math.PI / 2;
    g.add(drum);
  } else if (mt === 'towel_warmer') {
    g.add(box(0.035, h, 0.035, primaryMat, -w / 2 + 0.03, h / 2, 0));
    g.add(box(0.035, h, 0.035, primaryMat, w / 2 - 0.03, h / 2, 0));
    for (let i = 1; i <= 8; i++) g.add(box(w - 0.04, 0.025, 0.03, primaryMat, 0, (h * i) / 9, 0));
  } else if (mt === 'mirror') {
    g.add(box(w, h, 0.04, primaryMat, 0, h / 2, 0));
    g.add(box(w - 0.06, h - 0.06, 0.045, createMirrorMaterial(), 0, h / 2, 0.005));
  } else if (mt === 'artwork') {
    g.add(box(w, h, d, primaryMat, 0, h / 2, 0));
    const artMat = getCustomImageMaterial(item.customImage);
    if (artMat) {
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.09, h - 0.09), artMat);
      pane.position.set(0, h / 2, d / 2 + 0.005);
      g.add(pane);
    } else {
      g.add(box(w - 0.09, h - 0.09, d + 0.004, creamMat, 0, h / 2, 0.003));
      g.add(box(w - 0.14, h * 0.34, d + 0.008, accentMat, 0, h * 0.32, 0.005));
      g.add(sphere(Math.min(w, h) * 0.14, secondaryMat, w * 0.16, h * 0.64, d * 0.4));
    }
  } else if (mt === 'tapestry') {
    g.add(cyl(0.016, 0.016, w + 0.12, 10, secondaryMat, 0, h - 0.03, 0)).rotation.z = Math.PI / 2;
    g.add(box(w * 0.88, h * 0.72, 0.025, primaryMat, 0, h * 0.56, 0));
    // Macramé diamond accent & bottom fringe
    const dia = box(w * 0.36, w * 0.36, 0.032, accentMat, 0, h * 0.58, 0.006);
    dia.rotation.z = Math.PI / 4;
    g.add(dia);
    for (let i = -3; i <= 3; i++) {
      g.add(cyl(0.012, 0.01, 0.18, 6, primaryMat, i * (w * 0.12), h * 0.12, 0));
    }
  } else if (mt === 'wall_shelf') {
    g.add(box(w, 0.04, d, primaryMat, 0, 0.02, 0));
    g.add(box(0.03, 0.14, d * 0.7, secondaryMat, -w * 0.38, -0.05, -0.02));
    g.add(box(0.03, 0.14, d * 0.7, secondaryMat, w * 0.38, -0.05, -0.02));
    // Mini books & trailing potted plant
    g.add(box(0.18, 0.2, d * 0.7, accentMat, -w * 0.24, 0.14, 0));
    g.add(cyl(0.07, 0.055, 0.12, 12, creamMat, w * 0.28, 0.1, 0));
    g.add(sphere(0.1, leafBright, w * 0.28, 0.18, 0.02));
    g.add(sphere(0.07, leafDark, w * 0.33, 0.06, 0.07));
    g.add(sphere(0.06, leafBright, w * 0.35, -0.06, 0.09));
  } else if (mt === 'curtain') {
    g.add(cyl(0.014, 0.014, w + 0.18, 10, secondaryMat, 0, h - 0.03, 0)).rotation.z = Math.PI / 2;
    g.add(box(w * 0.26, h - 0.04, d, primaryMat, -w * 0.38, h / 2, 0));
    g.add(box(w * 0.26, h - 0.04, d, primaryMat, w * 0.38, h / 2, 0));
  } else if (mt === 'plant') {
    const potH = h * 0.28;
    const potR = Math.min(w, d) * 0.34;
    g.add(cyl(potR, potR * 0.78, potH, 14, primaryMat, 0, potH / 2, 0));
    g.add(cyl(0.03, 0.04, h * 0.45, 8, getThreeMaterial('wood_walnut'), 0, potH + h * 0.22, 0));
    const r = Math.min(w, d) * 0.38;
    const blobs = [
      [0, h * 0.74, 0, r],
      [r * 0.55, h * 0.62, r * 0.35, r * 0.7],
      [-r * 0.52, h * 0.65, -r * 0.3, r * 0.72],
      [r * 0.2, h * 0.86, -r * 0.25, r * 0.62]
    ];
    blobs.forEach(([bx, by, bz, br], idx) => {
      const sp = new THREE.Mesh(new THREE.DodecahedronGeometry(br, 1), idx % 2 === 0 ? leafDark : leafBright);
      sp.position.set(bx, by, bz);
      sp.castShadow = true;
      g.add(sp);
    });
  } else if (mt === 'hanging_plant') {
    g.add(cyl(0.008, 0.008, h * 0.48, 6, primaryMat, 0, h * 0.76, 0));
    g.add(cyl(w * 0.34, w * 0.24, 0.18, 14, primaryMat, 0, h * 0.46, 0));
    g.add(sphere(w * 0.32, leafBright, 0, h * 0.56, 0));
    g.add(sphere(w * 0.22, leafDark, w * 0.2, h * 0.32, 0.06));
    g.add(sphere(w * 0.18, leafBright, -w * 0.2, h * 0.24, -0.04));
    g.add(sphere(w * 0.15, leafDark, 0.05, h * 0.12, 0.12));
  } else if (mt === 'planter') {
    g.add(box(w, h * 0.46, d, primaryMat, 0, h * 0.23, 0));
    g.add(box(w - 0.06, h * 0.56, d - 0.06, leafDark, 0, h * 0.72, 0));
  } else if (mt === 'bistro_set') {
    // Round balcony café table + 2 cozy café chairs
    g.add(cyl(0.34, 0.34, 0.035, 22, secondaryMat, 0, h - 0.02, 0));
    g.add(cyl(0.025, 0.03, h - 0.04, 10, primaryMat, 0, (h - 0.04) / 2, 0));
    g.add(cyl(0.2, 0.22, 0.02, 16, primaryMat, 0, 0.01, 0));
    for (const sx of [-1, 1]) {
      const cx = sx * (w * 0.34);
      g.add(cyl(0.18, 0.18, 0.04, 14, accentMat, cx, 0.45, 0));
      g.add(box(0.04, 0.42, 0.34, primaryMat, cx + sx * 0.17, 0.66, 0));
      g.add(cyl(0.015, 0.015, 0.45, 6, primaryMat, cx - 0.1, 0.225, -0.1));
      g.add(cyl(0.015, 0.015, 0.45, 6, primaryMat, cx + 0.1, 0.225, 0.1));
    }
  } else if (mt === 'garden_swing') {
    // Wooden A-frame porch swing with cozy bench
    for (const sx of [-1, 1]) {
      const p1 = box(0.07, h, 0.07, primaryMat, sx * (w / 2 - 0.06), h / 2, -d * 0.26);
      p1.rotation.x = 0.22;
      const p2 = box(0.07, h, 0.07, primaryMat, sx * (w / 2 - 0.06), h / 2, d * 0.26);
      p2.rotation.x = -0.22;
      g.add(p1, p2);
    }
    g.add(box(w + 0.1, 0.09, 0.09, primaryMat, 0, h - 0.06, 0));
    // Chains + cushioned swing seat
    for (const sx of [-1, 1]) g.add(cyl(0.008, 0.008, h * 0.62, 6, chromeMat, sx * (w * 0.36), h * 0.64, 0));
    g.add(box(w * 0.72, 0.12, 0.56, secondaryMat, 0, 0.48, 0));
    g.add(box(w * 0.72, 0.46, 0.1, secondaryMat, 0, 0.74, -0.24));
    g.add(box(0.32, 0.28, 0.12, accentMat, -w * 0.22, 0.66, -0.1));
    g.add(box(0.32, 0.28, 0.12, accentMat, w * 0.22, 0.66, -0.1));
  } else if (mt === 'fire_pit') {
    g.add(cyl(w * 0.5, w * 0.52, h * 0.72, 18, primaryMat, 0, h * 0.36, 0));
    g.add(cyl(w * 0.36, w * 0.36, h * 0.74, 16, chromeMat, 0, h * 0.37, 0));
    // Crossed logs + warm campfire flame
    const l1 = cyl(0.05, 0.05, w * 0.5, 8, secondaryMat, 0, h * 0.72, 0);
    l1.rotation.set(0.2, 0.4, Math.PI / 2);
    const l2 = cyl(0.05, 0.05, w * 0.5, 8, secondaryMat, 0, h * 0.74, 0);
    l2.rotation.set(-0.2, -0.5, Math.PI / 2);
    g.add(l1, l2);
    if (isLit) {
      g.add(new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.34, 7), new THREE.MeshBasicMaterial({ color: 0xff8d2c }))).position.set(0, h * 0.96, 0);
      g.add(new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.22, 6), new THREE.MeshBasicMaterial({ color: 0xffe078 }))).position.set(0, h * 0.94, 0);
      const pl = new THREE.PointLight(0xff9c3e, 2.2, 10, 1.5);
      pl.position.set(0, h + 0.35, 0);
      g.add(pl);
    }
  } else if (mt === 'pergola') {
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        g.add(box(0.12, h, 0.12, primaryMat, sx * (w / 2 - 0.08), h / 2, sz * (d / 2 - 0.08)));
      }
      g.add(box(0.12, 0.16, d + 0.25, primaryMat, sx * (w / 2 - 0.08), h - 0.08, 0));
    }
    const slats = 7;
    for (let i = 0; i < slats; i++) {
      const sz = -d / 2 + (d * i) / (slats - 1);
      g.add(box(w + 0.25, 0.1, 0.07, primaryMat, 0, h + 0.04, sz));
    }
    // Climbing ivy accents
    g.add(sphere(0.32, leafBright, -w / 2 + 0.12, h + 0.1, -d / 2 + 0.2));
    g.add(sphere(0.28, leafDark, w / 2 - 0.12, h + 0.1, d / 2 - 0.2));
  } else if (mt === 'lounger') {
    g.add(box(w, 0.14, d, secondaryMat, 0, 0.24, 0));
    g.add(box(w - 0.04, 0.08, d * 0.66, primaryMat, 0, 0.35, d * 0.16));
    const back = box(w - 0.04, 0.08, d * 0.34, primaryMat, 0, 0.48, -d * 0.3);
    back.rotation.x = 0.55;
    g.add(back);
  } else if (mt === 'stair') {
    const steps = 14;
    const stepH = h / steps;
    const stepD = d / steps;
    for (let i = 0; i < steps; i++) {
      g.add(box(w - 0.04, 0.045, stepD + 0.02, primaryMat, 0, (i + 1) * stepH, d / 2 - (i + 0.5) * stepD));
    }
    const railLen = Math.hypot(d, h);
    const slope = Math.atan2(h, d);
    for (const sx of [-w / 2 + 0.03, w / 2 - 0.03]) {
      const rail = box(0.04, 0.06, railLen, secondaryMat, sx, h / 2 + 0.45, 0);
      rail.rotation.x = slope;
      g.add(rail);
    }
  } else if (mt === 'rug') {
    const m = box(w, 0.018, d, primaryMat, 0, 0.009, 0);
    m.castShadow = false;
    g.add(m);
  } else if (mt === 'rug_round') {
    const m = cyl(w / 2, w / 2, 0.018, 32, primaryMat, 0, 0.009, 0);
    m.castShadow = false;
    g.add(m);
  } else if (mt === 'bench') {
    g.add(box(w, 0.12, d, primaryMat, 0, h - 0.06, 0));
    g.add(box(0.05, h - 0.12, d - 0.06, secondaryMat, -w / 2 + 0.08, (h - 0.12) / 2, 0));
    g.add(box(0.05, h - 0.12, d - 0.06, secondaryMat, w / 2 - 0.08, (h - 0.12) / 2, 0));
  } else if (mt === 'coat_rack') {
    g.add(cyl(0.18, 0.2, 0.03, 14, secondaryMat, 0, 0.015, 0));
    g.add(cyl(0.025, 0.03, h, 10, primaryMat, 0, h / 2, 0));
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      const hook = box(0.02, 0.16, 0.02, secondaryMat, Math.cos(a) * 0.08, h - 0.14, Math.sin(a) * 0.08);
      hook.rotation.z = -Math.cos(a) * 0.6;
      hook.rotation.x = Math.sin(a) * 0.6;
      g.add(hook);
    }
  } else if (mt === 'paper_lantern' || mt === 'fairy_lights' || mt === 'candles' || mt === 'lantern' || mt.startsWith('lamp_')) {
    const bulbMat = new THREE.MeshStandardMaterial({
      color: isLit ? 0xfff0c6 : 0xded9cf,
      emissive: isLit ? 0xffbf58 : 0x000000,
      emissiveIntensity: isLit ? 1.65 : 0,
      roughness: 0.45
    });

    if (mt === 'paper_lantern') {
      g.add(cyl(0.006, 0.006, h * 0.45, 6, secondaryMat, 0, h * 0.78, 0));
      const orb = sphere(w * 0.46, bulbMat, 0, h * 0.34, 0);
      orb.scale.set(1, 0.85, 1);
      g.add(orb);
      if (isLit) {
        const pl = new THREE.PointLight(0xffd796, 1.7, 8.5, 1.5);
        pl.position.set(0, h * 0.28, 0);
        g.add(pl);
      }
    } else if (mt === 'fairy_lights') {
      const bulbs = 9;
      for (let i = 0; i < bulbs; i++) {
        const t = i / (bulbs - 1);
        const bx = -w / 2 + t * w;
        const sag = Math.sin(t * Math.PI) * h * 0.65;
        const by = h - sag;
        g.add(sphere(0.028, bulbMat, bx, by, 0.02));
      }
      if (isLit) {
        const pl = new THREE.PointLight(0xffcb74, 1.15, 5.5, 1.7);
        pl.position.set(0, h * 0.45, 0.25);
        g.add(pl);
      }
    } else if (mt === 'candles') {
      g.add(cyl(w * 0.48, w * 0.48, 0.025, 18, secondaryMat, 0, 0.012, 0));
      const pillars = [
        [-0.06, 0.18, -0.02],
        [0.06, 0.14, 0.04],
        [0.01, 0.1, -0.07]
      ];
      for (const [cx, ch, cz] of pillars) {
        g.add(cyl(0.032, 0.034, ch, 12, primaryMat, cx, 0.025 + ch / 2, cz));
        if (isLit) {
          g.add(sphere(0.018, new THREE.MeshBasicMaterial({ color: 0xffd166 }), cx, 0.038 + ch, cz));
        }
      }
      if (isLit) {
        const pl = new THREE.PointLight(0xffb858, 1.1, 4.5, 1.7);
        pl.position.set(0, 0.28, 0);
        g.add(pl);
      }
    } else if (mt === 'lantern') {
      g.add(cyl(w * 0.34, w * 0.42, h * 0.84, 12, primaryMat, 0, h * 0.42, 0));
      g.add(cyl(w * 0.16, w * 0.16, h * 0.48, 12, bulbMat, 0, h * 0.42, 0));
      if (isLit) {
        const pl = new THREE.PointLight(0xffc970, 1.4, 6.5, 1.6);
        pl.position.set(0, h * 0.55, 0);
        g.add(pl);
      }
    } else if (mt === 'lamp_pendant') {
      g.add(cyl(0.008, 0.008, h * 0.72, 8, primaryMat, 0, h * 0.64, 0));
      g.add(cyl(w * 0.2, w * 0.5, h * 0.28, 18, primaryMat, 0, h * 0.18, 0));
      g.add(sphere(0.07, bulbMat, 0, h * 0.12, 0));
      if (isLit) {
        const pl = new THREE.PointLight(0xffd89c, 1.55, 8, 1.6);
        pl.position.set(0, 0.05, 0);
        g.add(pl);
      }
    } else if (mt === 'lamp_ceiling') {
      g.add(cyl(w / 2, w / 2, h, 20, bulbMat, 0, h / 2, 0));
      if (isLit) {
        const pl = new THREE.PointLight(0xffe0ad, 1.4, 7.5, 1.6);
        pl.position.set(0, -0.05, 0);
        g.add(pl);
      }
    } else if (mt === 'lamp_floor' || mt === 'lamp_table') {
      g.add(cyl(w * 0.34, w * 0.36, 0.03, 16, primaryMat, 0, 0.015, 0));
      g.add(cyl(0.015, 0.02, h * 0.75, 10, primaryMat, 0, h * 0.38, 0));
      g.add(cyl(w * 0.36, w * 0.48, h * 0.24, 18, bulbMat, 0, h * 0.84, 0));
      if (isLit) {
        const pl = new THREE.PointLight(0xffd696, 1.4, 7, 1.6);
        pl.position.set(0, h * 0.78, 0);
        g.add(pl);
      }
    } else {
      g.add(box(w * 0.5, h * 0.6, d * 0.5, primaryMat, 0, h / 2, 0));
      g.add(sphere(w * 0.34, bulbMat, 0, h * 0.6, d * 0.25));
      if (isLit) {
        const pl = new THREE.PointLight(0xffd696, 1.1, 5.5, 1.6);
        pl.position.set(0, h * 0.6, d * 0.4);
        g.add(pl);
      }
    }
  } else if (mt === 'pet_bowl' || mt === 'pet_bowl_water') {
    g.add(cyl(w * 0.48, w * 0.52, h, 18, primaryMat, 0, h / 2, 0));
    const fillMat = mt === 'pet_bowl_water'
      ? new THREE.MeshStandardMaterial({ color: 0x6ec6e0, roughness: 0.12, metalness: 0.15 })
      : new THREE.MeshStandardMaterial({ color: 0x7d4c2b, roughness: 0.9 });
    g.add(cyl(w * 0.39, w * 0.39, 0.02, 16, fillMat, 0, h - 0.015, 0));
  } else if (mt === 'fence') {
    g.add(box(w, 0.06, 0.04, primaryMat, 0, h * 0.25, 0));
    g.add(box(w, 0.06, 0.04, primaryMat, 0, h * 0.72, 0));
    const pickets = Math.max(4, Math.floor(w / 0.18));
    for (let i = 0; i < pickets; i++) {
      const px = -w / 2 + 0.09 + (i * (w - 0.18)) / Math.max(1, pickets - 1);
      g.add(box(0.09, h, 0.03, i % 2 === 0 ? primaryMat : secondaryMat, px, h / 2, 0.02));
    }
  } else if (mt === 'stone_path') {
    const stones = 5;
    for (let i = 0; i < stones; i++) {
      const sx = -w / 2 + 0.24 + (i * (w - 0.48)) / (stones - 1);
      const sz = (i % 2 === 0 ? -1 : 1) * d * 0.14;
      const st = cyl(0.22, 0.24, 0.04, 10, primaryMat, sx, 0.015, sz);
      st.castShadow = false;
      g.add(st);
    }
  } else if (mt === 'flowerbed') {
    g.add(box(w, h * 0.45, d, primaryMat, 0, h * 0.225, 0));
    const soil = box(w - 0.08, 0.05, d - 0.08, getThreeMaterial('wood_walnut'), 0, h * 0.45, 0);
    g.add(soil);
    const flowerCols = [0xe88a96, 0xf2c95c, 0xd47ca8, 0xf5efe6, 0xe07b5a];
    for (let i = 0; i < 8; i++) {
      const fx = -w * 0.38 + (i * w * 0.76) / 7;
      const fz = ((i % 2) - 0.5) * d * 0.36;
      g.add(sphere(0.14, leafBright, fx, h * 0.62, fz));
      g.add(sphere(0.065, new THREE.MeshStandardMaterial({ color: flowerCols[i % flowerCols.length], roughness: 0.6 }), fx, h * 0.78, fz));
    }
  } else if (mt === 'string_poles') {
    for (const sx of [-1, 1]) {
      g.add(cyl(0.035, 0.045, h, 8, primaryMat, sx * (w / 2 - 0.06), h / 2, 0));
      g.add(cyl(0.14, 0.16, 0.04, 12, primaryMat, sx * (w / 2 - 0.06), 0.02, 0));
    }
    const bulbMat = new THREE.MeshStandardMaterial({
      color: isLit ? 0xfff0c6 : 0xd8d2c6,
      emissive: isLit ? 0xffbf58 : 0x000000,
      emissiveIntensity: isLit ? 1.8 : 0
    });
    for (let i = 0; i < 9; i++) {
      const t = i / 8;
      const bx = -w / 2 + 0.08 + t * (w - 0.16);
      const by = h - 0.08 - Math.sin(t * Math.PI) * 0.42;
      g.add(sphere(0.042, bulbMat, bx, by, 0));
    }
    if (isLit) {
      const pl = new THREE.PointLight(0xffcf78, 1.5, 8.5, 1.6);
      pl.position.set(0, h - 0.4, 0);
      g.add(pl);
    }
  } else if (mt === 'tree_season') {
    g.add(cyl(0.11, 0.17, h * 0.48, 10, primaryMat, 0, h * 0.24, 0));
    const crownR = Math.min(w, d) * 0.44;
    g.add(sphere(crownR, secondaryMat, 0, h * 0.64, 0));
    g.add(sphere(crownR * 0.72, secondaryMat, crownR * 0.45, h * 0.56, crownR * 0.25));
    g.add(sphere(crownR * 0.68, secondaryMat, -crownR * 0.42, h * 0.72, -crownR * 0.22));
  } else if (mt === 'pumpkins') {
    const p1 = sphere(0.15, primaryMat, -0.1, 0.13, 0); p1.scale.y = 0.78;
    const p2 = sphere(0.11, secondaryMat, 0.13, 0.095, 0.07); p2.scale.y = 0.8;
    const p3 = sphere(0.09, primaryMat, 0.04, 0.08, -0.12); p3.scale.y = 0.82;
    g.add(p1, p2, p3);
    g.add(cyl(0.015, 0.02, 0.07, 6, accentMat, -0.1, 0.24, 0));
  } else if (mt === 'tea_set') {
    g.add(box(w, 0.025, d, primaryMat, 0, 0.012, 0));
    g.add(sphere(0.075, secondaryMat, -0.09, 0.08, 0));
    g.add(cyl(0.032, 0.028, 0.06, 10, secondaryMat, 0.08, 0.055, -0.04));
    g.add(cyl(0.032, 0.028, 0.06, 10, secondaryMat, 0.12, 0.055, 0.06));
    g.add(cyl(0.06, 0.06, 0.02, 12, accentMat, 0.02, 0.03, 0.07));
  } else if (mt === 'teddy_bear') {
    g.add(sphere(0.12, primaryMat, 0, 0.13, 0));
    g.add(sphere(0.095, primaryMat, 0, 0.30, 0));
    g.add(sphere(0.038, primaryMat, -0.075, 0.37, 0));
    g.add(sphere(0.038, primaryMat, 0.075, 0.37, 0));
    g.add(sphere(0.036, secondaryMat, 0, 0.28, 0.075));
    g.add(box(0.09, 0.04, 0.06, accentMat, 0, 0.21, 0.06));
  } else if (mt === 'wall_clock') {
    const rim = cyl(w / 2, w / 2, d, 28, primaryMat, 0, w / 2, 0);
    rim.rotation.x = Math.PI / 2;
    const face = cyl(w * 0.44, w * 0.44, d + 0.008, 28, secondaryMat, 0, w / 2, 0);
    face.rotation.x = Math.PI / 2;
    g.add(rim, face);
    // Live local time clock hands!
    const now = new Date();
    const hrAng = -((now.getHours() % 12) + now.getMinutes() / 60) * (Math.PI / 6);
    const minAng = -now.getMinutes() * (Math.PI / 30);
    const hrHand = box(0.018, w * 0.24, 0.01, accentMat, Math.sin(-hrAng) * w * 0.09, w / 2 + Math.cos(-hrAng) * w * 0.09, d / 2 + 0.012);
    hrHand.rotation.z = hrAng;
    const minHand = box(0.012, w * 0.34, 0.01, chromeMat, Math.sin(-minAng) * w * 0.13, w / 2 + Math.cos(-minAng) * w * 0.13, d / 2 + 0.016);
    minHand.rotation.z = minAng;
    g.add(hrHand, minHand);
  } else if (mt === 'spice_rack') {
    g.add(box(w, 0.03, d, primaryMat, 0, 0.04, 0));
    g.add(box(w, 0.03, d, primaryMat, 0, h * 0.56, 0));
    for (let i = 0; i < 5; i++) {
      const jx = -w * 0.38 + (i * w * 0.76) / 4;
      g.add(cyl(0.032, 0.032, 0.095, 10, i % 2 === 0 ? secondaryMat : accentMat, jx, 0.1, 0));
      g.add(cyl(0.032, 0.032, 0.095, 10, i % 2 === 0 ? accentMat : creamMat, jx, h * 0.56 + 0.06, 0));
    }
  } else {
    g.add(box(w, h, d, primaryMat, 0, h / 2, 0));
  }

  // Warm honey selection ring on floor
  if (selected) {
    const selRing = new THREE.Mesh(
      new THREE.RingGeometry(Math.hypot(w, d) * 0.5, Math.hypot(w, d) * 0.54, 32),
      new THREE.MeshBasicMaterial({ color: 0xf0b265, side: THREE.DoubleSide })
    );
    selRing.rotation.x = -Math.PI / 2;
    selRing.position.y = 0.025;
    root.add(selRing);
  }

  root.traverse((obj) => {
    if (obj.isMesh) {
      obj.userData.selectType = 'item';
      obj.userData.itemId = item.id;
    }
  });
  return root;
}
