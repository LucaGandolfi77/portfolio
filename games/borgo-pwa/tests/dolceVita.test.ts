import { describe, expect, it } from 'vitest';
import { CARD_SIZE, GIOIA_STORIES, cardNote, cheering, goalMinutes, isSunday, matchOn, readCard, regularsAt, stampCard } from '../src/game/dolceVita';
import { readLife } from '../src/game/life';

describe('Dolce Vita regulars', () => {
  it('keeps each regular to their own hours', () => {
    expect(regularsAt(0, 7.5).map(r => r.id)).toEqual(['arturo']);
    expect(regularsAt(0, 12.75).map(r => r.id)).toEqual(['operai']);
    expect(regularsAt(0, 16.5).map(r => r.id)).toEqual(['mamme']);
    expect(regularsAt(0, 22)).toEqual([]);
  });
  it('fills the bar with fans only on Sundays', () => {
    expect(isSunday(6)).toBe(true);
    expect(isSunday(5)).toBe(false);
    expect(regularsAt(6, 15.5).map(r => r.id)).toContain('tifosi');
    expect(regularsAt(5, 15.5).map(r => r.id)).not.toContain('tifosi');
    expect(matchOn(13, 16)).toBe(true);
    expect(matchOn(13, 17.5)).toBe(false);
  });
  it('scores two to four goals inside the match, the same every time', () => {
    for (const day of [6, 13, 20, 27]) {
      const goals = goalMinutes(day);
      expect(goals.length).toBeGreaterThanOrEqual(2);
      expect(goals.length).toBeLessThanOrEqual(4);
      expect(goals).toEqual(goalMinutes(day));
      expect(cheering(day, 15 * 60 + goals[0])).toBe(true);
      expect(cheering(day - 1, 15 * 60 + goals[0])).toBe(false);
    }
  });
});

describe('coffee card', () => {
  it('stamps once a day and tells a story at the tenth stamp', () => {
    const card = readCard(undefined);
    expect(stampCard(card, 1).stamps).toBe(1);
    expect(stampCard(card, 1).stamped).toBe(false);
    let last = stampCard(card, 2);
    for (let day = 3; day <= CARD_SIZE; day++) last = stampCard(card, day);
    expect(last.story).toBe(GIOIA_STORIES[0]);
    expect(card.stamps).toBe(0);
    expect(card.told).toBe(1);
    expect(cardNote(last, 'it')).toContain('Gioia ti racconta');
    expect(cardNote(stampCard(card, 99), 'it')).toBe('Timbro sulla tessera del caffè: 1/10');
  });
  it('is saved with the rest of life and survives bad data', () => {
    expect(readLife({ card: { stamps: 4, told: 2, lastDay: 9 } } as never).card).toEqual({ stamps: 4, told: 2, lastDay: 9 });
    expect(readLife({ card: { stamps: 'x', told: -3 } } as never).card).toEqual({ stamps: 0, told: 0, lastDay: -1 });
  });
});
