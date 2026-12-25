import { describe, expect, it } from 'vitest';
import { NIGHTS } from '../src/content/nights';
import { newRun, World } from '../src/sim/world';
import { Bot, play, type Policy } from './bot';
declare const process: { env: Record<string, string | undefined> };
export const go = (n: number, mode: 'story' | 'normal' | 'hard', seed: number, beat = 0, policy: Policy = {}) => { const run = newRun(mode); run.night = n; run.beat = beat; const log: string[] = []; let b = ''; const w = new World(run, seed); const r = play(w, new Bot(policy), 900, (q) => { if (q.beat.id !== b) { b = q.beat.id; log.push(`${q.time.toFixed(0)}s ${b} panic ${q.emma.panic.toFixed(0)} bat ${q.phone.battery.toFixed(0)} lost ${q.run.lost}`); } }); if (process.env.LOG) console.log(`night ${n} ${mode}\n${log.join('\n')}\n${r} at ${w.time.toFixed(0)}s, lost ${w.run.lost}, tags ${[...w.tags].join()}`); return { r, w, log: log.join('\n') }; };
export function suite(k: number): void { const n = NIGHTS[k - 1]; describe(`night ${n.n}`, () => {
  for (const mode of ['story', 'normal', 'hard'] as const) it(`${mode}: from its first call to its end`, () => { const { r, w, log } = go(n.n, mode, 3); expect(r, log).toMatch(/^(night|ending)$/); expect(w.run.lost).toBeLessThan(6); expect([...w.tags].sort()).toEqual(Object.values(n.tags).flatMap((o) => Object.keys(o ?? {})).sort()); });
  it('can be picked up again at every point', () => { for (let b = 1; b < n.beats.length; b++) { const { r, log } = go(n.n, 'story', 5, b); expect(r, `${n.beats[b].id}\n${log}`).toMatch(/^(night|ending)$/); } });
}); }
