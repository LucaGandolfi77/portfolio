import * as THREE from 'three';
import { WEATHER } from './themes.js';
import { makeRng } from '../core/utils.js';

/**
 * Meteo leggero per ogni ambientazione: neve a Nevegal, petali nel Giardino,
 * polvere nel canyon, lucciole tra i filari, scintille neon, pulviscolo caldo
 * a Portomarina e polvere lunare a bassa gravità.
 *
 * Un solo Points (una chiamata di disegno) con particelle in pool che si
 * riavvolgono attorno al centro della scena: niente allocazioni nel loop.
 */
const RADIUS = 54;
const Y_MIN = -6;
const Y_MAX = 38;

let dotTexture = null;
/** Disco morbido condiviso: le particelle sono puntini tondi, non quadrati. */
function getDotTexture() {
  if (dotTexture) return dotTexture;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 32;
  const g = canvas.getContext('2d');
  const grad = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.45, 'rgba(255,255,255,0.9)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 32, 32);
  dotTexture = new THREE.CanvasTexture(canvas);
  dotTexture.colorSpace = THREE.SRGBColorSpace;
  return dotTexture;
}

export function buildWeather(themeId) {
  const def = WEATHER[themeId];
  const group = new THREE.Group();
  group.name = 'meteo';
  if (!def) return group;

  const rng = makeRng(0x5eed + themeId.length * 97);
  const count = def.count ?? 120;
  const pos = new Float32Array(count * 3);
  const col = new Float32Array(count * 3);
  const parts = [];
  const palette = (def.colors ?? [0xffffff]).map((hex) => new THREE.Color(hex));
  const color = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const p = {
      x: rng.range(-RADIUS, RADIUS),
      y: rng.range(Y_MIN, Y_MAX),
      z: rng.range(-RADIUS, RADIUS),
      vx: rng.range(-0.6, 0.6),
      vy: 0,
      vz: rng.range(-0.6, 0.6),
      ph: rng() * Math.PI * 2,
      sp: 0.6 + rng() * 0.9,
    };
    switch (def.type) {
      case 'snow':
        p.vy = -rng.range(1.4, 3.0);
        p.vx = rng.range(-0.7, 0.7);
        break;
      case 'petals':
        p.vy = -rng.range(0.45, 1.05);
        p.vx = rng.range(0.3, 1.4);
        break;
      case 'dust':
        p.vy = rng.range(-0.1, 0.35);
        p.vx = rng.range(3.5, 7.5);
        break;
      case 'sparks':
        p.vy = -rng.range(1.8, 4.4);
        p.vx = rng.range(-1.2, 1.2);
        break;
      case 'fireflies':
        p.vy = rng.range(-0.15, 0.25);
        p.vx = rng.range(-0.5, 0.5);
        break;
      case 'stardust':
        p.vy = rng.range(-0.12, 0.2);
        p.vx = rng.range(-0.35, 0.35);
        break;
      default: // motes
        p.vy = rng.range(0.05, 0.35);
        p.vx = rng.range(-0.4, 0.4);
    }
    parts.push(p);
    color.copy(palette[i % palette.length]);
    col[i * 3] = color.r;
    col[i * 3 + 1] = color.g;
    col[i * 3 + 2] = color.b;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 200);
  const mat = new THREE.PointsMaterial({
    size: def.size ?? 1.4,
    map: typeof document !== 'undefined' ? getDotTexture() : null,
    vertexColors: true,
    transparent: true,
    opacity: def.opacity ?? 0.85,
    alphaTest: 0.03,
    depthWrite: false,
    sizeAttenuation: true,
  });
  const points = new THREE.Points(geo, mat);
  points.name = `meteo-${def.type}`;
  points.frustumCulled = false;
  points.renderOrder = 3;
  points.userData = { def, parts, pos, geo, center: new THREE.Vector3(), t: 0 };
  group.add(points);
  return group;
}

/** Aggiorna le particelle attorno a `center` (di solito il buco del giocatore). */
export function updateWeather(group, dt, center) {
  if (!group) return;
  const points = group.children[0];
  if (!points) return;
  const u = points.userData;
  u.t += dt;
  const t = u.t;
  const def = u.def;
  const arr = u.pos;
  const cx = center?.x ?? 0;
  const cz = center?.z ?? 0;
  const type = def.type;
  for (let i = 0; i < u.parts.length; i++) {
    const p = u.parts[i];
    if (type === 'dust') {
      p.x += (p.vx + Math.sin(t * 1.3 + p.ph) * 1.5) * dt;
      p.y += Math.sin(t * 2.1 + p.ph) * 0.35 * dt;
      p.z += Math.cos(t * 0.9 + p.ph) * 0.8 * dt;
    } else if (type === 'fireflies') {
      p.x += Math.sin(t * 0.8 + p.ph) * 1.5 * dt + p.vx * 0.2 * dt;
      p.y += Math.cos(t * 1.1 + p.ph * 1.7) * 0.6 * dt + p.vy * dt;
      p.z += Math.cos(t * 0.7 + p.ph * 0.6) * 1.5 * dt + p.vz * 0.2 * dt;
    } else if (type === 'motes' || type === 'stardust') {
      p.x += (p.vx + Math.sin(t * 0.5 + p.ph) * 0.5) * dt;
      p.y += (p.vy + Math.cos(t * 0.6 + p.ph) * 0.18) * dt;
      p.z += (p.vz + Math.cos(t * 0.4 + p.ph) * 0.5) * dt;
    } else {
      p.x += (p.vx + Math.sin(t * 1.2 + p.ph) * 1.1) * dt;
      p.y += p.vy * p.sp * dt;
      p.z += (p.vz + Math.cos(t * 1.0 + p.ph) * 1.1) * dt;
    }
    // riavvolge le particelle attorno al centro dello schermo
    const dx = p.x - cx;
    const dz = p.z - cz;
    if (dx > RADIUS) p.x -= RADIUS * 2;
    else if (dx < -RADIUS) p.x += RADIUS * 2;
    if (dz > RADIUS) p.z -= RADIUS * 2;
    else if (dz < -RADIUS) p.z += RADIUS * 2;
    if (p.y < Y_MIN) p.y += Y_MAX - Y_MIN;
    else if (p.y > Y_MAX) p.y -= Y_MAX - Y_MIN;
    if (type === 'fireflies' && p.y < 0.6) p.y = 0.8 + (p.ph % 3);
    arr[i * 3] = p.x;
    arr[i * 3 + 1] = p.y;
    arr[i * 3 + 2] = p.z;
  }
  u.geo.attributes.position.needsUpdate = true;
}
