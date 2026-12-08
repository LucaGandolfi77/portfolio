/* Builds the look of a zone from its data: floors, terraces and stairs, walls, the molten-gold river,
   instanced architecture, braziers, souls, pickups, gates and light shafts. */
import * as T from '../../vendor/three.js';
import { mat, PALETTE as C } from '../engine/materials.js';
import { glowSprite } from '../engine/fx.js';

const texCache = new Map();
function groundTexture(kind) {
  if (texCache.has(kind)) return texCache.get(kind);
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  const rnd = (() => { let s = 7; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })();
  if (kind === 'sand') {
    g.fillStyle = '#e3c48a'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2600; i++) { g.fillStyle = rnd() < 0.5 ? 'rgba(255,240,200,0.25)' : 'rgba(170,120,60,0.18)'; g.fillRect(rnd() * 256, rnd() * 256, 2, 2); }
    g.strokeStyle = 'rgba(160,110,50,0.18)'; g.lineWidth = 3;
    for (let y = 8; y < 256; y += 22) { g.beginPath(); for (let x = 0; x <= 256; x += 8) g.lineTo(x, y + Math.sin(x / 20 + y) * 4); g.stroke(); }
  } else if (kind === 'marble') {
    g.fillStyle = '#f3ede2'; g.fillRect(0, 0, 256, 256);
    g.strokeStyle = 'rgba(180,170,150,0.35)'; g.lineWidth = 1.5;
    for (let i = 0; i < 14; i++) { g.beginPath(); let x = rnd() * 256, y = rnd() * 256; g.moveTo(x, y); for (let k = 0; k < 8; k++) { x += (rnd() - 0.5) * 60; y += rnd() * 30; g.lineTo(x, y); } g.stroke(); }
    g.strokeStyle = 'rgba(150,120,70,0.5)'; g.lineWidth = 2; g.strokeRect(1, 1, 127, 127); g.strokeRect(129, 129, 126, 126); g.strokeRect(129, 1, 126, 127); g.strokeRect(1, 129, 127, 126);
  } else {
    g.fillStyle = '#e8c56c'; g.fillRect(0, 0, 256, 256);
    g.fillStyle = 'rgba(39,71,160,0.85)';
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) if ((i + j) % 2 === 0) g.fillRect(i * 64 + 26, j * 64 + 26, 12, 12);
    g.strokeStyle = 'rgba(140,90,20,0.6)'; g.lineWidth = 2;
    for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64, 256); g.stroke(); g.beginPath(); g.moveTo(0, i * 64); g.lineTo(256, i * 64); g.stroke(); }
  }
  const t = new T.CanvasTexture(c);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  texCache.set(kind, t);
  return t;
}

function groundMaterial(kind, sx, sz) {
  const tex = groundTexture(kind).clone();
  tex.needsUpdate = true;
  tex.repeat.set(sx / 6, sz / 6);
  const props = kind === 'gold' ? { roughness: 0.35, metalness: 0.65 } : kind === 'marble' ? { roughness: 0.4, metalness: 0 } : { roughness: 0.95, metalness: 0 };
  return new T.MeshStandardMaterial({ map: tex, ...props });
}

