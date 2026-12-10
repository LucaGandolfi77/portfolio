/* The Senet board against Behemoth. Rules live in sim/senet.js. */
import { createSenet, throwSticks, legalMoves, applyMove, aiMove, pass, SQUARES, WATER, REBIRTH, PAWNS } from '../sim/senet.js';
import { createRng } from '../sim/rng.js';
import { el } from './ui.js';

const order = () => {
  /* the board snakes: 1-10 left to right, 11-20 right to left, 21-30 left to right */
  const rows = [];
  for (let r = 0; r < 3; r++) {
    const row = Array.from({ length: 10 }, (_, i) => r * 10 + i + 1);
    rows.push(r === 1 ? row.reverse() : row);
  }
  return rows.flat();
};

export function playSenet(audio, onEnd) {
  const root = document.getElementById('senet');
  const board = document.getElementById('senet-board');
  const status = document.getElementById('senet-status');
  const sticks = document.getElementById('senet-sticks');
  const throwBtn = document.getElementById('senet-throw');
  const quitBtn = document.getElementById('senet-quit');
  const s = createSenet(createRng((Date.now() ^ 0x5e7e7) >>> 0));
  let busy = false, done = false;
  root.hidden = false;

  function draw() {
    const can = s.turn === 'you' && s.roll ? legalMoves(s) : [];
    board.replaceChildren(...order().map(i => {
      const who = s.board[i];
      const cls = `sq${i === WATER ? ' water' : ''}${i === REBIRTH || i >= 26 ? ' special' : ''}`;
      const sq = el('div', { class: cls, title: i === WATER ? 'House of Water' : i === REBIRTH ? 'House of Rebirth' : `Square ${i}` },
        el('span', { class: 'n', text: i === WATER ? '≈' : i === REBIRTH ? '☥' : String(i) }));
      if (who) {
        const pawn = el('div', { class: `p ${who}${can.includes(i) ? ' can' : ''}`, text: who === 'cat' ? '🐾' : '' });
        if (can.includes(i)) pawn.addEventListener('click', () => move(i));
        sq.append(pawn);
      }
      return sq;
    }));
    sticks.textContent = s.sticks.map(v => (v ? '▮' : '▯')).join(' ') + (s.roll ? `  → ${s.roll}` : '');
    status.textContent = s.winner ? (s.winner === 'you' ? 'You win!' : 'Behemoth wins.')
      : `Off the board: you ${s.off.you}/${PAWNS}, Behemoth ${s.off.cat}/${PAWNS}. ` + (s.turn === 'you' ? (s.roll ? (can.length ? 'Choose a glowing pawn.' : 'No legal move.') : 'Your throw.') : 'Behemoth is thinking. Loudly.');
    throwBtn.disabled = s.turn !== 'you' || !!s.roll || !!s.winner || busy;
  }

  function finish() {
    if (done) return;
    done = true;
    setTimeout(() => { root.hidden = true; onEnd(s.winner); }, 1200);
  }

  function move(from) {
    applyMove(s, from);
    audio.ui();
    afterMove();
  }

  function afterMove() {
    draw();
    if (s.winner) { finish(); return; }
    if (s.turn === 'cat') catTurn();
  }

  function catTurn() {
    busy = true;
    draw();
    setTimeout(() => {
      if (done) return;
      throwSticks(s);
      draw();
      setTimeout(() => {
        if (done) return;
        const m = aiMove(s);
        if (m === null) pass(s); else applyMove(s, m);
        if (m !== null) audio.ui();
        busy = false;
        afterMove();
      }, 650);
    }, 550);
  }

  throwBtn.onclick = () => {
    if (s.turn !== 'you' || s.roll || s.winner) return;
    throwSticks(s);
    audio.sistrum(0.3);
    draw();
    if (!legalMoves(s).length) setTimeout(() => { pass(s); afterMove(); }, 900);
  };
  quitBtn.onclick = () => { if (done) return; done = true; root.hidden = true; onEnd('quit'); };
  draw();
  throwBtn.focus();
  void SQUARES;
}
