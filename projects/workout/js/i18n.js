/**
 * i18n.js — dizionari IT/EN per Pulse — Liquid Glass Training Club.
 */

import { LANG_KEY } from './config.js';

const IT = {
  skip: 'Vai al contenuto',
  'app.eyebrow': 'LIQUID GLASS TRAINING CLUB',
  'app.title': 'PULSE',
  'app.tagline': 'Circuiti a corpo libero, forma animata e un timer preciso.',
  'app.subtitle': 'CIRCUITO BODYWEIGHT · GUIDA VISIVA · PWA OFFLINE',

  'hero.tagline': 'Allenati ovunque con circuiti a corpo libero animati.',
  'hero.lead': '30 esercizi bodyweight con GIF animate, istruzioni passo-passo, timer lavoro/recupero/giri, coach vocale e PWA completamente offline.',
  'hero.pillExercises': '30 esercizi · GIF',
  'hero.pillBlender': 'Blender Pulse Core',
  'hero.pillOffline': 'PWA offline',
  'hero.start': 'Inizia ad allenarti',
  'hero.continue': 'Continua ad allenarti',
  'hero.guide': 'Come funziona',
  'hero.resume': 'Ultima sessione: {exercises} esercizi · {minutes} min · {sessions} sessioni totali',
  'hero.fresh': 'Circuito predefinito: 45s lavoro · 15s recupero · 1 giro.',
  'hero.hint': 'Trascina per ruotare il Pulse Core · frecce per i frame · tema e lingua dalla barra del portfolio',
  'hero.rotateHint': 'Trascina per ruotare · frecce per i frame',
  'hero.badge': 'BLENDER 5.3 · 24 FRAME',

  'header.soundOn': 'Disattiva audio',
  'header.soundOff': 'Attiva audio',
  'header.voiceOn': 'Disattiva coach vocale',
  'header.voiceOff': 'Attiva coach vocale',
  'header.help': 'Guida',
  'stats.sessions': '{n} sessioni',
  'stats.minutes': '{n} min totali',

  'sheet.timer': 'Timer',
  'sheet.circuit': 'Circuito',

  'library.title': 'Circuito',
  'library.hint': 'Scegli un esercizio per renderlo attuale, oppure tocca “i” per la guida alla forma.',
  'library.searchPlaceholder': 'Cerca esercizi…',
  'library.searchLabel': 'Cerca esercizi',
  'library.details': 'Guida alla forma: {name}',
  'library.empty': 'Nessun esercizio con questo filtro.',
  'library.attribution': 'Guide alla forma © Gym visual — gymvisual.com',

  'categories.all': 'Tutti',
  'categories.chest': 'Petto',
  'categories.legs': 'Gambe',
  'categories.core': 'Core',
  'categories.back': 'Schiena',
  'categories.cardio': 'Cardio',

  'exercise.target': 'Bersaglio',
  'exercise.equipment': 'Attrezzatura',
  'exercise.secondary': 'Muscoli secondari',
  'exercise.steps': 'Passo per passo',
  'exercise.guide': 'Guida alla forma',
  'exercise.close': 'Chiudi',
  'exercise.use': 'Usa nel circuito',

  'timer.phase.ready': 'Pronto',
  'timer.phase.work': 'Lavoro',
  'timer.phase.rest': 'Recupero',
  'timer.phase.complete': 'Completo',
  'timer.label.ready': 'PRONTI',
  'timer.label.work': 'VIA',
  'timer.label.rest': 'RESPIRA',
  'timer.label.complete': 'FINITO!',
  'timer.next': 'Prossimo',
  'timer.progress': 'Esercizio {current} di {total}',
  'timer.roundProgress': 'Giro {current} di {total}',
  'timer.work': 'Lavoro',
  'timer.rest': 'Recupero',
  'timer.rounds': 'Giri',
  'timer.seconds': '{n}s',

  'aria.decreaseWork': 'Riduci il tempo di lavoro',
  'aria.increaseWork': 'Aumenta il tempo di lavoro',
  'aria.decreaseRest': 'Riduci il recupero',
  'aria.increaseRest': 'Aumenta il recupero',
  'aria.decreaseRounds': 'Riduci i giri',
  'aria.increaseRounds': 'Aumenta i giri',
  'aria.workSeconds': 'Secondi di lavoro',
  'aria.restSeconds': 'Secondi di recupero',
  'aria.rounds': 'Giri',
  'aria.timer': 'Timer dell’allenamento',
  'aria.sound': 'Audio',
  'aria.voice': 'Coach vocale',
  'aria.close': 'Chiudi',
  'aria.formGuide': 'Guida alla forma dell’esercizio',
  'aria.exerciseList': 'Circuito di esercizi',
  'aria.sheetTabs': 'Viste mobile',

  'controls.start': 'Avvia',
  'controls.pause': 'Pausa',
  'controls.resume': 'Riprendi',
  'controls.skip': 'Salta',
  'controls.reset': 'Azzera',
  'controls.again': 'Ancora',

  'complete.title': 'Allenamento completato!',
  'complete.summary': '{exercises} esercizi × {rounds} giri',
  'complete.time': 'Piano attivo: {minutes} min',
  'complete.again': 'Ripeti',

  'help.title': 'Guida all’allenamento',
  'help.lead': 'Pulse guida il tuo circuito a corpo libero con un timer preciso e guide animate.',
  'help.timerTitle': 'Timer',
  'help.timerText': 'Imposta lavoro, recupero e giri, poi premi Avvia. Spazio mette in pausa o riprende, S salta una fase, R azzera. Il timer tiene lo schermo acceso e supporta i tasti multimediali del sistema dove disponibili.',
  'help.libraryTitle': 'Esercizi e GIF',
  'help.libraryText': 'Filtra i 30 esercizi bodyweight per gruppo muscolare o cerca. Tocca una scheda per scegliere l’esercizio attuale, oppure il pulsante “i” per vedere la GIF animata, i muscoli e le istruzioni passo-passo in italiano o inglese.',
  'help.keysTitle': 'Tastiera',
  'help.keysText': 'Spazio avvia/pausa · R azzera · S salta · ←/→ esercizio precedente/successivo · H apre questa guida · Esc chiude i dialoghi.',
  'help.mediaTitle': 'Media delle guide',
  'help.mediaText': 'Animazioni e miniature degli esercizi sono © Gym visual — gymvisual.com, mostrate a 180×180 con permesso. Dati e istruzioni provengono da hasaneyldrm/exercises-dataset (MIT).',
  'help.close': 'Torna all’allenamento',

  'announce.ready': 'Pronto',
  'announce.work': 'Lavoro — {name}',
  'announce.rest': 'Recupero',
  'announce.complete': 'Allenamento completato!',
  'voice.work': '{name}. Lavoro.',
  'voice.rest': 'Recupero. {seconds} secondi.',
  'voice.complete': 'Allenamento completato!',
  'voice.ready': 'Pronti',
  'toast.exercise': 'Esercizio attuale: {name}',
  'toast.completed': 'Allenamento completato!',
  'toast.reset': 'Timer azzerato',
  'footer.media': 'Guide alla forma © Gym visual — gymvisual.com · Dati esercizi exercises-dataset (MIT)'
};

