/* A layer of tissue that can be cut along its slit and pulled open.
   Two halves share the cut line but not its vertices, so the lips are crisp;
   between them two walls show the thickness of the tissue. */
import * as T from '../../vendor/three.js';
import { slitToField, slitGape, slitPush, clamp } from '../sim/geom.js';

const R = 1.75, NU = 76, ROWS = [0, .012, .03, .055, .09, .14, .2, .28, .38, .5, .64, .8, 1, 1.25, 1.5, 1.78];

/** Blood tint shared by every tissue material. */
export function tissueMaterial({ map, normalMap, tint = 0xffffff, rough = .5, wet = .3, scale = 1, blood, vertexColors = false, planar = false }) {
  const m = new T.MeshStandardMaterial({ map, normalMap, color: tint, roughness: rough, metalness: 0, vertexColors });
  m.normalScale.set(scale, scale); m.userData.u = { uBlood: { value: blood || null }, uBK: { value: 0 }, uBC: { value: new T.Color(0x7a0710) }, uWet: { value: wet }, uPl: { value: new T.Vector4(0, 0, 0, 1) }, uFlush: { value: 0 } };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, m.userData.u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vF;uniform vec4 uPl;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvec4 wF=modelMatrix*vec4(position,1.);vF=wF.xy;')
      .replace('#include <uv_vertex>', planar ? '#include <uv_vertex>\n#ifdef USE_MAP\nvMapUv=(position.xy+uPl.xy)*uPl.w/3.24+.5;\n#endif\n#ifdef USE_NORMALMAP\nvNormalMapUv=(position.xy+uPl.xy)*uPl.w/3.24+.5;\n#endif' : '#include <uv_vertex>');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vF;uniform sampler2D uBlood;uniform float uBK;uniform vec3 uBC;uniform float uWet;uniform float uFlush;float gB;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        gB=uBK>0.?texture2D(uBlood,vF/2.5+.5).r*uBK:0.;float bm=smoothstep(.035,.16,gB);
        diffuseColor.rgb=mix(diffuseColor.rgb,uBC*(1.15-.5*clamp(gB*.6,0.,1.)),bm*.93);
        diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.05,.72,.70),uFlush);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.12,max(uWet*.6,smoothstep(.03,.14,gB)));')
      // cheap subsurface: light bleeds red past the terminator
      .replace('#include <opaque_fragment>', 'float sss=pow(1.-saturate(dot(normal,normalize(vViewPosition))),2.);outgoingLight+=diffuseColor.rgb*vec3(.34,.07,.04)*(.22+sss)*(1.-bm);\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => `tis${planar ? 1 : 0}`;
  return m;
}

