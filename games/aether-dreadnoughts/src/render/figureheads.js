/* Brass figureheads for the prow, built from primitives (equipped in the drydock). */
import * as T from '../../vendor/three.js';
import { MATS as M } from './materials.js';

export function makeFigurehead(id, scale = 1) {
  if (!id || id === 'none') return null;
  const g = new T.Group(); g.name = 'figure_' + id;
  const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); g.add(m); return m; };
  if (id === 'eagle') {
    add(new T.SphereGeometry(0.9, 8, 6), M.brass, 0, 1.4, 0.6);
    add(new T.ConeGeometry(0.35, 1.2, 5), M.brass, 0, 1.3, 1.5, Math.PI / 2);
    for (const s of [-1, 1]) add(new T.BoxGeometry(3.2, 0.12, 1.3), M.brass, s * 1.8, 1.6, 0, 0, s * 0.35, s * 0.4);
    add(new T.CylinderGeometry(0.2, 0.4, 1.6, 6), M.copper, 0, 0.5, 0);
  } else if (id === 'serpent') {
    for (let i = 0; i < 8; i++) add(new T.SphereGeometry(0.55 - i * 0.03, 8, 6), i % 2 ? M.verdigris : M.copper, 0, 0.8 + Math.sin(i * 0.8) * 0.9 + i * 0.18, i * 0.35 - 0.4);
    add(new T.ConeGeometry(0.5, 1.2, 6), M.verdigris, 0, 3.0, 2.9, Math.PI / 2.3);
  } else if (id === 'valkyrie') {
    add(new T.CylinderGeometry(0.5, 0.9, 2.6, 8), M.brass, 0, 1.3, 0.6, 0.2);
    add(new T.SphereGeometry(0.55, 8, 6), M.brass, 0, 3.0, 1.0);
    for (const s of [-1, 1]) add(new T.BoxGeometry(0.15, 2.6, 1.4), M.brass, s * 0.9, 2.2, 0, 0.3, 0, s * 0.7);
    add(new T.CylinderGeometry(0.06, 0.06, 4, 5), M.copper, 1.1, 2.0, 1.6, Math.PI / 2.4);
  } else if (id === 'owl') {
    add(new T.SphereGeometry(1.0, 10, 8), M.brass, 0, 1.6, 0.4);
    for (const s of [-1, 1]) { add(new T.SphereGeometry(0.38, 8, 6), M.glow, s * 0.4, 1.9, 1.2); add(new T.ConeGeometry(0.25, 0.6, 4), M.iron, s * 0.55, 2.7, 0.5); }
    add(new T.ConeGeometry(0.2, 0.5, 4), M.copper, 0, 1.6, 1.5, Math.PI / 2);
    add(new T.TorusGeometry(0.8, 0.12, 5, 12), M.brass, 0, 1.0, 0, Math.PI / 2);
  }
  g.scale.setScalar(scale);
  return g;
}
