const MAX_WIN_X = 5000;
const LINE_PATTERNS = [
  [0,0,0,0,0,0], [1,1,1,1,1,1], [2,2,2,2,2,2],
  [0,1,2,1,0,1], [2,1,0,1,2,1], [0,0,1,2,2,1],
  [2,2,1,0,0,1], [1,0,0,0,1,2], [1,2,2,2,1,0],
  [0,1,1,1,2,2], [2,1,1,1,0,0], [1,0,1,2,1,0]
];
const CLUSTER_DIRS = [[1,0],[-1,0],[0,1],[0,-1]];
const LADDER = { 3: .36, 4: .8, 5: 1.8, 6: 4.2 };

export const secureRandom = () => crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296;
const clamp = (n, max) => Math.min(n, max);

function pick(slot, rng, free = false, gear = 2) {
  let total = 0;
  const weights = slot.symbols.map((symbol) => {
    let weight = symbol.weight;
    if (free && symbol.wild) weight *= slot.id === 'neon-rush' ? 1.6 : 1.2;
    if (free && symbol.feature) weight *= .8;
    if (slot.id === 'turbo-jackpot' && symbol.feature) weight *= slot.gearFactors[gear - 1] || 1;
    total += weight;
    return weight;
  });
  let roll = rng() * total;
  for (let i = 0; i < slot.symbols.length; i++) {
    roll -= weights[i];
    if (roll < 0) {
      const symbol = slot.symbols[i];
      return slot.freezeChance && !symbol.feature && !symbol.wild && rng() < slot.freezeChance
        ? { ...symbol, frozen: true }
        : symbol;
    }
  }
  return slot.symbols.at(-1);
}

function makeBoard(slot, rng, free, gear = 2) {
  return Array.from({ length: slot.cols * slot.rows }, () => pick(slot, rng, free, gear));
}
const at = (board, slot, row, col) => board[row * slot.cols + col];
const wildId = (slot) => slot.symbols.find((s) => s.wild)?.id;
const matching = (candidate, target, slot) => candidate.id === target || candidate.id === wildId(slot);

function countFeature(board, slot) {
  return board.reduce((n, symbol) => n + (symbol.id === slot.featureSymbol ? 1 : 0), 0);
}

function lineWins(board, slot, bet) {
  const patterns = LINE_PATTERNS.map((pattern) => slot.cols === 5 ? pattern.slice(0, 5) : pattern);
  const winners = new Set();
  let total = 0, hits = 0;
  for (const pattern of patterns) {
    const first = at(board, slot, pattern[0], 0);
    if (!first || first.feature || first.bomb) continue;
    let target = first.wild ? null : first.id;
    if (!target) {
      target = slot.symbols.filter((s) => !s.feature && !s.wild && !s.bomb).sort((a,b) => b.pay-a.pay)[0]?.id;
    }
    let run = 0;
    for (let col = 0; col < slot.cols; col++) {
      if (matching(at(board, slot, pattern[col], col), target, slot)) run++;
      else break;
    }
    if (run >= 3) {
      const base = slot.symbols.find((s) => s.id === target)?.pay ?? 1;
      total += bet * base * (LADDER[Math.min(run, 6)] || LADDER[6]);
      for (let col=0; col<run; col++) winners.add(pattern[col]*slot.cols+col);
      hits++;
    }
  }
  return { total, hits, winners: [...winners] };
}

function waysWins(board, slot, bet) {
  const winners = new Set();
  let total = 0, hits = 0;
  const targets = slot.symbols.filter((s) => !s.feature && !s.wild && !s.bomb);
  for (const target of targets) {
    let ways = 1, run = 0;
    for (let col = 0; col < slot.cols; col++) {
      let count = 0;
      for (let row = 0; row < slot.rows; row++) if (matching(at(board, slot, row, col), target.id, slot)) count++;
      if (!count) break;
      ways *= count;
      run++;
    }
    if (run >= 3) {
      total += bet * target.pay * (LADDER[Math.min(run, 6)] || LADDER[6]) * Math.min(ways, 180);
      board.forEach((s,i) => { if (i % slot.cols < run && matching(s,target.id,slot)) winners.add(i); });
      hits += Math.min(ways, 180);
    }
  }
  if (slot.id === 'dragon-peak' && hits > 0) {
    const wilds = board.reduce((n, symbol) => n + (symbol.wild ? 1 : 0), 0);
    total *= 1 + Math.min(3, wilds);
  }
  return { total, hits, winners: [...winners] };
}

