/* Loads a fresh store.js instance against a shared localStorage mock and
   exposes it for assertions. Each test file imports this once; beforeEach-like
   resets are handled by re-loading via loadStore(). */

const backing = new Map();

const storage = {
  getItem: (key) => (backing.has(key) ? backing.get(key) : null),
  setItem: (key, value) => { backing.set(key, String(value)); },
  removeItem: (key) => { backing.delete(key); },
  clear: () => { backing.clear(); },
  key: (index) => [...backing.keys()][index] ?? null,
  get length() { return backing.size; }
};
globalThis.localStorage = storage;

let counter = 0;
export async function loadStore() {
  counter++;
  const mod = await import(`../../js/store.js?run=${counter}`);
  globalThis.__ar2Store = () => mod;
  return mod;
}

const store = await loadStore();

export const {
  makeProfile, setDifficulty, getDifficulty, difficultyConfig, setSkin, getSkin, unlockSkin,
  setAimAssist, getAimAssist, setActiveMission, addXp, recordMissionCompletion,
  applyEventToProfile, getDaily, saveDaily, setSecrets, setSkins, recordMatch,
  getSound, setSound, getLang, setLang, saveProfile, todayKey
} = store;

export const _storage = storage;
