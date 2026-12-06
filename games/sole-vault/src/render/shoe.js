/* Builds a three.js sneaker from a catalogue entry. Used when no Blender .glb exists for the SKU,
 * and to recolour .glb shoes (materials are picked by zone name: upper, overlay, midsole, ...). */
import { T } from './stage.js';
import { shoeMaterial, markTexture, tagTexture } from './materials.js';
import { upperPatch, topCap, soleSlab, soleProfile, lacePoints, panelRanges, TOP_V, upperPoint, thetaOf } from './shoegeom.js';

const PATINA = '#e9d6a1';
const SAIL = '#efe6cf';

function geo({ pos, uv, idx }) {
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function merge(parts) {
  const pos = [], uv = [], idx = [];
  for (const p of parts) {
    const base = pos.length / 3;
    pos.push(...p.pos);
    uv.push(...p.uv);
    for (const i of p.idx) idx.push(i + base);
  }
  return { pos, uv, idx };
}

/** Zone materials for a sneaker with its flair applied. */
export function zoneMaterials(sneaker, flair = [], tier) {
  const c = sneaker.colors;
  const m = sneaker.materials;
  const icySole = m.sole === 'icy' || flair.includes('icy');
  const mid = flair.includes('patina') ? new T.Color(c.midsole).lerp(new T.Color(PATINA), 0.6).getStyle() : c.midsole;
  const soleKind = m.sole === 'gum' ? 'gum' : m.sole === 'rubber' ? 'rubber' : 'foam';
  const mats = {
    upper: shoeMaterial(m.upper, c.upper, { tier }),
    overlay: shoeMaterial(m.overlay, c.overlay, { tier }),
    midsole: shoeMaterial(soleKind === 'gum' ? 'rubber' : soleKind, mid, { tier }),
    outsole: icySole ? shoeMaterial('icy', c.outsole, { tier, icy: true }) : shoeMaterial(soleKind === 'gum' ? 'gum' : 'rubber', c.outsole, { tier }),
    lining: shoeMaterial('fabric', c.lining, { tier }),
    laces: shoeMaterial('fabric', flair.includes('sail') ? SAIL : c.laces, { tier }),
    accent: shoeMaterial('leather', c.accent, { tier }),
    metal: shoeMaterial('metal', '#c9c9c9', { tier }),
  };
  for (const mat of Object.values(mats)) mat.side = T.DoubleSide;
  return mats;
}

export function buildShoe(sneaker, sil, { flair = [], tier, brandMark = 'ring' } = {}) {
  const q = tier?.segments ?? 1;
  const mats = zoneMaterials(sneaker, flair, tier);
  const group = new T.Group();
  group.name = sneaker.sku;
  const add = (part, mat, name) => {
    const mesh = new T.Mesh(geo(part), mat);
    mesh.name = name;
    group.add(mesh);
    return mesh;
  };
  const nt = Math.round(64 * q), nv = Math.round(12 * q);

  // upper walls
  add(upperPatch(sil, 0, Math.PI * 2, 0, TOP_V, { nt, nv }), mats.upper, 'upper');
  // overlays, each a hair further out than the last
  const overlayParts = [];
  sil.panels.forEach((name, i) => {
    for (const [t0, t1, v0, v1] of panelRanges(sil, name)) {
      overlayParts.push(upperPatch(sil, t0, t1, v0, Math.min(v1, TOP_V), { off: 0.0035 + i * 0.0015, nt: Math.max(8, Math.round(nt * Math.abs(t1 - t0) / (Math.PI * 2))), nv: Math.max(3, Math.round(nv * (v1 - v0))) }));
    }
  });
  if (overlayParts.length) add(merge(overlayParts), mats.overlay, 'overlay');
  if (sil.toeCap) for (const [t0, t1, v0, v1] of panelRanges(sil, 'toecap')) add(upperPatch(sil, t0, t1, v0, v1, { off: 0.006, nt: 16, nv: 4 }), mats.midsole, 'toecap');
  if (sil.foxing) for (const [t0, t1, v0, v1] of panelRanges(sil, 'foxing')) add(upperPatch(sil, t0, t1, v0, v1, { off: 0.008, nt, nv: 1 }), mats.accent, 'foxing');

  // top: collar opening (lining, dipped), tongue, vamp
  const [o0, o1] = sil.opening;
  const lace1 = sil.laces[1];
  add(topCap(sil, o0, o1, -0.05), mats.lining, 'lining');
  add(topCap(sil, o1 - 0.01, lace1 + 0.04, 0.01 + sil.tongue * 0.5), mats.upper, 'tongue');
  add(topCap(sil, lace1 + 0.03, 0.995, 0.012), mats.upper, 'vamp');

  // collar padding ring
  if (sil.collarPad > 0.005) {
    const mid = (o0 + o1) / 2;
    const a = upperPoint(sil, thetaOf(o0), TOP_V);
    const b = upperPoint(sil, thetaOf(o1), TOP_V);
    const side = upperPoint(sil, thetaOf(mid), TOP_V);
    const ring = new T.Mesh(new T.TorusGeometry(1, sil.collarPad * 0.6, 8, Math.round(28 * q)), mats.upper);
    ring.name = 'collar';
    ring.rotation.x = Math.PI / 2;
    ring.scale.set((b[0] - a[0]) / 2 + 0.01, side[2] + 0.004, 1);
    ring.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 0.004, 0);
    ring.rotation.y = 0;
    ring.rotateOnWorldAxis(new T.Vector3(0, 0, 1), Math.atan2(b[1] - a[1], b[0] - a[0]));
    group.add(ring);
  }
  // tongue tab
  if (sil.tongue > 0.008) {
    const p = upperPoint(sil, thetaOf(o1), TOP_V);
    const tab = new T.Mesh(new T.CapsuleGeometry(0.035, 0.06, 4, 8), mats.upper);
    tab.name = 'tongue-tab';
    tab.scale.set(0.5, 1, 1.3 + sil.tongue * 6);
    tab.position.set(p[0] + 0.005, p[1] + sil.tongue * 0.6 + 0.01, 0);
    tab.rotation.z = 0.5;
    group.add(tab);
  }

  // soles
  const prof = (u) => soleProfile(sil, u);
  const s = sil.sole;
  add(soleSlab(sil, (u) => prof(u).outTop - 0.001, (u) => prof(u).top, { flare: s.flare, n: Math.round(64 * q), rows: 4 }), mats.midsole, 'midsole');
  add(soleSlab(sil, (u) => prof(u).bottom, (u) => prof(u).outTop, { flare: s.flare + 0.003, n: Math.round(64 * q), rows: 2, bevel: 0.003 }), mats.outsole, 'outsole');
  if (s.lugs) {
    const lug = new T.BoxGeometry(0.03, 0.014, 0.03);
    const spots = [];
    for (let u = 0.06; u < 0.96; u += 0.075) for (const z of [-0.7, 0, 0.7]) spots.push([u, z]);
    const inst = new T.InstancedMesh(lug, mats.outsole, spots.length);
    inst.name = 'lugs';
    const m = new T.Matrix4();
    spots.forEach(([u, k], i) => {
      const w = upperPoint(sil, thetaOf(u), 0)[2] * k;
      m.makeTranslation(u - 0.5, prof(u).bottom - 0.006, w);
      inst.setMatrixAt(i, m);
    });
    group.add(inst);
  }

  // laces and eyelets
  const pts = lacePoints(sil);
  if (pts.length) {
    const lace = new T.InstancedMesh(new T.CylinderGeometry(0.0065, 0.0065, 1, 6), mats.laces, pts.length * 2);
    lace.name = 'laces';
    const eyelets = new T.InstancedMesh(new T.TorusGeometry(0.009, 0.003, 4, 8), mats.metal, pts.length * 2);
    eyelets.name = 'eyelets';
    const m = new T.Matrix4();
    const q4 = new T.Quaternion();
    const up = new T.Vector3(0, 1, 0);
    let k = 0;
    pts.forEach((p, i) => {
      const next = pts[Math.min(i + 1, pts.length - 1)];
      for (const [A, B] of [[p.L, p.R], [p.R, next.L]]) {
        const a = new T.Vector3(...A), b = new T.Vector3(...B);
        if (i === pts.length - 1 && A === p.R) { b.copy(a).add(new T.Vector3(0.0, 0.002, -0.0001)); }
        const dir = b.clone().sub(a);
        const len = Math.max(0.0001, dir.length());
        q4.setFromUnitVectors(up, dir.normalize());
        const mid = a.clone().add(b).multiplyScalar(0.5);
        mid.y += 0.008;
        m.compose(mid, q4, new T.Vector3(1, len, 1));
        lace.setMatrixAt(k++, m);
      }
      [p.L, p.R].forEach((P, j) => {
        m.compose(new T.Vector3(P[0], P[1] + 0.002, P[2]), new T.Quaternion().setFromEuler(new T.Euler(Math.PI / 2, 0, 0)), new T.Vector3(1, 1, 1));
        eyelets.setMatrixAt(i * 2 + j, m);
      });
    });
    lace.count = k;
    group.add(lace, eyelets);
  }

  // heel tab
  const heel = upperPoint(sil, 0, TOP_V * 0.92, 0.004);
  const tab = new T.Mesh(new T.BoxGeometry(0.012, 0.07, 0.045), mats.accent);
  tab.name = 'heel-tab';
  tab.position.set(heel[0] - 0.006, heel[1] - 0.01, 0);
  group.add(tab);

  // brand mark on both sides (an invented glyph)
  const markMat = new T.MeshBasicMaterial({ map: markTexture(brandMark), color: new T.Color(sneaker.colors.accent), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 });
  for (const side of [1, -1]) {
    const th = side > 0 ? thetaOf(0.46) : Math.PI * 2 - thetaOf(0.46);
    const p = upperPoint(sil, th, 0.42, 0.012);
    const mark = new T.Mesh(new T.PlaneGeometry(0.085, 0.085), markMat);
    mark.name = 'mark';
    mark.position.set(p[0], p[1], p[2]);
    mark.rotation.y = side > 0 ? 0 : Math.PI;
    group.add(mark);
  }

  if (flair.includes('deadstock')) group.add(deadstockTag(pts));
  group.userData = { sku: sneaker.sku, procedural: true };
  return group;
}

