/* Save slot: chapter, checkpoint, story flags, bag. Storage is injectable so the tests need no localStorage. */
import { load, store } from '../../_kit/storage.js';
export const SAVE_KEY = 'neon-paws:save:v1';
const EMPTY = { v: 1, chapter: 'rooftop', checkpoint: null, flags: {}, items: [], knocked: [], picked: [], favours: {}, collars: [], equipped: null, memories: [], stats: {}, unlocks: [], friends: {}, dreams: [], conf: [], t: 0 };

export function createSave({ key = SAVE_KEY, persist = true, io = { load, store } } = {}) {
  let data = persist ? io.load(key, EMPTY) : { ...EMPTY };
  return {
    get data() { return data; },
    has: () => !!(data && data.checkpoint),
    write(snapshot, checkpoint) {
      data = { ...EMPTY, ...snapshot, checkpoint: checkpoint || data.checkpoint || null, t: Date.now() };
      if (persist) io.store(key, data); return data;
    },
    clear() { data = { ...EMPTY }; if (persist) io.store(key, data); },
  };
}
