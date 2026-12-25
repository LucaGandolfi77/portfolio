/**
 * Control groups: numbered slots that remember a set of unit ids.
 * Pure data + logic so it can be unit-tested without the DOM or the renderer.
 */
export const GROUP_SLOTS = 9;
/** Two recalls of the same slot inside this window centre the camera. */
export const GROUP_DOUBLE_MS = 420;

export class ControlGroups {
  private readonly groups: number[][] = Array.from({ length: GROUP_SLOTS }, () => []);
  private lastRecall = { slot: -1, at: -Infinity };

  static validSlot(slot: number): boolean {
    return Number.isInteger(slot) && slot >= 1 && slot <= GROUP_SLOTS;
  }

  /** Replace the group (or append when `add` is true). Returns the stored size. */
  assign(slot: number, ids: Iterable<number>, add = false): number {
    if (!ControlGroups.validSlot(slot)) return 0;
    const next = new Set<number>(add ? this.groups[slot - 1]! : []);
    for (const id of ids) next.add(id);
    this.groups[slot - 1] = [...next];
    return next.size;
  }

  /** Living members of a group; dead ids are dropped permanently. */
  members(slot: number, isAlive: (id: number) => boolean): number[] {
    if (!ControlGroups.validSlot(slot)) return [];
    const live = this.groups[slot - 1]!.filter(isAlive);
    this.groups[slot - 1] = live;
    return [...live];
  }

  size(slot: number): number {
    return ControlGroups.validSlot(slot) ? this.groups[slot - 1]!.length : 0;
  }

  /** Register a recall and tell whether it is a quick repeat (camera jump). */
  noteRecall(slot: number, now: number): boolean {
    const repeat = this.lastRecall.slot === slot && now - this.lastRecall.at <= GROUP_DOUBLE_MS;
    this.lastRecall = { slot, at: repeat ? -Infinity : now };
    return repeat;
  }

  clear(): void {
    for (let i = 0; i < GROUP_SLOTS; i++) this.groups[i] = [];
    this.lastRecall = { slot: -1, at: -Infinity };
  }

  toJSON(): number[][] {
    return this.groups.map((g) => [...g]);
  }

  load(data: unknown): void {
    this.clear();
    if (!Array.isArray(data)) return;
    for (let i = 0; i < GROUP_SLOTS; i++) {
      const row = data[i];
      if (Array.isArray(row)) this.groups[i] = row.filter((v): v is number => Number.isInteger(v));
    }
  }
}

/** Map a KeyboardEvent.code (Digit1…Digit9 / Numpad1…Numpad9) to a slot, or 0. */
export function slotFromKeyCode(code: string): number {
  const match = /^(?:Digit|Numpad)([1-9])$/.exec(code);
  return match ? Number(match[1]) : 0;
}
