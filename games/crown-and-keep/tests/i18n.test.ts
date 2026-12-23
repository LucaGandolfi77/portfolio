import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { BUILDING_DEFS, TECH_DEFS, UNIT_DEFS } from '../src/core/config';
import { KEYS, hasKey, setLanguage, t } from '../src/core/i18n';
import { MAP_TYPES } from '../src/core/map';

const files = (dir: string): string[] => readdirSync(dir).flatMap((f) => (statSync(join(dir, f)).isDirectory() ? files(join(dir, f)) : f.endsWith('.ts') ? [join(dir, f)] : []));

afterEach(() => setLanguage('en'));

describe('dictionary', () => {
  it('has both languages with the same placeholders', () => {
    for (const key of KEYS) {
      const slots = (['en', 'it'] as const).map((lang) => {
        setLanguage(lang);
        const text = t(key, new Proxy({}, { get: (_, name) => `<${String(name)}>` }) as Record<string, string>);
        expect(text.length, key).toBeGreaterThan(0);
        return (text.match(/<\w+>/g) ?? []).sort().join();
      });
      expect(slots[0], key).toBe(slots[1]);
    }
  });

  it('names every unit, building, technology and land', () => {
    for (const k of Object.keys(UNIT_DEFS)) expect(hasKey(`u.${k}`) && hasKey(`ud.${k}`), k).toBe(true);
    for (const k of Object.keys(BUILDING_DEFS)) expect(hasKey(`b.${k}`) && hasKey(`bd.${k}`), k).toBe(true);
    for (const k of Object.keys(TECH_DEFS)) expect(hasKey(`t.${k}`) && hasKey(`td.${k}`), k).toBe(true);
    for (const k of MAP_TYPES) expect(hasKey(`map.${k}`) && hasKey(`mapd.${k}`), k).toBe(true);
  });

  it('knows every literal key used in the sources', () => {
    for (const file of files('src')) {
      if (file.endsWith('i18n.ts')) continue;
      for (const [, key] of readFileSync(file, 'utf8').matchAll(/(?:\bt|toast|alert)\(\s*'([a-zA-Z]+\.[\w.-]+)'/g)) expect(hasKey(key!), `${file}: ${key}`).toBe(true);
    }
  });

  it('fills in nested names', () => {
    setLanguage('it');
    expect(t('sim.researched', { name: '$t.forging' })).toBe('Lame temprate: pronto.');
  });
});
