// One match, in whole ticks of 1/60 s. No drawing, no sound, no clock: the page
// calls step() and the actions, and reads `events`.
import { Board, CLEAR, FROST, LEAD, EMPTY } from './board.js';
import { ROT, SHAPE_IDS, SMALL_IDS, cellColours, nudges } from './pieces.js';
import { Rng } from './rng.js';

export const W = 7, H = 13, TICKS = 60, SAVE_VERSION = 1;
export const QUEUE = 3;
const GRACE = 30, GRACE_MOVES = 12;   // resting piece: half a second, renewed at most 12 times
const FALL_TICKS = 3, LIGHT_STEP = 2, LIGHT_TAIL = 16;
export const PANES_PER_LEVEL = 4;

export const MODES = {
  endless: { gravity: true, undo: 0 },
  daily: { gravity: true, undo: 0, pieces: 45 },
  calm: { gravity: false, undo: 40, drains: true },
  puzzle: { gravity: false, undo: 40 },
};
export const fallInterval = (level) => Math.max(5, Math.round(52 * 0.87 ** (level - 1)));
export const hotTicks = (level) => Math.max(30, 66 - 3 * (level - 1));
export const dayKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const TWISTS = ['plain', 'frost', 'lead', 'two'];

export class Game {
  constructor({ mode = 'endless', seed = 1, puzzle = null, day = null, level = 1 } = {}) {
    this.mode = mode; this.rules = MODES[mode]; this.seed = seed; this.day = day;
    this.rng = new Rng(mode === 'daily' ? `day:${day}` : seed);
    this.board = new Board(W, H); this.puzzle = puzzle;
    Object.assign(this, {
      tick: 0, score: 0, panes: 0, cells: 0, best: 0, bestPane: 0, chain: 0, level, startLevel: level, placed: 0, drains: 0, undone: 0,
      shapes: [], colours: [], clears: [], queue: [], piece: null, phase: 'fall', t: 0, soft: false, events: [], history: [], twist: 'plain', lit: null, hot: null,
    });
    if (puzzle) {
      puzzle.board.forEach((row, k) => [...row].forEach((ch, x) => { this.board.c[(H - puzzle.board.length + k) * W + x] = ch === '.' ? 0 : +ch; }));
      this.queue = puzzle.pieces.map((p) => ({ ...p }));
    } else {
      if (mode === 'daily') this.setupDaily();
      while (this.queue.length < QUEUE) this.queue.push(this.draw());
    }
    this.spawn();
  }

