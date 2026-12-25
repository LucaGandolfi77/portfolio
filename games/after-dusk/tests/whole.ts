import { expect, it } from 'vitest';
import { close, load, runFor, store, type Box } from '../src/store';
import type { EndingId } from '../src/content/endings';
import { World } from '../src/sim/world';
import { Bot, play, type Policy } from './bot';
export const box = (o: Record<string, string> = {}): Box & { o: Record<string, string> } => ({ o, getItem: (k) => o[k] ?? null, setItem: (k, v) => { o[k] = v; } });
/** the whole game, five nights in a row, through the same save the page uses */
export function whole(want: EndingId, policy: Policy, seed = 11): void {
  it(`five nights, to “${want}”`, () => {
    const b = box(); let save = load(b); let last: World | null = null;
    for (let n = 1; n <= 5; n++) { const w = new World(runFor(save, n), seed + n), r = play(w, new Bot(policy), 900); expect(r, `night ${n}`).toBe(n < 5 ? 'night' : 'ending'); close(save, w.run); store(b, save); save = load(b); last = w; }
    expect(last!.run.ending).toBe(want); expect(save.endings).toContain(want);
  });
}
