/* SHHH — IT/EN dictionary shared with the portfolio Project Shell. */
const LANG_KEY = 'pf.shhh.lang';

const IT = {
  skip: 'Vai al contenuto',
  appTitle: 'SHHH',
  tagline: 'Leggi in silenzio',
  'nav.library': 'Biblioteca',
  'nav.reader': 'Lettore',
  'nav.web': 'Web',
  'nav.stats': 'Statistiche',
  'shelf.title': 'Scaffale locale',
  'shelf.empty': 'Nessun libro ancora. Apri un file: resta solo su questo dispositivo.',
  'shelf.open': 'Apri',
  'shelf.remove': 'Rimuovi',
  'shelf.removeTitle': 'Rimuovere il libro?',
  'shelf.removeMessage': '«{name}» verrà eliminato dallo scaffale di questo dispositivo. Potrai sempre aggiungerlo di nuovo.',
  'shelf.progress': 'Letto {n}%',
  'drop.title': 'Porta un libro nel silenzio',
  'drop.sub': 'Trascina un file qui oppure sfoglia la memoria del dispositivo.',
  'drop.browse': 'Scegli un file',
  'drop.formats': 'PDF · ePub · TXT · MD · HTML',
  'privacy.note': 'I file restano sul dispositivo. Nessun upload, nessun account, nessuna pubblicità.',
  'mic.enable': 'Attiva il silenzio',
  'mic.skip': 'Continua senza microfono',
  'mic.active': 'Microfono attivo',
  'mic.off': 'Microfono spento',
  'mic.denied': 'Microfono non disponibile',
  'mic.hint': 'SHHH ascolta solo il livello del rumore ambientale (RMS → dB). Nessun audio viene registrato o inviato.',
  'sound.label': 'Silenzio',
  'sound.quiet': 'Calmo',
  'sound.warn': 'Attenzione',
  'sound.loud': 'Troppo rumore',
  'sound.threshold': 'Soglia',
  'sound.fade': 'Dissolvenza',
  'sound.settings': 'Impostazioni del silenzio',
  'reader.back': 'Biblioteca',
  'reader.prev': 'Pagina precedente',
  'reader.next': 'Pagina successiva',
  'reader.smaller': 'Testo più piccolo',
  'reader.larger': 'Testo più grande',
  'reader.focus': 'Modalità concentrazione',
  'reader.page': 'Pagina {p} di {t}',
  'reader.scroll': 'Scorrimento {n}%',
  'reader.emptyTitle': 'Il lettore è pronto',
  'reader.emptyText': 'Apri un libro dalla Biblioteca: il rumore non passerà.',
  'veil.title': 'Troppo rumore per leggere',
  'veil.text': 'Trova un po’ di silenzio: la pagina si schiarirà da sola.',
  'veil.quiet': 'Silenzio ristabilito',
  'stats.title': 'Statistiche del silenzio',
  'stats.today': 'Secondi oggi',
  'stats.total': 'Secondi totali',
  'stats.streak': 'Giorni di fila',
  'stats.pages': 'Pagine lette',
  'stats.focus': 'Minuti di focus',
  'stats.goal': 'Obiettivo di oggi',
  'stats.goalText': '{n} / 300 s di quiete',
  'stats.week': 'Ultimi 7 giorni',
  'stats.reset': 'Azzera statistiche',
  'stats.resetTitle': 'Azzerare le statistiche?',
  'stats.resetMessage': 'SILENZIO, streak, pagine e focus verranno cancellati da questo dispositivo.',
  'stats.confirmReset': 'Azzera',
  'stats.bestStreak': 'Record: {n}',
  'focus.title': 'Focus timer',
  'focus.sub': 'Una sessione di lettura al riparo dal rumore.',
  'focus.start': 'Avvia',
  'focus.pause': 'Pausa',
  'focus.reset': 'Reimposta',
  'focus.done': 'Sessione completata. Silenzio aggiunto alle statistiche.',
  'focus.min': 'min',
  'settings.title': 'Cabina del silenzio',
  'close': 'Chiudi',
  'settings.mode': 'Modalità',
  'settings.threshold': 'Soglia del rumore',
  'settings.floor': 'Opaco sotto',
  'settings.ceiling': 'Trasparente sopra',
  'settings.grace': 'Tempo di grazia',
  'settings.hysteresis': 'Isteresi',
  'settings.mic': 'Microfono',
  'settings.calibrate': 'Calibra nella stanza (5 s)',
  'settings.calibrating': 'Misuro il silenzio… {n} s',
  'settings.calibrateHint': 'Misura il rumore di fondo e propone una soglia.',
  'settings.calibrated': 'Soglia calibrata a {n} dB',
  'settings.sound': 'Suoni di interfaccia',
  'settings.on': 'Sì',
  'settings.off': 'No',
  'web.placeholder': 'Inserisci un indirizzo https://…',
  'web.go': 'Vai',
  'web.quick': 'Scorciatoie',
  'web.blockedTitle': 'Questo sito non si lascia incorniciare',
  'web.blockedText': 'Alcuni siti vietano l’incorporamento. Puoi aprirlo in una nuova scheda.',
  'web.open': 'Apri fuori dall’app',
  'web.note': 'Il browser integrato carica pagine remote: la lettura dei libri locali resta invece offline.',
  'format.unsupported': 'Formato non supportato. Usa PDF, ePub, TXT, MD o HTML.',
  'format.readError': 'Non riesco ad aprire questo libro.',
  'format.tooBig': 'Il file supera i 30 MB: troppo grande per la biblioteca locale.',
  'toast.micOn': 'Microfono attivo: ascolto solo il livello ambientale.',
  'toast.micDenied': 'Microfono non disponibile: puoi continuare a leggere.',
  'toast.bookAdded': 'Libro aggiunto allo scaffale locale.',
  'toast.bookRemoved': 'Libro rimosso dallo scaffale.',
  'toast.bookError': 'Impossibile salvare il libro sul dispositivo.',
  'toast.quietReset': 'Statistiche azzerate.',
  'toast.focusDone': 'Focus completato: +{n} minuti.',
  'aria.tabs': 'Sezioni di SHHH',
  'aria.mic': 'Stato del microfono',
  'aria.shelf': 'Libri salvati sul dispositivo',
  'aria.level': 'Livello di rumore',
  'weekday.0': 'Dom', 'weekday.1': 'Lun', 'weekday.2': 'Mar', 'weekday.3': 'Mer', 'weekday.4': 'Gio', 'weekday.5': 'Ven', 'weekday.6': 'Sab'
};

