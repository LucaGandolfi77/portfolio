/* Show venues, built from boxes, lathes and gradients so they cost little on phones.
 * The runway runs along Z from the entrance (z = RUNWAY.start) to the photographers' pit (z = RUNWAY.end).
 * Its top is y = 0; the venue floor sits lower. */
import * as T from '../../vendor/three.js';
import { normalMapFor } from './materials.js';

export const RUNWAY = { start: -9, end: 4.4, width: 2.2, floor: -0.32 };

const mat = (color, o = {}) => new T.MeshStandardMaterial({ color, roughness: 0.85, ...o });
const glowMat = color => new T.MeshBasicMaterial({ color });

function box(g, size, pos, material, { cast = false, receive = true } = {}) {
  const m = new T.Mesh(new T.BoxGeometry(...size), material);
  m.position.set(...pos);
  m.castShadow = cast;
  m.receiveShadow = receive;
  g.add(m);
  return m;
}

function sky(top, bottom, horizon = 0.55) {
  const c = document.createElement('canvas');
  c.width = 4;
  c.height = 256;
  const ctx = c.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, top);
  grad.addColorStop(horizon, bottom);
  grad.addColorStop(1, bottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 4, 256);
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

function concrete(color, repeat = 6) {
  const n = normalMapFor('felt')?.clone();
  if (n) { n.repeat.set(repeat * 4, repeat * 4); n.needsUpdate = true; }
  return mat(color, { roughness: 0.92, normalMap: n, normalScale: new T.Vector2(0.18, 0.18) });
}

function runwaySlab(g, material, height = -RUNWAY.floor) {
  const len = RUNWAY.end - RUNWAY.start + 1.2;
  return box(g, [RUNWAY.width, height, len], [0, -height / 2, (RUNWAY.start + RUNWAY.end) / 2 + 0.3], material, { receive: true });
}

function tiles() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#d9d6cc';
  ctx.fillRect(0, 0, 64, 64);
  ctx.fillStyle = '#9b988f';
  for (let i = 0; i < 64; i += 16) { ctx.fillRect(0, i, 64, 1.5); ctx.fillRect(i + ((i / 16) % 2) * 8, 0, 1.5, 64); }
  const t = new T.CanvasTexture(c);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.repeat.set(30, 4);
  t.colorSpace = T.SRGBColorSpace;
  return t;
}

