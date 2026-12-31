/* Arena Royale 2 — Blender GLB loading, cloning, skinning, pivots and instanced geometry */
import * as THREE from 'three';
import { GLTFLoader } from '../../_vendor/three-addons/GLTFLoader.js';
import { mergeGeometries } from '../../_vendor/three-addons/BufferGeometryUtils.js';
import { SKINS, ARCHETYPES } from './config.js';

export const MODEL_FILES = {
  hero: 'models/hero.glb',
  enemies: 'models/enemies.glb',
  weapons: 'models/weapons.glb',
  props: 'models/props.glb'
};

const templates = {
  loaded: false,
  error: null,
  hero: null,
  enemies: {},
  weapons: {},
  props: {},
  treeGeometries: {},
  propGeometries: {}
};

const SKIN_HEX = {
  '3fb8e8': 'main',
  'f2f6ff': 'accent',
  '1c2740': 'dark',
  '7ff4ff': 'visor',
  'ffd166': 'accent'
};

function rootMap(scene) {
  const map = {};
  for (const child of scene.children) map[child.name] = child;
  return map;
}

export async function loadModels(onProgress = () => {}) {
  if (templates.loaded) return templates;
  if (templates.error) throw templates.error;
  const loader = new GLTFLoader();
  const keys = Object.keys(MODEL_FILES);
  let done = 0;
  try {
    for (const key of keys) {
      const gltf = await loader.loadAsync(MODEL_FILES[key]);
      const map = rootMap(gltf.scene);
      if (key === 'hero') templates.hero = map.Hero || null;
      else if (key === 'enemies') {
        for (const arch of Object.keys(ARCHETYPES)) {
          const root = map['Enemy_' + arch[0].toUpperCase() + arch.slice(1)] || null;
          templates.enemies[arch] = root;
        }
      } else if (key === 'weapons') {
        for (const [name, obj] of Object.entries(map)) {
          if (name.startsWith('Weapon_')) templates.weapons[name.slice(7)] = obj;
        }
      } else if (key === 'props') {
        for (const [name, obj] of Object.entries(map)) templates.props[name] = obj;
      }
      done++;
      onProgress(done / keys.length, key);
    }
    for (const variant of ['Tree_Pine_A', 'Tree_Pine_B', 'Tree_Pine_C', 'Rock_A', 'Rock_B']) {
      const root = templates.props[variant];
      if (root) {
        const geo = bakePropGeometry(root);
        if (geo) geo.userData.shared = true;
        templates.propGeometries[variant] = geo;
      }
    }
    // Template resources are reused across matches: never dispose them on cleanup.
    for (const root of [templates.hero, ...Object.values(templates.enemies), ...Object.values(templates.weapons), ...Object.values(templates.props)]) {
      markShared(root);
    }
    templates.loaded = true;
    return templates;
  } catch (error) {
    templates.error = error;
    console.warn('GLB models failed, using procedural fallbacks', error);
    throw error;
  }
}

export function modelsReady() { return templates.loaded; }
export function getTemplates() { return templates; }

function markShared(root) {
  if (!root) return;
  root.traverse((obj) => {
    if (obj.geometry) obj.geometry.userData.shared = true;
    if (obj.material) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const mat of mats) if (mat) mat.userData.shared = true;
    }
  });
}

function findNonMesh(root, suffix) {
  let found = null;
  root.traverse((obj) => {
    if (found) return;
    if (!obj.isMesh && obj.name && obj.name.endsWith(suffix)) found = obj;
  });
  return found;
}

function firstPivot(root, suffix, prefix) {
  let found = null;
  root.traverse((obj) => {
    if (found) return;
    if (obj.isMesh) return;
    if (obj.name && obj.name.endsWith(suffix) && (!prefix || obj.name.startsWith(prefix))) found = obj;
  });
  return found;
}