/* the river of molten gold: a flowing emissive shader */
function riverMesh(zone) {
  const r = zone.river;
  const w = zone.bounds.maxX - zone.bounds.minX + 4, d = r.maxZ - r.minZ;
  const u = { uTime: { value: 0 } };
  const m = new T.Mesh(new T.PlaneGeometry(w, d, 1, 1), new T.ShaderMaterial({
    uniforms: u,
    vertexShader: 'varying vec2 vUv; varying vec3 vW; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform float uTime; varying vec2 vUv; varying vec3 vW;
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
      void main(){ vec2 p = vW.xz * 0.35 + vec2(uTime * 0.6, 0.0); float v = n(p) * 0.6 + n(p * 2.3 - uTime * 0.3) * 0.4;
        vec3 col = mix(vec3(1.0, 0.55, 0.1), vec3(1.6, 1.25, 0.55), smoothstep(0.35, 0.8, v));
        col += vec3(1.2, 1.0, 0.6) * pow(v, 6.0) * 2.0; gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  m.rotation.x = -Math.PI / 2;
  m.position.set((zone.bounds.minX + zone.bounds.maxX) / 2, 0.05, (r.minZ + r.maxZ) / 2);
  m.userData.uniforms = u;
  return m;
}

/* A gate (pylon with two golden leaves) that the game can open. */
function gateView(assets, g, y = 0) {
  const h = assets.instance('gate_pylon');
  h.position.set(g.x, y, g.z);
  return h;
}

export function buildZoneView(zone, assets, renderer) {
  const root = new T.Group();
  root.name = `zone:${zone.id}`;
  const out = { root, river: null, gates: {}, braziers: {}, npcs: {}, cats: {}, pickups: {}, altars: [], scales: null, perches: [] };

  /* floors */
  for (const f of zone.floors) {
    const sx = f.maxX - f.minX, sz = f.maxZ - f.minZ;
    if (f.y1 !== undefined && f.y1 !== f.y0) {
      /* stairs: steps of marble */
      const steps = Math.round((f.y1 - f.y0) / 0.25);
      const g = new T.BoxGeometry(sx, 0.25, sz / steps);
      const m = groundMaterial(zone.ground === 'marble' ? 'marble' : zone.ground, sx, sz / steps);
      for (let i = 0; i < steps; i++) {
        const step = new T.Mesh(g, m);
        const top = f.y0 + (i + 1) * (f.y1 - f.y0) / steps;
        step.scale.y = Math.max(0.2, (top + 0.5) / 0.25);
        step.position.set((f.minX + f.maxX) / 2, top - step.scale.y * 0.125, f.minZ + (i + 0.5) * sz / steps);
        step.receiveShadow = true; step.castShadow = true;
        root.add(step);
      }
      continue;
    }
    const thick = f.y0 + 0.5;
    const m = new T.Mesh(new T.BoxGeometry(sx, thick, sz), groundMaterial(zone.ground, sx, sz));
    m.position.set((f.minX + f.maxX) / 2, f.y0 - thick / 2, (f.minZ + f.maxZ) / 2);
    m.receiveShadow = true;
    m.castShadow = f.y0 > 0;
    root.add(m);
  }
  /* an endless desert beyond the walls */
  const desert = new T.Mesh(new T.PlaneGeometry(900, 900), groundMaterial(zone.ground === 'marble' ? 'sand' : zone.ground === 'gold' ? 'sand' : 'sand', 900, 900));
  desert.rotation.x = -Math.PI / 2; desert.position.y = -0.6; desert.receiveShadow = true;
  root.add(desert);

  /* walls: limestone blocks with a lapis band and a gold cap */
  const wallMat = mat('stone', zone.ground === 'marble' ? C.alabaster : C.limestone);
  const capMat = mat('gold', C.gold);
  const bandMat = mat('glaze', C.lapis);
  const wallH = zone.id === 'truths' ? 4 : zone.id === 'scales' ? 9 : 5;
  for (const w of zone.walls) {
    if (w.hidden) continue;
    const baseY = zone.id === 'truths' ? -1 : 0;
    const height = zone.id === 'truths' ? wallH + 14 : wallH;
    const m = new T.Mesh(new T.BoxGeometry(w.sx, height, w.sz), wallMat);
    m.position.set(w.x, baseY + height / 2, w.z);
    m.castShadow = m.receiveShadow = true;
    root.add(m);
    const cap = new T.Mesh(new T.BoxGeometry(w.sx + 0.2, 0.3, w.sz + 0.2), capMat);
    cap.position.set(w.x, baseY + height + 0.15, w.z);
    root.add(cap);
    if (zone.id !== 'truths') {
      const band = new T.Mesh(new T.BoxGeometry(w.sx + 0.04, 0.35, w.sz + 0.04), bandMat);
      band.position.set(w.x, height * 0.7, w.z);
      root.add(band);
    }
  }

  if (zone.river) { out.river = riverMesh(zone); root.add(out.river); }

  /* static set pieces: instanced per model; scales and altars are live holders */
  const groups = new Map();
  for (const p of zone.pieces) {
    if (p.scales || p.altar !== undefined) continue;
    if (!groups.has(p.model)) groups.set(p.model, []);
    const m = new T.Matrix4().compose(new T.Vector3(p.x, p.y ?? 0, p.z), new T.Quaternion().setFromEuler(new T.Euler(0, p.rot || 0, 0)), new T.Vector3().setScalar(p.s ?? 1));
    groups.get(p.model).push(m);
  }
  for (const [model, mats] of groups) root.add(assets.instanced(model, mats));
  for (const p of zone.pieces) {
    if (p.altar !== undefined) {
      const h = assets.instance('confession_altar');
      h.position.set(p.x, p.y ?? 0, p.z); h.rotation.y = p.rot || 0;
      root.add(h);
      out.altars[p.altar] = h;
    } else if (p.scales) {
      const h = assets.instance('golden_scales');
      h.position.set(p.x, 0, p.z);
      h.scale.setScalar(1.4);
      root.add(h);
      out.scales = h;
    }
  }

  for (const g of zone.gates) {
    const h = gateView(assets, g);
    root.add(h);
    out.gates[g.id] = h;
  }

  for (const b of zone.braziers) {
    const h = assets.instance('solar_brazier');
    h.position.set(b.x, 0, b.z);
    const glow = glowSprite(0xffc04a, 4.5, 0.85);
    glow.position.y = 2.1;
    glow.userData.keep = true;
    h.add(glow);
    const light = new T.PointLight(0xffb040, 0, 12, 1.6);
    light.position.y = 2.2;
    light.userData.keep = true;
    h.add(light);
    h.userData.glow = glow; h.userData.light = light;
    root.add(h);
    out.braziers[b.id] = h;
    const cat = assets.instance('behemoth_cat');
    cat.position.set(b.cat.x, b.cat.y, b.cat.z); cat.rotation.y = b.cat.yaw;
    root.add(cat);
    out.cats[b.id] = cat;
  }

  for (const n of zone.npcs) {
    if (!n.model) continue;
    const h = assets.instance(n.model);
    h.position.set(n.x, n.y ?? 0, n.z); h.rotation.y = n.yaw;
    if (n.id === 'ulyses') {
      h.position.y = zone.floors.find(f => n.x >= f.minX && n.x <= f.maxX && n.z >= f.minZ && n.z <= f.maxZ && f.y1 === f.y0)?.y0 ?? 0;
      const glow = glowSprite(0xffd060, 10, 0.7); glow.position.y = 5; glow.userData.keep = true; h.add(glow);
    }
    root.add(h);
    out.npcs[n.id] = h;
    if (n.perch) {
      const cat = assets.instance('behemoth_cat');
      cat.position.set(n.perch.x, n.perch.y, n.perch.z); cat.rotation.y = n.perch.yaw;
      cat.scale.setScalar(0.85);
      root.add(cat);
      out.perches.push(cat);
    }
  }

  for (const p of zone.pickups) {
    const h = assets.instance(p.model);
    h.position.set(p.x, (p.y ?? 0) + 0.2, p.z);
    const glow = glowSprite(p.hidden ? 0x9fe8ff : 0xffe08a, 1.4, 0.8); glow.position.y = 0.4; glow.userData.keep = true; h.add(glow);
    root.add(h);
    out.pickups[p.id] = h;
  }

  renderer.setRays(zone.rays);
  return out;
}
