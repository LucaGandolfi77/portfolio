/* Builds what an hour looks like from the same data the simulation collides with: floors, walls and
   cornices with drawn surfaces, set pieces in instanced groups, torchlight baked into the vertices,
   and the moving parts of each mechanic. Everything made here is thrown away in dispose(). */
import * as T from '../../vendor/three.js';
import { LAYER, TILE, PICTURE, LOOKS } from './looks.js';
import { makeMaterial, shared } from './materials.js';
import { createSky, createHorizon, envFor } from './sky.js';
import { glowSprite } from '../engine/fx.js';
import { liquid, starFloor, createFlames, createRays, createDust } from './surfaces.js';

const CH = 34; // length of a chunk
const ALIAS = { column_hathor: 'column_papyrus', vase: 'jar', winged_sun: 'sundisk', skiff: 'skiff' };
const CARVED = new Set([0, 2, 3, 4, 5, 6, 9, 10, 12, 13]);
const hash = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
const noise = (x, z) => { const i = Math.floor(x), j = Math.floor(z), f = x - i, g = z - j, a = f * f * (3 - 2 * f), b = g * g * (3 - 2 * g); return (hash(i, j) * (1 - a) + hash(i + 1, j) * a) * (1 - b) + (hash(i, j + 1) * (1 - a) + hash(i + 1, j + 1) * a) * b; };

class Shell {
  constructor(torch) { this.torch = torch; this.chunks = new Map(); }
  chunk(x, z) { const k = `${Math.floor(x / CH)},${Math.floor(z / CH)}`; if (!this.chunks.has(k)) this.chunks.set(k, { pos: [], nor: [], uv: [], col: [], layer: [], torch: [], idx: [] }); return this.chunks.get(k); }
  /* corner o, edges u and v (vectors), n = normal; split into cells; uvf(point) -> [u, v]; shade(point) -> [r, g, b] */
  face(o, u, v, n, layer, uvf, shade, cell = 2, bend = null) {
    const lu = Math.hypot(...u), lv = Math.hypot(...v), nu = Math.max(1, Math.ceil(lu / cell)), nv = Math.max(1, Math.ceil(lv / cell));
    const at = (i, j) => { const a = i / nu, b = j / nv; return [o[0] + u[0] * a + v[0] * b, o[1] + u[1] * a + v[1] * b, o[2] + u[2] * a + v[2] * b]; };
    const bu = Math.max(1, Math.ceil(lu / CH)), bv = Math.max(1, Math.ceil(lv / CH));
    for (let p = 0; p < bu; p++) for (let q = 0; q < bv; q++) {
      const i0 = Math.floor(nu * p / bu), i1 = Math.floor(nu * (p + 1) / bu), j0 = Math.floor(nv * q / bv), j1 = Math.floor(nv * (q + 1) / bv);
      if (i1 <= i0 || j1 <= j0) continue;
      const m = at((i0 + i1) / 2, (j0 + j1) / 2), c = this.chunk(m[0], m[2]), base = c.pos.length / 3, w = i1 - i0 + 1;
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        let P = at(i, j); const t = uvf(P), s = shade(P);
        let N = n;
        if (bend) { const k = bend(P); P = [P[0] + n[0] * k, P[1] + (n[1] ? k : 0), P[2] + n[2] * k]; }
        c.pos.push(...P); c.nor.push(...N); c.uv.push(...t); c.col.push(...s); c.layer.push(layer); c.torch.push(...this.torch(P[0], P[1], P[2], n));
      }
      /* wind the triangles towards the normal */
      const cr = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], f = cr[0] * n[0] + cr[1] * n[1] + cr[2] * n[2] > 0;
      for (let j = 0; j < j1 - j0; j++) for (let i = 0; i < i1 - i0; i++) { const a = base + j * w + i, b = a + 1, d = a + w, e = d + 1; if (f) c.idx.push(a, b, e, a, e, d); else c.idx.push(a, e, b, a, d, e); }
    }
  }
  build(material, bend) {
    const g = new T.Group();
    for (const c of this.chunks.values()) {
      if (!c.idx.length) continue;
      const geo = new T.BufferGeometry(), f = (a, n) => new T.Float32BufferAttribute(a, n);
      geo.setAttribute('position', f(c.pos, 3)); geo.setAttribute('normal', f(c.nor, 3)); geo.setAttribute('uv', f(c.uv, 2)); geo.setAttribute('color', f(c.col, 3)); geo.setAttribute('layer', f(c.layer, 1)); geo.setAttribute('torch', f(c.torch, 3)); geo.setIndex(c.idx);
      if (bend) geo.computeVertexNormals();
      geo.computeBoundingSphere();
      const m = new T.Mesh(geo, material); m.receiveShadow = true; m.castShadow = true; g.add(m);
    }
    return g;
  }
}

