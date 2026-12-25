import { describe, expect, it } from 'vitest';
import { EN, IT, getLang, loc, setLang, t } from '../src/i18n';
import { L } from '../src/data/types';

function placeholders(value: string): string[] {
  return [...value.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort();
}

describe('i18n IT/EN', () => {
  it('mantiene le stesse chiavi e gli stessi segnaposto', () => {
    expect(Object.keys(EN).sort()).toEqual(Object.keys(IT).sort());
    for (const key of Object.keys(IT) as Array<keyof typeof IT>) {
      expect(IT[key].trim().length, `it ${key}`).toBeGreaterThan(0);
      expect(EN[key].trim().length, `en ${key}`).toBeGreaterThan(0);
      expect(placeholders(EN[key]), key).toEqual(placeholders(IT[key]));
    }
  });

  it('traduce, interpola e cambia lingua', () => {
    setLang('it');
    expect(t('hudWave', { n: 2, total: 3 })).toBe('Ondata 2 di 3');
    setLang('en');
    expect(getLang()).toBe('en');
    expect(t('hudWave', { n: 2, total: 3 })).toBe('Wave 2 of 3');
    expect(t('missingKey' as never)).toBe('missingKey');
    expect(loc(L('ciao', 'hello'), 'it')).toBe('ciao');
    expect(loc(L('ciao', 'hello'), 'en')).toBe('hello');
    setLang('it');
  });
});