const EN = {
  skip: 'Skip to content',
  appTitle: 'SHHH',
  tagline: 'Read in silence',
  'nav.library': 'Library',
  'nav.reader': 'Reader',
  'nav.web': 'Web',
  'nav.stats': 'Stats',
  'shelf.title': 'Local shelf',
  'shelf.empty': 'No books yet. Open a file: it stays on this device only.',
  'shelf.open': 'Open',
  'shelf.remove': 'Remove',
  'shelf.removeTitle': 'Remove this book?',
  'shelf.removeMessage': '“{name}” will be deleted from this device’s shelf. You can always add it again.',
  'shelf.progress': '{n}% read',
  'drop.title': 'Bring a book into the silence',
  'drop.sub': 'Drop a file here or browse this device.',
  'drop.browse': 'Choose a file',
  'drop.formats': 'PDF · ePub · TXT · MD · HTML',
  'privacy.note': 'Files stay on your device. No uploads, no account, no ads.',
  'mic.enable': 'Enable silence',
  'mic.skip': 'Continue without microphone',
  'mic.active': 'Microphone on',
  'mic.off': 'Microphone off',
  'mic.denied': 'Microphone unavailable',
  'mic.hint': 'SHHH only listens to the ambient loudness (RMS → dB). No audio is recorded or sent.',
  'sound.label': 'Silence',
  'sound.quiet': 'Quiet',
  'sound.warn': 'Careful',
  'sound.loud': 'Too loud',
  'sound.threshold': 'Threshold',
  'sound.fade': 'Fade',
  'sound.settings': 'Silence settings',
  'reader.back': 'Library',
  'reader.prev': 'Previous page',
  'reader.next': 'Next page',
  'reader.smaller': 'Smaller text',
  'reader.larger': 'Larger text',
  'reader.focus': 'Focus mode',
  'reader.page': 'Page {p} of {t}',
  'reader.scroll': 'Scroll {n}%',
  'reader.emptyTitle': 'The reader is ready',
  'reader.emptyText': 'Open a book from the Library: noise will not pass.',
  'veil.title': 'Too loud to read',
  'veil.text': 'Find a little silence: the page will clear by itself.',
  'veil.quiet': 'Silence restored',
  'stats.title': 'Silence stats',
  'stats.today': 'Seconds today',
  'stats.total': 'Total seconds',
  'stats.streak': 'Day streak',
  'stats.pages': 'Pages read',
  'stats.focus': 'Focus minutes',
  'stats.goal': 'Today’s goal',
  'stats.goalText': '{n} / 300 s of quiet',
  'stats.week': 'Last 7 days',
  'stats.reset': 'Reset stats',
  'stats.resetTitle': 'Reset stats?',
  'stats.resetMessage': 'SHHH quiet seconds, streak, pages and focus minutes will be cleared from this device.',
  'stats.confirmReset': 'Reset',
  'stats.bestStreak': 'Best: {n}',
  'focus.title': 'Focus timer',
  'focus.sub': 'A reading session sheltered from noise.',
  'focus.start': 'Start',
  'focus.pause': 'Pause',
  'focus.reset': 'Reset',
  'focus.done': 'Session complete. Silence added to your stats.',
  'focus.min': 'min',
  'settings.title': 'Silence console',
  'close': 'Close',
  'settings.mode': 'Mode',
  'settings.threshold': 'Noise threshold',
  'settings.floor': 'Opaque below',
  'settings.ceiling': 'Transparent above',
  'settings.grace': 'Grace period',
  'settings.hysteresis': 'Hysteresis',
  'settings.mic': 'Microphone',
  'settings.calibrate': 'Calibrate in the room (5 s)',
  'settings.calibrating': 'Measuring silence… {n} s',
  'settings.calibrateHint': 'Measures your background noise and suggests a threshold.',
  'settings.calibrated': 'Threshold calibrated to {n} dB',
  'settings.sound': 'Interface sounds',
  'settings.on': 'On',
  'settings.off': 'Off',
  'web.placeholder': 'Enter an https:// address…',
  'web.go': 'Go',
  'web.quick': 'Shortcuts',
  'web.blockedTitle': 'This site refuses to be framed',
  'web.blockedText': 'Some sites disable embedding. You can open it in a new tab.',
  'web.open': 'Open outside the app',
  'web.note': 'The built-in browser loads remote pages: reading local books stays offline.',
  'format.unsupported': 'Unsupported format. Use PDF, ePub, TXT, MD or HTML.',
  'format.readError': 'Could not open this book.',
  'format.tooBig': 'File is over 30 MB: too large for the local library.',
  'toast.micOn': 'Microphone on: only ambient loudness is measured.',
  'toast.micDenied': 'Microphone unavailable: you can keep reading.',
  'toast.bookAdded': 'Book added to the local shelf.',
  'toast.bookRemoved': 'Book removed from the shelf.',
  'toast.bookError': 'Could not save the book on this device.',
  'toast.quietReset': 'Stats reset.',
  'toast.focusDone': 'Focus complete: +{n} minutes.',
  'aria.tabs': 'SHHH sections',
  'aria.mic': 'Microphone status',
  'aria.shelf': 'Books saved on this device',
  'aria.level': 'Noise level',
  'weekday.0': 'Sun', 'weekday.1': 'Mon', 'weekday.2': 'Tue', 'weekday.3': 'Wed', 'weekday.4': 'Thu', 'weekday.5': 'Fri', 'weekday.6': 'Sat'
};

