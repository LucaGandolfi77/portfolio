/* ===== MORFALIA · A* on the tile grid =====
 * findPath(...) walks 8 ways without cutting corners, and answers with the way to the
 * goal tile or, when the goal itself cannot be stood on (a rock, a pond, a character),
 * to the free tile nearest to it. Pure functions: no game state here.
 */

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

/**
 * @param {(x:number,y:number)=>boolean} free  can this tile be stood on?
 * @returns {{ path: {x:number,y:number}[], reached: boolean, gap: number }}
 *   tile centres to walk through (start excluded); gap = tiles left between the end and the goal
 */
export function findPath(free, w, h, sx, sy, gx, gy) {
  const id = (x, y) => y * w + x;
  const est = (x, y) => {
    const dx = Math.abs(x - gx), dy = Math.abs(y - gy);
    return Math.max(dx, dy) + 0.4142 * Math.min(dx, dy);
  };
  const cost = new Float32Array(w * h).fill(Infinity);
  const from = new Int32Array(w * h).fill(-1);
  const done = new Uint8Array(w * h);
  const heap = [];   // [priority, id]
  const push = (p, n) => {
    let i = heap.push([p, n]) - 1;
    while (i > 0) {
      const up = (i - 1) >> 1;
      if (heap[up][0] <= heap[i][0]) break;
      [heap[up], heap[i]] = [heap[i], heap[up]];
      i = up;
    }
  };
  const pop = () => {
    const top = heap[0], last = heap.pop();
    if (heap.length) {
      heap[0] = last;
      for (let i = 0; ;) {
        const l = i * 2 + 1, r = l + 1;
        let m = i;
        if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
        if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
        if (m === i) break;
        [heap[m], heap[i]] = [heap[i], heap[m]];
        i = m;
      }
    }
    return top[1];
  };

  const start = id(sx, sy);
  cost[start] = 0;
  push(est(sx, sy), start);
  let best = start, bestGap = est(sx, sy);
  while (heap.length) {
    const cur = pop();
    if (done[cur]) continue;
    done[cur] = 1;
    const x = cur % w, y = (cur - x) / w;
    const gap = est(x, y);
    if (gap < bestGap - 1e-6 || (Math.abs(gap - bestGap) < 1e-6 && cost[cur] < cost[best])) { best = cur; bestGap = gap; }
    if (gap === 0) break;
    for (const [dx, dy] of DIRS) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h || !free(nx, ny)) continue;
      if (dx && dy && (!free(x + dx, y) || !free(x, y + dy))) continue;
      const c = cost[cur] + (dx && dy ? 1.4142 : 1), n = id(nx, ny);
      if (c < cost[n] - 1e-6) {
        cost[n] = c;
        from[n] = cur;
        push(c + est(nx, ny), n);
      }
    }
  }
  const path = [];
  for (let n = best; n !== start && n !== -1; n = from[n]) path.push({ x: (n % w) + 0.5, y: Math.floor(n / w) + 0.5 });
  path.reverse();
  return { path, reached: bestGap === 0, gap: bestGap };
}

/** Drops the corners that can be walked past in a straight line. */
export function smoothPath(path, from, canStand) {
  const clear = (a, b) => {
    const d = Math.hypot(b.x - a.x, b.y - a.y), n = Math.ceil(d / 0.15);
    for (let i = 1; i <= n; i++) if (!canStand(a.x + ((b.x - a.x) * i) / n, a.y + ((b.y - a.y) * i) / n)) return false;
    return true;
  };
  const out = [];
  let at = from;
  for (let i = 0; i < path.length;) {
    let j = i;
    while (j + 1 < path.length && clear(at, path[j + 1])) j++;
    out.push(path[j]);
    at = path[j];
    i = j + 1;
  }
  return out;
}
