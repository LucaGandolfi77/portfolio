/* Persistent progress state for Spoon River: Voices on the Hill
 * Tracks unlocked Book poems, vigil candles, sequential Pilgrimage Mission (#1 -> #246),
 * hint levels, Pure Clue Mode, and atmosphere/audio preferences.
 */
import { load, store } from '../../../_kit/storage.js';
import { DEFAULT_HOUR, wrapHour } from './clock.js';
import { vigilLights } from './vigil.js';
import { WEATHER_MODES } from './weather.js';
import { MONUMENTS, MONUMENT_BY_INDEX, THREADS } from '../data/anthology.js';

const KEY = 'spoon-river-hill-v2';

const DEFAULTS = {
  read: [],
  candles: [],
  missionIndex: 1,       // Next sequential poem # in the Pilgrimage Mission (1..246)
  missionComplete: false,
  pureClueMode: true,    // When true, Mission relies on environmental suggestions (no spirit mote arrow)
  atmosphere: 'dusk',    // 'dusk' | 'night' | 'dawn' | 'cycle' (living hours)
  hour: DEFAULT_HOUR,    // clock hour of the living cycle
  weather: 'auto',       // 'auto' | 'clear' | 'wind' | 'rain' | 'snow'
  whispers: true,        // voices near unread stones
  threads: true,         // luminous threads between connected graves
  met: {},               // villager id -> number of conversations finished
  sound: true,
  voice: false,
  started: false,
  quality: 'auto',       // 'auto' | 'high' | 'medium' | 'low'
};

const ATMOSPHERE_MODES = ['dusk', 'night', 'dawn', 'cycle'];
const QUALITY_MODES = ['auto', 'high', 'medium', 'low'];

export function createState() {
  const data = load(KEY, DEFAULTS);
  const readSet = new Set(Array.isArray(data.read) ? data.read : []);
  const candleSet = new Set(Array.isArray(data.candles) ? data.candles : []);
  let missionIndex = Math.max(1, Math.min(MONUMENTS.length, Number(data.missionIndex) || 1));
  let missionComplete = Boolean(data.missionComplete);
  let pureClueMode = data.pureClueMode !== false;
  let missionHintLevel = 0; // 0 = clue 1, 1 = clues 1-2, 2 = all 3 clues
  let atmosphere = ATMOSPHERE_MODES.includes(data.atmosphere) ? data.atmosphere : 'dusk';
  let sound = data.sound !== false;
  let voice = Boolean(data.voice);
  let started = Boolean(data.started);
  let quality = QUALITY_MODES.includes(data.quality) ? data.quality : 'auto';
  let hour = Number.isFinite(data.hour) ? wrapHour(data.hour) : DEFAULT_HOUR;
  let weather = WEATHER_MODES.includes(data.weather) ? data.weather : 'auto';
  let whispers = data.whispers !== false;
  let threadsShown = data.threads !== false;
  const met = data.met && typeof data.met === 'object' && !Array.isArray(data.met) ? { ...data.met } : {};
  let guidedId = null;

  const listeners = new Set();
  const emit = () => {
    for (const fn of listeners) fn();
  };

  const persist = () => {
    store(KEY, {
      read: [...readSet],
      candles: [...candleSet],
      missionIndex,
      missionComplete,
      pureClueMode,
      atmosphere,
      sound,
      voice,
      started,
      quality,
      hour,
      weather,
      whispers,
      threads: threadsShown,
      met,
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
    get missionIndex() { return missionIndex; },
    get missionComplete() { return missionComplete; },
    get missionTarget() { return missionComplete ? null : MONUMENT_BY_INDEX[missionIndex] || null; },
    get missionHintLevel() { return missionHintLevel; },
    get pureClueMode() { return pureClueMode; },
    get atmosphere() { return atmosphere; },
    get sound() { return sound; },
    get voice() { return voice; },
    get started() { return started; },
    get quality() { return quality; },
    get hour() { return hour; },
    get weather() { return weather; },
    get whispers() { return whispers; },
    get threadsShown() { return threadsShown; },
    get guidedId() { return guidedId; },
    metCount: id => Number(met[id]) || 0,
    vigil: () => vigilLights({ read: [...readSet], candles: [...candleSet], threads: THREADS, total: MONUMENTS.length }),

    markStarted() {
      started = true;
      persist();
      emit();
    },
    /**
     * Unlocks a poem in the Book Journal and advances the sequential Pilgrimage Mission
     * if this tomb matches the current Mission step!
     */
    markRead(id) {
      const isNew = !readSet.has(id);
      readSet.add(id);
      if (guidedId === id) guidedId = null;

      let missionAdvanced = false;
      const target = !missionComplete ? MONUMENT_BY_INDEX[missionIndex] : null;
      if (target && target.id === id) {
        missionAdvanced = true;
        missionHintLevel = 0;
        if (missionIndex >= MONUMENTS.length) {
          missionComplete = true;
        } else {
          missionIndex += 1;
        }
      }

      persist();
      emit();
      return { isNew, missionAdvanced, missionComplete };
    },
    revealNextHint() {
      if (missionHintLevel < 2) {
        missionHintLevel += 1;
        emit();
      }
      return missionHintLevel;
    },
    setPureClueMode(v) {
      pureClueMode = Boolean(v);
      if (pureClueMode) guidedId = null;
      persist();
      emit();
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
      if (!ATMOSPHERE_MODES.includes(mode)) return;
      atmosphere = mode;
      persist();
      emit();
    },
    /** The scene moves the clock every frame: keep the value, save it only now and then, never emit. */
    setHour(h, save = false) {
      hour = wrapHour(h);
      if (save) persist();
    },
    setWeather(mode) {
      if (!WEATHER_MODES.includes(mode)) return;
      weather = mode;
      persist();
      emit();
    },
    setWhispers(v) {
      whispers = Boolean(v);
      persist();
      emit();
    },
    setThreadsShown(v) {
      threadsShown = Boolean(v);
      persist();
      emit();
    },
    markMet(id) {
      met[id] = (Number(met[id]) || 0) + 1;
      persist();
      emit();
    },
    setQuality(mode) {
      if (!QUALITY_MODES.includes(mode)) return;
      quality = mode;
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
      missionIndex = 1;
      missionComplete = false;
      missionHintLevel = 0;
      guidedId = null;
      persist();
      emit();
    },
  };
}
