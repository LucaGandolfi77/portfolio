/**
 * tetris.js — pure Tetris engine for the DUMB//PHONE game hub.
 *
 * Ported conceptually from the portfolio Tetris (7-bag, clockwise rotation,
 * ghost piece, soft/hard drop, line scoring) but reduced to a small, testable
 * module that knows nothing about canvases or the phone UI.
 */

export const TETRIS_COLS = 10;
export const TETRIS_ROWS = 20;

const SHAPES = {
  I: [[0, 0, 0, 0], [1, 1, 1, 1], [0, 0, 0, 0], [0, 0, 0, 0]],
  O: [[1, 1], [1, 1]],
  T: [[0, 1, 0], [1, 1, 1], [0, 0, 0]],
  S: [[0, 1, 1], [1, 1, 0], [0, 0, 0]],
  Z: [[1, 1, 0], [0, 1, 1], [0, 0, 0]],
  J: [[1, 0, 0], [1, 1, 1], [0, 0, 0]],
  L: [[0, 0, 1], [1, 1, 1], [0, 0, 0]]
};

export const TETRIS_TYPES = Object.keys(SHAPES);
export const LINE_SCORES = [0, 100, 300, 500, 800];

export function emptyBoard() {
  return Array.from({ length: TETRIS_ROWS }, () => Array(TETRIS_COLS).fill(0));
}

export function cloneMatrix(matrix) {
  return matrix.map((row) => row.slice());
}

export function rotateMatrix(matrix, direction = 1) {
  let result = cloneMatrix(matrix);
  const turns = ((direction % 4) + 4) % 4;
  for (let turn = 0; turn < turns; turn += 1) {
    const size = result.length;
    result = result.map((row, y) => row.map((_, x) => result[size - 1 - x][y]));
  }
  return result;
}

export function collides(board, matrix, x, y) {
  for (let row = 0; row < matrix.length; row += 1) {
    for (let column = 0; column < matrix[row].length; column += 1) {
      if (!matrix[row][column]) continue;
      const boardX = x + column;
      const boardY = y + row;
      if (boardX < 0 || boardX >= TETRIS_COLS || boardY >= TETRIS_ROWS) return true;
      if (boardY >= 0 && board[boardY][boardX]) return true;
    }
  }
  return false;
}

export function clearFullLines(board) {
  const kept = board.filter((row) => row.some((cell) => !cell));
  const lines = board.length - kept.length;
  while (kept.length < TETRIS_ROWS) kept.unshift(Array(TETRIS_COLS).fill(0));
  return { board: kept, lines };
}

export class TetrisGame {
  constructor({ rng = Math.random } = {}) {
    this.rng = typeof rng === 'function' ? rng : Math.random;
    this.reset();
  }

  reset() {
    this.board = emptyBoard();
    this.score = 0;
    this.lines = 0;
    this.level = 1;
    this.over = false;
    this.paused = true;
    this.bag = [];
    this.queue = [];
    for (let index = 0; index < 3; index += 1) this.queue.push(this.nextType());
    this.current = null;
    this.spawn();
    this.paused = true;
  }

  nextType() {
    if (!this.bag.length) {
      this.bag = TETRIS_TYPES.slice();
      for (let index = this.bag.length - 1; index > 0; index -= 1) {
        const swap = Math.floor(this.rng() * (index + 1));
        [this.bag[index], this.bag[swap]] = [this.bag[swap], this.bag[index]];
      }
    }
    return this.bag.pop();
  }

  spawn(type = null) {
    const next = type || this.queue.shift();
    while (this.queue.length < 3) this.queue.push(this.nextType());
    const matrix = cloneMatrix(SHAPES[next]);
    this.current = {
      type: next,
      matrix,
      x: Math.floor((TETRIS_COLS - matrix[0].length) / 2),
      y: 0
    };
    if (this.collides(matrix, this.current.x, this.current.y)) {
      this.over = true;
      return false;
    }
    return true;
  }

  collides(matrix = this.current.matrix, x = this.current.x, y = this.current.y) {
    return collides(this.board, matrix, x, y);
  }

  move(direction) {
    if (this.over || !this.current) return false;
    const x = this.current.x + direction;
    if (this.collides(this.current.matrix, x, this.current.y)) return false;
    this.current.x = x;
    return true;
  }

  rotate(direction = 1) {
    if (this.over || !this.current) return false;
    const matrix = rotateMatrix(this.current.matrix, direction);
    const kicks = [[0, 0], [-1, 0], [1, 0], [0, -1], [-2, 0], [2, 0]];
    for (const [dx, dy] of kicks) {
      const x = this.current.x + dx;
      const y = this.current.y + dy;
      if (!this.collides(matrix, x, y)) {
        this.current.matrix = matrix;
        this.current.x = x;
        this.current.y = y;
        return true;
      }
    }
    return false;
  }

  ghostY() {
    if (!this.current) return 0;
    let y = this.current.y;
    while (!this.collides(this.current.matrix, this.current.x, y + 1)) y += 1;
    return y;
  }

  tick() {
    if (this.over || this.paused || !this.current) return { event: 'idle' };
    if (!this.collides(this.current.matrix, this.current.x, this.current.y + 1)) {
      this.current.y += 1;
      return { event: 'fall' };
    }
    return this.lock();
  }

  softDrop() {
    if (this.over || this.paused || !this.current) return { event: 'idle' };
    if (!this.collides(this.current.matrix, this.current.x, this.current.y + 1)) {
      this.current.y += 1;
      this.score += 1;
      return { event: 'fall', points: 1 };
    }
    return this.lock();
  }

  hardDrop() {
    if (this.over || this.paused || !this.current) return { event: 'idle' };
    let distance = 0;
    while (!this.collides(this.current.matrix, this.current.x, this.current.y + 1)) {
      this.current.y += 1;
      distance += 1;
    }
    this.score += distance * 2;
    return { ...this.lock(), distance };
  }

  lock() {
    if (!this.current) return { event: 'idle' };
    this.current.matrix.forEach((row, y) => {
      row.forEach((cell, x) => {
        if (!cell) return;
        const boardY = this.current.y + y;
        const boardX = this.current.x + x;
        if (boardY >= 0 && boardY < TETRIS_ROWS && boardX >= 0 && boardX < TETRIS_COLS) {
          this.board[boardY][boardX] = cell;
        }
      });
    });
    const cleared = clearFullLines(this.board);
    this.board = cleared.board;
    if (cleared.lines > 0) {
      this.lines += cleared.lines;
      this.score += (LINE_SCORES[cleared.lines] || 0) * this.level;
      this.level = 1 + Math.floor(this.lines / 10);
    }
    this.spawn();
    return {
      event: cleared.lines ? 'clear' : 'lock',
      lines: cleared.lines,
      score: this.score,
      over: this.over
    };
  }

  dropInterval() {
    return Math.max(110, 820 - (this.level - 1) * 80);
  }
}
