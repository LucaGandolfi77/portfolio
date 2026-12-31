/* Seconds Distance — EN / IT strings with Project Shell sync */

const DICT = {
  en: {
    skip: 'Skip to content',
    title: 'Seconds Distance',
    tagline: 'time between moments · offline',
    resultAria: 'Time distance result',
    unitGroupAria: 'Result unit',
    unitSeconds: 'Seconds',
    unitMinutes: 'Minutes',
    unitHours: 'Hours',
    unitDays: 'Days',
    unitWeeks: 'Weeks',
    shortSeconds: 's',
    shortMinutes: 'min',
    shortHours: 'h',
    shortDays: 'd',
    shortWeeks: 'wk',
    signCountdown: 'Countdown',
    signBetween: 'Time between',
    signPassed: 'Target passed',
    signPast: 'In the past',
    pickTwo: 'Pick two moments',
    liveBtn: 'Live from now',
    whenLive: 'Now → {end}',
    whenRange: '{start} → {end}',
    momentsTitle: 'Two moments',
    momentsSub: 'Pick start and end, or let the time run live.',
    startLabel: 'Start',
    endLabel: 'End',
    swapAria: 'Swap the two moments',
    startPresetsAria: 'Start presets',
    endPresetsAria: 'End presets',
    presetStart1h: '− 1 hour',
    presetStart1d: '− 1 day',
    presetStart1w: '− 1 week',
    presetStart1y: '− 1 year',
    presetStart10y: '− 10 years',
    presetEnd10: '+ 10 s',
    presetEnd60: '+ 1 min',
    presetEnd3600: '+ 1 h',
    presetEnd86400: '+ 1 day',
    presetEnd604800: '+ 1 week',
    presetEndNy: 'New Year',
    fullTitle: 'In full',
    fullSub: '≈ calendar split',
    brkYears: 'Years',
    brkMonths: 'Months',
    brkDays: 'Days',
    brkHours: 'Hours',
    brkMinutes: 'Minutes',
    brkSeconds: 'Seconds',
    abbrY: 'y',
    abbrMo: 'mo',
    abbrD: 'd',
    abbrH: 'h',
    abbrM: 'm',
    abbrS: 's',
    planetsTitle: 'Around the Sun',
    planetsSub: 'your time in other planets’ years',
    planetNote: 'One {mars} year ≈ {marsDays} Earth days (and one {pluto} year ≈ {plutoDays}).',
    planetYearShort: 'yrs',
    planet_mercury: 'Mercury',
    planet_venus: 'Venus',
    planet_earth: 'Earth',
    planet_mars: 'Mars',
    planet_jupiter: 'Jupiter',
    planet_saturn: 'Saturn',
    planet_uranus: 'Uranus',
    planet_neptune: 'Neptune',
    planet_pluto: 'Pluto',
    funTitle: 'Made of',
    funSub: 'a few ways to feel it',
    fun_sunrises: 'Sunrises & sunsets',
    fun_moons: 'Full moons',
    fun_heartbeats: 'Heartbeats',
    fun_breaths: 'Breaths',
    fun_light: 'Light travels',
    unitKm: 'km',
    u_second_one: 'second',
    u_second_many: 'seconds',
    u_minute_one: 'minute',
    u_minute_many: 'minutes',
    u_hour_one: 'hour',
    u_hour_many: 'hours',
    u_day_one: 'day',
    u_day_many: 'days',
    u_week_one: 'week',
    u_week_many: 'weeks',
    u_year_one: 'year',
    u_year_many: 'years',
    u_month_one: 'month',
    u_month_many: 'months',
    toastLiveOn: 'Live countdown from now',
    toastLiveOff: 'Live off — editing the start moment',
    toastSwapped: 'Moments swapped',
    toastNewYear: 'Countdown to {year}',
    footer: 'Your data stays on this device.',
    privacyNote: 'No account, no tracking, no external fonts.'
  },
  it: {
    skip: 'Vai al contenuto',
    title: 'Seconds Distance',
    tagline: 'distanza tra momenti · offline',
    resultAria: 'Risultato distanza temporale',
    unitGroupAria: 'Unità del risultato',
    unitSeconds: 'Secondi',
    unitMinutes: 'Minuti',
    unitHours: 'Ore',
    unitDays: 'Giorni',
    unitWeeks: 'Settimane',
    shortSeconds: 's',
    shortMinutes: 'min',
    shortHours: 'h',
    shortDays: 'g',
    shortWeeks: 'sett',
    signCountdown: 'Countdown',
    signBetween: 'Intervallo',
    signPassed: 'Obiettivo superato',
    signPast: 'Nel passato',
    pickTwo: 'Scegli due momenti',
    liveBtn: 'Live da adesso',
    whenLive: 'Ora → {end}',
    whenRange: '{start} → {end}',
    momentsTitle: 'Due momenti',
    momentsSub: 'Scegli inizio e fine, oppure lascia scorrere il tempo.',
    startLabel: 'Inizio',
    endLabel: 'Fine',
    swapAria: 'Inverti i due momenti',
    startPresetsAria: 'Preset di inizio',
    endPresetsAria: 'Preset di fine',
    presetStart1h: '− 1 ora',
    presetStart1d: '− 1 giorno',
    presetStart1w: '− 1 settimana',
    presetStart1y: '− 1 anno',
    presetStart10y: '− 10 anni',
    presetEnd10: '+ 10 s',
    presetEnd60: '+ 1 min',
    presetEnd3600: '+ 1 h',
    presetEnd86400: '+ 1 giorno',
    presetEnd604800: '+ 1 settimana',
    presetEndNy: 'Capodanno',
    fullTitle: 'Nel dettaglio',
    fullSub: '≈ ripartizione media',
    brkYears: 'Anni',
    brkMonths: 'Mesi',
    brkDays: 'Giorni',
    brkHours: 'Ore',
    brkMinutes: 'Minuti',
    brkSeconds: 'Secondi',
    abbrY: 'a',
    abbrMo: 'mes',
    abbrD: 'g',
    abbrH: 'h',
    abbrM: 'min',
    abbrS: 's',
    planetsTitle: 'Intorno al Sole',
    planetsSub: 'il tuo tempo negli anni degli altri pianeti',
    planetNote: 'Un anno di {mars} ≈ {marsDays} giorni terrestri (e un anno di {pluto} ≈ {plutoDays}).',
    planetYearShort: 'anni',
    planet_mercury: 'Mercurio',
    planet_venus: 'Venere',
    planet_earth: 'Terra',
    planet_mars: 'Marte',
    planet_jupiter: 'Giove',
    planet_saturn: 'Saturno',
    planet_uranus: 'Urano',
    planet_neptune: 'Nettuno',
    planet_pluto: 'Plutone',
    funTitle: 'Fatto di',
    funSub: 'qualche modo per sentirlo',
    fun_sunrises: 'Albe e tramonti',
    fun_moons: 'Lune piene',
    fun_heartbeats: 'Battiti del cuore',
    fun_breaths: 'Respiri',
    fun_light: 'Luce percorsa',
    unitKm: 'km',
    u_second_one: 'secondo',
    u_second_many: 'secondi',
    u_minute_one: 'minuto',
    u_minute_many: 'minuti',
    u_hour_one: 'ora',
    u_hour_many: 'ore',
    u_day_one: 'giorno',
    u_day_many: 'giorni',
    u_week_one: 'settimana',
    u_week_many: 'settimane',
    u_year_one: 'anno',
    u_year_many: 'anni',
    u_month_one: 'mese',
    u_month_many: 'mesi',
    toastLiveOn: 'Countdown live da adesso',
    toastLiveOff: 'Live disattivato — modifica il momento iniziale',
    toastSwapped: 'Momenti invertiti',
    toastNewYear: 'Countdown al {year}',
    footer: 'I tuoi dati restano solo su questo dispositivo.',
    privacyNote: 'Nessun account, nessun tracciamento, nessun font esterno.'
  }
};

