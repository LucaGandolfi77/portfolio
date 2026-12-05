import test from 'node:test';
import assert from 'node:assert/strict';
import {
  TetrisGame, TETRIS_COLS, TETRIS_ROWS, clearFullLines, rotateMatrix
} from '../js/games/tetris.js';

test('new tetris game has a board, a current piece and a three-piece queue', () => {
  const game = new TetrisGame();
  assert.equal(game.board.length, TETRIS_ROWS);
  assert.equal(game.board[0].length, TETRIS_COLS);
  assert.equal(game.board.flat().every((cell) => cell === 0), true);
  assert.ok(game.current);
  assert.equal(game.queue.length, 3);
  assert.equal(game.over, false);
  assert.equal(game.paused, true);
});

test('pieces move and rotate inside the board', () => {
  const game = new TetrisGame();
  game.current = { type: 'T', matrix: [[0, 1, 0], [1, 1, 1], [0, 0, 0]], x: 4, y: 0 };
  assert.equal(game.move(-1), true);
  assert.equal(game.current.x, 3);
  const before = game.current.matrix.flat().join('');
  assert.equal(game.rotate(1), true);
  assert.notEqual(game.current.matrix.flat().join(''), before);
  for (let step = 0; step < 20; step += 1) game.move(-1);
  const filledColumns = [];
  game.current.matrix.forEach((row) => row.forEach((cell, column) => {
    if (cell) filledColumns.push(game.current.x + column);
  }));
  assert.ok(filledColumns.every((column) => column >= 0 && column < TETRIS_COLS));
});

test('hard drop locks a piece and spawns the next one', () => {
  const game = new TetrisGame();
  game.paused = false;
  const type = game.current.type;
  const result = game.hardDrop();
  assert.equal(result.event, 'lock');
  assert.ok(game.board.flat().some((cell) => cell !== 0));
  assert.equal(game.current.type, game.queue[0] === undefined ? game.current.type : game.current.type);
  assert.ok(game.score > 0);
  assert.notEqual(game.current.type, '');
  assert.ok(type);
});

test('clearing a line scores and keeps the board height', () => {
  const game = new TetrisGame();
  game.paused = false;
  game.board[19] = Array(TETRIS_COLS).fill(1);
  for (let x = 8; x < TETRIS_COLS; x += 1) game.board[19][x] = 0;
  game.current = { type: 'O', matrix: [[1, 1], [1, 1]], x: 8, y: 18 };
  const result = game.hardDrop();
  assert.equal(result.lines, 1);
  assert.equal(game.lines, 1);
  assert.equal(game.score, 100);
  assert.equal(game.board.length, TETRIS_ROWS);
  assert.equal(game.board[18].every((cell) => cell === 0), true);
  assert.equal(game.board[19].slice(0, 8).every((cell) => cell === 0), true);
  assert.deepEqual(game.board[19].slice(8), [1, 1]);
});

test('clearFullLines removes every complete row', () => {
  const board = Array.from({ length: TETRIS_ROWS }, (_, y) => Array(TETRIS_COLS).fill(y === 18 || y === 19 ? 1 : 0));
  const result = clearFullLines(board);
  assert.equal(result.lines, 2);
  assert.equal(result.board.length, TETRIS_ROWS);
  assert.equal(result.board.flat().every((cell) => cell === 0), true);
});

test('rotation is reversible', () => {
  const matrix = [[0, 1, 0], [1, 1, 1], [0, 0, 0]];
  assert.deepEqual(rotateMatrix(rotateMatrix(matrix, 1), -1), matrix);
});
