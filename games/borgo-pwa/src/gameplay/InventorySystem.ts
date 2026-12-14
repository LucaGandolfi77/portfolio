export type StoryTrack = `story:${string}`;
export const validId = (id: unknown): id is string =>
  typeof id === 'string' &&
  /^[a-z][a-z0-9_-]{0,62}$/.test(id) &&
  !['constructor', 'prototype'].includes(id);
export function isStoryTrack(value: unknown): value is StoryTrack {
  return typeof value === 'string' && value.startsWith('story:') && validId(value.slice(6));
}

export interface Adventure {
  steps: Record<string, number>;
  completed: string[];
  items: string[];
  unlocked: string[];
  visited: string[];
}
export function readAdventure(raw?: Partial<Adventure>): Adventure {
  const ids = (v: unknown) => (Array.isArray(v) ? [...new Set(v.filter(validId))].slice(0, 1024) : []);
  const steps: Record<string, number> = {};
  if (raw?.steps && typeof raw.steps === 'object') {
    for (const [id, n] of Object.entries(raw.steps).slice(0, 256)) {
      if (validId(id) && Number.isInteger(n) && n >= 0 && n < 64) steps[id] = n;
    }
  }
  return {
    steps,
    completed: ids(raw?.completed),
    items: ids(raw?.items),
    unlocked: ids(raw?.unlocked),
    visited: ids(raw?.visited)
  };
}
export function award(list: string[], id?: string) {
  if (id && !list.includes(id)) list.push(id);
}
