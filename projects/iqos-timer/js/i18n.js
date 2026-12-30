/* IQOS Timer — EN / IT strings with Project Shell sync */

const DICT = {
  en: {
    skip: 'Skip to content',
    title: 'IQOS Timer',
    tagline: 'mindful timing · offline',
    settings: 'Settings',
    close: 'Close',
    cancel: 'Cancel',
    save: 'Save',
    delete: 'Delete',
    undo: 'Undo',
    nextSlot: 'next slot',
    ringMeta: 'Slot {n} · ±{tol} min',
    markBtn: 'I smoked now',
    markBtnAria: 'Record a session now',
    stateWaiting: 'waiting',
    stateUrgent: 'almost time',
    stateDue: 'slot is open',
    countdownNow: 'Now',
    countdownFormat: '{h}h {m}:{s}',
    countdownFormatShort: '{m}:{s}',
    statToday: 'Today',
    statLeft: 'Left',
    statSlot: 'Slot',
    statsAria: 'Daily statistics',
    slotsTitle: 'Today’s slots',
    slotRange: '{start} – {end} · {n} slots',
    slotLabel: 'Slot {n} · {time} · {state}',
    slotDone: 'done',
    slotNow: 'current',
    slotMissed: 'missed',
    slotUpcoming: 'upcoming',
    slotLegendDone: 'done',
    slotLegendNow: 'current',
    slotLegendUpcoming: 'upcoming',
    slotLegendMissed: 'missed',
    historyTitle: 'Today’s history',
    historyEmpty: 'No session recorded today',
    historyEmptyHint: 'Tap “I smoked now” when the next slot arrives.',
    historyRowAria: '{time} · {status}',
    historyEdit: 'Edit entry',
    historyDelete: 'Delete entry',
    statusOk: 'ok',
    statusEarly: 'early',
    statusLate: 'late',
    clearHistory: 'Clear today’s history',
    clearConfirmTitle: 'Clear history?',
    clearConfirmText: 'All of today’s records will be removed. You can undo right after.',
    clearConfirmOk: 'Clear',
    weekTitle: 'Last 7 days',
    weekAvg: 'average {n}',
    weekAvgLabel: 'weekly average: {n}',
    weekBarAria: '{day}: {n}',
    weekday0: 'S',
    weekday1: 'M',
    weekday2: 'T',
    weekday3: 'W',
    weekday4: 'T',
    weekday5: 'F',
    weekday6: 'S',
    editTitle: 'Edit entry',
    editLead: 'Slot {slot} · recorded at {time}',
    editTimeLabel: 'Actual time',
    editDelete: 'Delete entry',
    editSaved: 'Entry updated',
    editDeleted: 'Entry removed',
    settingsTitle: 'Settings',
    settingsLead: 'Personalise your rhythm and alerts.',
    setStart: 'Start',
    setEnd: 'End',
    setSlots: 'Slots',
    setTolerance: 'Tolerance (min)',
    setSound: 'Sound',
    setNotify: 'Notifications',
    setNotifyDenied: 'Notifications are blocked by the browser. Enable them in site settings.',
    setNotifyUnsupported: 'Notifications are not supported in this browser.',
    setNotifyHint: 'Permission is requested when you save.',
    exportJson: 'Export JSON',
    importJson: 'Import',
    settingsSaved: 'Settings saved',
    resetSettings: 'Reset defaults',
    editEntry: 'Edit record',
    registeredOk: 'Recorded!',
    registeredEarly: 'Recorded early',
    registeredLate: 'Recorded late',
    allSlotsDone: 'All today’s slots are already recorded.',
    day0: 'Sunday',
    day1: 'Monday',
    day2: 'Tuesday',
    day3: 'Wednesday',
    day4: 'Thursday',
    day5: 'Friday',
    day6: 'Saturday',
    undoDone: 'Undo done',
    historyCleared: 'History cleared',
    backupExported: 'Backup exported',
    backupImported: 'Backup imported',
    backupInvalid: 'Invalid backup file.',
    backupEmpty: 'No valid entries in this backup.',
    storageUnavailable: 'Local storage unavailable: data will be lost on reload.',
    notificationTitle: 'IQOS Timer',
    notificationBody: 'It’s time for your slot!',
    footer: 'Space = record · data stays on this device',
    privacyNote: 'Everything is stored only in this browser. No account, no tracking, no external fonts.',
    iconTimer: 'Timer ring',
    bgDecoration: 'Decorative background'
  },
  it: {
    skip: 'Vai al contenuto',
    title: 'IQOS Timer',
    tagline: 'mindful timing · offline',
    settings: 'Impostazioni',
    close: 'Chiudi',
    cancel: 'Annulla',
    save: 'Salva',
    delete: 'Elimina',
    undo: 'Undo',
    nextSlot: 'prossimo slot',
    ringMeta: 'Slot {n} · ±{tol} min',
    markBtn: 'Ho fumato ora',
    markBtnAria: 'Registra una sessione adesso',
    stateWaiting: 'in attesa',
    stateUrgent: 'ci siamo quasi',
    stateDue: 'slot in corso',
    countdownNow: 'È il momento!',
    countdownFormat: '{h}h {m}:{s}',
    countdownFormatShort: '{m}:{s}',
    statToday: 'Oggi',
    statLeft: 'Rimaste',
    statSlot: 'Slot',
    statsAria: 'Statistiche di oggi',
    slotsTitle: 'Slot di oggi',
    slotRange: '{start} – {end} · {n} slot',
    slotLabel: 'Slot {n} · {time} · {state}',
    slotDone: 'fatto',
    slotNow: 'attuale',
    slotMissed: 'saltato',
    slotUpcoming: 'in arrivo',
    slotLegendDone: 'fatto',
    slotLegendNow: 'attuale',
    slotLegendUpcoming: 'in arrivo',
    slotLegendMissed: 'saltato',
    historyTitle: 'Storico di oggi',
    historyEmpty: 'Nessun IQOS registrato oggi',
    historyEmptyHint: 'Tocca “Ho fumato ora” quando arriva il prossimo slot.',
    historyRowAria: '{time} · {status}',
    historyEdit: 'Modifica voce',
    historyDelete: 'Elimina voce',
    statusOk: 'ok',
    statusEarly: 'anticipo',
    statusLate: 'in ritardo',
    clearHistory: 'Cancella storico di oggi',
    clearConfirmTitle: 'Cancellare lo storico?',
    clearConfirmText: 'Rimuove tutte le registrazioni di oggi. Puoi usare Undo subito dopo.',
    clearConfirmOk: 'Cancella',
    weekTitle: 'Ultimi 7 giorni',
    weekAvg: 'media {n}',
    weekAvgLabel: 'media settimanale: {n}',
    weekBarAria: '{day}: {n}',
    weekday0: 'D',
    weekday1: 'L',
    weekday2: 'M',
    weekday3: 'M',
    weekday4: 'G',
    weekday5: 'V',
    weekday6: 'S',
    editTitle: 'Modifica registrazione',
    editLead: 'Slot {slot} · registrata alle {time}',
    editTimeLabel: 'Ora effettiva',
    editDelete: 'Elimina voce',
    editSaved: 'Registrazione aggiornata',
    editDeleted: 'Voce eliminata',
    settingsTitle: 'Impostazioni',
    settingsLead: 'Personalizza il tuo ritmo e le notifiche.',
    setStart: 'Inizio',
    setEnd: 'Fine',
    setSlots: 'Slot',
    setTolerance: 'Tolleranza (min)',
    setSound: 'Suono',
    setNotify: 'Notifiche',
    setNotifyDenied: 'Le notifiche sono bloccate dal browser. Abilitale nelle impostazioni del sito.',
    setNotifyUnsupported: 'Le notifiche non sono supportate in questo browser.',
    setNotifyHint: 'Il permesso viene richiesto al salvataggio.',
    exportJson: 'Esporta JSON',
    importJson: 'Importa',
    settingsSaved: 'Impostazioni salvate',
    resetSettings: 'Ripristina default',
    editEntry: 'Modifica registrazione',
    registeredOk: 'Registrato!',
    registeredEarly: 'Registrato in anticipo',
    registeredLate: 'Registrato in ritardo',
    allSlotsDone: 'Tutti gli slot di oggi sono già stati registrati.',
    day0: 'Domenica',
    day1: 'Lunedì',
    day2: 'Martedì',
    day3: 'Mercoledì',
    day4: 'Giovedì',
    day5: 'Venerdì',
    day6: 'Sabato',
    undoDone: 'Undo effettuato',
    historyCleared: 'Storico pulito',
    backupExported: 'Backup esportato',
    backupImported: 'Backup importato',
    backupInvalid: 'File non valido.',
    backupEmpty: 'Nessuna voce valida in questo backup.',
    storageUnavailable: 'Salvataggio locale non disponibile: i dati andranno persi al reload.',
    notificationTitle: 'IQOS Timer',
    notificationBody: 'È il momento del tuo slot!',
    footer: 'Spazio = segna · dati salvati solo su questo dispositivo',
    privacyNote: 'Tutto resta solo in questo browser. Nessun account, nessun tracciamento, nessun font esterno.',
    iconTimer: 'Anello timer',
    bgDecoration: 'Decorazione di sfondo'
  }
};

