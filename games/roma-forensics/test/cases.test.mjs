import test from 'node:test'; import assert from 'node:assert/strict';
import { CASES } from '../js/cases/index.js'; import { validate } from '../js/validate.js'; import { LABS } from '../js/lab.js'; import * as E from '../js/engine.js';
for (const c of CASES) {
  test(`${c.id}: complete, reachable, solvable and fair`, () => assert.deepEqual(validate(c, { labTypes: LABS }), []));
  test(`${c.id}: the true, the staged and the lost ending are all reachable`, () => {
    for (const [staged, want] of [[false, 'true'], [true, 'staged']]) { const s = E.createState(c); E.exhaust(c, s); assert.equal(E.solve(c, s, staged).result, want); }
    const s = E.createState(c, { difficulty: 'hard' }); E.exhaust(c, s); s.script = E.solution(c, s); for (const f of c.finds) if (f.nature) s.stamps[f.id] = f.nature;
    const p = c.script.pages[0], b = Object.keys(p.blanks)[0], q = p.blanks[b], right = [].concat(q.answer, q.staged || []); s.script[p.id][b] = s.words.find((w) => c.words[w].kind === q.kind && !right.includes(w));
    assert.equal(E.submit(c, s).result, null); assert.equal(s.takes, 1); assert.equal(E.submit(c, s).result, 'lost');
  });
  test(`${c.id}: one wrong stamp is enough to be sent back`, () => { const s = E.createState(c); E.exhaust(c, s); s.script = E.solution(c, s); for (const f of c.finds) if (f.nature) s.stamps[f.id] = f.nature; const k = c.finds.find((f) => f.nature && f.key !== false); s.stamps[k.id] = k.nature === 'vero' ? 'scena' : k.nature === 'scena' ? 'vero' : 'x'; const r = E.submit(c, s); assert.equal(r.result, null); assert.equal(r.wrongStamps, 1); });
}
