/* Procedural stand-ins for every model, so the game is playable without any .glb. Same hardpoint names as the Blender models. */
import * as T from '../../vendor/three.js';
import { MATS as M } from './materials.js';
import { CLASSES } from '../sim/data.js';

const empty = (name, x, y, z, parent) => { const o = new T.Object3D(); o.name = name; o.position.set(x, y, z); parent.add(o); return o; };
const mesh = (g, m, x, y, z, parent) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); parent.add(o); return o; };

/* Naval Command stand-in: a grey slab hull with a raked bow, tiered bridge, raked funnels and mounts. Waterline is y = 0. */
function fallbackNaval(cls) {
  const c = CLASSES[cls], { L, W, H } = c;
  const r = new T.Group(); r.name = 'fallback_' + cls;
  const F = H * 0.24, D = H * 0.18;
  const hull = mesh(new T.BoxGeometry(W, F + D, L * 0.82), M.hullgrey, 0, (F - D) / 2, -L * 0.07, r); hull.name = 'hull';
  const bow = mesh(new T.ConeGeometry(W * 0.72, L * 0.2, 4), M.hullgrey, 0, (F - D) / 2, L * 0.34, r);
  bow.rotation.set(Math.PI / 2, Math.PI / 4, 0); bow.scale.set(1, 1, (F + D) / (W * 1.0));
  mesh(new T.BoxGeometry(W * 0.94, 0.3, L * 0.97), M.deck, 0, F + 0.05, 0, r);
  const tiers = [[0.62, 0.3, 0.1], [0.46, 0.22, 0.07], [0.3, 0.16, 0.05]];
  let y = F;
  tiers.forEach(([w, h, l]) => { mesh(new T.BoxGeometry(W * w, H * h, L * l), M.navy, 0, y + H * h / 2, L * 0.1, r); y += H * h; });
  const n = c.turrets.length, chim = n >= 4 && c.id !== 'destroyer' ? 2 : 2;
  for (let i = 0; i < chim; i++) {
    const z = -L * (0.02 + i * 0.12), h = H * 0.3;
    mesh(new T.CylinderGeometry(W * 0.09, W * 0.11, h, 10), M.navy, 0, F + h / 2, z, r);
    mesh(new T.CylinderGeometry(W * 0.1, W * 0.1, h * 0.2, 10), M.band, 0, F + h * 0.78, z, r);
    empty('chimney_' + (i + 1), 0, F + h * 1.02, z, r);
  }
  mesh(new T.CylinderGeometry(0.2, 0.3, H * 0.5, 6), M.navydark, 0, y + H * 0.25, L * 0.1, r);
  c.turrets.forEach((t, i) => empty('mount_turret_' + (i + 1), 0, F + 0.4 + (i === 1 ? 2 : 0), t.z, r));
  empty('figurehead_1', 0, F + 0.6, L * 0.5, r);
  for (const [nm, s] of [['propeller_left', 1], ['propeller_right', -1]]) empty(nm, s * W * 0.25, -D * 0.8, -L * 0.5, r);
  return r;
}

export function fallbackShip(cls) {
  if (CLASSES[cls].naval) return fallbackNaval(cls);
  const c = CLASSES[cls], { L, W, H } = c;
  const r = new T.Group(); r.name = 'fallback_' + cls;
  const deck = -0.06 * H, keel = -0.4 * H, look = c.look || { hull: 0.34, prop: 5.5, chim: [[0.5, 0]], bridge: 0, tesla: null, gat: [] }, hw = W * look.hull;
  const hull = mesh(new T.BoxGeometry(hw * 2, Math.abs(keel - deck), L * 0.85), M.mahogany, 0, (deck + keel) / 2, -L * 0.07, r);
  hull.name = 'hull';
  const bow = mesh(new T.ConeGeometry(hw * 1.2, L * 0.16, 4), M.mahogany, 0, (deck + keel) / 2, L * 0.43, r);
  bow.rotation.set(Math.PI / 2, Math.PI / 4, 0); bow.scale.set(1, 1, Math.abs(keel - deck) / (hw * 1.7));
  mesh(new T.BoxGeometry(W * 0.99, Math.abs(keel - deck) * 0.4, L * 0.6), M.iron, 0, (deck + keel) / 2 + H * 0.02, 0, r);
  const bag = mesh(new T.SphereGeometry(1, 16, 10), M.canvas, 0, H * 0.4, 0, r);
  bag.scale.set(W * 0.47, H * 0.2, L * 0.46);
  for (let i = 0; i < 6; i++) {
    const t = (i + 0.5) / 6 * 1.7 - 0.85, k = Math.sqrt(1 - t * t);
    const band = mesh(new T.TorusGeometry(1, 0.012, 5, 22), M.brass, 0, H * 0.4, t * L * 0.46, r);
    band.scale.set(W * 0.47 * k, H * 0.2 * k, 1);
  }
  mesh(new T.BoxGeometry(W * 0.26, H * 0.18, L * 0.1), M.iron, 0, deck + H * 0.09, look.bridge, r);
  mesh(new T.BoxGeometry(0.6, H * 0.4, L * 0.1), M.verdigris, 0, H * 0.2, -L * 0.47, r);
  const chim = look.chim;
  chim.forEach(([cx, cz], i) => {
    mesh(new T.CylinderGeometry(W * 0.04, W * 0.036, H * 0.45, 8), M.iron, cx * W, deck + H * 0.22, cz, r);
    mesh(new T.CylinderGeometry(W * 0.052, W * 0.05, 0.9, 8), M.brass, cx * W, H * 0.44, cz, r);
    empty('chimney_' + (i + 1), cx * W, H * 0.45 + 0.9, cz, r);
  });
  const tz = c.turrets.map(t => t.z);
  tz.forEach((z, i) => empty('mount_turret_' + (i + 1), 0, deck + 0.3, z, r));
  if (look.tesla) empty('mount_tesla_1', look.tesla[0] * W, look.tesla[1] * H, look.tesla[2], r);
  look.gat.forEach(([gx, gz], i) => empty('mount_gatling_' + (i + 1), gx * W, deck + 0.3, gz, r));
  empty('figurehead_1', 0, deck + H * 0.1 + 1, L * 0.5 - 1, r);
  const pr = look.prop;
  for (const [n, s] of [['propeller_left', 1], ['propeller_right', -1]]) {
    const p = empty(n, s * hw * 1.18, keel * 0.38, -L * 0.5 + 1.5, r);
    for (let k = 0; k < 4; k++) { const b = mesh(new T.BoxGeometry(pr * 0.3, pr, 0.15), M.brass, 0, 0, 0, p); b.geometry.translate(0, pr * 0.5, 0); b.rotation.z = k * Math.PI / 2; }
  }
  return r;
}

