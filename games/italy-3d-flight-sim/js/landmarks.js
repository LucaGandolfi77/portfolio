/* Italy 3D Flight Sim — real Italian landmarks as procedural 3D models */

import * as THREE from '../../_vendor/three.module.js';
import { WORLD } from './config.js';
import { geoToWorld, terrainHeight } from './geo.js';

const SCALE = 0.15;

/* Small monuments are drawn a little larger than life so they can be found from the air. */
export const landmarkHeight = lm => Math.max(6, Math.min(30, lm.height * SCALE));
let data = null;

export function initLandmarks(json) { data = json; }
export function landmarksData() { return data; }

function label(text) {
  const canvas = document.createElement('canvas');
  canvas.width = 320; canvas.height = 64;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = 'rgba(8,30,24,0.78)';
  ctx.fillRect(0, 0, 320, 64);
  ctx.font = '700 26px ui-monospace, monospace';
  ctx.fillStyle = '#ffd86b';
  ctx.textAlign = 'center';
  ctx.fillText(text.toUpperCase(), 160, 42);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(canvas), transparent: true, depthTest: false, sizeAttenuation: false }));
  sprite.scale.set(0.2, 0.04, 1);
  return sprite;
}

const stoneMat = new THREE.MeshStandardMaterial({ color: '#cbb89a', roughness: 0.9 });
const roofMat = new THREE.MeshStandardMaterial({ color: '#b5583c', roughness: 0.85 });
const greyMat = new THREE.MeshStandardMaterial({ color: '#9a9690', roughness: 0.95 });
const at = (mesh, x, y, z) => { mesh.position.set(x, y, z); return mesh; };
const box = (w, hh, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, hh, d), m);
const cyl = (r1, r2, hh, m, seg = 12) => new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, hh, seg), m);
const cone = (r, hh, m, seg = 10) => new THREE.Mesh(new THREE.ConeGeometry(r, hh, seg), m);