let current = 'en';

function normalizeLang(value) {
  return String(value || '').toLowerCase().slice(0, 2) === 'it' ? 'it' : 'en';
}

export function detectLang() {
  try {
    const stored = (localStorage.getItem('pf.lang') || localStorage.getItem('site_lang') || localStorage.getItem('lang') || '').toLowerCase().slice(0, 2);
    if (DICT[stored]) return stored;
  } catch (err) { /* ignore */ }
  const nav = (typeof navigator !== 'undefined' && navigator.language ? navigator.language : 'en').slice(0, 2).toLowerCase();
  return nav === 'it' ? 'it' : 'en';
}

export function initLang(value) {
  current = normalizeLang(value);
  if (typeof document !== 'undefined') document.documentElement.lang = current;
}

export function getLang() {
  return current;
}

export function localeFor(lang) {
  return normalizeLang(lang || current) === 'it' ? 'it-IT' : 'en-US';
}

export function setLang(value) {
  const next = normalizeLang(value);
  const changed = next !== current;
  current = next;
  if (typeof document !== 'undefined') {
    document.documentElement.lang = current;
    applyStatic(document);
  }
  try {
    localStorage.setItem('pf.lang', current);
    localStorage.setItem('site_lang', current);
  } catch (err) { /* ignore */ }
  if (changed && typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('sd:langchange', { detail: { lang: current } }));
  }
}

export function t(key, vars, lang) {
  const code = normalizeLang(lang || current);
  let text = (DICT[code] && DICT[code][key]) ?? DICT.en[key] ?? key;
  if (vars && typeof text === 'string') {
    for (const [name, value] of Object.entries(vars)) text = text.replaceAll(`{${name}}`, String(value));
  }
  return text;
}

export function applyStatic(root) {
  if (!root || !root.querySelectorAll) return;
  root.querySelectorAll('[data-i18n]').forEach((node) => { node.textContent = t(node.dataset.i18n); });
  root.querySelectorAll('[data-i18n-placeholder]').forEach((node) => { node.placeholder = t(node.dataset.i18nPlaceholder); });
  root.querySelectorAll('[data-i18n-aria]').forEach((node) => { node.setAttribute('aria-label', t(node.dataset.i18nAria)); });
  root.querySelectorAll('[data-i18n-title]').forEach((node) => { node.title = t(node.dataset.i18nTitle); });
}

if (typeof window !== 'undefined') {
  window.addEventListener('project:langchange', (event) => {
    if (event && event.detail && event.detail.lang) setLang(event.detail.lang);
  });
}

export function dictKeys() {
  return { en: Object.keys(DICT.en).sort(), it: Object.keys(DICT.it).sort() };
}
