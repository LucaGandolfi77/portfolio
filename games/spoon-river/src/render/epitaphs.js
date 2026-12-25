/* Epitaphs carved into the stones nearest to the player. A small pool of engraved plates is moved
 * from grave to grave, so 246 inscriptions cost only a handful of textures.
 */
import * as T from '../../vendor/three.js';

/** Where each monument model offers a flat face: x/y/z centre, width, height, forward tilt. */
const FACES = {
  headstone_arch: [0, 0.85, 0.119, 0.53, 0.58],
  headstone_gothic: [0, 0.9, 0.129, 0.47, 0.64],
  obelisk: [0, 0.86, 0.384, 0.45, 0.35],
  urn_weed: [0, 0.68, 0.444, 0.56, 0.54],
  boat_monument: [0, 0.56, 0.364, 0.78, 0.38],
  angel_pedestal: [0, 0.78, 0.457, 0.55, 0.41],
  fiddle_stone: [0, 0.4, 0.114, 0.7, 0.26],
  poet_pedestal: [0, 0.42, 0.404, 0.49, 0.25],
  celtic_cross_stone: [0, 0.68, 0.134, 0.54, 0.38],
  open_book_stone: [0, 0.56, 0.224, 0.58, 0.56],
  hill_arch: [0, 0.45, 0.565, 0.76, 0.52, 0.12],
};

const PX = 640; // pixels per metre of stone

function wrapLines(ctx, text, width) {
  const lines = [];
  let line = '';
  for (const word of text.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(next).width > width) { lines.push(line); line = word; } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

/** Fits the inscription into the plate: the name large, the rest smaller, a short rule between. */
function engrave(canvas, inscription, w, h) {
  canvas.width = Math.round(w * PX);
  canvas.height = Math.round(h * PX);
  const ctx = canvas.getContext('2d');
  const [name, ...rest] = inscription.split(' · ');
  const inner = canvas.width * 0.92;
  let size = Math.min(64, canvas.height * 0.24);
  let rows;
  let total;
  for (; size > 12; size -= 2) {
    rows = [];
    const add = (text, s) => {
      ctx.font = `600 ${s}px Georgia, 'Times New Roman', serif`;
      const lines = wrapLines(ctx, text, inner);
      for (const l of lines) rows.push({ text: l, size: s, wide: ctx.measureText(l).width > inner });
    };
    add(name, size);
    rows.push({ rule: true, size: size * 0.5 });
    for (const r of rest) add(r, size * 0.6);
    total = rows.reduce((s, r) => s + r.size * 1.18, 0);
    if (total <= canvas.height * 0.94 && !rows.some(r => r.wide)) break;
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  // a lit lower lip first, then the shadowed cut: the letters read as chiselled, not printed
  for (const [dx, dy, color] of [[1.6, 1.8, 'rgba(255,250,236,0.75)'], [0, 0, 'rgba(34,28,24,0.92)']]) {
    let y = (canvas.height - total) / 2;
    ctx.fillStyle = color;
    for (const r of rows) {
      const mid = y + r.size * 0.59;
      if (r.rule) ctx.fillRect(canvas.width * 0.36 + dx, mid + dy, canvas.width * 0.28, 2);
      else {
        ctx.font = `600 ${r.size}px Georgia, 'Times New Roman', serif`;
        ctx.fillText(r.text, canvas.width / 2 + dx, mid + dy);
      }
      y += r.size * 1.18;
    }
  }
}

export function createEpitaphs(scene, monuments, terrainHeight, { max, anisotropy = 1 }) {
  const candidates = monuments.filter(m => FACES[m.model]);
  const plates = [];
  for (let i = 0; i < max; i++) {
    const canvas = document.createElement('canvas');
    const mat = new T.MeshStandardMaterial({ transparent: true, roughness: 0.95, metalness: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const mesh = new T.Mesh(new T.PlaneGeometry(1, 1), mat);
    mesh.visible = false;
    mesh.receiveShadow = true;
    mesh.rotation.order = 'YXZ';
    scene.add(mesh);
    plates.push({ canvas, mesh, id: null });
  }
  let budget = max;

  function assign(plate, m) {
    const [fx, fy, fz, w, h, tilt = 0] = FACES[m.model];
    engrave(plate.canvas, m.stoneInscription, w, h);
    plate.mesh.material.map?.dispose(); // the canvas changed size: a fresh texture is required
    const tex = new T.CanvasTexture(plate.canvas);
    tex.colorSpace = T.SRGBColorSpace;
    tex.anisotropy = anisotropy;
    const first = !plate.mesh.material.map;
    plate.mesh.material.map = tex;
    if (first) plate.mesh.material.needsUpdate = true;
    const c = Math.cos(m.rotY), s = Math.sin(m.rotY);
    plate.mesh.position.set(m.x + fx * c + fz * s, terrainHeight(m.x, m.z) + fy, m.z - fx * s + fz * c);
    plate.mesh.rotation.set(tilt, m.rotY, 0);
    plate.mesh.scale.set(w, h, 1);
    plate.mesh.visible = true;
    plate.id = m.id;
  }

  return {
    setBudget(n) { budget = Math.min(max, n); },
    /** Re-carves at most one plate per call, so walking never stalls on a canvas upload. */
    update(px, pz) {
      const near = candidates
        .map(m => ({ m, d: (m.x - px) ** 2 + (m.z - pz) ** 2 }))
        .filter(o => o.d < 15 * 15)
        .sort((a, b) => a.d - b.d)
        .slice(0, budget);
      const wanted = new Set(near.map(o => o.m.id));
      const free = [];
      plates.forEach((p, i) => {
        if (p.id && !wanted.has(p.id)) { p.id = null; p.mesh.visible = false; }
        if (!p.id && i < budget) free.push(p);
      });
      const shown = new Set(plates.map(p => p.id));
      const next = near.find(o => !shown.has(o.m.id));
      if (next && free.length) assign(free[0], next.m);
    },
    get shown() { return plates.filter(p => p.id).map(p => p.id); },
  };
}
