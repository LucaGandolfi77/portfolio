/* Casa Meridiana — local persisted state. */
export const STATE_KEY = 'pf.casaMeridiana.v1';

export const DEFAULTS = {
  selected: 'abisso-300',
  favorites: [],
  lume: false,
  sound: true,
  unlockedSecret: false,
  solar: 82,
  reserve: 68,
  gmtCity: 'tokyo',
  bezel: 0,
  digitalMode: 'time',
  digitalAlarm: true,
  timerMinutes: 5,
  timeMode: 'real',
  fixedTime: null,
  favoriteOnly: false
};

export function sanitize(raw) {
  const out = { ...DEFAULTS };
  if (!raw || typeof raw !== 'object') return out;
  if (typeof raw.selected === 'string') out.selected = raw.selected;
  if (Array.isArray(raw.favorites)) out.favorites = raw.favorites.filter((x) => typeof x === 'string').slice(0, 30);
  ['lume', 'sound', 'unlockedSecret', 'digitalAlarm', 'favoriteOnly'].forEach((k) => {
    if (typeof raw[k] === 'boolean') out[k] = raw[k];
  });
  if (Number.isFinite(Number(raw.solar))) out.solar = Math.max(0, Math.min(100, Number(raw.solar)));
  if (Number.isFinite(Number(raw.reserve))) out.reserve = Math.max(0, Math.min(100, Number(raw.reserve)));
  if (typeof raw.gmtCity === 'string') out.gmtCity = raw.gmtCity;
  if (Number.isFinite(Number(raw.bezel))) out.bezel = ((Math.round(Number(raw.bezel)) % 60) + 60) % 60;
  if (['time', 'date', 'alarm', 'chrono', 'timer'].includes(raw.digitalMode)) out.digitalMode = raw.digitalMode;
  if (Number.isFinite(Number(raw.timerMinutes))) out.timerMinutes = Math.max(1, Math.min(99, Math.round(Number(raw.timerMinutes))));
  if (raw.timeMode === 'fixed' && Number.isFinite(Number(raw.fixedTime))) {
    out.timeMode = 'fixed';
    out.fixedTime = Number(raw.fixedTime);
  } else {
    out.timeMode = 'real';
    out.fixedTime = null;
  }
  return out;
}

export function loadProfile() {
  try {
    const raw = JSON.parse(localStorage.getItem(STATE_KEY) || 'null');
    return sanitize(raw);
  } catch (e) {
    return { ...DEFAULTS };
  }
}

export function saveProfile(profile) {
  const clean = sanitize(profile);
  try { localStorage.setItem(STATE_KEY, JSON.stringify(clean)); } catch (e) {}
  return clean;
}
