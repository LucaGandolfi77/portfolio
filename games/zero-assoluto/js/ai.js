/* ZERO ASSOLUTO — AI del duello: Facile, Medio, Difficile.
   L'AI gioca carte-funzione sulla vita del giocatore. Rispetta il blocco del negativo:
   non gioca mai carte che porterebbero la vita sotto 0 (a meno che non azzerino esattamente). */
'use strict';

const AI = (() => {
  /* Ritorna un array di carte valide: quelle che non portano la vita sotto 0 e rispettano l'energia */
  function validMoves(hand, life, maxLife, energy) {
    return hand.filter(c => {
      if (c.type !== 'fn') return false;
      if (energy !== undefined && c.cost > energy) return false;
      const v = c.fn(life);
      if (v === null || !Number.isFinite(v)) return false;
      return v >= 0;
    });
  }

  /* Pianifica la mossa dell'AI. Ritorna { card } da giocare (o null se nessuna valida). */
  function chooseMove(hand, life, maxLife, difficulty, energy) {
    const moves = validMoves(hand, life, maxLife, energy);
    if (moves.length === 0) return null;

    if (difficulty === 'facile') {
      // Tutorial: evita colpi troppo brutali (>65% di vita in un turno) se ha alternative più miti
      const gentle = moves.filter(c => {
        const v = Math.max(0, Math.min(maxLife, Math.round(c.fn(life))));
        return v <= life && (life - v) <= Math.max(15, life * 0.65);
      });
      const pool = gentle.length ? gentle : moves;
      return { card: pool[Math.floor(Math.random() * pool.length)] };
    }

    // medio: preferisce carte che riducono la vita (evitando trappole che curano il nemico)
    if (difficulty === 'medio') {
      for (const c of moves) {
        if (Math.round(c.fn(life)) === 0) return { card: c, zero: true };
      }
      let best = null, bestDrop = -Infinity;
      moves.forEach(c => {
        const v = Math.max(0, Math.min(maxLife, Math.round(c.fn(life))));
        const drop = life - v;
        if (drop > bestDrop) { bestDrop = drop; best = c; }
      });
      return { card: best };
    }

    // difficile: cerca la mossa che azzera esattamente; altrimenti la riduzione massima
    if (difficulty === 'difficile') {
      for (const c of moves) {
        if (Math.round(c.fn(life)) === 0) return { card: c, zero: true };
      }
      let best = null, bestScore = -Infinity;
      moves.forEach(c => {
        const v = Math.max(0, Math.min(maxLife, Math.round(c.fn(life))));
        const drop = life - v;
        const score = drop * 1.5 + (maxLife - v) * 0.01;
        if (score > bestScore) { bestScore = score; best = c; }
      });
      return { card: best };
    }
    return { card: moves[0] };
  }

  return { chooseMove, validMoves };
})();
