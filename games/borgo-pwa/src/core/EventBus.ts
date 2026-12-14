export class EventBus<Events extends object> {
  private listeners = new Map<keyof Events, Set<(v: never) => void>>();
  on<K extends keyof Events>(name: K, fn: (v: Events[K]) => void) {
    const listeners = this.listeners.get(name) ?? new Set<(v: never) => void>();
    listeners.add(fn);
    this.listeners.set(name, listeners);
    return () => listeners.delete(fn);
  }
  emit<K extends keyof Events>(name: K, payload: Events[K]) {
    for (const listener of [...(this.listeners.get(name) ?? [])]) listener(payload as never);
  }
}