/* The landmark kinds added with the larger map; null for the original ones. */
function special(kind, h, mat, light, rise) {
  const parts = [];
  if (kind === 'tower') {
    parts.push(at(box(h * 0.16, h * 1.6, h * 0.16, mat), 0, h * 0.8, 0));
    parts.push(at(box(h * 0.12, h * 1.05, h * 0.12, mat), h * 0.3, h * 0.52, 0.1 * h));
    parts.push(at(box(h * 0.24, h * 0.08, h * 0.24, light), 0, h * 1.6, 0));
  } else if (kind === 'mole') {
    parts.push(at(box(h * 0.55, h * 0.45, h * 0.55, light), 0, h * 0.225, 0));
    parts.push(at(cone(h * 0.42, h * 0.55, greyMat, 4), 0, h * 0.72, 0));
    parts[1].rotation.y = Math.PI / 4;
    parts.push(at(cyl(h * 0.09, h * 0.12, h * 0.22, light, 8), 0, h * 1.1, 0));
    parts.push(at(cone(h * 0.07, h * 0.75, greyMat, 8), 0, h * 1.58, 0));
  } else if (kind === 'lighthouse') {
    parts.push(at(box(h * 0.5, h * 0.12, h * 0.5, stoneMat), 0, h * 0.06, 0));
    parts.push(at(box(h * 0.22, h * 0.55, h * 0.22, light), 0, h * 0.38, 0));
    parts.push(at(box(h * 0.18, h * 0.5, h * 0.18, light), 0, h * 0.9, 0));
    const lamp = at(cyl(h * 0.11, h * 0.11, h * 0.16, new THREE.MeshBasicMaterial({ color: '#fff1a8' }), 10), 0, h * 1.23, 0);
    lamp.name = 'beacon';
    parts.push(lamp, at(cone(h * 0.13, h * 0.12, roofMat, 10), 0, h * 1.37, 0));
  } else if (kind === 'village') {
    const colours = ['#f6c85f', '#ef8a62', '#e66f6f', '#a5d6a7', '#f4a6c6', '#9fc5e8', '#ffe08a'];
    for (let i = 0; i < 22; i++) {
      const row = Math.floor(i / 6), col = i % 6;
      const house = box(h * 0.16, h * (0.25 + (i * 37 % 7) * 0.04), h * 0.18,
        new THREE.MeshStandardMaterial({ color: colours[i % colours.length], roughness: 0.8 }));
      house.position.set((col - 2.5) * h * 0.17 + (row % 2) * h * 0.06, house.geometry.parameters.height / 2 + row * h * 0.16, -row * h * 0.17);
      parts.push(house);
    }
  } else if (kind === 'castle') {
    parts.push(at(box(h * 1.3, h * 0.35, h * 1.3, stoneMat), 0, h * 0.175, 0));
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      parts.push(at(cyl(h * 0.16, h * 0.18, h * 0.55, stoneMat, 10), x * h * 0.65, h * 0.275, z * h * 0.65));
    }
    parts.push(at(box(h * 0.3, h * 0.9, h * 0.3, mat), 0, h * 0.45, -h * 0.65));
    parts.push(at(box(h * 0.36, h * 0.06, h * 0.36, light), 0, h * 0.92, -h * 0.65));
  } else if (kind === 'octagon') {
    parts.push(at(cyl(h * 0.6, h * 0.6, h * 0.6, stoneMat, 8), 0, h * 0.3, 0));
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2 + Math.PI / 8;
      parts.push(at(cyl(h * 0.12, h * 0.12, h * 0.72, stoneMat, 8), Math.cos(a) * h * 0.6, h * 0.36, Math.sin(a) * h * 0.6));
    }
    parts.push(at(cone(h * 0.5, h * 0.25, roofMat, 8), 0, h * 0.72, 0));
  } else if (kind === 'palace') {
    parts.push(at(box(h * 2.4, h * 0.5, h * 1.6, light), 0, h * 0.25, 0));
    parts.push(at(box(h * 2.5, h * 0.06, h * 1.7, roofMat), 0, h * 0.53, 0));
    parts.push(at(box(h * 0.5, h * 0.75, h * 0.5, mat), 0, h * 0.375, h * 0.6));
    for (const x of [-1, 1]) parts.push(at(box(h * 0.12, h * 0.95, h * 0.12, mat), x * h * 0.35, h * 0.475, -h * 0.82));
  } else if (kind === 'mausoleum') {
    parts.push(at(box(h * 1.3, h * 0.25, h * 1.3, stoneMat), 0, h * 0.125, 0));
    parts.push(at(cyl(h * 0.5, h * 0.52, h * 0.55, stoneMat, 20), 0, h * 0.5, 0));
    parts.push(at(box(h * 0.45, h * 0.35, h * 0.35, roofMat), 0, h * 0.95, 0));
    parts.push(at(cone(h * 0.04, h * 0.3, mat, 6), 0, h * 1.27, 0));
  } else if (kind === 'ruins') {
    for (let i = 0; i < 26; i++) {
      const wall = box(h * (i % 2 ? 0.45 : 0.06), h * 0.12 * (1 + (i * 13 % 5) * 0.25), h * (i % 2 ? 0.06 : 0.45), stoneMat);
      wall.position.set(((i * 7) % 9 - 4) * h * 0.26, wall.geometry.parameters.height / 2, ((i * 5) % 7 - 3) * h * 0.26);
      parts.push(wall);
    }
    for (let i = 0; i < 6; i++) parts.push(at(cyl(h * 0.04, h * 0.04, h * 0.4, light, 6), (i - 2.5) * h * 0.14, h * 0.2, h * 1.0));
  } else if (kind === 'temple') {
    parts.push(at(box(h * 1.1, h * 0.12, h * 2.0, stoneMat), 0, h * 0.06, 0));
    for (const x of [-1, 1]) {
      for (let i = 0; i < 7; i++) parts.push(at(cyl(h * 0.06, h * 0.07, h * 0.55, stoneMat, 8), x * h * 0.46, h * 0.395, (i - 3) * h * 0.3));
    }
    for (const z of [-1, 1]) for (let i = 1; i < 3; i++) parts.push(at(cyl(h * 0.06, h * 0.07, h * 0.55, stoneMat, 8), (i - 1.5) * h * 0.3, h * 0.395, z * h * 0.9));
    parts.push(at(box(h * 1.06, h * 0.1, h * 1.96, stoneMat), 0, h * 0.72, 0));
    const roof = at(cyl(h * 0.32, h * 0.32, h * 1.96, stoneMat, 3), 0, h * 0.82, 0);
    roof.rotation.x = Math.PI / 2; roof.rotation.y = 0; roof.scale.set(1.7, 1, 0.45);
    parts.push(roof);
  } else if (kind === 'stacks') {
    for (const [x, z, r, hh] of [[-1.1, 0, 0.35, 1.0], [0, 0.3, 0.3, 0.8], [1.0, -0.2, 0.32, 0.65]]) {
      const rock = at(cone(h * r, h * hh, greyMat, 7), x * h, h * hh / 2 - 0.5, z * h);
      rock.material = new THREE.MeshStandardMaterial({ color: '#9b8f7d', roughness: 1, flatShading: true });
      parts.push(rock);
    }
  } else if (kind === 'trulli') {
    for (let i = 0; i < 12; i++) {
      const x = ((i % 4) - 1.5) * h * 0.6, z = (Math.floor(i / 4) - 1) * h * 0.6;
      parts.push(at(cyl(h * 0.24, h * 0.24, h * 0.3, light, 10), x, h * 0.15, z));
      parts.push(at(cone(h * 0.25, h * 0.45, greyMat, 10), x, h * 0.525, z));
    }
  } else if (kind === 'sassi') {
    for (let i = 0; i < 30; i++) {
      const step = Math.floor(i / 6);
      const house = box(h * 0.2, h * 0.18, h * 0.2, i % 3 ? stoneMat : light);
      house.position.set(((i % 6) - 2.5) * h * 0.22, h * 0.09 + step * h * 0.14, -step * h * 0.2);
      parts.push(house);
    }
  } else if (kind === 'theatre') {
    for (let row = 0; row < 6; row++) {
      const tier = new THREE.Mesh(new THREE.CylinderGeometry(h * (0.4 + row * 0.12), h * (0.4 + row * 0.12), h * 0.08, 24, 1, false, -Math.PI / 2, Math.PI), stoneMat);
      tier.position.y = h * 0.04 + row * h * 0.08;
      parts.push(tier);
    }
    parts.push(at(box(h * 1.6, h * 0.35, h * 0.12, light), 0, h * 0.175, h * 0.1));
  } else if (kind === 'nuraghe') {
    parts.push(at(cyl(h * 0.42, h * 0.6, h * 0.9, stoneMat, 14), 0, h * 0.45, 0));
    for (let i = 0; i < 4; i++) {
      const a = i / 4 * Math.PI * 2;
      parts.push(at(cyl(h * 0.22, h * 0.28, h * 0.5, stoneMat, 10), Math.cos(a) * h * 0.75, h * 0.25, Math.sin(a) * h * 0.75));
    }
  } else if (kind === 'basilica') {
    parts.push(at(box(h * 0.7, h * 0.55, h * 1.5, light), 0, h * 0.275, 0));
    const roof = at(cyl(h * 0.22, h * 0.22, h * 1.5, roofMat, 3), 0, h * 0.62, 0);
    roof.rotation.x = Math.PI / 2; roof.scale.set(1.8, 1, 0.5);
    parts.push(roof);
    parts.push(at(box(h * 0.2, h * 1.05, h * 0.2, light), h * 0.45, h * 0.525, -h * 0.55));
    parts.push(at(cone(h * 0.15, h * 0.25, roofMat, 4), h * 0.45, h * 1.17, -h * 0.55));
    parts.push(at(cyl(h * 0.28, h * 0.3, h * 0.25, light, 12), 0, h * 0.72, h * 0.35));
    const dome = at(new THREE.Mesh(new THREE.SphereGeometry(h * 0.28, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat), 0, h * 0.84, h * 0.35);
    parts.push(dome);
  } else if (kind === 'peak') {
    /* The relief is smoothed, so the summit rises from the ground to its real (scaled) height. */
    const rock = at(cone(10 + rise * 1.2, rise, new THREE.MeshStandardMaterial({ color: '#8d8479', roughness: 1, flatShading: true }), 7), 0, rise / 2 - 1, 0);
    const snow = at(cone((10 + rise * 1.2) * 0.38, rise * 0.38, new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.7, flatShading: true }), 7), 0, rise * 0.81 - 0.9, 0);
    parts.push(rock, snow);
    parts.push(at(box(0.5, 6, 0.5, greyMat), 0, rise + 2, 0), at(box(3, 0.5, 0.5, greyMat), 0, rise + 3.5, 0));
  } else {
    return null;
  }
  return parts;
}

