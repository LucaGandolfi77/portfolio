/* Seated front-row figures: archetypes only (silhouette, hair, glasses, palette). */
import * as T from '../../vendor/three.js';
import { VIP } from '../logic/frontrow.js';
import { seatPosition } from './venues.js';

const m = (color, rough = 0.7) => new T.MeshStandardMaterial({ color, roughness: rough });

export function buildVip(id) {
  const v = VIP[id];
  const g = new T.Group();
  g.name = `vip:${id}`;
  const cloth = m(v.look.colour, 0.75), skin = m('#c8ae94', 0.6), accent = m(v.look.accent, 0.5);
  const add = (geo, mat, x, y, z) => { const o = new T.Mesh(geo, mat); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; };
  add(new T.CapsuleGeometry(0.17, 0.36, 4, 10), cloth, 0, 0.42, 0);
  add(new T.BoxGeometry(0.34, 0.14, 0.42), cloth, 0, 0.1, 0.17);
  for (const sx of [-0.09, 0.09]) add(new T.CylinderGeometry(0.05, 0.045, 0.42, 8), cloth, sx, -0.15, 0.36);
  add(new T.BoxGeometry(0.36, 0.05, 0.1), accent, 0, 0.62, 0.11);
  const head = add(new T.SphereGeometry(0.105, 14, 10), skin, 0, 0.82, 0.02);
  head.scale.set(0.92, 1.12, 1);
  const hair = v.look.hair;
  if (hair === 'bob') {
    const h = add(new T.SphereGeometry(0.128, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), m('#111111', 0.4), 0, 0.84, -0.005);
    h.scale.set(1, 1.05, 1.02);
    add(new T.CylinderGeometry(0.128, 0.13, 0.12, 16, 1, true, Math.PI * 0.32, Math.PI * 1.36), m('#111111', 0.4), 0, 0.78, -0.005);
  } else if (hair === 'long') {
    add(new T.SphereGeometry(0.12, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), m('#d8b25a', 0.5), 0, 0.86, 0);
    add(new T.BoxGeometry(0.22, 0.34, 0.06), m('#d8b25a', 0.5), 0, 0.7, -0.08);
  } else if (hair === 'slick') {
    add(new T.SphereGeometry(0.112, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2.4), m('#1c1c1c', 0.2), 0, 0.85, -0.01);
  } else if (hair === 'cap') {
    add(new T.SphereGeometry(0.115, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), accent, 0, 0.86, 0);
    add(new T.BoxGeometry(0.16, 0.015, 0.12), accent, 0, 0.87, 0.12);
  } else if (hair === 'grey') {
    add(new T.SphereGeometry(0.114, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2.2), m('#bdbdbd', 0.6), 0, 0.85, -0.01);
  }
  if (v.look.glasses) add(new T.BoxGeometry(0.17, 0.035, 0.02), m('#050505', 0.1), 0, 0.84, 0.105);
  // seated figures face the runway (+x for the left row)
  g.rotation.y = Math.PI / 2;
  return g;
}

export function buildFrontRow(seating) {
  const g = new T.Group();
  g.name = 'frontrow';
  seating.forEach((id, i) => {
    if (!id) return;
    const v = buildVip(id);
    v.position.copy(seatPosition(i));
    g.add(v);
  });
  return g;
}