  // ---- piece order: every bag of seven holds each shape once, every colour bag
  // holds each colour twice, one piece in ten is clear glass
  get colourCount() { return this.mode === 'calm' ? 3 : this.level >= 7 ? 4 : 3; }
  get twoChance() { return this.twist === 'two' ? 0.5 : this.mode === 'calm' ? 0.15 : this.level < 3 ? 0 : Math.min(0.35, 0.1 + 0.03 * (this.level - 3)); }
  colour() {
    if (!this.colours.length) { const n = this.colourCount; this.colours = this.rng.shuffle(Array.from({ length: n * 2 }, (_, i) => 1 + (i % n))); }
    return this.colours.pop();
  }
  draw() {
    if (!this.clears.length) this.clears = this.rng.shuffle([1, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
    if (this.clears.pop()) return { shape: SMALL_IDS[this.rng.int(3)], a: CLEAR };
    if (!this.shapes.length) this.shapes = this.rng.shuffle([...SHAPE_IDS]);
    const p = { shape: this.shapes.pop(), a: this.colour() };
    if (this.rng.next() < this.twoChance) { const b = this.colour(); if (b !== p.a) p.b = b; }
    return p;
  }
  setupDaily() {
    this.twist = TWISTS[this.rng.int(TWISTS.length)]; this.level = this.startLevel = 2;
    const b = this.board, put = (n, kind, rows) => { while (n) { const i = (H - 1 - this.rng.int(rows)) * W + this.rng.int(W); if (!b.c[i]) { b.c[i] = kind; n--; } } };
    if (this.twist === 'frost') { put(6, FROST, 2); b.settle(); }
    if (this.twist === 'lead') put(3, LEAD, 5);
  }

  emit(type, data) { this.events.push({ type, ...data }); }
  cellsOf(p = this.piece) { return ROT[p.shape][p.r].cells; }

  spawn() {
    this.chain = 0; this.soft = false; this.hot = null; this.lit = null;
    const left = this.rules.pieces ? this.rules.pieces - this.placed : Infinity;
    if (this.puzzle && this.goalMet()) return this.finish('won');
    if (left <= 0) return this.finish('over', 'complete');
    if (this.puzzle && !this.queue.length) return this.finish('lost');
    const s = this.queue.shift(), R = ROT[s.shape][0];
    if (!this.puzzle) this.queue.push(this.draw());
    const p = { ...s, r: 0, x: Math.floor((W - (R.x1 - R.x0 + 1)) / 2) - R.x0, y: -R.y0 };
    if (!this.board.fits(R.cells, p.x, p.y)) {
      if (this.rules.drains) { this.drain(); while (!this.board.fits(R.cells, p.x, p.y)) this.drain(); }
      else { this.piece = p; return this.finish(this.puzzle ? 'lost' : 'over', 'full'); }
    }
    this.piece = p; this.phase = 'fall'; this.t = 0; this.grace = 0; this.graceMoves = 0;
    if (this.rules.undo) { this.history.push(this.snapshot()); if (this.history.length > this.rules.undo + 1) this.history.shift(); }
    this.emit('spawn');
  }
  finish(phase, why) { this.phase = phase; this.emit(phase, { why }); }
  // calm mode never ends: the two lowest rows run out of the kiln
  drain() {
    const c = this.board.c; this.emit('drain', { cells: Array.from(c.subarray((H - 2) * W)) });
    c.copyWithin(2 * W, 0, (H - 2) * W); c.fill(EMPTY, 0, 2 * W); this.drains++;
  }
  goalMet() {
    const g = this.puzzle.goal;
    if (g.type === 'empty') return this.board.isEmpty();
    if (g.type === 'frost') return !this.board.count(FROST);
    if (g.type === 'panes') return this.panes >= g.n;
    return this.best >= g.n; // chain
  }

  // ---- actions: they act at once, between two ticks
  get canPlay() { return this.phase === 'fall' && !!this.piece; }
  get grounded() { return !this.board.fits(this.cellsOf(), this.piece.x, this.piece.y + 1); }
  touched() { if (this.grace && this.graceMoves < GRACE_MOVES) { this.grace = 0; this.graceMoves++; } }
  move(dx) {
    if (!this.canPlay) return false;
    const p = this.piece;
    if (!this.board.fits(this.cellsOf(), p.x + dx, p.y)) { this.emit('bump', { dx }); return false; }
    p.x += dx; this.touched(); this.emit('move', { dx }); return true;
  }
  rotate(dir = 1) {
    if (!this.canPlay) return false;
    const p = this.piece, r = (p.r + dir + 4) % 4, cells = ROT[p.shape][r].cells;
    for (const [dx, dy] of nudges(dir)) {
      const y = p.y + dy;
      if (cells.every((c) => y + c[1] >= 0) && this.board.fits(cells, p.x + dx, y)) {
        Object.assign(p, { r, x: p.x + dx, y }); this.touched(); this.emit('rotate', { dir }); return true;
      }
    }
    // at the very top a taller side may need a row that is not there: slip down one
    if (this.board.fits(cells, p.x, p.y + 1) && cells.every((c) => p.y + 1 + c[1] >= 0)) { p.r = r; p.y++; this.touched(); this.emit('rotate', { dir }); return true; }
    this.emit('bump', { dx: 0 }); return false;
  }
  landingY() { const p = this.piece, c = this.cellsOf(); let y = p.y; while (this.board.fits(c, p.x, y + 1)) y++; return y; }
  drop() {
    if (!this.canPlay) return false;
    const from = this.piece.y; this.piece.y = this.landingY(); this.land(this.piece.y - from); return true;
  }
  land(rows) {
    const p = this.piece, idx = this.cellsOf().map(([x, y]) => (p.y + y) * W + p.x + x), col = cellColours(p);
    idx.forEach((i, k) => { this.board.c[i] = col[k]; });
    this.piece = null; this.placed++; this.emit('land', { cells: idx, rows });
    const probe = this.board.clone(), to = probe.pour(idx);
    if (to.some((v, k) => v !== idx[k])) { this.hot = { cells: idx, to }; this.phase = 'hot'; this.t = 0; this.emit('hot', { cells: idx }); }
    else { this.phase = 'settle'; this.t = FALL_TICKS; }
  }
  get hotFor() { return this.rules.gravity ? hotTicks(this.level) : 110; }
  melt() {
    if (this.phase !== 'hot') return false;
    const from = this.hot.cells, to = this.board.pour(from);
    this.emit('pour', { moves: from.map((f, k) => [f, to[k]]) }); this.hot = null; this.phase = 'settle'; this.t = -5; return true;
  }
  cool() {
    if (this.phase !== 'hot') return false;
    this.emit('cool', { cells: this.hot.cells }); this.hot = null; this.phase = 'settle'; this.t = FALL_TICKS; return true;
  }

  // ---- time
  step() {
    this.tick++; this.t++;
    if (this.phase === 'fall') this.stepFall();
    else if (this.phase === 'hot') { if (this.t >= this.hotFor) this.cool(); }
    else if (this.phase === 'settle') this.stepSettle();
    else if (this.phase === 'light' && this.t >= this.lit.ticks) this.stepShatter();
  }
  stepFall() {
    const p = this.piece, every = this.soft ? Math.min(3, fallInterval(this.level)) : fallInterval(this.level);
    if (!this.rules.gravity && !this.soft) return;
    if (this.grounded) {
      this.t = 0; if (!this.rules.gravity) return; // in calm and puzzles only a drop lands the piece
      if (++this.grace >= GRACE) this.land(0);
      return;
    }
    this.grace = 0;
    if (this.t >= every) { this.t = 0; p.y++; this.emit('sink', { soft: this.soft }); }
  }
  stepSettle() {
    if (this.t < FALL_TICKS) return;
    this.t = 0; const moves = this.board.fallStep();
    if (moves) { this.emit('fall', { moves }); return; }
    const panes = this.board.bridges();
    if (!panes.length) return this.spawn();
    const extra = this.board.splinters(panes); this.chain++;
    const far = Math.max(...panes.flatMap((q) => q.dist), ...extra.map((e) => e.dist));
    this.lit = { panes, extra, ticks: far * LIGHT_STEP + LIGHT_TAIL }; this.phase = 'light';
    this.emit('light', { panes, extra, chain: this.chain });
  }
  stepShatter() {
    const { panes, extra } = this.lit, n = panes.reduce((s, p) => s + p.cells.length, 0);
    const pts = (panes.reduce((s, p) => s + 10 * p.cells.length + 10 * Math.max(0, p.cells.length - W), 0) + 5 * extra.length) * this.chain * panes.length;
    this.score += pts; this.panes += panes.length; this.cells += n + extra.length;
    this.best = Math.max(this.best, this.chain); this.bestPane = Math.max(this.bestPane, ...panes.map((p) => p.cells.length));
    const kinds = [...panes.flatMap((p) => p.cells), ...extra.map((e) => e.i)].map((i) => this.board.c[i]);
    const res = this.board.shatter(panes, extra.map((e) => e.i));
    this.emit('shatter', { cells: res.gone, kinds, polished: res.polished, points: pts, chain: this.chain });
    this.lit = null; this.phase = 'settle'; this.t = -4;
    const lv = this.startLevel + Math.floor(this.panes / PANES_PER_LEVEL);
    if (this.mode !== 'puzzle' && this.mode !== 'calm' && lv > this.level) { this.level = lv; this.emit('level', { level: lv }); }
  }
  get done() { return this.phase === 'over' || this.phase === 'won' || this.phase === 'lost'; }

  // ---- undo and saves
  snapshot() {
    const k = {}; for (const f of FIELDS) k[f] = this[f];
    return JSON.stringify({ ...k, c: Array.from(this.board.c), rng: this.rng.s });
  }
  restore(json) {
    const s = JSON.parse(json);
    if (!Array.isArray(s.c) || s.c.length !== W * H || s.c.some((v) => !(v >= 0 && v <= LEAD))) throw new Error('bad save');
    for (const f of FIELDS) this[f] = s[f];
    this.board = new Board(W, H, s.c); this.rng.s = s.rng; this.phase = 'fall'; this.t = 0; this.grace = 0; this.graceMoves = 0; this.chain = 0; this.soft = false; this.hot = null; this.lit = null;
  }
  get canUndo() { return this.rules.undo > 0 && (this.history.length > 1 || (this.history.length === 1 && this.phase !== 'fall')); }
  undo() {
    if (!this.canUndo) return false;
    if (this.phase === 'fall' || this.history.length > 1 && this.done && this.piece) this.history.pop();
    const n = this.undone + 1; this.restore(this.history[this.history.length - 1]); this.undone = n; this.emit('undo'); return true;
  }
  save() {
    return { v: SAVE_VERSION, mode: this.mode, seed: this.seed, day: this.day, puzzle: this.puzzle ? this.puzzle.id : null, state: this.phase === 'fall' ? this.snapshot() : null, history: this.history.slice(-12) };
  }
  static load(d, puzzle = null) {
    if (!d || d.v !== SAVE_VERSION || !MODES[d.mode] || typeof d.state !== 'string') return null;
    if (d.mode === 'puzzle' && !puzzle) return null;
    try {
      const g = new Game({ mode: d.mode, seed: d.seed, day: d.day, puzzle }); g.restore(d.state); g.history = (d.history || []).slice(); g.events = [];
      if (!g.piece || !ROT[g.piece.shape]) return null;
      return g;
    } catch { return null; }
  }
}
const FIELDS = ['tick', 'score', 'panes', 'cells', 'best', 'bestPane', 'level', 'startLevel', 'placed', 'drains', 'undone', 'shapes', 'colours', 'clears', 'queue', 'piece', 'twist'];