const COL = { gold: [0.85, 0.5, 0.1], lapis: [0.06, 0.14, 0.5], carnelian: [0.6, 0.12, 0.04], cream: [0.85, 0.72, 0.5] };
const lay = m => LAYER[m] ?? 0;

export function createStage({ renderer, scene, lib, quality }) {
  let S = null;
  const matShell = makeMaterial('shell'), matProp = makeMaterial('baked'), matSway = makeMaterial('baked', { sway: true, params: { side: T.DoubleSide } }), matLoose = makeMaterial('actor');
  const sun = new T.DirectionalLight(0xffffff, 3), hemi = new T.HemisphereLight(0xffffff, 0x444444, 1), spark = new T.PointLight(0xffc070, 0, 13, 1.6);
  sun.castShadow = true; sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.05; sun.shadow.camera.near = 5; sun.shadow.camera.far = 110;
  scene.add(sun, sun.target, hemi, spark);

  function build(z, J) {
    dispose();
    const L = LOOKS[z.look] || LOOKS.shore, group = new T.Group(), dyn = [], lights = [];
    for (const l of z.lights) { const c = new T.Color(l.c); lights.push({ x: l.x, y: l.y, z: l.z, r: l.r, c: [c.r * l.i * 0.1, c.g * l.i * 0.1, c.b * l.i * 0.1] }); }
    for (const b of z.braziers) lights.push({ x: b.x, y: (b.y || 0) + 1.7, z: b.z, r: 17, c: [1.7, 0.8, 0.25] });
    const torch = (x, y, zz, n) => {
      let r = 0, g = 0, b = 0;
      for (const l of lights) { const dx = l.x - x, dy = l.y - y, dz = l.z - zz, d2 = dx * dx + dy * dy + dz * dz; if (d2 > l.r * l.r) continue; const d = Math.sqrt(d2) || 1, k = (1 - d / l.r) ** 2 * (n ? Math.max(0.12, 0.25 + 0.75 * (dx * n[0] + dy * n[1] + dz * n[2]) / d) : 0.75) / (0.6 + d * 0.16); r += l.c[0] * k; g += l.c[1] * k; b += l.c[2] * k; }
      return [r, g, b];
    };
    const sh = new Shell(torch), rough = new Shell(torch), below = z.below, base = below.y - 0.6;
    const walls = z.walls.filter(w => !w.hidden);
    const grime = (x, zz) => { let k = 0.86 + 0.28 * noise(x * 0.22, zz * 0.22); for (const w of walls) { const dx = Math.max(w.minX - x, 0, x - w.maxX), dz = Math.max(w.minZ - zz, 0, zz - w.maxZ), d = Math.hypot(dx, dz); if (d < 1.6) k *= 0.62 + 0.38 * d / 1.6; } return [k, k, k]; };

    /* floors that move, vanish or depend on something are separate meshes */
    const area = f => (f.maxX - f.minX) * (f.maxZ - f.minZ), order = z.floors.map((f, i) => i).sort((a, b) => area(z.floors[b]) - area(z.floors[a]));
    const rank = []; order.forEach((i, k) => { rank[i] = k * 0.0025; });
    const slab = (shell, f, dy = 0, skirt = base) => {
      const l = lay(f.mat), s = TILE[l], w = f.maxX - f.minX, d = f.maxZ - f.minZ, uvf = p => [p[0] / s, p[2] / s];
      if (f.y1 !== f.y0 && f.stairs !== false) {
        const n = Math.max(1, Math.round(Math.abs(f.y1 - f.y0) / 0.2)), ax = f.axis === 'x';
        for (let i = 0; i < n; i++) {
          const up = f.y1 > f.y0, y = f.y0 + (f.y1 - f.y0) * (up ? i + 1 : i) / n, y2 = f.y0 + (f.y1 - f.y0) * (up ? i : i + 1) / n, a = i / n, b = (i + 1) / n;
          const x0 = ax ? f.minX + w * a : f.minX, x1 = ax ? f.minX + w * b : f.maxX, z0 = ax ? f.minZ : f.minZ + d * a, z1 = ax ? f.maxZ : f.minZ + d * b;
          shell.face([x0, y, z0], [x1 - x0, 0, 0], [0, 0, z1 - z0], [0, 1, 0], l, uvf, () => (i % 2 ? [0.95, 0.95, 0.95] : [0.82, 0.82, 0.82]), 3);
          const e = up ? a : b;
          if (ax) shell.face([f.minX + w * e, y2, f.minZ], [0, y - y2, 0], [0, 0, d], [up ? -1 : 1, 0, 0], l, p => [p[2] / s, p[1] / s], () => [0.6, 0.6, 0.6], 4);
          else shell.face([f.minX, y2, f.minZ + d * e], [0, y - y2, 0], [w, 0, 0], [0, 0, up ? -1 : 1], l, p => [p[0] / s, p[1] / s], () => [0.6, 0.6, 0.6], 4);
          for (const q of [0, 1]) ax ? shell.face([x0, base, q ? f.maxZ : f.minZ], [x1 - x0, 0, 0], [0, y - base, 0], [0, 0, q ? 1 : -1], l, p => [p[0] / s, p[1] / s], () => [0.7, 0.7, 0.7], 6) : shell.face([q ? f.maxX : f.minX, base, z0], [0, 0, z1 - z0], [0, y - base, 0], [q ? 1 : -1, 0, 0], l, p => [p[2] / s, p[1] / s], () => [0.7, 0.7, 0.7], 6);
        }
        return;
      }
      const y = f.y0 + dy;
      shell.face([f.minX, y, f.minZ], [w, 0, 0], [0, 0, d], [0, 1, 0], l, uvf, p => grime(p[0], p[2]), 1.7);
      const sl = l === 1 || l === 15 ? 11 : l, ss = TILE[sl], dark = p => { const k = 0.35 + 0.55 * Math.max(0, Math.min(1, (p[1] - skirt) / Math.max(0.5, y - skirt))); return [k, k, k]; };
      for (const [o, u, n, c] of [[[f.minX, skirt, f.minZ], [w, 0, 0], [0, 0, -1], 0], [[f.minX, skirt, f.maxZ], [w, 0, 0], [0, 0, 1], 0], [[f.minX, skirt, f.minZ], [0, 0, d], [-1, 0, 0], 2], [[f.maxX, skirt, f.minZ], [0, 0, d], [1, 0, 0], 2]]) shell.face(o, u, [0, y - skirt, 0], n, sl, p => [p[c] / ss, -p[1] / ss], dark, 5);
      if (f.ceil) { const cl = lay(f.ceilMat || 'stars'), cs = TILE[cl]; shell.face([f.minX, f.ceil, f.minZ], [w, 0, 0], [0, 0, d], [0, -1, 0], cl, p => [p[0] / cs, p[2] / cs], () => [0.9, 0.9, 0.9], 2.5); }
    };
    const loose = (fill, o = {}) => { const s = new Shell(torch); fill(s); const g = s.build(matShell); g.userData = o; group.add(g); return g; };
    z.floors.forEach((f, i) => {
      if (f.star || (f.id && z.mech.some(m => m.kind === 'pulse' && m.spans.some(s => s.id === f.id)))) {
        const w = f.maxX - f.minX, d = f.maxZ - f.minZ, m = new T.Mesh(new T.PlaneGeometry(w, d), starFloor()); m.rotation.x = -Math.PI / 2; m.position.set((f.minX + f.maxX) / 2, f.y0 + 0.02, (f.minZ + f.maxZ) / 2); m.material.uniforms.size.value.set(w, d); group.add(m);
        dyn.push((dt, J) => { let k = 1; for (const q of J.mech) if (q.kind === 'pulse') { const s = q.f.find(s => s.id === f.id); if (s) k = s.k; } m.visible = k > 0.02; m.material.uniforms.k.value = k; m.material.uniforms.uTime.value = shared.uTime.value; });
      } else if (f.id || f.when) {
        const g = loose(s => slab(s, f, 0.004, f.y0 - 0.5));
        const y0 = f.y0; dyn.push((dt, J) => { const q = J.world.floors[i]; g.visible = !q.off; g.position.y = q.y0 - y0; });
      } else slab(sh, f, rank[i]);
    });

    /* walls */
    const wall = (shell, w) => {
      const l = lay(w.mat), y0 = w.y || 0, h = w.h, y1 = y0 + h, W = w.maxX - w.minX, D = w.maxZ - w.minZ, wild = l === 11 || l === 14;
      const pic = PICTURE.has(l), ph = pic ? Math.min(h, 4.5) : 0;
      const bend = wild ? P => (P[1] <= y0 + 0.05 ? 0 : (noise(P[0] * 0.55 + P[1] * 0.3, P[2] * 0.55 + P[1] * 0.45) - 0.35) * 0.55) : null;
      const sides = [[[w.minX, w.minZ], [W, 0, 0], [0, 0, -1], 0], [[w.minX, w.maxZ], [W, 0, 0], [0, 0, 1], 0], [[w.minX, w.minZ], [0, 0, D], [-1, 0, 0], 2], [[w.maxX, w.minZ], [0, 0, D], [1, 0, 0], 2]];
      for (const [o, u, n, c] of sides) {
        const plain = pic ? 0 : l, s = TILE[plain], fade = p => { const q = Math.min(1, (p[1] - y0) / 2.2), k = (0.55 + 0.45 * q) * (0.9 + 0.2 * noise(p[0] * 0.3 + p[2] * 0.3, p[1] * 0.4)); return [k, k, k]; };
        if (pic) { const a = c ? W * 0 + 1 : 0; void a; shell.face([o[0], y0, o[1]], u, [0, ph, 0], n, l, p => [(p[c] - (c ? w.minZ : w.minX)) / 4.5, (y0 + 4.5 - p[1]) / 4.5], fade, 2.2); if (h > ph) shell.face([o[0], y0 + ph, o[1]], u, [0, h - ph, 0], n, 0, p => [p[c] / s, -p[1] / s], fade, 2.4); } else shell.face([o[0], y0, o[1]], u, [0, h, 0], n, l, p => [p[c] / s + (c ? 0.37 : 0), -p[1] / s], fade, wild ? 1.1 : 2.2, bend);
      }
      const s = TILE[l === 1 ? 1 : pic ? 0 : l];
      shell.face([w.minX, y1, w.minZ], [W, 0, 0], [0, 0, D], [0, 1, 0], pic ? 0 : l, p => [p[0] / s, p[2] / s], () => [0.9, 0.9, 0.9], 3, bend);
      /* a cavetto cornice with a painted roll */
      if (h >= 3.4 && CARVED.has(l) && w.trim !== false) {
        const prof = [[0.0, -0.62, 'gold'], [0.10, -0.55, 'carnelian'], [0.0, -0.48, 'lapis'], [0.06, -0.30, 'lapis'], [0.20, -0.10, 'cream'], [0.36, 0.0, 'gold'], [0.36, 0.16, 'gold']];
        for (const [o, u, n, c] of sides) for (let i = 0; i + 1 < prof.length; i++) {
          const [a0, b0, k] = prof[i], [a1, b1] = prof[i + 1], ex = 0.36, uu = c ? [0, 0, D + ex * 2] : [W + ex * 2, 0, 0], oo = [o[0] + n[0] * a0 - (c ? 0 : ex), y1 + b0, o[1] + n[2] * a0 - (c ? ex : 0)], vv = [n[0] * (a1 - a0), b1 - b0, n[2] * (a1 - a0)], nn = [n[0] * (b1 - b0), -(a1 - a0), n[2] * (b1 - b0)], q = Math.hypot(...nn);
          shell.face(oo, uu, vv, nn.map(v => v / q), 0, p => [p[c] / 5, p[1] / 5], () => { const f = COL[k]; return [f[0] * 1.9, f[1] * 1.9, f[2] * 1.9]; }, 4);
        }
        shell.face([w.minX - 0.36, y1 + 0.16, w.minZ - 0.36], [W + 0.72, 0, 0], [0, 0, D + 0.72], [0, 1, 0], 0, p => [p[0] / 5, p[2] / 5], () => [0.95, 0.95, 0.95], 4);
      }
    };
    z.walls.forEach((w, i) => {
      if (w.hidden) return;
      if (w.when || w.id) { const g = loose(s => wall(s, w)); dyn.push((dt, J) => { g.visible = !J.world.boxes[i].off; }); } else wall(w.mat === 'cliff' || w.mat === 'cave' ? rough : sh, w);
    });
    group.add(sh.build(matShell), rough.build(matShell, true));

    /* ground beyond the edges */
    const cx = (z.bounds.minX + z.bounds.maxX) / 2, cz = (z.bounds.minZ + z.bounds.maxZ) / 2, big = Math.max(260, z.bounds.maxZ - z.bounds.minZ + 260);
    const fluids = [];
    if (below.kind !== 'void') {
      const geo = new T.PlaneGeometry(big, big, 1, 1); geo.rotateX(-Math.PI / 2); geo.translate(cx, below.y, cz);
      if (['river', 'water', 'lava', 'gold'].includes(below.kind)) { const m = new T.Mesh(geo, liquid(below.kind === 'river' ? 'gold' : below.kind, L, { opacity: 0.94 })); group.add(m); fluids.push(m); } else {
        const l = lay(below.kind), s = TILE[l], p = geo.attributes.position, n = p.count, uv = [], lr = [], c = [], t = []; for (let i = 0; i < n; i++) { uv.push(p.getX(i) / s, p.getZ(i) / s); lr.push(l); c.push(0.85, 0.85, 0.85); t.push(0, 0, 0); }
        geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); geo.setAttribute('layer', new T.Float32BufferAttribute(lr, 1)); geo.setAttribute('color', new T.Float32BufferAttribute(c, 3)); geo.setAttribute('torch', new T.Float32BufferAttribute(t, 3)); group.add(new T.Mesh(geo, matShell));
      }
    }
    for (const r of z.waters) {
      const geo = new T.PlaneGeometry(r.maxX - r.minX, r.maxZ - r.minZ); geo.rotateX(-Math.PI / 2);
      const m = new T.Mesh(geo, liquid('water', L)); m.position.set((r.minX + r.maxX) / 2, z.waterY ?? 0, (r.minZ + r.maxZ) / 2); m.renderOrder = 2; group.add(m); fluids.push(m); dyn.push((dt, J) => { m.position.y = J.world.waterY; });
    }
    for (const m of fluids) dyn.push(() => { m.material.uniforms.uTime.value = shared.uTime.value; });

    /* set pieces, instanced by kind and chunk */
    const flames = createFlames(); group.add(flames.mesh);
    const flame = (x, y, zz, s, c) => { const f = { x, y, z: zz, s, c, off: false }; flames.list.push(f); return f; };
    const buckets = new Map(), M = new T.Matrix4(), Q = new T.Quaternion(), V = new T.Vector3(), SC = new T.Vector3(), UP = new T.Vector3(0, 1, 0);
    const place = (model, x, y, zz, rot = 0, s = 1) => { const k = `${model}|${Math.floor(x / CH)},${Math.floor(zz / CH)}`; if (!buckets.has(k)) buckets.set(k, []); buckets.get(k).push([x, y, zz, rot, s]); };
    for (const p of z.pieces) {
      const m = ALIAS[p.model] || p.model;
      if (!lib.props[m]) { console.warn('no prop', m); continue; }
      if (p.when) { const o = prop(m); o.position.set(p.x, p.y, p.z); o.rotation.y = p.rot; o.scale.setScalar(p.s); dyn.push((dt, J) => { o.visible = J.when(p.when); }); continue; }
      place(m, p.x, p.y, p.z, p.rot, p.s);
      if (m === 'lamp') flame(p.x, p.y + 1.5 * p.s, p.z, 0.34);
      if (m === 'furnace') flame(p.x + Math.sin(p.rot) * 1.1, p.y + 0.35, p.z + Math.cos(p.rot) * 1.1, 1.1);
    }
    for (const b of z.braziers) { place('brazier', b.x, b.y || 0, b.z, 0, 1); const f = flame(b.x, (b.y || 0) + 1.02, b.z, 1.15); dyn.push((dt, J) => { const on = J.state.flags[`lit_${b.id}`]; f.s = on ? 1.2 : 0.4; f.c = on ? [1.1, 1, 0.8] : [0.4, 0.6, 1]; }); }
    for (const [k, list] of buckets) {
      const model = k.split('|')[0], sway = model === 'palm' || model === 'reeds' || model === 'barley', src = lib.props[model], geo = src.clone(), t = new Float32Array(list.length * 3);
      const im = new T.InstancedMesh(geo, sway ? matSway : matProp, list.length);
      list.forEach(([x, y, zz, rot, s], i) => { im.setMatrixAt(i, M.compose(V.set(x, y, zz), Q.setFromAxisAngle(UP, rot), SC.setScalar(s))); t.set(torch(x, y + 1.6, zz, null), i * 3); });
      geo.setAttribute('torch', new T.InstancedBufferAttribute(t, 3)); im.computeBoundingSphere();
      im.castShadow = !['reeds', 'barley', 'lotus_pads', 'rubble', 'bones'].includes(model); im.receiveShadow = true; group.add(im);
    }
    function prop(name, o = {}) { const m = new T.Mesh(lib.props[name], o.mat || matLoose); m.castShadow = true; m.receiveShadow = true; group.add(m); return m; }

    /* gates */
    for (const g of z.gates) {
      const m = prop('gate'); m.scale.set(g.w / 4.4, 1, 1); m.rotation.y = g.rot; m.userData.y = 0;
      const y0 = g.y || 0; let k = J.world.gates[g.id].off ? 1 : 0;
      dyn.push((dt, J) => { const want = J.world.gates[g.id].off ? 1 : 0; k += Math.max(-dt * 0.9, Math.min(dt * 0.55, want - k)); m.position.set(g.x, y0 + k * 4.35, g.z); m.visible = k < 0.995; });
    }

    /* things to pick up: they float and glow */
    for (const q of z.pickups) {
      const model = { heart_scarab_30b: 'scarab', clay_scarab: 'scarab' }[q.model] || (lib.props[q.model] ? q.model : 'jar'), m = prop(model); m.castShadow = false;
      const gl = glowSprite(model === 'shard' ? 0x80d8ff : 0xffc860, 1.5, 0.5); group.add(gl);
      dyn.push((dt, J) => { m.visible = !J.state.pickups.includes(q.id) && !(q.if && !J.when(q.if)); gl.visible = m.visible; if (!m.visible) return; const t = shared.uTime.value; gl.position.set(q.x, (q.y || 0) + 0.75, q.z); gl.material.opacity = 0.35 + 0.15 * Math.sin(t * 3); m.position.set(q.x, (q.y || 0) + 0.5 + Math.sin(t * 2 + q.x) * 0.09, q.z); m.rotation.y = t * 0.9; m.scale.setScalar(model === 'scarab' ? 1.7 : model === 'shard' ? 1.5 : 1.1); });
    }
    if (z.reads.some(q => !q.bare)) { const list = z.reads.filter(q => !q.bare), geo = lib.props.stele.clone(), t = new Float32Array(list.length * 3), im = new T.InstancedMesh(geo, matProp, list.length); list.forEach((q, i) => { im.setMatrixAt(i, M.compose(V.set(q.x, q.y || 0, q.z), Q.setFromAxisAngle(UP, q.yaw || 0), SC.setScalar(1))); t.set(torch(q.x, (q.y || 0) + 1, q.z, null), i * 3); }); geo.setAttribute('torch', new T.InstancedBufferAttribute(t, 3)); im.castShadow = true; im.receiveShadow = true; group.add(im); }

    if (z.rays.length && quality.rays) group.add(createRays(z.rays, L));
    const dust = createDust(quality.dust, L.dust); group.add(dust);
    const sky = createSky(L); scene.add(sky);
    const hz = createHorizon(L, z.bounds); group.add(hz);
    scene.add(group);

    S = { z, L, group, sky, dust, dyn, flames, torch, prop, flame, place, fluids, env: null, wind: new T.Vector3(), far: L.far };
    mechanics(J);
    scene.fog = new T.FogExp2(L.fog, L.fogD);
    scene.background = null;
    scene.environment = envFor(renderer, z.look, L); scene.environmentIntensity = L.env;
    sun.color.set(L.sun); sun.intensity = L.sunI; hemi.color.set(L.sky); hemi.groundColor.set(L.earth); hemi.intensity = L.hemi * 1.25;
    shared.uRim.value.set(L.rim); shared.uRimI.value = L.rimI; shared.uStoneLayer.value = L.stone;
    S.dir = new T.Vector3(...L.dir).normalize();
    return S;
  }

  /* moving parts */
  function mechanics(J) {
    const { prop, flame, dyn, group, z, L } = S;
    if (z.weighing) { const w = z.weighing, g = S.scales = new T.Group(); g.position.set(w.x, w.y || 0, w.z); g.rotation.y = Math.PI; g.scale.setScalar(w.s || 1.5); group.add(g); const b = prop('scales_beam'); g.add(b); b.position.y = 3.05; for (const s of [-1.7, 1.7]) { const q = prop('scales_pan'); g.add(q); q.position.set(s, 2.99, 0); } }
    for (const m of J.mech) {
      if (m.kind === 'deck') { const o = prop(m.model || 'skiff'); if (m.turned) o.rotation.y = Math.PI / 2; dyn.push(() => { const t = shared.uTime.value; o.position.set(m.x, (m.y ?? 0) - (m.model === 'serpent_barque' || m.model === 'barque' ? 0.22 : 0.3) + Math.sin(t * 1.4) * 0.03, m.z); o.rotation.z = Math.sin(t * 0.9) * 0.012; }); }
      if (m.kind === 'lamps') m.spots.forEach((s, i) => { const o = prop(m.model || 'star_lamp'); o.position.set(s.x, s.y || 0, s.z); const top = m.model === 'brazier' ? 1.02 : 1.35, f = flame(s.x, (s.y || 0) + top, s.z, 0.8, m.tint || [0.8, 0.95, 1.2]); dyn.push(() => { f.off = !m.lit[i]; }); });
      if (m.kind === 'sluice') for (const w of m.wheels) { const o = prop('sluice'); o.position.set(w.x, w.y || 0, w.z); let a = 0; dyn.push(dt => { if (m.y !== m.levels[m.level]) a += dt * 2.4; o.rotation.y = a; }); }
      if (m.kind === 'quicksand') for (const r of m.rects) {
        const w = r.maxX - r.minX, d = r.maxZ - r.minZ, g = new T.PlaneGeometry(w, d); g.rotateX(-Math.PI / 2);
        const q = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, fog: true, uniforms: T.UniformsUtils.merge([T.UniformsLib.fog, { t: { value: 0 }, s: { value: new T.Vector2(w, d) }, c: { value: new T.Color(L.earth) } }]), vertexShader: 'varying vec2 vP;\n#include <fog_pars_vertex>\nvoid main(){ vP = uv; vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}', fragmentShader: 'uniform float t; uniform vec2 s; uniform vec3 c; varying vec2 vP;\n#include <fog_pars_fragment>\nvoid main(){ vec2 p = vP * s; vec2 e = min(p, s - p); float a = smoothstep(0.0, 0.9, min(e.x, e.y)); vec2 q = p - s * 0.5; float r = length(q), an = atan(q.y, q.x); float w = 0.5 + 0.5 * sin(r * 3.2 - an * 2.0 + t * 1.6) ; float w2 = 0.5 + 0.5 * sin(p.x * 2.3 + sin(p.y * 1.7 + t) * 1.4 + t * 0.7); gl_FragColor = vec4(c * (0.42 + 0.5 * w * w2), a * 0.85);\n#include <colorspace_fragment>\n#include <fog_fragment>\n}' })); q.position.set((r.minX + r.maxX) / 2, (r.y || 0) + 0.035, (r.minZ + r.maxZ) / 2); group.add(q); dyn.push(() => { q.material.uniforms.t.value = shared.uTime.value; });
      }
      if (m.kind === 'moulds') for (const s of m.list) { if (!s.e) continue; const o = prop('mould'); o.position.set(s.x, s.y || 0, s.z); o.rotation.y = s.yaw ?? Math.PI; dyn.push(() => { const e = s.e; if (!e) { o.visible = false; return; } o.visible = e.alive || e.t < 1; const k = e.alive ? 1 : Math.max(0, 1 - e.t); o.scale.set(1 + (1 - k) * 0.2, Math.max(0.02, k), 1 + (1 - k) * 0.2); o.position.x = s.x + (e.shake > 0 ? Math.sin(e.shake * 60) * 0.05 : 0); if (e.shake > 0) e.shake -= 0.016; }); }
      if (m.kind === 'light') {
        for (const q of m.mir) { const st = prop('mirror'), di = prop('mirror_disc'); st.visible = !q.block; dyn.push(() => { st.position.set(q.x, q.y || 0, q.z); di.position.set(q.x, (q.y || 0) + (q.block ? 2.45 : 1.55), q.z); di.rotation.y = q.shown; }); }
        const cryM = m.cry.map(c => { const o = prop('crystal', { mat: makeMaterial('actor') }); o.position.set(c.x, c.y || 0, c.z); dyn.push(() => { o.material.userData.u.uGlow.value = c.lit ? 3 : 0.15; }); return o; }); S.own ??= []; for (const o of cryM) S.own.push(o.material);
        const N = 14, beams = [];
        for (let i = 0; i < N; i++) { const b = new T.Mesh(new T.CylinderGeometry(1, 1, 1, 10, 1, true), new T.MeshBasicMaterial({ color: 0xffd890, transparent: true, opacity: 0.42, blending: T.AdditiveBlending, depthWrite: false, fog: false })); b.rotation.order = 'YXZ'; b.renderOrder = 4; b.visible = false; group.add(b); beams.push(b); }
        dyn.push(() => { for (let i = 0; i < N; i++) { const a = m.pts[i], c = m.pts[i + 1], b = beams[i]; b.visible = !!(a && c); if (!b.visible) continue; const l = Math.hypot(c.x - a.x, c.z - a.z), r = 0.085 + 0.012 * Math.sin(shared.uTime.value * 9 + i); b.position.set((a.x + c.x) / 2, (m.y ?? 0) + 1.55, (a.z + c.z) / 2); b.scale.set(r, l, r); b.rotation.set(Math.PI / 2, Math.atan2(c.x - a.x, c.z - a.z), 0); } });
        const src = m.source; if (src.window !== false) { const w = prop('sundisk'); w.scale.setScalar(0.55); w.position.set(src.x, (m.y ?? 0) + 1.55, src.z); w.rotation.y = src.dir; }
      }
      if (m.kind === 'blocks') { for (const b of m.list) { const o = prop('block'); dyn.push(() => o.position.set(b.sx, m.y || 0, b.sz)); } for (const q of m.plates || []) { const o = prop('plate'); o.position.set(q.x, m.y || 0, q.z); } if (m.reset) { const o = prop('sluice'); o.position.set(m.reset.x, m.y || 0, m.reset.z); } }
      if (m.kind === 'altars') { const im = new T.InstancedMesh(lib.props.altar.clone(), matProp, m.spots.length), M = new T.Matrix4(), t = new Float32Array(m.spots.length * 3); m.spots.forEach((a, i) => { im.setMatrixAt(i, M.makeRotationY(a.yaw || 0).setPosition(a.x, a.y || 0, a.z)); t.set(S.torch(a.x, (a.y || 0) + 1, a.z, null), i * 3); const f = flame(a.x, (a.y || 0) + 0.98, a.z, 0.42, [1, 1, 0.9]); dyn.push(() => { f.off = !J.state.altars.includes(a.i); }); }); im.geometry.setAttribute('torch', new T.InstancedBufferAttribute(t, 3)); im.castShadow = im.receiveShadow = true; im.computeBoundingSphere(); group.add(im); }
      if (m.kind === 'geysers') for (const h of m.vents) { const o = prop('vent'); o.position.set(h.x, h.y || 0, h.z); o.scale.setScalar(h.r / 1.05); const f = flame(h.x, (h.y || 0) + 0.05, h.z, 0.3); dyn.push((dt, J) => { const ph = ((J.time + h.offset) % h.period + h.period) % h.period, quiet = m.flag && J.flag(m.flag); f.off = quiet; f.s = ph < 0.35 ? h.r * 3.4 : ph > h.period - 1 ? 0.5 + (ph - h.period + 1) * 1.2 : 0.25; }); }
      if (m.kind === 'barque') { const o = prop('barque'); o.position.set(m.x, m.y ?? 0, m.z); if (m.rot) o.rotation.y = m.rot; dyn.push(() => { const t = shared.uTime.value; o.position.y = (m.y ?? 0) + Math.sin(t * 0.8) * 0.06; o.rotation.z = Math.sin(t * 0.6) * 0.02 + (m.shake > 0 ? Math.sin(m.shake * 50) * 0.02 : 0); if (m.shake > 0) m.shake -= 0.016; }); }
    }
    void z;
  }

  let shT = 0;
  function update(dt, J, camera, focus) {
    if (!S) return;
    shared.uTime.value += dt;
    shared.uFlicker.value = 0.93 + 0.05 * Math.sin(shared.uTime.value * 11) + 0.04 * Math.sin(shared.uTime.value * 23.7);
    for (const f of S.dyn) f(dt, J);
    S.flames.sync();
    S.sky.position.copy(camera.position); S.sky.userData.u.uTime.value = shared.uTime.value;
    const storm = J.mech.find(m => m.kind === 'storm'), k = storm?.inside !== undefined ? storm.k || 0 : 0, u = S.dust.userData.u;
    u.cam.value.copy(camera.position); u.k.value += (k - u.k.value) * Math.min(1, dt * 3); u.px.value = renderer.getPixelRatio();
    S.wind.x += (storm?.dx || 0) * k * dt * 16; S.wind.z += (storm?.dz || 0) * k * dt * 16; u.wind.value.copy(S.wind);
    scene.fog.density = S.L.fogD * (1 + u.k.value * 1.9);
    /* the shadow follows whoever is walking, in steps of a texel */
    const R = quality.shadowR || 24, tx = (R * 2) / sun.shadow.mapSize.x * 4, fx = Math.round(focus.x / tx) * tx, fz = Math.round(focus.z / tx) * tx;
    sun.target.position.set(fx, focus.y, fz); sun.position.set(fx + S.dir.x * 55, focus.y + Math.max(0.35, S.dir.y) * 55, fz + S.dir.z * 55);
    shT++; renderer.shadowMap.needsUpdate = quality.shadowsOn && ((quality.shadowEvery || 1) <= 1 || shT % quality.shadowEvery === 0);
    if (spark.intensity > 0) spark.intensity = Math.max(0, spark.intensity - dt * spark.userData.fall);
  }
  function burst(x, y, z, color, power = 30, life = 0.3) { spark.position.set(x, y, z); spark.color.set(color); spark.intensity = power; spark.userData.fall = power / life; }
  function setQuality(q) {
    quality = q;
    shared.uBump.value = q.bump ? 1 : 0;
    sun.castShadow = q.shadowsOn; sun.shadow.mapSize.setScalar(q.shadows); sun.shadow.map?.dispose(); sun.shadow.map = null;
    const c = sun.shadow.camera, R = q.shadowR || 24; c.left = c.bottom = -R; c.right = c.top = R; c.updateProjectionMatrix();
  }
  const KEEP = () => new Set(Object.values(lib.props || {}));
  function dispose() {
    if (!S) return;
    const keep = KEEP(), mats = new Set([matShell, matProp, matSway, matLoose]);
    S.group.traverse(o => { if (o.geometry && !keep.has(o.geometry)) o.geometry.dispose(); if (o.material && !mats.has(o.material)) o.material.dispose(); if (o.isInstancedMesh) o.dispose(); });
    S.sky.geometry.dispose(); S.sky.material.dispose(); S.group.removeFromParent(); S.sky.removeFromParent();
    S = null;
  }
  setQuality(quality);
  return { build, update, dispose, burst, setQuality, sun, get s() { return S; }, mats: { matShell, matProp, matSway, matLoose } };
}
