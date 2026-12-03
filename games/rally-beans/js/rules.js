/* Tennis scoring. PURE. Sides: 0 = player, 1 = opponent.
   A "set" is first to N games (N = 1, 3 or 6). Only N = 6 follows the real rule (win by two, tiebreak to 7 at 6-6);
   the short formats (1 and 3) end as soon as someone reaches N. */
export class Score {
  constructor({ games = 3, firstServer = 0 } = {}) {
    this.N = games; this.realSet = games >= 6;
    this.pts = [0, 0]; this.games = [0, 0]; this.tb = false; this.tbPts = [0, 0];
    this.firstServer = firstServer; this.server = firstServer; this.over = false; this.winner = null;
  }
  /** Who serves the next point: alternates every game; in a tiebreak the first server serves one point, then two each. */
  get tbServer() { const n = this.tbPts[0] + this.tbPts[1]; return (this.firstServer + Math.floor((n + 1) / 2)) % 2; }
  currentServer() { return this.tb ? this.tbServer : this.server; }
  /** 'deuce' or 'ad' court for the next serve (even number of points played = deuce court). */
  serveCourt() { const n = this.tb ? this.tbPts[0] + this.tbPts[1] : this.pts[0] + this.pts[1]; return n % 2 === 0 ? 'deuce' : 'ad'; }

  /** Records a point. Returns events: point, (deuce|advantage), game, match. */
  pointWon(side) {
    if (this.over) return [];
    const ev = [{ type: 'point', winner: side }];
    if (this.tb) {
      this.tbPts[side]++;
      const [a, b] = this.tbPts;
      if (Math.max(a, b) >= 7 && Math.abs(a - b) >= 2) { this.games[side]++; this.tb = false; this.tbPts = [0, 0]; ev.push({ type: 'game', winner: side, tiebreak: true }); this._checkMatch(ev); }
      return ev;
    }
    this.pts[side]++;
    const [a, b] = this.pts;
    if (Math.max(a, b) >= 4 && Math.abs(a - b) >= 2) {
      this.games[side]++; this.pts = [0, 0]; this.server = 1 - this.server;
      ev.push({ type: 'game', winner: side });
      this._checkMatch(ev);
    } else if (a >= 3 && b >= 3) ev.push(a === b ? { type: 'deuce' } : { type: 'advantage', side: a > b ? 0 : 1 });
    return ev;
  }
  _checkMatch(ev) {
    const [a, b] = this.games, N = this.N;
    let w = null;
    if (!this.realSet) { if (a >= N) w = 0; else if (b >= N) w = 1; }
    else if (a >= N && a - b >= 2) w = 0; else if (b >= N && b - a >= 2) w = 1;
    else if (a === 7 || b === 7) w = a > b ? 0 : 1;          // 7-5 or 7-6 (tiebreak)
    else if (a === 6 && b === 6) { this.tb = true; this.tbPts = [0, 0]; ev.push({ type: 'tiebreak' }); }
    if (w !== null) { this.over = true; this.winner = w; ev.push({ type: 'match', winner: w }); }
  }
  /** What the scoreboard shows. */
  display() {
    const name = (n) => ['0', '15', '30', '40'][n];
    let pts;
    if (this.tb) pts = [String(this.tbPts[0]), String(this.tbPts[1])];
    else {
      const [a, b] = this.pts;
      if (a >= 3 && b >= 3) pts = a === b ? ['40', '40'] : a > b ? ['AD', '40'] : ['40', 'AD'];
      else pts = [name(a), name(b)];
    }
    return { games: [...this.games], pts, tiebreak: this.tb, server: this.currentServer(), court: this.serveCourt(), deuce: !this.tb && this.pts[0] >= 3 && this.pts[0] === this.pts[1] };
  }
}