const BUILDERS = {
  warehouse(g) {
    box(g, [40, 0.1, 40], [0, RUNWAY.floor - 0.05, -2], concrete('#5d5b57'));
    runwaySlab(g, concrete('#8a8780', 3));
    const col = concrete('#6f6c66', 2);
    for (let z = -14; z <= 8; z += 4.5) for (const x of [-6.5, 6.5]) box(g, [0.6, 9, 0.6], [x, 4.2, z], col, { cast: false });
    for (let z = -14; z <= 8; z += 4.5) box(g, [14, 0.5, 0.4], [0, 8.4, z], col);
    for (let z = -13; z <= 8; z += 3) box(g, [1.2, 0.05, 2.2], [0, 8.6, z], glowMat('#e8ecf0'));
    box(g, [16, 10, 0.4], [0, 4.5, -16], concrete('#4d4b47'));
    box(g, [5, 6, 0.1], [0, 2.7, -15.75], glowMat('#f4f1ea'));      // the open loading door, light pouring in
    box(g, [0.4, 10, 26], [-8, 4.5, -3], concrete('#55534f'));
    box(g, [0.4, 10, 26], [8, 4.5, -3], concrete('#55534f'));
    return { background: new T.Color('#1c1b19'), fog: '#2a2926', indoor: true };
  },

  nave(g) {
    box(g, [30, 0.1, 40], [0, RUNWAY.floor - 0.05, -2], mat('#2b2824', { roughness: 0.25, metalness: 0.1 }));
    runwaySlab(g, mat('#0c0c0c', { roughness: 0.18, metalness: 0.2 }));
    const iron = mat('#3a4040', { roughness: 0.4, metalness: 0.8 });
    for (let z = -15; z <= 8; z += 2.6) {
      const rib = new T.Mesh(new T.TorusGeometry(7, 0.08, 6, 40, Math.PI), iron);
      rib.position.set(0, 3, z);
      g.add(rib);
    }
    const glass = new T.MeshStandardMaterial({ color: '#cfe0e6', roughness: 0.1, metalness: 0, transparent: true, opacity: 0.16, side: T.DoubleSide, depthWrite: false });
    const vault = new T.Mesh(new T.CylinderGeometry(7, 7, 24, 32, 1, true, -Math.PI / 2, Math.PI), glass);
    vault.rotation.x = Math.PI / 2;
    vault.position.set(0, 3, -3.5);
    g.add(vault);
    for (const x of [-7, 7]) box(g, [0.15, 3.2, 24], [x, 1.4, -3.5], iron);
    for (const x of [-4.2, 4.2]) for (let z = -12; z <= 6; z += 1.2) box(g, [0.04, 0.9, 0.04], [x, 0.15, z], iron);
    return { background: sky('#b9c6cc', '#e8e3d8', 0.7), fog: '#cfd3cf', indoor: true };
  },

  flooded(g) {
    const water = new T.Mesh(new T.PlaneGeometry(40, 40), new T.MeshPhysicalMaterial({ color: '#06090c', roughness: 0.04, metalness: 0.1, transparent: true, opacity: 0.78, clearcoat: 1 }));
    water.rotation.x = -Math.PI / 2;
    water.position.set(0, -0.012, -2);
    water.renderOrder = 1;
    water.name = 'water';
    g.add(water);
    const strip = new T.Mesh(new T.PlaneGeometry(RUNWAY.width, RUNWAY.end - RUNWAY.start + 1), new T.MeshPhysicalMaterial({ color: '#111', roughness: 0.02, transparent: true, opacity: 0.35, clearcoat: 1 }));
    strip.rotation.x = -Math.PI / 2;
    strip.position.set(0, -0.006, (RUNWAY.start + RUNWAY.end) / 2);
    strip.renderOrder = 2;
    g.add(strip);
    for (let z = -16; z <= 6; z += 2.2) for (const x of [-6, 6]) box(g, [0.05, 7, 0.05], [x, 3.5, z], glowMat('#d8e4ff'));
    box(g, [20, 12, 0.2], [0, 5, -18], mat('#050505'));
    return { background: new T.Color('#030405'), fog: '#05070a', indoor: true, reflect: true };
  },

  metro(g) {
    box(g, [30, 0.1, 40], [0, RUNWAY.floor - 0.05, -2], concrete('#4a4842'));
    runwaySlab(g, concrete('#77746c', 3));
    const tunnel = new T.Mesh(new T.CylinderGeometry(6.5, 6.5, 30, 28, 1, true, -Math.PI / 2, Math.PI), new T.MeshStandardMaterial({ map: tiles(), roughness: 0.4, side: T.BackSide }));
    tunnel.rotation.x = Math.PI / 2;
    tunnel.position.set(0, RUNWAY.floor, -3);
    g.add(tunnel);
    box(g, [0.25, 0.02, 30], [-1.2, 0.002, -3], glowMat('#e5c22b'));        // the platform edge line
    box(g, [3, 1, 30], [-4.2, RUNWAY.floor - 0.6, -3], mat('#1a1917'));      // the track pit
    for (const x of [-3.6, -4.8]) box(g, [0.08, 0.1, 30], [x, RUNWAY.floor - 0.05, -3], mat('#6d6a66', { metalness: 0.9, roughness: 0.35 }));
    for (let z = -16; z <= 9; z += 3) box(g, [0.1, 0.06, 1.6], [2.2, 5.3, z], glowMat('#eef6ff'));
    for (let z = -14; z <= 8; z += 5) box(g, [0.5, 6, 0.5], [3.4, 2.6, z], concrete('#85827a', 1));
    box(g, [3, 0.6, 0.06], [3.3, 3.6, -9], glowMat('#c8102e'));               // a dead destination board
    return { background: new T.Color('#0f0f0e'), fog: '#1b1c1b', indoor: true };
  },

  brutvilla(g) {
    box(g, [40, 0.1, 40], [0, RUNWAY.floor - 0.05, -2], concrete('#cdc7bb'));
    runwaySlab(g, concrete('#e5e0d4', 3));
    const c = concrete('#bdb6a8', 2);
    box(g, [14, 0.5, 8], [0, 5.2, -12], c);
    for (const x of [-6, 6]) box(g, [0.6, 5.5, 0.6], [x, 2.4, -9], c);
    box(g, [7, 3, 6], [-9, 1.2, -6], c);
    box(g, [6, 1.5, 5], [9, 0.45, -8], c);
    const pool = new T.Mesh(new T.PlaneGeometry(4, 14), new T.MeshStandardMaterial({ color: '#3e8fa6', roughness: 0.06, metalness: 0.1 }));
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(4.2, RUNWAY.floor + 0.01, -3);
    g.add(pool);
    return { background: sky('#5f9fd6', '#d9e7ef'), fog: '#dfe8ec', indoor: false, sun: { color: '#fff1dc', dir: [-4, 9, 5] } };
  },

  villa(g) {
    box(g, [40, 0.1, 40], [0, RUNWAY.floor - 0.05, -2], concrete('#d8cdb8'));
    runwaySlab(g, mat('#e9dfcc', { roughness: 0.7 }));
    const white = mat('#f2ece0', { roughness: 0.9 });
    for (let z = -12; z <= 6; z += 0.35) for (const x of [-4.5, 4.5]) {
      const b = new T.Mesh(new T.CylinderGeometry(0.06, 0.08, 0.7, 6), white);
      b.position.set(x, 0.05, z);
      g.add(b);
    }
    for (const x of [-4.5, 4.5]) box(g, [0.3, 0.1, 18.5], [x, 0.45, -3], white);
    const lemon = mat('#d9c43a', { roughness: 0.6 }), leaf = mat('#3f5a2a');
    for (let z = -11; z <= 5; z += 4) for (const x of [-5.4, 5.4]) {
      box(g, [0.6, 0.6, 0.6], [x, RUNWAY.floor + 0.3, z], mat('#b5643c'));
      const tree = new T.Mesh(new T.SphereGeometry(0.6, 10, 8), leaf);
      tree.position.set(x, 1.1, z);
      g.add(tree);
      for (let k = 0; k < 5; k++) {
        const l = new T.Mesh(new T.SphereGeometry(0.07, 6, 5), lemon);
        l.position.set(x + Math.sin(k * 2.1) * 0.5, 1.1 + Math.cos(k * 1.7) * 0.35, z + Math.cos(k * 2.1) * 0.5);
        g.add(l);
      }
    }
    box(g, [12, 7, 6], [0, 3, -17], white);
    const sea = new T.Mesh(new T.PlaneGeometry(200, 120), new T.MeshStandardMaterial({ color: '#2b6e93', roughness: 0.2 }));
    sea.rotation.x = -Math.PI / 2;
    sea.position.set(0, -6, 40);
    g.add(sea);
    return { background: sky('#6aa8d8', '#e8f0ee', 0.62), fog: '#dbe6ea', indoor: false, sun: { color: '#fff0d0', dir: [5, 8, 3] } };
  },

  desert(g) {
    const sand = new T.PlaneGeometry(120, 120, 60, 60);
    const p = sand.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), d = Math.hypot(x, y);
      p.setZ(i, d < 12 ? 0 : (Math.sin(x * 0.12) * Math.cos(y * 0.09) * 2.2 + Math.sin(x * 0.05 + y * 0.07) * 3) * Math.min(1, (d - 12) / 10));
    }
    sand.computeVertexNormals();
    const ground = new T.Mesh(sand, mat('#d2a874', { roughness: 1 }));
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = RUNWAY.floor;
    ground.receiveShadow = true;
    g.add(ground);
    runwaySlab(g, mat('#e3c79e', { roughness: 0.95 }));
    box(g, [3.2, 13, 1.1], [0, 6.2, -15], mat('#0b0b0b', { roughness: 0.3, metalness: 0.3 }), { cast: true });
    return { background: sky('#e78b55', '#f6d3a7', 0.6), fog: '#f0c99c', indoor: false, sun: { color: '#ffc68a', dir: [-6, 5, -4] } };
  },

  temple(g) {
    const gravel = normalMapFor('twill')?.clone();
    if (gravel) { gravel.repeat.set(30, 30); gravel.needsUpdate = true; }
    box(g, [40, 0.1, 40], [0, RUNWAY.floor - 0.05, -2], mat('#bdb9b0', { roughness: 1, normalMap: gravel, normalScale: new T.Vector2(1, 1) }));
    runwaySlab(g, mat('#6b4a32', { roughness: 0.55 }));
    const wood = mat('#3d2a1d', { roughness: 0.7 });
    for (const x of [-3.5, 3.5]) for (let z = -14; z <= -6; z += 2.6) box(g, [0.25, 3.4, 0.25], [x, 1.4, z], wood);
    const roof = new T.Mesh(new T.ConeGeometry(6.5, 2.2, 4, 1), mat('#2a2a2c', { roughness: 0.6 }));
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(1, 1, 1.4);
    roof.position.set(0, 4.1, -10);
    g.add(roof);
    for (let z = -12; z <= 5; z += 3) for (const x of [-2.2, 2.2]) {
      box(g, [0.12, 1, 0.12], [x, 0.18, z], wood);
      box(g, [0.3, 0.32, 0.3], [x, 0.82, z], glowMat('#ffd9a0'));
    }
    const maple = mat('#9c2b1f', { roughness: 0.8 }), moss = mat('#566b3a');
    for (const [x, z] of [[-7, -4], [7, -2], [-8, 3], [8, 4], [-6, -11]]) {
      const t = new T.Mesh(new T.SphereGeometry(1.4, 10, 8), maple);
      t.position.set(x, 2.6, z);
      g.add(t);
      box(g, [0.25, 2, 0.25], [x, 0.8, z], wood);
      const m = new T.Mesh(new T.SphereGeometry(1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), moss);
      m.position.set(x + 1.5, RUNWAY.floor, z + 1);
      m.scale.y = 0.3;
      g.add(m);
    }
    return { background: sky('#a9b6b9', '#e4e2da', 0.6), fog: '#d6d6cf', indoor: false, sun: { color: '#fff4e4', dir: [3, 7, 6] } };
  }
};

