import { tr as trValue } from './engine.js';

const KEY = 'pf.visualNovels.lang';

const IT = {
  skip: 'Vai al contenuto',
  journalLocked: 'Ricordo non ancora trovato. Torna a esplorare un’altra strada.',
  appEyebrow: 'TEATRO 3D · CINQUE STORIE',
  heroTitle: 'Cinque storie, un palcoscenico.',
  heroLede: 'Diorami modellati in Blender, personaggi animati e dialoghi che cambiano con te. Scegli un volume: il resto resta sul dispositivo, anche senza rete.',
  heroNote: 'Tutto locale · PWA offline · IT/EN',
  shelfTitle: 'I cinque volumi',
  open: 'Apri',
  continue: 'Continua',
  progress: '{n}% letto',
  endings: '{n}/{total} finali',
  resetProgress: 'Azzera progressi',
  resetProgressTitle: 'Azzerare i progressi?',
  resetProgressText: 'Salvataggi, finali e ricordi di tutte le storie verranno cancellati da questo dispositivo.',
  resetDone: 'Progressi azzerati.',
  privacy: 'Nessun account, nessun upload, nessuna pubblicità. I tuoi libri e i tuoi progressi restano qui.',
  chapterLabel: 'Capitolo {n}',
  readerBack: 'Torna ai volumi',
  journal: 'Diario',
  journalTitle: 'Diario dei ricordi',
  journalEmpty: 'Ancora nessun ricordo. Le scelte importanti lasceranno un segno qui.',
  memoryUnlocked: 'Ricordo sbloccato: {title}',
  close: 'Chiudi',
  menu: 'Menu',
  menuTitle: 'Pausa',
  resume: 'Riprendi',
  restart: 'Ricomincia storia',
  restartTitle: 'Ricomincia questa storia?',
  restartText: 'Il salvataggio automatico di questo volume verrà sovrascritto dall’inizio.',
  saveSlots: 'Salvataggi',
  slot: 'Slot {n}',
  slotEmpty: 'Vuoto',
  saveHere: 'Salva qui',
  loadHere: 'Carica',
  saved: 'Salvato nello slot {n}.',
  loaded: 'Slot {n} caricato.',
  noSave: 'Nessun salvataggio in questo slot.',
  settings: 'Impostazioni',
  textSpeed: 'Velocità testo',
  autoDelay: 'Pausa lettura automatica',
  volume: 'Volume',
  scene3d: 'Scena 3D',
  scene3dOn: '3D attiva',
  scene3dOff: 'Solo copertina',
  reduceMotion: 'Riduci movimento',
  reduceMotionOn: 'Sì',
  reduceMotionOff: 'No',
  languageHint: 'Lingua e tema si cambiano dal menu in alto.',
  sceneOffLabel: 'Modalità copertina · scena 3D disattivata',
  loadingScene: 'Preparo la scena…',
  tapContinue: 'Tocca o premi Spazio per continuare',
  autoOn: 'Auto attivo',
  autoOff: 'Auto',
  autoNext: 'Auto: {n}',
  choiceLocked: 'Percorso bloccato',
  choiceLockHint: 'Ti manca un ricordo o una scelta precedente.',
  backlog: 'Cronologia',
  backlogEmpty: 'Ancora nessuna battuta. La storia comincia adesso.',
  endingLabel: 'Finale',
  endingUnlocked: 'Finale sbloccato: {title}',
  endingNew: 'Nuovo finale',
  endingCount: '{n} di {total} finali scoperti',
  playAgain: 'Rigioca',
  backToHub: 'Torna ai volumi',
  continueReading: 'Continua',
  stageError: 'Scena 3D non disponibile su questo dispositivo: mostro la copertina.',
  online: 'Locale',
  footerHint: 'Scorri per leggere · Spazio/Enter per avanzare · 1–9 per scegliere',
  sound: 'Suoni',
  soundOn: 'Sì',
  soundOff: 'No',
  started: 'Inizio',
  of: 'di',
  chapterOf: '{chapter} · {current} di {total}',
  ariaCanvas: 'Scena 3D della storia',
  ariaCover: 'Copertina della storia',
  ariaHub: 'Elenco delle storie',
  back: 'Indietro',
  confirm: 'Conferma',
  cancel: 'Annulla',
  yes: 'Sì',
  no: 'No'
};

