// Scripted players. Used by the tests (balance + crash-free bot run) and the
// attract-mode demo behind the title screen.
import { act, canPlace, strikeCost } from './sim.js';
import { ENEMIES, RULES } from './data.js';

const PREFER = ['chain', 'prism', 'rumble', 'grounding', 'spare', 'longwire', 'lantern', 'anchor', 'capacitor', 'ember', 'magnet', 'quickstep', 'overload'];

function pickGlyph(w) {
  const sorted = w.offer.slice().sort((a, b) => PREFER.indexOf(a) - PREFER.indexOf(b));
  act(w, { type: 'pick', glyph: sorted[0] });
}

function threatAngle(w) {
  let sx = 0, sz = 0;
  for (const e of w.enemies) {
    const d = Math.hypot(e.x, e.z) || 1;
    const wgt = (ENEMIES[e.type].tags.includes('boss') ? 4 : 1) / (d * d);
    sx += (e.x / d) * wgt; sz += (e.z / d) * wgt;
  }
  if (sx === 0 && sz === 0) {
    const g = w.nextGates[0];
    if (!g) return null;
    return (g.gate * Math.PI) / 180;
  }
  return Math.atan2(sz, sx);
}

// A strip of triangles across the approach, between beacon and threat.
export function formation(n, ang, near = 3.3, far = 6.4, step = 2.4) {
  const ux = Math.cos(ang), uz = Math.sin(ang);
  const vx = -uz, vz = ux;
  const pts = [];
  for (let i = 0; i < n; i++) {
    const row = i % 2 === 0 ? near : far;
    const off = (i - (n - 1) / 2) * step;
    pts.push({ x: ux * row + vx * off, z: uz * row + vz * off });
  }
  return pts;
}

// Three pylons around a boss that has reached the calm, the rest as a strip.
function bossCage(n, b, ang) {
  const a = Math.atan2(b.z, b.x);
  const pts = [-1.1, 1.1, 0].map((da, i) => {
    const r = i < 2 ? Math.max(RULES.calmR + 0.3, Math.hypot(b.x, b.z) - 0.4) : Math.hypot(b.x, b.z) + 2.6;
    return { x: Math.cos(a + da * (i < 2 ? 0.75 : 0)) * r, z: Math.sin(a + da * (i < 2 ? 0.75 : 0)) * r };
  });
  return pts.concat(formation(Math.max(0, n - 3), ang)).slice(0, n);
}

function nudge(w, id, x, z) {
  for (let k = 0; k < 10; k++) {
    const a = k * 2.4, r = k * 0.35;
    const px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
    if (canPlace(w, id, px, pz)) return { x: px, z: pz };
  }
  return null;
}

export function makeBot(kind = 'adaptive') {
  let placed = false;
  const every = kind === 'human' ? 45 : 12;
  return function think(w) {
    if (w.phase === 'draft') { pickGlyph(w); return; }
    if (w.phase === 'won' || w.phase === 'lost') return;
    if (kind === 'idle') return;
    if (w.tick % every !== 0) return;
    const pyl = w.pylons.filter((p) => !p.stolen);
    if (kind === 'turtle') {
      if (!placed) {
        pyl.forEach((p, i) => { const a = (i / pyl.length) * Math.PI * 2 + 0.3; const s = nudge(w, p.id, Math.cos(a) * 3.6, Math.sin(a) * 3.6); if (s) act(w, { type: 'move', id: p.id, ...s }); });
        placed = true;
      }
      strikeLogic(w, pyl);
      return;
    }
    if (kind === 'static') {
      if (placed) return;
      const ang = threatAngle(w);
      if (ang === null) return;
      const pts = formation(pyl.length, ang);
      pyl.forEach((p, i) => { const s = nudge(w, p.id, pts[i].x, pts[i].z); if (s) act(w, { type: 'move', id: p.id, ...s }); });
      placed = true;
      return;
    }
    // adaptive
    for (const p of pyl) if ((p.leech || p.disabled > 0.5) && !p.docked && p.cooldown <= 0 && !p.flying) {
      const s = nudge(w, p.id, p.x * 0.85, p.z * 0.85);
      if (s) { act(w, { type: 'move', id: p.id, ...s }); return; }
    }
    const ang = threatAngle(w);
    const boss = w.enemies.find((e) => ENEMIES[e.type].siege && Math.hypot(e.x, e.z) < 7.5);
    if (ang !== null) {
      const pts = boss ? bossCage(pyl.length, boss, ang) : formation(pyl.length, ang);
      const free = pyl.slice();
      let moved = false;
      for (const t of pts) {
        let best = null, bd = 1e9;
        for (const p of free) { const d = Math.hypot(p.x - t.x, p.z - t.z); if (d < bd) { bd = d; best = p; } }
        free.splice(free.indexOf(best), 1);
        if (!moved && bd > 1.4 && best.cooldown <= 0 && !best.flying) {
          const s = nudge(w, best.id, t.x, t.z);
          if (s && act(w, { type: 'move', id: best.id, ...s })) moved = true;
        }
      }
    }
    strikeLogic(w, pyl);
  };
}

function strikeLogic(w, pyl) {
    // strikes
    const cost = strikeCost(w);
    if (w.charge >= cost + 0.5 && w.enemies.length) {
      let best = null, bs = 0;
      for (const e of w.enemies) {
        const def = ENEMIES[e.type];
        let s = 0;
        for (const q of w.enemies) if (Math.hypot(q.x - e.x, q.z - e.z) < RULES.strikeR) s++;
        if (def.tags.includes('mist')) s += 4;
        if (def.tags.includes('insulated')) s += 1.5;
        if (def.tags.includes('boss')) s += 2;
        s += 6 / (Math.hypot(e.x, e.z) + 1);
        if (s > bs) { bs = s; best = e; }
      }
      if (best && bs >= 3) act(w, { type: 'strike', x: best.x, z: best.z });
    }
    // overcharge when a boss sits in a cage
    if (w.charge >= RULES.overchargeCost + cost && w.enemies.some((e) => e.caged && ENEMIES[e.type].tags.includes('boss'))) {
      const p = pyl.find((q) => q.over <= 0 && !q.flying);
      if (p) act(w, { type: 'overcharge', id: p.id });
    }
}
