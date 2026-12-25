import { describe, expect, it } from 'vitest';
import { resolveEnding } from '../src/game/endings';

describe('finali dell’Aube', () => {
  it('sceglie l’Aube partagée con speranza piena, misericordia e lettere', () => {
    const ending = resolveEnding({ aubeTotal: 320, mercyJavert: true, letters: 8 });
    expect(ending.id).toBe('aube_partagee');
    expect(ending.epilogue.length).toBeGreaterThanOrEqual(3);
    expect(ending.title.en).toContain('Dawn');
  });

  it('riconosce l’alba con speranza sufficiente e il finale del dovere sotto soglia', () => {
    expect(resolveEnding({ aubeTotal: 200, mercyJavert: false, letters: 5 }).id).toBe('aube');
    const duty = resolveEnding({ aubeTotal: 80, mercyJavert: null, letters: 1 });
    expect(duty.id).toBe('devoir');
    expect(duty.epilogue.length).toBeGreaterThan(0);
  });

  it('non dà l’Aube partagée senza la scelta di perdonare Javert', () => {
    const ending = resolveEnding({ aubeTotal: 320, mercyJavert: false, letters: 10 });
    expect(ending.id).toBe('aube');
  });
});
