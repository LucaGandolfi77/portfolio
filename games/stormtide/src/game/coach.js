/* First-run coach state. Pure logic, no DOM: tips are shown once until the
   player resets the guide from the harbour. */
export const COACH_TIPS = [
  { id: 'welcome' },
  { id: 'cards', when: c => !!c.offer },
  { id: 'abilities', after: 'cards', when: c => (c.level || 1) >= 3 },
  { id: 'ultimate', when: c => !!c.ultReady },
  { id: 'boss', when: c => !!c.bossSpawned },
];
export const COACH_IDS = COACH_TIPS.map(t => t.id);
const BY_ID = Object.fromEntries(COACH_TIPS.map(t => [t.id, t]));
/* cards and boss can arrive at any moment, so they come before the slower tips */
export const COACH_ORDER = ['cards', 'boss', 'ultimate', 'welcome', 'abilities'];
const TIP_IDS = new Set(COACH_IDS);

export function sanitizeCoach(raw) {
  if (!Array.isArray(raw)) return [];
  return COACH_IDS.filter(id => raw.includes(id) && TIP_IDS.has(id));
}

export function createCoach(seen = []) {
  const known = new Set(sanitizeCoach(seen));
  let current = null;
  const eligible = (tip, ctx) => {
    if (known.has(tip.id)) return false;
    if (tip.after && !known.has(tip.after)) return false;
    return !tip.when || tip.when(ctx || {});
  };
  return {
    get current() { return current; },
    get active() { return !!current; },
    has(id) { return known.has(id); },
    snapshot() { return COACH_IDS.filter(id => known.has(id)); },
    reset() { known.clear(); current = null; },
    clear() { current = null; },
    dismiss(id = current) {
      if (id) known.add(id);
      if (current === id) current = null;
    },
    skipAll() {
      for (const id of COACH_IDS) known.add(id);
      current = null;
    },
    poll(ctx = {}) {
      if (current) return current;
      for (const id of COACH_ORDER) {
        const tip = BY_ID[id];
        if (eligible(tip, ctx)) {
          current = id;
          return id;
        }
      }
      return null;
    },
  };
}

/* Sections of the How to Play panel. Text lives in the i18n dictionaries. */
export const HELP_TOPICS = ['sail', 'cards', 'abilities', 'boss', 'harbor', 'tidewar', 'story'];
