/**
 * game.js — pure Rock Paper Scissors rules and an honest adaptive AI.
 * The AI only learns from previous rounds; it never reads the live gesture.
 */

export const MOVES = ['rock', 'paper', 'scissors'];

export const EMOJIS = {
  rock: '✊',
  paper: '✋',
  scissors: '✌️'
};

export function isValidMove(move) {
  return MOVES.includes(move);
}

export function counterTo(move) {
  switch (move) {
    case 'rock': return 'paper';
    case 'paper': return 'scissors';
    case 'scissors': return 'rock';
    default: return null;
  }
}

/** Returns 'player' | 'ai' | 'draw', or null when the player move is missing. */
export function winnerOf(player, ai) {
  if (!isValidMove(player) || !isValidMove(ai)) return null;
  if (player === ai) return 'draw';
  if (
    (player === 'rock' && ai === 'scissors') ||
    (player === 'paper' && ai === 'rock') ||
    (player === 'scissors' && ai === 'paper')
  ) {
    return 'player';
  }
  return 'ai';
}

/**
 * Light adaptive opponent: mixes uniform randomness with a counter to the
 * player's most frequent recent move. It is deliberately honest and bounded.
 */
export class AdaptiveAI {
  constructor(options = {}) {
    this.historyLimit = options.historyLimit ?? 12;
    this.adaptiveRate = options.adaptiveRate ?? 0.42;
    this.history = [];
  }

  record(playerMove) {
    if (!isValidMove(playerMove)) return;
    this.history.push(playerMove);
    if (this.history.length > this.historyLimit) this.history.shift();
  }

  reset() {
    this.history = [];
  }

  choose(random = Math.random) {
    const randomMove = () => MOVES[Math.floor(random() * MOVES.length) % MOVES.length];
    if (!this.history.length || random() >= this.adaptiveRate) return randomMove();
    const counts = { rock: 0, paper: 0, scissors: 0 };
    for (const move of this.history) counts[move] += 1;
    const max = Math.max(...Object.values(counts));
    const top = MOVES.filter((move) => counts[move] === max);
    const predicted = top[Math.floor(random() * top.length) % top.length];
    return counterTo(predicted) || randomMove();
  }
}