function cloneMaterials(root, mapper = null) {
  const cache = new Map();
  root.traverse((obj) => {
    if (!obj.isMesh) return;
    const old = obj.material;
    if (!old) return;
    let next = cache.get(old);
    if (!next) {
      next = old.clone();
      cache.set(old, next);
      if (mapper) mapper(next);
    }
    obj.material = next;
  });
}

function applySkinMaterial(material, skin) {
  if (!skin) return;
  const name = material.name || '';
  for (const [hex, slot] of Object.entries(SKIN_HEX)) {
    if (name.indexOf('m_' + hex) === 0) {
      const color = skin[slot];
      if (color) {
        material.color.set(color);
        if (material.emissive && (slot === 'visor' || name.endsWith('e'))) {
          material.emissive.set(color);
        }
      }
      return;
    }
  }
}

function extractPivots(root, prefix) {
  const pivots = {
    torso: firstPivot(root, '_torso', prefix),
    head: firstPivot(root, '_head', prefix),
    armL: firstPivot(root, '_armL', prefix),
    armR: firstPivot(root, '_armR', prefix),
    legL: firstPivot(root, '_legL', prefix),
    legR: firstPivot(root, '_legR', prefix),
    anchor: firstPivot(root, '_weaponAnchor', prefix)
  };
  return pivots;
}

function fallbackCharacter(archetype, isPlayer) {
  const info = isPlayer ? { color: 0x3fb8e8, icon: '🧑' } : (ARCHETYPES[archetype] || ARCHETYPES.runner);
  const color = info.color || 0xff6b5e;
  const root = new THREE.Group();
  const bodyMat = new THREE.MeshLambertMaterial({ color, flatShading: true });
  const darkMat = new THREE.MeshLambertMaterial({ color: 0x22263a, flatShading: true });
  const torso = new THREE.Group();
  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.82, 0.56), bodyMat);
  torso.add(chest);
  torso.position.y = 1.16;
  root.add(torso);
  const head = new THREE.Group();
  head.add(new THREE.Mesh(new THREE.SphereGeometry(0.31, 12, 8), bodyMat));
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.13, 0.16), darkMat);
  visor.position.set(0, 0.02, 0.28);
  head.add(visor);
  head.position.y = 1.68;
  root.add(head);
  const legL = new THREE.Group(), legR = new THREE.Group();
  legL.position.set(-0.2, 0.82, 0); legR.position.set(0.2, 0.82, 0);
  for (const leg of [legL, legR]) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.72, 0.22), darkMat);
    mesh.position.y = -0.36;
    leg.add(mesh);
    root.add(leg);
  }
  const armL = new THREE.Group(), armR = new THREE.Group();
  armL.position.set(-0.52, 1.48, 0); armR.position.set(0.52, 1.48, 0);
  for (const arm of [armL, armR]) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.66, 0.19), darkMat);
    mesh.position.y = -0.33;
    arm.add(mesh);
    root.add(arm);
  }
  const anchor = new THREE.Group();
  anchor.position.set(0.52, 1.1, -0.25);
  root.add(anchor);
  const scale = isPlayer ? 1 : (archetype === 'bruiser' ? 1.1 : archetype === 'captain' ? 1.25 : 0.97);
  root.scale.setScalar(scale);
  return {
    root,
    pivots: { torso, head, armL, armR, legL, legR, anchor },
    baseScale: new THREE.Vector3(scale, scale, scale),
    fallback: true
  };
}

export function createCharacter(archetype, { isPlayer = false, skin = 'standard' } = {}) {
  const template = isPlayer ? templates.hero : templates.enemies[archetype];
  if (!template) {
    const fallback = fallbackCharacter(archetype, isPlayer);
    return fallback;
  }
  const root = template.clone(true);
  const skinDef = isPlayer ? (SKINS[skin] || SKINS.standard) : null;
  cloneMaterials(root, skinDef ? (mat) => applySkinMaterial(mat, skinDef) : null);
  const prefix = isPlayer ? 'Hero' : ('Enemy_' + archetype[0].toUpperCase() + archetype.slice(1));
  const pivots = extractPivots(root, prefix);
  const baseScale = new THREE.Vector3().copy(root.scale);
  return { root, pivots, baseScale, fallback: false };
}

