/* Persistent progress state for Spoon River: Voices on the Hill */
import { load, store } from '../../../_kit/storage.js';
import { MONUMENTS, THREADS } from '../data/anthology.js';

const KEY = 'spoon-river-hill-v1';

const DEFAULTS = {
  read: [],
  candles: [],
  atmosphere: 'dusk',   // 'dusk' | 'night' | 'dawn'
  sound: true,
  voice: false,
  started: false,
};

export function createState() {
  const data = load(KEY, DEFAULTS);
  const readSet = new Set(Array.isArray(data.read) ? data.read : []);
  const candleSet = new Set(Array.isArray(data.candles) ? data.candles : []);
  let atmosphere = ['dusk', 'night', 'dawn'].includes(data.atmosphere) ? data.atmosphere : 'dusk';
  let sound = data.sound !== false;
  let voice = Boolean(data.voice);
  let started = Boolean(data.started);
  let guidedId = null;

  const listeners = new Set();
  const emit = () => {
    for (const fn of listeners) fn();
  };

  const persist = () => {
    store(KEY, {
      read: [...readSet],
      candles: [...candleSet],
      atmosphere,
      sound,
      voice,
      started,
    });
  };

  return {
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    isRead: id => readSet.has(id),
    hasCandle: id => candleSet.has(id),
    get readCount() { return readSet.size; },
    get totalCount() { return MONUMENTS.length; },
    get candleCount() { return candleSet.size; },
    get atmosphere() { return atmosphere; },
    get sound() { return sound; },
    get voice() { return voice; },
    get started() { return started; },
    get guidedId() { return guidedId; },

    markStarted() {
      started = true;
      persist();
      emit();
    },
    markRead(id) {
      const isNew = !readSet.has(id);
      readSet.add(id);
      if (guidedId === id) guidedId = null;
      persist();
      emit();
      return isNew;
    },
    toggleCandle(id) {
      let placed = false;
      if (!candleSet.has(id)) {
        candleSet.add(id);
        placed = true;
      }
      persist();
      emit();
      return placed;
    },
    setAtmosphere(mode) {
      if (!['dusk', 'night', 'dawn'].includes(mode)) return;
      atmosphere = mode;
      persist();
      emit();
    },
    setSound(v) {
      sound = Boolean(v);
      persist();
      emit();
    },
    setVoice(v) {
      voice = Boolean(v);
      persist();
      emit();
    },
    setGuided(id) {
      guidedId = id || null;
      emit();
    },
    completedThreads() {
      return THREADS.filter(t => t.members.every(id => readSet.has(id)));
    },
    resetProgress() {
      readSet.clear();
      candleSet.clear();
      guidedId = null;
      persist();
      emit();
    },
  };
}
