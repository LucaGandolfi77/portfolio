import { describe, expect, it } from 'vitest';
import {
  getCompatibility,
  getDailyHoroscope,
  getLifePathNumber,
  getMoonPhase,
  synthesizeReading,
} from '../src/data/oracleTools';
import { ACHIEVEMENTS, DECKS, SPREADS, TAROT_CARDS } from '../src/data/tarotDeck';
import { getDailyCardForDate } from '../src/state/profileStore';

describe('Arcana Sanctuary 3D — Deck, Spreads & Oracle Suite', () => {
  it('contains all 78 Tarot cards, 5 decks, 6 spreads, and 10 achievements', () => {
    expect(TAROT_CARDS.length).toBe(78);
    expect(TAROT_CARDS.filter((c) => c.arcana === 'major').length).toBe(22);
    expect(TAROT_CARDS.filter((c) => c.arcana === 'minor').length).toBe(56);
    expect(DECKS.length).toBe(5);
    expect(SPREADS.length).toBe(6);
    expect(ACHIEVEMENTS.length).toBe(10);
  });

  it('computes astronomical moon phase, numerology, compatibility, and deterministic daily readings', () => {
    const moon = getMoonPhase(new Date('2026-12-04T00:00:00Z'));
    expect(moon.illumination).toBeGreaterThanOrEqual(0);
    expect(moon.illumination).toBeLessThanOrEqual(100);
    expect(moon.phase.length).toBeGreaterThan(3);

    const lp = getLifePathNumber('1995-06-15');
    expect([1, 2, 3, 4, 5, 6, 7, 8, 9, 11, 22]).toContain(lp.number);

    const compat = getCompatibility('aries', 'leo');
    expect(compat.score).toBeGreaterThan(70);

    const h1 = getDailyHoroscope('aries', 'love', '2026-12-04');
    const h2 = getDailyHoroscope('aries', 'love', '2026-12-04');
    expect(h1).toBe(h2);

    const d1 = getDailyCardForDate('2026-12-04');
    const d2 = getDailyCardForDate('2026-12-04');
    expect(d1.card.id).toBe(d2.card.id);
    expect(d1.reversed).toBe(d2.reversed);
  });

  it('synthesizes elemental balance and Yes/No verdicts accurately', () => {
    const sun = TAROT_CARDS.find((c) => c.name === 'The Sun')!;
    const uprightSyn = synthesizeReading(
      [{ card: sun, positionKey: 'answer', positionLabel: 'The Answer', reversed: false }],
      'yes-no',
      'Will this launch shine?',
    );
    expect(uprightSyn.dominantElement).toBe('fire');
    expect(uprightSyn.yesNoVerdict).toContain('Yes');

    const revSyn = synthesizeReading(
      [{ card: sun, positionKey: 'answer', positionLabel: 'The Answer', reversed: true }],
      'yes-no',
    );
    expect(revSyn.yesNoVerdict).toContain('Not Yet');
  });
});