const EN = {
  skip: 'Skip to content',
  'app.eyebrow': 'LIQUID GLASS TRAINING CLUB',
  'app.title': 'PULSE',
  'app.tagline': 'Bodyweight circuits, animated form and a drift-free timer.',
  'app.subtitle': 'BODYWEIGHT CIRCUIT · FORM GUIDE · OFFLINE PWA',

  'hero.tagline': 'Train anywhere with animated bodyweight circuits.',
  'hero.lead': '30 bodyweight exercises with animated form guides, step-by-step instructions, work/rest/round timing, voice coach and a fully offline PWA.',
  'hero.pillExercises': '30 exercises · GIF',
  'hero.pillBlender': 'Blender Pulse Core',
  'hero.pillOffline': 'Offline PWA',
  'hero.start': 'Start training',
  'hero.continue': 'Continue training',
  'hero.guide': 'How it works',
  'hero.resume': 'Last session: {exercises} exercises · {minutes} min · {sessions} total sessions',
  'hero.fresh': 'Default circuit: 45s work · 15s rest · 1 round.',
  'hero.hint': 'Drag to rotate the Pulse Core · arrow keys step frames · theme and language from the portfolio bar',
  'hero.rotateHint': 'Drag to rotate · arrow keys step frames',
  'hero.badge': 'BLENDER 5.3 · 24 FRAMES',

  'header.soundOn': 'Mute sound',
  'header.soundOff': 'Unmute sound',
  'header.voiceOn': 'Disable voice coach',
  'header.voiceOff': 'Enable voice coach',
  'header.help': 'Guide',
  'stats.sessions': '{n} sessions',
  'stats.minutes': '{n} min total',

  'sheet.timer': 'Timer',
  'sheet.circuit': 'Circuit',

  'library.title': 'Circuit',
  'library.hint': 'Pick an exercise to make it current, or tap “i” for the form guide.',
  'library.searchPlaceholder': 'Search exercises…',
  'library.searchLabel': 'Search exercises',
  'library.details': 'Form guide: {name}',
  'library.empty': 'No exercises match this filter.',
  'library.attribution': 'Form guides © Gym visual — gymvisual.com',

  'categories.all': 'All',
  'categories.chest': 'Chest',
  'categories.legs': 'Legs',
  'categories.core': 'Core',
  'categories.back': 'Back',
  'categories.cardio': 'Cardio',

  'exercise.target': 'Target',
  'exercise.equipment': 'Equipment',
  'exercise.secondary': 'Secondary muscles',
  'exercise.steps': 'Step by step',
  'exercise.guide': 'Form guide',
  'exercise.close': 'Close',
  'exercise.use': 'Use in circuit',

  'timer.phase.ready': 'Ready',
  'timer.phase.work': 'Work',
  'timer.phase.rest': 'Rest',
  'timer.phase.complete': 'Complete',
  'timer.label.ready': 'GET READY',
  'timer.label.work': 'GO',
  'timer.label.rest': 'BREATHE',
  'timer.label.complete': 'FINISHED!',
  'timer.next': 'Next up',
  'timer.progress': 'Exercise {current} of {total}',
  'timer.roundProgress': 'Round {current} of {total}',
  'timer.work': 'Work',
  'timer.rest': 'Rest',
  'timer.rounds': 'Rounds',
  'timer.seconds': '{n}s',

  'aria.decreaseWork': 'Decrease work time',
  'aria.increaseWork': 'Increase work time',
  'aria.decreaseRest': 'Decrease rest time',
  'aria.increaseRest': 'Increase rest time',
  'aria.decreaseRounds': 'Decrease rounds',
  'aria.increaseRounds': 'Increase rounds',
  'aria.workSeconds': 'Work seconds',
  'aria.restSeconds': 'Rest seconds',
  'aria.rounds': 'Rounds',
  'aria.timer': 'Workout timer',
  'aria.sound': 'Sound',
  'aria.voice': 'Voice coach',
  'aria.close': 'Close',
  'aria.formGuide': 'Exercise form guide',
  'aria.exerciseList': 'Exercise circuit',
  'aria.sheetTabs': 'Mobile views',

  'controls.start': 'Start',
  'controls.pause': 'Pause',
  'controls.resume': 'Resume',
  'controls.skip': 'Skip',
  'controls.reset': 'Reset',
  'controls.again': 'Do it again',

  'complete.title': 'Workout complete!',
  'complete.summary': '{exercises} exercises × {rounds} rounds',
  'complete.time': 'Active plan: {minutes} min',
  'complete.again': 'Do it again',

  'help.title': 'Training guide',
  'help.lead': 'Pulse drives your bodyweight circuit with a drift-free timer and animated form guides.',
  'help.timerTitle': 'Timer',
  'help.timerText': 'Set work, rest and rounds, then press Start. Space toggles pause/resume, S skips a phase, R resets. The timer keeps the screen awake and follows system media keys where supported.',
  'help.libraryTitle': 'Exercises & GIFs',
  'help.libraryText': 'Filter the 30 bodyweight exercises by muscle group or search. Tap a card to choose the current exercise, or its “i” button to see the animated GIF, muscles and step-by-step instructions in English or Italian.',
  'help.keysTitle': 'Keyboard',
  'help.keysText': 'Space start/pause · R reset · S skip · ←/→ previous/next exercise · H open this guide · Esc close dialogs.',
  'help.mediaTitle': 'Form guide media',
  'help.mediaText': 'Exercise animations and thumbnails are © Gym visual — gymvisual.com, shown at 180×180 with permission. Exercise data and instructions come from the hasaneyldrm/exercises-dataset (MIT).',
  'help.close': 'Back to training',

  'announce.ready': 'Ready',
  'announce.work': 'Work — {name}',
  'announce.rest': 'Rest',
  'announce.complete': 'Workout complete!',
  'voice.work': '{name}. Work.',
  'voice.rest': 'Rest. {seconds} seconds.',
  'voice.complete': 'Workout complete!',
  'voice.ready': 'Ready',
  'toast.exercise': 'Current exercise: {name}',
  'toast.completed': 'Workout complete!',
  'toast.reset': 'Timer reset',
  'footer.media': 'Form guides © Gym visual — gymvisual.com · Exercise data exercises-dataset (MIT)'
};