const EN = {
  skip: 'Skip to content',
  journalLocked: 'Memory not found yet. Go back and try another path.',
  appEyebrow: '3D THEATRE · FIVE STORIES',
  heroTitle: 'Five stories, one stage.',
  heroLede: 'Blender-built dioramas, animated characters and dialogue that changes with you. Pick a volume: everything stays on your device, even offline.',
  heroNote: 'Local-first · offline PWA · IT/EN',
  shelfTitle: 'The five volumes',
  open: 'Open',
  continue: 'Continue',
  progress: '{n}% read',
  endings: '{n}/{total} endings',
  resetProgress: 'Reset progress',
  resetProgressTitle: 'Reset progress?',
  resetProgressText: 'Saves, endings and memories from every story will be deleted from this device.',
  resetDone: 'Progress cleared.',
  privacy: 'No account, no uploads, no ads. Your books and progress stay right here.',
  chapterLabel: 'Chapter {n}',
  readerBack: 'Back to volumes',
  journal: 'Journal',
  journalTitle: 'Journal of memories',
  journalEmpty: 'No memories yet. Important choices will leave a mark here.',
  memoryUnlocked: 'Memory unlocked: {title}',
  close: 'Close',
  menu: 'Menu',
  menuTitle: 'Pause',
  resume: 'Resume',
  restart: 'Restart story',
  restartTitle: 'Restart this story?',
  restartText: 'This volume’s autosave will be overwritten from the beginning.',
  saveSlots: 'Save slots',
  slot: 'Slot {n}',
  slotEmpty: 'Empty',
  saveHere: 'Save here',
  loadHere: 'Load',
  saved: 'Saved to slot {n}.',
  loaded: 'Slot {n} loaded.',
  noSave: 'No save in this slot.',
  settings: 'Settings',
  textSpeed: 'Text speed',
  autoDelay: 'Auto-read pause',
  volume: 'Volume',
  scene3d: '3D scene',
  scene3dOn: '3D on',
  scene3dOff: 'Cover only',
  reduceMotion: 'Reduce motion',
  reduceMotionOn: 'Yes',
  reduceMotionOff: 'No',
  languageHint: 'Language and theme are in the top menu.',
  sceneOffLabel: 'Cover mode · 3D scene off',
  loadingScene: 'Setting the stage…',
  tapContinue: 'Tap or press Space to continue',
  autoOn: 'Auto on',
  autoOff: 'Auto',
  autoNext: 'Auto: {n}',
  choiceLocked: 'Locked path',
  choiceLockHint: 'You are missing a memory or an earlier choice.',
  backlog: 'History',
  backlogEmpty: 'No lines yet. The story starts now.',
  endingLabel: 'Ending',
  endingUnlocked: 'Ending unlocked: {title}',
  endingNew: 'New ending',
  endingCount: '{n} of {total} endings discovered',
  playAgain: 'Play again',
  backToHub: 'Back to volumes',
  continueReading: 'Continue',
  stageError: '3D scene unavailable on this device: showing the cover instead.',
  online: 'Local',
  footerHint: 'Scroll to read · Space/Enter to advance · 1–9 to choose',
  sound: 'Sound',
  soundOn: 'On',
  soundOff: 'Off',
  started: 'Beginning',
  of: 'of',
  chapterOf: '{chapter} · {current} of {total}',
  ariaCanvas: '3D story stage',
  ariaCover: 'Story cover',
  ariaHub: 'Story list',
  back: 'Back',
  confirm: 'Confirm',
  cancel: 'Cancel',
  yes: 'Yes',
  no: 'No'
};

const DICTS = { it: IT, en: EN };
let current = 'it';
const listeners = [];

function normalise(lang) {
  const value = String(lang || '').toLowerCase();
  if (value.startsWith('it')) return 'it';
  if (value.startsWith('en')) return 'en';
  return null;
}

export function getLang() { return current; }

export function initLang() {
  let stored = null;
  try {
    if (window.ProjectShell && typeof window.ProjectShell.getLang === 'function') stored = window.ProjectShell.getLang();
    if (!stored) stored = window.__PROJECT_LANG__ || localStorage.getItem('pf.lang') || localStorage.getItem(KEY);
  } catch (e) { /* ignore */ }
  current = normalise(stored) || normalise(navigator.language) || 'it';
  document.documentElement.lang = current;
  return current;
}

export function setLang(lang) {
  const next = normalise(lang);
  if (!next) return current;
  current = next;
  try { localStorage.setItem(KEY, next); } catch (e) { /* ignore */ }
  document.documentElement.lang = next;
  listeners.forEach((fn) => { try { fn(next); } catch (e) { /* ignore */ } });
  return next;
}

export function t(key, vars) {
  let text = (DICTS[current] && DICTS[current][key]) || EN[key] || IT[key] || key;
  if (vars) {
    Object.keys(vars).forEach((name) => {
      text = text.replace(new RegExp('\\{' + name + '\\}', 'g'), String(vars[name]));
    });
  }
  return text;
}

export function tr(value) {
  return trValue(value, current);
}

export function applyStatic(root = document) {
  root.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
  root.querySelectorAll('[data-i18n-aria]').forEach((el) => { el.setAttribute('aria-label', t(el.dataset.i18nAria)); });
  root.querySelectorAll('[data-i18n-title]').forEach((el) => { el.title = t(el.dataset.i18nTitle); });
  root.querySelectorAll('[data-i18n-placeholder]').forEach((el) => { el.placeholder = t(el.dataset.i18nPlaceholder); });
}

export function onLanguageChange(fn) {
  if (typeof fn !== 'function') return () => {};
  listeners.push(fn);
  return () => {
    const index = listeners.indexOf(fn);
    if (index >= 0) listeners.splice(index, 1);
  };
}