export function fallbackTurret(name) {
  const r = new T.Group(); r.name = 'fb_' + name;
  if (name === 'tesla_coil') {
    mesh(new T.CylinderGeometry(3.2, 3.2, 1, 12), M.iron, 0, 0.5, 0, r);
    mesh(new T.CylinderGeometry(0.8, 1.2, 8, 10), M.copper, 0, 5, 0, r);
    for (let i = 0; i < 5; i++) mesh(new T.TorusGeometry(1.9 - i * 0.22, 0.22, 5, 16), i % 2 ? M.copper : M.brass, 0, 2 + i * 1.4, 0, r).rotation.x = Math.PI / 2;
    mesh(new T.SphereGeometry(1.7, 10, 8), M.brass, 0, 10.2, 0, r);
    mesh(new T.SphereGeometry(1.1, 10, 8), M.glow, 0, 10.2, 0, r);
    empty('arc_tip', 0, 11.9, 0, r);
    return r;
  }
  const n = { turret_flak: 1, turret_twin: 2, turret_triple: 3, turret_quad: 4, gatling: 6, turret_n1: 1, turret_n2: 2, turret_n3: 3, turret_n4: 3 }[name] || 1;
  const size = { turret_flak: 3, turret_twin: 4.4, turret_triple: 7, turret_quad: 8.5, gatling: 1.6, turret_n1: 2.4, turret_n2: 3.4, turret_n3: 4.8, turret_n4: 7.2 }[name] || 3;
  const len = { turret_flak: 6, turret_twin: 9, turret_triple: 16, turret_quad: 19, gatling: 4, turret_n1: 6, turret_n2: 8.8, turret_n3: 12.5, turret_n4: 19 }[name] || 6;
  mesh(new T.CylinderGeometry(size * 0.62, size * 0.62, size * 0.5, 12), M.iron, 0, size * 0.25, 0, r);
  mesh(new T.BoxGeometry(size * (0.5 + 0.28 * Math.min(n, 3)), size * 0.5, size * 0.95), M.iron, 0, size * 0.78, size * 0.1, r);
  const piv = empty('barrels', 0, size * 0.8, size * 0.55, r);
  for (let k = 0; k < Math.min(n, 3); k++) {
    const g = new T.CylinderGeometry(size * 0.075, size * 0.085, len, 8); g.rotateX(Math.PI / 2); g.translate(0, 0, len / 2);
    mesh(g, M.iron, (k - (Math.min(n, 3) - 1) / 2) * size * 0.34, 0, 0, piv);
  }
  return r;
}

export function fallbackIsland(kind) {
  const r = new T.Group(); r.name = 'fb_island_' + kind;
  const g = new T.ConeGeometry(1, 1, 9 + kind, 3, true);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const a = Math.atan2(pos.getZ(i), pos.getX(i)), h = pos.getY(i);
    const k = 1 + 0.16 * Math.sin(a * 3 + kind * 2 + h * 4) + 0.08 * Math.sin(a * 7 + kind);
    pos.setX(i, pos.getX(i) * k); pos.setZ(i, pos.getZ(i) * k);
  }
  g.rotateX(Math.PI); g.translate(0, -0.5, 0); g.computeVertexNormals();
  const rock = new T.Mesh(g, M.rock); rock.material = M.rock;
  const cap = new T.Mesh(new T.CylinderGeometry(0.93, 0.95, 0.05, 12), M.grass); cap.position.y = 0.01;
  r.add(rock, cap);
  for (let i = 0; i < 4 + kind; i++) {
    const a = i * 2.1 + kind, d = 0.2 + (i % 3) * 0.2;
    const cr = new T.Mesh(new T.ConeGeometry(0.04, 0.22, 5), M.glow); cr.position.set(Math.cos(a) * d, 0.12, Math.sin(a) * d); r.add(cr);
  }
  return r;
}
