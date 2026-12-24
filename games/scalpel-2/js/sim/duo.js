/* Two patients, one anaesthetist. Whoever you leave keeps bleeding under Teo's hands. */
import { Operation } from './op.js';
import { share } from './debrief.js';
export class Duo {
  constructor(defs, opts) { this.ops = defs.map((d, i) => new Operation(d, { ...opts, seed: opts.seed + i * 101 })); this.cur = opts.first || 0; this.switches = 0; this.cool = 0; }
  get op() { return this.ops[this.cur]; }
  get other() { return this.ops[1 - this.cur]; }
  get canSwitch() { return !this.other.over && this.cool <= 0 && this.op.mode !== 'choice' && !this.op.crisis; }
  swap(force) { if (!force && !this.canSwitch) return false; const a = this.op; if (a.tip.down) a.up(); a.breath.release(); this.cur = 1 - this.cur; this.switches++; this.cool = 1.2; const b = this.op; b.breath.ph = .1; if (b.st <= 15) b.st = Math.max(b.st, 16); return true; }
  step() { this.cool = Math.max(0, this.cool - 1 / 60); this.op.step(); if (this.op.wantSwap) { this.op.wantSwap = false; this.swap(true); return; } if (!this.other.over) this.other.stepAway(); if (this.op.over?.ok && !this.other.over && (this.after = (this.after || 0) + 1) > 100) { this.after = 0; this.swap(true); } }
  get over() { const [a, b] = this.ops; if (a.over && !a.over.ok) return a.over; if (b.over && !b.over.ok) return b.over; if (!a.over || !b.over) return null; return { ok: true, report: this.report() }; }
  report() {
    const [a, b] = this.ops.map((o) => o.over.report), r = { ...a }; for (const k of ['total', 'precision', 'calm', 'order', 'pace', 'life']) r[k] = Math.round((a[k] + b[k]) / 2);
    for (const k of ['held', 'err', 'crises', 'lost']) r[k] = a[k] + b[k]; r.time = Math.round(Math.max(this.ops[0].t, this.ops[1].t)); r.rank = r.total >= 93 ? 3 : r.total >= 82 ? 2 : r.total >= 68 ? 1 : 0; r.qs = [...a.qs, ...b.qs]; const by = {}; for (const c of [...a.costs, ...b.costs]) { const q = by[c.code]; if (!q) by[c.code] = { ...c }; else { if (c.pts > q.pts) q.id = c.id; q.pts += c.pts; } } r.costs = share(Object.values(by), 100 - r.total); r.gauze = [a.gauze[0] + b.gauze[0], a.gauze[1] + b.gauze[1]]; r.choices = [...a.choices, ...b.choices]; r.count = Object.fromEntries(Object.keys(a.count).map((k) => [k, a.count[k] + b.count[k]])); return r;
  }
}
