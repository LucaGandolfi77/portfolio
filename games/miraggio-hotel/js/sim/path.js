/* A* su griglia a 8 direzioni (niente tagli d'angolo tra due caselle bloccate). */
export function findPath(cols, rows, blocked, from, to, canEnd) {
  const key = (c, r) => r * cols + c;
  const inside = (c, r) => c >= 0 && r >= 0 && c < cols && r < rows;
  const free = (c, r) => inside(c, r) && !blocked.has(key(c, r));
  const [sc, sr] = from;
  let [tc, tr] = to;
  if (!inside(tc, tr)) return null;
  const endOk = (c, r) => free(c, r) || (c === tc && r === tr && canEnd && canEnd(c, r));
  if (!endOk(tc, tr)) {
    // casella più vicina libera
    let best = null;
    for (let d = 1; d < 4 && !best; d++) {
      for (let dc = -d; dc <= d; dc++) for (let dr = -d; dr <= d; dr++) {
        const c = tc + dc, r = tr + dr;
        if (free(c, r) && (!best || Math.hypot(dc, dr) < best[2])) best = [c, r, Math.hypot(dc, dr)];
      }
    }
    if (!best) return null;
    [tc, tr] = best;
  }
  const open = [[sc, sr]];
  const g = new Map([[key(sc, sr), 0]]);
  const f = new Map([[key(sc, sr), Math.hypot(tc - sc, tr - sr)]]);
  const came = new Map();
  const closed = new Set();
  let guard = 0;
  while (open.length && guard++ < 4000) {
    let bi = 0;
    for (let i = 1; i < open.length; i++) if (f.get(key(...open[i])) < f.get(key(...open[bi]))) bi = i;
    const [c, r] = open.splice(bi, 1)[0];
    const k = key(c, r);
    if (c === tc && r === tr) {
      const path = [[c, r]];
      let cur = k;
      while (came.has(cur)) { cur = came.get(cur); path.unshift([cur % cols, Math.floor(cur / cols)]); }
      path.shift();
      return path;
    }
    closed.add(k);
    for (let dc = -1; dc <= 1; dc++) for (let dr = -1; dr <= 1; dr++) {
      if (!dc && !dr) continue;
      const nc = c + dc, nr = r + dr;
      const isEnd = nc === tc && nr === tr;
      if (!(free(nc, nr) || (isEnd && endOk(nc, nr)))) continue;
      if (dc && dr && (!free(c + dc, r) || !free(c, r + dr))) continue;
      const nk = key(nc, nr);
      if (closed.has(nk)) continue;
      const ng = g.get(k) + (dc && dr ? 1.414 : 1);
      if (!g.has(nk) || ng < g.get(nk)) {
        g.set(nk, ng);
        f.set(nk, ng + Math.hypot(tc - nc, tr - nr));
        came.set(nk, k);
        if (!open.some(([oc, or]) => oc === nc && or === nr)) open.push([nc, nr]);
      }
    }
  }
  return null;
}
