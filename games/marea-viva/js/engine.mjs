// Marea Viva: pure game rules, shared by the game, the simulation and the tests.
export const SIZE = 6;
export const CREATURES = ['shell', 'star', 'crab', 'horse', 'jelly', 'puffer'];
export const PEARL = 'pearl';
export const WEIGHTS = { shell: 21, star: 19, crab: 17, horse: 15, jelly: 12, puffer: 10, pearl: 4.5 };
export const MIN_TOTAL = 5;
export const MAX_GROWTH = 3;
export const FREE_TRIGGER = 3;
export const FREE_SPINS = 10;
export const FREE_START_MULT = 3;
export const FREE_PEARL_STEP = 2;
export const RETRIGGER = 4;
export const FREE_LIMIT = 30;
export const MAX_WIN_X = 5000;
export const BETS = [100, 200, 500, 1000];
export const START_CREDITS = 10000;
export const BANDS = [5, 6, 7, 9, 12]; // lower bound of each total-size band
// Credits paid for a bet of 100, one value per band.
export const PAYTABLE = {
  shell: [55, 80, 135, 270, 680],
  star: [70, 110, 175, 355, 950],
  crab: [80, 135, 220, 460, 1360],
  horse: [110, 190, 325, 680, 2175],
  jelly: [165, 270, 490, 1090, 4080],
  puffer: [220, 410, 815, 1905, 6800],
};

export function pay(creature, total) {
  if (total < MIN_TOTAL) return 0;
  let band = 0;
  while (band + 1 < BANDS.length && total >= BANDS[band + 1]) band++;
  return PAYTABLE[creature][band];
}

const KINDS = Object.keys(WEIGHTS);
const TOTAL_WEIGHT = KINDS.reduce((a, k) => a + WEIGHTS[k], 0);

export function randomKind(rng) {
  let r = rng() * TOTAL_WEIGHT;
  for (const k of KINDS) if ((r -= WEIGHTS[k]) < 0) return k;
  return KINDS[KINDS.length - 1];
}

export function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let nextId = 1;
export const makeCell = (kind, size = 1) => ({ id: nextId++, kind, size });
// grid[row * SIZE + col]; row 0 is the top.
export const newGrid = (rng) => Array.from({ length: SIZE * SIZE }, () => makeCell(randomKind(rng)));

const NEIGHBOURS = Array.from({ length: SIZE * SIZE }, (_, i) => {
  const r = Math.floor(i / SIZE), c = i % SIZE, out = [];
  if (r > 0) out.push(i - SIZE);
  if (r < SIZE - 1) out.push(i + SIZE);
  if (c > 0) out.push(i - 1);
  if (c < SIZE - 1) out.push(i + 1);
  return out;
});

export function findClusters(grid) {
  const seen = new Array(grid.length).fill(false);
  const found = [];
  for (let start = 0; start < grid.length; start++) {
    const kind = grid[start].kind;
    if (seen[start] || kind === PEARL) continue;
    seen[start] = true;
    const cells = [start];
    let total = 0;
    for (let k = 0; k < cells.length; k++) {
      total += grid[cells[k]].size;
      for (const n of NEIGHBOURS[cells[k]]) {
        if (!seen[n] && grid[n].kind === kind) { seen[n] = true; cells.push(n); }
      }
    }
    // A lone grown creature never wins by itself.
    if (cells.length >= 2 && total >= MIN_TOTAL) found.push({ kind, cells, total });
  }
  return found;
}

// The survivor of a cluster: the biggest, then the lowest, then the leftmost.
export function anchorOf(grid, cells) {
  return cells.reduce((best, i) => {
    const d = grid[i].size - grid[best].size
      || Math.floor(i / SIZE) - Math.floor(best / SIZE)
      || (best % SIZE) - (i % SIZE);
    return d > 0 ? i : best;
  });
}

// Resolves one cascade step in place. Returns null when nothing wins.
export function step(grid, multiplier, rng, pearlStep = 1) {
  const clusters = findClusters(grid);
  if (!clusters.length) return null;
  const burst = new Set();
  const grown = [];
  const pearls = new Set();
  let base = 0;
  for (const cl of clusters) {
    cl.pay = pay(cl.kind, cl.total);
    base += cl.pay;
    const anchor = anchorOf(grid, cl.cells);
    const survives = grid[anchor].size < MAX_GROWTH;
    for (const i of cl.cells) {
      if (i === anchor && survives) grown.push(i);
      else burst.add(i);
      for (const n of NEIGHBOURS[i]) if (grid[n].kind === PEARL) pearls.add(n);
    }
  }
  const mult = multiplier + pearls.size * pearlStep;
  const grownIds = grown.map((i) => {
    grid[i] = { ...grid[i], size: grid[i].size + 1 };
    return grid[i].id;
  });
  const removed = [...burst, ...pearls];
  const removedIds = removed.map((i) => grid[i].id);
  const gone = new Set(removed);
  for (let c = 0; c < SIZE; c++) {
    let write = SIZE - 1;
    for (let r = SIZE - 1; r >= 0; r--) {
      const i = r * SIZE + c;
      if (!gone.has(i)) grid[write-- * SIZE + c] = grid[i];
    }
    while (write >= 0) grid[write-- * SIZE + c] = makeCell(randomKind(rng));
  }
  return { clusters, removedIds, grownIds, pearls: pearls.size, multiplier: mult, win: base * mult };
}

// One whole spin. `win` is expressed for a bet of 100.
export function playSpin(rng, { multiplier = 1, pearlStep = 1, record = false } = {}) {
  const grid = newGrid(rng);
  const first = record ? grid.slice() : null;
  const steps = [];
  let win = 0, pearls = 0, cascades = 0, s;
  while (win < MAX_WIN_X * 100 && (s = step(grid, multiplier, rng, pearlStep))) {
    multiplier = s.multiplier;
    pearls += s.pearls;
    win += s.win;
    cascades++;
    if (record) steps.push({ ...s, grid: grid.slice() });
  }
  return { first, steps, win, pearls, multiplier, cascades };
}

// A paid spin plus the free spins it triggers. Wins are for a bet of 100.
export function playRound(rng, { record = false } = {}) {
  const base = playSpin(rng, { record });
  const cap = MAX_WIN_X * 100;
  let total = Math.min(base.win, cap);
  const free = [];
  let left = base.pearls >= FREE_TRIGGER && total < cap ? FREE_SPINS : 0;
  let awarded = left, multiplier = FREE_START_MULT;
  while (left > 0 && total < cap) {
    left--;
    const spin = playSpin(rng, { multiplier, pearlStep: FREE_PEARL_STEP, record });
    multiplier = spin.multiplier;
    spin.paid = Math.min(spin.win, cap - total);
    total += spin.paid;
    if (spin.pearls >= FREE_TRIGGER) {
      const extra = Math.min(RETRIGGER, FREE_LIMIT - awarded);
      awarded += extra;
      left += extra;
      spin.extra = extra;
    }
    spin.left = left;
    free.push(spin);
  }
  return { base, free, total, freeAwarded: awarded };
}
