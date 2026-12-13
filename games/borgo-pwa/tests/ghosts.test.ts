import { describe, expect, it } from 'vitest';
import { readGhost } from '../src/ui/borgoTools';

describe('shared race ghosts', () => {
  const valid = { version: 1, mode: 'bike', path: [[0, -13.4, 0, 18], [0.4, -15, 0, 17]] };

  it('accepts a round trip through the exchange format', () => {
    expect(readGhost(JSON.stringify(valid))).toEqual(valid);
  });

  it('rejects duplicate timestamps and unsupported modes', () => {
    expect(() => readGhost(JSON.stringify({ ...valid, path: [valid.path[0], valid.path[0]] }))).toThrow();
    expect(() => readGhost(JSON.stringify({ ...valid, mode: 'train' }))).toThrow();
  });

  it('rejects coordinates and files outside the supported limits', () => {
    expect(() => readGhost(JSON.stringify({ ...valid, path: [[0, 100000, 0, 0], valid.path[1]] }))).toThrow();
    expect(() => readGhost(' '.repeat(200001))).toThrow();
  });
});
