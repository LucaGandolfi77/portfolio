/* Builds the look of a zone from its data: floors, terraces and stairs, walls, the molten-gold river,
   instanced architecture, braziers, souls, pickups, gates and light shafts. */
import * as T from '../../vendor/three.js';
import { createWater } from '../engine/water.js';
import { mat, PALETTE as C, withCaustics, CAUSTICS } from '../engine/materials.js';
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
  } else if (kind === 'basalt') {
    g.fillStyle = '#4a3a34'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2200; i++) { g.fillStyle = rnd() < 0.5 ? 'rgba(120,90,70,0.35)' : 'rgba(20,12,10,0.3)'; g.fillRect(rnd() * 256, rnd() * 256, 2, 2); }
    g.strokeStyle = 'rgba(255,120,40,0.35)'; g.lineWidth = 1.5;
    for (let i = 0; i < 10; i++) { g.beginPath(); let x = rnd() * 256, y = rnd() * 256; g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (rnd() - 0.5) * 50; y += (rnd() - 0.5) * 50; g.lineTo(x, y); } g.stroke(); }
    g.strokeStyle = 'rgba(30,20,16,0.7)'; g.lineWidth = 3; g.strokeRect(1, 1, 254, 254); g.beginPath(); g.moveTo(128, 0); g.lineTo(128, 256); g.moveTo(0, 128); g.lineTo(256, 128); g.stroke();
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
  const props = kind === 'gold' ? { roughness: 0.35, metalness: 0.65 } : kind === 'marble' ? { roughness: 0.4, metalness: 0 } : kind === 'basalt' ? { roughness: 0.75, metalness: 0.05 } : { roughness: 0.95, metalness: 0 };
  return withCaustics(new T.MeshStandardMaterial({ map: tex, ...props }));
}

/* the river of molten gold: liquid metal that glows from within and mirrors the sky */
function riverMesh(zone) {
  const r = zone.river;
  const m = createWater({ width: zone.bounds.maxX - zone.bounds.minX + 4, depth: r.maxZ - r.minZ, y: 0.05,
    deep: [1.0, 0.45, 0.06], shallow: [1.5, 1.1, 0.45], tint: [1.0, 0.72, 0.32], glow: 1.2, ripple: 0.07, mirror: 0.35, scale: 0.35 });
  m.position.set((zone.bounds.minX + zone.bounds.maxX) / 2, 0.05, (r.minZ + r.maxZ) / 2);
  return m;
}

/* the Lake of Fire: the same liquid, hotter and redder, under the causeway */
function lakeMesh(zone) {
  const l = zone.lake;
  const m = createWater({ width: l.maxX - l.minX + 4, depth: l.maxZ - l.minZ, y: -0.25,
    deep: [1.25, 0.22, 0.03], shallow: [1.9, 0.75, 0.12], tint: [1.0, 0.45, 0.18], glow: 1.7, ripple: 0.09, mirror: 0.3, scale: 0.28 });
  m.position.set((l.minX + l.maxX) / 2, -0.25, (l.minZ + l.maxZ) / 2);
  return m;
}

/* a geyser vent: a dark ring of stone with embers that brighten before the fire comes up */
function ventView(h) {
  const g = new T.Group();
  g.position.set(h.x, 0.015, h.z);
  const ring = new T.Mesh(new T.RingGeometry(h.r * 0.55, h.r, 24), new T.MeshStandardMaterial({ color: 0x2a1a14, roughness: 0.9, emissive: 0xff5a1a, emissiveIntensity: 0.15 }));
  ring.rotation.x = -Math.PI / 2;
  const core = new T.Mesh(new T.CircleGeometry(h.r * 0.55, 20), new T.MeshBasicMaterial({ color: 0xff6a1a }));
  core.rotation.x = -Math.PI / 2;
  const glow = glowSprite(0xff7a2a, h.r * 2.6, 0.4);
  glow.position.y = 0.3; glow.userData.keep = true;
  g.add(ring, core, glow);
  let warm = 0;
  g.userData.warn = () => { warm = 1; };
  g.userData.burst = () => { warm = 2; };
  g.userData.update = dt => {
    warm = Math.max(0, warm - dt * (warm > 1 ? 2.5 : 0.2));
    const k = Math.min(1, warm);
    ring.material.emissiveIntensity = 0.15 + 1.6 * k;
    core.material.color.setRGB(1, 0.35 + 0.4 * k, 0.1 + 0.2 * k);
    glow.material.opacity = 0.35 + 0.6 * k;
    glow.scale.setScalar(h.r * (2.6 + 2 * k));
  };
  return g;
}

/* A painted register of signs for the temple walls (original shapes, not a real text): drawn once
   on a canvas, repeated along every wall. */
