// The last seconds of a moment, kept in flat arrays for the replay.
const MAX = 260; // frames, 30 per second
export class Recorder {
  constructor() { this.n = 0; this.f = []; }
  start(players) { this.who = players.map((p) => ({ id: p.id, side: p.side })); this.w = 5 + this.who.length * 5; this.n = 0; this.ev = []; }
  push(m) {
    const i = this.n % MAX, a = this.f[i]?.length === this.w ? this.f[i] : (this.f[i] = new Float32Array(this.w)), b = m.ball; let k = 0;
    a[k++] = b.x; a[k++] = b.y; a[k++] = b.z; a[k++] = b.owner ? m.players.indexOf(b.owner) : -1; a[k++] = m.t; for (const p of m.players) { a[k++] = p.x; a[k++] = p.y; a[k++] = p.h; a[k++] = p.vx; a[k++] = p.vy; }
    this.n++;
  }
  event(e) { this.ev.push({ ...e, at: this.n }); }
  get first() { return Math.max(0, this.n - MAX); }
  read(n, out) {
    const a = this.f[n % MAX]; out ??= { ball: {}, players: this.who.map((w) => ({ ...w })), live: false }; if (!a) return out;
    out.ball.x = a[0]; out.ball.y = a[1]; out.ball.z = a[2]; out.owner = a[3] >= 0 ? this.who[a[3]].id : null; out.t = a[4]; let k = 5; for (const p of out.players) { p.x = a[k++]; p.y = a[k++]; p.h = a[k++]; p.vx = a[k++]; p.vy = a[k++]; } return out;
  }
}
