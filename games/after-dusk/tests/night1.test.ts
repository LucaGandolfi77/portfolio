import { describe, expect, it } from 'vitest';
declare const process: { env: Record<string, string | undefined> };
import { newRun, World } from '../src/sim/world';
import { Bot, play } from './bot';
describe('night one', () => {
  for (const mode of ['story', 'normal', 'hard'] as const) it(`${mode}: from the first call to six o'clock`, () => {
    const log: string[] = []; let beat = ''; const w = new World(newRun(mode), 3); const r = play(w, new Bot(), 1200, (q) => { if (q.beat.id !== beat) { beat = q.beat.id; log.push(`${q.time.toFixed(0)}s ${beat} panic ${q.emma.panic.toFixed(0)} bat ${q.phone.battery.toFixed(0)} lost ${q.run.lost}`); } });
    if (process.env.LOG) console.log(log.join('\n'), r); expect(r, log.join('\n')).toBe('night'); expect(w.run.lost).toBeLessThan(3); expect([...w.tags].sort()).toEqual(['t1', 't2']);
  });
});
