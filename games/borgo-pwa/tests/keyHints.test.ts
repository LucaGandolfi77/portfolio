import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { withKey } from '../src/ui/keyHints';

describe('key hints', () => {
  it('drops the keyboard key on touch screens', () => {
    expect(withKey('Prima persona', 'B', false)).toBe('Prima persona · B');
    expect(withKey('Prima persona', 'B', true)).toBe('Prima persona');
    expect(withKey('Officina del borgo', 'F4', true)).toBe('Officina del borgo');
  });
  it('hides the keyboard controls list on touch screens', () => {
    const css = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');
    expect(css).toMatch(/\.is-touch \.controls-details,\s*\.is-touch \.title-controls\s*\{\s*display:\s*none/);
  });
  it('no pause label hard-codes a key in the app', () => {
    const app = readFileSync(new URL('../src/app/app.ts', import.meta.url), 'utf8');
    expect(app).not.toMatch(/'(Prima|Terza) persona · B'|'Officina del borgo · F4'/);
  });
});
