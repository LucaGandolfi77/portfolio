/* Training modes. Target Rally = the wall marathon with a target to hit; Serve Lab = ten serves, no opponent. */
import { MarathonGame, COURT } from './marathon.js';
import { MatchGame } from './match.js';

export class TargetRally extends MarathonGame {
  constructor(o = {}) { super(o); this.hits = 0; this.target = null; }
  get score() { return this.shots + this.hits * 4; }
  _newTarget() { this.target = { x: (this.rng() * 2 - 1) * (COURT.wallHalf - 1.4), y: 0.9 + this.rng() * (COURT.wallH - 2.2), r: 0.75 }; this.events.push({ type: 'target', ...this.target }); }
  start(now) { this.hits = 0; this._newTarget(); return super.start(now); }
  _onWall(e, now) {
    const t = this.target;
    if (t && Math.hypot(e.x - t.x, e.y - t.y) <= t.r && e.y >= COURT.tin && e.y <= COURT.wallH) {
      this.hits++; this.events.push({ type: 'targetHit', hits: this.hits, score: this.score + 1 + 4 }); this._newTarget();
    }
    super._onWall(e, now);
  }
  _end(why, now) { super._end(why, now); if (this.over) this.over.score = this.score; }
}

/** Ten serves from alternating courts-in-sight; nobody returns. Result: {serves, inCount, aces, best (km/h), avg}. */
export class ServeLab extends MatchGame {
  constructor(o = {}) { super({ ...o, games: 1, firstServer: 0, opp: o.opp || 'wall' }); this.total = o.total || 10; this.lab = { serves: 0, inCount: 0, best: 0, sum: 0, kmh: [] }; this._last = 0; }
  _afterLaunch(now) { super._afterLaunch(now); if (this.serving && this.hitter === 'p') this.plan = null; }       // nobody returns: the ball just lands (or not)
  swing(ev, now) { const r = super.swing(ev, now); if (r.type === 'hit' && r.serve) this._last = r.kmh; return r; }
  _point(winner, reason, now) {
    const L = this.lab; L.serves++;
    const inPlay = winner === 0;
    if (inPlay) { L.inCount++; L.sum += this._last; L.kmh.push(this._last); L.best = Math.max(L.best, this._last); }
    this.events.push({ type: 'point', winner, reason: inPlay ? 'ace' : reason, kmh: this._last, board: this.board() });
    this._say(inPlay ? `In! ${this._last} km/h` : 'Fault', inPlay ? 'good' : 'bad');
    this._last = 0; this.serveNo = 1;
    if (L.serves >= this.total) { this.phase = 'over'; this.plan = null; this.events.push({ type: 'match', winner: 0, lab: this.result(), board: this.board(), stats: this.stats }); return; }
    this._endBall(now, 1500, true);
  }
  result() { const L = this.lab; return { serves: L.serves, inCount: L.inCount, best: L.best, avg: L.inCount ? Math.round(L.sum / L.inCount) : 0 }; }
}