function clusters(board, slot) {
  const seen = new Set(), groups = [];
  for (let start = 0; start < board.length; start++) {
    const seed = board[start];
    if (seen.has(start) || seed.feature || seed.bomb || seed.frozen) continue;
    const target = seed.wild ? null : seed.id;
    const group = [start]; seen.add(start);
    for (let i = 0; i < group.length; i++) {
      const index = group[i], row = Math.floor(index / slot.cols), col = index % slot.cols;
      for (const [dr, dc] of CLUSTER_DIRS) {
        const r = row + dr, c = col + dc, next = r * slot.cols + c;
        if (r < 0 || r >= slot.rows || c < 0 || c >= slot.cols || seen.has(next)) continue;
        const accepted = target ? matching(board[next], target, slot) : Boolean(board[next].wild);
        if (!accepted || board[next].feature || board[next].bomb || board[next].frozen) continue;
        seen.add(next); group.push(next);
      }
    }
    if (group.length >= (slot.minCluster || 4)) groups.push({ target: target || 'wild', cells: group });
  }
  return groups;
}

function gravityStep(board, clear, slot, rng, free, direction, gear) {
  const next = board.slice();
  const origins = board.map((_,i) => i);
  const writeSegment = (indexes) => {
    if (!indexes.length) return;
    const kept = indexes.filter(index => !clear.has(index));
    const survivors = kept.map(index => board[index]);
    const blanks = indexes.length - survivors.length;
    const fill = Array.from({ length: blanks }, () => pick(slot, rng, free, gear));
    const values = direction === 'up' || direction === 'left' ? [...survivors, ...fill] : [...fill, ...survivors];
    const start = direction === 'up' || direction === 'left' ? 0 : blanks;
    indexes.forEach((index, i) => {
      next[index] = values[i];
      // Symbol types repeat, so preserve the exact source position, including around ice.
      origins[index] = kept[i-start] ?? null;
    });
  };
  const processLine = (indexes) => {
    let segment = [];
    for (const index of indexes) {
      if (board[index].frozen && !clear.has(index)) {
        writeSegment(segment);
        next[index] = board[index];
        segment = [];
      } else segment.push(index);
    }
    writeSegment(segment);
  };
  if (direction === 'left' || direction === 'right') {
    for (let row = 0; row < slot.rows; row++) processLine(Array.from({ length: slot.cols }, (_, col) => row * slot.cols + col));
  } else {
    for (let col = 0; col < slot.cols; col++) processLine(Array.from({ length: slot.rows }, (_, row) => row * slot.cols + col));
  }
  return { next, origins };
}

function clusterWins(board, slot, bet, rng, free, gear) {
  let total = 0, hits = 0, cascades = 0, multiplier = free ? 1.5 : 1;
  const max = bet * MAX_WIN_X;
  const cascadeBoards = [], gravityNames = [], removals = [], cascadeOrigins = [];
  let iceBroken = 0;
  const gravityCycle = ['down', 'left', 'up', 'right'];
  while (cascades < 5) {
    const found = clusters(board, slot);
    if (!found.length) break;
    const clear = new Set();
    for (const group of found) {
      const symbol = slot.symbols.find((s) => s.id === group.target) || slot.symbols.find((s) => s.wild);
      const size = group.cells.length;
      const gravityFactor = slot.id === 'cosmic-collapse' ? (1 + cascades * .45) : 1;
      total += bet * (symbol?.pay || .8) * (size - 1) / 2 * multiplier * gravityFactor;
      hits += size;
      group.cells.forEach((index) => clear.add(index));
      for (const index of group.cells) {
        const row = Math.floor(index / slot.cols), col = index % slot.cols;
        for (const [dr, dc] of CLUSTER_DIRS) {
          const r = row + dr, c = col + dc;
          if (r < 0 || r >= slot.rows || c < 0 || c >= slot.cols) continue;
          const neighbour = r * slot.cols + c;
          if (board[neighbour]?.frozen && !clear.has(neighbour)) { clear.add(neighbour); iceBroken++; }
          if (board[neighbour]?.bomb) {
            clear.add(neighbour);
            for (const [blastRow, blastCol] of CLUSTER_DIRS) {
              const br = r + blastRow, bc = c + blastCol;
              if (br >= 0 && br < slot.rows && bc >= 0 && bc < slot.cols) clear.add(br * slot.cols + bc);
            }
          }
        }
      }
    }
    if (total >= max) { total = max; break; }
    const gravity = slot.id === 'cosmic-collapse' ? gravityCycle[cascades % gravityCycle.length] : slot.id === 'valle-vento' && free ? 'up' : 'down';
    const { next, origins } = gravityStep(board, clear, slot, rng, free, gravity, gear);
    board.splice(0, board.length, ...next);
    cascades++;
    gravityNames.push(gravity);
    cascadeOrigins.push(origins);
    removals.push([...clear]);
    cascadeBoards.push(board.slice());
    multiplier += slot.id === 'candy-blast' ? .25 : (slot.id === 'cosmic-collapse' || (free && slot.id === 'valle-vento')) ? .5 : .12;
  }
  return { total, hits, cascades, cascadeBoards, gravityNames, removals, cascadeOrigins, iceBroken };
}

