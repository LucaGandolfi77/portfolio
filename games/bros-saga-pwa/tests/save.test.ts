import { describe, expect, it } from 'vitest';
import { migrateSave } from '../src/game/save';
import { ITEM_BY_ID } from '../src/data/items';
import { MOVE_BY_ID } from '../src/data/moves';

import v4raw from './fixtures/save-v4-0.7.0.json?raw';

const v4 = JSON.parse(v4raw);

describe('save migration v4 -> v5', () => {
  it('migrates a real save captured from the 0.7.0 build', () => {
    const s = migrateSave<typeof v4>(v4)!;
    expect(s.version).toBe(5);
    expect(s.items).toEqual({ bun: 3, root: 2, rewind: 1, winding: 1 });
    expect(s.twinUses).toEqual({ cog_combo: 3, gearstorm: 1 });
    expect(s.coins).toBe(57);
    expect(s.defeated).toEqual(['copper']);
    expect(s.areaId).toBe('forest');
    expect(s.bros.map((b: { id: string }) => b.id)).toEqual(['nib', 'tock']);
    for (const id of Object.keys(s.items)) expect(ITEM_BY_ID[id]).toBeTruthy();
    for (const id of Object.keys(s.twinUses)) expect(MOVE_BY_ID[id]).toBeTruthy();
  });
  it('leaves v5 saves alone and rejects unknown data', () => {
    const s = migrateSave<typeof v4>(v4)!;
    expect(migrateSave(s)).toBe(s);
    expect(migrateSave({ version: 99 })).toBeNull();
    expect(migrateSave('nope')).toBeNull();
  });
});