function modelFor(kind, height, color, rise) {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.8 });
  const light = new THREE.MeshStandardMaterial({ color: '#f5efe2', roughness: 0.85 });
  const h = Math.max(6, Math.min(30, height * SCALE));
  const extra = special(kind, h, mat, light, rise);
  if (extra) { g.add(...extra); return g; }
  if (kind === 'volcano') {
    /* A truncated cone from the ground up to the summit, with a glowing crater. */
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(7, 16 + rise * 1.8, rise, 24, 1, true),
      new THREE.MeshStandardMaterial({ color: '#7a665a', roughness: 1, flatShading: true }));
    cone.position.y = rise / 2; g.add(cone);
    const crater = new THREE.Mesh(new THREE.CircleGeometry(7, 24), new THREE.MeshBasicMaterial({ color: '#ff7b42' }));
    crater.rotation.x = -Math.PI / 2;
    crater.position.y = rise - 0.6; g.add(crater);
    return g;
  }
  if (kind === 'colosseum' || kind === 'arena') {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(h * 0.7, h * 0.2, 6, 18), mat);
    ring.rotation.x = Math.PI / 2; ring.position.y = h * 0.55; g.add(ring);
    for (let i = 0; i < 14; i++) {
      const a = i / 14 * Math.PI * 2;
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(h * 0.12, h, h * 0.12), light);
      pillar.position.set(Math.cos(a) * h * 0.7, h * 0.5, Math.sin(a) * h * 0.7);
      g.add(pillar);
    }
    return g;
  }
  if (kind === 'leaning') {
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(h * 0.14, h * 0.16, h * 1.7, 10), light);
    tower.position.y = h * 0.85; tower.rotation.z = 0.12; g.add(tower);
    return g;
  }
  if (kind === 'square') {
    for (let i = 0; i < 4; i++) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(h * 0.7, h * (0.5 + i * 0.12), h * 0.5), i % 2 ? mat : light);
      b.position.set((i - 1.5) * h * 0.8, b.geometry.parameters.height / 2, (i % 2) * h * 0.5);
      g.add(b);
    }
    const tower = new THREE.Mesh(new THREE.BoxGeometry(h * 0.18, h * 1.6, h * 0.18), mat);
    tower.position.set(-h * 1.5, h * 0.8, 0); g.add(tower);
    return g;
  }
  const body = new THREE.Mesh(new THREE.BoxGeometry(h * 0.9, h, h * 0.7), light);
  body.position.y = h * 0.5; g.add(body);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(h * 0.42, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat);
  dome.position.y = h; g.add(dome);
  const spire = new THREE.Mesh(new THREE.ConeGeometry(h * 0.07, h * 0.5, 6), mat);
  spire.position.y = h * 1.45; g.add(spire);
  return g;
}

export function createLandmarks(group) {
  if (!data) return [];
  const made = [];
  const colors = ['#e8c9a0', '#d9b48f', '#efd9b0', '#caa47e'];
  for (const lm of data.landmarks) {
    const p = geoToWorld(lm.lon, lm.lat);
    const base = terrainHeight(p.x, p.z);
    /* Summits stand at the same third of their real height as the rest of the relief. */
    const rise = lm.kind === 'volcano' || lm.kind === 'peak' ? Math.max(6, lm.height * WORLD.elevScale - base) : 0;
    const top = rise || landmarkHeight(lm);
    const node = modelFor(lm.kind, lm.height, colors[made.length % colors.length], rise);
    node.position.set(p.x, base, p.z);
    node.userData.landmark = lm;
    group.add(node);
    const tag = label(lm.name.en);
    tag.position.set(p.x, base + top + 30, p.z);
    group.add(tag);
    node.userData.tag = tag;
    made.push(node);
  }
  return made;
}