export class Sheet {
  constructor(def, slit, h, mat, wallMat) {
    this.def = def; this.s = slit; this.h = h; this.g = new T.Group(); this.dimples = []; this.t = 0; this.raise = 0;
    this.build(mat); if (slit) this.buildWalls(wallMat);
  }
  build(mat) {
    const s = this.s, u = [], uv = [], base = [], idx = [], halves = s ? [1, -1] : [0], q = this.def, cr = Math.cos(q.texRot || 0), sr = Math.sin(q.texRot || 0);
    const put = (x, y, uu, d) => { base.push(x, y, this.h.at(x, y), uu, d); const X = x * cr + y * sr, Y = -x * sr + y * cr; uv.push(X / 3.24 + .5, Y / 3.24 + .5); };
    if (s) {
      this.nr = ROWS.length; this.nu = NU;
      // columns are denser over the cut
      const col = (i) => { const k = i / (NU - 1) * 2 - 1; return Math.sign(k) * (Math.abs(k) < .72 ? Math.abs(k) / .72 * (s.half + .02) : s.half + .02 + (Math.abs(k) - .72) / .28 * (R - s.half)); };
      halves.forEach((sd, hi) => { const o = hi * NU * this.nr; for (const r of ROWS) for (let i = 0; i < NU; i++) { const uu = col(i), p = slitToField(s, uu, r * sd); put(p.x, p.y, uu, r * sd || sd * 1e-5); } for (let j = 0; j < this.nr - 1; j++) for (let i = 0; i < NU - 1; i++) { const a = o + j * NU + i, b = a + 1, c = a + NU, d = c + 1; sd > 0 ? idx.push(a, b, d, a, d, c) : idx.push(a, d, b, a, c, d); } });
    } else {
      const n = 81; this.nu = n; this.nr = n; const H = 1.6;
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) put(-H + i / (n - 1) * 2 * H, -H + j / (n - 1) * 2 * H, 0, 9);
      for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i; idx.push(a, a + 1, a + n + 1, a, a + n + 1, a + n); }
    }
    this.base = new Float32Array(base); this.n = this.base.length / 5;
    const g = this.geo = new T.BufferGeometry(); this.pos = new Float32Array(this.n * 3); this.nor = new Float32Array(this.n * 3);
    g.setAttribute('position', new T.BufferAttribute(this.pos, 3).setUsage(T.DynamicDrawUsage)); g.setAttribute('normal', new T.BufferAttribute(this.nor, 3).setUsage(T.DynamicDrawUsage));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    this.mesh = new T.Mesh(g, mat); this.mesh.receiveShadow = true; this.mesh.castShadow = !!s; this.mesh.frustumCulled = false; this.g.add(this.mesh);
  }
  buildWalls(mat) {
    const NW = this.nw = 44, L = this.nl = 6, idx = [], col = []; const c = new T.Color();
    const pal = this.def.lips || ['#f2bda4', '#f5bf96', '#f0a884', '#dc7458', '#b63a33', '#7c1a1c'];
    for (let sd = 0; sd < 2; sd++) for (let l = 0; l < L; l++) for (let i = 0; i < NW; i++) { c.set(pal[l]); const j = .9 + .2 * (Math.sin(i * 12.9 + l * 78.2) * 43758.5 % 1); col.push(c.r * j, c.g * j, c.b * j); }
    for (let sd = 0; sd < 2; sd++) for (let l = 0; l < L - 1; l++) for (let i = 0; i < NW - 1; i++) { const a = (sd * L + l) * NW + i, b = a + 1, d = a + NW, e = d + 1; sd ? idx.push(a, b, e, a, e, d) : idx.push(a, e, b, a, d, e); }
    const g = this.wgeo = new T.BufferGeometry(); this.wp = new Float32Array(NW * L * 2 * 3);
    g.setAttribute('position', new T.BufferAttribute(this.wp, 3).setUsage(T.DynamicDrawUsage)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.setAttribute('normal', new T.BufferAttribute(new Float32Array(this.wp.length), 3)); g.setIndex(idx);
    this.wall = new T.Mesh(g, mat); this.wall.receiveShadow = true; this.wall.frustumCulled = false; this.g.add(this.wall);
  }
  /** Surface point after deformation; used for dots, bleeders, tool contact. */
  point(x, y, u, d, out) {
    const s = this.s; let X = x, Y = y, lift = 0;
    if (s && Math.abs(d) < 2) { const w = slitGape(s, u); if (w > 0) { const k = slitPush(d, w), c = Math.cos(s.rot), n = Math.sin(s.rot); X -= n * k; Y += c * k; lift = w * .32 * Math.exp(-Math.abs(d) / .09) - w * .10 * Math.exp(-Math.abs(d) / .5); } }
    out.x = X; out.y = Y; out.l = lift; return out;
  }
  bulge(x, y) { return this.z0 * Math.exp(-(x * x * .7 + y * y * .45)); }
  update(m, breathZ) {
    const { base: b, pos: p, n, nu } = this, o = { x: 0, y: 0, l: 0 }, def = this.def; this.z0 = breathZ * (def.breathK ?? 1);
    for (let i = 0, k = 0, q = 0; i < n; i++, k += 5, q += 3) {
      const x = b[k], y = b[k + 1]; this.point(x, y, b[k + 3], b[k + 4], o);
      let z = def.z + b[k + 2] * (def.hk ?? 1) + o.l + this.bulge(x, y);
      for (const e of this.dimples) { const r2 = (o.x - e.x) ** 2 + (o.y - e.y) ** 2; if (r2 < .2) z -= e.k * Math.exp(-r2 / e.r); }
      p[q] = o.x + m.x; p[q + 1] = o.y + m.y; p[q + 2] = z;
    }
    this.normals(nu); this.geo.attributes.position.needsUpdate = true; this.geo.attributes.normal.needsUpdate = true;
    if (this.wall) this.walls(m);
  }
  normals(nu) {
    const p = this.pos, N = this.nor, rows = this.nr, halves = this.s ? 2 : 1;
    for (let h = 0; h < halves; h++) { const sg = h ? -1 : 1; for (let j = 0; j < rows; j++) for (let i = 0; i < nu; i++) {
      const c = (h * rows + j) * nu + i, l = i ? c - 1 : c, r = i < nu - 1 ? c + 1 : c, d = j ? c - nu : c, u = j < rows - 1 ? c + nu : c;
      const ax = p[r * 3] - p[l * 3], ay = p[r * 3 + 1] - p[l * 3 + 1], az = p[r * 3 + 2] - p[l * 3 + 2], bx = (p[u * 3] - p[d * 3]) * sg, by = (p[u * 3 + 1] - p[d * 3 + 1]) * sg, bz = (p[u * 3 + 2] - p[d * 3 + 2]) * sg;
      let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx; const L = Math.hypot(nx, ny, nz) || 1; N[c * 3] = nx / L; N[c * 3 + 1] = ny / L; N[c * 3 + 2] = nz / L;
    } }
  }
  walls(m) {
    const s = this.s, NW = this.nw, L = this.nl, p = this.wp, o = { x: 0, y: 0, l: 0 }, th = this.def.thick || .14; let any = false;
    for (let sd = 0; sd < 2; sd++) { const sg = sd ? -1 : 1; for (let i = 0; i < NW; i++) {
      const u = (i / (NW - 1) * 2 - 1) * s.half * .999, w = slitGape(s, u), a = slitToField(s, u, 0); if (w > .004) any = true;
      this.point(a.x, a.y, u, sg * 1e-5, o); const z = this.def.z + this.h.at(a.x, a.y) * (this.def.hk ?? 1) + o.l + this.bulge(a.x, a.y), nx = -Math.sin(s.rot) * sg, ny = Math.cos(s.rot) * sg;
      for (let l = 0; l < L; l++) { const t = l / (L - 1), k = ((sd * L + l) * NW + i) * 3, wob = Math.sin(i * 1.9 + l * 2.3 + sd) * .008 * t * Math.min(1, w * 8);
        // the wall bulges into the wound under the skin, then falls back
        const inn = -(Math.sin(t * Math.PI * .8) * .045 + t * .02) * Math.min(1, w * 5) + wob - (t === 1 ? 0 : 0); p[k] = o.x + nx * inn * 1 + m.x; p[k + 1] = o.y + ny * inn + m.y; p[k + 2] = z - th * t * clamp(w * 14); }
    } }
    this.wall.visible = any; if (any) { this.wgeo.attributes.position.needsUpdate = true; this.wgeo.computeVertexNormals(); }
  }
  /** z of the surface under a (tissue-local) field point, ignoring the hole. */
  zAt(x, y) { return this.def.z + this.h.at(x, y) * (this.def.hk ?? 1) + this.bulge(x, y); }
}
