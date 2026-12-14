import { describe, expect, it, vi } from 'vitest';
import story from '../src/data/ticket.json';
import { INTERIOR_BY_ID } from '../src/data/interiors';
import { TRAIN_PLATFORM } from '../src/data/town';
import { createInitialState, sanitizeState } from '../src/game/state';
import { objectiveTarget } from '../src/game/objectives';
import { readLife } from '../src/game/life';
import {
  advanceTicket, matchTicketMelody, score, ticketStages, ticketNote, ticketChoices
} from '../src/game/ticket';

describe('the 18:42', () => {
  it('has a closed graph and bilingual text for every step', () => {
    for (const stage of ticketStages) {
      expect(ticketNote(stage, 'it')).toBeTruthy();
      expect(ticketNote(stage, 'en')).toBeTruthy();
      for (const target of Object.values(story.stages[stage].next)) expect(ticketStages).toContain(target);
    }
    expect(story.motif.every(n => Number.isInteger(n) && n >= 0 && n < 4)).toBe(true);
  });

  it('routes to the platform, optional piano and home across saves', () => {
    const s = createInitialState();
    const l = s.life;
    l.tracked = 'ticket';
    const target = () => objectiveTarget(s, TRAIN_PLATFORM, [])!;
    expect(target()).toEqual(INTERIOR_BY_ID.get('caffenuovo')!.exterior);
    expect(advanceTicket(l, 'eveningRide')).toBe(false);
    expect(advanceTicket(l, 'taste')).toBe(true);
    expect(Math.hypot(target().x - TRAIN_PLATFORM.x, target().z - TRAIN_PLATFORM.z)).toBeLessThan(16);
    expect(advanceTicket(l, 'eveningRide')).toBe(true);
    expect(advanceTicket(l, 'broadcast')).toBe(false);
    l.tracked = 'encore';
    expect(target()).toEqual(INTERIOR_BY_ID.get('teatro')!.exterior);
    expect(sanitizeState(s)?.life.tracked).toBe('encore');
    expect(advanceTicket(l, 'piano')).toBe(true);
    expect(target()).toEqual(INTERIOR_BY_ID.get('casa')!.exterior);
    expect(sanitizeState(s)?.life.ticket).toBe('echo');
  });

  it('can retry immediately after a wrong note and awards the echo once', () => {
    const solved = vi.fn();
    const m = matchTicketMelody('it', solved);
    expect(score('en')).toBe('C′ · G · C · E');
    expect(m.hint).toContain('Do′ · Sol · Do · Mi');
    [0, 7, 0, 4, 12, 7, 12].forEach(m.strike);
    expect(solved).not.toHaveBeenCalled();
    [7, 0, 4, 12, 7, 0, 4].forEach(m.strike);
    expect(solved).toHaveBeenCalledTimes(1);
  });

  it.each(ticketChoices)('keeps %s final after reload', ending => {
    const life = readLife({ ticket: 'echo', tracked: 'ticket' });
    expect(advanceTicket(life, ending)).toBe(true);
    expect(life.tracked).toBeNull();
    const loaded = readLife(life);
    for (const choice of ticketChoices) expect(advanceTicket(loaded, choice)).toBe(false);
    expect(loaded.ticket).toBe(ending);
  });

  it('retains the original choices and discards stale tracking', () => {
    for (const ending of ['returned', 'kept'] as const) {
      const life = readLife({ ticket: 'ticket', tracked: 'festival' });
      expect(advanceTicket(life, ending)).toBe(true);
      expect(life.tracked).toBe('festival');
      expect(readLife({ ticket: ending, tracked: 'ticket' }).tracked).toBeNull();
    }
    expect(readLife({ ticket: 'photo', tracked: 'encore' }).tracked).toBeNull();
  });
});