let current = 'en';

export function detectLang() {
  try {
    const stored = (localStorage.getItem('pf.lang') || localStorage.getItem('site_lang') || localStorage.getItem('lang') || '').toLowerCase().slice(0, 2);
    if (DICT[stored]) return stored;
  } catch (err) { /* ignore */ }
  const nav = (typeof navigator !== 'undefined' && navigator.language ? navigator.language : 'en').slice(0, 2).toLowerCase();
  return nav === 'it' ? 'it' : 'en';
}

export function initLang(value) {
  current = String(value || '').toLowerCase().slice(0, 2) === 'it' ? 'it' : 'en';
  if (typeof document !== 'undefined') document.documentElement.lang = current;
}

export function getLang() { return current; }

export function setLang(value) {
  const next = String(value || '').toLowerCase().slice(0, 2) === 'it' ? 'it' : 'en';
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
    window.dispatchEvent(new CustomEvent('iqos:langchange', { detail: { lang: current } }));
  }
}

export function t(key, vars, lang) {
  const code = lang || current;
  let text = (DICT[code] && DICT[code][key]) ?? DICT.en[key] ?? key;
  if (vars && typeof text === 'string') {
    for (const [k, v] of Object.entries(vars)) text = text.replaceAll(`{${k}}`, String(v));
  }
  return text;
}

export function applyStatic(root) {
  if (!root || !root.querySelectorAll) return;
  root.querySelectorAll('[data-i18n]').forEach(node => { node.textContent = t(node.dataset.i18n); });
  root.querySelectorAll('[data-i18n-placeholder]').forEach(node => { node.placeholder = t(node.dataset.i18nPlaceholder); });
  root.querySelectorAll('[data-i18n-aria]').forEach(node => { node.setAttribute('aria-label', t(node.dataset.i18nAria)); });
  root.querySelectorAll('[data-i18n-title]').forEach(node => { node.title = t(node.dataset.i18nTitle); });
}

if (typeof window !== 'undefined') {
  window.addEventListener('project:langchange', event => {
    if (event && event.detail && event.detail.lang) setLang(event.detail.lang);
  });
}

export function dictKeys() {
  return { en: Object.keys(DICT.en).sort(), it: Object.keys(DICT.it).sort() };
}
