import type { Localized } from '../data/types';

export const cabinets = [
  {
    id: 'stirone',
    name: { it: 'Slalom sullo Stirone', en: 'Stirone Slalom' },
    hint: { it: 'Cambia corsia, raccogli le stelle ed evita i tronchi.', en: 'Switch lanes, collect stars and dodge logs.' },
    color: 0x4af5cb
  },
  {
    id: 'segnali',
    name: { it: 'Segnali nella notte', en: 'Signals After Dark' },
    hint: { it: 'Premi quando la luce passa nella zona verde.', en: 'Press as the light passes through the green zone.' },
    color: 0xffc15e
  },
  {
    id: 'portici',
    name: { it: 'Labirinto dei portici', en: 'Arcade Alley Maze' },
    hint: { it: 'Raccogli tutte le monete e raggiungi la porta entro 35 secondi.', en: 'Collect every coin and reach the door within 35 seconds.' },
    color: 0xff72c2
  }
] as const satisfies readonly { id: string; name: Localized; hint: Localized; color: number }[];

export type CabinetId = (typeof cabinets)[number]['id'];
export type ArcadeKey = 'left' | 'right' | 'up' | 'down' | 'fire';

export const maze = [
  '###########',
  '#P..#....E#',
  '###.#.###.#',
  '#...#.#...#',
  '#.###.#.#.#',
  '#.....#.#.#',
  '#.#####.#.#',
  '#.......#.#',
  '###########'
];
const coinCells = [[3, 1], [1, 5], [7, 7], [9, 3], [5, 1]];

export function createArcade(id: CabinetId, random = Math.random) {
  const state = {
    time: 0, score: 0, lives: 3, finished: false,
    lane: 1, rows: [] as { lane: number; y: number; coin: boolean }[],
    signal: 0, zone: 0.66, hits: 0,
    x: 1, y: 1, coins: new Set(coinCells.map(([x, y]) => y * 11 + x))
  };
  let spawn = 0.65;
  let previousSignal = 0;
  let usedSignal = false;
  const signalWidth = () => Math.max(0.055, 0.13 - state.hits * 0.009);

  function tick(dt: number) {
    if (state.finished) return;
    state.time += dt;
    if (id === 'portici') {
      state.finished = state.time >= 35;
    } else if (id === 'segnali') {
      const rate = 0.63 + state.hits * 0.06;
      state.signal = (state.signal + dt * rate) % 1;
      if (state.signal < previousSignal) {
        if (!usedSignal) state.lives--;
        usedSignal = false;
      }
      previousSignal = state.signal;
      state.finished = state.lives <= 0 || state.hits >= 10;
    } else {
      spawn -= dt;
      const speed = 0.44 + Math.min(state.time, 35) * 0.012;
      if (spawn <= 0) {
        spawn += Math.max(0.32, 0.95 - state.time * 0.016);
        state.rows.push({ lane: Math.floor(random() * 3), y: 0, coin: random() < 0.43 });
      }
      for (const row of state.rows) {
        const previous = row.y;
        row.y += speed * dt;
        if (previous < 0.84 && row.y >= 0.84 && state.lane === row.lane) {
          if (row.coin) state.score += 25;
          else state.lives--;
          row.y = 2;
        }
      }
      state.rows = state.rows.filter(row => row.y < 1);
      state.finished = state.lives <= 0 || state.time >= 40;
      state.score = Math.max(state.score, 0);
    }
  }

  function press(key: ArcadeKey) {
    if (state.finished) return;
    if (id === 'stirone') {
      if (key === 'left') state.lane = Math.max(0, state.lane - 1);
      if (key === 'right') state.lane = Math.min(2, state.lane + 1);
    } else if (id === 'segnali' && key === 'fire' && !usedSignal) {
      usedSignal = true;
      const error = Math.abs(state.signal - state.zone);
      if (error <= signalWidth() / 2) {
        state.score += 100 + Math.round(100 * (1 - 2 * error / signalWidth()));
        state.hits++;
        state.zone = 0.30 + random() * 0.48;
      } else {
        state.lives--;
      }
      state.finished = state.lives <= 0 || state.hits >= 10;
    } else if (id === 'portici' && key !== 'fire') {
      const delta = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[key];
      const x = state.x + delta[0], y = state.y + delta[1];
      if (!maze[y]?.[x] || maze[y][x] === '#') return;
      state.x = x;
      state.y = y;
      if (state.coins.delete(y * 11 + x)) state.score += 100;
      if (!state.coins.size && maze[y][x] === 'E') {
        state.score += Math.max(0, Math.ceil(35 - state.time)) * 10;
        state.finished = true;
      }
    }
  }

  return { state, tick, press, signalWidth };
}
