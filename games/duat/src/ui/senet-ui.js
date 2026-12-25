/* The Senet board against Behemoth. Rules live in sim/senet.js. */
import { createSenet, throwSticks, legalMoves, applyMove, aiMove, pass, WATER, REBIRTH, PAWNS } from '../sim/senet.js';
import { createRng } from '../sim/rng.js';
import { $, el } from './dom.js';
/* the board snakes: 1-10, 20-11, 21-30 */
const ORDER = [0, 1, 2].flatMap(r => { const row = Array.from({ length: 10 }, (_, i) => r * 10 + i + 1); return r === 1 ? row.reverse() : row; });
export function playSenet({ G, onEnd }) {
  const t = (k, v) => G.t(`senet.${k}`, v), S = createSenet(createRng((Math.random() * 1e9) >>> 0)), root = $('senet'); let busy = false, over = false, msg = t('your');
  root.hidden = false; $('senet-title').textContent = t('title'); $('senet-rules').textContent = t('rules'); $('senet-throw').textContent = t('throw'); $('senet-quit').textContent = t('concede');
  const after = (ms, f) => setTimeout(() => { if (!over) f(); }, ms);
  function draw() {
    const can = S.turn === 'you' && S.roll && !busy ? legalMoves(S) : [];
    $('senet-board').replaceChildren(...ORDER.map(i => { const who = S.board[i], ok = can.includes(i); return el(ok ? 'button' : 'div', { class: `sq${i === WATER ? ' water' : ''}${i >= 26 || i === REBIRTH ? ' house' : ''}${ok ? ' can' : ''}`, type: ok ? 'button' : null, 'aria-label': ok ? `${i}` : null, onclick: ok ? () => { applyMove(S, i); G.audio.sfx.ui(); msg = t('your'); next(); } : null }, el('span', { class: 'n', text: i === WATER ? '𓈗' : i === REBIRTH ? '𓋹' : i }), who && el('i', { class: `pawn ${who}` })); }));
    $('senet-sticks').replaceChildren(...S.sticks.map(v => el('i', { class: v ? 'flat' : '' }))); $('senet-status').textContent = `${msg}  ${t('you')} ${S.off.you}/${PAWNS} · ${t('cat')} ${S.off.cat}/${PAWNS}`; $('senet-throw').disabled = S.turn !== 'you' || !!S.roll || busy || !!S.winner;
  }
  function end(w) { over = true; root.hidden = true; onEnd(w); }
  function next() { draw(); if (S.winner) { over = false; setTimeout(() => end(S.winner), 900); busy = true; draw(); return; } if (S.turn === 'cat') cat(); }
  function cat() { busy = true; draw(); after(650, () => { throwSticks(S); G.audio.sfx.sistrum(0.15); msg = t('his', { n: S.roll }); draw(); after(900, () => { const m = aiMove(S); if (m === null) pass(S); else { applyMove(S, m); G.audio.sfx.ui(); } busy = false; if (S.turn === 'you' && !S.winner) msg = t('your'); next(); }); }); }
  $('senet-throw').onclick = () => { if (S.turn !== 'you' || S.roll || busy) return; throwSticks(S); G.audio.sfx.sistrum(0.3); if (legalMoves(S).length) { msg = t('pick', { n: S.roll }); draw(); $('senet-board').querySelector('button')?.focus(); } else { msg = t('none', { n: S.roll }); busy = true; draw(); after(1100, () => { busy = false; pass(S); msg = t('your'); next(); }); } };
  $('senet-quit').onclick = () => end('quit');
  draw(); $('senet-throw').focus();
}
