// Plays the real Game through its public actions.
import { choose } from '../js/core/bot.js';
export function place(g, m) {
  while (g.piece.r !== m.r) if (!g.rotate(1)) return false;
  while (g.piece.x !== m.x) if (!g.move(Math.sign(m.x - g.piece.x))) return false;
  g.drop();
  if (g.phase === 'hot') { if (m.melt) g.melt(); else g.cool(); }
  let n = 0; while (!g.done && g.phase !== 'fall') { g.step(); if (++n > 5000) throw new Error('stuck'); }
  return true;
}
export function autoplay(g, max, wide = 3) {
  let n = 0;
  while (!g.done && n < max) { const m = choose(g.board, g.piece, wide ? g.queue[0] : null, g.colourCount, wide); if (!m || !place(g, m)) { g.drop(); g.cool(); while (!g.done && g.phase !== 'fall') g.step(); } n++; }
  return n;
}