function holdBonus(board, slot, bet, rng) {
  const coinId = slot.featureSymbol, held = new Map();
  board.forEach((symbol, index) => { if (symbol.id === coinId) held.set(index, 1 + Math.floor(rng() * 5)); });
  let respins = 3, totalRespins = 0;
  const snapshots = [];
  while (respins > 0 && totalRespins < 24) {
    totalRespins++;
    let newCoin = false;
    for (let index = 0; index < board.length; index++) {
      if (!held.has(index)) {
        board[index] = pick(slot, rng);
      }
      if (!held.has(index) && board[index].id === coinId) {
        held.set(index, 1 + Math.floor(rng() * 5));
        newCoin = true;
      }
    }
    for (const [index, value] of held) board[index] = { ...slot.symbols.find((s) => s.id === coinId), value };
    snapshots.push(board.slice());
    respins = newCoin ? 3 : respins - 1;
  }
  const values = [...held.values()].reduce((sum, value) => sum + value, 0);
  return { total: bet * values * .6, coins: held.size, respins: totalRespins, snapshots };
}

function recipeWins(board, slot, bet, recipes) {
  const winners = new Set(), completed = [];
  let total = 0;
  for (const recipe of recipes) {
    const used = new Set(winners);
    for (const ingredient of recipe.needs) {
      let index = board.findIndex((s,i) => !used.has(i) && s.id === ingredient);
      if (index < 0) index = board.findIndex((s,i) => !used.has(i) && s.wild);
      if (index < 0) break;
      used.add(index);
    }
    if (used.size - winners.size !== recipe.needs.length) continue;
    used.forEach(i => winners.add(i));
    total += bet * recipe.pay;
    completed.push(recipe.name);
  }
  return { total, hits: winners.size, completed, winners: [...winners] };
}

function transformBloodMoon(board, slot, rng) {
  const moonCells = board.flatMap((symbol, index) => symbol.id === slot.featureSymbol ? [index] : []);
  const transformed = new Set();
  const vampire = slot.symbols.find((symbol) => symbol.id === slot.transformTo);
  for (const index of moonCells) {
    const row = Math.floor(index / slot.cols), col = index % slot.cols;
    let candidates = CLUSTER_DIRS.map(([dr, dc]) => [row + dr, col + dc])
      .filter(([r, c]) => r >= 0 && r < slot.rows && c >= 0 && c < slot.cols)
      .map(([r, c]) => r * slot.cols + c)
      .filter((candidate) => slot.transformFrom.includes(board[candidate].id) && !transformed.has(candidate));
    if (!candidates.length) candidates = board.flatMap((symbol, candidate) => slot.transformFrom.includes(symbol.id) && !transformed.has(candidate) ? [candidate] : []);
    if (!candidates.length || !vampire) continue;
    const target = candidates[Math.floor(rng() * candidates.length)];
    board[target] = { ...vampire, transformed: true };
    transformed.add(target);
  }
  return transformed.size;
}

function hatchMysteries(board, slot, rng) {
  const prizes = slot.mysteryIds.map((id) => slot.symbols.find((symbol) => symbol.id === id)).filter(Boolean);
  let count = 0;
  for (let index = 0; index < board.length; index++) {
    if (board[index].id !== slot.featureSymbol || !prizes.length) continue;
    board[index] = { ...prizes[Math.floor(rng() * prizes.length)], hatched: true };
    count++;
  }
  return count;
}

