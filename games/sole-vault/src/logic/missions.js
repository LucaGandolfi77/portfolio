/* Three daily missions, chosen from the date so every device agrees. */
import { makeRng, shuffle } from './rng.js';

export function dayKey(now) {
  const d = new Date(now);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function missionDef(cat, id) {
  return cat.missions.find((m) => m.id === id);
}

export function ensureDaily(state, cat, now) {
  const day = dayKey(now);
  if (state.missions.day === day) return false;
  const picks = shuffle(makeRng(`missions:${day}`), cat.missions).slice(0, 3);
  state.missions = { day, list: picks.map((m) => ({ id: m.id, progress: 0, claimed: false })) };
  return true;
}

/** Counts an event towards today's missions. Returns the ids that just completed. */
export function track(state, cat, event, amount = 1) {
  const done = [];
  for (const m of state.missions.list) {
    const def = missionDef(cat, m.id);
    if (!def || def.event !== event || m.claimed) continue;
    const before = m.progress;
    m.progress = Math.min(def.goal, m.progress + amount);
    if (before < def.goal && m.progress >= def.goal) done.push(m.id);
  }
  return done;
}

export function claim(state, cat, id) {
  const m = state.missions.list.find((x) => x.id === id);
  const def = missionDef(cat, id);
  if (!m || !def || m.claimed || m.progress < def.goal) return null;
  m.claimed = true;
  state.tokens += def.reward.tokens ?? 0;
  state.tickets += def.reward.tickets ?? 0;
  return def.reward;
}
