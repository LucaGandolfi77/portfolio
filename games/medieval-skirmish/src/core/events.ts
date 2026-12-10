import type { GameEventMap, GameEventName } from './types';

type Listener<K extends GameEventName> = (payload: GameEventMap[K]) => void;

/** Tiny synchronous event bus: decouples simulation from audio/UI without allocations in the hot loop. */
export class EventBus {
  private listeners = new Map<GameEventName, Set<Listener<GameEventName>>>();

  on<K extends GameEventName>(name: K, fn: Listener<K>): () => void {
    let set = this.listeners.get(name);
    if (!set) {
      set = new Set();
      this.listeners.set(name, set);
    }
    set.add(fn as Listener<GameEventName>);
    return () => set!.delete(fn as Listener<GameEventName>);
  }

  emit<K extends GameEventName>(name: K, payload: GameEventMap[K]): void {
    const set = this.listeners.get(name);
    if (!set) return;
    for (const fn of set) (fn as Listener<K>)(payload);
  }

  clear(): void {
    this.listeners.clear();
  }
}
