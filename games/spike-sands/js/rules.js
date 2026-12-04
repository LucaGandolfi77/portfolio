/* Beach volley rules: touches, scoring, sets, side switches and the serving order. Pure.
   Teams are 0 (the player's) and 1. Side +1 = the camera half (z > 0), -1 = the far half. */
export function createMatch({ sets = 1, first = 0, to = 21 } = {}) {
  return { sets, to, need: sets === 3 ? 2 : 1, set: 1, score: [0, 0], won: [0, 0], serving: first, server: [0, 0], flipped: false, over: false, winner: null, setFirst: first, history: [] };
}
/** Points to win the current set: 21 (or 11 for a short set), 15 in the deciding third set. */
export const target = (m) => (m.sets === 3 && m.set === 3 ? Math.min(15, m.to + 4) : m.to);
/** The teams change ends every 7 points (5 in the deciding set; 4 in a short set to 11). */
export const interval = (m) => (m.sets === 3 && m.set === 3 ? 5 : m.to <= 11 ? 4 : 7);
export const sideOf = (m, team) => (team === 0 ? 1 : -1) * (m.flipped ? -1 : 1);

/** A touch is legal if the team has made fewer than 3 and a different player made the last one. */
export function touchRule({ touches = 0, last = -1 }, player) {
  if (touches >= 3) return 'fourTouches';
  if (last === player) return 'doubleHit';
  return 'ok';
}

/** A point for `winner`. Returns events: score, then (setEnd, matchEnd) or sideSwitch. */
export function point(m, winner, reason = 'in') {
  const ev = []; if (m.over) return ev;
  m.score[winner]++; m.history.push({ winner, reason, set: m.set });
  if (winner !== m.serving) { m.serving = winner; m.server[winner] ^= 1; }          // the team that wins the serve back rotates its server
  ev.push({ type: 'score', winner, reason, score: [...m.score], serving: m.serving, server: m.server[m.serving] });
  const [a, b] = m.score;
  if (Math.max(a, b) >= target(m) && Math.abs(a - b) >= 2) {
    m.won[winner]++; ev.push({ type: 'setEnd', winner, score: [a, b], won: [...m.won] });
    if (m.won[winner] >= m.need) { m.over = true; m.winner = winner; ev.push({ type: 'matchEnd', winner, won: [...m.won] }); }
    else { m.set++; m.score = [0, 0]; m.flipped = !m.flipped; m.setFirst = 1 - m.setFirst; m.serving = m.setFirst; ev.push({ type: 'sideSwitch', set: true }); }
  } else if ((a + b) % interval(m) === 0) { m.flipped = !m.flipped; ev.push({ type: 'sideSwitch', set: false }); }
  return ev;
}
