import { describe, expect, it } from 'vitest';
import { close, hasOldSaves, KEY, load, runFor, store, unlocked } from '../src/store';
import { CALLS } from '../src/content/calls';
import { ENDINGS } from '../src/content/endings';
import { NIGHTS } from '../src/content/nights';
import { TAGS } from '../src/content/tags';
import { box } from './whole';
describe('what is kept', () => {
  it('leaves the old game’s saves alone and says they are there', () => { const old = { 'afterdusk.v1.save.slot1': '{"night":3}', 'afterdusk.v1.lang': 'it', 'afterdusk.v1.settings': '{"reducedMotion":true}' }, b = box({ ...old }); expect(hasOldSaves(b)).toBe(true); const s = load(b); expect(s.settings.lang).toBe('it'); expect(s.settings.shake).toBe(0); store(b, s); for (const [k, v] of Object.entries(old)) expect(b.o[k]).toBe(v); });
  it('survives a broken save', () => { for (const bad of ['', '{', 'null', '[]', '{"v":2,"run":{"night":"x"},"nights":{"9":{},"2":null},"settings":{"gamma":"a","sens":1e9}}', '{"v":3}']) { const s = load(box({ [KEY]: bad })); expect(s.v).toBe(2); expect(s.run).toBe(null); expect(Object.keys(s.nights)).toEqual([]); expect(s.settings.gamma).toBe(1); expect(s.settings.sens).toBeLessThanOrEqual(2.5); } });
  it('playing a night again never takes a name away', () => { const s = load(box()); const a = runFor(s, 1); a.tags.push('t1', 't2'); a.honest.push(1); close(s, a); expect(unlocked(s)).toBe(2); close(s, runFor(s, 1)); expect(s.nights[1].tags.sort()).toEqual(['t1', 't2']); expect(s.nights[1].honest).toBe(false); });
});
describe('the script', () => {
  const pairs = (v: unknown, at: string, out: [string, string, string][]): void => { if (Array.isArray(v)) { if (v.length === 2 && v.every((x) => typeof x === 'string')) out.push([at, v[0], v[1]]); else v.forEach((x, i) => pairs(x, `${at}.${i}`, out)); } else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) if (k !== 'place') pairs(x, `${at}.${k}`, out); };
  it('says everything in both languages', () => { const all: [string, string, string][] = []; pairs(CALLS, 'calls', all); pairs(NIGHTS, 'nights', all); pairs(ENDINGS, 'endings', all); pairs(TAGS, 'tags', all); expect(all.length).toBeGreaterThan(300); for (const [at, it_, en] of all) { expect(it_.trim(), at).not.toBe(''); expect(en.trim(), at).not.toBe(''); } });
  it('no call leads nowhere, and every line can end', () => { for (const [id, c] of Object.entries(CALLS)) { expect(c.id).toBe(id); const seen = new Set<string>(), go = (n: string): void => { if (seen.has(n)) return; seen.add(n); const d = c.nodes[n]; expect(d, `${id}.${n}`).toBeTruthy(); if (d.to) go(d.to); for (const o of d.ask ?? []) if (o.to) go(o.to); }; go('start'); expect([...seen].sort(), id).toEqual(Object.keys(c.nodes).sort()); } });
  it('eleven names, each hidden in one night', () => { const t = NIGHTS.flatMap((n) => Object.values(n.tags).flatMap((o) => Object.keys(o ?? {}))); expect(new Set(t).size).toBe(11); expect(t.length).toBe(11); });
});
