/* Vetralia — mappa "La Fornace". Ogni riga è la metà sinistra (16 caselle) più
   la casella centrale; la metà destra è lo specchio, così il campo è equo.
   # muro alto · c vetrina · ~ canale (ferma chi cammina, non i colpi)
   F fornace · A carillon · s partenza · g ingranaggio iniziale */

const HALF = [
  '################' + '#',
  '#...............' + '.',
  '#...............' + '.',
  '#....cc.....cc..' + '.',
  '#....c..........' + 'g',
  '#........~......' + '.',
  '#........~..c...' + '.',
  '#.s...c..~..c...' + '.',
  '#.....c........F' + 'F',
  '#.sA.......g...F' + 'F',
  '#.....c........F' + 'F',
  '#.s...c..~......' + '.',
  '#........~...cc.' + '.',
  '#........~......' + '.',
  '#...............' + 'g',
  '#...cc....c.....' + '.',
  '#...............' + '.',
  '#...............' + '.',
  '################' + '#'
];

export const ROWS = HALF.map((r) => r + [...r.slice(0, -1)].reverse().join(''));
export const W = ROWS[0].length;
export const H = ROWS.length;

/* Le coordinate di mondo hanno l'origine al centro del campo. */
export const toWorld = (cx, cz) => ({ x: cx - (W - 1) / 2, z: cz - (H - 1) / 2 });
export const toCell = (x, z) => ({ cx: Math.round(x + (W - 1) / 2), cz: Math.round(z + (H - 1) / 2) });

export const cell = (cx, cz) => (cz < 0 || cz >= H || cx < 0 || cx >= W ? '#' : ROWS[cz][cx]);
const TALL = new Set(['#', 'c', 'F']);
export const blocksShots = (cx, cz) => TALL.has(cell(cx, cz));
export const blocksWalk = (cx, cz) => TALL.has(cell(cx, cz)) || cell(cx, cz) === '~';

const find = (ch) => {
  const out = [];
  for (let cz = 0; cz < H; cz++) for (let cx = 0; cx < W; cx++) if (cell(cx, cz) === ch) out.push(toWorld(cx, cz));
  return out;
};
export const BASES = find('A').sort((a, b) => a.x - b.x);
export const GEAR_SPOTS = find('g');
export const SPAWNS = [find('s').filter((p) => p.x < 0), find('s').filter((p) => p.x > 0)];

/** Spinge un cerchio fuori dalle caselle che bloccano il passo. */
export function collide(p, radius) {
  for (let pass = 0; pass < 2; pass++) {
    const { cx, cz } = toCell(p.x, p.z);
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      if (!blocksWalk(cx + dx, cz + dz)) continue;
      const c = toWorld(cx + dx, cz + dz);
      const nx = Math.max(c.x - 0.5, Math.min(p.x, c.x + 0.5));
      const nz = Math.max(c.z - 0.5, Math.min(p.z, c.z + 0.5));
      const ox = p.x - nx, oz = p.z - nz;
      const d = Math.hypot(ox, oz);
      if (d >= radius) continue;
      if (d > 1e-6) { p.x = nx + (ox / d) * radius; p.z = nz + (oz / d) * radius; continue; }
      // centro dentro la casella: esce dal lato più vicino
      const ex = p.x - c.x, ez = p.z - c.z;
      if (Math.abs(ex) > Math.abs(ez)) p.x = c.x + Math.sign(ex || 1) * (0.5 + radius);
      else p.z = c.z + Math.sign(ez || 1) * (0.5 + radius);
    }
  }
  return p;
}

/** Vero se il segmento non incontra caselle bloccanti. */
export function clearLine(ax, az, bx, bz, blocked = blocksShots, pad = 0) {
  const d = Math.hypot(bx - ax, bz - az);
  const n = Math.max(1, Math.ceil(d / 0.2));
  const px = d ? (-(bz - az) / d) * pad : 0, pz = d ? ((bx - ax) / d) * pad : 0;
  for (let i = 0; i <= n; i++) {
    const x = ax + ((bx - ax) * i) / n, z = az + ((bz - az) * i) / n;
    for (const s of pad ? [-1, 1] : [0]) {
      const { cx, cz } = toCell(x + px * s, z + pz * s);
      if (blocked(cx, cz)) return false;
    }
  }
  return true;
}

export function walkable(x, z) { const { cx, cz } = toCell(x, z); return !blocksWalk(cx, cz); }

/** Casella libera più vicina a un punto. */
export function nearestFree(x, z) {
  const { cx, cz } = toCell(x, z);
  for (let r = 0; r < 8; r++) {
    let best = null, bd = Infinity;
    for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dz)) !== r || blocksWalk(cx + dx, cz + dz)) continue;
      const p = toWorld(cx + dx, cz + dz), d = Math.hypot(p.x - x, p.z - z);
      if (d < bd) { bd = d; best = p; }
    }
    if (best) return best;
  }
  return { x: 0, z: -5 };
}

/** A* a 8 direzioni senza tagliare gli angoli. Restituisce punti di mondo. */
export function findPath(ax, az, bx, bz) {
  // il campo è a specchio: chi va verso sinistra calcola il percorso riflesso,
  // così a parità di lunghezza le due squadre scelgono strade equivalenti
  if (ax > bx) return findPath(-ax, az, -bx, bz).map((p) => ({ x: -p.x, z: p.z }));
  const a0 = nearestFree(ax, az), b0 = nearestFree(bx, bz);
  const a = toCell(a0.x, a0.z), b = toCell(b0.x, b0.z);
  const start = a.cz * W + a.cx, goal = b.cz * W + b.cx;
  const g = new Float64Array(W * H).fill(Infinity), from = new Int32Array(W * H).fill(-1);
  const closed = new Uint8Array(W * H), open = [start];
  const h = (i) => Math.hypot((i % W) - b.cx, Math.floor(i / W) - b.cz);
  g[start] = 0;
  while (open.length) {
    let k = 0;
    for (let i = 1; i < open.length; i++) if (g[open[i]] + h(open[i]) < g[open[k]] + h(open[k])) k = i;
    const cur = open.splice(k, 1)[0];
    if (cur === goal) break;
    if (closed[cur]) continue;
    closed[cur] = 1;
    const cx = cur % W, cz = Math.floor(cur / W);
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      if ((!dx && !dz) || blocksWalk(cx + dx, cz + dz)) continue;
      if (dx && dz && (blocksWalk(cx + dx, cz) || blocksWalk(cx, cz + dz))) continue;
      const n = (cz + dz) * W + cx + dx, cost = g[cur] + (dx && dz ? Math.SQRT2 : 1);
      if (cost < g[n]) { g[n] = cost; from[n] = cur; open.push(n); }
    }
  }
  if (goal !== start && from[goal] < 0) return [];
  const out = [];
  for (let i = goal; i >= 0 && i !== start; i = from[i]) out.push(toWorld(i % W, Math.floor(i / W)));
  return out.reverse();
}
