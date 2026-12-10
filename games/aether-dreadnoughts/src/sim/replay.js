/* Replays by re-simulation. The sim is deterministic (seeded RNG, fixed step), so a match is fully described by its set-up options
 * plus the player's commands at each step. The recorder stores those commands run-length encoded; the player feeds them back into a
 * freshly created world. Memory only: a ten-minute match is a few hundred kilobytes. */

import { DT } from './data.js';

const F = 14;   // floats per frame: rudderCmd, want x3, aim x/y/z/id, throttleIdx, tierCmd, ord, wantDC|Vent|Util|OD bits, altHold

function snapshot(p, out) {
  out[0] = p.rudderCmd; out[1] = p.want[0] ? 1 : 0; out[2] = p.want[1] ? 1 : 0; out[3] = p.want[2] ? 1 : 0;
  out[4] = p.aim.x; out[5] = p.aim.y; out[6] = p.aim.z; out[7] = p.aim.id;
  out[8] = p.throttleIdx; out[9] = p.tierCmd; out[10] = p.ord === 'ap' ? 1 : 0;
  out[11] = (p.wantDC ? 1 : 0) | (p.wantVent ? 2 : 0) | (p.wantUtil ? 4 : 0) | (p.wantOD ? 8 : 0);
  out[12] = p.altHold == null ? -1 : p.altHold; out[13] = 0;
}
function apply(p, f) {
  p.rudderCmd = f[0]; p.want[0] = !!f[1]; p.want[1] = !!f[2]; p.want[2] = !!f[3];
  p.aim.x = f[4]; p.aim.y = f[5]; p.aim.z = f[6]; p.aim.id = f[7];
  p.throttleIdx = f[8]; p.tierCmd = f[9]; p.ord = f[10] ? 'ap' : 'he';
  const b = f[11]; p.wantDC = !!(b & 1); p.wantVent = !!(b & 2); p.wantUtil = !!(b & 4); p.wantOD = !!(b & 8);
  p.altHold = f[12] < 0 ? null : f[12];
}

export class Recorder {
  constructor(opts, mode, skin = null) {
    this.skin = skin; this.opts = opts; this.mode = mode;
    this.cur = new Float64Array(F); this.prev = new Float64Array(F); this.have = false;
    this.runs = [];                 // [count, ...F values] flattened into one array per run: pushed as Float64Array(F + 1)
    this.steps = 0; this.endTime = 0;
  }
  /* Install on a world: records the player's commands just before each step. */
  attach(w) {
    w.hook = ww => { this.endTime = ww.time + DT; const p = ww.player; if (p) this.frame(p); };
    return this;
  }
  frame(p) {
    snapshot(p, this.cur);
    let same = this.have;
    if (same) for (let i = 0; i < F; i++) if (this.cur[i] !== this.prev[i]) { same = false; break; }
    if (same) this.runs[this.runs.length - 1][0]++;
    else { const r = new Float64Array(F + 1); r[0] = 1; r.set(this.cur, 1); this.runs.push(r); this.prev.set(this.cur); this.have = true; }
    this.steps++;
  }
  finish(w) { return { mode: this.mode, opts: this.opts, skin: this.skin, runs: this.runs, steps: this.steps, endTime: this.endTime, result: w && w.result ? { ...w.result } : null }; }
}

/* Feeds a recording into a world; `done` once the commands run out. */
export class Replayer {
  constructor(rec) { this.rec = rec; this.run = 0; this.left = rec.runs.length ? rec.runs[0][0] : 0; this.frame = new Float64Array(F); this.done = !rec.runs.length; }
  attach(w) { w.hook = ww => this.step(ww); return this; }
  step(w) {
    if (!w.result && w.time >= this.rec.endTime - 1e-9) { w.result = this.rec.result ? { ...this.rec.result } : { winner: 0, reason: 'Replay ended' }; return; }
    const p = w.player;
    if (this.done || !p) return;
    const r = this.rec.runs[this.run];
    for (let i = 0; i < F; i++) this.frame[i] = r[i + 1];
    apply(p, this.frame);
    if (--this.left <= 0) {
      this.run++;
      if (this.run >= this.rec.runs.length) this.done = true; else this.left = this.rec.runs[this.run][0];
    }
  }
  get progress() { return this.rec.steps ? Math.min(1, (this.rec.steps - this.remaining()) / this.rec.steps) : 1; }
  remaining() { let n = this.left; for (let i = this.run + 1; i < this.rec.runs.length; i++) n += this.rec.runs[i][0]; return this.done ? 0 : n; }
}