export function resolveSpin(slot, bet, { free = false, stickyWilds = [], gear = 2, rng = secureRandom } = {}) {
  const board = makeBoard(slot, rng, free, gear);
  const wild = slot.symbols.find((symbol) => symbol.wild);
  if (free && slot.id === 'oro-di-ra' && wild) {
    for (const index of stickyWilds) if (index >= 0 && index < board.length) board[index] = wild;
  }
  if (free && slot.id === 'neon-rush' && wild) {
    const newWilds = [];
    board.forEach((symbol, index) => {
      if (!symbol.wild || rng() > .2) return;
      const col = index % slot.cols, row = Math.floor(index / slot.cols);
      const candidates = [[row, col - 1],[row, col + 1],[row - 1, col],[row + 1, col]]
        .filter(([r,c]) => r >= 0 && r < slot.rows && c >= 0 && c < slot.cols)
        .map(([r,c]) => r * slot.cols + c).filter((candidate) => !board[candidate].feature);
      if (candidates.length) newWilds.push(candidates[Math.floor(rng() * candidates.length)]);
    });
    newWilds.forEach((index) => { board[index] = wild; });
  }
  const featureCount = countFeature(board, slot);
  const initialBoard = board.slice();
  const transformed = slot.id === 'blood-moon' ? transformBloodMoon(board, slot, rng) : 0;
  const hatched = slot.id === 'jurassic-gold' ? hatchMysteries(board, slot, rng) : 0;
  const firstBoard = board.slice();
  let result = { total: 0, hits: 0, cascades: 0 };
  if (slot.id === 'manga-rush') {
    const mirror = i => i + slot.cols - 1 - 2 * (i % slot.cols);
    const right = lineWins(board.map((_,i) => board[mirror(i)]), slot, bet);
    const left = free ? lineWins(board, slot, bet) : { total:0, hits:0, winners:[] };
    result = { total:right.total + left.total, hits:right.hits + left.hits,
      winners:[...new Set([...right.winners.map(mirror), ...left.winners])] };
  } else if (slot.game === 'lines') result = lineWins(board, slot, bet);
  else if (slot.game === 'ways') result = waysWins(board, slot, bet);
  else if (slot.game === 'alchemy') result = recipeWins(board, slot, bet, slot.alchemyRecipes);
  else if (slot.game === 'recipe') result = recipeWins(board, slot, bet, slot.recipes);
  else result = clusterWins(board, slot, bet, rng, free);
  if (slot.id === 'turbo-jackpot') result.total *= slot.gearPayouts[gear - 1] || 1;
  let feature = null, freeAward = 0;
  if (slot.game === 'hold' && featureCount >= slot.trigger) {
    feature = holdBonus(board, slot, bet, rng);
    result.total += feature.total;
    feature = { ...feature, type: 'hold' };
  } else if (slot.id === 'krakens-treasure' && featureCount >= slot.trigger) {
    feature = { type: 'route' };
  } else if (featureCount >= slot.trigger) {
    freeAward = slot.freeAward;
    feature = { type: 'free', count: freeAward };
  }
  result.total = clamp(Math.floor(result.total), bet * MAX_WIN_X);
  const stickyWildsNext = slot.id === 'oro-di-ra' ? board.reduce((indexes, symbol, index) => {
    if (symbol.wild) indexes.push(index);
    return indexes;
  }, []) : [];
  return { initialBoard, firstBoard, board, winners: result.winners || [], total: result.total, hits: result.hits, cascades: result.cascades, cascadeOrigins: result.cascadeOrigins || [], removals: result.removals || [], cascadeBoards: result.cascadeBoards || [], gravityNames: result.gravityNames || [], featureCount, feature, freeAward, stickyWilds: stickyWildsNext, transformed, hatched, iceBroken: result.iceBroken || 0, completedRecipes: result.completed || [] };
}

export function resolveRoute(slot, bet, route, rng = secureRandom) {
  const choices = {
    calm: { chance: .88, multiplier: .8, fallback: .12 },
    deep: { chance: .59, multiplier: 2.8, fallback: .3 },
    storm: { chance: .22, multiplier: 8.5, fallback: .6 }
  };
  const choice = choices[route] || choices.deep;
  const success = rng() < choice.chance;
  const award = Math.floor(bet * (success ? choice.multiplier : choice.fallback));
  return { award, success, label: success ? `Rotta trovata · +${award} crediti` : 'La tempesta ha nascosto il forziere.' };
}