/* Seated audience: instanced low-poly figures behind the front row, both sides. */
function audience(g) {
  const geo = new T.CapsuleGeometry(0.2, 0.45, 3, 6);
  const head = new T.SphereGeometry(0.11, 8, 6);
  const rows = [];
  for (const side of [-1, 1]) for (let row = side > 0 ? 0 : 1; row < 3; row++) for (let z = -7.5; z <= 3.5; z += 0.75) rows.push([side * (2.1 + row * 0.85), row * 0.35, z]);
  const bodies = new T.InstancedMesh(geo, mat('#1b1b1b', { roughness: 0.8 }), rows.length);
  const heads = new T.InstancedMesh(head, mat('#c9b7a2', { roughness: 0.7 }), rows.length);
  const m = new T.Matrix4();
  rows.forEach(([x, y, z], i) => {
    m.makeTranslation(x, RUNWAY.floor + 0.5 + y, z);
    bodies.setMatrixAt(i, m);
    m.makeTranslation(x, RUNWAY.floor + 1.02 + y, z);
    heads.setMatrixAt(i, m);
    const shade = new T.Color().setHSL(0.08, 0.1 + (i % 5) * 0.05, 0.08 + (i % 7) * 0.04);
    bodies.setColorAt(i, shade);
  });
  g.add(bodies, heads);
  // benches
  for (const side of [-1, 1]) for (let row = 0; row < 3; row++) box(g, [0.55, 0.42 + row * 0.35, 12], [side * (2.1 + row * 0.85), RUNWAY.floor + (0.42 + row * 0.35) / 2, -2], mat('#2a2826'));
}

export const VENUE_IDS = Object.keys(BUILDERS);

export function buildVenue(id) {
  const g = new T.Group();
  g.name = `venue:${id}`;
  const info = (BUILDERS[id] || BUILDERS.warehouse)(g);
  audience(g);
  return { group: g, ...info, id };
}

/* Front-row seat positions (1A nearest the pit, on the left as the camera looks down the runway). */
export function seatPosition(i) {
  return new T.Vector3(-2.05, RUNWAY.floor + 0.42, 3.2 - i * 1.25);
}