const DICTS = { it: IT, en: EN };
let current = 'it';
const listeners = [];

function supported(lang) {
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
    if (!stored) stored = window.__PROJECT_LANG__ || localStorage.getItem('pf.lang') || localStorage.getItem(LANG_KEY) || localStorage.getItem('site_lang') || localStorage.getItem('lang');
  } catch (e) {}
  current = supported(stored) || (navigator.language && supported(navigator.language)) || 'it';
  document.documentElement.lang = current;
  return current;
}

export function setLang(lang) {
  const next = supported(lang);
  if (!next) return current;
  current = next;
  try {
    localStorage.setItem(LANG_KEY, next);
    localStorage.setItem('site_lang', next);
    localStorage.setItem('lang', next);
  } catch (e) {}
  document.documentElement.lang = next;
  listeners.forEach((fn) => fn(next));
  return next;
}

export function t(key, vars) {
  let text = (DICTS[current] && DICTS[current][key]) || EN[key] || key;
  if (vars) Object.keys(vars).forEach((name) => {
    text = text.replace(new RegExp('\\{' + name + '\\}', 'g'), String(vars[name]));
  });
  return text;
}

export function applyStatic(root = document) {
  root.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
  root.querySelectorAll('[data-i18n-title]').forEach((el) => { el.title = t(el.dataset.i18nTitle); });
  root.querySelectorAll('[data-i18n-placeholder]').forEach((el) => { el.placeholder = t(el.dataset.i18nPlaceholder); });
  root.querySelectorAll('[data-i18n-aria]').forEach((el) => { el.setAttribute('aria-label', t(el.dataset.i18nAria)); });
}

export function onLanguageChange(fn) {
  if (typeof fn !== 'function') return () => {};
  listeners.push(fn);
  return () => listeners.splice(listeners.indexOf(fn), 1);
}
