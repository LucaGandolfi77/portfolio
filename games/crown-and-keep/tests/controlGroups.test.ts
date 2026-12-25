import { describe, expect, it } from 'vitest';
import { ControlGroups, GROUP_DOUBLE_MS, slotFromKeyCode } from '../src/core/controlGroups';

describe('control groups', () => {
  it('assigns, recalls and drops dead members', () => {
    const g = new ControlGroups();
    expect(g.assign(1, [3, 4, 5])).toBe(3);
    expect(g.members(1, (id) => id !== 4)).toEqual([3, 5]);
    expect(g.size(1)).toBe(2);
  });

  it('add mode appends without duplicates; assign replaces', () => {
    const g = new ControlGroups();
    g.assign(2, [1, 2]);
    g.assign(2, [2, 3], true);
    expect(g.members(2, () => true)).toEqual([1, 2, 3]);
    g.assign(2, [9]);
    expect(g.members(2, () => true)).toEqual([9]);
  });

  it('ignores invalid slots', () => {
    const g = new ControlGroups();
    expect(g.assign(0, [1])).toBe(0);
    expect(g.assign(10, [1])).toBe(0);
    expect(g.members(99, () => true)).toEqual([]);
  });

  it('detects a quick repeat of the same slot only', () => {
    const g = new ControlGroups();
    expect(g.noteRecall(1, 1000)).toBe(false);
    expect(g.noteRecall(1, 1000 + GROUP_DOUBLE_MS - 10)).toBe(true);
    expect(g.noteRecall(1, 1100 + GROUP_DOUBLE_MS)).toBe(false);
    expect(g.noteRecall(2, 1100 + GROUP_DOUBLE_MS + 50)).toBe(false);
  });

  it('survives a JSON round trip and tolerates garbage', () => {
    const g = new ControlGroups();
    g.assign(3, [7, 8]);
    const h = new ControlGroups();
    h.load(JSON.parse(JSON.stringify(g.toJSON())));
    expect(h.members(3, () => true)).toEqual([7, 8]);
    h.load('nonsense');
    expect(h.size(3)).toBe(0);
    h.load([[1, 'x', 2.5, 3]]);
    expect(h.members(1, () => true)).toEqual([1, 3]);
  });

  it('maps digit key codes', () => {
    expect(slotFromKeyCode('Digit4')).toBe(4);
    expect(slotFromKeyCode('Numpad9')).toBe(9);
    expect(slotFromKeyCode('Digit0')).toBe(0);
    expect(slotFromKeyCode('KeyA')).toBe(0);
  });
});
