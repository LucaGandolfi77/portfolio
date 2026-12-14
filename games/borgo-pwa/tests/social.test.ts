import { describe, expect, it } from 'vitest';
import { buildCityColliders, CollisionWorld } from '../src/data/colliders';
import { NPCS } from '../src/data/town';
import { createInitialState, sanitizeState } from '../src/game/state';
import { readLife } from '../src/game/life';
import { meetings, routine } from '../src/game/routines';
import { hearTownRumour, nearbyChat, updateMemories } from '../src/game/social';

describe('daily walks', () => {
  const world = new CollisionWorld(buildCityColliders());
  it.each(NPCS)('keeps $id on foot and clear of buildings all day', (npc) => {
    let last = routine(npc, 0);
    let fastest = 0;
    for (let tick = 1; tick <= 14400; tick++) {
      const current = routine(npc, tick / 10);
      if (!world.isFree(current.x, current.z, 0.34)) throw Error('Collision at tick ' + tick);
      fastest = Math.max(fastest, Math.hypot(current.x - last.x, current.z - last.z) * 10);
      last = current;
    }
    expect(fastest).toBeGreaterThan(0);
    expect(fastest).toBeLessThan(3.2);
    expect(last).toEqual(routine(npc, 0));
  });

  it('puts both speakers within talking distance at every appointment', () => {
    expect(meetings).toHaveLength(10);
    for (const m of meetings) {
      for (const minute of [m.start, m.end - 0.1]) {
        const a = routine(NPCS.find((n) => n.id === m.host)!, minute);
        const b = routine(NPCS.find((n) => n.id === m.guest)!, minute);
        expect(a.walking || b.walking).toBe(false);
        expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeCloseTo(1.8);
      }
    }
  });

  it('only plays nearby conversations during the ordinary routine', () => {
    const s = createInitialState();
    s.elapsed = 38;
    expect(nearbyChat(s, NPCS[0])?.lines[0]).toContain('Nino');
    expect(nearbyChat(s, NPCS[6])).toBeUndefined();
    s.festival.phase = 'active';
    expect(nearbyChat(s, NPCS[0])).toBeUndefined();
  });
});

describe('word of mouth', () => {
  it('starts with one witness and reaches Nino at the cathedral', () => {
    const s = createInitialState();
    s.life.metCat = true;
    updateMemories(s);
    s.elapsed = 37;
    expect(hearTownRumour(s, 'nino')).toBeUndefined();
    s.elapsed = 38;
    expect(hearTownRumour(s, 'nino')).toBeTruthy();
    expect(hearTownRumour(s, 'marta')).toBeUndefined();
    const saved = sanitizeState(s)!;
    expect(hearTownRumour(saved, 'nino')).toBeUndefined();
    saved.elapsed = 338;
    expect(hearTownRumour(saved, 'marta')).toBeTruthy();
  });

  it('skipping days gives the same listeners as walking through them', () => {
    const s = createInitialState();
    s.life.metCat = true;
    updateMemories(s);
    const skip = sanitizeState(s)!;
    for (let i = 1; i <= 4320; i++) {
      s.elapsed = i;
      updateMemories(s);
    }
    skip.life.offset = 4320;
    updateMemories(skip);
    expect(skip.life.social.news.cat?.known).toHaveLength(7);
    expect(skip.life.social.news.cat).toEqual(s.life.social.news.cat);
  });

  it('does not backdate fresh news after waiting', () => {
    const s = createInitialState();
    updateMemories(s);
    s.elapsed = 200;
    s.life.warm = true;
    updateMemories(s);
    expect(s.life.social.news.bread?.known).toEqual(['lidia']);
  });

  it('remembers each subject separately and broadcasts the radio ending', () => {
    const s = createInitialState();
    s.life.ticket = 'broadcast';
    s.life.metCat = true;
    expect(hearTownRumour(s, 'ada')).toBeTruthy();
    expect(hearTownRumour(s, 'ada')).toBeTruthy();
    expect(hearTownRumour(s, 'ada')).toBeUndefined();
    expect(s.life.social.news.song?.known).toHaveLength(7);
  });

  it('filters malformed listeners and accepts old saves', () => {
    expect(readLife().social.news).toEqual({});
    const social = readLife({
      social: {
        minute: -2,
        news: {
          cat: { known: ['ada', 'ada', 'other'], told: ['nino', 'ada'] }
        }
      }
    }).social;
    expect(social.minute).toBeNull();
    expect(social.news.cat).toEqual({ known: ['ada'], told: ['ada'] });
  });
});