export function attachWeapon(entity, weaponKey) {
  if (!entity) return;
  const anchor = entity.pivots && entity.pivots.anchor;
  if (entity.weaponMesh) {
    if (entity.weaponMesh.parent) entity.weaponMesh.parent.remove(entity.weaponMesh);
    entity.weaponMesh = null;
  }
  if (!anchor || !weaponKey || weaponKey === 'fists') return;
  const template = templates.weapons[weaponKey];
  let mesh;
  if (template) mesh = template.clone(true);
  else {
    mesh = new THREE.Group();
    const fallback = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.9), new THREE.MeshLambertMaterial({ color: 0x8a92a8 }));
    mesh.add(fallback);
  }
  mesh.position.set(0, 0, 0);
  mesh.rotation.set(0, 0, 0);
  anchor.add(mesh);
  entity.weaponMesh = mesh;
}

export function createProp(name, { cloneMaterials: unique = false } = {}) {
  const template = templates.props[name];
  if (!template) return null;
  const root = template.clone(true);
  if (unique) cloneMaterials(root);
  return root;
}

export function treeGeometry(variant) {
  return templates.propGeometries[variant] || null;
}

export function propGeometry(name) {
  return templates.propGeometries[name] || null;
}

export function bakePropGeometry(template) {
  const geos = [];
  template.updateMatrixWorld(true);
  template.traverse((obj) => {
    if (!obj.isMesh || !obj.geometry) return;
    const raw = obj.geometry.clone();
    raw.applyMatrix4(obj.matrixWorld);
    const src = raw.index ? raw.toNonIndexed() : raw;
    if (src !== raw) raw.dispose();
    const base = obj.material && obj.material.color ? obj.material.color : new THREE.Color(0xffffff);
    const count = src.attributes.position.count;
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      colors[i * 3] = base.r;
      colors[i * 3 + 1] = base.g;
      colors[i * 3 + 2] = base.b;
    }
    src.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    if (src.attributes.uv) src.deleteAttribute('uv');
    geos.push(src);
  });
  if (!geos.length) return null;
  const merged = mergeGeometries(geos, false);
  geos.forEach((g) => g.dispose());
  if (merged) {
    merged.computeBoundingSphere();
    merged.computeBoundingBox();
  }
  return merged;
}

export function animateCharacter(entity, dt, moving, speedFactor = 1) {
  if (!entity || !entity.pivots) return;
  entity.animT = (entity.animT || 0) + dt * (moving ? Math.max(4, entity.speed || 6) * 0.9 : 1.2);
  const t = entity.animT;
  const swing = moving ? Math.sin(t) * 0.55 : Math.sin(t * 0.4) * 0.06;
  const { legL, legR, armL, armR, torso, head } = entity.pivots;
  if (legL) legL.rotation.x = swing;
  if (legR) legR.rotation.x = -swing;
  if (armL) armL.rotation.x = -swing * 0.75;
  if (armR) armR.rotation.x = swing * 0.55;
  if (torso) {
    torso.rotation.z = moving ? Math.sin(t * 0.5) * 0.04 : 0;
    torso.position.y = 1.16 + (moving ? Math.abs(Math.sin(t)) * 0.03 : 0);
  }
  if (head) head.rotation.z = moving ? Math.sin(t * 0.5) * 0.03 : 0;
  entity.movingNow = !!moving;
}

export function createBeamOrFallback(color) {
  return new THREE.Mesh(
    new THREE.SphereGeometry(0.2, 6, 5),
    new THREE.MeshBasicMaterial({ color })
  );
}

export { templates };