let glyphTex = null;
function glyphTexture() {
  if (glyphTex) return glyphTex;
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256;
  const g = c.getContext('2d');
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  g.fillStyle = '#e3cf9f'; g.fillRect(0, 0, 1024, 256);
  g.fillStyle = '#2747a0'; g.fillRect(0, 0, 1024, 14); g.fillRect(0, 242, 1024, 14);
  g.fillStyle = '#c99a2e'; g.fillRect(0, 14, 1024, 5); g.fillRect(0, 237, 1024, 5);
  const ink = ['#2a1d0e', '#2747a0', '#b5452b', '#1e9b96', '#2a1d0e'];
  for (let col = 0; col < 32; col++) {
    const x0 = col * 32 + 4;
    g.fillStyle = 'rgba(42,29,14,0.35)'; g.fillRect(col * 32, 24, 1, 208);
    for (let row = 0; row < 4; row++) {
      const y0 = 30 + row * 50, k = Math.floor(rnd() * 7);
      g.fillStyle = ink[Math.floor(rnd() * ink.length)];
      g.strokeStyle = g.fillStyle; g.lineWidth = 3;
      g.beginPath();
      if (k === 0) { g.arc(x0 + 12, y0 + 18, 10, 0, Math.PI * 2); g.fill(); }
      else if (k === 1) { g.fillRect(x0 + 9, y0 + 2, 6, 38); g.fillRect(x0 + 2, y0 + 8, 20, 5); }
      else if (k === 2) { for (let i = 0; i < 3; i++) { g.moveTo(x0, y0 + 10 + i * 9); for (let t = 0; t <= 24; t += 4) g.lineTo(x0 + t, y0 + 10 + i * 9 + (t % 8 ? -3 : 3)); } g.stroke(); }
      else if (k === 3) { g.ellipse(x0 + 12, y0 + 20, 12, 6, 0, 0, Math.PI * 2); g.stroke(); g.beginPath(); g.arc(x0 + 12, y0 + 20, 3, 0, Math.PI * 2); g.fill(); g.fillRect(x0 + 8, y0 + 26, 3, 12); }
      else if (k === 4) { g.moveTo(x0 + 2, y0 + 38); g.lineTo(x0 + 12, y0 + 4); g.lineTo(x0 + 22, y0 + 38); g.closePath(); g.fill(); }
      else if (k === 5) { g.ellipse(x0 + 12, y0 + 12, 7, 9, 0, 0, Math.PI * 2); g.stroke(); g.fillRect(x0 + 10, y0 + 20, 4, 20); g.fillRect(x0 + 3, y0 + 22, 18, 4); }
      else { g.fillRect(x0 + 2, y0 + 6, 20, 14); g.clearRect(x0 + 6, y0 + 10, 12, 6); g.fillStyle = '#e3cf9f'; g.fillRect(x0 + 6, y0 + 10, 12, 6); }
    }
  }
  glyphTex = new T.CanvasTexture(c);
  glyphTex.colorSpace = T.SRGBColorSpace;
  glyphTex.wrapS = T.RepeatWrapping;
  glyphTex.anisotropy = 4;
  return glyphTex;
}
function glyphBand(w, y, h) {
  const long = Math.max(w.sx, w.sz);
  const t = glyphTexture().clone();
  t.needsUpdate = true;
  t.repeat.set(Math.max(1, Math.round(long / 5)), 1);
  const m = new T.Mesh(new T.BoxGeometry(w.sx + 0.03, h, w.sz + 0.03), withCaustics(new T.MeshStandardMaterial({ map: t, roughness: 0.8 })));
  m.position.set(w.x, y, w.z);
  m.receiveShadow = true;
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
  const wallMat = mat('stone', zone.ground === 'marble' ? C.alabaster : zone.ground === 'basalt' ? 0x8a6a52 : C.limestone);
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
      if (Math.max(w.sx, w.sz) > 3) root.add(glyphBand(w, height * 0.7 - 1.05, 1.6));
    } else if (Math.max(w.sx, w.sz) > 3) root.add(glyphBand(w, 1.2, 1.5));
  }

  CAUSTICS.uCOn.value = zone.river || zone.lake ? 1 : 0;
  if (zone.lake) { CAUSTICS.uCBand.value.set(zone.lake.minZ, zone.lake.maxZ); out.river = lakeMesh(zone); root.add(out.river); out.mirror = out.river; }
  out.vents = (zone.hazards || []).map(h => { const v = ventView(h); root.add(v); return v; });
  if (zone.river) { CAUSTICS.uCBand.value.set(zone.river.minZ, zone.river.maxZ); out.river = riverMesh(zone); root.add(out.river); out.mirror = out.river; }
  /* the Hall's polished gold floor mirrors the throne and the scales */
  if (zone.ground === 'gold') {
    const f = zone.floors[0];
    const sheen = createWater({ width: f.maxX - f.minX, depth: f.maxZ - f.minZ, y: 0.012, tint: [0.95, 0.72, 0.35], glow: 0.9, ripple: 0.004, scale: 0.8, overlay: true });
    sheen.position.set((f.minX + f.maxX) / 2, 0.012, (f.minZ + f.maxZ) / 2);
    root.add(sheen);
    out.mirror = sheen;
  }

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
    if (n.id === 'ra') { const glow = glowSprite(0xffb43a, 6, 0.85); glow.position.y = 2.75; glow.userData.keep = true; h.add(glow); }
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
