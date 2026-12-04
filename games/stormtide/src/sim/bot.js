/* A simple autopilot: runs from crowds, grabs nearby gems, fires the ultimate
   when surrounded. Used by tests, by the attract-mode demo and by benchmarks. */
const out = { x: 0, y: 0, ult: false };

export function botInput(s) {
  const p = s.player, e = s.enemies, g = s.gems;
  let fx = 0, fy = 0, close = 0, cx = 0, cy = 0, seen = 0;
  for (let i = 0; i < e.n; i++) {
    const dx = p.x - e.x[i], dy = p.y - e.y[i], d2 = dx * dx + dy * dy;
    if (d2 > 100) continue;
    seen++; cx -= dx; cy -= dy;
    if (d2 < 9) close++;
    if (d2 > 6.25) continue;
    /* keep crowds at the edge of the anchor ring */
    const w = 1 / Math.max(d2, 0.15);
    fx += dx * w; fy += dy * w;
  }
  let best = -1, bd = 144;
  for (let i = 0; i < g.n; i++) {
    const dx = g.x[i] - p.x, dy = g.y[i] - p.y, d2 = dx * dx + dy * dy;
    if (d2 < bd) { bd = d2; best = i; }
  }
  if (best >= 0) {
    const d = Math.sqrt(bd) || 1;
    fx += ((g.x[best] - p.x) / d) * 0.6;
    fy += ((g.y[best] - p.y) / d) * 0.6;
  } else if (seen) {
    /* nothing to pick up: walk towards the crowd so the weapons have work */
    const d = Math.hypot(cx, cy) || 1;
    fx += (cx / d) * 0.3; fy += (cy / d) * 0.3;
  }
  /* drift in a slow circle so the bot never stands still */
  fx += Math.cos(s.t * 0.25) * 0.12;
  fy += Math.sin(s.t * 0.25) * 0.12;
  const len = Math.hypot(fx, fy) || 1;
  out.x = fx / len; out.y = fy / len;
  out.ult = close >= 10;
  return out;
}

/* evolutions first, then upgrades of what we own, then anything */
export function botPick(offer) {
  const rank = c => (c.type === 'evolve' ? 0 : c.type === 'weapon' ? (c.level > 1 ? 1 : 2) : c.type === 'relic' ? 3 : 4);
  let best = 0;
  offer.forEach((c, i) => { if (rank(c) < rank(offer[best])) best = i; });
  return best;
}
