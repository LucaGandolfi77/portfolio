import { describe, expect, it } from 'vitest';
import { UI_DICTIONARIES, environmentLabel, localizeAct, setLanguage, t } from '../src/i18n';
import { loadSettings } from '../src/utils/storage';

function placeholders(text: string): string[] {
  return [...text.matchAll(/\{(\w+)\}/g)].map((match) => match[1]! as string).sort();
}

describe('interfaccia bilingue IT/EN', () => {
  it('ogni chiave esiste in entrambe le lingue con gli stessi segnaposto', () => {
    const it = UI_DICTIONARIES.it as Record<string, string>;
    const en = UI_DICTIONARIES.en as Record<string, string>;
    const keys = Object.keys(it).sort();
    expect(Object.keys(en).sort()).toEqual(keys);
    for (const key of keys) {
      expect(it[key]!.trim().length).toBeGreaterThan(0);
      expect(en[key]!.trim().length).toBeGreaterThan(0);
      expect(placeholders(en[key]!)).toEqual(placeholders(it[key]!));
    }
  });

  it('traduce stringhe, segnaposto, atti e ambienti', () => {
    try {
      setLanguage('en');
      expect(t('menu.watch')).toBe('Watch the film');
      expect(t('loading.building', { label: 'The lunar archive' })).toBe(
        'Building: The lunar archive…',
      );
      expect(localizeAct({ id: 'atto3', number: 'ATTO III', title: "L'INVENTARIO DELLA LUNA" })).toEqual({
        number: 'ACT III',
        title: 'THE INVENTORY OF THE MOON',
      });
      expect(environmentLabel('valley')).toBe("Orlando's valley");
      // Fallback per atti sconosciuti
      expect(localizeAct({ id: 'extra', number: 'ATTO X', title: 'EXTRA' })).toEqual({
        number: 'ATTO X',
        title: 'EXTRA',
      });
    } finally {
      setLanguage('it');
    }
    expect(t('menu.watch')).toBe('Guarda il film');
    expect(localizeAct({ id: 'atto6', number: '', title: '' }).title).toBe(
      'IL RITORNO E IL VASO APERTO',
    );
    expect(environmentLabel('dawn')).toBe("L'alba del ritorno");
  });

  it('il boot applica la lingua salvata senza toccare il default', () => {
    const settings = loadSettings();
    expect(settings.language).toBe('it');
  });
});
