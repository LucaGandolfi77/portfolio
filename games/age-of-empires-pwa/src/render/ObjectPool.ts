/**
 * Generic zero-GC Object Pool for VFX bursts, command rings, and floating UI popups.
 */
export class ObjectPool<T> {
  private readonly items: T[] = [];
  private readonly active: boolean[] = [];

  constructor(size: number, factory: (index: number) => T) {
    for (let i = 0; i < size; i++) {
      this.items.push(factory(i));
      this.active.push(false);
    }
  }

  acquire(): { item: T; index: number } | null {
    for (let i = 0; i < this.active.length; i++) {
      if (!this.active[i]) {
        this.active[i] = true;
        return { item: this.items[i], index: i };
      }
    }
    return null;
  }

  release(index: number): void {
    if (index >= 0 && index < this.active.length) {
      this.active[index] = false;
    }
  }

  forEachActive(fn: (item: T, index: number) => void): void {
    for (let i = 0; i < this.active.length; i++) {
      if (this.active[i]) {
        fn(this.items[i], i);
      }
    }
  }

  resetAll(onReset: (item: T) => void): void {
    for (let i = 0; i < this.active.length; i++) {
      this.active[i] = false;
      onReset(this.items[i]);
    }
  }
}