export const DICTS = { it: IT, en: EN };
let current = 'it';
const listeners = [];

function supported(lang) {
  const v = String(lang || '').toLowerCase();
  if (v.startsWith('it')) return 'it';
  if (v.startsWith('en')) return 'en';
  return null;
}

export function getLang() { return current; }

export function initLang() {
  let stored = null;
  try {
    if (window.ProjectShell && typeof window.ProjectShell.getLang === 'function') stored = window.ProjectShell.getLang();
    if (!stored) stored = window.__PROJECT_LANG__ || localStorage.getItem('pf.lang') || localStorage.getItem(LANG_KEY);
  } catch (e) {}
  current = supported(stored) || (navigator.language && supported(navigator.language)) || 'it';
  document.documentElement.lang = current;
  return current;
}

export function setLang(lang) {
  const next = supported(lang);
  if (!next) return current;
  current = next;
  try { localStorage.setItem(LANG_KEY, next); } catch (e) {}
  document.documentElement.lang = next;
  listeners.forEach((fn) => fn(next));
  return next;
}

export function t(key, vars) {
  let text = (DICTS[current] && DICTS[current][key]) || EN[key] || IT[key] || key;
  if (vars) Object.keys(vars).forEach((name) => {
    text = text.replace(new RegExp('\\{' + name + '\\}', 'g'), String(vars[name]));
  });
  return text;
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
  return () => listeners.splice(listeners.indexOf(fn), 1);
}
