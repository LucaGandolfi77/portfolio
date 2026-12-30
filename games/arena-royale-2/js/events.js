/* Arena Royale 2 — tiny event bus between gameplay and meta systems */
const listeners = new Map();

export function on(type, fn) {
  if (!listeners.has(type)) listeners.set(type, new Set());
  listeners.get(type).add(fn);
  return () => {
    const set = listeners.get(type);
    if (set) set.delete(fn);
  };
}

export function emit(type, data = {}) {
  const payload = { type, ...data };
  const sets = [listeners.get(type), listeners.get('*')];
  for (const set of sets) {
    if (!set) continue;
    for (const fn of [...set]) {
      try { fn(payload); } catch (error) { console.error('event handler failed', type, error); }
    }
  }
  return payload;
}

export function clearEvents() {
  listeners.clear();
}