function deadstockTag(pts) {
  const g = new T.Group();
  g.name = 'deadstock-tag';
  const anchor = pts[0] ? pts[0].L : [0, 0.25, 0.1];
  const string = new T.Mesh(new T.CylinderGeometry(0.0015, 0.0015, 0.07, 4), new T.MeshStandardMaterial({ color: 0xffffff }));
  string.position.set(anchor[0], anchor[1] - 0.03, anchor[2] + 0.01);
  string.rotation.z = 0.3;
  const card = new T.Mesh(new T.PlaneGeometry(0.07, 0.07), new T.MeshStandardMaterial({ map: tagTexture(), side: T.DoubleSide, roughness: 0.8 }));
  card.position.set(anchor[0] + 0.01, anchor[1] - 0.09, anchor[2] + 0.02);
  card.rotation.set(0, 0.2, 0.12);
  g.add(string, card);
  g.userData.swing = card;
  return g;
}

/** Recolours a Blender shoe by its zone names so colourways and flair still apply. */
export function dressGlb(root, sneaker, flair, tier) {
  const mats = zoneMaterials(sneaker, flair, tier);
  root.traverse((o) => {
    if (!o.isMesh) return;
    const zone = (o.material?.name || o.name || '').toLowerCase().replace(/[^a-z]/g, '');
    if (mats[zone]) o.material = mats[zone];
  });
  return root;
}
